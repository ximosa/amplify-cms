import type { APIRoute } from 'astro';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';

export const prerender = false;

const CONTACT_RECIPIENT = 'ximosa@gmail.com';

const ses = new SESClient({ region: process.env.AWS_SES_REGION ?? 'us-east-1' });

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function singleLine(value: string): string {
	return value.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Recibe un mensaje del formulario de contacto público y lo envía por SES
 * a CONTACT_RECIPIENT. No se guarda nada en base de datos: la única salida
 * del mensaje es el email. Requiere CONTACT_FROM_EMAIL (identidad
 * verificada en SES) en el entorno; sin ella responde 503.
 */
export const POST: APIRoute = async ({ request }) => {
	try {
		const body = await request.json().catch(() => null) as {
			name?: unknown;
			email?: unknown;
			subject?: unknown;
			message?: unknown;
			website?: unknown;
		} | null;
		if (!body || typeof body !== 'object') return apiValidationResponse('Datos no válidos.');

		// Honeypot anti-spam: si el campo oculto viene relleno, descartar en silencio.
		if (typeof body.website === 'string' && body.website.trim()) {
			return Response.json({ ok: true }, { status: 201 });
		}

		const name = singleLine(String(body.name ?? ''));
		const email = singleLine(String(body.email ?? ''));
		const subject = singleLine(String(body.subject ?? ''));
		const message = String(body.message ?? '').trim();

		if (!name || name.length > 120) {
			return apiValidationResponse('El nombre es obligatorio (máx. 120 caracteres).');
		}
		if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
			return apiValidationResponse('El correo electrónico no es válido.');
		}
		if (!subject || subject.length > 160) {
			return apiValidationResponse('El asunto es obligatorio (máx. 160 caracteres).');
		}
		if (!message || message.length < 10 || message.length > 3000) {
			return apiValidationResponse('El mensaje debe tener entre 10 y 3000 caracteres.');
		}

		const fromEmail = process.env.CONTACT_FROM_EMAIL;
		if (!fromEmail) {
			throw new AppError(
				'El envío de correo no está configurado: falta CONTACT_FROM_EMAIL.',
				'MAIL_NOT_CONFIGURED',
				503,
			);
		}

		await ses.send(new SendEmailCommand({
			Source: fromEmail,
			Destination: { ToAddresses: [CONTACT_RECIPIENT] },
			ReplyToAddresses: [email],
			Message: {
				Subject: { Data: `[Contacto] ${subject}`, Charset: 'UTF-8' },
				Body: {
					Text: {
						Data: [
							`Nombre: ${name}`,
							`Email: ${email}`,
							`Asunto: ${subject}`,
							'',
							message,
						].join('\n'),
						Charset: 'UTF-8',
					},
					Html: {
						Data: `
                  <h2 style="font-family:sans-serif">Nuevo mensaje de contacto</h2>
                  <table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">
                    <tr><td style="padding:6px 12px;font-weight:bold">Nombre</td>
                        <td style="padding:6px 12px">${escapeHtml(name)}</td></tr>
                    <tr><td style="padding:6px 12px;font-weight:bold">Email</td>
                        <td style="padding:6px 12px"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
                    <tr><td style="padding:6px 12px;font-weight:bold">Asunto</td>
                        <td style="padding:6px 12px">${escapeHtml(subject)}</td></tr>
                  </table>
                  <div style="font-family:sans-serif;font-size:14px;margin-top:20px;
                              padding:16px;background:#f5f5f5;border-radius:4px;
                              white-space:pre-wrap">${escapeHtml(message)}</div>
                `,
						Charset: 'UTF-8',
					},
				},
			},
		}));

		return Response.json({ ok: true }, { status: 201 });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

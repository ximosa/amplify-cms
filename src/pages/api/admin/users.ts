import type { APIRoute } from 'astro';
import { createServerAdmin } from '@aws-amplifygen3/auth-js/server';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import { AppError } from '../../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { hasPermission } from '../../../core/permissions';
import { getUserRoleSlugs } from '../../../features/roles/compose';

export const prerender = false;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function readJson(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400);
	}
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const userRoles = await getUserRoleSlugs(token);
		if (!hasPermission(userRoles, 'roles:assign')) {
			throw new AppError('Solo un superadministrador puede crear usuarios.', 'INSUFFICIENT_ROLE', 403);
		}

		const body = await readJson(request);
		if (!body || typeof body !== 'object' || Array.isArray(body)) {
			return apiValidationResponse('El cuerpo debe ser un objeto JSON.');
		}
		const input = body as { email?: unknown; password?: unknown };
		const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
		const password = typeof input.password === 'string' ? input.password : '';
		if (email.length > 254 || !emailPattern.test(email)) {
			return apiValidationResponse('Introduce una dirección de correo electrónico válida.');
		}
		if (password.length < 8 || password.length > 128) {
			return apiValidationResponse('La contraseña temporal debe tener entre 8 y 128 caracteres.');
		}

		const baseUrl = process.env.AMPLIFY_BACKEND_URL;
		if (!baseUrl) throw new AppError('Falta la configuración del backend de Amplify.', 'BACKEND_NOT_CONFIGURED', 503);
		const admin = createServerAdmin({
			baseUrl: `${baseUrl.replace(/\/$/, '')}/auth`,
			awsCredentialsProvider: fromNodeProviderChain(),
		});
		const { data, error } = await admin.createUser({ email, password, name: email.split('@')[0] });
		if (error) {
			const code = String(error.code ?? '').toLowerCase();
			if (['user_already_exists', 'user_already_exists_use_another_email', 'email_exists', 'conflict'].includes(code)) {
				throw new AppError('Ya existe una cuenta con ese correo electrónico.', 'USER_ALREADY_EXISTS', 409);
			}
			throw error;
		}
		if (!data.user?.id) throw new AppError('Amplify no devolvió el usuario creado.', 'USER_CREATE_FAILED', 502);

		return Response.json({ user: { id: data.user.id, email: data.user.email ?? email } }, { status: 201 });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

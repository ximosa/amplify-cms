import type { APIRoute } from 'astro';
import { AppError, normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { hasPermission } from '../../../core/permissions';
import { getUserRoleSlugs } from '../../../features/roles/compose';
import { getUserBackend } from '../../../services/backend/server';

export const prerender = false;

/**
 * Marca un mensaje de contacto como leído (o no leído).
 * Requiere Bearer token con rol super_admin; la RLS de contact_messages
 * también limita la lectura/escritura efectiva a super_admin.
 */
export const PATCH: APIRoute = async ({ params, request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const userRoles = await getUserRoleSlugs(token);
		if (!hasPermission(userRoles, 'site:configure')) {
			return Response.json(
				{ error: { code: 'INSUFFICIENT_ROLE', message: 'No tienes permisos para gestionar los mensajes.' } },
				{ status: 403 },
			);
		}

		const id = params.id ?? '';
		if (!/^\d+$/.test(id)) {
			return apiValidationResponse('El identificador del mensaje no es válido.');
		}

		let read = true;
		try {
			const body = await request.json() as { read?: unknown };
			if (body && typeof body === 'object' && 'read' in body) {
				if (typeof body.read !== 'boolean') {
					return apiValidationResponse('El campo read debe ser verdadero o falso.');
				}
				read = body.read;
			}
		} catch {
			// Sin body: se asume marcar como leído.
		}

		const { data, error } = await getUserBackend(token)
			.from('contact_messages')
			.update({ read })
			.eq('id', id)
			.select('id,read')
			.maybeSingle();
		if (error) throw normalizeBackendError(error);
		if (!data) throw new AppError('Mensaje no encontrado.', 'MESSAGE_NOT_FOUND', 404);

		return Response.json({ ok: true, message: data });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

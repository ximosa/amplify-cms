import type { APIRoute } from 'astro';
import { AppError, normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { presignMediaKey } from '../../../features/content/media/media.server';
import { normalizeStorageError } from '../../../services/storage/s3';

export const prerender = false;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mediaNotFound(): AppError {
	return new AppError('No se encontró la imagen.', 'MEDIA_NOT_FOUND', 404);
}

/**
 * Devuelve una URL prefirmada de lectura para el dueño de la imagen.
 * RLS de media_assets garantiza que solo el owner puede leer la fila.
 */
export const GET: APIRoute = async ({ params, request }) => {
	try {
		const id = params.id ?? '';
		if (!uuidPattern.test(id)) throw mediaNotFound();
		const token = requiredAuthorizationToken(request);

		const { data, error } = await getUserBackend(token).from('media_assets')
			.select('id,s3_key').eq('id', id).maybeSingle();
		if (error) throw normalizeBackendError(error);
		if (!data) throw mediaNotFound();

		const url = await presignMediaKey(data.s3_key).catch(error => {
			throw normalizeStorageError(error);
		});
		return Response.json({ media: { id: data.id, url } });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

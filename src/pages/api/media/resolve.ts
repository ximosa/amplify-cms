import type { APIRoute } from 'astro';
import { AppError, normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { MEDIA_URL_TTL_SECONDS, presignMediaKey } from '../../../features/content/media/media.server';
import { normalizeStorageError } from '../../../services/storage/s3';

export const prerender = false;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_IDS = 50;

/** Resuelve varias imágenes del editor a URLs prefirmadas en una sola petición. */
export const POST: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400);
		}
		if (!body || typeof body !== 'object' || Array.isArray(body)) {
			throw new AppError('El cuerpo debe ser un objeto JSON.', 'INVALID_INPUT', 400);
		}

		const rawIds = (body as Record<string, unknown>).ids;
		if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > MAX_IDS) {
			throw new AppError(`Envía entre 1 y ${MAX_IDS} identificadores.`, 'INVALID_IDS', 400);
		}
		const ids = [...new Set(rawIds)];
		if (ids.some(id => typeof id !== 'string' || !uuidPattern.test(id))) {
			throw new AppError('Algún identificador de imagen no es válido.', 'INVALID_IDS', 400);
		}

		const { data, error } = await getUserBackend(token).from('media_assets')
			.select('id,s3_key').in('id', ids as string[]);
		if (error) throw normalizeBackendError(error);

		const urls: Record<string, string> = {};
		await Promise.all((data ?? []).map(async (row: { id: string; s3_key: string }) => {
			urls[row.id] = await presignMediaKey(row.s3_key, MEDIA_URL_TTL_SECONDS).catch(error => {
				throw normalizeStorageError(error);
			});
		}));
		return Response.json({ urls });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

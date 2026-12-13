import type { APIRoute } from 'astro';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { AppError, normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { presignMediaKey } from '../../../features/content/media/media.server';
import { getBucketName, getS3Client, normalizeStorageError } from '../../../services/storage/s3';

export const prerender = false;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mediaNotFound(): AppError {
	return new AppError('No se encontró la imagen.', 'MEDIA_NOT_FOUND', 404);
}

/**
 * Redirige (302) a la URL prefirmada de lectura en S3 para el dueño de la
 * imagen, de modo que un <img src="/api/media/<id>"> cargue la imagen
 * directamente desde S3. RLS de media_assets garantiza que solo el owner
 * puede leer la fila.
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
		return Response.redirect(url, 302);
	} catch (error) {
		return apiErrorResponse(error);
	}
};

function isNoSuchKey(error: unknown): boolean {
	const candidate = error as { name?: string; $metadata?: { httpStatusCode?: number } } | null;
	return candidate?.name === 'NoSuchKey' || candidate?.$metadata?.httpStatusCode === 404;
}

/**
 * Elimina la imagen del dueño: primero el objeto en S3 (un NoSuchKey no es
 * fatal: la fila se borra igualmente) y después la fila de media_assets.
 * RLS garantiza que solo el owner puede leer/borrar su fila.
 */
export const DELETE: APIRoute = async ({ params, request }) => {
	try {
		const id = params.id ?? '';
		if (!uuidPattern.test(id)) throw mediaNotFound();
		const token = requiredAuthorizationToken(request);
		const backend = getUserBackend(token);

		const { data, error } = await backend.from('media_assets')
			.select('id,s3_key').eq('id', id).maybeSingle();
		if (error) throw normalizeBackendError(error);
		if (!data) throw mediaNotFound();

		try {
			await getS3Client().send(new DeleteObjectCommand({
				Bucket: getBucketName(),
				Key: data.s3_key,
			}));
		} catch (error) {
			if (!isNoSuchKey(error)) throw normalizeStorageError(error);
		}

		const { error: deleteError } = await backend.from('media_assets').delete().eq('id', id);
		if (deleteError) throw normalizeBackendError(deleteError);

		return Response.json({ ok: true });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

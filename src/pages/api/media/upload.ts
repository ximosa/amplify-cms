import type { APIRoute } from 'astro';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { AppError, normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { getBucketName, getS3Client, normalizeStorageError } from '../../../services/storage/s3';
import { presignMediaKey } from '../../../features/content/media/media.server';

export const prerender = false;

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg']);
const EXTENSIONS: Record<string, string> = {
	'image/webp': 'webp',
	'image/png': 'png',
	'image/jpeg': 'jpg',
};

function detectImageType(bytes: Uint8Array): 'image/webp' | 'image/png' | 'image/jpeg' | null {
	if (bytes.length >= 8
		&& bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
		&& bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
		return 'image/png';
	}
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	if (bytes.length >= 12
		&& bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
		&& bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
		return 'image/webp';
	}
	return null;
}

function cleanFileName(value: string): string {
	const name = value.replace(/[\\/]/g, '-').replace(/[\u0000-\u001f\u007f]/g, '').trim();
	return (name || 'imagen').slice(0, 255);
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);

		let form: FormData;
		try {
			form = await request.formData();
		} catch {
			throw new AppError('El cuerpo debe ser multipart/form-data.', 'INVALID_FORM_DATA', 400);
		}

		const entry = form.get('file');
		if (!entry || typeof entry === 'string') {
			throw new AppError('Falta el archivo de imagen.', 'MISSING_FILE', 400);
		}
		const file = entry as File;
		if (file.size < 1) throw new AppError('El archivo está vacío.', 'EMPTY_FILE', 400);
		if (file.size > MAX_UPLOAD_BYTES) {
			throw new AppError('La imagen no puede superar los 5 MB.', 'MEDIA_TOO_LARGE', 413);
		}

		const bytes = new Uint8Array(await file.arrayBuffer());
		const contentType = detectImageType(bytes);
		if (!contentType) {
			throw new AppError('Solo se aceptan imágenes WebP, PNG o JPEG válidas.', 'INVALID_MEDIA_TYPE', 415);
		}
		if (file.type && ALLOWED_TYPES.has(file.type) && file.type !== contentType) {
			throw new AppError('El contenido no coincide con el formato declarado.', 'INVALID_MEDIA_DATA', 415);
		}

		const key = `uploads/${crypto.randomUUID()}.${EXTENSIONS[contentType]}`;
		const bucket = getBucketName();

		try {
			await getS3Client().send(new PutObjectCommand({
				Bucket: bucket,
				Key: key,
				Body: bytes,
				ContentType: contentType,
				ContentLength: bytes.byteLength,
				CacheControl: 'private, max-age=31536000, immutable',
			}));
		} catch (error) {
			console.error('[media] Falló la subida a S3', error);
			throw normalizeStorageError(error);
		}

		const { data, error } = await getUserBackend(token).from('media_assets')
			.insert({
				file_name: cleanFileName(file.name),
				content_type: contentType,
				s3_key: key,
				size_bytes: bytes.byteLength,
			})
			.select('id').single();

		if (error) {
			// Compensación: no dejar objetos huérfanos si falla el registro en la base.
			await getS3Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => undefined);
			throw normalizeBackendError(error);
		}

		const previewUrl = await presignMediaKey(key);
		return Response.json({
			media: { id: data.id, url: `/api/media/${data.id}`, previewUrl },
		}, { status: 201 });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

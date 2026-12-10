import type { APIRoute } from 'astro';
import { AppError, normalizeBackendError } from '../../core/errors';
import { apiErrorResponse } from '../../core/api-response';
import { getUserBackend } from '../../services/backend/server';

export const prerender = false;

const MAX_JSON_BYTES = 830_000;
const MAX_BASE64_BYTES = 819_200;
const MAX_BINARY_BYTES = 600 * 1024;
const allowedContentTypes = new Set(['image/webp', 'image/png', 'image/jpeg']);
const base64Pattern = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function authorizationToken(request: Request): string {
	const match = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') ?? '');
	if (!match) throw new AppError('Autenticación requerida.', 'UNAUTHENTICATED', 401);
	return match[1];
}

function matchesImageSignature(contentType: string, base64: string): boolean {
	const binary = atob(base64.slice(0, 32));
	const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
	if (contentType === 'image/png') {
		return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
	}
	if (contentType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
	return binary.slice(0, 4) === 'RIFF' && binary.slice(8, 12) === 'WEBP';
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = authorizationToken(request);
		const body = await request.text();
		if (new TextEncoder().encode(body).byteLength > MAX_JSON_BYTES) {
			throw new AppError('La imagen supera el tamaño máximo permitido.', 'MEDIA_TOO_LARGE', 413);
		}

		let input: unknown;
		try { input = JSON.parse(body); }
		catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
		if (!input || typeof input !== 'object' || Array.isArray(input)) {
			throw new AppError('El cuerpo debe ser un objeto JSON.', 'INVALID_INPUT', 400);
		}
		const record = input as Record<string, unknown>;
		const fileName = typeof record.fileName === 'string' ? record.fileName.trim() : '';
		const contentType = typeof record.contentType === 'string' ? record.contentType : '';
		const contentBase64 = typeof record.contentBase64 === 'string' ? record.contentBase64 : '';
		if (!fileName || new TextEncoder().encode(fileName).byteLength > 255 || /[\u0000-\u001f\u007f]/.test(fileName)) {
			throw new AppError('El nombre del archivo no es válido.', 'INVALID_MEDIA_NAME', 400);
		}
		if (!allowedContentTypes.has(contentType)) {
			throw new AppError('Solo se aceptan imágenes WebP, PNG o JPEG.', 'INVALID_MEDIA_TYPE', 415);
		}
		if (!contentBase64 || contentBase64.length > MAX_BASE64_BYTES || !base64Pattern.test(contentBase64)) {
			throw new AppError('El archivo de imagen no es válido o supera el tamaño permitido.', 'INVALID_MEDIA_DATA', 400);
		}
		const padding = contentBase64.endsWith('==') ? 2 : contentBase64.endsWith('=') ? 1 : 0;
		const binarySize = Math.floor(contentBase64.length * 3 / 4) - padding;
		if (binarySize < 1 || binarySize > MAX_BINARY_BYTES) {
			throw new AppError('La imagen no puede superar los 600 KB después de comprimirla.', 'MEDIA_TOO_LARGE', 413);
		}

		if (!matchesImageSignature(contentType, contentBase64)) {
			throw new AppError('El contenido no coincide con el formato de imagen declarado.', 'INVALID_MEDIA_DATA', 415);
		}

		const { data, error } = await getUserBackend(token).from('media_assets')
			.insert({ file_name: fileName, content_type: contentType, content_base64: contentBase64 })
			.select('id').single();
		if (error) throw normalizeBackendError(error);
		return Response.json({ media: { id: data.id, url: `/api/media/${data.id}` } }, { status: 201 });
	} catch (error) { return apiErrorResponse(error); }
};

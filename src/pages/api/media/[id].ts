import type { APIRoute } from 'astro';
import { normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { getServerBackend } from '../../../services/backend/server';

export const prerender = false;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function notFound(): Response {
	return Response.json({ error: { code: 'MEDIA_NOT_FOUND', message: 'No se encontró la imagen.' } }, { status: 404 });
}

export const GET: APIRoute = async ({ params }) => {
	try {
		const id = params.id ?? '';
		if (!uuidPattern.test(id)) return notFound();
		const { data, error } = await getServerBackend().from('media_assets')
			.select('content_type,content_base64').eq('id', id).maybeSingle();
		if (error) throw normalizeBackendError(error);
		if (!data) return notFound();

		const binary = atob(data.content_base64);
		const bytes = new Uint8Array(binary.length);
		for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
		return new Response(bytes as unknown as BodyInit, {
			headers: {
				'Content-Type': data.content_type,
				'Cache-Control': 'public, max-age=31536000, immutable',
				'X-Content-Type-Options': 'nosniff',
			},
		});
	} catch (error) { return apiErrorResponse(error); }
};

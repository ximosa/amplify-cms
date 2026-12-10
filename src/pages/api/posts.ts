import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { serverPostService, userPostService } from '../../features/content/posts/compose.server';

export const prerender = false;

function authorizationToken(request: Request): string | null {
	const header = request.headers.get('authorization');
	if (!header) return null;
	const match = /^Bearer\s+(.+)$/i.exec(header);
	if (!match) throw new AppError('La cabecera de autorización no es válida.', 'INVALID_CREDENTIAL', 401);
	return match[1];
}

async function readJson(request: Request): Promise<unknown> {
	try { return await request.json(); }
	catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

export const GET: APIRoute = async ({ request, url }) => {
	try {
		const token = authorizationToken(request);
		const service = token ? userPostService(token) : serverPostService();
		const id = url.searchParams.get('id');
		const slug = url.searchParams.get('slug');
		if (id) {
			const post = await service.findReadableById(id);
			return Response.json({ posts: post ? [post] : [] });
		}
		if (slug) {
			const post = await service.findReadableBySlug(slug);
			return Response.json({ posts: post ? [post] : [] });
		}
		return Response.json({ posts: await service.listReadable() });
	} catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = authorizationToken(request);
		if (!token) throw new AppError('Autenticación requerida.', 'UNAUTHENTICATED', 401);
		const post = await userPostService(token).create(await readJson(request));
		return Response.json({ post }, { status: 201 });
	} catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
	try {
		const token = authorizationToken(request);
		if (!token) throw new AppError('Autenticación requerida.', 'UNAUTHENTICATED', 401);
		const id = url.searchParams.get('id');
		if (!id) return apiValidationResponse('Se requiere el identificador del artículo.');
		const post = await userPostService(token).update(id, await readJson(request));
		return Response.json({ post });
	} catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
	try {
		const token = authorizationToken(request);
		if (!token) throw new AppError('Autenticación requerida.', 'UNAUTHENTICATED', 401);
		const id = url.searchParams.get('id');
		if (!id) return apiValidationResponse('Se requiere el identificador del artículo.');
		await userPostService(token).delete(id);
		return Response.json({ ok: true });
	} catch (error) { return apiErrorResponse(error); }
};

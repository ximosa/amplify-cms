import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasRole } from '../../core/permissions';
import { userPostService, serverPostService } from '../../features/content/posts/compose.server';
import { getUserRoleSlugs } from '../../features/roles/compose';

export const prerender = false;

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_PAGE = 100_000;

const MAX_BIGINT = 9_223_372_036_854_775_807n;

function isPositiveBigIntId(value: string): boolean {
	return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= MAX_BIGINT;
}

function authorizationToken(request: Request): string | null {
	const header = request.headers.get('authorization');
	if (!header) return null;
	const match = /^Bearer\s+(.+)$/i.exec(header);
	if (!match) throw new AppError('La cabecera de autorización no es válida.', 'INVALID_CREDENTIAL', 401);
	return match[1];
}

function paginationValue(value: string | null, fallback: number, name: string, maximum: number): number {
	if (value === null) return fallback;
	if (!/^\d+$/.test(value)) throw new AppError(`El parámetro ${name} debe ser un entero positivo.`, 'INVALID_PAGINATION', 400);
	const parsed = Number(value);
	if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
		throw new AppError(`El parámetro ${name} debe estar entre 1 y ${maximum}.`, 'INVALID_PAGINATION', 400);
	}
	return parsed;
}

function notFound(): Response {
	return Response.json({ error: { code: 'POST_NOT_FOUND', message: 'No se encontró el artículo.' } }, { status: 404 });
}

async function readJson(request: Request): Promise<unknown> {
	try { return await request.json(); }
	catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

async function requireAuthorRole(token: string): Promise<void> {
	const userRoles = await getUserRoleSlugs(token);
	if (!hasRole(userRoles, 'author')) {
		throw new AppError('No tienes permisos para crear artículos. Se requiere el rol Autor o superior.', 'INSUFFICIENT_ROLE', 403);
	}
}

async function requireEditPermission(token: string, postId: string): Promise<void> {
	const userRoles = await getUserRoleSlugs(token);
	if (hasRole(userRoles, 'editor')) return;
	const post = await userPostService(token).findEditableById(postId);
	if (!post) throw new AppError('Artículo no encontrado o sin permisos.', 'POST_NOT_FOUND', 404);
}

export const GET: APIRoute = async ({ request, url }) => {
	try {
		const token = authorizationToken(request);
		const id = url.searchParams.get('id');
		const slug = url.searchParams.get('slug');
		if (id && slug) return apiValidationResponse('Usa id o slug para consultar un artículo, no ambos.');

		if (id || slug) {
			if (id && !isPositiveBigIntId(id)) return apiValidationResponse('El identificador debe ser un entero positivo.');
			const post = token
				? await (id ? userPostService(token).findReadableById(id) : userPostService(token).findReadableBySlug(slug!))
				: await (id ? serverPostService().findPublishedById(id) : serverPostService().findPublishedBySlug(slug!));
			return post ? Response.json({ post }) : notFound();
		}

		const page = paginationValue(url.searchParams.get('page'), 1, 'page', MAX_PAGE);
		const pageSize = paginationValue(url.searchParams.get('limit'), DEFAULT_PAGE_SIZE, 'limit', MAX_PAGE_SIZE);
		const result = token
			? await userPostService(token).listReadablePage(page, pageSize)
			: await serverPostService().listPublishedPage(page, pageSize);
		return Response.json({
			posts: result.posts,
			pagination: { page: result.page, pageSize: result.pageSize, hasMore: result.hasMore },
		});
	} catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		await requireAuthorRole(token);
		const post = await userPostService(token).create(await readJson(request));
		return Response.json({ post }, { status: 201 });
	} catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const id = url.searchParams.get('id');
		if (!id) return apiValidationResponse('Se requiere el identificador del artículo.');
		if (!isPositiveBigIntId(id)) return apiValidationResponse('El identificador debe ser un entero positivo.');
		await requireEditPermission(token, id);
		const post = await userPostService(token).update(id, await readJson(request));
		return Response.json({ post });
	} catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const id = url.searchParams.get('id');
		if (!id) return apiValidationResponse('Se requiere el identificador del artículo.');
		if (!isPositiveBigIntId(id)) return apiValidationResponse('El identificador debe ser un entero positivo.');
		await requireEditPermission(token, id);
		await userPostService(token).delete(id);
		return Response.json({ ok: true });
	} catch (error) { return apiErrorResponse(error); }
};

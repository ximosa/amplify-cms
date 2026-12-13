import type { APIRoute } from 'astro';
import { AppError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { hasRole } from '../../../core/permissions';
import { getUserRoleSlugs } from '../../../features/roles/compose';
import { userPostService } from '../../../features/content/posts/compose.server';
import { buildQuickDraftSlug, quickDraftHtml } from '../../../features/content/posts/quick-draft';

export const prerender = false;

const CONTENT_LIMIT = 5 * 1024 * 1024;

async function readJson(request: Request): Promise<Record<string, unknown>> {
	let value: unknown;
	try {
		value = await request.json();
	} catch {
		throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400);
	}
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new AppError('El cuerpo debe ser un objeto JSON.', 'INVALID_INPUT', 400);
	}
	return value as Record<string, unknown>;
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const roles = await getUserRoleSlugs(token);
		if (!hasRole(roles, 'author')) {
			throw new AppError('No tienes permisos para crear borradores. Se requiere el rol Autor o superior.', 'INSUFFICIENT_ROLE', 403);
		}
		const body = await readJson(request);
		const title = typeof body.title === 'string' ? body.title.trim() : '';
		const content = typeof body.content === 'string' ? body.content : '';

		if (!title) throw new AppError('El título es obligatorio.', 'INVALID_TITLE', 400);
		if (title.length > 180) {
			throw new AppError('El título no puede superar 180 caracteres.', 'INVALID_TITLE', 400);
		}
		if (new TextEncoder().encode(content).byteLength > CONTENT_LIMIT) {
			throw new AppError('El contenido no puede superar los 5 MB.', 'CONTENT_TOO_LARGE', 400);
		}

		const slug = buildQuickDraftSlug(title, crypto.randomUUID().slice(0, 6));
		const post = await userPostService(token).create({
			title,
			slug,
			content: quickDraftHtml(content),
			status: 'draft',
		});

		return Response.json({
			post: {
				id: post.id,
				title: post.title,
				slug: post.slug,
				status: post.status,
			},
		}, { status: 201 });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

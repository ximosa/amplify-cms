import type { APIRoute } from 'astro';
import { AppError } from '../../../../core/errors';
import { apiErrorResponse } from '../../../../core/api-response';
import { requiredAuthorizationToken } from '../../../../core/auth-token';
import { hasRole } from '../../../../core/permissions';
import { userPostService } from '../../../../features/content/posts/compose.server';
import { getUserRoleSlugs } from '../../../../features/roles/compose';
import { sanitizePostContent } from '../../../../features/content/editor/content-sanitizer';
import { resolveMediaUrlsBatch } from '../../../../features/content/media/media.server';
import type { Post } from '../../../../features/content/posts/post.types';

export const prerender = false;

const MAX_BIGINT = 9_223_372_036_854_775_807n;

function isPositiveBigIntId(value: string): boolean {
	return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= MAX_BIGINT;
}

function notFound(): AppError {
	return new AppError('Artículo no encontrado o sin permisos.', 'POST_NOT_FOUND', 404);
}

/**
 * Datos de un post en cualquier estado para la vista previa del editor.
 * Requiere Bearer token: el autor (dueño, vía RLS) o un editor o superior.
 * El contenido se devuelve sanitizado y con las imágenes ya resueltas a
 * URLs prefirmadas de S3, igual que en la página pública del post.
 */
export const GET: APIRoute = async ({ params, request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const id = params.id ?? '';
		if (!isPositiveBigIntId(id)) throw notFound();

		const userRoles = await getUserRoleSlugs(token);
		let post: Post | null = null;
		if (hasRole(userRoles, 'editor')) {
			post = await userPostService(token).findReadableById(id);
		} else {
			const editable = await userPostService(token).findEditableById(id);
			if (editable) {
				post = await userPostService(token).findReadableById(id) ?? editable.post;
			}
		}
		if (!post) throw notFound();

		const [content] = await resolveMediaUrlsBatch([sanitizePostContent(post.content)]);

		return Response.json({
			post: {
				id: post.id,
				title: post.title,
				dek: post.dek ?? null,
				slug: post.slug,
				status: post.status,
				content,
				published_at: post.published_at,
				created_at: post.created_at,
				updated_at: post.updated_at,
				category: post.post_categories?.[0]?.categories?.[0]?.name ?? null,
			},
		}, { headers: { 'Cache-Control': 'private, no-store' } });
	} catch (error) {
		return apiErrorResponse(error);
	}
};

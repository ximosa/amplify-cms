import type { APIRoute } from 'astro';
import { normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { authorizationClaims, requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { getUserRoleSlugs } from '../../../features/roles/compose';
import { isStorageConfigured } from '../../../services/storage/s3';
import { presignMediaKey } from '../../../features/content/media/media.server';

export const prerender = false;

interface PostRow {
	id: number | string;
	title: string;
	slug: string;
	status: string;
	published_at: string | null;
	created_at: string;
	updated_at: string;
}

interface ContentEntryRow {
	id: number;
	title: string;
	slug: string;
	status: string;
	published_at: string | null;
	created_at: string;
	updated_at: string;
}

interface MediaRow {
	id: string;
	file_name: string;
	content_type: string;
	s3_key: string;
	size_bytes: number | null;
	created_at: string;
}

interface ContentTypeRow {
	id: number;
	name: string;
	slug: string;
}

function timestamp(value: string | null | undefined): number {
	if (!value) return 0;
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

async function safe<T>(
	section: string,
	task: () => Promise<T>,
	fallback: T,
	errors: string[],
): Promise<T> {
	try {
		return await task();
	} catch (error) {
		console.error(`[admin/dashboard] No se pudo cargar ${section}`, error);
		errors.push(section);
		return fallback;
	}
}

export const GET: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const backend = getUserBackend(token);
		const user = authorizationClaims(token);
		const errors: string[] = [];
		let roles: string[] = [];
		try {
			roles = await getUserRoleSlugs(token);
		} catch (error) {
			console.error('[admin/dashboard] No se pudieron cargar los roles', error);
			errors.push('roles');
		}
		const startedAt = performance.now();

		const [postsRows, categoryRows, tagRows, typeRows, mediaRows] = await Promise.all([
			safe<PostRow[]>('posts', async () => {
				const { data, error } = await backend
					.from('posts')
					.select('id,title,slug,status,published_at,created_at,updated_at')
					.order('updated_at', { ascending: false });
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as PostRow[];
			}, [], errors),
			safe<Array<{ id: number; name: string }>>('categories', async () => {
				const { data, error } = await backend.from('categories').select('id,name').order('name');
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as Array<{ id: number; name: string }>;
			}, [], errors),
			safe<Array<{ id: number; name: string }>>('tags', async () => {
				const { data, error } = await backend.from('tags').select('id,name').order('name');
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as Array<{ id: number; name: string }>;
			}, [], errors),
			safe<ContentTypeRow[]>('content_types', async () => {
				const { data, error } = await backend.from('content_types').select('id,name,slug').order('name');
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as ContentTypeRow[];
			}, [], errors),
			safe<MediaRow[]>('media', async () => {
				const { data, error } = await backend
					.from('media_assets')
					.select('id,file_name,content_type,s3_key,size_bytes,created_at')
					.order('created_at', { ascending: false });
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as MediaRow[];
			}, [], errors),
		]);

		const pagesType = typeRows.find(type => type.slug === 'pages') ?? null;
		const pageRows = pagesType
			? await safe<ContentEntryRow[]>('pages', async () => {
				const { data, error } = await backend
					.from('content_entries')
					.select('id,title,slug,status,published_at,created_at,updated_at')
					.eq('content_type_id', pagesType.id)
					.order('updated_at', { ascending: false });
				if (error) throw normalizeBackendError(error);
				return (data ?? []) as ContentEntryRow[];
			}, [], errors)
			: [];

		const databaseLatencyMs = Math.round(performance.now() - startedAt);
		const databaseSections = ['roles', 'posts', 'categories', 'tags', 'content_types', 'pages', 'media'];
		const databaseOk = !databaseSections.some(section => errors.includes(section));

		const posts = [...postsRows].sort((a, b) => timestamp(b.updated_at) - timestamp(a.updated_at));
		const publishedPosts = posts
			.filter(post => post.status === 'published')
			.sort((a, b) => timestamp(b.published_at ?? b.created_at) - timestamp(a.published_at ?? a.created_at));
		const draftPosts = posts.filter(post => post.status === 'draft');

		const pages = [...pageRows].sort((a, b) => timestamp(b.updated_at) - timestamp(a.updated_at));
		const media = [...mediaRows].sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at));

		const recentMedia = await Promise.all(media.slice(0, 4).map(async row => {
			let previewUrl: string | null = null;
			if (isStorageConfigured()) {
				try {
					previewUrl = await presignMediaKey(row.s3_key);
				} catch (error) {
					console.error('[admin/dashboard] No se pudo prefirmar un medio', error);
				}
			}
			return {
				id: row.id,
				fileName: row.file_name,
				contentType: row.content_type,
				sizeBytes: row.size_bytes,
				createdAt: row.created_at,
				previewUrl,
			};
		}));

		const memory = process.memoryUsage();
		const backendUrl = process.env.AMPLIFY_BACKEND_URL ?? '';
		let backendHost: string | null = null;
		try {
			backendHost = backendUrl ? new URL(backendUrl).host : null;
		} catch {
			backendHost = null;
		}

		const postCount = (status: string) => posts.filter(post => post.status === status).length;
		const pageCount = (status: string) => pages.filter(page => page.status === status).length;

		return Response.json({
			user: {
				id: user.sub,
				email: user.email,
				name: user.name,
				roles,
			},
			posts: {
				total: posts.length,
				published: postCount('published'),
				draft: postCount('draft'),
				scheduled: postCount('scheduled'),
				review: postCount('review'),
				archived: postCount('archived'),
				recent: posts.slice(0, 5),
				publishedRecent: publishedPosts.slice(0, 4),
				drafts: draftPosts.slice(0, 3),
			},
			pages: {
				total: pages.length,
				published: pageCount('published'),
				draft: pageCount('draft'),
				scheduled: pageCount('scheduled'),
				review: pageCount('review'),
				recent: pages.slice(0, 4),
			},
			categories: { total: categoryRows.length },
			tags: { total: tagRows.length },
			media: {
				total: media.length,
				totalBytes: media.reduce((sum, row) => sum + (row.size_bytes ?? 0), 0),
				recent: recentMedia,
			},
			system: {
				backend: { ok: true, host: backendHost },
				database: { ok: databaseOk, latencyMs: databaseLatencyMs },
				storage: { configured: isStorageConfigured() },
				runtime: {
					node: process.version,
					platform: process.platform,
					arch: process.arch,
					uptimeSeconds: Math.round(process.uptime()),
					memory: { rssBytes: memory.rss, heapUsedBytes: memory.heapUsed },
				},
				generatedAt: new Date().toISOString(),
				errors,
			},
		}, {
			headers: { 'Cache-Control': 'no-store' },
		});
	} catch (error) {
		return apiErrorResponse(error);
	}
};

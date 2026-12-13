import type { APIRoute } from 'astro';
import { normalizeBackendError } from '../../../core/errors';
import { apiErrorResponse } from '../../../core/api-response';
import { requiredAuthorizationToken } from '../../../core/auth-token';
import { getUserBackend } from '../../../services/backend/server';
import { isStorageConfigured } from '../../../services/storage/s3';
import { presignMediaKey } from '../../../features/content/media/media.server';

export const prerender = false;

interface MediaRow {
	id: string;
	file_name: string;
	content_type: string;
	s3_key: string;
	size_bytes: number | null;
	created_at: string;
}

export const GET: APIRoute = async ({ request }) => {
	try {
		const token = requiredAuthorizationToken(request);
		const { data, error } = await getUserBackend(token)
			.from('media_assets')
			.select('id,file_name,content_type,s3_key,size_bytes,created_at')
			.order('created_at', { ascending: false });
		if (error) throw normalizeBackendError(error);

		const rows = (data ?? []) as MediaRow[];
		const media = await Promise.all(rows.map(async row => {
			let previewUrl: string | null = null;
			if (isStorageConfigured()) {
				try {
					previewUrl = await presignMediaKey(row.s3_key);
				} catch (presignError) {
					console.error('[admin/media] No se pudo prefirmar un medio', presignError);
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

		return Response.json({
			media,
			total: media.length,
			totalBytes: media.reduce((sum, item) => sum + (item.sizeBytes ?? 0), 0),
			storageConfigured: isStorageConfigured(),
		}, {
			headers: { 'Cache-Control': 'no-store' },
		});
	} catch (error) {
		return apiErrorResponse(error);
	}
};

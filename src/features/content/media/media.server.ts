import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getBucketName, getS3Client } from '../../../services/storage/s3';
import { getServerBackend } from '../../../services/backend/server';

export const MEDIA_URL_TTL_SECONDS = 60 * 60;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const MEDIA_URL_PATTERN = new RegExp(`/api/media/(${UUID})`, 'gi');
// Cualquier atributo src (en cualquier etiqueta y posición) cuyo valor sea
// la URL estable /api/media/<uuid>. El espacio inicial evita falsos
// positivos como data-src. No depende del orden de atributos que emita el
// sanitizador (hoy serializa <img src="…" alt="…" loading="lazy">).
const MEDIA_IMG_SRC_PATTERN = new RegExp(
	`(\\ssrc\\s*=\\s*["'])/api/media/(${UUID})(["'])`,
	'gi',
);

export function extractMediaIds(html: string): string[] {
	if (!html) return [];
	const ids = new Set<string>();
	for (const match of html.matchAll(MEDIA_URL_PATTERN)) ids.add(match[1].toLowerCase());
	return [...ids];
}

export async function presignMediaKey(
	key: string,
	expiresIn: number = MEDIA_URL_TTL_SECONDS,
): Promise<string> {
	return getSignedUrl(
		getS3Client(),
		new GetObjectCommand({ Bucket: getBucketName(), Key: key }),
		{ expiresIn },
	);
}

/** Una sola consulta a la Data API para todos los ids pedidos. */
export async function presignMediaIds(
	ids: string[],
	expiresIn: number = MEDIA_URL_TTL_SECONDS,
): Promise<Map<string, string>> {
	const urls = new Map<string, string>();
	if (ids.length === 0) return urls;

	const { data, error } = await getServerBackend().from('media_assets')
		.select('id,s3_key').in('id', ids);
	if (error) throw error;

	await Promise.all((data ?? []).map(async (row: { id: string; s3_key: string }) => {
		urls.set(row.id.toLowerCase(), await presignMediaKey(row.s3_key, expiresIn));
	}));
	return urls;
}

/** Resuelve URLs públicas temporales de imágenes referenciadas por su id. */
export async function resolveMediaIdUrls(ids: string[]): Promise<Map<string, string>> {
	const uniqueIds = [...new Set(ids.filter(Boolean).map(id => id.toLowerCase()))];
	if (uniqueIds.length === 0) return new Map();
	try {
		return await presignMediaIds(uniqueIds);
	} catch (error) {
		console.error('[media] No se pudieron resolver las imágenes destacadas', error);
		return new Map();
	}
}

/** Sustituye `src="/api/media/<id>"` por la URL prefirmada correspondiente. */
export function replaceMediaUrls(html: string, urls: Map<string, string>): string {
	if (!html || urls.size === 0) return html;
	return html.replace(MEDIA_IMG_SRC_PATTERN, (match, prefix: string, id: string, quote: string) => {
		const url = urls.get(id.toLowerCase());
		if (!url) return match;
		return `${prefix}${url.replace(/&/g, '&amp;')}${quote}`;
	});
}

/** Resuelve las imágenes de un HTML (páginas públicas renderizadas en servidor). */
export async function resolveMediaUrls(html: string): Promise<string> {
	const [resolved] = await resolveMediaUrlsBatch([html]);
	return resolved;
}

/**
 * Resuelve varios HTML con una sola consulta/una sola tanda de prefirmas.
 * Si S3 no está configurado, devuelve el HTML intacto: la página pública debe
 * seguir cargando aunque las imágenes no se puedan prefirmar (p. ej. en local).
 */
export async function resolveMediaUrlsBatch(htmls: string[]): Promise<string[]> {
	const ids = [...new Set(htmls.flatMap(extractMediaIds))];
	if (ids.length === 0) return htmls;
	try {
		const urls = await presignMediaIds(ids);
		return htmls.map(html => replaceMediaUrls(html, urls));
	} catch (error) {
		console.error('[media] No se pudieron prefirmar las imágenes', error);
		return htmls;
	}
}

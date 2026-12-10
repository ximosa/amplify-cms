import { getCurrentSession } from '../../auth/auth.service';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg']);
const MEDIA_ID_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi;
const STABLE_MEDIA_SRC = /^\/api\/media\/[0-9a-f-]{36}$/i;

interface UploadedMedia {
	id: string;
	url: string;
	previewUrl: string;
}

/**
 * URLs de vista previa (prefirmadas) por id de media. El contenido persistido usa
 * siempre `/api/media/<id>`; esta memoria solo permite mostrar y volver a convertir
 * las imágenes mientras se edita.
 */
const previewUrls = new Map<string, string>();

async function accessToken(): Promise<string> {
	const { data, error } = await getCurrentSession();
	if (error) throw error;
	if (!data.session) throw new Error('Inicia sesión antes de subir una imagen.');
	return data.session.access_token;
}

function extractMediaIds(content: string): string[] {
	return [...new Set(content.match(MEDIA_ID_PATTERN)?.map(id => id.toLowerCase()) ?? [])];
}

function rememberPreview(id: string, url: string): void {
	previewUrls.set(id.toLowerCase(), url);
}

function uploadMedia(fileName: string, blob: Blob): Promise<UploadedMedia> {
	return (async () => {
		if (blob.size > MAX_IMAGE_BYTES) throw new Error('La imagen supera los 5 MB.');
		if (!ALLOWED_TYPES.has(blob.type)) throw new Error('El formato de imagen no es compatible.');

		const token = await accessToken();
		const form = new FormData();
		form.append('file', blob, fileName.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 100) || 'imagen');

		const response = await fetch('/api/media/upload', {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: form,
		});
		const result = await response.json().catch(() => null) as {
			media?: UploadedMedia;
			error?: { message?: string };
		} | null;
		if (!response.ok || !result?.media?.url || !result.media.previewUrl) {
			throw new Error(result?.error?.message ?? 'No se pudo guardar la imagen.');
		}
		rememberPreview(result.media.id, result.media.previewUrl);
		return result.media;
	})();
}

/** Sube la imagen y devuelve una URL prefirmada para mostrarla en el editor. */
export async function uploadMediaImage(fileName: string, blob: Blob): Promise<string> {
	const media = await uploadMedia(fileName, blob);
	return media.previewUrl;
}

/**
 * Cambia `/api/media/<id>` por URLs prefirmadas para que el editor pueda mostrar
 * las imágenes existentes (las etiquetas <img> no envían el bearer token).
 */
export async function resolveEditorMediaHtml(content: string): Promise<string> {
	const ids = extractMediaIds(content);
	if (ids.length === 0) return content;
	try {
		const token = await accessToken();
		const response = await fetch('/api/media/resolve', {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ ids }),
		});
		const result = await response.json().catch(() => null) as {
			urls?: Record<string, string>;
		} | null;
		if (!response.ok || !result?.urls) return content;

		const urls = new Map(Object.entries(result.urls).map(([id, url]) => [id.toLowerCase(), url]));
		if (urls.size === 0) return content;
		for (const [id, url] of urls) rememberPreview(id, url);

		const document = new DOMParser().parseFromString(content, 'text/html');
		for (const image of document.querySelectorAll<HTMLImageElement>('img')) {
			const src = image.getAttribute('src') ?? '';
			const match = /^\/api\/media\/([0-9a-f-]{36})$/i.exec(src);
			const url = match ? urls.get(match[1].toLowerCase()) : undefined;
			if (url) image.setAttribute('src', url);
		}
		return document.body.innerHTML;
	} catch {
		// Sin vista previa la edición sigue funcionando; al guardar se conserva la URL estable.
		return content;
	}
}

/** Convierte las URLs prefirmadas de la vista previa a la referencia estable `/api/media/<id>`. */
export function stableMediaHtml(content: string): string {
	if (previewUrls.size === 0) return content;
	const reverse = new Map<string, string>();
	for (const [id, url] of previewUrls) reverse.set(url, id);

	const document = new DOMParser().parseFromString(content, 'text/html');
	for (const image of document.querySelectorAll<HTMLImageElement>('img')) {
		const src = image.getAttribute('src') ?? '';
		const id = reverse.get(src);
		if (id) image.setAttribute('src', `/api/media/${id}`);
	}
	return document.body.innerHTML;
}

/** Sube las imágenes Base64 heredadas y las reemplaza por referencias estables. */
export async function moveEmbeddedImagesToMedia(content: string): Promise<string> {
	const document = new DOMParser().parseFromString(content, 'text/html');
	const embeddedImages = [...document.querySelectorAll<HTMLImageElement>('img[src^="data:image/"]')];
	for (const image of embeddedImages) {
		const response = await fetch(image.src);
		if (!response.ok) throw new Error('No se pudo leer una imagen antigua del artículo.');
		const blob = await response.blob();
		const media = await uploadMedia(image.alt || 'imagen', blob);
		if (!STABLE_MEDIA_SRC.test(media.url)) throw new Error('La imagen subida no es válida.');
		image.setAttribute('src', media.url);
	}
	return document.body.innerHTML;
}

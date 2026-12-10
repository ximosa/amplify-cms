import { getCurrentSession } from '../../auth/auth.service';

const MAX_IMAGE_BYTES = 600 * 1024;

function blobToBase64(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const dataUrl = String(reader.result);
			const separator = dataUrl.indexOf(',');
			if (separator < 0) reject(new Error('No se pudo preparar la imagen.'));
			else resolve(dataUrl.slice(separator + 1));
		};
		reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
		reader.readAsDataURL(blob);
	});
}

export async function uploadMediaImage(fileName: string, blob: Blob): Promise<string> {
	if (blob.size > MAX_IMAGE_BYTES) throw new Error('La imagen comprimida supera los 600 KB.');
	if (!['image/webp', 'image/png', 'image/jpeg'].includes(blob.type)) {
		throw new Error('El formato de imagen no es compatible.');
	}
	const { data, error } = await getCurrentSession();
	if (error) throw error;
	if (!data.session) throw new Error('Inicia sesión antes de subir una imagen.');

	const response = await fetch('/api/media', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${data.session.access_token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			fileName: fileName.replace(/[^\p{L}\p{N}._-]+/gu, '-').slice(0, 100) || 'imagen',
			contentType: blob.type,
			contentBase64: await blobToBase64(blob),
		}),
	});
	const result = await response.json().catch(() => null) as {
		media?: { url?: string };
		error?: { message?: string };
	} | null;
	if (!response.ok || !result?.media?.url) {
		throw new Error(result?.error?.message ?? 'No se pudo guardar la imagen.');
	}
	return result.media.url;
}

export async function moveEmbeddedImagesToMedia(content: string): Promise<string> {
	const document = new DOMParser().parseFromString(content, 'text/html');
	const embeddedImages = [...document.querySelectorAll<HTMLImageElement>('img[src^="data:image/"]')];
	for (const image of embeddedImages) {
		const response = await fetch(image.src);
		if (!response.ok) throw new Error('No se pudo leer una imagen antigua del artículo.');
		const blob = await response.blob();
		image.src = await uploadMediaImage(image.alt || 'imagen', blob);
	}
	return document.body.innerHTML;
}

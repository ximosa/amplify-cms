/**
 * Optimización de imágenes en el navegador antes de subirlas a S3:
 * redimensiona (sin ampliar) y convierte a WebP con Canvas.
 * Sin dependencias: usa createImageBitmap + canvas.toBlob, disponible
 * en todos los navegadores modernos. Toda subida del admin pasa por aquí
 * (biblioteca de medios, selector de imagen destacada y editor enriquecido).
 */

export interface OptimizeImageOptions {
	/** Lado mayor máximo en píxeles (por defecto 1920). */
	maxDimension?: number;
	/** Calidad WebP inicial (por defecto 0.82). */
	quality?: number;
	/**
	 * Si se define, se aplica la escalera de calidad/reducción hasta bajar
	 * de este tamaño (modo del editor enriquecido) y se lanza error si no
	 * se consigue. Sin definir: una sola pasada a maxDimension/calidad.
	 */
	targetBytes?: number;
	/** Tamaño máximo de origen aceptado (por defecto 12 MB). */
	maxSourceBytes?: number;
	/**
	 * Modo estricto (editor): lanza error ante formatos no soportados,
	 * imágenes demasiado grandes o que no se pueden abrir.
	 * En modo permisivo esas situaciones devuelven el archivo original.
	 */
	strict?: boolean;
}

export interface OptimizedImageResult {
	blob: Blob;
	fileName: string;
	originalSizeBytes: number;
	optimizedSizeBytes: number;
	wasOptimized: boolean;
}

const DEFAULT_MAX_DIMENSION = 1920;
const DEFAULT_QUALITY = 0.82;
const DEFAULT_MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const DEFAULT_SKIP_WEBP_MAX_BYTES = 600 * 1024;

/** Nombre limpio con extensión .webp para el resultado optimizado. */
export function webpFileName(fileName: string): string {
	const base = fileName
		.replace(/\.[^.]*$/, '')
		.replace(/[^\p{L}\p{N}._-]+/gu, '-')
		.replace(/^-+|-+$/g, '');
	return `${base || 'imagen'}.webp`;
}

/**
 * Un WebP ya ligero (dentro del límite de dimensión y de tamaño) no se
 * recomprime: evita pérdida generacional al resubir imágenes existentes.
 */
export function isAlreadyOptimizedWebp(
	input: { type: string; size: number; width: number; height: number },
	maxDimension: number,
	maxBytes: number,
): boolean {
	return input.type === 'image/webp'
		&& Math.max(input.width, input.height) <= maxDimension
		&& input.size <= maxBytes;
}

async function loadImage(file: File): Promise<{ source: ImageBitmap | HTMLImageElement; release: () => void }> {
	if (typeof createImageBitmap === 'function') {
		try {
			const bitmap = await createImageBitmap(file);
			return { source: bitmap, release: () => bitmap.close() };
		} catch {
			// Use the browser's regular image decoder when ImageBitmap cannot decode this format.
		}
	}
	const objectUrl = URL.createObjectURL(file);
	try {
		const image = new window.Image();
		image.decoding = 'async';
		image.src = objectUrl;
		await image.decode();
		return { source: image, release: () => URL.revokeObjectURL(objectUrl) };
	} catch {
		URL.revokeObjectURL(objectUrl);
		throw new Error('El navegador no puede abrir esta imagen. Prueba con JPG, PNG o WebP.');
	}
}

export async function optimizeImageFile(
	file: File,
	options: OptimizeImageOptions = {},
): Promise<OptimizedImageResult> {
	const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
	const quality = options.quality ?? DEFAULT_QUALITY;
	const targetBytes = options.targetBytes;
	const maxSourceBytes = options.maxSourceBytes ?? DEFAULT_MAX_SOURCE_BYTES;
	const strict = options.strict ?? false;

	const original: OptimizedImageResult = {
		blob: file,
		fileName: file.name,
		originalSizeBytes: file.size,
		optimizedSizeBytes: file.size,
		wasOptimized: false,
	};

	if (!file.type.startsWith('image/')) {
		if (strict) throw new Error('Elige un archivo de imagen.');
		return original;
	}
	// Animados y vectoriales pasan sin tocar (aplanarlos perdería la animación/el vector).
	if (file.type === 'image/gif' || file.type === 'image/svg+xml') return original;
	if (file.size > maxSourceBytes) {
		if (strict) throw new Error('La imagen debe pesar menos de 12 MB.');
		return original;
	}

	let loaded: Awaited<ReturnType<typeof loadImage>>;
	try {
		loaded = await loadImage(file);
	} catch (error) {
		if (strict) throw error;
		return original;
	}

	const { source, release } = loaded;
	try {
		const sourceMax = Math.max(source.width, source.height);
		if (isAlreadyOptimizedWebp(
			{ type: file.type, size: file.size, width: source.width, height: source.height },
			maxDimension,
			targetBytes ?? DEFAULT_SKIP_WEBP_MAX_BYTES,
		)) {
			return original;
		}

		const renderAt = async (dimension: number, q: number): Promise<Blob> => {
			const scale = Math.min(1, dimension / sourceMax);
			const canvas = document.createElement('canvas');
			canvas.width = Math.max(1, Math.round(source.width * scale));
			canvas.height = Math.max(1, Math.round(source.height * scale));
			const context = canvas.getContext('2d');
			if (!context) throw new Error('No se pudo procesar la imagen.');
			context.drawImage(source, 0, 0, canvas.width, canvas.height);
			return new Promise<Blob>((resolve, reject) => {
				canvas.toBlob(value => value ? resolve(value) : reject(new Error('No se pudo comprimir la imagen.')), 'image/webp', q);
			});
		};

		const resultFor = (blob: Blob): OptimizedImageResult => ({
			blob,
			fileName: webpFileName(file.name),
			originalSizeBytes: file.size,
			optimizedSizeBytes: blob.size,
			wasOptimized: true,
		});

		if (targetBytes) {
			const ladder = [quality, 0.68, 0.54, 0.42].filter((q, i, arr) => q <= quality && arr.indexOf(q) === i);
			let dimension = Math.min(maxDimension, sourceMax);
			while (true) {
				for (const q of ladder) {
					const blob = await renderAt(dimension, q);
					if (!['image/webp', 'image/png', 'image/jpeg'].includes(blob.type)) continue;
					if (blob.size <= targetBytes) return resultFor(blob);
				}
				if (dimension <= 580) break;
				dimension = Math.max(580, Math.floor(dimension * 0.8));
			}
			if (strict) {
				throw new Error(`No se pudo comprimir la imagen por debajo de ${Math.round(targetBytes / 1024)} KB.`);
			}
		}

		const blob = await renderAt(Math.min(maxDimension, sourceMax), quality);
		if (!['image/webp', 'image/png', 'image/jpeg'].includes(blob.type) || blob.size >= file.size) {
			return original;
		}
		return resultFor(blob);
	} finally {
		release();
	}
}

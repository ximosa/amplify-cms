import { getCurrentSession } from '../../auth/auth.service';
import { optimizeImageFile } from './optimize-image';

interface LibraryImage {
	id: string;
	fileName: string;
	contentType: string;
	previewUrl: string | null;
}

function formatPickerBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaResponse {
	media?: LibraryImage[];
	error?: { message?: string };
}

export interface FeaturedImagePickerIds {
	input?: string;
	preview?: string;
	empty?: string;
	select?: string;
	remove?: string;
	dialog?: string;
	close?: string;
	library?: string;
	libraryStatus?: string;
	status?: string;
	upload?: string;
}

/** IDs completos para una instancia del picker con prefijo propio (componente FeaturedImagePicker). */
export function featuredImagePickerIds(prefix: string): FeaturedImagePickerIds {
	return {
		input: `${prefix}-id`,
		preview: `${prefix}-preview`,
		empty: `${prefix}-empty`,
		select: `${prefix}-select`,
		remove: `${prefix}-remove`,
		dialog: `${prefix}-dialog`,
		close: `${prefix}-close`,
		library: `${prefix}-library`,
		libraryStatus: `${prefix}-library-status`,
		status: `${prefix}-status`,
		upload: `${prefix}-upload`,
	};
}

const DEFAULT_IDS: Required<Omit<FeaturedImagePickerIds, 'upload'>> = {
	input: 'featured-image-id',
	preview: 'featured-image-preview',
	empty: 'featured-image-empty',
	select: 'featured-image-select',
	remove: 'featured-image-remove',
	dialog: 'featured-image-dialog',
	close: 'featured-image-close',
	library: 'featured-image-library',
	libraryStatus: 'featured-image-library-status',
	status: 'featured-image-status',
};

export function initializeFeaturedImagePicker(
	initialImageId: string | null = null,
	ids: FeaturedImagePickerIds = {},
): HTMLInputElement {
	const idInput = document.getElementById(ids.input ?? DEFAULT_IDS.input) as HTMLInputElement;
	const preview = document.getElementById(ids.preview ?? DEFAULT_IDS.preview) as HTMLImageElement;
	const empty = document.getElementById(ids.empty ?? DEFAULT_IDS.empty) as HTMLParagraphElement;
	const selectButton = document.getElementById(ids.select ?? DEFAULT_IDS.select) as HTMLButtonElement;
	const removeButton = document.getElementById(ids.remove ?? DEFAULT_IDS.remove) as HTMLButtonElement;
	const dialog = document.getElementById(ids.dialog ?? DEFAULT_IDS.dialog) as HTMLDivElement;
	const closeButton = document.getElementById(ids.close ?? DEFAULT_IDS.close) as HTMLButtonElement;
	const library = document.getElementById(ids.library ?? DEFAULT_IDS.library) as HTMLDivElement;
	const libraryStatus = document.getElementById(ids.libraryStatus ?? DEFAULT_IDS.libraryStatus) as HTMLParagraphElement;
	const status = document.getElementById(ids.status ?? DEFAULT_IDS.status) as HTMLParagraphElement;
	const uploadInput = ids.upload ? document.getElementById(ids.upload) as HTMLInputElement | null : null;
	let images: LibraryImage[] = [];
	let loaded = false;

	idInput.value = initialImageId ?? '';

	function showSelection(image: LibraryImage | undefined): void {
		if (image?.previewUrl) {
			preview.src = image.previewUrl;
			preview.alt = `Imagen destacada: ${image.fileName}`;
			preview.hidden = false;
			empty.hidden = true;
			removeButton.hidden = false;
			status.textContent = image.fileName;
			return;
		}
		preview.removeAttribute('src');
		preview.hidden = true;
		empty.hidden = false;
		removeButton.hidden = !idInput.value;
		status.textContent = initialImageId && idInput.value === initialImageId
			? 'La imagen seleccionada no está disponible en tu biblioteca.'
			: '';
	}

	function closeDialog(): void {
		dialog.hidden = true;
		dialog.classList.add('hidden');
		selectButton.focus();
	}

	function renderLibrary(): void {
		library.replaceChildren();
		const usableImages = images.filter(image => image.contentType.startsWith('image/'));
		if (usableImages.length === 0) {
			libraryStatus.textContent = 'No hay imágenes en la biblioteca de medios.';
			return;
		}
		libraryStatus.textContent = 'Elige una imagen para usarla como portada.';
		for (const image of usableImages) {
			const button = document.createElement('button');
			button.type = 'button';
			button.className = 'overflow-hidden border border-wp-border bg-white text-left transition hover:border-wp-blue focus-visible:outline-wp-blue';
			button.setAttribute('aria-label', `Seleccionar ${image.fileName}`);
			if (image.previewUrl) {
				const thumbnail = document.createElement('img');
				thumbnail.src = image.previewUrl;
				thumbnail.alt = '';
				thumbnail.loading = 'lazy';
				thumbnail.className = 'aspect-[3/2] w-full bg-[#f0f0f1] object-cover';
				button.append(thumbnail);
			} else {
				const placeholder = document.createElement('span');
				placeholder.className = 'grid aspect-[3/2] w-full place-items-center bg-[#f0f0f1] text-[11px] text-wp-muted';
				placeholder.textContent = 'Vista previa no disponible';
				button.append(placeholder);
			}
			const label = document.createElement('span');
			label.className = 'block truncate px-2 py-1.5 text-[11px] text-wp-text';
			label.textContent = image.fileName;
			button.append(label);
			button.addEventListener('click', () => {
				idInput.value = image.id;
				showSelection(image);
				closeDialog();
			});
			library.append(button);
		}
	}

	async function loadLibrary(force = false): Promise<void> {
		if (loaded && !force) return;
		libraryStatus.textContent = 'Cargando biblioteca…';
		try {
			const { data, error } = await getCurrentSession();
			if (error) throw error;
			if (!data.session) throw new Error('Tu sesión ha caducado. Inicia sesión de nuevo.');
			const response = await fetch('/api/admin/media', {
				headers: { Authorization: `Bearer ${data.session.access_token}` },
			});
			const result = await response.json().catch(() => null) as MediaResponse | null;
			if (!response.ok) throw new Error(result?.error?.message ?? 'No se pudo cargar la biblioteca.');
			images = result?.media ?? [];
			loaded = true;
			renderLibrary();
			if (idInput.value) showSelection(images.find(image => image.id === idInput.value));
		} catch (error) {
			libraryStatus.textContent = error instanceof Error ? error.message : 'No se pudo cargar la biblioteca.';
		}
	}

	selectButton.addEventListener('click', () => {
		dialog.hidden = false;
		dialog.classList.remove('hidden');
		void loadLibrary();
		closeButton.focus();
	});
	closeButton.addEventListener('click', closeDialog);
	dialog.addEventListener('click', event => {
		if (event.target === dialog) closeDialog();
	});
	dialog.addEventListener('keydown', event => {
		if (event.key === 'Escape') closeDialog();
	});
	uploadInput?.addEventListener('change', async () => {
		const file = uploadInput.files?.[0];
		if (!file) return;
		status.textContent = 'Optimizando imagen…';
		try {
			const { data, error } = await getCurrentSession();
			if (error) throw error;
			if (!data.session) throw new Error('Tu sesión ha caducado. Inicia sesión de nuevo.');
			const optimized = await optimizeImageFile(file).catch(() => null);
			status.textContent = 'Subiendo imagen…';
			const formData = new FormData();
			formData.append('file', optimized?.blob ?? file, optimized?.fileName ?? file.name);
			const response = await fetch('/api/media/upload', {
				method: 'POST',
				headers: { Authorization: `Bearer ${data.session.access_token}` },
				body: formData,
			});
			const result = await response.json().catch(() => null) as { media?: { id?: string }; error?: { message?: string } } | null;
			if (!response.ok) throw new Error(result?.error?.message ?? 'No se pudo subir la imagen.');
			const newId = result?.media?.id;
			if (!newId) throw new Error('No se pudo subir la imagen.');
			await loadLibrary(true);
			idInput.value = newId;
			showSelection(images.find(image => image.id === newId));
			if (optimized?.wasOptimized) {
				status.textContent = `${optimized.fileName} (${formatPickerBytes(optimized.originalSizeBytes)} → ${formatPickerBytes(optimized.optimizedSizeBytes)} en WebP)`;
			}
			closeDialog();
		} catch (error) {
			status.textContent = error instanceof Error ? error.message : 'No se pudo subir la imagen.';
		} finally {
			uploadInput.value = '';
		}
	});

	removeButton.addEventListener('click', () => {
		idInput.value = '';
		initialImageId = null;
		showSelection(undefined);
	});

	if (initialImageId) void loadLibrary();
	return idInput;
}

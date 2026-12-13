import { getCurrentSession } from '../../auth/auth.service';

interface LibraryImage {
	id: string;
	fileName: string;
	contentType: string;
	previewUrl: string | null;
}

interface MediaResponse {
	media?: LibraryImage[];
	error?: { message?: string };
}

export function initializeFeaturedImagePicker(initialImageId: string | null = null): HTMLInputElement {
	const idInput = document.getElementById('featured-image-id') as HTMLInputElement;
	const preview = document.getElementById('featured-image-preview') as HTMLImageElement;
	const empty = document.getElementById('featured-image-empty') as HTMLParagraphElement;
	const selectButton = document.getElementById('featured-image-select') as HTMLButtonElement;
	const removeButton = document.getElementById('featured-image-remove') as HTMLButtonElement;
	const dialog = document.getElementById('featured-image-dialog') as HTMLDivElement;
	const closeButton = document.getElementById('featured-image-close') as HTMLButtonElement;
	const library = document.getElementById('featured-image-library') as HTMLDivElement;
	const libraryStatus = document.getElementById('featured-image-library-status') as HTMLParagraphElement;
	const status = document.getElementById('featured-image-status') as HTMLParagraphElement;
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

	async function loadLibrary(): Promise<void> {
		if (loaded) return;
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
	removeButton.addEventListener('click', () => {
		idInput.value = '';
		initialImageId = null;
		showSelection(undefined);
	});

	if (initialImageId) void loadLibrary();
	return idInput;
}

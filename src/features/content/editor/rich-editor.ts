import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';

const MAX_SOURCE_SIZE = 12 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1800;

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
		const image = new Image();
		image.decoding = 'async';
		image.src = objectUrl;
		await image.decode();
		return { source: image, release: () => URL.revokeObjectURL(objectUrl) };
	} catch {
		URL.revokeObjectURL(objectUrl);
		throw new Error('El navegador no puede abrir esta imagen. Prueba con JPG, PNG o WebP.');
	}
}

async function compressImage(file: File): Promise<string> {
	if (!file.type.startsWith('image/')) throw new Error('Elige un archivo de imagen.');
	if (file.size > MAX_SOURCE_SIZE) throw new Error('La imagen debe pesar menos de 12 MB.');
	const { source, release } = await loadImage(file);
	try {
		const width = source.width;
		const height = source.height;
		const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(width * scale));
		canvas.height = Math.max(1, Math.round(height * scale));
		const context = canvas.getContext('2d');
		if (!context) throw new Error('No se pudo procesar la imagen.');
		context.drawImage(source, 0, 0, canvas.width, canvas.height);
		const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('No se pudo comprimir la imagen.')), 'image/webp', 0.82));
		if (blob.size > 2 * 1024 * 1024) throw new Error('La imagen sigue pesando demasiado después de comprimirla.');
		return await new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(String(reader.result));
			reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
			reader.readAsDataURL(blob);
		});
	} finally {
		release();
	}
}

export function createRichEditor(element: HTMLElement, toolbar: HTMLElement, initialContent = '') {
	const startingContent = initialContent && !/<[a-z][\s\S]*>/i.test(initialContent)
		? `<p>${initialContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>')}</p>`
		: initialContent;
	const editor = new Editor({
		element,
		content: startingContent || '<p></p>',
		extensions: [
			StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
			Image.configure({ allowBase64: true, inline: false, HTMLAttributes: { loading: 'lazy' } }),
		],
		editorProps: { attributes: { class: 'rich-content', 'aria-label': 'Contenido del artículo' } },
	});

	const fileInput = document.createElement('input');
	fileInput.type = 'file';
	fileInput.accept = 'image/*';
	fileInput.hidden = true;
	toolbar.after(fileInput);
	fileInput.addEventListener('change', async () => {
		const file = fileInput.files?.[0];
		if (!file) return;
		const uploadButton = toolbar.querySelector<HTMLButtonElement>('[data-editor-action="upload"]');
		if (uploadButton) uploadButton.disabled = true;
		try {
			const src = await compressImage(file);
			const alt = window.prompt('Texto alternativo para la imagen (opcional):', file.name.replace(/\.[^.]+$/, '')) ?? '';
			editor.chain().focus().setImage({ src, alt }).run();
		} catch (error) {
			window.alert(error instanceof Error ? error.message : 'No se pudo cargar la imagen.');
		} finally {
			fileInput.value = '';
			if (uploadButton) uploadButton.disabled = false;
		}
	});

	const actions: Record<string, () => void> = {
		bold: () => { editor.chain().focus().toggleBold().run(); },
		italic: () => { editor.chain().focus().toggleItalic().run(); },
		underline: () => { editor.chain().focus().toggleUnderline().run(); },
		heading: () => { editor.chain().focus().toggleHeading({ level: 2 }).run(); },
		bullet: () => { editor.chain().focus().toggleBulletList().run(); },
		ordered: () => { editor.chain().focus().toggleOrderedList().run(); },
		quote: () => { editor.chain().focus().toggleBlockquote().run(); },
		link: () => {
			if (editor.isActive('link')) { editor.chain().focus().unsetLink().run(); return; }
			const href = window.prompt('Pega la dirección del enlace (https://…).');
			if (href && /^https:\/\//i.test(href)) editor.chain().focus().setLink({ href }).run();
			else if (href) window.alert('El enlace debe empezar por https://');
		},
		image: () => {
			const src = window.prompt('Pega la dirección https:// de la imagen.');
			if (src && /^https:\/\//i.test(src)) editor.chain().focus().setImage({ src, alt: '' }).run();
			else if (src) window.alert('La imagen debe tener una dirección https://');
		},
		upload: () => fileInput.click(),
		undo: () => { editor.chain().focus().undo().run(); },
		redo: () => { editor.chain().focus().redo().run(); },
	};
	toolbar.addEventListener('mousedown', event => { if ((event.target as HTMLElement).closest('button')) event.preventDefault(); });
	toolbar.addEventListener('click', event => {
		const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-editor-action]');
		if (button) actions[button.dataset.editorAction ?? '']?.();
	});
	return editor;
}

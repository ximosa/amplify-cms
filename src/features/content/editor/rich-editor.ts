import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import { uploadMediaImage } from '../media/media.service';
import { optimizeImageFile } from '../media/optimize-image';

export function createRichEditor(element: HTMLElement, toolbar: HTMLElement, initialContent = '') {
	const startingContent = initialContent && !/<[a-z][\s\S]*>/i.test(initialContent)
		? `<p>${initialContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>')}</p>`
		: initialContent;
	const editor = new Editor({
		element,
		content: startingContent || '<p></p>',
		extensions: [
			StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true } }),
			ImageExtension.configure({ allowBase64: true, inline: false, HTMLAttributes: { loading: 'lazy' } }),
		],
		editorProps: { attributes: { class: 'rich-content', 'aria-label': 'Contenido del artículo' } },
	});

	const fileInput = document.createElement('input');
	fileInput.type = 'file';
	fileInput.accept = 'image/*';
	fileInput.hidden = true;
	toolbar.after(fileInput);

	const inlineBar = toolbar.querySelector<HTMLElement>('[data-editor-bar]');
	const inlineInput = toolbar.querySelector<HTMLInputElement>('[data-editor-input]');
	const inlineApply = toolbar.querySelector<HTMLButtonElement>('[data-editor-apply]');
	const inlineCancel = toolbar.querySelector<HTMLButtonElement>('[data-editor-cancel]');
	const inlineError = toolbar.querySelector<HTMLElement>('[data-editor-error]');

	let pendingSubmit: ((value: string) => boolean | void | Promise<boolean | void>) | null = null;

	function showToolbarError(message: string) {
		if (!inlineError) return;
		inlineError.textContent = message;
		inlineError.hidden = false;
	}

	function clearToolbarError() {
		if (!inlineError) return;
		inlineError.textContent = '';
		inlineError.hidden = true;
	}

	function closePrompt() {
		pendingSubmit = null;
		if (inlineBar) inlineBar.hidden = true;
		if (inlineInput) inlineInput.value = '';
		clearToolbarError();
	}

	function openPrompt(placeholder: string, initialValue: string, onSubmit: (value: string) => boolean | void | Promise<boolean | void>) {
		if (!inlineBar || !inlineInput) {
			const value = window.prompt(placeholder, initialValue);
			if (value !== null) void Promise.resolve(onSubmit(value)).catch(error => showToolbarError(error instanceof Error ? error.message : 'No se pudo completar la acción.'));
			return;
		}
		clearToolbarError();
		pendingSubmit = onSubmit;
		inlineInput.placeholder = placeholder;
		inlineInput.value = initialValue;
		inlineBar.hidden = false;
		inlineInput.focus();
		inlineInput.select();
	}

	async function submitPrompt() {
		if (!pendingSubmit || !inlineInput) return;
		const applyLabel = inlineApply?.textContent;
		if (inlineApply) { inlineApply.disabled = true; inlineApply.textContent = 'Subiendo…'; }
		if (inlineCancel) inlineCancel.disabled = true;
		try {
			const shouldClose = await pendingSubmit(inlineInput.value.trim());
			if (shouldClose !== false) {
				closePrompt();
				editor.commands.focus();
			}
		} catch (error) {
			showToolbarError(error instanceof Error ? error.message : 'No se pudo completar la acción.');
		} finally {
			if (inlineApply) { inlineApply.disabled = false; inlineApply.textContent = applyLabel ?? 'Aplicar'; }
			if (inlineCancel) inlineCancel.disabled = false;
		}
	}

	inlineApply?.addEventListener('click', submitPrompt);
	inlineCancel?.addEventListener('click', () => {
		closePrompt();
		editor.commands.focus();
	});
	inlineInput?.addEventListener('keydown', event => {
		if (event.key === 'Enter') {
			event.preventDefault();
			submitPrompt();
		} else if (event.key === 'Escape') {
			event.preventDefault();
			closePrompt();
			editor.commands.focus();
		}
	});

	fileInput.addEventListener('change', async () => {
		const file = fileInput.files?.[0];
		if (!file) return;
		const uploadButton = toolbar.querySelector<HTMLButtonElement>('[data-editor-action="upload"]');
		if (uploadButton) uploadButton.disabled = true;
		clearToolbarError();
		try {
			const optimized = await optimizeImageFile(file, { maxDimension: 1800, quality: 0.82, targetBytes: 600 * 1024, strict: true });
			const defaultAlt = file.name.replace(/\.[^.]+$/, '');
			openPrompt('Texto alternativo para la imagen (opcional)', defaultAlt, async alt => {
				const src = await uploadMediaImage(optimized.fileName, optimized.blob);
				editor.chain().focus().setImage({ src, alt }).run();
			});
		} catch (error) {
			showToolbarError(error instanceof Error ? error.message : 'No se pudo cargar la imagen.');
		} finally {
			fileInput.value = '';
			if (uploadButton) uploadButton.disabled = false;
		}
	});

	const toggleStates: Array<[string, () => boolean]> = [
		['bold', () => editor.isActive('bold')],
		['italic', () => editor.isActive('italic')],
		['underline', () => editor.isActive('underline')],
		['heading', () => editor.isActive('heading', { level: 2 })],
		['heading3', () => editor.isActive('heading', { level: 3 })],
		['bullet', () => editor.isActive('bulletList')],
		['ordered', () => editor.isActive('orderedList')],
		['quote', () => editor.isActive('blockquote')],
		['link', () => editor.isActive('link')],
	];

	function syncToolbarState() {
		for (const [action, isActive] of toggleStates) {
			const button = toolbar.querySelector<HTMLButtonElement>(`[data-editor-action="${action}"]`);
			if (!button) continue;
			const active = isActive();
			button.classList.toggle('is-active', active);
			button.setAttribute('aria-pressed', active ? 'true' : 'false');
		}
		const undoButton = toolbar.querySelector<HTMLButtonElement>('[data-editor-action="undo"]');
		if (undoButton) undoButton.disabled = !editor.can().undo();
		const redoButton = toolbar.querySelector<HTMLButtonElement>('[data-editor-action="redo"]');
		if (redoButton) redoButton.disabled = !editor.can().redo();
	}

	editor.on('selectionUpdate', syncToolbarState);
	editor.on('transaction', syncToolbarState);
	syncToolbarState();

	const actions: Record<string, () => void> = {
		bold: () => { editor.chain().focus().toggleBold().run(); },
		italic: () => { editor.chain().focus().toggleItalic().run(); },
		underline: () => { editor.chain().focus().toggleUnderline().run(); },
		heading: () => { editor.chain().focus().toggleHeading({ level: 2 }).run(); },
		heading3: () => { editor.chain().focus().toggleHeading({ level: 3 }).run(); },
		bullet: () => { editor.chain().focus().toggleBulletList().run(); },
		ordered: () => { editor.chain().focus().toggleOrderedList().run(); },
		quote: () => { editor.chain().focus().toggleBlockquote().run(); },
		link: () => {
			if (editor.isActive('link')) { editor.chain().focus().unsetLink().run(); return; }
			openPrompt('Pega la dirección del enlace (https://…)', '', href => {
				if (!href) return true;
				if (!/^https:\/\//i.test(href)) {
					showToolbarError('El enlace debe empezar por https://');
					return false;
				}
				editor.chain().focus().setLink({ href }).run();
			});
		},
		image: () => {
			openPrompt('Pega la dirección https:// de la imagen', '', src => {
				if (!src) return true;
				if (!/^https:\/\//i.test(src)) {
					showToolbarError('La imagen debe tener una dirección https://');
					return false;
				}
				editor.chain().focus().setImage({ src, alt: '' }).run();
			});
		},
		upload: () => fileInput.click(),
		undo: () => { editor.chain().focus().undo().run(); },
		redo: () => { editor.chain().focus().redo().run(); },
	};
	toolbar.addEventListener('mousedown', event => { if ((event.target as HTMLElement).closest('button[data-editor-action]')) event.preventDefault(); });
	toolbar.addEventListener('click', event => {
		const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-editor-action]');
		if (button) actions[button.dataset.editorAction ?? '']?.();
	});
	return editor;
}

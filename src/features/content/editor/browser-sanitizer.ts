const ALLOWED_TAGS = new Set([
	'p', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'code', 'pre',
	'blockquote', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'hr', 'a', 'img',
	'span', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

const DROP_SUBTREE_TAGS = new Set([
	'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math',
	'noscript', 'template', 'form', 'input', 'textarea', 'button', 'select',
]);

const SAFE_LINK_HREF = /^(?:https?:\/\/|mailto:|#)/i;
const SAFE_IMAGE_SRC = /^(?:https:\/\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$|data:image\/(?:webp|png|jpeg|gif|avif);base64,)/i;
const SAFE_DIMENSION = /^\d{1,4}$/;

function sanitizeNode(node: Node, doc: Document): Node | null {
	if (node.nodeType === Node.TEXT_NODE) {
		return doc.createTextNode(node.textContent ?? '');
	}
	if (node.nodeType !== Node.ELEMENT_NODE) return null;

	const el = node as Element;
	const tag = el.tagName.toLowerCase();
	if (DROP_SUBTREE_TAGS.has(tag)) return null;

	if (!ALLOWED_TAGS.has(tag)) {
		const fragment = doc.createDocumentFragment();
		for (const child of el.childNodes) {
			const cleanChild = sanitizeNode(child, doc);
			if (cleanChild) fragment.appendChild(cleanChild);
		}
		return fragment;
	}

	if (tag === 'img') {
		const src = el.getAttribute('src') ?? '';
		if (!SAFE_IMAGE_SRC.test(src)) return null;
		const cleanImg = doc.createElement('img');
		cleanImg.setAttribute('src', src);
		cleanImg.setAttribute('alt', el.getAttribute('alt') ?? '');
		cleanImg.setAttribute('loading', 'lazy');
		const title = el.getAttribute('title');
		if (title) cleanImg.setAttribute('title', title);
		const width = el.getAttribute('width');
		if (width && SAFE_DIMENSION.test(width)) cleanImg.setAttribute('width', width);
		const height = el.getAttribute('height');
		if (height && SAFE_DIMENSION.test(height)) cleanImg.setAttribute('height', height);
		return cleanImg;
	}

	const cleanEl = doc.createElement(tag);
	if (tag === 'a') {
		const href = el.getAttribute('href') ?? '';
		if (SAFE_LINK_HREF.test(href)) cleanEl.setAttribute('href', href);
		const name = el.getAttribute('name');
		if (name) cleanEl.setAttribute('name', name);
		const target = el.getAttribute('target');
		if (target === '_blank') {
			cleanEl.setAttribute('target', '_blank');
			const relParts = new Set((el.getAttribute('rel') ?? '').split(/\s+/).filter(Boolean));
			relParts.add('noopener');
			relParts.add('noreferrer');
			cleanEl.setAttribute('rel', [...relParts].join(' '));
		} else {
			const rel = el.getAttribute('rel');
			if (rel) cleanEl.setAttribute('rel', rel);
		}
	}

	for (const child of el.childNodes) {
		const cleanChild = sanitizeNode(child, doc);
		if (cleanChild) cleanEl.appendChild(cleanChild);
	}
	return cleanEl;
}

/** Sanitizes HTML in the browser using an inert DOMParser document. */
export function sanitizeHtmlInBrowser(content: string | null | undefined): string {
	if (!content) return '';
	if (typeof DOMParser === 'undefined') return content;
	const doc = new DOMParser().parseFromString(content, 'text/html');
	const container = doc.createElement('div');
	for (const child of doc.body.childNodes) {
		const cleanChild = sanitizeNode(child, doc);
		if (cleanChild) container.appendChild(cleanChild);
	}
	return container.innerHTML;
}

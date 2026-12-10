import DOMPurify from 'isomorphic-dompurify';

const SAFE_LINK_HREF = /^(?:https?:\/\/|mailto:|#)/i;
const SAFE_IMAGE_SRC = /^(?:https:\/\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$|data:image\/(?:webp|png|jpeg|gif|avif);base64,)/i;
const SAFE_DIMENSION = /^\d{1,4}$/;
const ALLOWED_URI_REGEXP = /^(?:(?:https?|mailto):|\/api\/media\/|data:image\/(?:webp|png|jpeg|gif|avif);base64,|#)/i;

const ALLOWED_POST_TAGS = [
	'address', 'article', 'aside', 'footer', 'header', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
	'hgroup', 'main', 'nav', 'section', 'blockquote', 'dd', 'div', 'dl', 'dt', 'figcaption',
	'figure', 'hr', 'li', 'ol', 'p', 'pre', 'ul', 'a', 'abbr', 'b', 'bdi', 'bdo', 'br',
	'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 'rb', 'rp', 'rt', 'rtc',
	'ruby', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr',
	'caption', 'col', 'colgroup', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'img',
];

const LINK_ATTRS = new Set(['href', 'name', 'target', 'rel']);
const IMAGE_LAYOUT_ATTRS = new Set(['src', 'alt', 'title', 'width', 'height', 'loading']);
const IMAGE_PREVIEW_ATTRS = new Set(['src', 'alt', 'title']);

function normalizeAnchorElement(anchor: Element): void {
	for (const attr of [...anchor.attributes]) {
		if (!LINK_ATTRS.has(attr.name)) anchor.removeAttribute(attr.name);
	}
	const href = anchor.getAttribute('href');
	if (href !== null && !SAFE_LINK_HREF.test(href)) {
		anchor.removeAttribute('href');
	}
	if (anchor.getAttribute('target') === '_blank' || anchor.hasAttribute('href')) {
		const relParts = new Set((anchor.getAttribute('rel') ?? '').split(/\s+/).filter(Boolean));
		relParts.add('noopener');
		relParts.add('noreferrer');
		anchor.setAttribute('rel', [...relParts].join(' '));
	}
	if (anchor.getAttribute('target') !== '_blank') {
		anchor.removeAttribute('target');
	}
}

function normalizeImageElement(img: Element, includeLayoutAttributes: boolean): boolean {
	const src = img.getAttribute('src') ?? '';
	if (!SAFE_IMAGE_SRC.test(src)) {
		img.remove();
		return false;
	}
	const allowed = includeLayoutAttributes ? IMAGE_LAYOUT_ATTRS : IMAGE_PREVIEW_ATTRS;
	for (const attr of [...img.attributes]) {
		if (!allowed.has(attr.name)) img.removeAttribute(attr.name);
	}
	img.setAttribute('src', src);
	img.setAttribute('alt', img.getAttribute('alt') ?? '');
	if (!img.getAttribute('title')) img.removeAttribute('title');
	if (!includeLayoutAttributes) return true;

	img.setAttribute('loading', 'lazy');
	const width = img.getAttribute('width');
	if (!width || !SAFE_DIMENSION.test(width)) img.removeAttribute('width');
	const height = img.getAttribute('height');
	if (!height || !SAFE_DIMENSION.test(height)) img.removeAttribute('height');
	return true;
}

export function sanitizePostContent(content: string | null | undefined): string {
	if (!content) return '';
	const root = DOMPurify.sanitize(content, {
		ALLOWED_TAGS: ALLOWED_POST_TAGS,
		ALLOWED_ATTR: [...LINK_ATTRS, ...IMAGE_LAYOUT_ATTRS],
		ADD_ATTR: ['target', 'width', 'height'],
		ALLOW_DATA_ATTR: false,
		ALLOWED_URI_REGEXP,
		RETURN_DOM: true,
	});
	if (!root) return '';

	for (const el of [...root.querySelectorAll('*')]) {
		const tag = el.tagName.toLowerCase();
		if (tag === 'a') {
			normalizeAnchorElement(el);
		} else if (tag === 'img') {
			normalizeImageElement(el, true);
		} else {
			for (const attr of [...el.attributes]) el.removeAttribute(attr.name);
		}
	}
	return root.innerHTML;
}

export function firstPostImageMarkup(content: string | null | undefined): string {
	if (!content) return '';
	const root = DOMPurify.sanitize(content, {
		ALLOWED_TAGS: ['img'],
		ALLOWED_ATTR: [...IMAGE_PREVIEW_ATTRS],
		ALLOW_DATA_ATTR: false,
		ALLOWED_URI_REGEXP,
		RETURN_DOM: true,
	});
	if (!root) return '';

	for (const img of [...root.querySelectorAll('img')]) {
		if (normalizeImageElement(img, false)) return img.outerHTML;
	}
	return '';
}

export function extractPostExcerpt(
	content: string | null | undefined,
	maxLength = 145,
	fallback = 'Una nueva idea para pensar.',
): string {
	if (!content) return fallback;
	const spaced = content.replace(/<\/(?:p|h[1-6]|li|blockquote|div|br)\b[^>]*>/gi, ' ');
	const root = DOMPurify.sanitize(spaced, {
		ALLOWED_TAGS: [],
		ALLOWED_ATTR: [],
		KEEP_CONTENT: true,
		RETURN_DOM: true,
	});
	const plain = (root?.textContent ?? '').replace(/\s+/g, ' ').trim();
	if (!plain) return fallback;
	if (plain.length <= maxLength) return plain;
	return `${plain.slice(0, maxLength).trimEnd()}…`;
}

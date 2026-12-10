import sanitizeHtml from 'sanitize-html';

const SAFE_IMAGE_SRC = /^(?:https:\/\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$|data:image\/(?:webp|png|jpeg|gif|avif);base64,)/i;
const SAFE_DIMENSION = /^\d{1,4}$/;

function sanitizeImageAttributes(attributes: Record<string, string>, includeLayoutAttributes: boolean): Record<string, string> {
	const result: Record<string, string> = {
		src: attributes.src ?? '',
		alt: attributes.alt ?? '',
	};
	if (attributes.title) result.title = attributes.title;
	if (!includeLayoutAttributes) return result;
	result.loading = 'lazy';
	if (attributes.width && SAFE_DIMENSION.test(attributes.width)) result.width = attributes.width;
	if (attributes.height && SAFE_DIMENSION.test(attributes.height)) result.height = attributes.height;
	return result;
}

function createImageTransformer(includeLayoutAttributes: boolean): sanitizeHtml.Transformer {
	return (_tagName, attributes) => {
		const src = attributes.src ?? '';
		if (!SAFE_IMAGE_SRC.test(src)) return { tagName: 'span', attribs: {} };
		return {
			tagName: 'img',
			attribs: sanitizeImageAttributes(attributes, includeLayoutAttributes),
		};
	};
}

export function sanitizePostContent(content: string | null | undefined): string {
	if (!content) return '';
	return sanitizeHtml(content, {
		allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'u', 'h2', 'h3'],
		allowedAttributes: {
			a: ['href', 'name', 'target', 'rel'],
			img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
		},
		allowedSchemes: ['http', 'https', 'mailto', 'data'],
		allowedSchemesByTag: { a: ['http', 'https', 'mailto'], img: ['https', 'data'] },
		transformTags: {
			a: (_tagName, attributes) => {
				if (attributes.target !== '_blank') return { tagName: 'a', attribs: attributes };
				const relParts = new Set((attributes.rel ?? '').split(/\s+/).filter(Boolean));
				relParts.add('noopener');
				relParts.add('noreferrer');
				return {
					tagName: 'a',
					attribs: { ...attributes, rel: [...relParts].join(' ') },
				};
			},
			img: createImageTransformer(true),
		},
	});
}

export function firstPostImageMarkup(content: string | null | undefined): string {
	if (!content) return '';
	const sanitizedImages = sanitizeHtml(content, {
		allowedTags: ['img'],
		allowedAttributes: { img: ['src', 'alt', 'title'] },
		allowedSchemes: ['https', 'data'],
		allowedSchemesByTag: { img: ['https', 'data'] },
		transformTags: {
			img: createImageTransformer(false),
		},
	});
	return sanitizedImages.match(/<img\b[^>]*>/i)?.[0] ?? '';
}

function decodePlainEntities(value: string): string {
	return value
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&amp;/g, '&');
}

export function extractPostExcerpt(
	content: string | null | undefined,
	maxLength = 145,
	fallback = 'Una nueva idea para pensar.',
): string {
	if (!content) return fallback;
	const spaced = content.replace(/<\/(?:p|h[1-6]|li|blockquote|div|br)\b[^>]*>/gi, ' ');
	const plain = decodePlainEntities(
		sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} }),
	)
		.replace(/\s+/g, ' ')
		.trim();
	if (!plain) return fallback;
	if (plain.length <= maxLength) return plain;
	return `${plain.slice(0, maxLength).trimEnd()}…`;
}

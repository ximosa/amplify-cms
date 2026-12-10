import sanitizeHtml from 'sanitize-html';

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
			img: (_tagName, attributes) => {
				const src = attributes.src ?? '';
				const safeSrc = /^https:\/\//i.test(src) || /^data:image\/(?:webp|png|jpeg|gif|avif);base64,/i.test(src);
				return {
					tagName: safeSrc ? 'img' : 'span',
					attribs: safeSrc ? { src, alt: attributes.alt ?? '', loading: 'lazy' } : {},
				};
			},
		},
	});
}

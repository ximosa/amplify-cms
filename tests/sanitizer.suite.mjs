import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerSanitizerTests(load) {
	describe('content-sanitizer', () => {
		it('sanitizes dangerous tags, attributes, and enforces rel on blank links', async () => {
			const { sanitizePostContent } = await load('/src/features/content/editor/content-sanitizer.ts');
			const html = [
				'<h2>Título</h2>',
				'<p>Texto <a href="https://example.com" target="_blank">externo</a></p>',
				'<script>alert(1)</script>',
				'<img src="https://example.com/pic.webp" alt="foto" width="600" height="400" onerror="evil()">',
				'<img src="http://insecure.example.com/pic.jpg" alt="insegura">',
			].join('');

			const clean = sanitizePostContent(html);
			assert.ok(clean.includes('<h2>Título</h2>'));
			assert.ok(clean.includes('rel="noopener noreferrer"'));
			assert.ok(!clean.includes('<script>'));
			assert.ok(!clean.includes('onerror'));
			assert.ok(clean.includes('width="600"'));
			assert.ok(clean.includes('height="400"'));
			assert.ok(clean.includes('loading="lazy"'));
			assert.ok(!clean.includes('http://insecure.example.com'));
		});

		it('extracts only the first safe image markup', async () => {
			const { firstPostImageMarkup } = await load('/src/features/content/editor/content-sanitizer.ts');
			const html = '<img src="http://bad.test/a.png"><p>Hola</p><img src="data:image/webp;base64,AAAA" alt="uno"><img src="https://ok.test/2.png">';
			const img = firstPostImageMarkup(html);
			assert.equal(img, '<img src="data:image/webp;base64,AAAA" alt="uno" />');
		});

		it('keeps canonical URLs for database-backed media', async () => {
			const { sanitizePostContent, firstPostImageMarkup } = await load('/src/features/content/editor/content-sanitizer.ts');
			const url = '/api/media/550e8400-e29b-41d4-a716-446655440000';
			assert.ok(sanitizePostContent(`<p><img src="${url}" alt="portada"></p>`).includes(`src="${url}"`));
			assert.ok(firstPostImageMarkup(`<img src="${url}" alt="portada">`).includes(`src="${url}"`));
			assert.equal(firstPostImageMarkup('<img src="/api/media/not-a-uuid">'), '');
		});

		it('extracts plain-text excerpts accurately even with base64 images and entities', async () => {
			const { extractPostExcerpt } = await load('/src/features/content/editor/content-sanitizer.ts');
			const bigImage = `data:image/webp;base64,${'A'.repeat(400)}`;
			const html = `<p>Hola &amp; bienvenido</p><p>Segunda línea.</p><img src="${bigImage}" alt="portada">`;

			const excerpt = extractPostExcerpt(html, 145);
			assert.equal(excerpt, 'Hola & bienvenido Segunda línea.');

			const truncated = extractPostExcerpt('<p>Uno dos tres cuatro cinco seis</p>', 12);
			assert.equal(truncated, 'Uno dos tres…');

			assert.equal(extractPostExcerpt(`<img src="${bigImage}" alt="solo">`, 145), 'Una nueva idea para pensar.');
		});
	});
}

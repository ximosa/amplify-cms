import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const ID = '550e8400-e29b-41d4-a716-446655440000';
const SIGNED = 'https://imagen-cms.s3.us-east-1.amazonaws.com/x.webp?sig=abc&exp=1';

export function registerMediaTests(load) {
	describe('media url replacement', () => {
		it('replaces the stable url in sanitizer output (src first, lazy)', async () => {
			const { sanitizePostContent } = await load('/src/features/content/editor/content-sanitizer.ts');
			const { replaceMediaUrls } = await load('/src/features/content/media/media.server.ts');
			const clean = sanitizePostContent(`<p>x</p><img src="/api/media/${ID}" alt="foto">`);
			assert.ok(clean.includes(`<img src="/api/media/${ID}"`));
			const out = replaceMediaUrls(clean, new Map([[ID, SIGNED]]));
			assert.ok(out.includes(`src="https://imagen-cms.s3.us-east-1.amazonaws.com/x.webp?sig=abc&amp;exp=1"`));
			assert.ok(!out.includes('/api/media/'));
		});

		it('matches src in any position, case, quotes and spacing', async () => {
			const { replaceMediaUrls } = await load('/src/features/content/media/media.server.ts');
			const urls = new Map([[ID, SIGNED]]);
			const cases = [
				`<img alt="a" width="10" src="/api/media/${ID}">`,
				`<img src='/api/media/${ID.toUpperCase()}' alt="b">`,
				`<IMG SRC = "/api/media/${ID}">`,
				`<img\nsrc="/api/media/${ID}">`,
			];
			for (const html of cases) {
				const out = replaceMediaUrls(html, urls);
				assert.ok(out.includes('imagen-cms.s3'), html);
				assert.ok(!out.includes('/api/media/'), html);
			}
		});

		it('does not touch data-src and leaves unknown ids intact', async () => {
			const { replaceMediaUrls } = await load('/src/features/content/media/media.server.ts');
			const trap = `<img data-src="/api/media/${ID}" src="https://ok.test/a.jpg">`;
			assert.equal(replaceMediaUrls(trap, new Map([[ID, SIGNED]])), trap);
			const unknown = `<img src="/api/media/${ID}">`;
			assert.equal(replaceMediaUrls(unknown, new Map()), unknown);
		});

		it('extracts media ids case-insensitively and deduplicates', async () => {
			const { extractMediaIds } = await load('/src/features/content/media/media.server.ts');
			assert.deepEqual(extractMediaIds(`<img src="/api/media/${ID}"><img src="/api/media/${ID.toUpperCase()}">`), [ID]);
			assert.deepEqual(extractMediaIds('<p>sin imágenes</p>'), []);
		});
	});
}

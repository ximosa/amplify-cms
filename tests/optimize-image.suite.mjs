import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerOptimizeImageTests(load) {
	describe('optimize-image helpers', () => {
		it('builds clean .webp file names', async () => {
			const { webpFileName } = await load('/src/features/content/media/optimize-image.ts');
			assert.equal(webpFileName('foto-grande.JPG'), 'foto-grande.webp');
			assert.equal(webpFileName('mi imagen (1).png'), 'mi-imagen-1.webp');
			assert.equal(webpFileName('.png'), 'imagen.webp');
			assert.equal(webpFileName('sin-extension'), 'sin-extension.webp');
		});

		it('skips recompression only for small-enough WebP within limits', async () => {
			const { isAlreadyOptimizedWebp } = await load('/src/features/content/media/optimize-image.ts');
			assert.equal(isAlreadyOptimizedWebp({ type: 'image/webp', size: 300_000, width: 1200, height: 800 }, 1920, 600 * 1024), true);
			assert.equal(isAlreadyOptimizedWebp({ type: 'image/webp', size: 900_000, width: 1200, height: 800 }, 1920, 600 * 1024), false);
			assert.equal(isAlreadyOptimizedWebp({ type: 'image/webp', size: 100_000, width: 4000, height: 3000 }, 1920, 600 * 1024), false);
			assert.equal(isAlreadyOptimizedWebp({ type: 'image/png', size: 100_000, width: 800, height: 600 }, 1920, 600 * 1024), false);
		});
	});
}

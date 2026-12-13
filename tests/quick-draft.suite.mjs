import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerQuickDraftTests(load) {
	describe('quick draft', () => {
		it('builds a readable slug from an accented title and suffix', async () => {
			const { buildQuickDraftSlug } = await load('/src/features/content/posts/quick-draft.ts');
			assert.equal(buildQuickDraftSlug('  Mi primer artículo  ', 'AbC123'), 'mi-primer-articulo-abc123');
			assert.equal(buildQuickDraftSlug('¿?¡!'), 'borrador');
		});

		it('escapes plain text and keeps blank-line paragraphs', async () => {
			const { quickDraftHtml } = await load('/src/features/content/posts/quick-draft.ts');
			assert.equal(
				quickDraftHtml('Hola <mundo>\nsegunda línea\n\nOtro "párrafo" & más'),
				'<p>Hola &lt;mundo&gt;<br>segunda línea</p><p>Otro &quot;párrafo&quot; &amp; más</p>',
			);
			assert.equal(quickDraftHtml('   '), null);
		});
	});
}

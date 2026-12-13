import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

export function registerNavigationTests(load) {
	describe('navigation resolvePublicNavItems', () => {
		it('resolves published pages in order and drops unpublished ones', async () => {
			const { resolvePublicNavItems } = await load('/src/features/navigation/navigation.ts');
			const pages = new Map([[1, { title: 'Acerca de', slug: 'acerca-de' }]]);
			const items = resolvePublicNavItems([
				{ page_entry_id: 2, label: null, url: null, open_new_tab: false },
				{ page_entry_id: 1, label: null, url: null, open_new_tab: true },
			], pages);
			assert.deepEqual(items, [{ label: 'Acerca de', href: '/pages/acerca-de', openNewTab: true }]);
		});

		it('uses the custom label for pages when present', async () => {
			const { resolvePublicNavItems } = await load('/src/features/navigation/navigation.ts');
			const pages = new Map([[1, { title: 'Acerca de', slug: 'acerca-de' }]]);
			const items = resolvePublicNavItems([
				{ page_entry_id: 1, label: 'Nosotros', url: null, open_new_tab: false },
			], pages);
			assert.equal(items[0].label, 'Nosotros');
		});

		it('keeps safe custom links and rejects unsafe hrefs', async () => {
			const { resolvePublicNavItems, isSafeNavHref } = await load('/src/features/navigation/navigation.ts');
			const items = resolvePublicNavItems([
				{ page_entry_id: null, label: 'Blog', url: '/posts/hola', open_new_tab: false },
				{ page_entry_id: null, label: 'Web', url: 'https://example.com', open_new_tab: true },
				{ page_entry_id: null, label: 'Evil', url: '//evil.example', open_new_tab: false },
				{ page_entry_id: null, label: 'JS', url: 'javascript:alert(1)', open_new_tab: false },
				{ page_entry_id: null, label: '', url: '/otra', open_new_tab: false },
			], new Map());
			assert.deepEqual(items.map(item => item.href), ['/posts/hola', 'https://example.com']);
			assert.equal(isSafeNavHref('/pages/x'), true);
			assert.equal(isSafeNavHref('\\\\evil'), false);
			assert.equal(isSafeNavHref(''), false);
		});
	});
}

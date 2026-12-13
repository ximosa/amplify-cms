import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

function createMemoryPostRepo(initialPosts = []) {
	let seq = 1;
	const posts = new Map(initialPosts.map(post => [String(post.id), { ...post }]));
	const categories = new Map();
	let failNextReplace = false;

	return {
		setFailNextReplace(value) {
			failNextReplace = value;
		},
		getCategories(postId) {
			return categories.get(String(postId)) ?? [];
		},
		async listPublished() { return [...posts.values()].filter(p => p.status === 'published'); },
		async listPublishedPage(page, pageSize) {
			const all = await this.listPublished();
			const offset = (page - 1) * pageSize;
			return { posts: all.slice(offset, offset + pageSize), page, pageSize, hasMore: all.length > offset + pageSize };
		},
		async findPublishedBySlug(slug) { return [...posts.values()].find(p => p.slug === slug && p.status === 'published') ?? null; },
		async findPublishedById(id) { return [...posts.values()].find(p => String(p.id) === id && p.status === 'published') ?? null; },
		async listReadable() { return [...posts.values()]; },
		async listReadablePage(page, pageSize) {
			const all = await this.listReadable();
			const offset = (page - 1) * pageSize;
			return { posts: all.slice(offset, offset + pageSize), page, pageSize, hasMore: all.length > offset + pageSize };
		},
		async findReadableById(id) { return posts.get(String(id)) ?? null; },
		async findReadableBySlug(slug) { return [...posts.values()].find(p => p.slug === slug) ?? null; },
		async listVisibleToCurrentUser(authorId) {
			return [...posts.values()].filter(p => !authorId || p.author_id === authorId);
		},
		async findEditableById(id) { return posts.get(String(id)) ?? null; },
		async create(input) {
			const id = seq++;
			const post = {
				id,
				author_id: 'user-1',
				created_at: '2026-01-01T00:00:00Z',
				updated_at: '2026-01-01T00:00:00Z',
				...input,
			};
			posts.set(String(id), post);
			return post;
		},
		async update(id, input) {
			const current = posts.get(String(id));
			if (!current) return null;
			const updated = { ...current, ...input, updated_at: '2026-01-02T00:00:00Z' };
			posts.set(String(id), updated);
			return updated;
		},
		async delete(id) { return posts.delete(String(id)); },
		async listCategoryIds(postId) { return categories.get(String(postId)) ?? []; },
		async replaceCategoryIds(postId, categoryIds) {
			if (failNextReplace) {
				failNextReplace = false;
				throw new Error('FK violation');
			}
			categories.set(String(postId), [...categoryIds]);
		},
	};
}

export function registerPostsTests(load) {
	describe('post.validation', () => {
		it('parses valid post input and deduplicates category_ids', async () => {
			const { parsePostInput } = await load('/src/features/content/posts/post.validation.ts');
			const parsed = parsePostInput({
				title: '  Mi primer artículo  ',
				slug: '  mi-primer-articulo ',
				content: '<p>Hola</p>',
				status: 'published',
				category_ids: [2, 1, 2],
			});
			assert.deepEqual(parsed, {
				title: 'Mi primer artículo',
				dek: null,
				slug: 'mi-primer-articulo',
				content: '<p>Hola</p>',
				status: 'published',
				published_at: null,
				category_ids: [2, 1],
			});
		});

		it('rejects invalid slugs, titles, and empty updates', async () => {
			const { parsePostInput, parsePostUpdate } = await load('/src/features/content/posts/post.validation.ts');
			assert.throws(() => parsePostInput({ title: '', slug: 'ok' }), { code: 'INVALID_TITLE' });
			assert.throws(() => parsePostInput({ title: 'Hola', slug: 'Con Espacios' }), { code: 'INVALID_SLUG' });
			assert.throws(() => parsePostInput({ title: 'Hola', slug: 'hola', status: 'invalido' }), { code: 'INVALID_STATUS' });
			assert.throws(() => parsePostInput({ title: 'Hola', slug: 'hola', category_ids: [0] }), { code: 'INVALID_CATEGORIES' });
			assert.throws(() => parsePostUpdate({}), { code: 'EMPTY_UPDATE' });
		});
	});

	describe('post.service', () => {
		it('sanitizes HTML content on create and update', async () => {
			const { createPostService } = await load('/src/features/content/posts/post.service.ts');
			const { sanitizePostContent } = await load('/src/features/content/editor/content-sanitizer.ts');
			const repo = createMemoryPostRepo();
			const service = createPostService(repo, { sanitizeContent: sanitizePostContent });

			const created = await service.create({
				title: 'Seguro',
				slug: 'seguro',
				content: '<p>Hola</p><script>alert(1)</script><img src="https://example.com/a.webp" onerror="alert(1)">',
				status: 'draft',
			});
			assert.ok(!created.content.includes('<script>'));
			assert.ok(!created.content.includes('onerror'));

			const updated = await service.update(String(created.id), {
				content: '<a href="javascript:alert(1)">bad</a><p>Limpio</p>',
			});
			assert.ok(!updated.content.includes('javascript:'));
			assert.ok(updated.content.includes('<p>Limpio</p>'));
		});

		it('rolls back created post when replaceCategoryIds fails', async () => {
			const { createPostService } = await load('/src/features/content/posts/post.service.ts');
			const repo = createMemoryPostRepo();
			repo.setFailNextReplace(true);
			const service = createPostService(repo);

			await assert.rejects(
				() => service.create({ title: 'Rollback', slug: 'rollback', content: '<p>x</p>', category_ids: [999] }),
				/FK violation/,
			);
			assert.equal((await repo.listReadable()).length, 0);
		});

		it('filters listVisibleToCurrentUser by authorId when provided', async () => {
			const { createPostService } = await load('/src/features/content/posts/post.service.ts');
			const repo = createMemoryPostRepo([
				{ id: 1, author_id: 'user-a', title: 'A', slug: 'a', content: '', status: 'published', created_at: '2026-01-01', updated_at: '2026-01-01' },
				{ id: 2, author_id: 'user-b', title: 'B', slug: 'b', content: '', status: 'published', created_at: '2026-01-01', updated_at: '2026-01-01' },
			]);
			const service = createPostService(repo);
			const own = await service.listVisibleToCurrentUser('user-a');
			assert.deepEqual(own.map(p => p.id), [1]);
		});

		it('throws 404 when updating or deleting an inaccessible post', async () => {
			const { createPostService } = await load('/src/features/content/posts/post.service.ts');
			const service = createPostService(createMemoryPostRepo());
			await assert.rejects(() => service.update('999', { title: 'Nuevo' }), { code: 'POST_NOT_FOUND', status: 404 });
			await assert.rejects(() => service.delete('999'), { code: 'POST_NOT_FOUND', status: 404 });
		});

		it('normalizes dek on create/update and rejects overlong values', async () => {
			const { createPostService } = await load('/src/features/content/posts/post.service.ts');
			const repo = createMemoryPostRepo();
			const service = createPostService(repo);

			const created = await service.create({ title: 'Con dek', slug: 'con-dek', content: '', dek: '  Una frase breve  ' });
			assert.equal(created.dek, 'Una frase breve');

			const sinDek = await service.create({ title: 'Sin dek', slug: 'sin-dek', content: '', dek: '   ' });
			assert.equal(sinDek.dek, null);

			const cleared = await service.update(String(created.id), { dek: '' });
			assert.equal(cleared.dek, null);

			await assert.rejects(
				() => service.create({ title: 'Largo', slug: 'largo', content: '', dek: 'x'.repeat(301) }),
				{ code: 'INVALID_DEK', status: 400 },
			);
			await assert.rejects(
				() => service.update(String(created.id), { dek: 42 }),
				{ code: 'INVALID_DEK', status: 400 },
			);
		});
	});
}

import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../../core/errors';
import type { PostsRepository } from './post.repository';
import type { Post, PostInput, PostListPage, PostSummary, PostUpdate } from './post.types';

type Client = BackendClient;

export function createAmplifyPostsRepository(client: Client): PostsRepository {
	return {
		async listPublished() {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('status', 'published')
				.or('published_at.is.null,published_at.lte.now()')
				.order('published_at', { ascending: false })
				.order('created_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as Post[];
		},
		async listPublishedPage(page, pageSize) {
			const offset = (page - 1) * pageSize;
			const { data, error } = await client.from('posts')
				.select('id,title,slug,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('status', 'published')
				.or('published_at.is.null,published_at.lte.now()')
				.order('published_at', { ascending: false })
				.order('created_at', { ascending: false })
				.order('id', { ascending: false })
				.range(offset, offset + pageSize);
			if (error) throw normalizeBackendError(error);
			return toPostListPage(data ?? [], page, pageSize);
		},
		async findPublishedBySlug(slug) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('slug', slug).eq('status', 'published')
				.or('published_at.is.null,published_at.lte.now()')
				.maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async findPublishedById(id) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('id', id).eq('status', 'published')
				.or('published_at.is.null,published_at.lte.now()')
				.maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async listReadable() {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.order('created_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as Post[];
		},
		async listReadablePage(page, pageSize) {
			const offset = (page - 1) * pageSize;
			const { data, error } = await client.from('posts')
				.select('id,title,slug,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.order('created_at', { ascending: false }).order('id', { ascending: false })
				.range(offset, offset + pageSize);
			if (error) throw normalizeBackendError(error);
			return toPostListPage(data ?? [], page, pageSize);
		},
		async findReadableById(id) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('id', id).maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async findReadableBySlug(slug) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('slug', slug).maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async listVisibleToCurrentUser(authorId) {
			let query = client.from('posts')
				.select('id,title,slug,status,published_at,updated_at');
			if (authorId) query = query.eq('author_id', authorId);
			const { data, error } = await query.order('updated_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as PostSummary[];
		},
		async findEditableById(id) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,published_at,created_at,updated_at').eq('id', id).maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async create(input: Omit<PostInput, 'category_ids'>) {
			const { data, error } = await client.from('posts').insert(input).select().single();
			if (error) throw normalizeBackendError(error);
			return data as Post;
		},
		async update(id, input: Omit<PostUpdate, 'category_ids'>) {
			const { data, error } = await client.from('posts').update(input).eq('id', id).select().maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async delete(id) {
			const { data, error } = await client.from('posts').delete().eq('id', id).select('id').maybeSingle();
			if (error) throw normalizeBackendError(error);
			return Boolean(data);
		},
		async listCategoryIds(postId) {
			const { data, error } = await client.from('post_categories').select('category_id').eq('post_id', postId);
			if (error) throw normalizeBackendError(error);
			return (data ?? []).map((row: { category_id: number }) => row.category_id);
		},
		async replaceCategoryIds(postId, categoryIds) {
			const { error } = await client.rpc('replace_post_categories', {
				p_post_id: postId,
				p_category_ids: categoryIds,
			});
			if (error) throw normalizeBackendError(error);
		},
	};
}

function toPostListPage(data: unknown[], page: number, pageSize: number): PostListPage {
	const rows = data as PostSummary[];
	return {
		posts: rows.slice(0, pageSize),
		page,
		pageSize,
		hasMore: rows.length > pageSize,
	};
}

import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../../core/errors';
import type { PostsRepository } from './post.repository';
import type { Post, PostInput, PostSummary, PostUpdate } from './post.types';

type Client = BackendClient;

export function createAmplifyPostsRepository(client: Client): PostsRepository {
	return {
		async listPublished() {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('status', 'published').order('created_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as Post[];
		},
		async findPublishedBySlug(slug) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('slug', slug).eq('status', 'published').maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async listReadable() {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,created_at,updated_at,post_categories(categories(id,name,slug))')
				.order('created_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as Post[];
		},
		async findReadableById(id) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('id', id).maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async findReadableBySlug(slug) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,created_at,updated_at,post_categories(categories(id,name,slug))')
				.eq('slug', slug).maybeSingle();
			if (error) throw normalizeBackendError(error);
			return data as Post | null;
		},
		async listVisibleToCurrentUser() {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,status,updated_at').order('updated_at', { ascending: false });
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as PostSummary[];
		},
		async findEditableById(id) {
			const { data, error } = await client.from('posts')
				.select('id,title,slug,content,status,created_at,updated_at').eq('id', id).maybeSingle();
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
			const removed = await client.from('post_categories').delete().eq('post_id', postId);
			if (removed.error) throw normalizeBackendError(removed.error);
			if (categoryIds.length === 0) return;
			const { error } = await client.from('post_categories').insert(categoryIds.map(categoryId => ({ post_id: postId, category_id: categoryId })));
			if (error) throw normalizeBackendError(error);
		},
	};
}

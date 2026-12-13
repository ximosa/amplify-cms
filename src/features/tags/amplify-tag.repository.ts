import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../core/errors';
import type { Tag, TagInput } from './tag.types';

type Client = BackendClient;

export function createAmplifyTagRepository(client: Client) {
  return {
    async list() {
      const { data, error } = await client.from('tags').select('id,name,slug,content_type_id,created_at,updated_at').order('name');
      if (error) throw normalizeBackendError(error);
      return (data ?? []) as Tag[];
    },
    async findBySlug(slug: string) {
      const { data, error } = await client.from('tags').select('id,name,slug,content_type_id,created_at,updated_at').eq('slug', slug).maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as Tag | null;
    },
    async create(input: TagInput & { slug: string }) {
      const { data, error } = await client.from('tags').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return data as Tag;
    },
    async update(id: number, input: Partial<TagInput> & { slug?: string }) {
      const { data, error } = await client.from('tags').update(input).eq('id', id).select().maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as Tag | null;
    },
    async delete(id: number) {
      const { data, error } = await client.from('tags').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },
    async findPostsBySlug(slug: string, page: number, pageSize: number) {
      const tag = await this.findBySlug(slug);
      if (!tag) return { tag: null, posts: [], page, pageSize, hasMore: false };
      const from = (page - 1) * pageSize;
      const { data, error } = await client.from('post_tags')
        .select('posts!inner(id,title,slug,status,published_at,created_at)')
        .eq('tag_id', tag.id)
        .eq('posts.status', 'published')
        .order('created_at', { ascending: false, referencedTable: 'posts' })
        .range(from, from + pageSize);
      if (error) throw normalizeBackendError(error);
      const rows = (data ?? []).flatMap((row: any) => Array.isArray(row.posts) ? row.posts : row.posts ? [row.posts] : []);
      const visible = rows.filter((post: any) => !post.published_at || new Date(post.published_at).getTime() <= Date.now());
      return { tag, posts: visible.slice(0, pageSize), page, pageSize, hasMore: rows.length > pageSize };
    },
  };
}

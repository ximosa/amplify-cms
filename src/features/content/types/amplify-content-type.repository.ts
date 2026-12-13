import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../../core/errors';
import type {
  ContentEntry,
  ContentEntryInput,
  ContentEntrySummary,
  ContentEntryUpdate,
  ContentField,
  ContentFieldInput,
  ContentType,
  ContentTypeInput,
  ContentTypeRepository,
} from './content-type.types';

type Client = BackendClient;

export function createAmplifyContentTypeRepository(client: Client): ContentTypeRepository {
  return {
    async listContentTypes() {
      const { data, error } = await client.from('content_types').select('*').order('name', { ascending: true });
      if (error) throw normalizeBackendError(error);
      return (data ?? []) as ContentType[];
    },

    async findContentTypeBySlug(slug: string) {
      const { data, error } = await client.from('content_types').select('*').eq('slug', slug).maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as ContentType | null;
    },

    async createContentType(input: ContentTypeInput) {
      const { data, error } = await client.from('content_types').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return data as ContentType;
    },

    async updateContentType(id: number, input: Partial<ContentTypeInput>) {
      const { data, error } = await client.from('content_types').update(input).eq('id', id).select().maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as ContentType | null;
    },

    async deleteContentType(id: number) {
      const { data, error } = await client.from('content_types').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },

    async listFields(contentTypeId: number) {
      const { data, error } = await client
        .from('content_fields')
        .select('*')
        .eq('content_type_id', contentTypeId)
        .order('position', { ascending: true });
      if (error) throw normalizeBackendError(error);
      return (data ?? []) as ContentField[];
    },

    async createField(input: ContentFieldInput) {
      const { data, error } = await client.from('content_fields').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return data as ContentField;
    },

    async updateField(id: number, input: Partial<ContentFieldInput>) {
      const { data, error } = await client.from('content_fields').update(input).eq('id', id).select().maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as ContentField | null;
    },

    async deleteField(id: number) {
      const { data, error } = await client.from('content_fields').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },

    async listEntries(contentTypeId: number) {
      const { data, error } = await client
        .from('content_entries')
        .select('*')
        .eq('content_type_id', contentTypeId)
        .order('created_at', { ascending: false });
      if (error) throw normalizeBackendError(error);
      return (data ?? []).map((row: any) => ({ ...row, data: row.data ?? {} })) as ContentEntry[];
    },

    async listEntriesPage(contentTypeId: number, page: number, pageSize: number) {
      const offset = (page - 1) * pageSize;
      const { data, error } = await client
        .from('content_entries')
        .select('*')
        .eq('content_type_id', contentTypeId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + pageSize);
      if (error) throw normalizeBackendError(error);
      const rows = (data ?? []).map((row: any) => ({ ...row, data: row.data ?? {} })) as ContentEntrySummary[];
      return {
        entries: rows.slice(0, pageSize),
        page,
        pageSize,
        hasMore: rows.length > pageSize,
      };
    },

    async listPublishedEntriesPage(contentTypeId: number, page: number, pageSize: number) {
      const offset = (page - 1) * pageSize;
      const { data, error } = await client
        .from('content_entries')
        .select('id,content_type_id,title,slug,status,published_at,created_at,updated_at,data')
        .eq('content_type_id', contentTypeId)
        .eq('status', 'published')
        .or('published_at.is.null,published_at.lte.now()')
        .order('published_at', { ascending: false })
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize);
      if (error) throw normalizeBackendError(error);
      const rows = (data ?? []).map((row: any) => ({ ...row, data: row.data ?? {} })) as ContentEntrySummary[];
      return { entries: rows.slice(0, pageSize), page, pageSize, hasMore: rows.length > pageSize };
    },

    async findEntryBySlug(contentTypeId: number, slug: string) {
      const { data, error } = await client
        .from('content_entries')
        .select('*')
        .eq('content_type_id', contentTypeId)
        .eq('slug', slug)
        .maybeSingle();
      if (error) throw normalizeBackendError(error);
      if (!data) return null;
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async findEntryById(id: number) {
      const { data, error } = await client.from('content_entries').select('*').eq('id', id).maybeSingle();
      if (error) throw normalizeBackendError(error);
      if (!data) return null;
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async listReadableEntries() {
      const { data, error } = await client.from('content_entries').select('*')
        .eq('status', 'published').or('published_at.is.null,published_at.lte.now()')
        .order('created_at', { ascending: false });
      if (error) throw normalizeBackendError(error);
      return (data ?? []).map((row: any) => ({ ...row, data: row.data ?? {} })) as ContentEntry[];
    },

    async findReadableEntryById(id: number) {
      const { data, error } = await client.from('content_entries').select('*').eq('id', id)
        .eq('status', 'published').or('published_at.is.null,published_at.lte.now()').maybeSingle();
      if (error) throw normalizeBackendError(error);
      if (!data) return null;
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async findReadableEntryBySlug(contentTypeId: number, slug: string) {
      const { data, error } = await client
        .from('content_entries')
        .select('*')
        .eq('content_type_id', contentTypeId)
        .eq('slug', slug)
        .eq('status', 'published')
        .or('published_at.is.null,published_at.lte.now()')
        .maybeSingle();
      if (error) throw normalizeBackendError(error);
      if (!data) return null;
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async createEntry(input: ContentEntryInput) {
      const { data, error } = await client.from('content_entries').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async updateEntry(id: number, input: ContentEntryUpdate) {
      const { data, error } = await client.from('content_entries').update(input).eq('id', id).select().maybeSingle();
      if (error) throw normalizeBackendError(error);
      if (!data) return null;
      return { ...data, data: data.data ?? {} } as ContentEntry;
    },

    async deleteEntry(id: number) {
      const { data, error } = await client.from('content_entries').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },
  };
}

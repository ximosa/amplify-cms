export type ContentFieldType = 'text' | 'textarea' | 'rich_text' | 'image' | 'date' | 'boolean' | 'number' | 'select';

export interface ContentField {
  id: number;
  content_type_id: number;
  name: string;
  slug: string;
  field_type: ContentFieldType;
  required: boolean;
  default_value: string | null;
  options: string | null;
  position: number;
  created_at: string;
}

export interface ContentType {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  fields?: ContentField[];
}

export interface ContentEntry {
  id: number;
  content_type_id: number;
  author_id?: string;
  title: string;
  slug: string;
  status: 'draft' | 'published' | 'scheduled' | 'archived' | 'review';
  published_at: string | null;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ContentEntrySummary extends Pick<ContentEntry, 'id' | 'content_type_id' | 'title' | 'slug' | 'status' | 'published_at' | 'created_at' | 'updated_at' | 'data'> {}

export interface ContentEntryListPage {
  entries: ContentEntrySummary[];
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ContentTypeInput {
  name: string;
  slug: string;
  description?: string | null;
  is_system?: boolean;
}

export interface ContentFieldInput {
  content_type_id: number;
  name: string;
  slug: string;
  field_type: ContentFieldType;
  required?: boolean;
  default_value?: string | null;
  options?: string | null;
  position?: number;
}

export interface ContentEntryInput {
  content_type_id: number;
  title: string;
  slug: string;
  status?: 'draft' | 'published' | 'scheduled' | 'archived' | 'review';
  published_at?: string | null;
  data: Record<string, unknown>;
}

export interface ContentEntryUpdate {
  title?: string;
  slug?: string;
  status?: 'draft' | 'published' | 'scheduled' | 'archived' | 'review';
  published_at?: string | null;
  data?: Record<string, unknown>;
}

export interface ContentTypeRepository {
  listContentTypes(): Promise<ContentType[]>;
  findContentTypeBySlug(slug: string): Promise<ContentType | null>;
  createContentType(input: ContentTypeInput): Promise<ContentType>;
  updateContentType(id: number, input: Partial<ContentTypeInput>): Promise<ContentType | null>;
  deleteContentType(id: number): Promise<boolean>;

  listFields(contentTypeId: number): Promise<ContentField[]>;
  createField(input: ContentFieldInput): Promise<ContentField>;
  updateField(id: number, input: Partial<ContentFieldInput>): Promise<ContentField | null>;
  deleteField(id: number): Promise<boolean>;

  listEntries(contentTypeId: number): Promise<ContentEntry[]>;
  listEntriesPage(contentTypeId: number, page: number, pageSize: number): Promise<ContentEntryListPage>;
  listPublishedEntriesPage(contentTypeId: number, page: number, pageSize: number): Promise<ContentEntryListPage>;
  findEntryBySlug(contentTypeId: number, slug: string): Promise<ContentEntry | null>;
  findEntryById(id: number): Promise<ContentEntry | null>;
  listReadableEntries(): Promise<ContentEntry[]>;
  findReadableEntryById(id: number): Promise<ContentEntry | null>;
  findReadableEntryBySlug(contentTypeId: number, slug: string): Promise<ContentEntry | null>;
  createEntry(input: ContentEntryInput): Promise<ContentEntry>;
  updateEntry(id: number, input: ContentEntryUpdate): Promise<ContentEntry | null>;
  deleteEntry(id: number): Promise<boolean>;
}

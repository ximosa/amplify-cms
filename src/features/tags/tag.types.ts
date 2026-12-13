export interface Tag {
  id: number;
  name: string;
  slug: string;
  content_type_id: number;
  created_at: string;
  updated_at: string;
}

export interface TagInput {
  name: string;
  slug?: string;
  content_type_id: number;
}

export interface TagSummary {
  id: number;
  name: string;
  slug: string;
}

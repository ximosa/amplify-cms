export type PostStatus = 'draft' | 'published' | 'scheduled' | 'archived' | 'review';

export interface Post {
	id: number | string;
	author_id?: string;
	title: string;
	dek: string | null;
	slug: string;
	content: string | null;
	featured_image_id?: string | null;
	status: PostStatus;
	published_at: string | null;
	created_at: string;
	updated_at: string;
	post_categories?: Array<{ categories?: Array<{ id?: number; name: string; slug?: string }> | null }>;
}

export interface PostSummary extends Pick<Post, 'id' | 'title' | 'dek' | 'slug' | 'featured_image_id' | 'status' | 'published_at' | 'created_at' | 'updated_at'> {
	post_categories?: Post['post_categories'];
}

export interface PostListPage {
	posts: PostSummary[];
	page: number;
	pageSize: number;
	hasMore: boolean;
}

export interface PublishedPostQuery {
	page: number;
	pageSize: number;
	categorySlug?: string;
}

export interface PublishedPostsResult {
	posts: Post[];
	total: number;
}

export interface PostInput {
	title: string;
	dek?: string | null;
	slug: string;
	content: string | null;
	featured_image_id?: string | null;
	status: PostStatus;
	published_at?: string | null;
	category_ids?: number[];
}

export type PostUpdate = Partial<PostInput>;

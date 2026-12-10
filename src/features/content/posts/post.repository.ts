import type { Post, PostInput, PostListPage, PostSummary, PostUpdate } from './post.types';

export interface PostsRepository {
	listPublished(): Promise<Post[]>;
	listPublishedPage(page: number, pageSize: number): Promise<PostListPage>;
	findPublishedBySlug(slug: string): Promise<Post | null>;
	findPublishedById(id: string): Promise<Post | null>;
	listReadable(): Promise<Post[]>;
	listReadablePage(page: number, pageSize: number): Promise<PostListPage>;
	findReadableById(id: string): Promise<Post | null>;
	findReadableBySlug(slug: string): Promise<Post | null>;
	listVisibleToCurrentUser(authorId?: string): Promise<PostSummary[]>;
	findEditableById(id: string): Promise<Post | null>;
	create(input: Omit<PostInput, 'category_ids'>): Promise<Post>;
	update(id: string, input: Omit<PostUpdate, 'category_ids'>): Promise<Post | null>;
	delete(id: string): Promise<boolean>;
	listCategoryIds(postId: string): Promise<number[]>;
	replaceCategoryIds(postId: string, categoryIds: number[]): Promise<void>;
}

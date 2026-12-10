import type { Post, PostInput, PostSummary, PostUpdate } from './post.types';

export interface PostsRepository {
	listPublished(): Promise<Post[]>;
	findPublishedBySlug(slug: string): Promise<Post | null>;
	listReadable(): Promise<Post[]>;
	findReadableById(id: string): Promise<Post | null>;
	findReadableBySlug(slug: string): Promise<Post | null>;
	listVisibleToCurrentUser(): Promise<PostSummary[]>;
	findEditableById(id: string): Promise<Post | null>;
	create(input: Omit<PostInput, 'category_ids'>): Promise<Post>;
	update(id: string, input: Omit<PostUpdate, 'category_ids'>): Promise<Post | null>;
	delete(id: string): Promise<boolean>;
	listCategoryIds(postId: string): Promise<number[]>;
	replaceCategoryIds(postId: string, categoryIds: number[]): Promise<void>;
}

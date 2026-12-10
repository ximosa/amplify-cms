import type { Category } from './category.types';

export interface CategoryRepository {
	listReadable(): Promise<Category[]>;
}

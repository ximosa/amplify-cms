import type { CategoryRepository } from './category.repository';

export const createCategoryService = (repository: CategoryRepository) => ({
	listReadable: () => repository.listReadable(),
});

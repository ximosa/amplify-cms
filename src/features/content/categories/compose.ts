import { createAmplifyCategoryRepository } from './amplify-category.repository';
import { createCategoryService } from './category.service';
import { getBrowserBackend } from '../../../services/backend/browser';

export const browserCategoryService = () => createCategoryService(
	createAmplifyCategoryRepository(getBrowserBackend()),
);

import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../../core/errors';
import type { CategoryRepository } from './category.repository';
import type { Category } from './category.types';

type Client = BackendClient;

export function createAmplifyCategoryRepository(client: Client): CategoryRepository {
	return {
		async listReadable() {
			const { data, error } = await client.from('categories').select('id,name,slug').order('name');
			if (error) throw normalizeBackendError(error);
			return (data ?? []) as Category[];
		},
	};
}

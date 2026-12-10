import { AppError } from '../../../core/errors';
import type { PostsRepository } from './post.repository';
import { parsePostInput, parsePostUpdate } from './post.validation';

export function createPostService(repository: PostsRepository) {
	return {
		listPublished: () => repository.listPublished(),
		findPublishedBySlug: (slug: string) => repository.findPublishedBySlug(slug),
		listReadable: () => repository.listReadable(),
		findReadableById: (id: string) => repository.findReadableById(id),
		findReadableBySlug: (slug: string) => repository.findReadableBySlug(slug),
		listVisibleToCurrentUser: () => repository.listVisibleToCurrentUser(),
		async findEditableById(id: string) {
			const post = await repository.findEditableById(id);
			if (!post) return null;
			return { post, categoryIds: await repository.listCategoryIds(id) };
		},
		async create(value: unknown) {
			const input = parsePostInput(value);
			const { category_ids: categoryIds, ...postInput } = input;
			const post = await repository.create(postInput);
			if (categoryIds?.length) await repository.replaceCategoryIds(String(post.id), categoryIds);
			return post;
		},
		async update(id: string, value: unknown) {
			const input = parsePostUpdate(value);
			const { category_ids: categoryIds, ...changes } = input;
			const post = Object.keys(changes).length ? await repository.update(id, changes) : await repository.findEditableById(id);
			if (!post) throw new AppError('Artículo no encontrado o sin permisos.', 'POST_NOT_FOUND', 404);
			if (categoryIds !== undefined) await repository.replaceCategoryIds(id, categoryIds);
			return post;
		},
		async delete(id: string) {
			const deleted = await repository.delete(id);
			if (!deleted) throw new AppError('Artículo no encontrado o sin permisos.', 'POST_NOT_FOUND', 404);
		},
	};
}

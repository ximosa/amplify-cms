import { AppError } from '../../../core/errors';
import type { PostsRepository } from './post.repository';
import type { PublishedPostQuery } from './post.types';
import { parsePostInput, parsePostUpdate } from './post.validation';

export interface PostServiceOptions {
	sanitizeContent?: (content: string) => string;
}

export function createPostService(repository: PostsRepository, options: PostServiceOptions = {}) {
	const sanitize = (content: string | null | undefined): string | null | undefined => {
		if (content === null || content === undefined) return content;
		return options.sanitizeContent ? options.sanitizeContent(content) : content;
	};

	return {
		listPublished: (options: PublishedPostQuery) => repository.listPublished(options),
		listPublishedPage: (page: number, pageSize: number) => repository.listPublishedPage(page, pageSize),
		findPublishedBySlug: (slug: string) => repository.findPublishedBySlug(slug),
		findPublishedById: (id: string) => repository.findPublishedById(id),
		listReadable: () => repository.listReadable(),
		listReadablePage: (page: number, pageSize: number) => repository.listReadablePage(page, pageSize),
		findReadableById: (id: string) => repository.findReadableById(id),
		findReadableBySlug: (slug: string) => repository.findReadableBySlug(slug),
		listVisibleToCurrentUser: (authorId?: string) => repository.listVisibleToCurrentUser(authorId),
		async findEditableById(id: string) {
			const post = await repository.findEditableById(id);
			if (!post) return null;
			return { post, categoryIds: await repository.listCategoryIds(id) };
		},
		async create(value: unknown) {
			const input = parsePostInput(value);
			const { category_ids: categoryIds, ...postInput } = input;
			const post = await repository.create({
				...postInput,
				content: sanitize(postInput.content) ?? null,
			});
			if (categoryIds?.length) {
				try {
					await repository.replaceCategoryIds(String(post.id), categoryIds);
				} catch (error) {
					await repository.delete(String(post.id)).catch(() => false);
					throw error;
				}
			}
			return post;
		},
		async update(id: string, value: unknown) {
			const input = parsePostUpdate(value);
			const { category_ids: categoryIds, ...changes } = input;
			const sanitizedChanges = 'content' in changes
				? { ...changes, content: sanitize(changes.content) ?? null }
				: changes;
			const post = Object.keys(sanitizedChanges).length
				? await repository.update(id, sanitizedChanges)
				: await repository.findEditableById(id);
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

import { AppError } from '../../../core/errors';
import type { PostInput, PostStatus, PostUpdate } from './post.types';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const contentLimit = 5 * 1024 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseFeaturedImageId(value: unknown): string | null {
	if (value === undefined || value === null || value === '') return null;
	if (typeof value !== 'string' || !uuidPattern.test(value)) {
		throw new AppError('La imagen destacada no es válida.', 'INVALID_FEATURED_IMAGE', 400);
	}
	return value.toLowerCase();
}

function record(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new AppError('El cuerpo debe ser un objeto JSON.', 'INVALID_INPUT', 400);
	}
	return value as Record<string, unknown>;
}

function parseStatus(value: unknown): PostStatus {
	if (value !== 'draft' && value !== 'published' && value !== 'scheduled' && value !== 'archived' && value !== 'review') {
		throw new AppError('El estado debe ser draft, published, scheduled, archived o review.', 'INVALID_STATUS', 400);
	}
	return value;
}

function parsePublishedAt(value: unknown, status: PostStatus): string | null {
	if (value === undefined || value === null) {
		if (status === 'scheduled') {
			throw new AppError('Cuando el estado es scheduled, published_at es obligatorio.', 'INVALID_PUBLISHED_AT', 400);
		}
		return null;
	}
	if (typeof value !== 'string') {
		throw new AppError('published_at debe ser una fecha válida (ISO 8601).', 'INVALID_PUBLISHED_AT', 400);
	}
	const parsed = new Date(value);
	if (isNaN(parsed.getTime())) {
		throw new AppError('published_at debe ser una fecha válida (ISO 8601).', 'INVALID_PUBLISHED_AT', 400);
	}
	if (status === 'scheduled' && parsed <= new Date()) {
		throw new AppError('La fecha de publicación programada debe ser futura.', 'INVALID_PUBLISHED_AT', 400);
	}
	return value;
}

function parseDek(value: unknown): string | null {
	if (value === undefined || value === null) return null;
	if (typeof value !== 'string') {
		throw new AppError('El subtítulo debe ser texto.', 'INVALID_DEK', 400);
	}
	const dek = value.trim();
	if (!dek) return null;
	if (dek.length > 300) {
		throw new AppError('El subtítulo no puede superar los 300 caracteres.', 'INVALID_DEK', 400);
	}
	return dek;
}

function parseCategoryIds(value: unknown): number[] {
	if (!Array.isArray(value) || value.some((id: unknown) => !Number.isSafeInteger(id as number) || Number(id) <= 0)) {
		throw new AppError('Las categorías deben ser una lista de identificadores válidos.', 'INVALID_CATEGORIES', 400);
	}
	return [...new Set(value as number[])];
}

export function parsePostInput(value: unknown): PostInput {
	const input = record(value);
	const title = typeof input.title === 'string' ? input.title.trim() : '';
	const slug = typeof input.slug === 'string' ? input.slug.trim() : '';
	const content = input.content === null || input.content === undefined ? null : input.content;
	if (!title || title.length > 180) throw new AppError('El título es obligatorio y no puede superar 180 caracteres.', 'INVALID_TITLE', 400);
	if (!slugPattern.test(slug)) throw new AppError('El slug debe usar minúsculas, números y guiones.', 'INVALID_SLUG', 400);
	if (content !== null && (typeof content !== 'string' || new TextEncoder().encode(content).byteLength > contentLimit)) {
		throw new AppError('El contenido no puede superar los 5 MB.', 'CONTENT_TOO_LARGE', 400);
	}
	const status = input.status === undefined ? 'draft' : parseStatus(input.status);
	return {
		title,
		dek: parseDek(input.dek),
		slug,
		content,
		...(input.featured_image_id === undefined ? {} : { featured_image_id: parseFeaturedImageId(input.featured_image_id) }),
		status,
		published_at: parsePublishedAt(input.published_at, status),
		...(input.category_ids === undefined ? {} : { category_ids: parseCategoryIds(input.category_ids) }),
	};
}

export function parsePostUpdate(value: unknown): PostUpdate {
	const input = record(value);
	const update: PostUpdate = {};
	if ('title' in input) {
		if (typeof input.title !== 'string' || !input.title.trim() || input.title.trim().length > 180) {
			throw new AppError('El título es obligatorio y no puede superar 180 caracteres.', 'INVALID_TITLE', 400);
		}
		update.title = input.title.trim();
	}
	if ('slug' in input) {
		if (typeof input.slug !== 'string' || !slugPattern.test(input.slug.trim())) {
			throw new AppError('El slug debe usar minúsculas, números y guiones.', 'INVALID_SLUG', 400);
		}
		update.slug = input.slug.trim();
	}
	if ('dek' in input) update.dek = parseDek(input.dek);
	if ('content' in input) {
		if (input.content !== null && typeof input.content !== 'string') throw new AppError('El contenido debe ser texto.', 'INVALID_CONTENT', 400);
		if (typeof input.content === 'string' && new TextEncoder().encode(input.content).byteLength > contentLimit) {
			throw new AppError('El contenido no puede superar los 5 MB.', 'CONTENT_TOO_LARGE', 400);
		}
		update.content = input.content;
	}
	if ('featured_image_id' in input) update.featured_image_id = parseFeaturedImageId(input.featured_image_id);
	if ('status' in input) update.status = parseStatus(input.status);
	if ('published_at' in input) {
		const statusForValidation = update.status ?? input.status;
		update.published_at = parsePublishedAt(input.published_at, statusForValidation as PostStatus);
	}
	if ('category_ids' in input) update.category_ids = parseCategoryIds(input.category_ids);
	if (!Object.keys(update).length) throw new AppError('No hay campos válidos para actualizar.', 'EMPTY_UPDATE', 400);
	return update;
}

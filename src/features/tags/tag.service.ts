import { AppError } from '../../core/errors';
import type { TagInput } from './tag.types';

export function generateTagSlug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function validateTagInput(value: unknown): TagInput & { slug: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError('Los datos de la etiqueta no son válidos.', 'INVALID_TAG', 400);
  }
  const input = value as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const contentTypeId = Number(input.content_type_id);
  if (name.length < 2 || name.length > 50) {
    throw new AppError('El nombre debe tener entre 2 y 50 caracteres.', 'INVALID_TAG_NAME', 400);
  }
  if (!Number.isSafeInteger(contentTypeId) || contentTypeId < 1) {
    throw new AppError('Selecciona un tipo de contenido válido.', 'INVALID_CONTENT_TYPE', 400);
  }
  const slug = typeof input.slug === 'string' && input.slug.trim()
    ? input.slug.trim().toLowerCase()
    : generateTagSlug(name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new AppError('El slug solo puede contener minúsculas, números y guiones.', 'INVALID_TAG_SLUG', 400);
  }
  return { name, slug, content_type_id: contentTypeId };
}

import { AppError } from '../../../core/errors';
import type { ContentTypeRepository } from './content-type.types';
import type { ContentEntryInput, ContentEntryUpdate, ContentFieldInput, ContentTypeInput } from './content-type.types';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const contentLimit = 5 * 1024 * 1024;

function normalizedName(value: string | undefined, label: string, maximum = 100): string {
  const name = value?.trim() ?? '';
  if (!name || name.length > maximum) throw new AppError(`${label} es obligatorio y no puede superar ${maximum} caracteres.`, 'INVALID_NAME', 400);
  return name;
}

function normalizedSlug(value: string | undefined): string {
  const slug = value?.trim().toLowerCase() ?? '';
  if (!slugPattern.test(slug)) throw new AppError('El slug solo puede contener minúsculas, números y guiones.', 'INVALID_SLUG', 400);
  return slug;
}

function validateData(data: unknown): asserts data is Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new AppError('Los datos de la entrada deben ser un objeto JSON.', 'INVALID_DATA', 400);
  }
  if (new TextEncoder().encode(JSON.stringify(data)).byteLength > contentLimit) {
    throw new AppError('Los datos no pueden superar los 5 MB.', 'CONTENT_TOO_LARGE', 413);
  }
}

export function createContentTypeService(repository: ContentTypeRepository) {
  return {
    listContentTypes: () => repository.listContentTypes(),
    findContentTypeBySlug: (slug: string) => repository.findContentTypeBySlug(slug),

    async createContentType(input: ContentTypeInput) {
      const name = normalizedName(input.name, 'El nombre');
      const slug = normalizedSlug(input.slug);
      if (await repository.findContentTypeBySlug(slug)) throw new AppError('Ya existe un tipo de contenido con ese slug.', 'CONTENT_TYPE_SLUG_EXISTS', 409);
      return repository.createContentType({ ...input, name, slug, is_system: false });
    },

    async updateContentType(id: number, input: Partial<ContentTypeInput>) {
      const current = (await repository.listContentTypes()).find((type) => type.id === id);
      if (!current) throw new AppError('Tipo de contenido no encontrado.', 'CONTENT_TYPE_NOT_FOUND', 404);
      const name = input.name === undefined ? undefined : normalizedName(input.name, 'El nombre');
      const slug = input.slug === undefined ? undefined : normalizedSlug(input.slug);
      if (current.is_system && ((name !== undefined && name !== current.name) || (slug !== undefined && slug !== current.slug))) {
        throw new AppError('No se puede cambiar el nombre o slug de un tipo del sistema.', 'CANNOT_EDIT_SYSTEM_TYPE', 403);
      }
      if (slug) {
        const existing = await repository.findContentTypeBySlug(slug);
        if (existing && existing.id !== id) throw new AppError('Ya existe un tipo de contenido con ese slug.', 'CONTENT_TYPE_SLUG_EXISTS', 409);
      }
      return repository.updateContentType(id, { ...input, ...(name === undefined ? {} : { name }), ...(slug === undefined ? {} : { slug }) });
    },

    async deleteContentType(id: number) {
      const current = (await repository.listContentTypes()).find((type) => type.id === id);
      if (!current) throw new AppError('Tipo de contenido no encontrado.', 'CONTENT_TYPE_NOT_FOUND', 404);
      if (current.is_system) throw new AppError('No se puede eliminar un tipo de contenido del sistema.', 'CANNOT_DELETE_SYSTEM_TYPE', 403);
      if ((await repository.listEntries(id)).length) throw new AppError('No se puede eliminar un tipo que tiene entradas asociadas.', 'CONTENT_TYPE_HAS_ENTRIES', 400);
      if (!(await repository.deleteContentType(id))) throw new AppError('Tipo de contenido no encontrado.', 'CONTENT_TYPE_NOT_FOUND', 404);
      return true;
    },

    listFields: (contentTypeId: number) => repository.listFields(contentTypeId),

    async createField(input: ContentFieldInput) {
      const name = normalizedName(input.name, 'El nombre del campo');
      const slug = normalizedSlug(input.slug);
      if (!Number.isSafeInteger(input.content_type_id) || input.content_type_id < 1) throw new AppError('El tipo de contenido no es válido.', 'INVALID_CONTENT_TYPE', 400);
      if (!['text', 'textarea', 'rich_text', 'image', 'date', 'boolean', 'number', 'select'].includes(input.field_type)) {
        throw new AppError('El tipo de campo no es válido.', 'INVALID_FIELD_TYPE', 400);
      }
      if ((await repository.listFields(input.content_type_id)).some((field) => field.slug === slug)) {
        throw new AppError('Ya existe un campo con ese slug en este tipo de contenido.', 'FIELD_SLUG_EXISTS', 409);
      }
      return repository.createField({ ...input, name, slug });
    },

    async updateField(id: number, input: Partial<ContentFieldInput>) {
      if (input.name !== undefined) input = { ...input, name: normalizedName(input.name, 'El nombre del campo') };
      if (input.slug !== undefined) input = { ...input, slug: normalizedSlug(input.slug) };
      const field = await repository.updateField(id, input);
      if (!field) throw new AppError('Campo no encontrado.', 'FIELD_NOT_FOUND', 404);
      return field;
    },

    async deleteField(id: number) {
      if (!(await repository.deleteField(id))) throw new AppError('Campo no encontrado.', 'FIELD_NOT_FOUND', 404);
      return true;
    },

    listEntries: (contentTypeId: number) => repository.listEntries(contentTypeId),
    listEntriesPage: (contentTypeId: number, page: number, pageSize: number) => repository.listEntriesPage(contentTypeId, page, pageSize),
    listPublishedEntriesPage: (contentTypeId: number, page: number, pageSize: number) => repository.listPublishedEntriesPage(contentTypeId, page, pageSize),
    findEntryBySlug: (contentTypeId: number, slug: string) => repository.findEntryBySlug(contentTypeId, slug),
    findEntryById: (id: number) => repository.findEntryById(id),
    listReadableEntries: () => repository.listReadableEntries(),
    findReadableEntryById: (id: number) => repository.findReadableEntryById(id),
    findReadableEntryBySlug: (contentTypeId: number, slug: string) => repository.findReadableEntryBySlug(contentTypeId, slug),

    async createEntry(input: ContentEntryInput) {
      const title = normalizedName(input.title, 'El título', 180);
      const slug = normalizedSlug(input.slug);
      if (!Number.isSafeInteger(input.content_type_id) || input.content_type_id < 1) throw new AppError('El tipo de contenido no es válido.', 'INVALID_CONTENT_TYPE', 400);
      validateData(input.data);
      const existing = await repository.findEntryBySlug(input.content_type_id, slug);
      if (existing) throw new AppError('Ya existe una entrada con ese slug en este tipo.', 'ENTRY_SLUG_EXISTS', 409);
      if (input.status === 'scheduled') validateScheduledDate(input.published_at);
      return repository.createEntry({ ...input, title, slug });
    },

    async updateEntry(id: number, input: ContentEntryUpdate) {
      if (input.title !== undefined) input = { ...input, title: normalizedName(input.title, 'El título', 180) };
      if (input.slug !== undefined) {
        const slug = normalizedSlug(input.slug);
        const current = await repository.findEntryById(id);
        if (!current) throw new AppError('Entrada no encontrada o sin permisos.', 'ENTRY_NOT_FOUND', 404);
        const duplicate = await repository.findEntryBySlug(current.content_type_id, slug);
        if (duplicate && duplicate.id !== id) throw new AppError('Ya existe una entrada con ese slug en este tipo.', 'ENTRY_SLUG_EXISTS', 409);
        input = { ...input, slug };
      }
      if (input.data !== undefined) validateData(input.data);
      if (input.status === 'scheduled') validateScheduledDate(input.published_at);
      const entry = await repository.updateEntry(id, input);
      if (!entry) throw new AppError('Entrada no encontrada o sin permisos.', 'ENTRY_NOT_FOUND', 404);
      return entry;
    },

    async deleteEntry(id: number) {
      if (!(await repository.deleteEntry(id))) throw new AppError('Entrada no encontrada o sin permisos.', 'ENTRY_NOT_FOUND', 404);
      return true;
    },
  };
}

function validateScheduledDate(value: string | null | undefined) {
  if (!value || !Number.isFinite(Date.parse(value)) || Date.parse(value) <= Date.now()) {
    throw new AppError('La fecha programada debe ser válida y futura.', 'INVALID_PUBLISHED_AT', 400);
  }
}

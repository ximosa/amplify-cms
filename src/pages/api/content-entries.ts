import type { APIRoute } from 'astro';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { serverContentTypeService } from '../../features/content/types/compose';
import { sanitizePostContent } from '../../features/content/editor/content-sanitizer';
import type { ContentEntry } from '../../features/content/types/content-type.types';

async function sanitizePublicEntry(entry: ContentEntry): Promise<ContentEntry> {
  const service = serverContentTypeService();
  const fields = await service.listFields(entry.content_type_id);
  const richTextFields = new Set(fields.filter(field => field.field_type === 'rich_text').map(field => field.slug));
  const data = { ...entry.data };
  for (const key of richTextFields) {
    if (typeof data[key] === 'string') data[key] = sanitizePostContent(data[key] as string);
  }
  return { ...entry, data };
}

function getContentTypeId(url: URL): number | null {
  const id = url.searchParams.get('content_type_id');
  if (!id) return null;
  const parsed = Number(id);
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

export const GET: APIRoute = async ({ url }) => {
  try {
    const contentTypeId = getContentTypeId(url);
    if (!contentTypeId) return apiValidationResponse('Se requiere content_type_id.');

    const slug = url.searchParams.get('slug');
    if (slug) {
      const entry = await serverContentTypeService().findReadableEntryBySlug(contentTypeId, slug);
      return entry ? Response.json({ entry: await sanitizePublicEntry(entry) }) : Response.json({ error: { code: 'ENTRY_NOT_FOUND', message: 'Entrada no encontrada.' } }, { status: 404 });
    }

    const rawPage = url.searchParams.get('page') ?? '1';
    const rawPageSize = url.searchParams.get('limit') ?? '20';
    const page = Number(rawPage);
    const pageSize = Number(rawPageSize);
    if (!/^\d+$/.test(rawPage) || !Number.isSafeInteger(page) || page < 1 || page > 10000) {
      return apiValidationResponse('page debe ser un entero positivo.');
    }
    if (!/^\d+$/.test(rawPageSize) || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return apiValidationResponse('limit debe estar entre 1 y 100.');
    }
    const result = await serverContentTypeService().listPublishedEntriesPage(contentTypeId, page, pageSize);
    const entries = await Promise.all(result.entries.map(sanitizePublicEntry));
    return Response.json({ entries, pagination: { page: result.page, pageSize: result.pageSize, hasMore: result.hasMore } });
  } catch (error) { return apiErrorResponse(error); }
};

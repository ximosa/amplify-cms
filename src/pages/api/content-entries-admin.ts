import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission } from '../../core/permissions';
import { getUserRoleSlugs } from '../../features/roles/compose';
import { userContentTypeService } from '../../features/content/types/compose';
import type { ContentEntryInput, ContentEntryUpdate } from '../../features/content/types/content-type.types';

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

function getContentTypeId(url: URL): number | null {
  const id = url.searchParams.get('content_type_id');
  if (!id) return null;
  const parsed = Number(id);
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

async function requireAuthorOrEditor(token: string): Promise<void> {
  const roles = await getUserRoleSlugs(token);
  if (!hasPermission(roles, 'posts:create') && !hasPermission(roles, 'pages:create')) {
    throw new AppError('No tienes permisos para gestionar entradas de contenido.', 'INSUFFICIENT_ROLE', 403);
  }
}

export const GET: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireAuthorOrEditor(token);

    const contentTypeId = getContentTypeId(url);
    if (!contentTypeId) return apiValidationResponse('Se requiere content_type_id.');

    const service = userContentTypeService(token);
    const page = Number(url.searchParams.get('page') ?? '1');
    const pageSize = Number(url.searchParams.get('limit') ?? '20');
    const result = await service.listEntriesPage(contentTypeId, page, pageSize);
    return Response.json({ entries: result.entries, pagination: { page: result.page, pageSize: result.pageSize, hasMore: result.hasMore } });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireAuthorOrEditor(token);

    const contentTypeId = getContentTypeId(url);
    if (!contentTypeId) return apiValidationResponse('Se requiere content_type_id.');

    const body = await readJson(request);
    const input = body as ContentEntryInput;
    input.content_type_id = contentTypeId;
    const entry = await userContentTypeService(token).createEntry(input);
    return Response.json({ entry }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireAuthorOrEditor(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador de la entrada.');
    const entryId = Number(id);
    if (!Number.isInteger(entryId) || entryId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    const body = await readJson(request);
    const entry = await userContentTypeService(token).updateEntry(entryId, body as ContentEntryUpdate);
    return Response.json({ entry });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireAuthorOrEditor(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador de la entrada.');
    const entryId = Number(id);
    if (!Number.isInteger(entryId) || entryId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    await userContentTypeService(token).deleteEntry(entryId);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};
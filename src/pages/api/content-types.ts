import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission } from '../../core/permissions';
import { getUserRoleSlugs } from '../../features/roles/compose';
import { userContentTypeService } from '../../features/content/types/compose';
import type { ContentTypeInput } from '../../features/content/types/content-type.types';

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

async function requireSuperAdmin(token: string): Promise<void> {
  const roles = await getUserRoleSlugs(token);
  if (!hasPermission(roles, 'site:configure')) {
    throw new AppError('No tienes permisos para gestionar tipos de contenido. Se requiere Super Administrador.', 'INSUFFICIENT_ROLE', 403);
  }
}

/* ---------- Tipos de contenido ---------- */

export const GET: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const service = userContentTypeService(token);
    const types = await service.listContentTypes();
    return Response.json({ contentTypes: types });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const body = await readJson(request);
    const input = body as ContentTypeInput;
    const type = await userContentTypeService(token).createContentType(input);
    return Response.json({ contentType: type }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del tipo de contenido.');
    const typeId = Number(id);
    if (!Number.isInteger(typeId) || typeId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    const body = await readJson(request);
    const type = await userContentTypeService(token).updateContentType(typeId, body as Partial<ContentTypeInput>);
    return Response.json({ contentType: type });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del tipo de contenido.');
    const typeId = Number(id);
    if (!Number.isInteger(typeId) || typeId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    await userContentTypeService(token).deleteContentType(typeId);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};

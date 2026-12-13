import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission } from '../../core/permissions';
import { getUserRoleSlugs } from '../../features/roles/compose';
import { userContentTypeService } from '../../features/content/types/compose';
import type { ContentFieldInput } from '../../features/content/types/content-type.types';

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

async function requireSuperAdmin(token: string): Promise<void> {
  const roles = await getUserRoleSlugs(token);
  if (!hasPermission(roles, 'site:configure')) {
    throw new AppError('No tienes permisos para gestionar campos de contenido. Se requiere Super Administrador.', 'INSUFFICIENT_ROLE', 403);
  }
}

export const GET: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const contentTypeId = url.searchParams.get('content_type_id');
    if (!contentTypeId) return apiValidationResponse('Se requiere content_type_id.');
    const typeId = Number(contentTypeId);
    if (!Number.isInteger(typeId) || typeId < 1) {
      return apiValidationResponse('El content_type_id debe ser un entero positivo.');
    }

    const fields = await userContentTypeService(token).listFields(typeId);
    return Response.json({ fields });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const body = await readJson(request);
    const input = body as ContentFieldInput;
    const field = await userContentTypeService(token).createField(input);
    return Response.json({ field }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del campo.');
    const fieldId = Number(id);
    if (!Number.isInteger(fieldId) || fieldId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    const body = await readJson(request);
    const field = await userContentTypeService(token).updateField(fieldId, body as Partial<ContentFieldInput>);
    return Response.json({ field });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    await requireSuperAdmin(token);

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del campo.');
    const fieldId = Number(id);
    if (!Number.isInteger(fieldId) || fieldId < 1) {
      return apiValidationResponse('El identificador debe ser un entero positivo.');
    }

    await userContentTypeService(token).deleteField(fieldId);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};

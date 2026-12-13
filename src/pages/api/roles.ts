import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission, hasRole, InsufficientRoleError } from '../../core/permissions';
import { getUserRoleSlugs, userRoleService } from '../../features/roles/compose';
import type { RoleInput } from '../../features/roles/role.types';

function requireRole(roles: string[], required: string) {
  if (!hasRole(roles, required as any)) {
    throw new InsufficientRoleError('esta operación', required as any);
  }
}

function requirePermission(roles: string[], action: string) {
  if (!hasPermission(roles, action)) {
    throw new InsufficientRoleError(action, 'super_admin');
  }
}

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

/* ---------- Roles ---------- */

export const GET: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    requireRole(userRoles, 'reader');

    const roles = await userRoleService(token).listRoles();
    return Response.json({ roles });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    requirePermission(userRoles, 'roles:manage');

    const body = await readJson(request);
    const input = body as RoleInput;
    const role = await userRoleService(token).createRole(input);
    return Response.json({ role }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    requirePermission(userRoles, 'roles:manage');

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del rol.');
    const roleId = Number(id);
    if (!Number.isInteger(roleId) || roleId < 1) {
      return apiValidationResponse('El identificador del rol debe ser un entero positivo.');
    }

    const body = await readJson(request);
    const role = await userRoleService(token).updateRole(roleId, body as Partial<RoleInput>);
    return Response.json({ role });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    requirePermission(userRoles, 'roles:manage');

    const id = url.searchParams.get('id');
    if (!id) return apiValidationResponse('Se requiere el identificador del rol.');
    const roleId = Number(id);
    if (!Number.isInteger(roleId) || roleId < 1) {
      return apiValidationResponse('El identificador del rol debe ser un entero positivo.');
    }

    await userRoleService(token).deleteRole(roleId);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};
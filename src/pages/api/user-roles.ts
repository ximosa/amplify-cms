import type { APIRoute } from 'astro';
import { AppError } from '../../core/errors';
import { apiErrorResponse, apiValidationResponse } from '../../core/api-response';
import { requiredAuthorizationToken } from '../../core/auth-token';
import { hasPermission } from '../../core/permissions';
import { getUserRoleSlugs, userRoleService } from '../../features/roles/compose';
import type { AssignRoleInput } from '../../features/roles/role.types';
import { getUserBackend } from '../../services/backend/server';

async function readJson(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new AppError('El cuerpo debe contener JSON válido.', 'INVALID_JSON', 400); }
}

export const GET: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    if (!hasPermission(userRoles, 'roles:assign')) {
      return Response.json({ error: { code: 'INSUFFICIENT_ROLE', message: 'No tienes permisos para consultar asignaciones de roles.' } }, { status: 403 });
    }
    const backend = getUserBackend(token);
    const [{ data: users, error: usersError }, { data: assignments, error: assignmentsError }] = await Promise.all([
      backend.rpc('list_active_auth_users'),
      backend.from('user_roles').select('user_id,role_id,roles(id,name,slug,description,is_system)'),
    ]);
    if (usersError) throw usersError;
    if (assignmentsError) throw assignmentsError;
    const assigned = new Map<string, Array<{ id: number; name: string; slug: string }>>();
    for (const row of assignments ?? []) {
      const raw = row as unknown as { user_id: string; roles: { id: number; name: string; slug: string } | Array<{ id: number; name: string; slug: string }> | null };
      const roles = Array.isArray(raw.roles) ? raw.roles : raw.roles ? [raw.roles] : [];
      assigned.set(raw.user_id, [...(assigned.get(raw.user_id) ?? []), ...roles]);
    }
    const activeUsers = (users ?? []) as Array<{ user_id: string; email: string }>;
    return Response.json({ users: activeUsers.map((user) => ({ ...user, roles: assigned.get(user.user_id) ?? [] })) });
  } catch (error) { return apiErrorResponse(error); }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    if (!hasPermission(userRoles, 'roles:assign')) {
      return Response.json(
        { error: { code: 'INSUFFICIENT_ROLE', message: 'No tienes permisos para asignar roles.' } },
        { status: 403 },
      );
    }

    const body = await readJson(request);
    const input = body as AssignRoleInput;
    if (!input.user_id || !input.role_id) {
      return apiValidationResponse('Se requieren user_id y role_id.');
    }

    const userRole = await userRoleService(token).assignRole(input);
    return Response.json({ userRole }, { status: 201 });
  } catch (error) { return apiErrorResponse(error); }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    const token = requiredAuthorizationToken(request);
    const userRoles = await getUserRoleSlugs(token);
    if (!hasPermission(userRoles, 'roles:assign')) {
      return Response.json(
        { error: { code: 'INSUFFICIENT_ROLE', message: 'No tienes permisos para desasignar roles.' } },
        { status: 403 },
      );
    }

    const userId = url.searchParams.get('user_id');
    const roleId = url.searchParams.get('role_id');
    if (!userId || !roleId) {
      return apiValidationResponse('Se requieren user_id y role_id.');
    }
    const roleIdNum = Number(roleId);
    if (!Number.isInteger(roleIdNum) || roleIdNum < 1) {
      return apiValidationResponse('El role_id debe ser un entero positivo.');
    }

    await userRoleService(token).unassignRole(userId, roleIdNum);
    return Response.json({ ok: true });
  } catch (error) { return apiErrorResponse(error); }
};

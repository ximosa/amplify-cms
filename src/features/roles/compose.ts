import { createAmplifyRoleRepository } from './amplify-role.repository';
import { createRoleService } from './role.service';
import { getBrowserBackend } from '../../services/backend/browser';
import { getServerBackend, getUserBackend } from '../../services/backend/server';
import { AppError, normalizeBackendError } from '../../core/errors';

export const browserRoleService = () =>
  createRoleService(createAmplifyRoleRepository(getBrowserBackend()));

export const serverRoleService = () =>
  createRoleService(createAmplifyRoleRepository(getServerBackend()));

export const userRoleService = (token: string) =>
  createRoleService(createAmplifyRoleRepository(getUserBackend(token)));

/**
 * Obtiene los slugs de roles del usuario autenticado mediante su bearer token.
 * Se usa en endpoints del servidor para aplicar autorización basada en roles.
 */
export async function getUserRoleSlugs(token: string): Promise<string[]> {
  const backend = getUserBackend(token);
  const { data, error } = await backend.auth.getSession();
  if (error) throw normalizeBackendError(error);
  if (!data.session) throw new AppError('La sesión no es válida. Inicia sesión de nuevo.', 'UNAUTHENTICATED', 401);
  const userId = data.session.user.id;
  const roles = await createRoleService(
    createAmplifyRoleRepository(backend),
  ).listUserRoles(userId);
  return roles.map((r) => r.slug);
}

import { createAmplifyRoleRepository } from './amplify-role.repository';
import { createRoleService } from './role.service';
import { getBrowserBackend } from '../../services/backend/browser';
import { getServerBackend, getUserBackend } from '../../services/backend/server';
import { authorizationClaims } from '../../core/auth-token';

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
  const { sub: userId } = authorizationClaims(token);
  const roles = await createRoleService(
    createAmplifyRoleRepository(backend),
  ).listUserRoles(userId);
  return roles.map((r) => r.slug);
}

import { AppError } from './errors';

/**
 * Roles jerárquicos: un rol superior incluye los permisos de los inferiores.
 */
export const ROLE_HIERARCHY: Record<string, string[]> = {
  super_admin: ['super_admin', 'editor', 'author', 'reader'],
  editor: ['editor', 'author', 'reader'],
  author: ['author', 'reader'],
  reader: ['reader'],
};

export type RoleSlug = 'super_admin' | 'editor' | 'author' | 'reader';

/**
 * Verifica si un usuario tiene al menos el rol requerido (o superior).
 * userRoles es la lista de slugs de roles del usuario. La jerarquía se
 * consulta desde el rol del usuario: super_admin incluye author, pero
 * author no incluye super_admin.
 */
export function hasRole(userRoles: string[], requiredRole: RoleSlug): boolean {
  return userRoles.some((r) => (ROLE_HIERARCHY[r] ?? []).includes(requiredRole));
}

/**
 * Lista de permisos por acción en el CMS.
 */
export const PERMISSIONS: Record<string, RoleSlug> = {
  // Posts
  'posts:read': 'reader',
  'posts:create': 'author',
  'posts:edit_own': 'author',
  'posts:edit_any': 'editor',
  'posts:publish_any': 'editor',
  'posts:delete_any': 'editor',
  'posts:schedule': 'editor',

  // Páginas
  'pages:read': 'reader',
  'pages:create': 'author',
  'pages:edit_any': 'editor',
  'pages:delete_any': 'editor',

  // Categorías
  'categories:manage': 'editor',

  // Etiquetas
  'tags:manage': 'editor',

  // Medios
  'media:upload': 'author',
  'media:manage': 'editor',

  // Usuarios y roles
  'users:manage': 'super_admin',
  'roles:manage': 'super_admin',
  'roles:assign': 'super_admin',

  // Configuración del sitio
  'site:configure': 'super_admin',
};

/**
 * Verifica si el usuario tiene permiso para una acción dada.
 */
export function hasPermission(userRoles: string[], action: string): boolean {
  const required = PERMISSIONS[action];
  if (!required) return false;
  return hasRole(userRoles, required);
}

/**
 * Error lanzado cuando el usuario no tiene el rol necesario.
 */
export class InsufficientRoleError extends AppError {
  constructor(action: string, requiredRole: RoleSlug) {
    super(
      `No tienes permisos para ${action}. Se requiere el rol "${requiredRole}".`,
      'INSUFFICIENT_ROLE',
      403,
    );
  }
}
import { AppError } from '../../core/errors';
import type { RoleRepository } from './role.types';
import type { RoleInput, AssignRoleInput } from './role.types';

export interface RoleServiceOptions {}

export function createRoleService(repository: RoleRepository, _options: RoleServiceOptions = {}) {
  return {
    async listRoles() {
      return repository.listRoles();
    },

    async findRoleBySlug(slug: string) {
      return repository.findRoleBySlug(slug as any);
    },

    async createRole(input: RoleInput) {
      if (!input.name?.trim()) throw new AppError('El nombre del rol es obligatorio.', 'INVALID_ROLE_NAME', 400);
      if (!input.slug?.trim()) throw new AppError('El slug del rol es obligatorio.', 'INVALID_ROLE_SLUG', 400);
      const existing = await repository.findRoleBySlug(input.slug);
      if (existing) throw new AppError('Ya existe un rol con ese slug.', 'ROLE_SLUG_EXISTS', 409);
      return repository.createRole(input);
    },

    async updateRole(id: number, input: Partial<RoleInput>) {
      if (input.slug) {
        const existing = await repository.findRoleBySlug(input.slug);
        if (existing && existing.id !== id) {
          throw new AppError('Ya existe un rol con ese slug.', 'ROLE_SLUG_EXISTS', 409);
        }
      }
      const role = await repository.updateRole(id, input);
      if (!role) throw new AppError('Rol no encontrado.', 'ROLE_NOT_FOUND', 404);
      return role;
    },

    async deleteRole(id: number) {
      const role = await repository.findRoleBySlug('super_admin');
      if (role?.id === id) {
        throw new AppError('No se puede eliminar el rol de super administrador.', 'CANNOT_DELETE_SYSTEM_ROLE', 403);
      }
      const deleted = await repository.deleteRole(id);
      if (!deleted) throw new AppError('Rol no encontrado.', 'ROLE_NOT_FOUND', 404);
      return true;
    },

    async listUserRoles(userId: string) {
      return repository.listUserRoles(userId);
    },

    async assignRole(input: AssignRoleInput) {
      const role = await repository.findRoleBySlug('reader'); // validar que el rol existe
      if (!role) throw new AppError('Rol destino no encontrado.', 'ROLE_NOT_FOUND', 404);
      return repository.assignRole(input);
    },

    async unassignRole(userId: string, roleId: number) {
      // No permitir quitar el último rol de super_admin si es el único super_admin
      const role = await repository.findRoleBySlug('super_admin');
      if (role?.id === roleId) {
        const users = await repository.listUsersWithRoles();
        const superAdmins = users.filter((u) => u.roles.some((r) => r.slug === 'super_admin'));
        if (superAdmins.length === 1 && superAdmins[0].user_id === userId) {
          throw new AppError('No se puede quitar el rol de super administrador al único usuario con ese rol.', 'CANNOT_REMOVE_LAST_SUPER_ADMIN', 403);
        }
      }
      return repository.unassignRole(userId, roleId);
    },

    async listUsersWithRoles() {
      return repository.listUsersWithRoles();
    },

    async userHasRole(userId: string, slug: string) {
      return repository.userHasRole(userId, slug as any);
    },
  };
}
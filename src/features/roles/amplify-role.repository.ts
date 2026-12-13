import type { BackendClient } from '@aws-amplifygen3/backend-client-js';
import { normalizeBackendError } from '../../core/errors';
import type {
  Role,
  RoleRepository,
  UserWithRoles,
  UserRole,
} from './role.types';

type Client = BackendClient;

export function createAmplifyRoleRepository(client: Client): RoleRepository {
  return {
    async listRoles() {
      const { data, error } = await client.from('roles').select('*').order('name', { ascending: true });
      if (error) throw normalizeBackendError(error);
      return (data ?? []) as Role[];
    },

    async findRoleBySlug(slug) {
      const { data, error } = await client.from('roles').select('*').eq('slug', slug).maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as Role | null;
    },

    async createRole(input) {
      const { data, error } = await client.from('roles').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return data as Role;
    },

    async updateRole(id, input) {
      const { data, error } = await client.from('roles').update(input).eq('id', id).select().maybeSingle();
      if (error) throw normalizeBackendError(error);
      return (data ?? null) as Role | null;
    },

    async deleteRole(id) {
      const { data, error } = await client.from('roles').delete().eq('id', id).select('id').maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },

    async listUserRoles(userId) {
      const { data, error } = await client
        .from('user_roles')
        .select('role_id, roles(name, slug, description, is_system)')
        .eq('user_id', userId);
      if (error) throw normalizeBackendError(error);
      return (
        (data ?? [])
          .map((row: any) => {
            const roles = Array.isArray(row.roles) ? row.roles[0] : row.roles;
            return roles as Role;
          })
          .filter(Boolean) as Role[]
      );
    },

    async assignRole(input) {
      const { data, error } = await client.from('user_roles').insert(input).select().single();
      if (error) throw normalizeBackendError(error);
      return data as UserRole;
    },

    async unassignRole(userId, roleId) {
      const { data, error } = await client
        .from('user_roles')
        .delete()
        .eq('user_id', userId)
        .eq('role_id', roleId)
        .select('user_id')
        .maybeSingle();
      if (error) throw normalizeBackendError(error);
      return Boolean(data);
    },

    async listUsersWithRoles() {
      const { data, error } = await client
        .from('user_roles')
        .select('user_id, role_id, roles(name, slug, description, is_system)');
      if (error) throw normalizeBackendError(error);

      const byUser = new Map<string, { user_id: string; roles: Role[] }>();
      for (const row of data ?? []) {
        const raw = row as unknown as { user_id: string; roles: Role | Role[] };
        const roleList = Array.isArray(raw.roles) ? raw.roles : [raw.roles];
        if (!byUser.has(raw.user_id)) byUser.set(raw.user_id, { user_id: raw.user_id, roles: [] });
        byUser.get(raw.user_id)!.roles.push(...roleList);
      }

      // Obtener emails desde auth.users no es posible vía Data API directamente;
      // devolvemos user_id y roles. El email se puede enriquecer en el servicio si es necesario.
      return Array.from(byUser.values()).map((u) => ({
        user_id: u.user_id,
        email: null,
        roles: u.roles,
      })) as UserWithRoles[];
    },

    async userHasRole(userId, slug) {
      const { data, error } = await client
        .from('user_roles')
        .select('role_id')
        .eq('user_id', userId)
        .eq('roles.slug', slug);
      if (error) throw normalizeBackendError(error);
      return (data ?? []).length > 0;
    },
  };
}
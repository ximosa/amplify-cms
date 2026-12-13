export type RoleSlug = 'super_admin' | 'editor' | 'author' | 'reader';

export interface Role {
  id: number;
  name: string;
  slug: RoleSlug;
  description: string | null;
  is_system: boolean;
  created_at: string;
}

export interface UserRole {
  user_id: string;
  role_id: number;
  assigned_at: string;
  assigned_by: string | null;
}

export interface UserWithRoles {
  user_id: string;
  email: string | null;
  roles: Role[];
}

export interface RoleInput {
  name: string;
  slug: RoleSlug;
  description?: string | null;
  is_system?: boolean;
}

export interface AssignRoleInput {
  user_id: string;
  role_id: number;
}

export interface RoleRepository {
  listRoles(): Promise<Role[]>;
  findRoleBySlug(slug: RoleSlug): Promise<Role | null>;
  createRole(input: RoleInput): Promise<Role>;
  updateRole(id: number, input: Partial<RoleInput>): Promise<Role | null>;
  deleteRole(id: number): Promise<boolean>;

  listUserRoles(userId: string): Promise<Role[]>;
  assignRole(input: AssignRoleInput): Promise<UserRole>;
  unassignRole(userId: string, roleId: number): Promise<boolean>;
  listUsersWithRoles(): Promise<UserWithRoles[]>;
  userHasRole(userId: string, slug: RoleSlug): Promise<boolean>;
}
import type {
  AdminSetPasswordInput,
  AuthUserDto,
  CreateUserInput,
  Paginated,
  RoleDto,
  RoleScope,
  UpdateUserInput,
  UserDto,
} from '@anlm/shared';
import { api } from '@/lib/api';

const SCOPE_RANK: Record<RoleScope, number> = {
  assigned: 1,
  branch: 2,
  organization: 3,
};

export function assignableRolesFor(
  roles: RoleDto[],
  user: AuthUserDto | null,
): RoleDto[] {
  if (!user) return [];
  if (user.role.key === 'super_admin') return roles;
  const allowed = new Set(user.role.permissions);
  return roles.filter(
    (role) =>
      SCOPE_RANK[role.scope] <= SCOPE_RANK[user.role.scope] &&
      role.permissions.every((permission) => allowed.has(permission)),
  );
}

export const usersRootKey = ['users'] as const;
export const ROLES_QUERY_KEY = ['roles', 'assignable'] as const;

export interface UserListParams {
  page: number;
  pageSize: number;
  search?: string;
  roleKey?: string;
  isActive?: boolean;
}

export function userListKey(params: UserListParams) {
  return ['users', 'list', params] as const;
}

export function fetchUsers(params: UserListParams): Promise<Paginated<UserDto>> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.roleKey) search.set('roleKey', params.roleKey);
  if (params.isActive !== undefined) search.set('isActive', String(params.isActive));
  return api.get<Paginated<UserDto>>(`/users?${search.toString()}`);
}

export async function createUser(input: CreateUserInput): Promise<UserDto> {
  const result = await api.post<{ user: UserDto }>('/users', input);
  return result.user;
}

export async function updateUser(userId: string, input: UpdateUserInput): Promise<UserDto> {
  const result = await api.patch<{ user: UserDto }>(`/users/${userId}`, input);
  return result.user;
}

export async function resetUserPassword(
  userId: string,
  input: AdminSetPasswordInput,
): Promise<void> {
  await api.post(`/users/${userId}/reset-password`, input);
}

export async function deleteUser(userId: string): Promise<void> {
  await api.delete(`/users/${userId}`);
}

export async function fetchRoles(): Promise<RoleDto[]> {
  const result = await api.get<{ roles: RoleDto[] }>('/roles');
  return result.roles;
}

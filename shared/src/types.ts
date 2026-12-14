import type { Permission } from './permissions';
import type { RoleScope } from './roles';

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
  hasAvatar: boolean;
  avatarUpdatedAt: string | null;
  role: {
    key: string;
    name: string;
    scope: RoleScope;
    permissions: Permission[];
  };
  customAccess: boolean;
  branchIds: string[];
  organization: { id: string; name: string; shortName: string };
}

export interface OrganizationDto {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  country?: string;
  timezone: string;
}

export interface BranchDto {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
  timezone: string;
}

export interface DeveloperTeamMember {
  name: string;
  role: string;
  summary: string;
  focus: string[];
}

export interface DeveloperPortfolioItem {
  title: string;
  description: string;
}

export interface DeveloperServiceGroup {
  title: string;
  items: string[];
}

export interface DeveloperProfileDto {
  name: string;
  role: string;
  company: string;
  tagline: string;
  bio: string;
  email: string;
  phone: string;
  whatsapp: string;
  location: string;
  website: string;
  team: DeveloperTeamMember[];
  portfolio: DeveloperPortfolioItem[];
  serviceGroups: DeveloperServiceGroup[];
  process: string[];
  whyUs: string[];
  whatsappNumbers: string[];
  additionalPhones: string[];
  additionalEmails: string[];
  hasAvatar: boolean;
  avatarUpdatedAt: string | null;
  updatedAt: string | null;
}

export interface AndroidDownloadDto {
  available: boolean;
  fileName: string;
  sizeBytes: number;
  updatedAt: string | null;
  version: string;
  serverUrl: string;
}

export interface RoleDto {
  id: string;
  key: string;
  name: string;
  description: string;
  scope: RoleScope;
  permissions: Permission[];
  isSystem: boolean;
  isActive: boolean;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string;
  role: { id: string; key: string; name: string; scope: RoleScope };
  branchIds: string[];
  permissionOverrides: Permission[] | null;
  createdAt: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface HealthDto {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  database: 'connected' | 'disconnected';
  timestamp: string;
}

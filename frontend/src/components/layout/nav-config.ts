import {
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  CalendarDays,
  CodeXml,
  FileBarChart,
  HandCoins,
  LayoutDashboard,
  Link2,
  School,
  ShieldCheck,
  UserRoundCog,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import type { Permission, RoleScope } from '@anlm/shared';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
  scopes?: RoleScope[];
  roleKeys?: string[];
  end?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true }],
  },
  {
    label: 'Administration',
    items: [
      {
        label: 'Users & access',
        to: '/users',
        icon: ShieldCheck,
        permission: 'users:read',
      },
      {
        label: 'Developer profile',
        to: '/developer-profile',
        icon: CodeXml,
        permission: 'org:manage',
        roleKeys: ['super_admin'],
      },
    ],
  },
  {
    label: 'Organization',
    items: [
      {
        label: 'Organization & Branches',
        to: '/organization',
        icon: Building2,
        permission: 'org:read',
      },
    ],
  },
  {
    label: 'Children',
    items: [
      {
        label: 'Children',
        to: '/children',
        icon: UsersRound,
        permission: 'children:read',
        scopes: ['organization', 'branch'],
      },
      {
        label: 'My children',
        to: '/my-children',
        icon: UsersRound,
        permission: 'children:read',
        scopes: ['assigned'],
      },
    ],
  },
  {
    label: 'Academics',
    items: [
      {
        label: 'Schools',
        to: '/schools',
        icon: School,
        permission: 'academics:read',
      },
      {
        label: 'Academic records',
        to: '/academics',
        icon: BookOpenCheck,
        permission: 'academics:read',
      },
    ],
  },
  {
    label: 'Attendance',
    items: [
      {
        label: 'Events',
        to: '/events',
        icon: CalendarDays,
        permission: 'events:read',
      },
      {
        label: 'Take attendance',
        to: '/attendance',
        icon: CalendarCheck2,
        permission: 'attendance:read',
      },
    ],
  },
  {
    label: 'Reports',
    items: [
      {
        label: 'Report center',
        to: '/reports',
        icon: FileBarChart,
        permission: 'reports:read',
      },
    ],
  },
  {
    label: 'Partnerships',
    items: [
      {
        label: 'Sponsors & sponsorships',
        to: '/sponsors',
        icon: HandCoins,
        permission: 'sponsors:read',
      },
    ],
  },
  {
    label: 'Workforce',
    items: [
      {
        label: 'Workers',
        to: '/workers',
        icon: UserRoundCog,
        permission: 'workers:read',
      },
      {
        label: 'Assignments',
        to: '/assignments',
        icon: Link2,
        permission: 'assignments:read',
      },
    ],
  },
];

export function findPageTitle(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.end ? pathname === item.to : pathname.startsWith(item.to)) {
        return item.label;
      }
    }
  }
  if (pathname.startsWith('/profile')) return 'My profile';
  return 'ANLM NEXUS';
}

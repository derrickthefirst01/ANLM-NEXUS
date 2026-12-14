import { NavLink } from 'react-router-dom';
import { BrandLockup } from '@/components/brand/logo';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/features/auth/auth-context';
import { SidebarInstallButton } from '@/features/pwa/install-app';
import { cn } from '@/lib/utils';
import { NAV_GROUPS } from './nav-config';

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { can, user } = useAuth();
  const scope = user?.role.scope;

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        (!item.permission || can(item.permission)) &&
        (!item.scopes || (scope !== undefined && item.scopes.includes(scope))) &&
        (!item.roleKeys || (user !== null && item.roleKeys.includes(user.role.key))),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col bg-brand text-white">
      <div className="px-5 pb-4 pt-5">
        <BrandLockup inverted logoClassName="h-9 w-auto" />
      </div>

      <Separator className="bg-white/10" />

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-white/10 text-white shadow-[inset_2px_0_0_0_#FFFFFF]'
                            : 'text-white/65 hover:bg-white/5 hover:text-white',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-4 py-4">
        <div className="mb-3">
          <SidebarInstallButton />
        </div>
        <p className="text-xs font-semibold text-white/75">Bugesera Pilot</p>
        <p className="mt-0.5 text-[11px] text-white/40">ANLM NEXUS v0.1.0 · Development build</p>
      </div>
    </div>
  );
}

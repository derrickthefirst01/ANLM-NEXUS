import { KeyRound, LogOut, Menu, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChangePasswordDialog } from '@/features/auth/change-password-dialog';
import { useAuth } from '@/features/auth/auth-context';
import { avatarUrl } from '@/lib/avatar';
import { initials } from '@/lib/format';
import { findPageTitle } from './nav-config';

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  const pageTitle = findPageTitle(location.pathname);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast.success('You have been signed out.');
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-canvas/85 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-brand">{pageTitle}</p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {user?.organization.name}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Badge variant="secondary" className="hidden md:inline-flex">
            {user?.role.name}
          </Badge>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 rounded-full border border-transparent p-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Open account menu"
              >
                <Avatar>
                  {user && user.hasAvatar ? (
                    <AvatarImage src={avatarUrl(user) ?? undefined} alt={`${user.name} profile photo`} />
                  ) : null}
                  <AvatarFallback>{user ? initials(user.name) : '?'}</AvatarFallback>
                </Avatar>
                <span className="hidden max-w-36 truncate text-sm font-medium sm:block">
                  {user?.name}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
              <div className="px-2.5 pb-2">
                <p className="truncate text-sm font-medium">{user?.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{user?.role.name}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" className="w-full">
                  <UserRound />
                  My profile
                </Link>
              </DropdownMenuItem>
              <ChangePasswordDialog>
                <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                  <KeyRound />
                  Change password
                </DropdownMenuItem>
              </ChangePasswordDialog>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:bg-red-50 focus:text-destructive [&_svg]:text-destructive"
                disabled={signingOut}
                onSelect={() => {
                  void handleLogout();
                }}
              >
                <LogOut />
                {signingOut ? 'Signing out...' : 'Sign out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

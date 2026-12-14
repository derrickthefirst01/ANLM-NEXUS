import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/features/auth/auth-context';
import { usePwa } from '@/features/pwa/pwa-context';
import { SidebarContent } from './sidebar';
import { Topbar } from './topbar';

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const { isOnline } = usePwa();

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />

        {!isOnline ? (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <Alert variant="warning" title="You are offline">
              Pages you have already visited can still open, but saving data requires a
              connection.
            </Alert>
          </div>
        ) : null}

        {user?.mustChangePassword ? (
          <div className="px-4 pt-4 sm:px-6 lg:px-8">
            <Alert variant="warning" title="Temporary password in use">
              For account security, please{' '}
              <Link to="/profile" className="font-medium underline underline-offset-2">
                change your password
              </Link>{' '}
              from your profile.
            </Alert>
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="fade-up mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>

        <footer className="px-4 pb-6 pt-2 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4">
            <p className="max-w-xl text-[11px] leading-relaxed text-muted-foreground">
              ANLM NEXUS · Proposed management system for Africa New Life Ministries (Bugesera
              pilot). Development build — all sample records are fictional. Not an official ANLM
              system.
            </p>
            <Link
              to="/developer"
              className="group inline-flex items-center gap-2.5 rounded-full border border-border bg-card py-1 pl-1 pr-3 shadow-sm transition hover:border-maroon/40 hover:shadow-md"
            >
              <img
                src="/brand/derrick-avatar.jpg"
                alt=""
                aria-hidden="true"
                className="h-7 w-7 rounded-full object-cover ring-2 ring-maroon/15"
              />
              <span className="text-[11px] leading-tight">
                <span className="block uppercase tracking-[0.08em] text-muted-foreground">
                  Designed by
                </span>
                <span className="block font-bold uppercase tracking-wide text-brand">
                  DERRICK <span className="font-semibold text-maroon">DIGITAL SOLUTIONS</span>
                </span>
              </span>
              <ArrowUpRight
                className="h-3.5 w-3.5 text-muted-foreground transition group-hover:text-maroon"
                aria-hidden="true"
              />
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

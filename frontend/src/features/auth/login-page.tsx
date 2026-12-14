import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { loginSchema, type LoginInput } from '@anlm/shared';
import { BrandLoader } from '@/components/brand/brand-loader';
import { BrandLockup, LogoMark } from '@/components/brand/logo';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/api';
import { usePwa } from '@/features/pwa/pwa-context';
import { useAuth } from './auth-context';

export function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const { isOnline } = usePwa();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const destination = (location.state as { from?: string } | null)?.from ?? '/';

  if (isLoading) {
    return <BrandLoader message="Checking your session..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(values);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        navigator.onLine
          ? errorMessage(err)
          : 'You appear to be offline. Connect to the internet and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  });

  const errors = form.formState.errors;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand px-12 py-12 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(600px circle at 85% 10%, rgba(255,255,255,0.10), transparent 55%), radial-gradient(500px circle at 10% 90%, rgba(214,168,79,0.12), transparent 55%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full border border-white/10"
          aria-hidden="true"
        />

        <div className="relative">
          <BrandLockup inverted logoClassName="h-11 w-auto" />
        </div>

        <div className="relative mt-16 max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/65">
            Africa New Life Ministries · Bugesera Pilot
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.15]">
            One connected system for every child&apos;s journey.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            ANLM NEXUS brings children, guardians, mentors, academics, sponsorship and
            attendance together in a single secure workspace.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/70">
            {[
              'Safeguarded child profiles and follow-ups',
              'Fast Center Day and COMPASS attendance',
              'Sponsorship and academic oversight',
              'Practical reports for branch and organization leadership',
            ].map((feature) => (
              <li key={feature} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mt-auto pt-10 text-[11px] leading-relaxed text-white/40">
          <p>Proposed pilot workspace · Development build</p>
          <p className="mt-1">Sample records are fictional. Not an official ANLM system.</p>
        </div>
      </section>

      <section className="flex flex-col bg-canvas">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 lg:hidden">
          <BrandLockup logoClassName="h-8 w-auto" />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-6 hidden lg:block">
              <LogoMark className="h-12 w-12" />
            </div>

            <h2 className="text-2xl font-semibold text-brand">Sign in</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Use the account provided by your ANLM administrator.
            </p>

            {!isOnline ? (
              <Alert variant="warning" className="mt-5">
                You are offline. Sign-in requires a connection to the ANLM NEXUS server.
              </Alert>
            ) : null}

            {error ? (
              <Alert variant="destructive" className="mt-5">
                {error}
              </Alert>
            ) : null}

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  placeholder="name@example.org"
                  {...form.register('email')}
                  aria-invalid={Boolean(errors.email)}
                  autoFocus
                />
                {errors.email ? (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Your password"
                  {...form.register('password')}
                  aria-invalid={Boolean(errors.password)}
                />
                {errors.password ? (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? <Spinner /> : null}
                {submitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <div className="mt-8 flex gap-2.5 rounded-lg border border-border bg-card px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true" />
              <p>
                Authorized staff only. Access is logged and monitored. If you have lost access,
                contact your branch administrator.
              </p>
            </div>
          </div>
        </div>

        <footer className="px-4 pb-6 text-center text-[11px] text-muted-foreground lg:px-8">
          <div className="flex flex-col items-center gap-2">
            <Link
              to="/developer"
              className="group inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 shadow-sm transition hover:border-maroon/40 hover:shadow-md"
            >
              <img
                src="/brand/derrick-avatar.jpg"
                alt=""
                aria-hidden="true"
                className="h-6 w-6 rounded-full object-cover ring-2 ring-maroon/15"
              />
              <span className="text-[11px]">
                Designed by{' '}
                <span className="font-bold uppercase tracking-wide text-brand">
                  Derrick Digital Solutions
                </span>
              </span>
            </Link>
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <p>ANLM NEXUS · Development build</p>
              <span aria-hidden="true">·</span>
              <Link to="/download" className="font-semibold text-brand hover:text-maroon">
                Get the Android app
              </Link>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}

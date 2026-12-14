import { useQuery } from '@tanstack/react-query';
import type { AndroidDownloadDto } from '@anlm/shared';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  HardDrive,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { BrandLockup } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-context';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const STEPS = [
  {
    title: 'Download the APK',
    body: 'Tap the download button on your Android phone. If Chrome warns about the file type, choose “Download anyway”.',
  },
  {
    title: 'Allow the install',
    body: 'Open the downloaded file. When Android asks, allow your browser to install unknown apps, then tap Install.',
  },
  {
    title: 'Sign in and go',
    body: 'Launch ANLM NEXUS and sign in with your staff account. Your data stays on the organization server.',
  },
];

function formatSize(bytes: number): string {
  if (bytes <= 0) return '—';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function useAndroidDownloadInfo() {
  return useQuery({
    queryKey: ['android-download', 'info'],
    queryFn: async () => {
      const res = await api.get<{ download: AndroidDownloadDto }>('/public/downloads/android/info');
      return res.download;
    },
    staleTime: 60_000,
    retry: 1,
  });
}

export function DownloadPage() {
  const { isAuthenticated } = useAuth();
  const { data, isLoading } = useAndroidDownloadInfo();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const pageUrl = typeof window === 'undefined' ? '/download' : `${window.location.origin}/download`;

  useEffect(() => {
    document.title = 'Get the Android app · ANLM NEXUS';
    return () => {
      document.title = 'ANLM NEXUS';
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(pageUrl, {
      width: 480,
      margin: 1,
      color: { dark: '#320A0D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pageUrl]);

  const available = data?.available ?? false;

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="relative overflow-hidden bg-brand text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              'radial-gradient(700px circle at 80% 0%, rgba(214,168,79,0.2), transparent 55%), radial-gradient(600px circle at 0% 100%, rgba(124,18,20,0.6), transparent 60%)',
          }}
          aria-hidden="true"
        />
        <header className="relative z-20">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
            <BrandLockup inverted logoClassName="h-8 w-auto" />
            <Link
              to={isAuthenticated ? '/' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white/90 transition hover:border-gold/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated ? 'Back to dashboard' : 'Staff sign in'}
            </Link>
          </div>
        </header>

        <div className="relative z-10 mx-auto grid w-full max-w-6xl gap-12 px-4 pb-20 pt-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Android pilot build
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
              ANLM NEXUS in your pocket.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75">
              Install the official Android app to register children, take attendance and follow up
              case files from the field. The app connects to your organization server, so nothing
              leaves your network.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isLoading ? (
                <Skeleton className="h-12 w-56 rounded-lg bg-white/10" />
              ) : available ? (
                <a
                  href="/api/public/downloads/android"
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-bold text-brand-deep shadow-lg shadow-black/25 transition hover:brightness-105"
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                  Download APK · {formatSize(data?.sizeBytes ?? 0)}
                </a>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white/70">
                  <Download className="h-5 w-5" aria-hidden="true" />
                  APK is being prepared
                </span>
              )}

              {available && data ? (
                <Badge className="rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-semibold text-white">
                  v{data.version}
                </Badge>
              ) : null}

              <Button
                asChild
                variant="outline"
                className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <Link to={isAuthenticated ? '/' : '/login'}>
                  Use the web app
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            {!isLoading && !available ? (
              <p className="mt-4 max-w-xl rounded-lg border border-gold/25 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold">
                The installer is generated per deployment. Ask your administrator to run
                <span className="mx-1 rounded bg-black/20 px-1.5 py-0.5 font-mono">npm run build:apk</span>
                in the project, then this button activates automatically.
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-white/55">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Signed pilot build
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Same Wi-Fi required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                {available ? `Updated ${data ? new Date(data.updatedAt ?? Date.now()).toLocaleDateString() : '—'}` : 'Awaiting build'}
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div className="rounded-3xl border border-white/15 bg-white/5 p-5 backdrop-blur">
              <div className="flex items-center gap-4 rounded-2xl bg-canvas p-4 text-brand">
                <img
                  src="/icons/icon-192.png"
                  alt="ANLM NEXUS app icon"
                  className="h-16 w-16 rounded-2xl shadow-sm"
                  width={64}
                  height={64}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold uppercase tracking-[0.14em] text-maroon">
                    ANLM NEXUS
                  </p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">
                    Integrated Child Management System
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-brand">
                    {data ? `Android · ${formatSize(data.sizeBytes)}` : 'Android installer'}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-white p-4 text-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR code that opens this download page on a phone"
                    className="mx-auto h-40 w-40"
                    width={160}
                    height={160}
                  />
                ) : (
                  <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-lg border border-dashed border-border">
                    <QrCode className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
                  </div>
                )}
                <p className="mt-3 text-xs font-semibold text-brand">
                  Scan with your phone camera
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Opens this page on the phone that will install the app.
                </p>
              </div>

              {data ? (
                <p className="mt-3 truncate rounded-md bg-black/20 px-3 py-2 text-center font-mono text-[11px] text-white/60">
                  {data.serverUrl}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Three steps</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-brand sm:text-3xl">
              Install in under a minute
            </h2>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            iPhone or iPad? Use Safari → Share → Add to Home Screen instead.
          </span>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-maroon text-sm font-bold text-white">
                {index + 1}
              </span>
              <h3 className="mt-4 text-base font-semibold text-brand">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-brand">
              <Wifi className="h-4 w-4 text-maroon" aria-hidden="true" />
              Before you install
            </h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true" />
                Connect the phone to the same Wi-Fi as the ANLM server
                {data ? <span className="font-mono text-[11px] text-brand"> ({data.serverUrl})</span> : null}
                .
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true" />
                Keep at least 20 MB free — the app is a thin shell around your live data.
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true" />
                Android may show “Play Protect” warnings for pilot builds. Choose “Install anyway”.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.16em] text-brand">
              <ShieldCheck className="h-4 w-4 text-maroon" aria-hidden="true" />
              Managed by the super admin
            </h3>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Every install uses the organization server configured by the super admin. Access is
              controlled by staff accounts and permissions — the app never stores child records on
              the phone.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <img
                src="/brand/derrick-avatar.jpg"
                alt="Derrick Kwizera"
                className="h-10 w-10 rounded-full object-cover ring-2 ring-gold/40"
                width={40}
                height={40}
              />
              <p className="text-xs leading-snug text-muted-foreground">
                App built by{' '}
                <Link to="/developer" className="font-bold text-brand hover:text-maroon">
                  DERRICK DIGITAL SOLUTIONS
                </Link>
                <br />
                <span className="text-[11px]">Need a custom build? Chat on WhatsApp from the profile page.</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>
            <span className="font-bold uppercase tracking-wide text-brand">ANLM NEXUS</span> ·
            Bugesera Pilot
          </p>
          <div className="flex items-center gap-3">
            <Link to="/developer" className={cn('inline-flex items-center gap-1.5 font-semibold hover:text-brand')}>
              Designed by DERRICK DIGITAL SOLUTIONS
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Download,
  Layers,
  Mail,
  MapPin,
  MonitorSmartphone,
  Palette,
  Phone,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BrandLockup } from '@/components/brand/logo';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/utils';
import {
  DEFAULT_DEVELOPER_PROFILE,
  developerPhotoUrl,
  phoneLink,
  useDeveloperProfile,
  whatsappDisplay,
  whatsappLink,
  whatsappLinkFor,
} from './developer-api';

const FEATURE_TILES = [
  { icon: Code2, title: 'Software Development', body: 'Systems, APIs and dashboards built to run real operations.' },
  { icon: Palette, title: 'Graphic Design', body: 'Logos, posters and social graphics with a professional edge.' },
  { icon: Sparkles, title: 'Branding', body: 'A consistent identity that makes your organization memorable.' },
  { icon: Rocket, title: 'Digital Innovation', body: 'AI-assisted tools and automation for everyday challenges.' },
];

const TEAM_EMOJI = ['💻', '🎨', '✨', '🚀', '🧠', '🛠️'];

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.83 9.83 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.82c0 4.54-3.7 8.22-8.24 8.22Z" />
    </svg>
  );
}

export function DeveloperPage() {
  const { data } = useDeveloperProfile();
  const { isAuthenticated } = useAuth();
  const profile = data ?? DEFAULT_DEVELOPER_PROFILE;
  const wa = whatsappLink(profile);

  useEffect(() => {
    document.title = `${profile.company} · Software, Design & Branding`;
    return () => {
      document.title = 'ANLM NEXUS';
    };
  }, [profile.company]);

  const team = profile.team;
  const portfolio = profile.portfolio;
  const serviceGroups = profile.serviceGroups;
  const process = profile.process;
  const whyUs = profile.whyUs;

  const whatsappNumbers = Array.from(
    new Set([profile.whatsapp, ...profile.whatsappNumbers].map((value) => value.replace(/\D/g, '')).filter(Boolean)),
  );
  const emails = Array.from(
    new Set([profile.email, ...profile.additionalEmails].map((value) => value.toLowerCase()).filter(Boolean)),
  );
  const phones = Array.from(new Set([profile.phone, ...profile.additionalPhones].map((value) => value.trim()).filter(Boolean)));
  const founder = team[0];

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="relative overflow-hidden bg-brand text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              'radial-gradient(700px circle at 82% 12%, rgba(214,168,79,0.18), transparent 55%), radial-gradient(600px circle at 5% 95%, rgba(124,18,20,0.55), transparent 60%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-[26rem] w-[26rem] rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-6 top-6 h-72 w-72 rounded-full border border-white/10"
          aria-hidden="true"
        />

        <header className="relative z-20">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
            <BrandLockup inverted logoClassName="h-8 w-auto" />
            <Link
              to={isAuthenticated ? '/' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white/90 transition hover:border-gold/60 hover:text-white"
            >
              {isAuthenticated ? 'Open dashboard' : 'Staff sign in'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <div className="relative z-10 mx-auto grid w-full max-w-6xl gap-12 px-4 pb-20 pt-6 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-10">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Software · Design · Branding · Innovation
            </span>
            <h1 className="mt-6 text-4xl font-semibold uppercase leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">
              {profile.company}
            </h1>
            <p className="mt-3 text-lg font-medium text-gold">{profile.role}</p>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">{profile.tagline}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-5 py-3 text-sm font-bold text-[#06331a] shadow-lg shadow-black/20 transition hover:brightness-105"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                  Chat & book on WhatsApp
                </a>
              ) : null}
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/60 hover:bg-white/5"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email our team
              </a>
              <Link
                to="/download"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white/90 transition hover:border-gold/60 hover:text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Get the ANLM app
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-white/60">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {profile.location || 'Rwanda'}
              </span>
              <a
                href={`mailto:${profile.email}`}
                className="inline-flex items-center gap-1.5 hover:text-white"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {profile.email}
              </a>
              <a href={phoneLink(profile)} className="inline-flex items-center gap-1.5 hover:text-white">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {profile.phone}
              </a>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-gold/30 via-white/5 to-maroon/40 blur-xl" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-3 backdrop-blur">
              <div className="overflow-hidden rounded-2xl bg-black/20">
                <img
                  src={developerPhotoUrl(data)}
                  alt={`${founder?.name ?? profile.name}, founder of ${profile.company}`}
                  className="aspect-square w-full object-cover"
                  width={640}
                  height={640}
                />
              </div>
              <div className="flex items-end justify-between gap-3 px-3 pb-2 pt-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-gold">Founder</p>
                  <p className="mt-1 text-lg font-semibold leading-tight text-white">{founder?.name ?? profile.name}</p>
                  <p className="text-xs text-white/60">{founder?.role ?? profile.role}</p>
                </div>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white/80">
                  ANLM NEXUS builder
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 divide-x divide-white/10 rounded-xl bg-black/20 py-3 text-center">
                <div>
                  <p className="text-lg font-bold text-white">{team.length}</p>
                  <p className="text-[10px] uppercase tracking-wide text-white/50">Developers</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">{serviceGroups.length}</p>
                  <p className="text-[10px] uppercase tracking-wide text-white/50">Service areas</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">{portfolio.length}+</p>
                  <p className="text-[10px] uppercase tracking-wide text-white/50">Projects</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="relative z-10 mx-auto -mt-8 w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-lg shadow-brand/5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_TILES.map((tile) => {
            const Icon = tile.icon;
            return (
              <div key={tile.title} className="flex gap-3 rounded-xl p-3 transition hover:bg-canvas">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-maroon/10 text-maroon">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-brand">{tile.title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{tile.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Who we are</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
              A technology and creative solutions team.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
            {profile.website ? (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-maroon hover:underline"
              >
                Visit our website
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {team.map((member, index) => (
              <article
                key={`${member.name}-${index}`}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  {index === 0 ? (
                    <img
                      src={developerPhotoUrl(data)}
                      alt={member.name}
                      className="h-14 w-14 rounded-full object-cover ring-2 ring-gold/40"
                      width={56}
                      height={56}
                    />
                  ) : (
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-brand text-lg font-bold uppercase text-gold ring-2 ring-gold/30">
                      {member.name.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-bold uppercase tracking-wide text-brand">
                      {member.name}
                      <span aria-hidden="true">{TEAM_EMOJI[index] ?? '💼'}</span>
                    </p>
                    <p className="text-xs font-medium text-maroon">{member.role}</p>
                  </div>
                </div>
                {member.summary ? (
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{member.summary}</p>
                ) : null}
                {member.focus.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {member.focus.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold text-brand/80"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Our services</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
                Everything you need, under one team.
              </h2>
            </div>
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-maroon px-4 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Request a quotation
              </a>
            ) : null}
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {serviceGroups.map((group) => (
              <div key={group.title} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-brand">
                  <Layers className="h-4 w-4 text-maroon" aria-hidden="true" />
                  {group.title}
                </h3>
                <ul className="mt-4 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon/70" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Portfolio</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
          Selected work and products.
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {portfolio.map((item, index) => (
            <article
              key={`${item.title}-${index}`}
              className={cn(
                'group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md',
                item.title.toLowerCase().includes('anlm') && 'border-gold/50 bg-gradient-to-br from-white to-gold/5',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[11px] font-bold tracking-widest text-maroon/50">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {item.title.toLowerCase().includes('anlm') ? (
                  <Badge variant="outline" className="border-gold/60 bg-gold/10 text-[10px] font-bold text-brand">
                    This system
                  </Badge>
                ) : null}
              </div>
              <h3 className="mt-2 text-lg font-semibold leading-snug text-brand">{item.title}</h3>
              {item.description ? (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Why work with us</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
              Built around your real needs.
            </h2>
            <ul className="mt-6 grid gap-3 text-sm text-muted-foreground">
              {whyUs.map((reason) => (
                <li key={reason} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-maroon" aria-hidden="true" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-maroon">Our process</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
              From idea to delivery.
            </h2>
            <ol className="mt-6 space-y-3">
              {process.map((step, index) => (
                <li key={step} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-gold">
                    {index + 1}
                  </span>
                  <span className="pt-1 text-sm font-medium text-brand">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-brand px-6 py-12 text-white sm:px-12">
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'radial-gradient(500px circle at 15% 20%, rgba(214,168,79,0.18), transparent 55%), radial-gradient(420px circle at 90% 80%, rgba(124,18,20,0.7), transparent 60%)',
            }}
            aria-hidden="true"
          />
          <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold">Book our company</p>
              <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
                Have an idea? Let&apos;s build something great together.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">
                Need a professional website, a custom management system or attractive branding for
                your business? Tell us about your idea and receive a project proposal and quotation.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-5 py-3 text-sm font-bold text-[#06331a] transition hover:brightness-105"
                  >
                    <WhatsAppIcon className="h-5 w-5" />
                    Book yours on WhatsApp
                  </a>
                ) : null}
                <a
                  href={`mailto:${profile.email}?subject=${encodeURIComponent('Project booking — website / system / branding')}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-brand transition hover:bg-gold hover:text-brand-deep"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Send an email
                </a>
              </div>
              <p className="mt-4 text-[11px] text-white/50">
                Your vision. Our creativity. Our technology.
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/5 p-5 backdrop-blur">
              <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-gold">Contact us</h3>
              <ul className="mt-4 space-y-3 text-sm">
                {whatsappNumbers.map((number, index) => {
                  const link = whatsappLinkFor(number);
                  return (
                    <li key={number}>
                      <a
                        href={link ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-3 rounded-lg bg-black/15 px-3 py-2 text-white/85 transition hover:bg-black/25"
                      >
                        <span className="flex items-center gap-2">
                          <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                          <span className="text-xs font-semibold">
                            {team[index]?.name ?? `WhatsApp ${index + 1}`}
                          </span>
                        </span>
                        <span className="font-mono text-xs text-white/70">{whatsappDisplay(number)}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs">
                <p className="flex items-center gap-2 text-white/70">
                  <Phone className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  <span className="flex flex-wrap gap-x-1.5">
                    {phones.map((value) => (
                      <a key={value} href={phoneLink(profile, value)} className="font-mono hover:text-white">
                        {value}
                      </a>
                    ))}
                  </span>
                </p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-white/70">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                  {emails.map((email) => (
                    <a key={email} href={`mailto:${email}`} className="break-all hover:text-white">
                      {email}
                    </a>
                  ))}
                </p>
                <p className="flex items-center gap-2 text-white/70">
                  <MapPin className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                  {profile.location || 'Rwanda'}
                </p>
              </div>

              <p className="mt-4 text-[10px] leading-relaxed text-white/40">
                Published and managed by the ANLM NEXUS super administrator.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <p>
            <span className="font-bold uppercase tracking-wide text-brand">{profile.company}</span> ·{' '}
            {profile.tagline || 'Turning ideas into digital reality'}
          </p>
          <div className="flex items-center gap-4">
            <Link to="/download" className="inline-flex items-center gap-1 font-medium hover:text-brand">
              <MonitorSmartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Android app
            </Link>
            <span aria-hidden="true">·</span>
            <Link to={isAuthenticated ? '/' : '/login'} className="font-medium hover:text-brand">
              ANLM NEXUS
            </Link>
            <span aria-hidden="true">·</span>
            <a href={`mailto:${profile.email}`} className="font-medium hover:text-brand">
              {profile.email}
            </a>
          </div>
        </div>
      </footer>

      {wa ? (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with Derrick Digital Solutions on WhatsApp"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-[#06331a] shadow-xl shadow-black/25 transition hover:brightness-105"
        >
          <WhatsAppIcon className="h-5 w-5" />
          <span className="hidden sm:inline">WhatsApp us</span>
        </a>
      ) : null}
    </div>
  );
}

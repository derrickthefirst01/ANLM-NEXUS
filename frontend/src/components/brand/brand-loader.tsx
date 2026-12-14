import { Loader2 } from 'lucide-react';
import { BrandLockup, LogoMark } from '@/components/brand/logo';
import { cn } from '@/lib/utils';

export function BrandLoader({
  fullScreen = true,
  message = 'Preparing your workspace...',
}: {
  fullScreen?: boolean;
  message?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-6 bg-canvas',
        fullScreen ? 'min-h-dvh w-full' : 'min-h-[320px] w-full',
      )}
      role="status"
      aria-live="polite"
    >
      <div className="brand-pulse">
        <LogoMark className="h-20 w-20 drop-shadow-[0_12px_32px_rgba(29,78,216,0.18)]" />
      </div>
      <div className="flex flex-col items-center gap-2 text-center">
        <BrandLockup logoClassName="text-3xl sm:text-4xl" />
        <p className="text-xs font-medium text-muted-foreground">
          Connecting Children, Mentors, Education and Sponsorship
        </p>
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-sky-500" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}

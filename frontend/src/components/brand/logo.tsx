import { cn } from '@/lib/utils';

const LOGO_SRC = '/brand/anlm-logo.png';
const MARK_SRC = '/brand/anlm-mark.png';

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src={MARK_SRC}
      alt="Africa New Life Ministries emblem"
      width={256}
      height={256}
      className={cn('h-10 w-10 rounded-full bg-white object-contain', className)}
    />
  );
}

export function BrandLockup({
  className,
  inverted = false,
  logoClassName,
}: {
  className?: string;
  inverted?: boolean;
  logoClassName?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center',
        inverted && 'rounded-xl bg-white px-3 py-2 shadow-sm',
        className,
      )}
    >
      <img
        src={LOGO_SRC}
        alt="Africa New Life Ministries"
        width={738}
        height={216}
        className={cn('h-9 w-auto', logoClassName)}
      />
    </div>
  );
}

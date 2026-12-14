import { cn } from '@/lib/utils';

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
        'anlm-wordmark inline-flex items-center',
        inverted && 'anlm-wordmark--inverted rounded-xl bg-white px-3 py-2 shadow-sm',
        className,
      )}
      role="img"
      aria-label="ANLM NEXUS"
    >
      <span className={cn('anlm-wordmark__text', logoClassName)}>
        <span className="anlm-wordmark__anlm">ANLM</span>
        <span className="anlm-wordmark__nexus">NEXUS</span>
      </span>
    </div>
  );
}

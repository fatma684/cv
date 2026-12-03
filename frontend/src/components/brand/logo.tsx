import { useId } from 'react';

/** CareerPilot mark: a paper plane carrying a CV line, with its dotted flight path. */
export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  const clip = `cp-logo-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 -1.5 100 100" width={size} height={size} aria-hidden="true" className={className} style={{ display: 'block', flexShrink: 0 }}>
      <defs>
        <clipPath id={clip}>
          <path d="M8 47 L92 11 L43 59 Z" />
        </clipPath>
      </defs>
      <path d="M14.5 75 C29.5 76 40.5 66 47 52" fill="none" stroke="#1E4FD8" strokeWidth="3.6" strokeLinecap="round" strokeDasharray="0.1 7" />
      <circle cx="12.5" cy="75" r="4" fill="#1E4FD8" />
      <path d="M43 59 L92 11 L56 86 Z" fill="#4A73F0" />
      <path d="M43 59 L56 86 L49 64 Z" fill="#0E1726" />
      <path d="M8 47 L92 11 L43 59 Z" fill="#1E4FD8" />
      <g clipPath={`url(#${clip})`} transform="rotate(-23.2 50 35)">
        <rect x="30" y="37.5" width="7" height="7" rx="1.4" fill="#FFFFFF" />
        <path d="M41 39 H64 M41 43.2 H57 M30 48.8 H50" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Mark + "CareerPilot" wordmark. `onDark` lightens "Career" for dark backgrounds. */
export function Logo({ size = 34, onDark = false, className = '' }: { size?: number; onDark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className={`font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-ink dark:text-white'}`} style={{ fontSize: Math.round(size * 0.6) }}>
        Career<span className={onDark ? 'text-brand-200' : 'text-brand-600 dark:text-brand-200'}>Pilot</span>
      </span>
    </span>
  );
}

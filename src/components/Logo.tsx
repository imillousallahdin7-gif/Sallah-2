import logoSvgUrl from '../assets/logo.svg';
import type { Language } from '../types/catalog';

interface LogoProps {
  lang: Language;
  tone?: 'gold' | 'ink';
  variant?: 'monogram' | 'lockup' | 'adaptive';
  className?: string;
}

/**
 * Brand logo component backed by src/assets/logo.svg.
 * Uses muted antique gold (#C9A44C) on dark surfaces and warm oud-ink (#120D0A) on light surfaces.
 */
export function Logo({
  lang,
  tone = 'gold',
  variant = 'lockup',
  className = '',
}: LogoProps) {
  const isGold = tone === 'gold';
  const primaryTextColor = isGold ? 'text-[#C9A44C]' : 'text-[#120D0A]';
  const secondaryTextColor = isGold ? 'text-[#C9A44C]/80' : 'text-[#6B615A]';

  const markFilterStyle = isGold
    ? undefined
    : { filter: 'brightness(0) saturate(100%)' };

  const emblem = (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center"
      aria-hidden="true"
    >
      <img
        src={logoSvgUrl}
        alt=""
        width={32}
        height={32}
        style={markFilterStyle}
        className="h-8 w-8 object-contain"
      />
    </span>
  );

  if (variant === 'monogram') {
    return (
      <span className={`inline-flex items-center ${className}`}>
        {emblem}
      </span>
    );
  }

  const isAdaptive = variant === 'adaptive';

  return (
    <span className={`inline-flex items-center gap-2 sm:gap-2.5 min-w-0 ${className}`}>
      {emblem}
      {lang === 'ar' ? (
        <span
          className={`font-arabic-display whitespace-nowrap font-bold leading-[1.25] ${
            isAdaptive
              ? 'text-[13.5px] min-[390px]:text-[15.5px] sm:text-xl'
              : 'text-[16px] sm:text-xl'
          } ${primaryTextColor}`}
        >
          منزل العطور والتجميل
        </span>
      ) : (
        <span className="flex flex-col leading-none whitespace-nowrap">
          <span
            className={`font-latin-display font-semibold tracking-[0.06em] sm:tracking-[0.08em] leading-[1.05] ${
              isAdaptive ? 'text-[16px] sm:text-[22px]' : 'text-[18px] sm:text-[22px]'
            } ${primaryTextColor}`}
          >
            MAISON
          </span>
          <span
            className={`mt-0.5 text-[8px] sm:text-[10px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.20em] leading-[1.15] ${secondaryTextColor}`}
          >
            PARFUMS &amp; BEAUTÉ
          </span>
        </span>
      )}
    </span>
  );
}

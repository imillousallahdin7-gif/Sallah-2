import { useId } from 'react';

interface ArabesquePatternProps {
  opacity?: number;
  className?: string;
}

/**
 * Seamless geometric 8-point star (Khatam) arabesque tessellation in antique gold.
 * Renders at subtle 4-8% opacity to evoke Arabian perfumery woodwork and brass inlay.
 */
export function ArabesquePattern({
  opacity = 0.06,
  className = '',
}: ArabesquePatternProps) {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ opacity }}
    >
      <defs>
        <pattern
          id={patternId}
          width="64"
          height="64"
          patternUnits="userSpaceOnUse"
        >
          {/* Overlapping rotated squares forming an 8-point geometric star */}
          <rect
            x="18"
            y="18"
            width="28"
            height="28"
            fill="none"
            stroke="#C9A44C"
            strokeWidth="0.85"
          />
          <rect
            x="18"
            y="18"
            width="28"
            height="28"
            fill="none"
            stroke="#C9A44C"
            strokeWidth="0.85"
            transform="rotate(45 32 32)"
          />
          <circle
            cx="32"
            cy="32"
            r="3.2"
            fill="none"
            stroke="#C9A44C"
            strokeWidth="0.75"
          />
          {/* Corner connector lines */}
          <path
            d="M0 0L12 12M64 0L52 12M0 64L12 52M64 64L52 52"
            stroke="#C9A44C"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/**
 * Thin antique-gold hairline divider with an 8-point star ornament at center.
 */
export function OrnamentalDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mx-auto flex max-w-[1200px] items-center gap-4 px-4 ${className}`}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C9A44C]/45 to-[#C9A44C]/65 rtl:bg-gradient-to-l" />
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0 text-[#C9A44C]"
      >
        <rect
          x="6.5"
          y="6.5"
          width="11"
          height="11"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <rect
          x="6.5"
          y="6.5"
          width="11"
          height="11"
          stroke="currentColor"
          strokeWidth="1.2"
          transform="rotate(45 12 12)"
        />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C9A44C]/45 to-[#C9A44C]/65 rtl:bg-gradient-to-r" />
    </div>
  );
}

/**
 * Subtle architectural pointed-arch silhouette for hero and empty states.
 */
export function PointedArchMotif({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 220"
      fill="none"
      className={className}
    >
      {/* Outer pointed arch */}
      <path
        d="M36 220V136C36 74 92 30 180 8C268 30 324 74 324 136V220"
        stroke="#C9A44C"
        strokeWidth="1"
      />
      {/* Inner pointed arch */}
      <path
        d="M56 220V140C56 88 104 50 180 28C256 50 304 88 304 140V220"
        stroke="#C9A44C"
        strokeWidth="0.7"
        strokeDasharray="3 3"
      />
    </svg>
  );
}

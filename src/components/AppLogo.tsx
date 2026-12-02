import { useId } from 'react';

/** Bespoke Vice City / Leonida sunset + route waypoint emblem. */
export function AppLogo({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `${uid}-bg`;
  const rimId = `${uid}-rim`;
  const sunId = `${uid}-sun`;
  const glowId = `${uid}-glow`;
  const sunClipId = `${uid}-sunClip`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1b1033" />
          <stop offset="100%" stopColor="#0c0718" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff3b9a" />
          <stop offset="52%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#00d4ff" />
        </linearGradient>
        <linearGradient id={sunId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe169" />
          <stop offset="52%" stopColor="#ff6b8b" />
          <stop offset="100%" stopColor="#ff2e93" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#00d4ff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#00d4ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={sunClipId}>
          <rect x="10" y="9" width="44" height="29" />
          <rect x="10" y="40" width="44" height="2.5" />
          <rect x="10" y="44.3" width="44" height="2.3" />
          <rect x="10" y="48.2" width="44" height="4" />
        </clipPath>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill={`url(#${bgId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="1.75"
      />

      <circle
        cx="32"
        cy="31"
        r="20"
        fill={`url(#${sunId})`}
        clipPath={`url(#${sunClipId})`}
      />

      <g fill="#130922">
        <path
          d="M14.5 52.5 Q18.5 41.5 16 33"
          stroke="#130922"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M16 33 Q9.5 30.2 6.8 34.4 Q11.5 33.8 16 33 Z" />
        <path d="M16 33 Q11.6 25.8 7.5 27.6 Q12.4 29.8 16 33 Z" />
        <path d="M16 33 Q18.2 24.8 24.2 26.8 Q19.6 29.6 16 33 Z" />
        <path d="M16 33 Q22.2 29.8 25.2 35 Q20.1 33.1 16 33 Z" />
      </g>

      <g transform="translate(1.8 2.2)" fill="#120822" opacity="0.92">
        <path d="M18.5 20.5 H23.9 L28.2 34.6 L32.5 20.5 H37.9 L31 42 H25.4 Z" />
        <path d="M40.5 20.5 H46.1 V42 H40.5 Z" />
      </g>
      <g fill="#ffffff">
        <path d="M18.5 20.5 H23.9 L28.2 34.6 L32.5 20.5 H37.9 L31 42 H25.4 Z" />
        <path d="M40.5 20.5 H46.1 V42 H40.5 Z" />
      </g>

      <circle cx="50.5" cy="13.5" r="5.2" fill={`url(#${glowId})`} />
      <circle
        cx="50.5"
        cy="13.5"
        r="2.6"
        fill="#00d4ff"
        stroke="#ffffff"
        strokeWidth="1.1"
      />
    </svg>
  );
}

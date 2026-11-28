import React from 'react';

interface AgroviaLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AgroviaLogoProps['size']>, string> = {
  sm: 'h-10 w-10 sm:h-11 sm:w-11',
  md: 'h-12 w-12 sm:h-14 sm:w-14',
  lg: 'h-16 w-16 sm:h-20 sm:w-20',
};

/**
 * AGROVIA emblem — a premium agricultural mark: a sprouting leaf forms an "A"
 * over layered fields, ringed in forest green with a gold harvest accent.
 */
export const AgroviaLogo: React.FC<AgroviaLogoProps> = ({ className = '', size = 'md' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      role="img"
      aria-label="AGROVIA logo"
      className={`shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      <defs>
        <linearGradient id="ag-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F4F8F3" />
          <stop offset="100%" stopColor="#DCEFE2" />
        </linearGradient>
        <linearGradient id="ag-ring" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0C9B68" />
          <stop offset="100%" stopColor="#073B2A" />
        </linearGradient>
        <linearGradient id="ag-leaf" x1="30%" y1="100%" x2="70%" y2="0%">
          <stop offset="0%" stopColor="#08764F" />
          <stop offset="100%" stopColor="#42B883" />
        </linearGradient>
        <linearGradient id="ag-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F0CB6A" />
          <stop offset="100%" stopColor="#D9A441" />
        </linearGradient>
        <clipPath id="ag-clip">
          <circle cx="64" cy="64" r="54" />
        </clipPath>
      </defs>

      {/* Outer ring */}
      <circle cx="64" cy="64" r="62" fill="url(#ag-ring)" />
      <circle cx="64" cy="64" r="57.5" fill="none" stroke="url(#ag-gold)" strokeWidth="2.8" />
      <circle cx="64" cy="64" r="54" fill="url(#ag-bg)" />

      <g clipPath="url(#ag-clip)">
        {/* Soft sun glow */}
        <circle cx="64" cy="42" r="24" fill="#C5E86C" opacity="0.18" />

        {/* Layered fields */}
        <path d="M4 90 Q34 78 64 86 T124 82 L124 124 L4 124 Z" fill="#0C9B68" opacity="0.22" />
        <path d="M4 97 Q38 86 70 94 T124 90 L124 124 L4 124 Z" fill="#08764F" opacity="0.28" />
        <path d="M4 105 Q46 96 84 103 T124 100 L124 124 L4 124 Z" fill="#073B2A" opacity="0.18" />

        {/* Stylized A / sprout mark */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Left stem of A */}
          <path
            d="M64 30 L40 86"
            fill="none"
            stroke="url(#ag-leaf)"
            strokeWidth="8"
          />
          {/* Right stem of A */}
          <path
            d="M64 30 L88 86"
            fill="none"
            stroke="url(#ag-leaf)"
            strokeWidth="8"
          />
          {/* Crossbar / field row */}
          <path
            d="M48 68 L80 68"
            fill="none"
            stroke="#D9A441"
            strokeWidth="5.5"
          />

          {/* Leaf crown */}
          <path
            d="M64 20 C56 24 50 32 52 40 C54 46 60 50 64 54 C68 50 74 46 76 40 C78 32 72 24 64 20 Z"
            fill="url(#ag-leaf)"
          />
          <path
            d="M64 26 L64 48"
            fill="none"
            stroke="#F4F8F3"
            strokeWidth="2.2"
            opacity="0.9"
          />
          <path
            d="M64 34 C60 36 57 39 57 42"
            fill="none"
            stroke="#F4F8F3"
            strokeWidth="1.8"
            opacity="0.75"
          />
          <path
            d="M64 38 C68 40 71 43 71 46"
            fill="none"
            stroke="#F4F8F3"
            strokeWidth="1.8"
            opacity="0.75"
          />

          {/* Small grain dots on crossbar ends */}
          <circle cx="46.5" cy="68" r="2.4" fill="#F0CB6A" />
          <circle cx="81.5" cy="68" r="2.4" fill="#F0CB6A" />
        </g>

        {/* Base soil arc */}
        <path
          d="M28 94 Q64 84 100 94"
          fill="none"
          stroke="#073B2A"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.25"
        />
      </g>
    </svg>
  );
};

AgroviaLogo.displayName = 'AgroviaLogo';

import React from 'react';

interface EmblemProps {
  size?: number;
  className?: string;
  monochrome?: boolean;
}

/**
 * Geometric metallic gold octagonal bullion crest — matches Android ic_launcher_foreground.xml
 * and AlKamelBranding.kt pixel-for-pixel.
 */
export const AlKamelEmblemSvg: React.FC<EmblemProps> = ({
  size = 44,
  className = '',
  monochrome = false,
}) => {
  const gradId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 108 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {!monochrome && (
        <defs>
          <linearGradient id={gradId} x1="16" y1="16" x2="92" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F7DF8D" />
            <stop offset="52%" stopColor="#D4AF37" />
            <stop offset="100%" stopColor="#9C7818" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M36 12 H72 L96 36 V72 L72 96 H36 L12 72 V36 Z"
        stroke={monochrome ? 'currentColor' : `url(#${gradId})`}
        strokeWidth="6.2"
        strokeLinejoin="miter"
      />
      <path
        d="M54 25 L83 54 L54 83 L25 54 Z"
        stroke={monochrome ? 'currentColor' : `url(#${gradId})`}
        strokeWidth="4.6"
        strokeLinejoin="miter"
      />
      <path
        d="M54 41 L67 54 L54 67 L41 54 Z"
        fill={monochrome ? 'currentColor' : `url(#${gradId})`}
      />
    </svg>
  );
};

interface AdaptiveIconPreviewProps {
  shape: 'squircle' | 'circle' | 'rounded' | 'teardrop';
  size?: number;
  monochrome?: boolean;
}

export const AdaptiveIconTile: React.FC<AdaptiveIconPreviewProps> = ({
  shape,
  size = 72,
  monochrome = false,
}) => {
  const shapeStyle: React.CSSProperties =
    shape === 'circle'
      ? { borderRadius: '9999px' }
      : shape === 'rounded'
      ? { borderRadius: '22%' }
      : shape === 'teardrop'
      ? { borderRadius: '50% 50% 50% 14%' }
      : { borderRadius: '28%' };

  return (
    <div
      style={{ width: size, height: size, ...shapeStyle }}
      className={
        monochrome
          ? 'flex items-center justify-center bg-[#232329] text-[#F4F2ED] border border-white/10 shadow-md'
          : 'flex items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#1F1D18_0%,#0C0C0F_65%,#070709_100%)] border border-[#D4AF37]/30 shadow-lg'
      }
    >
      <AlKamelEmblemSvg size={Math.round(size * 0.62)} monochrome={monochrome} />
    </div>
  );
};

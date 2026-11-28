import React, { useId } from 'react';

interface MiniSparklineProps {
  points: number[];
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';
  height?: number;
  emptyLabelAr?: string;
}

export const MiniSparkline: React.FC<MiniSparklineProps> = ({
  points,
  direction,
  height = 56,
  emptyLabelAr = 'بانتظار نقاط حركة يومية حقيقية',
}) => {
  const gradientId = useId();
  const validPoints = points.filter((p) => Number.isFinite(p) && p > 0);

  if (validPoints.length < 2) {
    return (
      <div
        style={{ height }}
        className="w-full rounded-xl border border-dashed border-[#E2DACA] dark:border-[#262630] bg-[#FAF8F4] dark:bg-[#0D0D10] flex items-center justify-center px-3 text-[11px] text-[#5D5A52] dark:text-[#8E8B82] text-center"
      >
        {emptyLabelAr}
      </div>
    );
  }

  const width = 220;
  const padX = 4;
  const padY = 6;
  const minVal = Math.min(...validPoints);
  const maxVal = Math.max(...validPoints);
  const range = maxVal - minVal;

  const coords = validPoints.map((val, idx) => {
    const x =
      padX + (idx / Math.max(1, validPoints.length - 1)) * (width - padX * 2);
    const normalizedY = range > 0 ? (val - minVal) / range : 0.5;
    const y = padY + (1 - normalizedY) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  const strokeColor =
    direction === 'BULLISH'
      ? '#22C55E'
      : direction === 'BEARISH'
      ? '#EF4444'
      : direction === 'NEUTRAL'
      ? '#F59E0B'
      : '#D4AF37';

  const lastPt = coords[coords.length - 1];

  return (
    <div className="w-full" aria-label="رسم مصغر للحركة اليومية">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={lastPt.x}
          cy={lastPt.y}
          r="3.2"
          fill={strokeColor}
        />
      </svg>
    </div>
  );
};

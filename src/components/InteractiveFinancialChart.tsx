import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { OhlcvCandle } from '../services/marketApiClient';
import type { TechnicalIndicatorBundle } from '../domain/technicalIndicatorsEngine';
import { formatNumeric } from '../domain/marketEngine';

export type ChartDisplayType = 'candlestick' | 'line' | 'bar';

export interface ChartOverlaysConfig {
  showEma: boolean;
  showBollinger: boolean;
  showSupportResistance: boolean;
  showSignals: boolean;
}

interface InteractiveFinancialChartProps {
  candles: OhlcvCandle[];
  indicators: TechnicalIndicatorBundle;
  chartType: ChartDisplayType;
  overlays: ChartOverlaysConfig;
  compact: boolean;
}

function formatAxisTime(ts: number, spanMillis: number): string {
  try {
    const d = new Date(ts);
    if (spanMillis <= 3 * 86400 * 1000) {
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    }
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

function formatFullArabicDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('ar');
  }
}

export const InteractiveFinancialChart: React.FC<
  InteractiveFinancialChartProps
> = ({ candles, indicators, chartType, overlays, compact }) => {
  const total = candles.length;
  const defaultVisible = Math.min(total, compact ? 42 : 72);

  const [visibleCount, setVisibleCount] = useState<number>(
    Math.max(10, defaultVisible)
  );
  const [rightOffset, setRightOffset] = useState<number>(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startOffset: number;
  }>({ dragging: false, startX: 0, startOffset: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    setVisibleCount(Math.max(10, Math.min(total, compact ? 42 : 72)));
    setRightOffset(0);
    setActiveIndex(null);
  }, [total, compact]);

  const clampedVisible = Math.max(8, Math.min(total, visibleCount));
  const maxOffset = Math.max(0, total - clampedVisible);
  const safeOffset = Math.max(0, Math.min(maxOffset, rightOffset));
  const endIdx = Math.max(0, total - safeOffset);
  const startIdx = Math.max(0, endIdx - clampedVisible);

  const visibleCandles = useMemo(
    () => candles.slice(startIdx, endIdx),
    [candles, startIdx, endIdx]
  );

  const inspectedCandle =
    activeIndex !== null && activeIndex >= 0 && activeIndex < total
      ? candles[activeIndex]
      : total > 0
      ? candles[total - 1]
      : null;

  const handleZoom = (factor: number) => {
    setVisibleCount((prev) => {
      const next = Math.round(prev * factor);
      return Math.max(10, Math.min(total, next));
    });
  };

  const handlePanStep = (deltaCandles: number) => {
    setRightOffset((prev) => Math.max(0, Math.min(maxOffset, prev + deltaCandles)));
  };

  const handleResetView = () => {
    setVisibleCount(Math.max(10, Math.min(total, compact ? 42 : 72)));
    setRightOffset(0);
    setActiveIndex(null);
  };

  if (total === 0) {
    return (
      <div className="h-[320px] rounded-xl border border-dashed border-[#E2DACA] dark:border-[#262630] bg-[#FAF8F4] dark:bg-[#0D0D10] flex items-center justify-center p-6 text-center text-sm text-[#5D5A52] dark:text-[#A5A29B]">
        لا توجد شموع تاريخية محمّلة بعد. اضغط «تحديث الرسم» لجلب بيانات حقيقية.
      </div>
    );
  }

  // Chart Geometry
  const viewWidth = compact ? 360 : 880;
  const viewHeight = compact ? 300 : 390;
  const padLeft = 14;
  const padRight = 70;
  const padTop = 18;
  const padBottom = 32;
  const plotW = viewWidth - padLeft - padRight;
  const plotH = viewHeight - padTop - padBottom;

  // Price bounds including enabled overlays
  let minPrice = Infinity;
  let maxPrice = -Infinity;

  for (let i = startIdx; i < endIdx; i++) {
    const c = candles[i];
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;

    if (overlays.showEma) {
      const e20 = indicators.ema.series20[i];
      const e50 = indicators.ema.series50[i];
      if (e20 !== null) {
        minPrice = Math.min(minPrice, e20);
        maxPrice = Math.max(maxPrice, e20);
      }
      if (e50 !== null) {
        minPrice = Math.min(minPrice, e50);
        maxPrice = Math.max(maxPrice, e50);
      }
    }
    if (overlays.showBollinger) {
      const u = indicators.bollinger.upperSeries[i];
      const l = indicators.bollinger.lowerSeries[i];
      if (u !== null) maxPrice = Math.max(maxPrice, u);
      if (l !== null) minPrice = Math.min(minPrice, l);
    }
  }

  if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice)) {
    minPrice = 0;
    maxPrice = 1;
  }
  const priceSpan = Math.max(0.5, maxPrice - minPrice);
  const paddedMin = minPrice - priceSpan * 0.08;
  const paddedMax = maxPrice + priceSpan * 0.08;
  const paddedSpan = paddedMax - paddedMin;

  const yForPrice = (price: number) =>
    padTop + ((paddedMax - price) / paddedSpan) * plotH;

  const slotW = plotW / Math.max(1, visibleCandles.length);
  const xForLocalIndex = (localIdx: number) =>
    padLeft + localIdx * slotW + slotW / 2;

  const buildOverlayPath = (series: Array<number | null>): string => {
    let d = '';
    let started = false;
    for (let local = 0; local < visibleCandles.length; local++) {
      const globalIdx = startIdx + local;
      const val = series[globalIdx];
      if (val === null || !Number.isFinite(val)) {
        started = false;
        continue;
      }
      const x = xForLocalIndex(local);
      const y = yForPrice(val);
      d += `${started ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)} `;
      started = true;
    }
    return d.trim();
  };

  const buildBollingerFillPath = (): string => {
    const upperPts: Array<{ x: number; y: number }> = [];
    const lowerPts: Array<{ x: number; y: number }> = [];
    for (let local = 0; local < visibleCandles.length; local++) {
      const globalIdx = startIdx + local;
      const u = indicators.bollinger.upperSeries[globalIdx];
      const l = indicators.bollinger.lowerSeries[globalIdx];
      if (u !== null && l !== null) {
        const x = xForLocalIndex(local);
        upperPts.push({ x, y: yForPrice(u) });
        lowerPts.push({ x, y: yForPrice(l) });
      }
    }
    if (upperPts.length < 2) return '';
    const topStr = upperPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const botStr = lowerPts
      .reverse()
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    return `${topStr} ${botStr} Z`;
  };

  const lineClosePath = visibleCandles
    .map((c, local) => {
      const x = xForLocalIndex(local);
      const y = yForPrice(c.close);
      return `${local === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const price = paddedMax - frac * paddedSpan;
    return { price, y: padTop + frac * plotH };
  });

  const xTickCount = compact ? 3 : 5;
  const spanMillis =
    visibleCandles.length >= 2
      ? visibleCandles[visibleCandles.length - 1].timestamp -
        visibleCandles[0].timestamp
      : 0;
  const xTicks = Array.from({ length: xTickCount }, (_, i) => {
    const local = Math.min(
      visibleCandles.length - 1,
      Math.round((i / Math.max(1, xTickCount - 1)) * (visibleCandles.length - 1))
    );
    return {
      x: xForLocalIndex(local),
      label: formatAxisTime(visibleCandles[local].timestamp, spanMillis),
    };
  });

  const updatePointerInspection = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * viewWidth;
    const localIdx = Math.floor((relX - padLeft) / slotW);
    if (localIdx >= 0 && localIdx < visibleCandles.length) {
      setActiveIndex(startIdx + localIdx);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startOffset: safeOffset,
    };
    updatePointerInspection(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragStateRef.current.dragging) {
      const svg = svgRef.current;
      if (svg) {
        const rect = svg.getBoundingClientRect();
        const pxPerCandle = (rect.width * (plotW / viewWidth)) / Math.max(1, visibleCandles.length);
        const deltaPx = e.clientX - dragStateRef.current.startX;
        const deltaCandles = Math.round(deltaPx / Math.max(4, pxPerCandle));
        const nextOffset = Math.max(
          0,
          Math.min(maxOffset, dragStateRef.current.startOffset + deltaCandles)
        );
        setRightOffset(nextOffset);
      }
    }
    updatePointerInspection(e.clientX);
  };

  const handlePointerUp = () => {
    dragStateRef.current.dragging = false;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (e.deltaY < 0) handleZoom(0.84);
    else handleZoom(1.2);
  };

  const inspectedDelta =
    inspectedCandle !== null ? inspectedCandle.close - inspectedCandle.open : 0;
  const inspectedBullish = inspectedDelta >= 0;

  return (
    <div className="space-y-3">
      {/* Live Touch / Hover OHLC Readout Bar */}
      <div className="rounded-xl border border-[#EFE9DC] dark:border-[#22222B] bg-[#FAF8F4] dark:bg-[#0D0D10] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
            {inspectedCandle
              ? formatFullArabicDateTime(inspectedCandle.timestamp)
              : '—'}
          </span>
          <span>
            الافتتاح:{' '}
            <strong className="text-[#141416] dark:text-[#F4F2ED]">
              {inspectedCandle ? `$${formatNumeric(inspectedCandle.open, 2)}` : '—'}
            </strong>
          </span>
          <span>
            الأعلى:{' '}
            <strong className="text-[#15803D] dark:text-[#22C55E]">
              {inspectedCandle ? `$${formatNumeric(inspectedCandle.high, 2)}` : '—'}
            </strong>
          </span>
          <span>
            الأدنى:{' '}
            <strong className="text-[#B91C1C] dark:text-[#EF4444]">
              {inspectedCandle ? `$${formatNumeric(inspectedCandle.low, 2)}` : '—'}
            </strong>
          </span>
          <span>
            الإغلاق:{' '}
            <strong
              className={
                inspectedBullish
                  ? 'text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#B91C1C] dark:text-[#EF4444]'
              }
            >
              {inspectedCandle ? `$${formatNumeric(inspectedCandle.close, 2)}` : '—'}
            </strong>
          </span>
          {inspectedCandle?.volume != null && inspectedCandle.volume > 0 && (
            <span>
              الحجم:{' '}
              <strong className="text-[#141416] dark:text-[#F4F2ED]">
                {formatNumeric(inspectedCandle.volume, 0)}
              </strong>
            </span>
          )}
        </div>

        {/* Zoom & Pan Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleZoom(0.75)}
            aria-label="تكبير الرسم"
            title="تكبير"
            className="w-8 h-8 rounded-lg border border-[#E2DACA] dark:border-[#262630] bg-white dark:bg-[#15151A] flex items-center justify-center text-[#141416] dark:text-[#F4F2ED] hover:border-[#D4AF37] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(1.33)}
            aria-label="تصغير الرسم"
            title="تصغير"
            className="w-8 h-8 rounded-lg border border-[#E2DACA] dark:border-[#262630] bg-white dark:bg-[#15151A] flex items-center justify-center text-[#141416] dark:text-[#F4F2ED] hover:border-[#D4AF37] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handlePanStep(Math.max(4, Math.round(clampedVisible * 0.25)))}
            disabled={safeOffset >= maxOffset}
            aria-label="التحرك للماضي"
            title="التحرك للخلف"
            className="w-8 h-8 rounded-lg border border-[#E2DACA] dark:border-[#262630] bg-white dark:bg-[#15151A] flex items-center justify-center text-[#141416] dark:text-[#F4F2ED] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handlePanStep(-Math.max(4, Math.round(clampedVisible * 0.25)))}
            disabled={safeOffset <= 0}
            aria-label="التحرك للأحدث"
            title="التحرك للأمام"
            className="w-8 h-8 rounded-lg border border-[#E2DACA] dark:border-[#262630] bg-white dark:bg-[#15151A] flex items-center justify-center text-[#141416] dark:text-[#F4F2ED] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="إعادة ضبط العرض"
            title="إعادة الضبط"
            className="w-8 h-8 rounded-lg border border-[#E2DACA] dark:border-[#262630] bg-white dark:bg-[#15151A] flex items-center justify-center text-[#9A7418] dark:text-[#D4AF37] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Interactive SVG Canvas */}
      <div
        dir="ltr"
        className="w-full rounded-xl border border-[#E2DACA] dark:border-[#22222B] bg-[#0B0B0E] overflow-hidden select-none touch-none"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          className="w-full h-auto block cursor-crosshair"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            dragStateRef.current.dragging = false;
            setActiveIndex(null);
          }}
          onWheel={handleWheel}
        >
          {/* Horizontal Grid & Y-Axis Price Labels */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={viewWidth - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="#23232C"
                strokeWidth="1"
              />
              <text
                x={viewWidth - padRight + 8}
                y={tick.y + 4}
                fill="#A5A29B"
                fontSize="10.5"
                fontFamily="monospace"
              >
                {tick.price.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Bollinger Bands Overlay */}
          {overlays.showBollinger && (
            <g>
              {buildBollingerFillPath() && (
                <path
                  d={buildBollingerFillPath()}
                  fill="#60A5FA"
                  fillOpacity="0.09"
                />
              )}
              <path
                d={buildOverlayPath(indicators.bollinger.upperSeries)}
                fill="none"
                stroke="#60A5FA"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <path
                d={buildOverlayPath(indicators.bollinger.middleSeries)}
                fill="none"
                stroke="#93C5FD"
                strokeWidth="1"
                strokeOpacity="0.7"
              />
              <path
                d={buildOverlayPath(indicators.bollinger.lowerSeries)}
                fill="none"
                stroke="#60A5FA"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            </g>
          )}

          {/* Support & Resistance Horizontal Levels */}
          {overlays.showSupportResistance && (
            <g>
              {indicators.resistanceLevels
                .filter((lvl) => lvl >= paddedMin && lvl <= paddedMax)
                .slice(0, 2)
                .map((lvl, idx) => {
                  const y = yForPrice(lvl);
                  return (
                    <g key={`res-${idx}`}>
                      <line
                        x1={padLeft}
                        x2={viewWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#EF4444"
                        strokeWidth="1"
                        strokeDasharray="5 4"
                        strokeOpacity="0.8"
                      />
                      <text
                        x={padLeft + 6}
                        y={y - 4}
                        fill="#FCA5A5"
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        R {lvl.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

              {indicators.supportLevels
                .filter((lvl) => lvl >= paddedMin && lvl <= paddedMax)
                .slice(0, 2)
                .map((lvl, idx) => {
                  const y = yForPrice(lvl);
                  return (
                    <g key={`sup-${idx}`}>
                      <line
                        x1={padLeft}
                        x2={viewWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#22C55E"
                        strokeWidth="1"
                        strokeDasharray="5 4"
                        strokeOpacity="0.8"
                      />
                      <text
                        x={padLeft + 6}
                        y={y - 4}
                        fill="#86EFAC"
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        S {lvl.toFixed(1)}
                      </text>
                    </g>
                  );
                })}
            </g>
          )}

          {/* Series Rendering: Candlestick / Line / OHLC Bar */}
          {chartType === 'line' && (
            <path
              d={lineClosePath}
              fill="none"
              stroke="#D4AF37"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {chartType === 'candlestick' &&
            visibleCandles.map((candle, local) => {
              const x = xForLocalIndex(local);
              const isUp = candle.close >= candle.open;
              const color = isUp ? '#22C55E' : '#EF4444';
              const bodyTop = yForPrice(Math.max(candle.open, candle.close));
              const bodyBot = yForPrice(Math.min(candle.open, candle.close));
              const bodyH = Math.max(1.5, bodyBot - bodyTop);
              const bodyW = Math.max(2.5, Math.min(14, slotW * 0.66));

              return (
                <g key={candle.timestamp}>
                  <line
                    x1={x}
                    x2={x}
                    y1={yForPrice(candle.high)}
                    y2={yForPrice(candle.low)}
                    stroke={color}
                    strokeWidth="1.2"
                  />
                  <rect
                    x={x - bodyW / 2}
                    y={bodyTop}
                    width={bodyW}
                    height={bodyH}
                    fill={color}
                    rx="0.8"
                  />
                </g>
              );
            })}

          {chartType === 'bar' &&
            visibleCandles.map((candle, local) => {
              const x = xForLocalIndex(local);
              const isUp = candle.close >= candle.open;
              const color = isUp ? '#22C55E' : '#EF4444';
              const tickW = Math.max(2.5, Math.min(7, slotW * 0.35));

              return (
                <g key={candle.timestamp}>
                  <line
                    x1={x}
                    x2={x}
                    y1={yForPrice(candle.high)}
                    y2={yForPrice(candle.low)}
                    stroke={color}
                    strokeWidth="1.6"
                  />
                  <line
                    x1={x - tickW}
                    x2={x}
                    y1={yForPrice(candle.open)}
                    y2={yForPrice(candle.open)}
                    stroke={color}
                    strokeWidth="1.6"
                  />
                  <line
                    x1={x}
                    x2={x + tickW}
                    y1={yForPrice(candle.close)}
                    y2={yForPrice(candle.close)}
                    stroke={color}
                    strokeWidth="1.6"
                  />
                </g>
              );
            })}

          {/* EMA 20 & EMA 50 Overlays */}
          {overlays.showEma && (
            <g>
              <path
                d={buildOverlayPath(indicators.ema.series20)}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.6"
              />
              <path
                d={buildOverlayPath(indicators.ema.series50)}
                fill="none"
                stroke="#A855F7"
                strokeWidth="1.6"
              />
            </g>
          )}

          {/* Analysis Signals Overlay */}
          {overlays.showSignals &&
            indicators.chartSignals
              .filter((sig) => sig.index >= startIdx && sig.index < endIdx)
              .map((sig) => {
                const local = sig.index - startIdx;
                const x = xForLocalIndex(local);
                const y = yForPrice(sig.price);
                const isBull = sig.type === 'BULLISH';
                const markerY = isBull ? Math.min(padTop + plotH - 8, y + 12) : Math.max(padTop + 10, y - 12);
                return (
                  <g key={`${sig.index}-${sig.type}`}>
                    <polygon
                      points={
                        isBull
                          ? `${x},${markerY - 6} ${x - 5},${markerY + 4} ${x + 5},${markerY + 4}`
                          : `${x},${markerY + 6} ${x - 5},${markerY - 4} ${x + 5},${markerY - 4}`
                      }
                      fill={isBull ? '#22C55E' : '#EF4444'}
                    />
                  </g>
                );
              })}

          {/* Active Crosshair */}
          {activeIndex !== null &&
            activeIndex >= startIdx &&
            activeIndex < endIdx && (
              <g>
                <line
                  x1={xForLocalIndex(activeIndex - startIdx)}
                  x2={xForLocalIndex(activeIndex - startIdx)}
                  y1={padTop}
                  y2={padTop + plotH}
                  stroke="#D4AF37"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1={padLeft}
                  x2={viewWidth - padRight}
                  y1={yForPrice(candles[activeIndex].close)}
                  y2={yForPrice(candles[activeIndex].close)}
                  stroke="#D4AF37"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={xForLocalIndex(activeIndex - startIdx)}
                  cy={yForPrice(candles[activeIndex].close)}
                  r="4"
                  fill="#D4AF37"
                />
              </g>
            )}

          {/* X-Axis Timestamps */}
          {xTicks.map((tick, idx) => (
            <text
              key={idx}
              x={tick.x}
              y={viewHeight - 10}
              textAnchor="middle"
              fill="#8E8B82"
              fontSize="10"
              fontFamily="monospace"
            >
              {tick.label}
            </text>
          ))}
        </svg>
      </div>

      {/* Compact Overlay Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {overlays.showEma && (
            <>
              <span className="text-[#B45309] dark:text-[#F59E0B]">— EMA 20</span>
              <span className="text-[#7E22CE] dark:text-[#C084FC]">— EMA 50</span>
            </>
          )}
          {overlays.showBollinger && (
            <span className="text-[#2563EB] dark:text-[#60A5FA]">
              ┈ Bollinger (20, 2)
            </span>
          )}
          {overlays.showSupportResistance && (
            <span>┈ الدعوم (أخضر) والمقاومات (أحمر)</span>
          )}
          {overlays.showSignals && <span>▲▼ إشارات التحليل</span>}
        </div>
        <span className="tabular-nums">
          عرض {visibleCandles.length} من {total} شمعة (اسحب للتحرك · عجلة الفأرة أو الأزرار للتكبير)
        </span>
      </div>
    </div>
  );
};

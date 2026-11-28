import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CandlestickChart,
  RefreshCw,
} from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import {
  CHART_RANGES,
  CHART_TIMEFRAMES,
  fetchMarketCandles,
  loadCachedCandles,
  type CandlesPayload,
  type ChartRangeId,
  type ChartTimeframeId,
} from '../services/marketApiClient';
import { computeTechnicalIndicators } from '../domain/technicalIndicatorsEngine';
import { formatArabicTimestamp, formatNumeric } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';
import {
  InteractiveFinancialChart,
  type ChartDisplayType,
  type ChartOverlaysConfig,
} from './InteractiveFinancialChart';

interface ChartsStageFourViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenIndicators: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

function defaultDateInputValue(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export const ChartsStageFourView: React.FC<ChartsStageFourViewProps> = ({
  snapshot,
  compact,
  onOpenIndicators,
  onToggleManualOffline,
}) => {
  const [chartType, setChartType] = useState<ChartDisplayType>('candlestick');
  const [timeframe, setTimeframe] = useState<ChartTimeframeId>('1H');
  const [range, setRange] = useState<ChartRangeId>('1m');
  const [customFromDate, setCustomFromDate] = useState<string>(() =>
    defaultDateInputValue(45)
  );
  const [customToDate, setCustomToDate] = useState<string>(() =>
    defaultDateInputValue(0)
  );

  const [overlays, setOverlays] = useState<ChartOverlaysConfig>({
    showEma: true,
    showBollinger: true,
    showSupportResistance: true,
    showSignals: true,
  });

  const [payload, setPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles('1H', '1m')
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);
  const [isCachedFallback, setIsCachedFallback] = useState(false);

  const loadCandles = useCallback(
    async (
      tf: ChartTimeframeId,
      rng: ChartRangeId,
      custom?: { fromStr: string; toStr: string }
    ) => {
      if (snapshot.isEffectivelyOffline) {
        const cached = loadCachedCandles(tf, rng === 'custom' ? '1m' : rng);
        setPayload(cached);
        setIsCachedFallback(Boolean(cached));
        setErrorAr(
          cached
            ? 'وضع عدم الاتصال نشط — يعرض الرسم آخر شموع مخزنة محلياً لهذه الفترة.'
            : 'وضع عدم الاتصال نشط ولا توجد شموع مخزنة مسبقاً لهذه الفترة.'
        );
        return;
      }

      let customRangeSec: { fromSec: number; toSec: number } | undefined;
      if (rng === 'custom') {
        const fStr = custom?.fromStr ?? customFromDate;
        const tStr = custom?.toStr ?? customToDate;
        const fromMs = Date.parse(`${fStr}T00:00:00Z`);
        const toMs = Date.parse(`${tStr}T23:59:59Z`);
        if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs >= toMs) {
          setErrorAr('يرجى اختيار تاريخ بداية أقدم من تاريخ النهاية للفترة المخصصة.');
          return;
        }
        customRangeSec = {
          fromSec: Math.floor(fromMs / 1000),
          toSec: Math.floor(toMs / 1000),
        };
      }

      setIsLoading(true);
      setErrorAr(null);
      setIsCachedFallback(false);

      try {
        const result = await fetchMarketCandles(tf, rng, customRangeSec);
        if (result.ok) {
          setPayload(result.data);
          setIsCachedFallback(false);
        } else {
          const fallback = loadCachedCandles(tf, rng === 'custom' ? '1m' : rng);
          if (fallback) {
            setPayload(fallback);
            setIsCachedFallback(true);
          }
          setErrorAr(result.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline, customFromDate, customToDate]
  );

  useEffect(() => {
    if (range !== 'custom') {
      loadCandles(timeframe, range);
    }
  }, [timeframe, range, loadCandles]);

  const indicators = useMemo(
    () =>
      computeTechnicalIndicators(
        payload?.candles ?? [],
        payload?.hasReliableVolume ?? false
      ),
    [payload]
  );

  const toggleOverlay = (key: keyof ChartOverlaysConfig) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Top Controls Bar */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <CandlestickChart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                الرسوم البيانية التفاعلية · XAU/USD
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {payload
                  ? `${payload.sourceNameAr} · آخر تحديث: ${formatArabicTimestamp(
                      payload.fetchedAtMillis
                    )}${isCachedFallback ? ' (نسخة مخزنة محلياً)' : ''}`
                  : 'بيانات شموع تاريخية حقيقية بدون أي أرقام افتراضية.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadCandles(timeframe, range)}
              disabled={isLoading || snapshot.isEffectivelyOffline}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'جاري التحميل...' : 'تحديث الرسم'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenIndicators}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>المؤشرات والتحليل متعدد الفترات</span>
            </button>
          </div>
        </div>

        {/* Row 1: Chart Type + Timeframes */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B] border border-[#E2DACA] dark:border-[#25252D]">
            {(
              [
                { id: 'candlestick', labelAr: 'شموع يابانية' },
                { id: 'line', labelAr: 'خطي (Line)' },
                { id: 'bar', labelAr: 'أعمدة (Bar)' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setChartType(mode.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  chartType === mode.id
                    ? 'bg-white dark:bg-[#24242D] text-[#141416] dark:text-[#F3D06B]'
                    : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                }`}
              >
                {mode.labelAr}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B] ml-1">
              الفترة:
            </span>
            {CHART_TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F5ECDA] dark:bg-[#2A2311] border-[#9A7418] dark:border-[#D4AF37] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {tf.labelAr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Historical Ranges + Custom Date Inputs */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B] ml-1">
              المدى التاريخي:
            </span>
            {CHART_RANGES.map((rng) => {
              const active = range === rng.id;
              return (
                <button
                  key={rng.id}
                  type="button"
                  onClick={() => setRange(rng.id)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F5ECDA] dark:bg-[#2A2311] border-[#9A7418] dark:border-[#D4AF37] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {rng.labelAr}
                </button>
              );
            })}
          </div>

          {range === 'custom' && (
            <div className="flex flex-wrap items-end gap-3 pt-1">
              <label className="text-xs space-y-1">
                <span className="block text-[#5D5A52] dark:text-[#A5A29B]">
                  من تاريخ
                </span>
                <input
                  type="date"
                  value={customFromDate}
                  onChange={(e) => setCustomFromDate(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#17171C] text-[#141416] dark:text-[#F4F2ED] text-xs font-mono"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="block text-[#5D5A52] dark:text-[#A5A29B]">
                  إلى تاريخ
                </span>
                <input
                  type="date"
                  value={customToDate}
                  onChange={(e) => setCustomToDate(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#17171C] text-[#141416] dark:text-[#F4F2ED] text-xs font-mono"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  loadCandles(timeframe, 'custom', {
                    fromStr: customFromDate,
                    toStr: customToDate,
                  })
                }
                disabled={isLoading}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] cursor-pointer whitespace-nowrap"
              >
                تطبيق الفترة المخصصة
              </button>
            </div>
          )}
        </div>

        {/* Row 3: Interactive Overlays Toggles */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B] ml-1">
            الطبقات فوق الرسم:
          </span>
          {(
            [
              { key: 'showEma', labelAr: 'المتوسطات EMA (20/50)' },
              { key: 'showBollinger', labelAr: 'نطاقات Bollinger Bands' },
              { key: 'showSupportResistance', labelAr: 'مستويات الدعم والمقاومة' },
              { key: 'showSignals', labelAr: 'إشارات التحليل' },
            ] as const
          ).map((item) => {
            const active = overlays[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleOverlay(item.key)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#141416] text-[#FAF8F4] dark:bg-[#2A2311] dark:text-[#F3D06B] border-[#141416] dark:border-[#D4AF37] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {item.labelAr}
              </button>
            );
          })}
        </div>

        {payload?.noteAr && (
          <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
            ملاحظة المصدر: {payload.noteAr}
          </p>
        )}

        {errorAr && (
          <div className="rounded-xl border border-[#B91C1C]/30 dark:border-[#EF4444]/35 bg-[#FEF2F2] dark:bg-[#221214] p-3 flex items-start gap-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorAr}</span>
          </div>
        )}
      </div>

      {/* Interactive Chart Container */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-4 sm:p-5">
        <InteractiveFinancialChart
          candles={payload?.candles ?? []}
          indicators={indicators}
          chartType={chartType}
          overlays={overlays}
          compact={compact}
        />
      </div>

      {/* Live Derived Key Readings Strip Below Chart */}
      <div
        className={`rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 grid gap-4 ${
          compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        <div className="space-y-1">
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            الإشارة المجمعة ({timeframe})
          </p>
          <p className="text-sm font-bold text-[#9A7418] dark:text-[#D4AF37]">
            {indicators.compositeSignalAr}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">مؤشر RSI (14)</p>
          <p className="text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
            {indicators.rsi.value !== null
              ? `${indicators.rsi.value.toFixed(1)} · ${indicators.rsi.signalLabelAr}`
              : '—'}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            نقطة الارتكاز (Pivot)
          </p>
          <p className="text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
            {indicators.pivotPoints.pivot !== null
              ? `$${formatNumeric(indicators.pivotPoints.pivot, 2)}`
              : '—'}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            تذبذب ATR (14)
          </p>
          <p className="text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
            {indicators.atr.valueUsd !== null
              ? `±$${formatNumeric(indicators.atr.valueUsd, 2)}`
              : '—'}
          </p>
        </div>
      </div>
    </div>
  );
};

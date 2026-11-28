import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CandlestickChart,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Minus,
  RefreshCw,
} from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import {
  CHART_TIMEFRAMES,
  fetchMarketCandles,
  fetchMultiTimeframeCandles,
  loadCachedCandles,
  loadCachedMultiTimeframe,
  type CandlesPayload,
  type ChartRangeId,
  type ChartTimeframeId,
  type MultiTimeframePayload,
} from '../services/marketApiClient';
import {
  computeTechnicalIndicators,
  evaluateMultiTimeframe,
} from '../domain/technicalIndicatorsEngine';
import {
  formatArabicTimestamp,
  formatNumeric,
  type MarketDirection,
} from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface TechnicalIndicatorsViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenCharts: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

const DEFAULT_RANGE_BY_TF: Record<ChartTimeframeId, ChartRangeId> = {
  '1m': '1d',
  '5m': '7d',
  '15m': '7d',
  '30m': '1m',
  '1H': '3m',
  '4H': '6m',
  '1D': '1y',
  '1W': '1y',
};

function directionVisuals(dir: MarketDirection) {
  switch (dir) {
    case 'BULLISH':
      return {
        labelAr: 'صاعد',
        textClass: 'text-[#15803D] dark:text-[#22C55E]',
        icon: <ArrowUpRight className="w-4 h-4 shrink-0" />,
      };
    case 'BEARISH':
      return {
        labelAr: 'هابط',
        textClass: 'text-[#B91C1C] dark:text-[#EF4444]',
        icon: <ArrowDownRight className="w-4 h-4 shrink-0" />,
      };
    case 'NEUTRAL':
      return {
        labelAr: 'محايد',
        textClass: 'text-[#B45309] dark:text-[#F59E0B]',
        icon: <Minus className="w-4 h-4 shrink-0" />,
      };
    default:
      return {
        labelAr: 'غير واضح',
        textClass: 'text-[#52525B] dark:text-[#D4D4D8]',
        icon: <HelpCircle className="w-4 h-4 shrink-0" />,
      };
  }
}

export const TechnicalIndicatorsView: React.FC<
  TechnicalIndicatorsViewProps
> = ({ snapshot, compact, onOpenCharts, onToggleManualOffline }) => {
  const [selectedTf, setSelectedTf] = useState<ChartTimeframeId>('1H');
  const [candlesPayload, setCandlesPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles('1H', DEFAULT_RANGE_BY_TF['1H'])
  );
  const [mtfPayload, setMtfPayload] = useState<MultiTimeframePayload | null>(() =>
    loadCachedMultiTimeframe()
  );
  const [loadingIndicators, setLoadingIndicators] = useState(false);
  const [loadingMtf, setLoadingMtf] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);
  const [expandedHelp, setExpandedHelp] = useState<Record<string, boolean>>({});

  const toggleHelp = (id: string) => {
    setExpandedHelp((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const refreshSingleTf = useCallback(
    async (tf: ChartTimeframeId) => {
      const targetRange = DEFAULT_RANGE_BY_TF[tf];
      if (snapshot.isEffectivelyOffline) {
        const cached = loadCachedCandles(tf, targetRange);
        setCandlesPayload(cached);
        setErrorAr(
          cached
            ? 'وضع عدم الاتصال نشط — تُحسب المؤشرات من آخر شموع محفوظة محلياً.'
            : 'وضع عدم الاتصال نشط ولا توجد شموع محفوظة لهذه الفترة بعد.'
        );
        return;
      }

      setLoadingIndicators(true);
      setErrorAr(null);
      try {
        const res = await fetchMarketCandles(tf, targetRange);
        if (res.ok) {
          setCandlesPayload(res.data);
        } else {
          const cached = loadCachedCandles(tf, targetRange);
          if (cached) setCandlesPayload(cached);
          setErrorAr(res.errorAr);
        }
      } finally {
        setLoadingIndicators(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  const refreshMultiTimeframe = useCallback(async () => {
    if (snapshot.isEffectivelyOffline) {
      const cached = loadCachedMultiTimeframe();
      setMtfPayload(cached);
      return;
    }

    setLoadingMtf(true);
    try {
      const res = await fetchMultiTimeframeCandles();
      if (res.ok) {
        setMtfPayload(res.data);
      } else {
        setErrorAr((prev) => prev ?? res.errorAr);
      }
    } finally {
      setLoadingMtf(false);
    }
  }, [snapshot.isEffectivelyOffline]);

  useEffect(() => {
    refreshSingleTf(selectedTf);
  }, [selectedTf, refreshSingleTf]);

  useEffect(() => {
    refreshMultiTimeframe();
  }, [refreshMultiTimeframe]);

  const bundle = useMemo(
    () =>
      computeTechnicalIndicators(
        candlesPayload?.candles ?? [],
        candlesPayload?.hasReliableVolume ?? false
      ),
    [candlesPayload]
  );

  const mtfSummary = useMemo(
    () => evaluateMultiTimeframe(mtfPayload?.timeframes ?? []),
    [mtfPayload]
  );

  const renderHelpToggle = (id: string, explanationAr: string) => {
    const open = Boolean(expandedHelp[id]);
    return (
      <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
        <button
          type="button"
          onClick={() => toggleHelp(id)}
          className="w-full flex items-center justify-between text-xs font-medium text-[#9A7418] dark:text-[#D4AF37] hover:underline cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{open ? 'إخفاء الشرح المختصر' : 'شرح مبسط للمؤشر'}</span>
          </span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {open && (
          <p className="mt-2 text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
            {explanationAr}
          </p>
        )}
      </div>
    );
  };

  const compositeVis = directionVisuals(bundle.compositeDirection);

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Timeframe Selector */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                المؤشرات الفنية الحقيقية والتحليل متعدد الفترات
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                محسوبة رياضياً من شموع الذهب الحقيقية ({bundle.candleCount} شمعة · الإطار{' '}
                {selectedTf}) · آخر تحديث:{' '}
                {formatArabicTimestamp(candlesPayload?.fetchedAtMillis ?? null)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                refreshSingleTf(selectedTf);
                refreshMultiTimeframe();
              }}
              disabled={loadingIndicators || loadingMtf || snapshot.isEffectivelyOffline}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  loadingIndicators || loadingMtf ? 'animate-spin' : ''
                }`}
              />
              <span>تحديث المؤشرات</span>
            </button>
            <button
              type="button"
              onClick={onOpenCharts}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <CandlestickChart className="w-3.5 h-3.5" />
              <span>فتح الرسم التفاعلي</span>
            </button>
          </div>
        </div>

        {/* Timeframe Selector */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B] ml-1">
              الإطار الزمني للمؤشرات:
            </span>
            {CHART_TIMEFRAMES.map((tf) => {
              const active = selectedTf === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setSelectedTf(tf.id)}
                  className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F5ECDA] dark:bg-[#2A2311] border-[#9A7418] dark:border-[#D4AF37] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                  }`}
                >
                  {tf.labelAr}
                </button>
              );
            })}
          </div>

          <div
            className={`inline-flex items-center gap-1.5 text-xs font-bold ${compositeVis.textClass}`}
          >
            {compositeVis.icon}
            <span>
              الخلاصة ({selectedTf}): {bundle.compositeSignalAr}
            </span>
          </div>
        </div>

        {errorAr && (
          <div className="rounded-xl border border-[#B91C1C]/30 dark:border-[#EF4444]/35 bg-[#FEF2F2] dark:bg-[#221214] p-3 flex items-start gap-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorAr}</span>
          </div>
        )}
      </div>

      {/* 8 Real Technical Indicator Cards */}
      <div
        className={`grid gap-4 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {/* 1. RSI (14) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                  01. مؤشر القوة النسبية (RSI 14)
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  {bundle.rsi.stateLabelAr}
                </p>
              </div>
              <span
                className={`text-xl font-bold tabular-nums ${
                  directionVisuals(bundle.rsi.direction).textClass
                }`}
              >
                {bundle.rsi.value !== null ? bundle.rsi.value.toFixed(2) : '—'}
              </span>
            </div>

            {bundle.rsi.value !== null && (
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-[#EFE9DC] dark:bg-[#202028] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      bundle.rsi.value >= 70
                        ? 'bg-[#EF4444]'
                        : bundle.rsi.value <= 30
                        ? 'bg-[#22C55E]'
                        : 'bg-[#D4AF37]'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, bundle.rsi.value))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-[#8C877C] dark:text-[#71717A]">
                  <span>0 (تشبع بيعي 30)</span>
                  <span>50</span>
                  <span>(تشبع شرائي 70) 100</span>
                </div>
              </div>
            )}

            <p className="text-xs text-[#2C2B28] dark:text-[#D4D2CB]">
              الإشارة: <strong>{bundle.rsi.signalLabelAr}</strong>
            </p>
          </div>
          {renderHelpToggle('rsi', bundle.rsi.explanationAr)}
        </div>

        {/* 2. MACD (12, 26, 9) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                  02. مؤشر MACD (12, 26, 9)
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  {bundle.macd.crossoverLabelAr}
                </p>
              </div>
              <span
                className={`text-xs font-bold ${
                  directionVisuals(bundle.macd.direction).textClass
                }`}
              >
                {bundle.macd.momentumLabelAr}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">خط MACD</span>
                <p className="mt-0.5 font-bold tabular-nums">
                  {formatNumeric(bundle.macd.macdLine, 3)}
                </p>
              </div>
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">خط Signal</span>
                <p className="mt-0.5 font-bold tabular-nums">
                  {formatNumeric(bundle.macd.signalLine, 3)}
                </p>
              </div>
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">Histogram</span>
                <p
                  className={`mt-0.5 font-bold tabular-nums ${
                    bundle.macd.histogram !== null
                      ? bundle.macd.histogram >= 0
                        ? 'text-[#15803D] dark:text-[#22C55E]'
                        : 'text-[#B91C1C] dark:text-[#EF4444]'
                      : ''
                  }`}
                >
                  {formatNumeric(bundle.macd.histogram, 3)}
                </p>
              </div>
            </div>
          </div>
          {renderHelpToggle('macd', bundle.macd.explanationAr)}
        </div>

        {/* 3. EMA (20, 50, 100, 200) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                  03. المتوسطات المتحركة الأسية (EMA)
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  {bundle.ema.signalLabelAr}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  directionVisuals(bundle.ema.direction).textClass
                }`}
              >
                {directionVisuals(bundle.ema.direction).icon}
                <span>{directionVisuals(bundle.ema.direction).labelAr}</span>
              </span>
            </div>

            <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] text-xs">
              {(
                [
                  { label: 'EMA 20', val: bundle.ema.ema20, req: 20 },
                  { label: 'EMA 50', val: bundle.ema.ema50, req: 50 },
                  { label: 'EMA 100', val: bundle.ema.ema100, req: 100 },
                  { label: 'EMA 200', val: bundle.ema.ema200, req: 200 },
                ] as const
              ).map((row) => {
                const above =
                  row.val !== null &&
                  bundle.latestClose !== null &&
                  bundle.latestClose > row.val;
                return (
                  <div
                    key={row.label}
                    className="py-2 flex items-center justify-between gap-2"
                  >
                    <span className="font-mono font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      {row.label}
                    </span>
                    {row.val !== null ? (
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="font-bold">
                          ${formatNumeric(row.val, 2)}
                        </span>
                        <span
                          className={
                            above
                              ? 'text-[#15803D] dark:text-[#22C55E]'
                              : 'text-[#B91C1C] dark:text-[#EF4444]'
                          }
                        >
                          {above ? 'السعر أعلى' : 'السعر أسفل'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#8C877C] dark:text-[#71717A]">
                        يتطلب {row.req} شمعة (المتوفر {bundle.candleCount})
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {renderHelpToggle('ema', bundle.ema.explanationAr)}
        </div>

        {/* 4. Bollinger Bands (20, 2) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                04. نطاقات بولينجر (Bollinger Bands 20, 2)
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {bundle.bollinger.volatilityLabelAr}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">الحد العلوي</span>
                <p className="mt-0.5 font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
                  {bundle.bollinger.upper !== null
                    ? `$${formatNumeric(bundle.bollinger.upper, 2)}`
                    : '—'}
                </p>
              </div>
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">الخط الأوسط</span>
                <p className="mt-0.5 font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                  {bundle.bollinger.middle !== null
                    ? `$${formatNumeric(bundle.bollinger.middle, 2)}`
                    : '—'}
                </p>
              </div>
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">الحد السفلي</span>
                <p className="mt-0.5 font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
                  {bundle.bollinger.lower !== null
                    ? `$${formatNumeric(bundle.bollinger.lower, 2)}`
                    : '—'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
              <span>
                اتساع التذبذب:{' '}
                <strong className="text-[#141416] dark:text-[#F4F2ED]">
                  {bundle.bollinger.bandwidthPercent !== null
                    ? `${bundle.bollinger.bandwidthPercent.toFixed(2)}%`
                    : '—'}
                </strong>
              </span>
              <span>
                موقع السعر (%B):{' '}
                <strong className="text-[#141416] dark:text-[#F4F2ED]">
                  {bundle.bollinger.percentB !== null
                    ? `${bundle.bollinger.percentB.toFixed(1)}%`
                    : '—'}
                </strong>
              </span>
            </div>
          </div>
          {renderHelpToggle('bollinger', bundle.bollinger.explanationAr)}
        </div>

        {/* 5. ATR (14) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                  05. متوسط المدى الحقيقي (ATR 14)
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  تقييم المخاطر: {bundle.atr.riskLabelAr}
                </p>
              </div>
              <span className="text-lg font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                {bundle.atr.valueUsd !== null
                  ? `$${formatNumeric(bundle.atr.valueUsd, 2)}`
                  : '—'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                  المدى المتوقع للحركة
                </span>
                <p className="mt-0.5 font-bold tabular-nums">
                  {bundle.atr.expectedRangeUsd !== null
                    ? `±$${formatNumeric(bundle.atr.expectedRangeUsd, 2)} / شمعة`
                    : '—'}
                </p>
              </div>
              <div>
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                  نسبة التذبذب من السعر
                </span>
                <p className="mt-0.5 font-bold tabular-nums">
                  {bundle.atr.percentOfPrice !== null
                    ? `${bundle.atr.percentOfPrice.toFixed(2)}%`
                    : '—'}
                </p>
              </div>
            </div>
          </div>
          {renderHelpToggle('atr', bundle.atr.explanationAr)}
        </div>

        {/* 6. Volume */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                06. حجم التداول (Volume)
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {bundle.volume.activityLabelAr}
              </p>
            </div>

            {bundle.volume.available ? (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
                <div>
                  <span className="text-[#5D5A52] dark:text-[#A5A29B]">آخر حجم</span>
                  <p className="mt-0.5 font-bold tabular-nums">
                    {formatNumeric(bundle.volume.latestVolume, 0)}
                  </p>
                </div>
                <div>
                  <span className="text-[#5D5A52] dark:text-[#A5A29B]">متوسط 20</span>
                  <p className="mt-0.5 font-bold tabular-nums">
                    {formatNumeric(bundle.volume.averageVolume20, 0)}
                  </p>
                </div>
                <div>
                  <span className="text-[#5D5A52] dark:text-[#A5A29B]">النسبة</span>
                  <p className="mt-0.5 font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                    {bundle.volume.ratioToAverage !== null
                      ? `${bundle.volume.ratioToAverage.toFixed(2)}x`
                      : '—'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs text-[#8C877C] dark:text-[#8E8B82]">
                لا تتوفر بيانات حجم تداول موثوقة لهذه الشموع من المزود الحالي (لا يتم اختلاق أرقام حجم).
              </p>
            )}
          </div>
          {renderHelpToggle('volume', bundle.volume.explanationAr)}
        </div>

        {/* 7. Fibonacci Retracement & Extension */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                07. مستويات فيبوناتشي (التصحيح والامتداد)
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                {bundle.fibonacci.swingHigh !== null &&
                bundle.fibonacci.swingLow !== null
                  ? `النطاق المرجعي: قمة $${formatNumeric(
                      bundle.fibonacci.swingHigh,
                      2
                    )} · قاع $${formatNumeric(bundle.fibonacci.swingLow, 2)}`
                  : 'بانتظار شموع كافية لحساب القمة والقاع'}
              </p>
            </div>

            {bundle.fibonacci.retracements.length > 0 && (
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                    مستويات التصحيح
                  </p>
                  {bundle.fibonacci.retracements.map((lvl) => (
                    <div
                      key={lvl.ratioLabel}
                      className="flex justify-between tabular-nums"
                    >
                      <span className="font-mono text-[#5D5A52] dark:text-[#A5A29B]">
                        {lvl.ratioLabel}
                      </span>
                      <span className="font-semibold">
                        ${formatNumeric(lvl.price, 2)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                    الامتداد والدعم/المقاومة
                  </p>
                  {bundle.fibonacci.extensions.map((lvl) => (
                    <div
                      key={lvl.ratioLabel}
                      className="flex justify-between tabular-nums"
                    >
                      <span className="font-mono text-[#5D5A52] dark:text-[#A5A29B]">
                        {lvl.ratioLabel}
                      </span>
                      <span className="font-semibold">
                        ${formatNumeric(lvl.price, 2)}
                      </span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1">
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#15803D] dark:text-[#22C55E]">أقرب دعم</span>
                      <span className="font-bold">
                        {bundle.fibonacci.nearestSupport !== null
                          ? `$${formatNumeric(bundle.fibonacci.nearestSupport, 2)}`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between tabular-nums">
                      <span className="text-[#B91C1C] dark:text-[#EF4444]">أقرب مقاومة</span>
                      <span className="font-bold">
                        {bundle.fibonacci.nearestResistance !== null
                          ? `$${formatNumeric(bundle.fibonacci.nearestResistance, 2)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          {renderHelpToggle('fibonacci', bundle.fibonacci.explanationAr)}
        </div>

        {/* 8. Classic Pivot Points (P, R1-R3, S1-S3) */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                08. نقاط البيفوت (Pivot · R1–R3 · S1–S3)
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {bundle.pivotPoints.positionLabelAr}
              </p>
            </div>

            <div className="pt-2 border-t border-[#EFE9DC] dark:border-[#202027] space-y-2 text-xs">
              <div className="flex items-center justify-between py-1">
                <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                  نقطة الارتكاز (Pivot)
                </span>
                <span className="text-sm font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                  {bundle.pivotPoints.pivot !== null
                    ? `$${formatNumeric(bundle.pivotPoints.pivot, 2)}`
                    : '—'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#B91C1C] dark:text-[#EF4444]">
                    المقاومات (R)
                  </p>
                  {[
                    { k: 'R1', v: bundle.pivotPoints.r1 },
                    { k: 'R2', v: bundle.pivotPoints.r2 },
                    { k: 'R3', v: bundle.pivotPoints.r3 },
                  ].map((item) => (
                    <div key={item.k} className="flex justify-between tabular-nums">
                      <span className="font-mono text-[#5D5A52] dark:text-[#A5A29B]">
                        {item.k}
                      </span>
                      <span className="font-semibold">
                        {item.v !== null ? `$${formatNumeric(item.v, 2)}` : '—'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-[#15803D] dark:text-[#22C55E]">
                    الدعوم (S)
                  </p>
                  {[
                    { k: 'S1', v: bundle.pivotPoints.s1 },
                    { k: 'S2', v: bundle.pivotPoints.s2 },
                    { k: 'S3', v: bundle.pivotPoints.s3 },
                  ].map((item) => (
                    <div key={item.k} className="flex justify-between tabular-nums">
                      <span className="font-mono text-[#5D5A52] dark:text-[#A5A29B]">
                        {item.k}
                      </span>
                      <span className="font-semibold">
                        {item.v !== null ? `$${formatNumeric(item.v, 2)}` : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {renderHelpToggle('pivot', bundle.pivotPoints.explanationAr)}
        </div>
      </div>

      {/* Multi-Timeframe Analysis (1m to 1W) + Short / Medium / General Trend Summary */}
      <div className="rounded-2xl border border-[#D4AF37]/40 bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              التحليل متعدد الفترات الزمنية (1m – 1W)
            </h3>
            <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تقييم متزامن للاتجاه والقوة والإشارة عبر الفترات الثمانية مع ملخص للمدى القصير والمتوسط والعام.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshMultiTimeframe}
            disabled={loadingMtf || snapshot.isEffectivelyOffline}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#9A7418] dark:text-[#D4AF37] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMtf ? 'animate-spin' : ''}`} />
            <span>{loadingMtf ? 'جاري التحليل...' : 'تحديث الفترات الثمانية'}</span>
          </button>
        </div>

        {/* Short / Medium / General Summary Strip */}
        <div
          className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {[
            { title: 'الاتجاه قصير المدى (1m – 30m)', data: mtfSummary.shortTerm },
            { title: 'الاتجاه متوسط المدى (1H – 4H)', data: mtfSummary.mediumTerm },
            { title: 'الاتجاه العام (1D – 1W)', data: mtfSummary.overall },
          ].map((block) => {
            const vis = directionVisuals(block.data.direction);
            return (
              <div
                key={block.title}
                className="py-3 border-t border-[#EFE9DC] dark:border-[#202027] md:border-t-0 space-y-1.5"
              >
                <p className="text-xs font-semibold text-[#5D5A52] dark:text-[#A5A29B]">
                  {block.title}
                </p>
                <div className={`inline-flex items-center gap-1.5 text-base font-bold ${vis.textClass}`}>
                  {vis.icon}
                  <span>{block.data.labelAr}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                  {block.data.detailAr}
                </p>
              </div>
            );
          })}
        </div>

        {/* Multi-Timeframe Table: الفترة | الاتجاه | القوة | الإشارة */}
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-y border-[#EFE9DC] dark:border-[#22222B] text-[#5D5A52] dark:text-[#A5A29B]">
                <th className="py-2.5 px-3 font-semibold">الفترة</th>
                <th className="py-2.5 px-3 font-semibold">الاتجاه</th>
                <th className="py-2.5 px-3 font-semibold">القوة</th>
                <th className="py-2.5 px-3 font-semibold">الإشارة</th>
                <th className="py-2.5 px-3 font-semibold">RSI (14)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
              {mtfSummary.rows.map((row) => {
                const vis = directionVisuals(row.direction);
                const isSelectedRow = row.timeframe === selectedTf;
                return (
                  <tr
                    key={row.timeframe}
                    onClick={() => setSelectedTf(row.timeframe)}
                    className={`cursor-pointer transition-colors ${
                      isSelectedRow
                        ? 'bg-[#FAF5E8] dark:bg-[#1E1A0F]'
                        : 'hover:bg-[#FAF8F4] dark:hover:bg-[#17171C]'
                    }`}
                  >
                    <td className="py-3 px-3 font-mono font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {row.timeframe}
                    </td>
                    <td className={`py-3 px-3 font-semibold ${vis.textClass}`}>
                      <span className="inline-flex items-center gap-1">
                        {vis.icon}
                        <span>{row.directionLabelAr}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                      {row.strengthLabelAr}
                    </td>
                    <td className={`py-3 px-3 font-semibold ${vis.textClass}`}>
                      {row.signalLabelAr}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#5D5A52] dark:text-[#A5A29B]">
                      {row.rsiValue !== null ? row.rsiValue.toFixed(1) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

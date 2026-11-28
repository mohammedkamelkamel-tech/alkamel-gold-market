import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookmarkCheck,
  CheckCircle2,
  HelpCircle,
  History,
  Layers,
  Minus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
  type RecordImmutableForecastInput,
} from '../services/localCacheStore';
import {
  fetchMacroSignals,
  fetchMarketCandles,
  fetchMultiTimeframeCandles,
  loadCachedCandles,
  loadCachedMacroSignals,
  loadCachedMultiTimeframe,
  type CandlesPayload,
  type ChartRangeId,
  type MacroSignalsPayload,
  type MultiTimeframePayload,
} from '../services/marketApiClient';
import {
  computeSmartAnalysis,
  FORECAST_HORIZONS,
  type ForecastHorizonId,
} from '../domain/smartAnalysisEngine';
import { formatArabicTimestamp, type MarketDirection } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';
import { RiskManagementPanel } from './RiskManagementPanel';

interface SmartAnalysisViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenSupportResistance: () => void;
  onOpenForecasts: () => void;
  onRecordForecast?: (input: RecordImmutableForecastInput) => void;
  onOpenForecastHistory?: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

function horizonRangeFor(horizon: ForecastHorizonId): ChartRangeId {
  if (horizon === 'SHORT') return '1m';
  if (horizon === 'MEDIUM') return '3m';
  return '1y';
}

function directionColors(dir: MarketDirection): {
  text: string;
  bar: string;
  surface: string;
} {
  switch (dir) {
    case 'BULLISH':
      return {
        text: 'text-[#15803D] dark:text-[#22C55E]',
        bar: 'bg-[#15803D] dark:bg-[#22C55E]',
        surface: 'bg-[#F0FDF4] dark:bg-[#0D2115]',
      };
    case 'BEARISH':
      return {
        text: 'text-[#B91C1C] dark:text-[#EF4444]',
        bar: 'bg-[#B91C1C] dark:bg-[#EF4444]',
        surface: 'bg-[#FEF2F2] dark:bg-[#241112]',
      };
    case 'NEUTRAL':
      return {
        text: 'text-[#A16207] dark:text-[#EAB308]',
        bar: 'bg-[#A16207] dark:bg-[#EAB308]',
        surface: 'bg-[#FEFCE8] dark:bg-[#231D0B]',
      };
    default:
      return {
        text: 'text-[#52525B] dark:text-[#E4E4E7]',
        bar: 'bg-[#71717A] dark:bg-[#A1A1AA]',
        surface: 'bg-[#F4F4F5] dark:bg-[#1C1C22]',
      };
  }
}

function DirectionIcon({
  direction,
  className = 'w-5 h-5',
}: {
  direction: MarketDirection;
  className?: string;
}) {
  if (direction === 'BULLISH') return <ArrowUpRight className={className} />;
  if (direction === 'BEARISH') return <ArrowDownRight className={className} />;
  if (direction === 'NEUTRAL') return <Minus className={className} />;
  return <HelpCircle className={className} />;
}

export const SmartAnalysisView: React.FC<SmartAnalysisViewProps> = ({
  snapshot,
  compact,
  onOpenSupportResistance,
  onOpenForecasts,
  onRecordForecast,
  onOpenForecastHistory,
  onToggleManualOffline,
}) => {
  const [horizon, setHorizon] = useState<ForecastHorizonId>(
    snapshot.tables.userSettings.defaultAnalysisHorizon ?? 'SHORT'
  );
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null);
  const horizonMeta =
    FORECAST_HORIZONS.find((h) => h.id === horizon) ?? FORECAST_HORIZONS[0];
  const primaryTf = horizonMeta.primaryTimeframe;
  const primaryRange = horizonRangeFor(horizon);

  const [candlesPayload, setCandlesPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles(primaryTf, primaryRange)
  );
  const [mtfPayload, setMtfPayload] = useState<MultiTimeframePayload | null>(() =>
    loadCachedMultiTimeframe()
  );
  const [macroPayload, setMacroPayload] = useState<MacroSignalsPayload | null>(() =>
    loadCachedMacroSignals()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAllInputs = useCallback(
    async (targetHorizon: ForecastHorizonId) => {
      const meta =
        FORECAST_HORIZONS.find((h) => h.id === targetHorizon) ??
        FORECAST_HORIZONS[0];
      const tf = meta.primaryTimeframe;
      const rg = horizonRangeFor(targetHorizon);

      if (snapshot.isEffectivelyOffline) {
        setCandlesPayload(loadCachedCandles(tf, rg));
        setMtfPayload(loadCachedMultiTimeframe());
        setMacroPayload(loadCachedMacroSignals());
        setErrorMsg(
          'وضع عدم الاتصال نشط — يعتمد التحليل الذكي على آخر بيانات محفوظة محلياً دون اختلاق أي قراءات.'
        );
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);

      try {
        const [candlesRes, mtfRes, macroRes] = await Promise.all([
          fetchMarketCandles(tf, rg),
          fetchMultiTimeframeCandles(),
          fetchMacroSignals(),
        ]);

        if (candlesRes.ok) {
          setCandlesPayload(candlesRes.data);
        } else {
          setCandlesPayload(loadCachedCandles(tf, rg));
          setErrorMsg(candlesRes.errorAr);
        }

        if (mtfRes.ok) {
          setMtfPayload(mtfRes.data);
        } else {
          setMtfPayload(loadCachedMultiTimeframe());
        }

        if (macroRes.ok) {
          setMacroPayload(macroRes.data);
        } else {
          setMacroPayload(loadCachedMacroSignals());
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    loadAllInputs(horizon);
  }, [horizon, loadAllInputs]);

  const report = useMemo(
    () =>
      computeSmartAnalysis({
        candles: candlesPayload?.candles ?? [],
        hasReliableVolume: candlesPayload?.hasReliableVolume ?? false,
        mtfItems: mtfPayload?.timeframes ?? null,
        macroSignals: macroPayload,
        horizonId: horizon,
      }),
    [candlesPayload, mtfPayload, macroPayload, horizon]
  );

  const buildForecastPayload = useCallback(
    (deduplicateWindowMs: number): RecordImmutableForecastInput | null => {
      if (report.currentPriceUsd === null || !candlesPayload || candlesPayload.candles.length < 20) {
        return null;
      }
      const indicatorsUsed = [
        ...report.supportingIndicators.map((i) => i.nameAr),
        ...report.opposingIndicators.map((i) => i.nameAr),
      ].slice(0, 10);

      const targetPrice =
        report.expectedRangeUsd !== null
          ? report.overallDirection === 'BULLISH'
            ? report.expectedRangeUsd.max
            : report.overallDirection === 'BEARISH'
            ? report.expectedRangeUsd.min
            : null
          : null;

      return {
        assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
        direction: report.overallDirection,
        entryPrice: report.currentPriceUsd,
        targetPrice,
        horizonId: report.horizonId,
        timeframeLabel: report.timeframeLabelAr,
        forecastType: report.forecastType,
        forecastTypeLabelAr: report.forecastTypeLabelAr,
        signalStrengthScore: report.totalScore100,
        strengthTierLabelAr: report.strengthTierLabelAr,
        confidencePercent: report.confidencePercent,
        indicatorsUsed:
          indicatorsUsed.length > 0
            ? indicatorsUsed
            : ['RSI', 'MACD', 'EMA', 'Bollinger Bands', 'ATR'],
        reasonsAr: report.reasonsAr,
        supportLevels: report.supportResistance.supports.map((s) => s.price),
        resistanceLevels: report.supportResistance.resistances.map((r) => r.price),
        invalidationPrice: report.invalidationPriceUsd,
        deduplicateWindowMs,
      };
    },
    [report, candlesPayload]
  );

  useEffect(() => {
    if (!onRecordForecast || !snapshot.tables.userSettings.autoRecordForecasts) return;
    const payload = buildForecastPayload(30 * 60 * 1000);
    if (payload) {
      onRecordForecast(payload);
    }
  }, [onRecordForecast, snapshot.tables.userSettings.autoRecordForecasts, buildForecastPayload]);

  const handleManualArchive = () => {
    if (!onRecordForecast) return;
    const payload = buildForecastPayload(0);
    if (!payload) {
      setArchiveNotice('لا تتوفر شموع فعلية كافية لتوثيق التوقع في السجل.');
      window.setTimeout(() => setArchiveNotice(null), 4000);
      return;
    }
    onRecordForecast(payload);
    setArchiveNotice('تم توثيق التوقع في السجل التاريخي غير القابل للتعديل.');
    window.setTimeout(() => setArchiveNotice(null), 4000);
  };

  const dirStyle = directionColors(report.overallDirection);

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Horizon Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
              نموذج التقييم الموزون (100 نقطة) · فني 40% · متعدد الفترات 25% · أخبار واقتصاد 20% · دعم ومقاومة 15%
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
              التحليل الذكي ونظام التوقعات
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadAllInputs(horizon)}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#09090B] text-xs font-semibold hover:bg-[#E2BE57] disabled:opacity-60 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>{isLoading ? 'جاري التحديث...' : 'تحديث التحليل'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSupportResistance}
              className="px-3.5 py-2 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] whitespace-nowrap cursor-pointer"
            >
              الدعم والمقاومة
            </button>
            <button
              type="button"
              onClick={onOpenForecasts}
              className="px-3.5 py-2 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] whitespace-nowrap cursor-pointer"
            >
              توقعات اليمن والعالمي
            </button>
            {onRecordForecast && (
              <button
                type="button"
                onClick={handleManualArchive}
                className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/60 text-xs font-semibold text-[#9A7418] dark:text-[#F3D06B] hover:bg-[#F5ECDA]/50 dark:hover:bg-[#2A2311] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>توثيق في السجل</span>
              </button>
            )}
            {onOpenForecastHistory && (
              <button
                type="button"
                onClick={onOpenForecastHistory}
                className="px-3.5 py-2 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
                <span>سجل التوقعات</span>
              </button>
            )}
          </div>
        </div>

        {/* Horizon Segmented Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
          <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B] ml-2">
            الفترة الزمنية للتحليل:
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B] border border-[#E2DACA] dark:border-[#25252D]">
            {FORECAST_HORIZONS.map((h) => {
              const active = horizon === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHorizon(h.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                      : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {h.labelAr} ({h.primaryTimeframe})
                </button>
              );
            })}
          </div>
          {candlesPayload && (
            <span className="text-xs text-[#5D5A52] dark:text-[#8E8B82] mr-auto tabular-nums">
              آخر تحديث: {formatArabicTimestamp(candlesPayload.fetchedAtMillis)} ·{' '}
              {candlesPayload.candles.length} شمعة فعلية
            </span>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#EAB308]/35 bg-[#FEFCE8] dark:bg-[#231D0B] px-4 py-3 text-xs text-[#A16207] dark:text-[#FACC15]">
            {errorMsg}
          </div>
        )}
        {archiveNotice && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            {archiveNotice}
          </div>
        )}
      </div>

      {/* Focal Anchor: Smart Forecast Decision Card */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              <span>التوقع الأقرب</span>
              <span aria-hidden="true">·</span>
              <span>{report.timeframeLabelAr}</span>
              <span aria-hidden="true">·</span>
              <span>اكتمال البيانات: {report.dataCompletenessPercent}%</span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${dirStyle.surface} ${dirStyle.text}`}
              >
                <DirectionIcon direction={report.overallDirection} className="w-6 h-6" />
              </div>
              <div>
                <h3 className={`text-2xl sm:text-3xl font-bold ${dirStyle.text}`}>
                  {report.forecastTypeLabelAr}
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  الاتجاه العام: {report.overallDirectionLabelAr} · قوة الإشارة:{' '}
                  {report.strengthTierLabelAr}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-[#EFE9DC] dark:border-[#202027]">
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الدرجة الموزونة</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F3D06B]">
                {report.totalScore100}
                <span className="text-xs font-normal text-[#8C877C] dark:text-[#8E8B82]">
                  /100
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">درجة الثقة</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {report.confidencePercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">السعر المرجعي</p>
              <p className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {report.currentPriceUsd !== null
                  ? `$${report.currentPriceUsd.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Mandatory Rule Notices (Strong Forecast Blocked / Conflict Wait) */}
        {(report.strongForecastBlocked || report.conflictDetected) && (
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8] dark:bg-[#231D0B] p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#A16207] dark:text-[#EAB308] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs leading-relaxed text-[#713F12] dark:text-[#FDE047]">
              {report.strongForecastBlockedReasonAr && (
                <p className="font-semibold">{report.strongForecastBlockedReasonAr}</p>
              )}
              {report.conflictDetected && (
                <p>
                  رُصد تضارب فعلي بين المؤشرات الفنية أو الأطر الزمنية، لذلك يوصى بالحذر أو الالتزام بقرار «انتظار» حتى يتضح الاختراق أو الكسر.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Key Decision Metrics Strip: Risk, Invalidation, Expected Range */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
              <span>مستوى المخاطرة</span>
            </p>
            <p
              className={`text-sm font-bold ${
                report.riskLevel === 'HIGH'
                  ? 'text-[#B91C1C] dark:text-[#EF4444]'
                  : report.riskLevel === 'LOW'
                  ? 'text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#A16207] dark:text-[#EAB308]'
              }`}
            >
              {report.riskLevelLabelAr}
            </p>
            <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
              {report.riskReasonAr}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#EF4444]" />
              <span>نقطة إلغاء التوقع</span>
            </p>
            <p className="text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {report.invalidationPriceUsd !== null
                ? `$${report.invalidationPriceUsd.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : '—'}
            </p>
            <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
              {report.invalidationExplanationAr}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
              <span>النطاق السعري الاحتمالي (XAU/USD)</span>
            </p>
            <p className="text-sm font-bold tabular-nums text-[#141416] dark:text-[#F3D06B]">
              {report.expectedRangeUsd
                ? `$${report.expectedRangeUsd.min.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} – $${report.expectedRangeUsd.max.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : '—'}
            </p>
            <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
              نطاق تقديري محسوب من ATR ومستويات الدعم والمقاومة الحالية.
            </p>
          </div>
        </div>

        {/* Explicit Probabilistic Disclaimer */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
          {report.probabilisticDisclaimerAr}
        </div>
      </div>

      {/* 100-Point Weighted Model Breakdown (40 / 25 / 20 / 15) */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              تفصيل نموذج التقييم الموزون (100 نقطة)
            </h3>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              توزيع الأوزان المعتمدة: 0–39 ضعيفة · 40–54 غير واضحة · 55–69 متوسطة · 70–84 قوية · 85–100 قوية جدًا
            </p>
          </div>
          <span className="text-sm font-bold tabular-nums text-[#9A7418] dark:text-[#F3D06B]">
            الإجمالي: {report.totalScore100} / 100
          </span>
        </div>

        <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
          {report.pillars.map((pillar) => {
            const pctOfMax = Math.round(
              (pillar.earnedPoints / pillar.weightPercent) * 100
            );
            const biasDir: MarketDirection = !pillar.dataAvailable
              ? 'UNCLEAR'
              : pillar.directionalBias > 0.15
              ? 'BULLISH'
              : pillar.directionalBias < -0.15
              ? 'BEARISH'
              : 'NEUTRAL';
            const pStyle = directionColors(biasDir);

            return (
              <div key={pillar.id} className="py-4 first:pt-2 last:pb-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      {pillar.titleAr}
                    </span>
                    <span className="text-xs text-[#8C877C] dark:text-[#8E8B82]">
                      (الوزن {pillar.weightPercent}%)
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className={`font-semibold ${pStyle.text}`}>
                      {!pillar.dataAvailable
                        ? 'بيانات غير مكتملة'
                        : biasDir === 'BULLISH'
                        ? 'ميل صاعد'
                        : biasDir === 'BEARISH'
                        ? 'ميل هابط'
                        : 'محايد'}
                    </span>
                    <span className="font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {pillar.earnedPoints} / {pillar.weightPercent}
                    </span>
                  </div>
                </div>

                <div className="h-2 w-full rounded-full bg-[#EFE9DC] dark:bg-[#1E1E26] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${pStyle.bar}`}
                    style={{ width: `${Math.min(100, Math.max(0, pctOfMax))}%` }}
                  />
                </div>

                <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                  {pillar.summaryAr}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Supporting vs Opposing Indicators */}
      <div
        className={`grid gap-6 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#15803D] dark:text-[#22C55E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>المؤشرات المؤيدة ({report.supportingIndicators.length})</span>
            </h3>
          </div>
          {report.supportingIndicators.length === 0 ? (
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              لا توجد مؤشرات مؤيدة حاسمة في الوقت الحالي.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
              {report.supportingIndicators.map((item) => (
                <li key={item.nameAr} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-xs font-semibold text-[#141416] dark:text-[#F4F2ED]">
                    {item.nameAr}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                    {item.readingAr}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#B91C1C] dark:text-[#EF4444] flex items-center gap-2">
              <XCircle className="w-4 h-4" />
              <span>المؤشرات المعارضة ({report.opposingIndicators.length})</span>
            </h3>
          </div>
          {report.opposingIndicators.length === 0 ? (
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              لا توجد مؤشرات معارضة قوية حالياً ضد الاتجاه الأقرب.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
              {report.opposingIndicators.map((item) => (
                <li key={item.nameAr} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-xs font-semibold text-[#141416] dark:text-[#F4F2ED]">
                    {item.nameAr}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                    {item.readingAr}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Dynamic Analysis Reasons & Alternative Scenario */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37]" />
            <span>أسباب التحليل المبنية على البيانات الفعلية</span>
          </h3>
          <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
            {report.reasonsAr.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="text-[#9A7418] dark:text-[#D4AF37] font-mono tabular-nums shrink-0">
                  {idx + 1}.
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1.5">
          <h4 className="text-sm font-bold text-[#141416] dark:text-[#F3D06B] flex items-center gap-2">
            <Layers className="w-4 h-4" />
            <span>السيناريو البديل</span>
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
            {report.alternativeScenarioAr}
          </p>
        </div>

        {/* Real Macro Drivers Snapshot (20% Pillar Evidence) */}
        {macroPayload && macroPayload.drivers.length > 0 && (
          <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                العوامل الاقتصادية الحية المستخدمة (محور 20%)
              </h4>
              <span className="text-xs text-[#8C877C] dark:text-[#8E8B82]">
                {macroPayload.sourceNameAr}
              </span>
            </div>
            <div
              className={`grid gap-3 ${
                compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {macroPayload.drivers.map((d) => (
                <div
                  key={d.symbol}
                  className="py-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      {d.labelAr}
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        d.goldImpact === 'BULLISH'
                          ? 'text-[#15803D] dark:text-[#22C55E]'
                          : d.goldImpact === 'BEARISH'
                          ? 'text-[#B91C1C] dark:text-[#EF4444]'
                          : 'text-[#A16207] dark:text-[#EAB308]'
                      }`}
                    >
                      {d.value.toFixed(2)} ({d.changePercent >= 0 ? '+' : ''}
                      {d.changePercent.toFixed(2)}%)
                    </span>
                  </div>
                  <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                    {d.impactSummaryAr}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Stage 7: Integrated Risk Management Panel */}
      <RiskManagementPanel
        defaultEntryPriceUsd={report.currentPriceUsd}
        compact={compact}
      />
    </div>
  );
};

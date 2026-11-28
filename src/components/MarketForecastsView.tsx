import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Compass,
  HelpCircle,
  MapPin,
  Minus,
  RefreshCw,
} from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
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
  computeSanaaLocalForecast,
  computeSmartAnalysis,
  FORECAST_HORIZONS,
  type ForecastHorizonId,
  type LocalEconomicConditionState,
  type LocalSupplyDemandState,
} from '../domain/smartAnalysisEngine';
import type { MarketDirection } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface MarketForecastsViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenRecordQuote: () => void;
  onOpenSmartAnalysis: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

function horizonRangeFor(horizon: ForecastHorizonId): ChartRangeId {
  if (horizon === 'SHORT') return '1m';
  if (horizon === 'MEDIUM') return '3m';
  return '1y';
}

function fmtUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtYer(val: number): string {
  return `${Math.round(val).toLocaleString('en-US')} ر.ي`;
}

function dirColorClass(dir: MarketDirection): string {
  if (dir === 'BULLISH') return 'text-[#15803D] dark:text-[#22C55E]';
  if (dir === 'BEARISH') return 'text-[#B91C1C] dark:text-[#EF4444]';
  if (dir === 'NEUTRAL') return 'text-[#A16207] dark:text-[#EAB308]';
  return 'text-[#52525B] dark:text-[#D4D4D8]';
}

function DirIcon({ direction }: { direction: MarketDirection }) {
  if (direction === 'BULLISH') return <ArrowUpRight className="w-5 h-5" />;
  if (direction === 'BEARISH') return <ArrowDownRight className="w-5 h-5" />;
  if (direction === 'NEUTRAL') return <Minus className="w-5 h-5" />;
  return <HelpCircle className="w-5 h-5" />;
}

export const MarketForecastsView: React.FC<MarketForecastsViewProps> = ({
  snapshot,
  compact,
  onOpenRecordQuote,
  onOpenSmartAnalysis,
  onToggleManualOffline,
}) => {
  const [horizon, setHorizon] = useState<ForecastHorizonId>('SHORT');
  const [activeScope, setActiveScope] = useState<'SANAA' | 'GLOBAL'>('SANAA');

  // Local Sana'a context controls (honest user inputs for local conditions)
  const [supplyDemand, setSupplyDemand] =
    useState<LocalSupplyDemandState>('BALANCED');
  const [economicCondition, setEconomicCondition] =
    useState<LocalEconomicConditionState>('STABLE');
  const [makingFeeInput, setMakingFeeInput] = useState<string>('3500');

  const meta =
    FORECAST_HORIZONS.find((h) => h.id === horizon) ?? FORECAST_HORIZONS[0];
  const [candlesPayload, setCandlesPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles(meta.primaryTimeframe, horizonRangeFor(horizon))
  );
  const [mtfPayload, setMtfPayload] = useState<MultiTimeframePayload | null>(() =>
    loadCachedMultiTimeframe()
  );
  const [macroPayload, setMacroPayload] = useState<MacroSignalsPayload | null>(() =>
    loadCachedMacroSignals()
  );
  const [isLoading, setIsLoading] = useState(false);

  const refreshInputs = useCallback(
    async (targetHorizon: ForecastHorizonId) => {
      const targetMeta =
        FORECAST_HORIZONS.find((h) => h.id === targetHorizon) ??
        FORECAST_HORIZONS[0];
      const rg = horizonRangeFor(targetHorizon);

      if (snapshot.isEffectivelyOffline) {
        setCandlesPayload(loadCachedCandles(targetMeta.primaryTimeframe, rg));
        setMtfPayload(loadCachedMultiTimeframe());
        setMacroPayload(loadCachedMacroSignals());
        return;
      }

      setIsLoading(true);
      try {
        const [cRes, mRes, macRes] = await Promise.all([
          fetchMarketCandles(targetMeta.primaryTimeframe, rg),
          fetchMultiTimeframeCandles(),
          fetchMacroSignals(),
        ]);
        if (cRes.ok) setCandlesPayload(cRes.data);
        else setCandlesPayload(loadCachedCandles(targetMeta.primaryTimeframe, rg));
        if (mRes.ok) setMtfPayload(mRes.data);
        if (macRes.ok) setMacroPayload(macRes.data);
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    refreshInputs(horizon);
  }, [horizon, refreshInputs]);

  const globalReport = useMemo(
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

  const makingFeeNumeric = useMemo(() => {
    const parsed = Number(makingFeeInput);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [makingFeeInput]);

  const sanaaReport = useMemo(
    () =>
      computeSanaaLocalForecast({
        snapshot,
        globalReport,
        horizonId: horizon,
        context: {
          supplyDemand,
          economicCondition,
          makingFeeYerPerGram: makingFeeNumeric,
        },
      }),
    [snapshot, globalReport, horizon, supplyDemand, economicCondition, makingFeeNumeric]
  );

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Market Scope + Horizon Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
              نطاقات سعرية احتمالية وسيناريوهات بديلة · تحليل مستقل لسوق اليمن المحلي وللسوق العالمي
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
              توقعات السوق (اليمن المحلي والعالمي)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refreshInputs(horizon)}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#09090B] text-xs font-semibold hover:bg-[#E2BE57] disabled:opacity-60 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>{isLoading ? 'جاري التحديث...' : 'تحديث التوقعات'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartAnalysis}
              className="px-3.5 py-2 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] whitespace-nowrap cursor-pointer"
            >
              تفاصيل نموذج 100 نقطة
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
          {/* Market Scope Tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B] border border-[#E2DACA] dark:border-[#25252D]">
            <button
              type="button"
              onClick={() => setActiveScope('SANAA')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeScope === 'SANAA'
                  ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                  : 'text-[#5D5A52] dark:text-[#A5A29B]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>توقعات الذهب المحلي – اليمن</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveScope('GLOBAL')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeScope === 'GLOBAL'
                  ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                  : 'text-[#5D5A52] dark:text-[#A5A29B]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>توقعات الذهب العالمي (XAU/USD)</span>
            </button>
          </div>

          {/* Horizon Selector */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B] border border-[#E2DACA] dark:border-[#25252D]">
            {FORECAST_HORIZONS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setHorizon(h.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  horizon === h.id
                    ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                    : 'text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {h.labelAr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* TAB 1: SANA'A LOCAL GOLD FORECASTS (8 FACTORS + PRICE RANGES)    */}
      {/* ================================================================ */}
      {activeScope === 'SANAA' ? (
        <div className="space-y-6">
          {/* Local Sana'a Market Context Parameters */}
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                  معطيات السوق الميداني في اليمن (تُضبط بشفافية حسب الواقع الحالي)
                </h3>
                <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  يجمع التوقع المحلي بين السعر العالمي، صرف الدولار في اليمن، السعر المحلي، الفجوة السعرية، العرض والطلب، المصنعية، والظروف الاقتصادية.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenRecordQuote}
                className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/60 text-xs font-semibold text-[#9A7418] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] whitespace-nowrap cursor-pointer"
              >
                تحديث صرف الدولار / أسعار اليمن
              </button>
            </div>

            <div
              className={`grid gap-4 pt-2 ${
                compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
              }`}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                  العرض والطلب المحلي
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B]">
                  {(
                    [
                      ['HIGH_DEMAND', 'طلب مرتفع'],
                      ['BALANCED', 'متوازن'],
                      ['WEAK_DEMAND', 'طلب محدود'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSupplyDemand(val)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        supplyDemand === val
                          ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                          : 'text-[#5D5A52] dark:text-[#A5A29B]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                  الظروف الاقتصادية والسيولة
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B]">
                  {(
                    [
                      ['PRESSURED', 'ضغط سيولة'],
                      ['STABLE', 'استقرار حذر'],
                      ['IMPROVING', 'تحسن نسبي'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setEconomicCondition(val)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        economicCondition === val
                          ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                          : 'text-[#5D5A52] dark:text-[#A5A29B]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="making-fee-yer"
                  className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]"
                >
                  متوسط المصنعية المحلية (ر.ي / غرام)
                </label>
                <input
                  id="making-fee-yer"
                  type="number"
                  min={0}
                  step={500}
                  value={makingFeeInput}
                  onChange={(e) => setMakingFeeInput(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#16161B] text-sm font-mono tabular-nums text-[#141416] dark:text-[#F4F2ED]"
                />
              </div>
            </div>
          </div>

          {/* Sana'a Missing Data Honest Empty State */}
          {!sanaaReport.available ? (
            <div className="rounded-2xl border border-[#EAB308]/40 bg-white dark:bg-[#111114] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#A16207] dark:text-[#EAB308] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                    {sanaaReport.outcomeLabelAr}
                  </h3>
                  {sanaaReport.reasonsAr.map((r, i) => (
                    <p
                      key={i}
                      className="text-xs sm:text-sm leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]"
                    >
                      {r}
                    </p>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenRecordQuote}
                className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#09090B] text-xs font-semibold hover:bg-[#E2BE57] cursor-pointer"
              >
                تسجيل سعر الدولار في اليمن والأسعار المحلية الآن
              </button>
            </div>
          ) : (
            <>
              {/* Sana'a Primary Forecast Card */}
              <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      توقع السوق المحلي – اليمن · {sanaaReport.timeframeLabelAr}
                    </p>
                    <div
                      className={`flex items-center gap-2.5 text-2xl font-bold ${dirColorClass(
                        sanaaReport.direction
                      )}`}
                    >
                      <DirIcon direction={sanaaReport.direction} />
                      <span>{sanaaReport.outcomeLabelAr}</span>
                    </div>
                  </div>

                  <div className="text-right sm:text-left tabular-nums">
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      درجة الثقة المحلية
                    </p>
                    <p className="text-2xl font-bold text-[#141416] dark:text-[#F3D06B]">
                      {sanaaReport.confidencePercent}%
                    </p>
                  </div>
                </div>

                {sanaaReport.missingDataNoticeAr && (
                  <div className="rounded-xl border border-[#EAB308]/40 bg-[#FEFCE8] dark:bg-[#231D0B] px-4 py-3 text-xs text-[#713F12] dark:text-[#FDE047]">
                    {sanaaReport.missingDataNoticeAr}
                  </div>
                )}

                {/* Expected Price RANGES for Karats 24, 21, 18 (Never a single guaranteed price) */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                    النطاق السعري المتوقع في اليمن (نطاق احتمالي وليس رقماً مؤكداً)
                  </h4>
                  <div
                    className={`grid gap-4 ${
                      compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
                    }`}
                  >
                    {sanaaReport.karatRanges.map((item) => (
                      <div
                        key={item.karat}
                        className="rounded-xl border border-[#EFE9DC] dark:border-[#24242D] bg-[#FAF8F4] dark:bg-[#16161B] p-4 space-y-2 tabular-nums"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[#9A7418] dark:text-[#F3D06B]">
                            عيار {item.karat}
                          </span>
                          <span className="text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
                            {item.isCurrentConfirmed ? 'مرجع مؤكد' : 'مرجع محسوب'}
                          </span>
                        </div>
                        <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                          الحالي: {fmtYer(item.currentReferenceYer)}
                        </p>
                        <div className="pt-2 border-t border-[#E2DACA] dark:border-[#25252D] space-y-1">
                          <p className="text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
                            النطاق المتوقع (خام / غرام):
                          </p>
                          <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                            {fmtYer(item.expectedMinYer)} – {fmtYer(item.expectedMaxYer)}
                          </p>
                          <p className="text-[11px] text-[#5D5A52] dark:text-[#8E8B82]">
                            شاملاً المصنعية: {fmtYer(item.expectedWithMakingMinYer)} –{' '}
                            {fmtYer(item.expectedWithMakingMaxYer)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reasons & Alternative Scenario */}
                <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-3">
                  <h4 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                    أسباب التوقع المحلي
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
                    {sanaaReport.reasonsAr.map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-[#9A7418] dark:text-[#D4AF37] font-mono">
                          {idx + 1}.
                        </span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1.5">
                  <h4 className="text-sm font-bold text-[#141416] dark:text-[#F3D06B]">
                    السيناريو البديل (اليمن)
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
                    {sanaaReport.alternativeScenarioAr}
                  </p>
                </div>

                <p className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs text-[#5D5A52] dark:text-[#8E8B82]">
                  {sanaaReport.probabilisticDisclaimerAr}
                </p>
              </div>

              {/* All 8 Sana'a Local Factors Breakdown */}
              <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
                <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                  تحليل العوامل الثمانية المؤثرة في سوق الذهب في اليمن
                </h3>
                <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
                  {sanaaReport.factors.map((factor) => (
                    <div
                      key={factor.titleAr}
                      className="py-3.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <p className="text-xs sm:text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                          {factor.titleAr}
                        </p>
                        <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                          {factor.impactLabelAr}
                        </p>
                      </div>
                      <span
                        className={`text-xs sm:text-sm font-bold tabular-nums shrink-0 ${dirColorClass(
                          factor.direction
                        )}`}
                      >
                        {factor.valueAr}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        /* ================================================================ */
        /* TAB 2: GLOBAL XAU/USD FORECAST OVERVIEW                          */
        /* ================================================================ */
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                توقع الأونصة العالمية (XAU/USD) · {globalReport.timeframeLabelAr}
              </p>
              <div
                className={`flex items-center gap-2.5 text-2xl font-bold ${dirColorClass(
                  globalReport.overallDirection
                )}`}
              >
                <DirIcon direction={globalReport.overallDirection} />
                <span>{globalReport.forecastTypeLabelAr}</span>
              </div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                قوة الإشارة: {globalReport.strengthTierLabelAr} ({globalReport.totalScore100}/100) · المخاطرة:{' '}
                {globalReport.riskLevelLabelAr}
              </p>
            </div>

            <div className="text-right sm:text-left tabular-nums">
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">درجة الثقة</p>
              <p className="text-2xl font-bold text-[#141416] dark:text-[#F3D06B]">
                {globalReport.confidencePercent}%
              </p>
            </div>
          </div>

          <div
            className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
              compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            <div className="space-y-1">
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                النطاق السعري الاحتمالي للأونصة
              </p>
              <p className="text-lg font-bold tabular-nums text-[#141416] dark:text-[#F3D06B]">
                {globalReport.expectedRangeUsd
                  ? `${fmtUsd(globalReport.expectedRangeUsd.min)} – ${fmtUsd(
                      globalReport.expectedRangeUsd.max
                    )}`
                  : '—'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                نقطة إلغاء السيناريو
              </p>
              <p className="text-lg font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
                {globalReport.invalidationPriceUsd !== null
                  ? fmtUsd(globalReport.invalidationPriceUsd)
                  : '—'}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-2">
            <h4 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
              الأسباب المبنية على البيانات
            </h4>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#2C2B28] dark:text-[#D4D2CB]">
              {globalReport.reasonsAr.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#9A7418] dark:text-[#D4AF37] font-mono">
                    {i + 1}.
                  </span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1.5">
            <h4 className="text-sm font-bold text-[#141416] dark:text-[#F3D06B]">
              السيناريو البديل
            </h4>
            <p className="text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
              {globalReport.alternativeScenarioAr}
            </p>
          </div>

          <p className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs text-[#5D5A52] dark:text-[#8E8B82]">
            {globalReport.probabilisticDisclaimerAr}
          </p>
        </div>
      )}
    </div>
  );
};

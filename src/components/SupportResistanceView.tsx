import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, RefreshCw, Shield } from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import {
  fetchMarketCandles,
  loadCachedCandles,
  type CandlesPayload,
  type ChartRangeId,
  type ChartTimeframeId,
} from '../services/marketApiClient';
import {
  computeAutomaticSupportResistance,
  type AutomaticKeyLevel,
} from '../domain/supportResistanceEngine';
import { formatArabicTimestamp } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface SupportResistanceViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenSmartAnalysis: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

const SR_TIMEFRAMES: Array<{
  id: ChartTimeframeId;
  range: ChartRangeId;
  labelAr: string;
}> = [
  { id: '15m', range: '7d', labelAr: '15m' },
  { id: '1H', range: '1m', labelAr: '1H' },
  { id: '4H', range: '3m', labelAr: '4H' },
  { id: '1D', range: '1y', labelAr: '1D' },
  { id: '1W', range: '1y', labelAr: '1W' },
];

function fmtUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const SupportResistanceView: React.FC<SupportResistanceViewProps> = ({
  snapshot,
  compact,
  onOpenSmartAnalysis,
  onToggleManualOffline,
}) => {
  const [selectedTf, setSelectedTf] = useState<ChartTimeframeId>('1H');
  const tfMeta =
    SR_TIMEFRAMES.find((t) => t.id === selectedTf) ?? SR_TIMEFRAMES[1];

  const [candlesPayload, setCandlesPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles(tfMeta.id, tfMeta.range)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCandles = useCallback(
    async (tf: ChartTimeframeId) => {
      const meta = SR_TIMEFRAMES.find((t) => t.id === tf) ?? SR_TIMEFRAMES[1];
      if (snapshot.isEffectivelyOffline) {
        setCandlesPayload(loadCachedCandles(meta.id, meta.range));
        setErrorMsg(
          'وضع عدم الاتصال نشط — تُحسب المستويات من آخر سلسلة شموع محفوظة محلياً.'
        );
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchMarketCandles(meta.id, meta.range);
        if (res.ok) {
          setCandlesPayload(res.data);
        } else {
          setCandlesPayload(loadCachedCandles(meta.id, meta.range));
          setErrorMsg(res.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    loadCandles(selectedTf);
  }, [selectedTf, loadCandles]);

  const report = useMemo(
    () => computeAutomaticSupportResistance(candlesPayload?.candles ?? []),
    [candlesPayload]
  );

  const renderLevelRow = (level: AutomaticKeyLevel) => {
    const isResistance = level.kind === 'RESISTANCE';
    const accentText = isResistance
      ? 'text-[#B91C1C] dark:text-[#EF4444]'
      : 'text-[#15803D] dark:text-[#22C55E]';
    const strengthColor =
      level.strengthCategory === 'VERY_STRONG' ||
      level.strengthCategory === 'STRONG'
        ? 'text-[#9A7418] dark:text-[#F3D06B]'
        : 'text-[#5D5A52] dark:text-[#A5A29B]';

    return (
      <div
        key={level.code}
        className="py-4 first:pt-1 last:pb-0 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-sm font-bold shrink-0 ${
                isResistance
                  ? 'bg-[#FEF2F2] dark:bg-[#241112] text-[#B91C1C] dark:text-[#EF4444]'
                  : 'bg-[#F0FDF4] dark:bg-[#0D2115] text-[#15803D] dark:text-[#22C55E]'
              }`}
            >
              {level.code}
            </span>
            <div>
              <p className="text-lg font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {fmtUsd(level.price)}
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                القوة:{' '}
                <span className={`font-semibold ${strengthColor}`}>
                  {level.strengthLabelAr} ({level.strengthScore}/100)
                </span>{' '}
                · القرب: {level.proximityLabelAr}
              </p>
            </div>
          </div>

          <div className="text-left tabular-nums">
            <p className={`text-sm font-bold ${accentText}`}>
              {isResistance ? '+' : '-'}
              {fmtUsd(level.distanceUsd)} ({level.distancePercent.toFixed(2)}%)
            </p>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              المسافة عن السعر الحالي
            </p>
          </div>
        </div>

        {/* Bounce vs Breakout Probability Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                احتمالية الارتداد
              </span>
              <span className="font-bold text-[#15803D] dark:text-[#22C55E]">
                {level.bounceProbabilityPercent}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE9DC] dark:bg-[#1E1E26] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#15803D] dark:bg-[#22C55E]"
                style={{ width: `${level.bounceProbabilityPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                احتمالية الاختراق / الكسر
              </span>
              <span className="font-bold text-[#A16207] dark:text-[#EAB308]">
                {level.breakoutProbabilityPercent}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE9DC] dark:bg-[#1E1E26] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A16207] dark:bg-[#EAB308]"
                style={{ width: `${level.breakoutProbabilityPercent}%` }}
              />
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
          <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
            سبب التحديد:{' '}
          </span>
          {level.reasonAr}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header + Timeframe Bar */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
              القمم والقيعان السابقة · Pivot Points · فيبوناتشي · مناطق التذبذب · التحليل التاريخي
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
              الدعم والمقاومة التلقائية (S1–S3 / R1–R3)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadCandles(selectedTf)}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#09090B] text-xs font-semibold hover:bg-[#E2BE57] disabled:opacity-60 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>{isLoading ? 'جاري الحساب...' : 'تحديث المستويات'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartAnalysis}
              className="px-3.5 py-2 rounded-xl border border-[#E2DACA] dark:border-[#2A2A34] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] whitespace-nowrap cursor-pointer"
            >
              التحليل الذكي
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#16161B] border border-[#E2DACA] dark:border-[#25252D]">
            {SR_TIMEFRAMES.map((tf) => {
              const active = selectedTf === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setSelectedTf(tf.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#23232C] text-[#141416] dark:text-[#F3D06B]'
                      : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {tf.labelAr}
                </button>
              );
            })}
          </div>

          {candlesPayload && (
            <span className="text-xs text-[#5D5A52] dark:text-[#8E8B82] tabular-nums">
              آخر تحديث: {formatArabicTimestamp(candlesPayload.fetchedAtMillis)} ·{' '}
              {candlesPayload.candles.length} شمعة
            </span>
          )}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#EAB308]/35 bg-[#FEFCE8] dark:bg-[#231D0B] px-4 py-3 text-xs text-[#A16207] dark:text-[#FACC15]">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Price Position Ladder Summary */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37]" />
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              موقع السعر الحالي بين المستويات التلقائية
            </h3>
          </div>
          {report.currentPrice !== null && (
            <span className="text-base font-bold tabular-nums text-[#9A7418] dark:text-[#F3D06B]">
              السعر الحالي: {fmtUsd(report.currentPrice)}
            </span>
          )}
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
          {report.pricePositionSummaryAr}
        </p>

        {report.available && (
          <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 pt-2 text-center tabular-nums">
            {[...report.resistances].reverse().map((r) => (
              <div
                key={r.code}
                className="py-2.5 px-2 rounded-xl border border-[#FECACA] dark:border-[#3F1D1E] bg-[#FEF2F2]/60 dark:bg-[#1F1213]"
              >
                <p className="text-[11px] font-mono font-bold text-[#B91C1C] dark:text-[#EF4444]">
                  {r.code}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#141416] dark:text-[#F4F2ED]">
                  {fmtUsd(r.price)}
                </p>
              </div>
            ))}
            {report.currentPrice !== null && (
              <div className="py-2.5 px-2 rounded-xl border border-[#D4AF37] bg-[#F5ECDA] dark:bg-[#2A2311]">
                <p className="text-[11px] font-bold text-[#9A7418] dark:text-[#F3D06B]">
                  الحالي
                </p>
                <p className="mt-0.5 text-xs font-bold text-[#141416] dark:text-[#F4F2ED]">
                  {fmtUsd(report.currentPrice)}
                </p>
              </div>
            )}
            {report.supports.map((s) => (
              <div
                key={s.code}
                className="py-2.5 px-2 rounded-xl border border-[#BBF7D0] dark:border-[#183823] bg-[#F0FDF4]/60 dark:bg-[#0F1E14]"
              >
                <p className="text-[11px] font-mono font-bold text-[#15803D] dark:text-[#22C55E]">
                  {s.code}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#141416] dark:text-[#F4F2ED]">
                  {fmtUsd(s.price)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Empty / Insufficient State */}
      {!report.available ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
            {report.insufficientDataMessageAr ||
              'لا تتوفر بيانات شموع كافية لحساب مستويات الدعم والمقاومة التلقائية.'}
          </p>
          <button
            type="button"
            onClick={() => loadCandles(selectedTf)}
            className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#09090B] text-xs font-semibold cursor-pointer"
          >
            جلب البيانات التاريخية الآن
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-6 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'
          }`}
        >
          {/* Resistance Levels R1, R2, R3 */}
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#202027]">
              <h3 className="text-base font-bold text-[#B91C1C] dark:text-[#EF4444] flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4" />
                <span>مستويات المقاومة (R1 – R3)</span>
              </h3>
              <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                أعلى من السعر الحالي
              </span>
            </div>

            {report.resistances.length === 0 ? (
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                السعر يتداول قرب أعلى قمة في السلسلة الحالية ولا توجد مقاومة أعلى مؤكدة.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
                {report.resistances.map(renderLevelRow)}
              </div>
            )}
          </div>

          {/* Support Levels S1, S2, S3 */}
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#202027]">
              <h3 className="text-base font-bold text-[#15803D] dark:text-[#22C55E] flex items-center gap-2">
                <ArrowDownRight className="w-4 h-4" />
                <span>مستويات الدعم (S1 – S3)</span>
              </h3>
              <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                أسفل السعر الحالي
              </span>
            </div>

            {report.supports.length === 0 ? (
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                السعر يتداول قرب أدنى قاع في السلسلة الحالية ولا يوجد دعم أدنى مؤكد.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
                {report.supports.map(renderLevelRow)}
              </div>
            )}
          </div>
        </div>
      )}

      <p className="text-xs text-[#5D5A52] dark:text-[#8E8B82]">
        ملاحظة منهجية: احتمالات الارتداد والاختراق هي تقديرات فنية احتمالية مشتقة من تلاقي المصادر الخمسة والزخم الحالي، وليست ضماناً لسلوك السعر.
      </p>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  HelpCircle,
  History,
  Lock,
  Minus,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
  type ForecastEvaluationStatus,
  type ForecastRecord,
} from '../services/localCacheStore';
import { evaluateForecastAgainstPrice } from '../domain/stageSevenEngine';
import { formatArabicTimestamp, formatNumeric } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface ForecastHistoryViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onEvaluateForecast: (
    forecastId: number,
    status: ForecastEvaluationStatus,
    evaluatedPrice: number | null,
    noteAr: string
  ) => void;
  onOpenSmartAnalysis: () => void;
  onOpenAccuracy: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

type StatusFilter = 'ALL' | 'PENDING' | 'CORRECT' | 'INCORRECT' | 'NEUTRAL' | 'NOT_EVALUABLE';

function evalStatusLabelAr(status?: ForecastEvaluationStatus): string {
  switch (status) {
    case 'CORRECT':
      return 'صحيح';
    case 'INCORRECT':
      return 'غير صحيح';
    case 'NEUTRAL':
      return 'محايد';
    case 'NOT_EVALUABLE':
      return 'غير قابل للتقييم';
    default:
      return 'قيد الانتظار حتى نهاية الفترة';
  }
}

function evalStatusColor(status?: ForecastEvaluationStatus): string {
  switch (status) {
    case 'CORRECT':
      return 'text-[#15803D] dark:text-[#22C55E]';
    case 'INCORRECT':
      return 'text-[#B91C1C] dark:text-[#EF4444]';
    case 'NEUTRAL':
      return 'text-[#92620A] dark:text-[#EAB308]';
    case 'NOT_EVALUABLE':
      return 'text-[#71717A] dark:text-[#A1A1AA]';
    default:
      return 'text-[#9A7418] dark:text-[#D4AF37]';
  }
}

export const ForecastHistoryView: React.FC<ForecastHistoryViewProps> = ({
  snapshot,
  compact,
  onEvaluateForecast,
  onOpenSmartAnalysis,
  onOpenAccuracy,
  onToggleManualOffline,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [evalNotice, setEvalNotice] = useState<string | null>(null);

  const currentXauUsd = useMemo(
    () =>
      snapshot.tables.savedPrices.find((p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD)
        ?.spotPrice ?? null,
    [snapshot.tables.savedPrices]
  );

  const records = snapshot.tables.forecastRecords;

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'ALL') return records;
    return records.filter((r) => (r.evaluationStatus ?? 'PENDING') === statusFilter);
  }, [records, statusFilter]);

  const pendingCount = useMemo(
    () => records.filter((r) => !r.evaluationStatus || r.evaluationStatus === 'PENDING').length,
    [records]
  );

  const handleEvaluateOne = (rec: ForecastRecord) => {
    const outcome = evaluateForecastAgainstPrice(rec, currentXauUsd);
    onEvaluateForecast(rec.id, outcome.status, outcome.evaluatedPrice, outcome.noteAr);
    setEvalNotice(`تم تقييم التوقع #${rec.id % 10000}: ${evalStatusLabelAr(outcome.status)}.`);
    window.setTimeout(() => setEvalNotice(null), 4000);
  };

  const handleEvaluateAllDue = () => {
    const now = Date.now();
    const due = records.filter(
      (r) =>
        (!r.evaluationStatus || r.evaluationStatus === 'PENDING') &&
        (r.evaluateAfterMillis ? now >= r.evaluateAfterMillis : true)
    );
    if (due.length === 0) {
      setEvalNotice(
        'لا توجد توقعات منتهية الفترة للتقييم التلقائي حالياً. يمكنك تقييم أي توقع يدوياً بعد توفر السعر المرجعي.'
      );
      window.setTimeout(() => setEvalNotice(null), 4500);
      return;
    }
    due.forEach((rec) => {
      const outcome = evaluateForecastAgainstPrice(rec, currentXauUsd);
      onEvaluateForecast(rec.id, outcome.status, outcome.evaluatedPrice, outcome.noteAr);
    });
    setEvalNotice(`تم تقييم ${due.length} توقع منتهي الفترة وفق السعر السوقي الفعلي.`);
    window.setTimeout(() => setEvalNotice(null), 4500);
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A7418] dark:text-[#D4AF37]">
                <Lock className="w-3.5 h-3.5" />
                <span>أرشيف موثق غير قابل للتعديل بعد الصدور</span>
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                سجل التوقعات التاريخي
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                تُحفظ التوقعات الصادرة من التحليل الذكي تلقائياً بسعرها ووقتها ومؤشراتها وأسبابها ونقطة الإلغاء، ولا يمكن تعديل بياناتها الأصلية؛ ويُضاف فقط تقييم النتيجة بعد انتهاء الفترة.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleEvaluateAllDue}
              disabled={pendingCount === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تقييم التوقعات المنتهية</span>
            </button>
            <button
              type="button"
              onClick={onOpenAccuracy}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
              <span>لوحة دقة التحليل</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">إجمالي التوقعات المسجلة</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {records.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">قيد الانتظار</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {pendingCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">السعر المرجعي للتقييم (XAU)</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {currentXauUsd !== null ? `$${formatNumeric(currentXauUsd, 2)}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">حالة الحماية</p>
            <p className="mt-1 text-sm font-semibold text-[#15803D] dark:text-[#22C55E]">
              مغلق ضد التعديل
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              { id: 'ALL', label: 'الكل' },
              { id: 'PENDING', label: 'قيد الانتظار' },
              { id: 'CORRECT', label: 'صحيح' },
              { id: 'INCORRECT', label: 'غير صحيح' },
              { id: 'NEUTRAL', label: 'محايد' },
              { id: 'NOT_EVALUABLE', label: 'غير قابل للتقييم' },
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                  : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {evalNotice && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            {evalNotice}
          </div>
        )}
      </div>

      {/* Forecast Cards */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-8 text-center space-y-3">
          <p className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            لا توجد توقعات محفوظة في هذا التصنيف بعد
          </p>
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] max-w-md mx-auto leading-relaxed">
            لا يقوم التطبيق بإنشاء سجل توقعات وهمي. افتح شاشة «التحليل الذكي» ليتم إصدار وتوثيق التوقعات الحقيقية تلقائياً في هذا السجل.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenSmartAnalysis}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] cursor-pointer"
            >
              الانتقال إلى التحليل الذكي
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((rec) => {
            const evalStatus = rec.evaluationStatus ?? 'PENDING';
            const isPending = evalStatus === 'PENDING';
            const dirColor =
              rec.direction === 'BULLISH'
                ? 'text-[#15803D] dark:text-[#22C55E]'
                : rec.direction === 'BEARISH'
                ? 'text-[#B91C1C] dark:text-[#EF4444]'
                : rec.direction === 'NEUTRAL'
                ? 'text-[#92620A] dark:text-[#EAB308]'
                : 'text-[#71717A] dark:text-[#D4D4D8]';

            return (
              <article
                key={rec.id}
                className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      <span className="inline-flex items-center gap-1 text-[#9A7418] dark:text-[#D4AF37] font-semibold">
                        <Lock className="w-3 h-3" />
                        موثّق
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatArabicTimestamp(rec.createdAtMillis)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.timeframeLabel}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className={`inline-flex items-center gap-1 text-base font-bold ${dirColor}`}>
                        {rec.direction === 'BULLISH' ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : rec.direction === 'BEARISH' ? (
                          <ArrowDownRight className="w-4 h-4" />
                        ) : rec.direction === 'NEUTRAL' ? (
                          <Minus className="w-4 h-4" />
                        ) : (
                          <HelpCircle className="w-4 h-4" />
                        )}
                        {rec.forecastTypeLabelAr ?? rec.direction}
                      </span>
                      <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                        ({rec.assetKey})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-bold inline-flex items-center gap-1 ${evalStatusColor(
                        evalStatus
                      )}`}
                    >
                      {evalStatus === 'CORRECT' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : evalStatus === 'INCORRECT' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {evalStatusLabelAr(evalStatus)}
                    </span>

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => handleEvaluateOne(rec)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#D4AF37] text-[#9A7418] dark:text-[#F3D06B] hover:bg-[#F5ECDA]/50 dark:hover:bg-[#2A2311] whitespace-nowrap cursor-pointer"
                      >
                        تقييم الآن وفق السعر الفعلي
                      </button>
                    )}
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div
                  className={`grid gap-3 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
                    compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">السعر وقت التوقع</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                      ${formatNumeric(rec.entryPrice, 2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">قوة الإشارة</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                      {rec.signalStrengthScore != null
                        ? `${rec.signalStrengthScore}/100`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">درجة الثقة</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                      {rec.confidencePercent != null ? `${rec.confidencePercent}%` : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نقطة الإلغاء</p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
                      {rec.invalidationPrice != null
                        ? `$${formatNumeric(rec.invalidationPrice, 2)}`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Support / Resistance & Indicators Used */}
                <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      مستويات الدعم والمقاومة وقت الصدور
                    </p>
                    <p className="text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                      الدعم:{' '}
                      {rec.supportLevels && rec.supportLevels.length > 0
                        ? rec.supportLevels.map((v) => `$${v.toFixed(1)}`).join(' · ')
                        : '—'}
                    </p>
                    <p className="text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                      المقاومة:{' '}
                      {rec.resistanceLevels && rec.resistanceLevels.length > 0
                        ? rec.resistanceLevels.map((v) => `$${v.toFixed(1)}`).join(' · ')
                        : '—'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      المؤشرات المستخدمة
                    </p>
                    <p className="text-[#5D5A52] dark:text-[#A5A29B]">
                      {rec.indicatorsUsed && rec.indicatorsUsed.length > 0
                        ? rec.indicatorsUsed.join(' · ')
                        : 'النموذج الموزون الكامل (RSI · MACD · EMA · Bollinger · ATR)'}
                    </p>
                  </div>
                </div>

                {/* Reasons */}
                {rec.reasonsAr && rec.reasonsAr.length > 0 && (
                  <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1 text-xs">
                    <p className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      أسباب التوقع المسجلة
                    </p>
                    <ul className="space-y-1 text-[#5D5A52] dark:text-[#A5A29B]">
                      {rec.reasonsAr.map((reason, idx) => (
                        <li key={idx}>• {reason}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Post-Period Evaluation Note */}
                {!isPending && (
                  <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs space-y-1">
                    <p className={`font-semibold ${evalStatusColor(evalStatus)}`}>
                      نتيجة التقييم ({evalStatusLabelAr(evalStatus)})
                      {rec.evaluatedPrice != null
                        ? ` · السعر عند التقييم: $${formatNumeric(rec.evaluatedPrice, 2)}`
                        : ''}
                    </p>
                    {rec.evaluationNoteAr && (
                      <p className="text-[#5D5A52] dark:text-[#A5A29B]">
                        {rec.evaluationNoteAr}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useMemo } from 'react';
import { Award, BarChart3, History } from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import { computeAnalysisAccuracyStats } from '../domain/stageSevenEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface AnalysisAccuracyViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onOpenForecastHistory: () => void;
  onOpenSmartAnalysis: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

export const AnalysisAccuracyView: React.FC<AnalysisAccuracyViewProps> = ({
  snapshot,
  compact,
  onOpenForecastHistory,
  onOpenSmartAnalysis,
  onToggleManualOffline,
}) => {
  const stats = useMemo(
    () => computeAnalysisAccuracyStats(snapshot.tables.forecastRecords),
    [snapshot.tables.forecastRecords]
  );

  const fmtPct = (v: number | null) =>
    v === null ? '—' : `${v.toFixed(1)}%`;

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Overall Real Metrics */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                لوحة إحصائيات دقة التحليل
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                تُحتسب جميع النسب أدناه بشفافية مطلقة من سجل التوقعات المحفوظة والمقيّمة فعلياً فقط دون أي نسب نجاح وهمية أو افتراضية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenForecastHistory}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span>سجل التوقعات</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartAnalysis}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] whitespace-nowrap cursor-pointer"
            >
              التحليل الذكي
            </button>
          </div>
        </div>

        {/* Core 6 Counters */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">إجمالي التوقعات</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {stats.totalForecasts}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الصحيحة</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {stats.correctCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الخاطئة</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
              {stats.incorrectCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">المحايدة</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#92620A] dark:text-[#EAB308]">
              {stats.neutralCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">قيد الانتظار / غير قابل</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
              {stats.pendingCount + stats.notEvaluableCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نسبة النجاح الفعلية</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#9A7418] dark:text-[#F3D06B]">
              {fmtPct(stats.overallSuccessRatePercent)}
            </p>
          </div>
        </div>

        {/* Best Timeframe & Best Signal Type */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <div className="flex items-start gap-3">
            <Award className="w-5 h-5 text-[#9A7418] dark:text-[#D4AF37] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أفضل فترة تحليل (فعلياً)</p>
              <p className="mt-0.5 text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                {stats.bestTimeframeAr ?? 'بانتظار توقعات مقيّمة كافية'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Award className="w-5 h-5 text-[#9A7418] dark:text-[#D4AF37] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أفضل نوع إشارة (فعلياً)</p>
              <p className="mt-0.5 text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                {stats.bestSignalTypeAr ?? 'بانتظار توقعات مقيّمة كافية'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Direction Breakdown: Bullish / Bearish / Sideways */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
          دقة التحليل حسب الاتجاه (الصعود / الهبوط / الجانبي)
        </h3>
        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {[stats.bullishAccuracy, stats.bearishAccuracy, stats.sidewaysAccuracy].map((row) => (
            <div
              key={row.key}
              className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                  {row.labelAr}
                </span>
                <span className="text-base font-bold tabular-nums text-[#9A7418] dark:text-[#F3D06B]">
                  {fmtPct(row.accuracyPercent)}
                </span>
              </div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                الإجمالي: {row.total} · صحيح: {row.correct} · خطأ: {row.incorrect} · محايد: {row.neutral}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Per-Timeframe & Per-Signal-Type Tables */}
      <div
        className={`grid gap-6 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            الدقة حسب الفترة الزمنية
          </h3>
          <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] border-t border-[#EFE9DC] dark:border-[#202027]">
            {stats.byTimeframe.map((row) => (
              <div
                key={row.key}
                className="py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                    {row.labelAr}
                  </p>
                  <p className="text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                    إجمالي {row.total} · صحيح {row.correct} · خطأ {row.incorrect}
                  </p>
                </div>
                <span className="text-base font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                  {fmtPct(row.accuracyPercent)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            الدقة حسب نوع الإشارة
          </h3>
          {stats.bySignalType.length === 0 ? (
            <p className="py-6 text-xs text-center text-[#5D5A52] dark:text-[#A5A29B] border-t border-[#EFE9DC] dark:border-[#202027]">
              لا توجد إشارات مسجلة بعد. ستظهر دقة كل نوع إشارة تلقائياً فور حفظ التوقعات وتقييمها.
            </p>
          ) : (
            <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] border-t border-[#EFE9DC] dark:border-[#202027]">
              {stats.bySignalType.map((row) => (
                <div
                  key={row.key}
                  className="py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      {row.labelAr}
                    </p>
                    <p className="text-[#5D5A52] dark:text-[#A5A29B] tabular-nums">
                      إجمالي {row.total} · صحيح {row.correct} · خطأ {row.incorrect}
                    </p>
                  </div>
                  <span className="text-base font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                    {fmtPct(row.accuracyPercent)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

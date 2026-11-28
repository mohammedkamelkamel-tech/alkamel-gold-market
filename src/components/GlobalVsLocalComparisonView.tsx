import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  HelpCircle,
  Info,
  Minus,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import type { SanaaDirectMarketPayload } from '../services/marketApiClient';
import {
  KARAT_OPTIONS,
  SANAA_GAP_FACTORS,
  compareGlobalVsLocal,
  formatArabicTimestamp,
  formatNumeric,
  type KaratValue,
} from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface GlobalVsLocalComparisonViewProps {
  snapshot: CachedMarketSnapshot;
  sanaaDirect?: SanaaDirectMarketPayload | null;
  compact: boolean;
  isSyncing: boolean;
  onRefreshLive: () => void;
  onOpenRecordQuote: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

export const GlobalVsLocalComparisonView: React.FC<
  GlobalVsLocalComparisonViewProps
> = ({
  snapshot,
  sanaaDirect = null,
  compact,
  isSyncing,
  onRefreshLive,
  onOpenRecordQuote,
  onToggleManualOffline,
}) => {
  const [selectedKarat, setSelectedKarat] = useState<KaratValue>(21);

  const karatOption = useMemo(
    () =>
      KARAT_OPTIONS.find((k) => k.karat === selectedKarat) ?? KARAT_OPTIONS[2],
    [selectedKarat]
  );

  const result = useMemo(
    () => compareGlobalVsLocal(karatOption, snapshot, sanaaDirect),
    [karatOption, snapshot, sanaaDirect]
  );

  const gapBadge = {
    HIGHER: {
      labelAr: 'المحلي أعلى من المعادل العالمي الخام',
      textClass: 'text-[#B45309] dark:text-[#F59E0B]',
      icon: <ArrowUpRight className="w-4 h-4 shrink-0" />,
    },
    LOWER: {
      labelAr: 'المحلي أقل من المعادل العالمي الخام',
      textClass: 'text-[#15803D] dark:text-[#22C55E]',
      icon: <ArrowDownRight className="w-4 h-4 shrink-0" />,
    },
    EQUAL: {
      labelAr: 'تطابق شبه كامل مع المعادل العالمي الخام',
      textClass: 'text-[#15803D] dark:text-[#22C55E]',
      icon: <Minus className="w-4 h-4 shrink-0" />,
    },
    UNAVAILABLE: {
      labelAr: 'بانتظار اكتمال بيانات المقارنة',
      textClass: 'text-[#52525B] dark:text-[#D4D4D8]',
      icon: <HelpCircle className="w-4 h-4 shrink-0" />,
    },
  }[result.gapDirection];

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Karat Switcher */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                مقارنة السعر العالمي الخام مع سوق صنعاء الفعلي
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                مقارنة مباشرة بين السعر العالمي الخام وأسعار صنعاء المجلوبة من المصادر المحلية مع إظهار مقدار ونسبة الفارق الحقيقي.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRecordQuote}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>تسجيل سعر محلي / صرف</span>
            </button>
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isSyncing || snapshot.isEffectivelyOffline}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>تحديث العالمي وصنعاء</span>
            </button>
          </div>
        </div>

        {/* Karat Selector */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B] ml-2">
            اختر العيار للمقارنة:
          </span>
          {KARAT_OPTIONS.map((opt) => {
            const active = selectedKarat === opt.karat;
            return (
              <button
                key={opt.karat}
                type="button"
                onClick={() => setSelectedKarat(opt.karat)}
                className={`px-3.5 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#F5ECDA] dark:bg-[#2A2311] border-[#9A7418] dark:border-[#D4AF37] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                }`}
              >
                {opt.labelAr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Gap Summary & Core Comparison Breakdown Table */}
      <div className="rounded-2xl border border-[#D4AF37]/40 bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            جدول مقارنة 1 غرام ({result.karat.labelAr})
          </h3>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${gapBadge.textClass}`}
          >
            {gapBadge.icon}
            <span>{gapBadge.labelAr}</span>
          </span>
        </div>

        <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] text-sm">
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">
              سعر الغرام عالمياً بالدولار (خام)
            </span>
            <span className="font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {result.globalGramUsd !== null
                ? `$${formatNumeric(result.globalGramUsd, 2)}`
                : '—'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">
              سعر الصرف المحلي في اليمن (USD/YER)
            </span>
            <span className="font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {result.sanaaFxUsdToYer !== null
                ? `${formatNumeric(result.sanaaFxUsdToYer, 0)} ر.ي`
                : 'غير مسجل'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">
              السعر المحلي المحسوب (ذهب خام بدون مصنعية)
            </span>
            <span className="font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {result.calculatedLocalRawYer !== null
                ? `${formatNumeric(result.calculatedLocalRawYer, 0)} ر.ي`
                : '—'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                سعر البيع الفعلي في صنعاء (المصادر المباشرة)
              </span>
              {result.localSourceLabel && (
                <p className="text-[11px] text-[#9A7418] dark:text-[#D4AF37]">
                  {result.isActualLocalConfirmed ? 'مباشر من السوق' : 'مشتق من السوق'} ·{' '}
                  {result.localSourceLabel} ·{' '}
                  {formatArabicTimestamp(result.localUpdatedAtMillis)}
                </p>
              )}
            </div>
            <span className="font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {result.actualLocalSellYer !== null
                ? `${formatNumeric(result.actualLocalSellYer, 0)} ر.ي`
                : 'غير متوفر بعد'}
            </span>
          </div>

          {result.actualLocalBuyYer !== null && (
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                سعر الشراء الفعلي في صنعاء
              </span>
              <span className="font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {formatNumeric(result.actualLocalBuyYer, 0)} ر.ي
              </span>
            </div>
          )}

          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">
              مقدار الزيادة / النقصان (الفرق بين العالمي والمحلي)
            </span>
            <span className={`font-bold tabular-nums ${gapBadge.textClass}`}>
              {result.differenceYer !== null
                ? `${result.differenceYer >= 0 ? '+' : ''}${formatNumeric(
                    result.differenceYer,
                    0
                  )} ر.ي${
                    result.differenceUsd !== null
                      ? ` (${result.differenceUsd >= 0 ? '+' : ''}$${formatNumeric(
                          result.differenceUsd,
                          2
                        )})`
                      : ''
                  }`
                : '—'}
            </span>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">
              نسبة الفرق بين السعرين (%)
            </span>
            <span className={`font-bold tabular-nums ${gapBadge.textClass}`}>
              {result.differencePercent !== null
                ? `${result.differencePercent >= 0 ? '+' : ''}${result.differencePercent.toFixed(
                    2
                  )}%`
                : '—'}
            </span>
          </div>
        </div>

        {/* Dynamic Comparison Explanation */}
        <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#17171C] border border-[#EFE9DC] dark:border-[#24242D] p-4 flex items-start gap-3 text-xs leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB]">
          <Info className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37] shrink-0 mt-0.5" />
          <p>{result.gapSummaryAr}</p>
        </div>
      </div>

      {/* 6 Factors Explaining the Gap Between Global & Sana'a Local Gold */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
          أسباب الفرق بين سعر الذهب العالمي وسوق اليمن المحلي
        </h3>
        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {SANAA_GAP_FACTORS.map((factor, index) => (
            <div
              key={factor.id}
              className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                <span className="tabular-nums">0{index + 1}</span>
                <span>·</span>
                <span>{factor.titleAr}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                {factor.explanationAr}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

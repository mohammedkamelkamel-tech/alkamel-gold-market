import React, { useMemo, useState } from 'react';
import { PlusCircle, RefreshCw } from 'lucide-react';
import {
  calculateGoldValue,
  CERTAINTY_LABELS,
  formatArabicTimestamp,
  formatNumeric,
  KARAT_OPTIONS,
  WEIGHT_PRESETS,
  type KaratOption,
  type PriceCertainty,
  type WeightPresetId,
} from '../domain/marketEngine';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import type { SanaaDirectMarketPayload } from '../services/marketApiClient';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface GoldCalculatorViewProps {
  snapshot: CachedMarketSnapshot;
  sanaaDirect?: SanaaDirectMarketPayload | null;
  compact?: boolean;
  isSyncing?: boolean;
  onRefreshAll?: () => void;
  onOpenRecordQuote: () => void;
  onToggleManualOffline: (offline: boolean) => void;
}

export const GoldCalculatorView: React.FC<GoldCalculatorViewProps> = ({
  snapshot,
  sanaaDirect = null,
  compact = false,
  isSyncing = false,
  onRefreshAll,
  onOpenRecordQuote,
  onToggleManualOffline,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<WeightPresetId>('g10');
  const [customGramsInput, setCustomGramsInput] = useState<string>('');
  const [selectedKarat, setSelectedKarat] = useState<KaratOption>(
    KARAT_OPTIONS.find((k) => k.karat === 21) ?? KARAT_OPTIONS[0]
  );

  const activePreset =
    WEIGHT_PRESETS.find((p) => p.id === selectedPresetId) ?? WEIGHT_PRESETS[3];

  const effectiveGrams = useMemo(() => {
    if (selectedPresetId === 'custom') {
      const parsed = Number(customGramsInput.trim());
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    }
    return activePreset.grams ?? 0;
  }, [selectedPresetId, customGramsInput, activePreset]);

  const result = useMemo(
    () => calculateGoldValue(effectiveGrams, selectedKarat, snapshot, sanaaDirect),
    [effectiveGrams, selectedKarat, snapshot, sanaaDirect]
  );

  const certaintyColor = (certainty: PriceCertainty) => {
    if (certainty === 'CONFIRMED') return 'text-[#15803D] dark:text-[#22C55E]';
    if (certainty === 'ESTIMATED_CALCULATED')
      return 'text-[#B45309] dark:text-[#F59E0B]';
    return 'text-[#52525B] dark:text-[#D4D4D8]';
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Weight & Karat Inputs */}
      <div
        className={`grid gap-6 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* 1. اختيار الوزن */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              1. اختيار الوزن
            </h2>
            <span className="text-xs text-[#9A7418] dark:text-[#D4AF37] tabular-nums">
              {effectiveGrams > 0
                ? `${formatNumeric(effectiveGrams, effectiveGrams % 1 === 0 ? 0 : 4)} غرام`
                : '0 غرام'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {WEIGHT_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPresetId(preset.id)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#09090B] border-[#D4AF37]'
                      : 'bg-[#FAF8F4] dark:bg-[#17171C] text-[#2C2B28] dark:text-[#D4D2CB] border-[#E2DACA] dark:border-[#272730] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {preset.labelAr}
                </button>
              );
            })}
          </div>

          {selectedPresetId === 'custom' && (
            <label className="block space-y-1.5 pt-1">
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                أدخل الوزن المخصص بالغرام
              </span>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={customGramsInput}
                onChange={(e) => setCustomGramsInput(e.target.value)}
                placeholder="مثال: 7.5"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0B0B0E] text-sm text-left tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </label>
          )}
        </div>

        {/* 2. اختيار العيار */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                2. اختيار العيار
              </h2>
              <span className="text-xs text-[#9A7418] dark:text-[#D4AF37] tabular-nums">
                نسبة النقاء: {(selectedKarat.purityRatio * 100).toFixed(1)}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {KARAT_OPTIONS.map((k) => {
                const isSelected = selectedKarat.karat === k.karat;
                return (
                  <button
                    key={k.karat}
                    type="button"
                    onClick={() => setSelectedKarat(k)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#D4AF37] text-[#09090B] border-[#D4AF37]'
                        : 'bg-[#FAF8F4] dark:bg-[#17171C] text-[#2C2B28] dark:text-[#D4D2CB] border-[#E2DACA] dark:border-[#272730] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {k.labelAr}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تُضرب الأوزان تلقائياً في أسعار الشراء والبيع الفعلية المجلوبة من مصادر صنعاء.
            </p>
            <div className="flex items-center gap-2">
              {onRefreshAll && (
                <button
                  type="button"
                  onClick={onRefreshAll}
                  disabled={isSyncing || snapshot.isEffectivelyOffline}
                  className="px-3 py-2 text-xs font-semibold rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:border-[#D4AF37]/60 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>تحديث الآن</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRecordQuote}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#141416] text-[#FAF8F4] dark:bg-[#D4AF37] dark:text-[#09090B] hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>تعديل يدوي</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results: Global vs Local Sana'a */}
      <div
        className={`grid gap-6 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {/* Global Results Card */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              النتيجة حسب السعر العالمي (XAU/USD)
            </h3>
            <p
              className={`mt-1 text-xs font-semibold ${certaintyColor(
                result.globalCertainty
              )}`}
            >
              حالة السعر: {CERTAINTY_LABELS[result.globalCertainty]}
            </p>
          </div>

          <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                القيمة بالدولار (USD)
              </span>
              <span className="text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                {result.globalTotalUsd !== null
                  ? `${formatNumeric(result.globalTotalUsd, 2)} USD`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                القيمة بالريال اليمني (YER)
              </span>
              <span className="text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                {result.globalTotalYer !== null
                  ? `${formatNumeric(result.globalTotalYer, 0)} YER`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                سعر الغرام العالمي ({selectedKarat.labelAr})
              </span>
              <span className="text-sm font-semibold text-[#9A7418] dark:text-[#D4AF37] tabular-nums">
                {result.globalPricePerGramUsd !== null
                  ? `${formatNumeric(result.globalPricePerGramUsd, 2)} USD`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Local Sana'a Results Card (Actual Buy / Sell / Spread) */}
        <div
          className={`rounded-2xl border bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4 ${
            result.isFromSanaaDirectSource
              ? 'border-[#D4AF37]/60'
              : 'border-[#E2DACA] dark:border-[#25252D]'
          }`}
        >
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              {result.isFromSanaaDirectSource
                ? 'النتيجة حسب أسعار صنعاء الفعلية (السوق المحلي)'
                : 'النتيجة حسب السوق المحلي – اليمن'}
            </h3>
            <p
              className={`mt-1 text-xs font-semibold ${certaintyColor(
                result.localCertainty
              )}`}
            >
              حالة السعر: {CERTAINTY_LABELS[result.localCertainty]}
            </p>
            <p className="mt-1 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              {result.localReferenceNoteAr}
            </p>
            {result.localSourceNameAr && (
              <p className="mt-1 text-[11px] font-medium text-[#9A7418] dark:text-[#D4AF37]">
                المصدر: {result.localSourceNameAr} · آخر تحديث:{' '}
                {formatArabicTimestamp(result.localSourceUpdatedAtMillis)}
              </p>
            )}
          </div>

          <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                سعر الغرام الفعلي ({selectedKarat.labelAr} · بيع / شراء)
              </span>
              <span className="text-sm font-bold text-[#9A7418] dark:text-[#D4AF37] tabular-nums">
                {result.localSellPerGramYer !== null || result.localBuyPerGramYer !== null
                  ? `${formatNumeric(result.localSellPerGramYer, 0)} / ${formatNumeric(
                      result.localBuyPerGramYer,
                      0
                    )} YER`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                إجمالي قيمة البيع (YER)
              </span>
              <span className="text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                {result.localSellTotalYer !== null
                  ? `${formatNumeric(result.localSellTotalYer, 0)} YER`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                إجمالي قيمة الشراء (YER)
              </span>
              <span className="text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                {result.localBuyTotalYer !== null
                  ? `${formatNumeric(result.localBuyTotalYer, 0)} YER`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                المقابل بالدولار (بيع / شراء)
              </span>
              <span className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                {result.localSellTotalUsd !== null || result.localBuyTotalUsd !== null
                  ? `${formatNumeric(result.localSellTotalUsd, 2)} / ${formatNumeric(
                      result.localBuyTotalUsd,
                      2
                    )} USD`
                  : '—'}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                الفرق بين الشراء والبيع (Spread)
              </span>
              <span className="text-sm font-bold text-[#B45309] dark:text-[#F59E0B] tabular-nums">
                {result.spreadYer !== null
                  ? `${formatNumeric(result.spreadYer, 0)} YER${
                      result.spreadPercent !== null
                        ? ` (${formatNumeric(result.spreadPercent, 2)}%)`
                        : ''
                    }${
                      result.spreadUsd !== null
                        ? ` · $${formatNumeric(result.spreadUsd, 2)}`
                        : ''
                    }`
                  : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

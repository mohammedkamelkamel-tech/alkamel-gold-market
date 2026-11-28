import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Globe,
  HelpCircle,
  Minus,
  RefreshCw,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
} from '../services/localCacheStore';
import {
  KARAT_OPTIONS,
  TROY_OUNCE_GRAMS,
  findPriceByKey,
  formatArabicTimestamp,
  formatNumeric,
} from '../domain/marketEngine';
import type {
  GoldProviderId,
  ProviderAvailability,
} from '../services/marketApiClient';
import { OfflineStatusStrip } from './HomeStageTwoView';
import { MiniSparkline } from './MiniSparkline';

interface GlobalGoldViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  providers: ProviderAvailability[];
  selectedProvider: GoldProviderId;
  isSyncing: boolean;
  syncError: string | null;
  onSelectProvider: (provider: GoldProviderId) => void;
  onRefreshLive: () => void;
  onOpenComparison: () => void;
  onOpenRecordQuote: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

export const GlobalGoldView: React.FC<GlobalGoldViewProps> = ({
  snapshot,
  compact,
  providers,
  selectedProvider,
  isSyncing,
  syncError,
  onSelectProvider,
  onRefreshLive,
  onOpenComparison,
  onOpenRecordQuote,
  onToggleManualOffline,
}) => {
  const globalRecord = findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD);
  const ounceUsd = globalRecord?.spotPrice ?? null;
  const openUsd = globalRecord?.openPrice ?? null;
  const highUsd = globalRecord?.highPrice ?? null;
  const lowUsd = globalRecord?.lowPrice ?? null;
  const changeAmount = globalRecord?.changeAmount ?? null;
  const changePercent = globalRecord?.changePercent ?? null;

  const historySeries = snapshot.tables.historicalPrices
    .filter((h) => h.assetKey === ASSET_KEYS.GLOBAL_XAU_USD)
    .sort((a, b) => a.recordedAtMillis - b.recordedAtMillis)
    .map((h) => h.closePrice);

  const direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR' =
    changePercent === null
      ? 'UNCLEAR'
      : changePercent > 0.05
      ? 'BULLISH'
      : changePercent < -0.05
      ? 'BEARISH'
      : 'NEUTRAL';

  const directionMeta = {
    BULLISH: {
      labelAr: 'صاعد',
      textClass: 'text-[#15803D] dark:text-[#22C55E]',
      icon: <ArrowUpRight className="w-4 h-4 shrink-0" />,
    },
    BEARISH: {
      labelAr: 'هابط',
      textClass: 'text-[#B91C1C] dark:text-[#EF4444]',
      icon: <ArrowDownRight className="w-4 h-4 shrink-0" />,
    },
    NEUTRAL: {
      labelAr: 'محايد / مستقر',
      textClass: 'text-[#B45309] dark:text-[#F59E0B]',
      icon: <Minus className="w-4 h-4 shrink-0" />,
    },
    UNCLEAR: {
      labelAr: 'غير واضح',
      textClass: 'text-[#52525B] dark:text-[#D4D4D8]',
      icon: <HelpCircle className="w-4 h-4 shrink-0" />,
    },
  }[direction];

  const gram24Usd =
    ounceUsd !== null && ounceUsd > 0 ? ounceUsd / TROY_OUNCE_GRAMS : null;

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Provider Switcher & Live Sync Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                أسعار الذهب العالمية (XAU/USD)
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                مصادر API حقيقية متعددة مع تبديل آمن وتخزين آخر بيانات صحيحة تلقائياً.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isSyncing || snapshot.isEffectivelyOffline}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'جاري التحديث...' : 'تحديث مباشر'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenComparison}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>مقارنة العالمي والمحلي</span>
            </button>
          </div>
        </div>

        {/* Provider Selector Row */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#5D5A52] dark:text-[#A5A29B]">
              اختيار مزود الأسعار العالمية:
            </span>
            <span className="text-[11px] text-[#8C877C] dark:text-[#71717A]">
              المفاتيح تُدار بأمان عبر الخادم فقط
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {providers.map((provider) => {
              const selected = selectedProvider === provider.id;
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => onSelectProvider(provider.id)}
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-[#F5ECDA] dark:bg-[#2A2311] border-[#9A7418] dark:border-[#D4AF37] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {provider.labelAr}
                  {provider.requiresKey && !provider.configured ? ' (يتطلب مفتاح خادم)' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Network / API Error Banner */}
        {syncError && (
          <div className="rounded-xl border border-[#B91C1C]/30 dark:border-[#EF4444]/35 bg-[#FEF2F2] dark:bg-[#221214] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">تعذر التحديث المباشر</p>
              <p className="leading-relaxed">{syncError}</p>
            </div>
          </div>
        )}
      </div>

      {/* Hero XAU/USD Ounce Price Card */}
      <div className="rounded-2xl border border-[#D4AF37]/40 bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div
          className={`grid gap-6 items-center ${
            compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_250px]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                سعر أونصة الذهب الفوري · XAU/USD
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${directionMeta.textClass}`}
              >
                {directionMeta.icon}
                <span>الاتجاه: {directionMeta.labelAr}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <p className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {ounceUsd !== null ? `$${formatNumeric(ounceUsd, 2)}` : '—'}
              </p>

              {changeAmount !== null || changePercent !== null ? (
                <div
                  className={`flex items-center gap-2 text-sm font-semibold tabular-nums ${directionMeta.textClass}`}
                >
                  {directionMeta.icon}
                  <span>
                    {changeAmount !== null
                      ? `${changeAmount >= 0 ? '+' : ''}${formatNumeric(changeAmount, 2)} $`
                      : ''}
                  </span>
                  {changePercent !== null && (
                    <span>
                      ({changePercent >= 0 ? '+' : ''}
                      {changePercent.toFixed(2)}%)
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  {ounceUsd !== null
                    ? 'التغير اليومي غير مرفق من المصدر'
                    : 'اضغط «تحديث مباشر» لجلب السعر الحقيقي'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              <span>
                المصدر:{' '}
                <strong className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                  {globalRecord?.sourceLabel ?? 'لا يوجد مصدر مسجل بعد'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                آخر تحديث:{' '}
                <strong className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                  {formatArabicTimestamp(globalRecord?.updatedAtMillis ?? null)}
                </strong>
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium text-[#5D5A52] dark:text-[#A5A29B]">
              رسم الحركة اليومية للأونصة
            </p>
            <MiniSparkline
              points={historySeries}
              direction={direction}
              height={66}
              emptyLabelAr="حدّث السعر لجلب نقاط الحركة اليومية"
            />
          </div>
        </div>

        {/* Open / High / Low / Change Strip */}
        <div
          className={`pt-4 border-t border-[#EFE9DC] dark:border-[#202027] grid gap-4 ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">سعر الافتتاح</p>
            <p className="text-base font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {openUsd !== null ? `$${formatNumeric(openUsd, 2)}` : '—'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أعلى سعر اليوم</p>
            <p className="text-base font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {highUsd !== null ? `$${formatNumeric(highUsd, 2)}` : '—'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أقل سعر اليوم</p>
            <p className="text-base font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
              {lowUsd !== null ? `$${formatNumeric(lowUsd, 2)}` : '—'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">مقدار / نسبة التغير</p>
            <p className={`text-base font-bold tabular-nums ${directionMeta.textClass}`}>
              {changeAmount !== null
                ? `${changeAmount >= 0 ? '+' : ''}${formatNumeric(changeAmount, 2)}$`
                : '—'}
              {changePercent !== null
                ? ` (${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%)`
                : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Global Gram Prices Grid (Karats 24, 22, 21, 18, 14, 12) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
            سعر الغرام عالمياً بالدولار الأمريكي (USD) لجميع العيارات
          </h3>
          {ounceUsd === null && (
            <button
              type="button"
              onClick={onOpenRecordQuote}
              className="text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37] hover:underline cursor-pointer"
            >
              أو تسجيل سعر مرجعي يدوياً
            </button>
          )}
        </div>

        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {KARAT_OPTIONS.map((opt) => {
            const gramPriceUsd =
              gram24Usd !== null ? gram24Usd * opt.purityRatio : null;
            const scaledSeries = historySeries.map(
              (pt) => (pt / TROY_OUNCE_GRAMS) * opt.purityRatio
            );
            const karatChangeUsd =
              changeAmount !== null
                ? (changeAmount / TROY_OUNCE_GRAMS) * opt.purityRatio
                : null;
            const isPrimary =
              opt.karat === 24 || opt.karat === 21 || opt.karat === 18;

            return (
              <div
                key={opt.karat}
                className={`rounded-2xl border p-5 space-y-4 bg-white dark:bg-[#111114] ${
                  isPrimary
                    ? 'border-[#D4AF37]/45'
                    : 'border-[#E2DACA] dark:border-[#25252D]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                      ذهب {opt.labelAr} عالمي
                    </p>
                    <p className="text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
                      نقاء {(opt.purityRatio * 100).toFixed(1)}% · لكل 1 غرام
                    </p>
                  </div>
                  <div
                    className={`flex items-center gap-1 text-xs font-semibold tabular-nums ${directionMeta.textClass}`}
                  >
                    {directionMeta.icon}
                    <span>
                      {changePercent !== null
                        ? `${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`
                        : '—'}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                    {gramPriceUsd !== null
                      ? `$${formatNumeric(gramPriceUsd, 2)}`
                      : '—'}
                  </p>
                  <p className={`mt-1 text-xs tabular-nums ${directionMeta.textClass}`}>
                    {karatChangeUsd !== null
                      ? `${karatChangeUsd >= 0 ? '+' : ''}${formatNumeric(
                          karatChangeUsd,
                          2
                        )} $ عن الإغلاق السابق`
                      : 'مشتق من سعر الأونصة العالمية الفوري'}
                  </p>
                </div>

                <MiniSparkline
                  points={scaledSeries}
                  direction={direction}
                  height={40}
                  emptyLabelAr="تظهر الحركة مع توفر سلسلة الجلسة"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  HelpCircle,
  MapPin,
  Minus,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
} from '../services/localCacheStore';
import {
  KARAT_OPTIONS,
  MANDATORY_SANAA_ESTIMATE_NOTICE,
  TROY_OUNCE_GRAMS,
  findPriceByKey,
  formatArabicTimestamp,
  formatNumeric,
  type KaratOption,
} from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface LocalGoldSanaaViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  isSyncing: boolean;
  onRefreshLive: () => void;
  onOpenRecordQuote: () => void;
  onOpenComparison: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

interface SanaaKaratDisplayModel {
  karatOption: KaratOption;
  isFeatured: boolean;
  pricePerGramYer: number | null;
  pricePerGramUsd: number | null;
  buyPriceYer: number | null;
  sellPriceYer: number | null;
  changeAmountYer: number | null;
  changePercent: number | null;
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';
  isConfirmedLocal: boolean;
  isEstimated: boolean;
  categoryNoteAr: string;
  sourceLabelAr: string;
  updatedAtMillis: number | null;
}

export const LocalGoldSanaaView: React.FC<LocalGoldSanaaViewProps> = ({
  snapshot,
  compact,
  isSyncing,
  onRefreshLive,
  onOpenRecordQuote,
  onOpenComparison,
  onToggleManualOffline,
}) => {
  const [showUsdAlongside, setShowUsdAlongside] = useState(true);

  const globalRecord = findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD);
  const sanaaFxRecord = findPriceByKey(snapshot, ASSET_KEYS.FX_USD_YER);
  const intlFxRecord = findPriceByKey(
    snapshot,
    ASSET_KEYS.FX_USD_YER_INTERNATIONAL
  );

  const globalOunceUsd = globalRecord?.spotPrice ?? null;
  const globalGram24Usd =
    globalOunceUsd !== null && globalOunceUsd > 0
      ? globalOunceUsd / TROY_OUNCE_GRAMS
      : null;

  const sanaaFx =
    sanaaFxRecord?.spotPrice != null && sanaaFxRecord.spotPrice > 0
      ? sanaaFxRecord.spotPrice
      : null;
  const intlFx =
    intlFxRecord?.spotPrice != null && intlFxRecord.spotPrice > 0
      ? intlFxRecord.spotPrice
      : null;

  const karatModels: SanaaKaratDisplayModel[] = KARAT_OPTIONS.map((opt) => {
    const direct = findPriceByKey(
      snapshot,
      ASSET_KEYS.localSanaaKarat(opt.karat)
    );
    const isFeatured = opt.karat === 24 || opt.karat === 21 || opt.karat === 18;

    if (direct && (direct.sellPrice != null || direct.spotPrice != null || direct.buyPrice != null)) {
      const displayYer = direct.sellPrice ?? direct.spotPrice ?? direct.buyPrice ?? null;
      const priceUsd =
        displayYer !== null && sanaaFx !== null ? displayYer / sanaaFx : null;
      const chgPct = direct.changePercent ?? null;
      const direction: SanaaKaratDisplayModel['direction'] =
        chgPct === null
          ? 'UNCLEAR'
          : chgPct > 0.05
          ? 'BULLISH'
          : chgPct < -0.05
          ? 'BEARISH'
          : 'NEUTRAL';

      return {
        karatOption: opt,
        isFeatured,
        pricePerGramYer: displayYer,
        pricePerGramUsd: priceUsd,
        buyPriceYer: direct.buyPrice ?? null,
        sellPriceYer: direct.sellPrice ?? null,
        changeAmountYer: direct.changeAmount ?? null,
        changePercent: chgPct,
        direction,
        isConfirmedLocal: direct.isConfirmed,
        isEstimated: !direct.isConfirmed,
        categoryNoteAr: direct.isConfirmed
          ? 'سعر بيع/شراء محلي مؤكد (يشمل ظروف سوق صنعاء)'
          : 'قراءة محلية مسجلة غير مؤكدة من المحلات',
        sourceLabelAr: direct.sourceLabel,
        updatedAtMillis: direct.updatedAtMillis,
      };
    }

    // No direct local shop price: compute raw estimate ONLY if both global gold and Sana'a local FX exist
    const estimatedRawUsd =
      globalGram24Usd !== null ? globalGram24Usd * opt.purityRatio : null;
    const estimatedRawYer =
      estimatedRawUsd !== null && sanaaFx !== null
        ? estimatedRawUsd * sanaaFx
        : null;

    const globalPct = globalRecord?.changePercent ?? null;
    const estChangeYer =
      estimatedRawYer !== null && globalPct !== null
        ? (estimatedRawYer * globalPct) / 100
        : null;

    const direction: SanaaKaratDisplayModel['direction'] =
      globalPct === null
        ? 'UNCLEAR'
        : globalPct > 0.05
        ? 'BULLISH'
        : globalPct < -0.05
        ? 'BEARISH'
        : 'NEUTRAL';

    return {
      karatOption: opt,
      isFeatured,
      pricePerGramYer: estimatedRawYer,
      pricePerGramUsd: estimatedRawUsd,
      buyPriceYer: null,
      sellPriceYer: null,
      changeAmountYer: estChangeYer,
      changePercent: estimatedRawYer !== null ? globalPct : null,
      direction: estimatedRawYer !== null ? direction : 'UNCLEAR',
      isConfirmedLocal: false,
      isEstimated: estimatedRawYer !== null,
      categoryNoteAr:
        estimatedRawYer !== null
          ? 'سعر ذهب خام تقديري (بدون مصنعية أو هامش المحلات)'
          : 'بانتظار سعر الأونصة وسعر صرف صنعاء أو تسعيرة محلية',
      sourceLabelAr:
        estimatedRawYer !== null
          ? `محسوب من (${globalRecord?.sourceLabel ?? 'السعر العالمي'}) × صرف صنعاء`
          : 'لا توجد تسعيرة محلية مسجلة بعد',
      updatedAtMillis:
        estimatedRawYer !== null
          ? Math.max(
              globalRecord?.updatedAtMillis ?? 0,
              sanaaFxRecord?.updatedAtMillis ?? 0
            ) || null
          : null,
    };
  });

  const hasAnyEstimated = karatModels.some((m) => m.isEstimated);
  const featuredModels = karatModels.filter((m) => m.isFeatured);
  const secondaryModels = karatModels.filter((m) => !m.isFeatured);

  const renderDirectionMeta = (dir: SanaaKaratDisplayModel['direction']) => {
    switch (dir) {
      case 'BULLISH':
        return {
          labelAr: 'صاعد',
          textClass: 'text-[#15803D] dark:text-[#22C55E]',
          icon: <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />,
        };
      case 'BEARISH':
        return {
          labelAr: 'هابط',
          textClass: 'text-[#B91C1C] dark:text-[#EF4444]',
          icon: <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />,
        };
      case 'NEUTRAL':
        return {
          labelAr: 'مستقر',
          textClass: 'text-[#B45309] dark:text-[#F59E0B]',
          icon: <Minus className="w-3.5 h-3.5 shrink-0" />,
        };
      default:
        return {
          labelAr: 'غير محدد',
          textClass: 'text-[#52525B] dark:text-[#D4D4D8]',
          icon: <HelpCircle className="w-3.5 h-3.5 shrink-0" />,
        };
    }
  };

  const renderKaratCard = (item: SanaaKaratDisplayModel) => {
    const dir = renderDirectionMeta(item.direction);

    return (
      <div
        key={item.karatOption.karat}
        className={`rounded-2xl border p-5 space-y-4 bg-white dark:bg-[#111114] ${
          item.isFeatured
            ? 'border-[#D4AF37]/50'
            : 'border-[#E2DACA] dark:border-[#25252D]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              {item.karatOption.labelAr} – صنعاء
            </p>
            <p className="mt-0.5 text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
              {item.isConfirmedLocal
                ? 'سعر محلي مؤكد'
                : item.isEstimated
                ? 'سعر خام تقديري محسوب'
                : 'بانتظار البيانات'}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${dir.textClass}`}
          >
            {dir.icon}
            <span>
              {item.changePercent !== null
                ? `${item.changePercent >= 0 ? '+' : ''}${item.changePercent.toFixed(2)}%`
                : dir.labelAr}
            </span>
          </span>
        </div>

        <div>
          <p className="text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
            {item.pricePerGramYer !== null
              ? `${formatNumeric(item.pricePerGramYer, 0)} ر.ي`
              : '—'}
          </p>

          {showUsdAlongside && (
            <p className="mt-1 text-xs font-medium tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {item.pricePerGramUsd !== null
                ? `المعادل بالدولار: $${formatNumeric(item.pricePerGramUsd, 2)} / غرام`
                : 'المعادل بالدولار: غير متوفر'}
            </p>
          )}
        </div>

        {/* Buy & Sell Prices strictly when available from a recorded local source */}
        {(item.buyPriceYer !== null || item.sellPriceYer !== null) && (
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs">
            <div>
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">سعر الشراء</span>
              <p className="mt-0.5 font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {item.buyPriceYer !== null
                  ? `${formatNumeric(item.buyPriceYer, 0)} ر.ي`
                  : 'غير متوفر'}
              </p>
            </div>
            <div>
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">سعر البيع</span>
              <p className="mt-0.5 font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                {item.sellPriceYer !== null
                  ? `${formatNumeric(item.sellPriceYer, 0)} ر.ي`
                  : 'غير متوفر'}
              </p>
            </div>
          </div>
        )}

        {/* Change & Metadata */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1.5 text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
          {item.changeAmountYer !== null && (
            <p className={`font-semibold tabular-nums ${dir.textClass}`}>
              التغير عن السابق: {item.changeAmountYer >= 0 ? '+' : ''}
              {formatNumeric(item.changeAmountYer, 0)} ر.ي
            </p>
          )}
          <p>{item.categoryNoteAr}</p>
          {item.isEstimated && (
            <p className="font-semibold text-[#B45309] dark:text-[#F59E0B]">
              {MANDATORY_SANAA_ESTIMATE_NOTICE}
            </p>
          )}
          <p className="truncate">المصدر: {item.sourceLabelAr}</p>
          <p>التحديث: {formatArabicTimestamp(item.updatedAtMillis)}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                أسعار الذهب المحلية – صنعاء (اليمن)
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                أسعار العيارات بالريال اليمني (YER) مع إبراز عيارات 24 و21 و18 والتمييز الصريح بين الخام والمؤكد.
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
              <span>تسجيل سعر صنعاء / الصرف</span>
            </button>
            <button
              type="button"
              onClick={onOpenComparison}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>المقارنة بالعالمي</span>
            </button>
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isSyncing || snapshot.isEffectivelyOffline}
              className="px-3 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>تحديث العالمي والصرف</span>
            </button>
          </div>
        </div>

        {/* Sana'a FX Card & USD Display Toggle */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <p className="text-[#141416] dark:text-[#F4F2ED]">
              سعر صرف الدولار المعتمد في صنعاء:{' '}
              <strong className="font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                {sanaaFx !== null
                  ? `${formatNumeric(sanaaFx, 0)} ريال يمني / دولار`
                  : 'غير مسجل بعد'}
              </strong>
            </p>
            <p className="text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
              {intlFx !== null
                ? `مؤشر الصرف الدولي المرجعي (${formatNumeric(
                    intlFx,
                    2
                  )} ر.ي) لا يُستخدم كبديل لسعر الصرف الميداني في صنعاء حفاظاً على الدقة.`
                : 'يُميّز التطبيق بدقة بين سعر الصرف الميداني في صنعاء وسعر الصرف الدولي الرسمي.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowUsdAlongside((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2DACA] dark:border-[#25252D] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showUsdAlongside ? 'إخفاء المعادل بالدولار' : 'إظهار المعادل بالدولار'}
          </button>
        </div>
      </div>

      {/* Mandatory Exact Disclaimer Banner whenever any Sana'a karat is estimated */}
      {hasAnyEstimated && (
        <div className="rounded-2xl border border-[#B45309]/40 dark:border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#231B0B] p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#B45309] dark:text-[#F59E0B] shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-[#92400E] dark:text-[#FCD34D]">
              {MANDATORY_SANAA_ESTIMATE_NOTICE}
            </p>
            <p className="leading-relaxed text-[#78350F] dark:text-[#FDE68A]/85">
              عند عدم توفر أسعار محلية مؤكدة مسجلة من محلات الذهب في صنعاء، يعرض التطبيق قيمة الذهب الخام المحسوبة من الأونصة العالمية وسعر الصرف المحلي في صنعاء فقط، دون إضافة المصنعية أو هامش التاجر أو فروق العرض والطلب المحلي.
            </p>
          </div>
        </div>
      )}

      {/* Featured Karats: 24, 21, 18 */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#9A7418] dark:text-[#D4AF37]">
          العيارات الرئيسية في سوق صنعاء (24 · 21 · 18)
        </h3>
        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {featuredModels.map(renderKaratCard)}
        </div>
      </div>

      {/* Secondary Karats: 22, 14, 12 */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
          بقية العيارات (22 · 14 · 12)
        </h3>
        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          {secondaryModels.map(renderKaratCard)}
        </div>
      </div>
    </div>
  );
};

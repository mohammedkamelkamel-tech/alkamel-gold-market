import React from 'react';
import {
  ChevronLeft,
  CloudOff,
  CloudCheck,
  Clock,
  Info,
  PlusCircle,
} from 'lucide-react';
import {
  evaluateMarketStatus,
  findPriceByKey,
  formatArabicTimestamp,
  formatNumeric,
} from '../domain/marketEngine';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
} from '../services/localCacheStore';
import { ALKAMEL_SECTIONS, type SectionId } from '../data/sections';
import { SectionIcon } from './SectionIcon';

interface HomeStageTwoViewProps {
  snapshot: CachedMarketSnapshot;
  compact?: boolean;
  onNavigateToSection: (section: SectionId) => void;
  onOpenRecordQuote: () => void;
  onToggleManualOffline: (offline: boolean) => void;
}

const QUICK_SECTION_IDS: SectionId[] = [
  'gold_calculator',
  'smart_analysis',
  'charts',
  'alerts',
  'watchlist',
  'forecast_history',
];

export const OfflineStatusStrip: React.FC<{
  snapshot: CachedMarketSnapshot;
  onToggleManualOffline?: (offline: boolean) => void;
}> = ({ snapshot, onToggleManualOffline }) => {
  const config =
    snapshot.freshnessStatus === 'OFFLINE_CACHED'
      ? {
          icon: <CloudOff className="w-4 h-4 shrink-0" />,
          title: 'وضع عدم الاتصال — بيانات مخزنة غير مباشرة',
          subtitle: `آخر تحديث محفوظ: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}. يعمل التطبيق بالبيانات المحلية دون اختلاق أسعار جديدة.`,
          tone: 'border-[#B45309]/40 dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B]',
        }
      : snapshot.freshnessStatus === 'STALE'
      ? {
          icon: <Clock className="w-4 h-4 shrink-0" />,
          title: 'بيانات مخزنة قديمة (تحتاج تحديثاً)',
          subtitle: `آخر تحديث محفوظ: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}.`,
          tone: 'border-[#B45309]/40 dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B]',
        }
      : snapshot.freshnessStatus === 'FRESH'
      ? {
          icon: <CloudCheck className="w-4 h-4 shrink-0" />,
          title: 'بيانات محفوظة ومحدثة في قاعدة البيانات المحلية',
          subtitle: `آخر تحديث: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}`,
          tone: 'border-[#15803D]/35 dark:border-[#22C55E]/35 text-[#15803D] dark:text-[#22C55E]',
        }
      : {
          icon: snapshot.isEffectivelyOffline ? (
            <CloudOff className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          ),
          title: snapshot.isEffectivelyOffline
            ? 'وضع عدم الاتصال — لا توجد بيانات مخزنة بعد'
            : 'قاعدة البيانات المحلية جاهزة — لا توجد أسعار محفوظة بعد',
          subtitle:
            'لا يعرض التطبيق أي أسعار وهمية. سجّل سعراً مرجعياً حقيقياً لحفظه وتفعيل الحسابات وحالة السوق حتى بدون إنترنت.',
          tone: 'border-[#D8CEB8] dark:border-[#2C2C35] text-[#52525B] dark:text-[#D4D4D8]',
        };

  return (
    <div
      className={`rounded-2xl border bg-white dark:bg-[#111114] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${config.tone}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{config.icon}</div>
        <div>
          <p className="text-sm font-semibold">{config.title}</p>
          <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            {config.subtitle}
          </p>
        </div>
      </div>

      {onToggleManualOffline && (
        <button
          type="button"
          onClick={() =>
            onToggleManualOffline(!snapshot.tables.userSettings.manualOfflineMode)
          }
          className="px-3 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A22] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {snapshot.tables.userSettings.manualOfflineMode
            ? 'العودة للوضع المتصل'
            : 'اختبار وضع عدم الاتصال'}
        </button>
      )}
    </div>
  );
};

export const HomeStageTwoView: React.FC<HomeStageTwoViewProps> = ({
  snapshot,
  compact = false,
  onNavigateToSection,
  onOpenRecordQuote,
  onToggleManualOffline,
}) => {
  const status = evaluateMarketStatus(snapshot);
  const globalOunce = findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD);
  const localSanaa =
    findPriceByKey(snapshot, ASSET_KEYS.localSanaaKarat(21)) ??
    snapshot.tables.savedPrices.find((p) => p.marketType === 'LOCAL_SANAA');
  const fxRate = findPriceByKey(snapshot, ASSET_KEYS.FX_USD_YER);

  const directionColorClass =
    status.direction === 'BULLISH'
      ? 'text-[#15803D] dark:text-[#22C55E]'
      : status.direction === 'BEARISH'
      ? 'text-[#B91C1C] dark:text-[#EF4444]'
      : status.direction === 'NEUTRAL'
      ? 'text-[#B45309] dark:text-[#F59E0B]'
      : 'text-[#52525B] dark:text-[#D4D4D8]';

  const quickSections = QUICK_SECTION_IDS.map(
    (id) => ALKAMEL_SECTIONS.find((s) => s.id === id)!
  );

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* 1. بطاقة حالة السوق (Market Status Card) */}
      <section className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
              المرحلة الثانية · تحليل حي مبني على القراءات المحفوظة
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
              حالة السوق
            </h2>
          </div>

          <div
            className={`text-lg sm:text-xl font-bold flex items-center gap-2 ${directionColorClass}`}
          >
            <span aria-hidden="true">{status.badgeSymbol}</span>
            <span>{status.directionLabelAr}</span>
          </div>
        </div>

        <div
          className={`grid gap-4 pt-2 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          <div className="py-2 border-t border-[#EFE9DC] dark:border-[#202027]">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">قوة الاتجاه</p>
            <p className="mt-1 text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
              {status.trendStrengthLabelAr}
            </p>
          </div>
          <div className="py-2 border-t border-[#EFE9DC] dark:border-[#202027]">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">درجة الثقة</p>
            <p className="mt-1 text-base font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
              {status.confidenceLabelAr}
            </p>
          </div>
          <div className="py-2 border-t border-[#EFE9DC] dark:border-[#202027]">
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">وقت آخر تحديث</p>
            <p className="mt-1 text-sm font-semibold text-[#9A7418] dark:text-[#D4AF37] tabular-nums">
              {formatArabicTimestamp(status.lastUpdatedAtMillis)}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027]">
          <p className="text-xs font-semibold text-[#5D5A52] dark:text-[#A5A29B] mb-1.5">
            الملخص التحليلي القصير
          </p>
          <p className="text-sm leading-relaxed text-[#141416] dark:text-[#E5E3DC]">
            {status.analyticalSummaryAr}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenRecordQuote}
            className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>تسجيل سعر فعلي في الكاش</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection('gold_calculator')}
            className="px-4 py-2.5 text-xs font-semibold rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D] transition-colors whitespace-nowrap cursor-pointer"
          >
            فتح حاسبة الذهب
          </button>
        </div>
      </section>

      {/* 2. بطاقات مختصرة لأهم الأسعار */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
          ملخص الأسعار المحفوظة محلياً
        </h3>

        <div
          className={`grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigateToSection('global_gold')}
            className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 text-right hover:border-[#D4AF37]/60 transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                الذهب العالمي (XAU/USD)
              </span>
              <ChevronLeft className="w-4 h-4 text-[#8C877C] shrink-0" />
            </div>
            <p className="mt-3 text-xl font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
              {globalOunce?.spotPrice != null
                ? `${formatNumeric(globalOunce.spotPrice, 2)} USD`
                : '—'}
            </p>
            <p className="mt-2 text-xs text-[#9A7418] dark:text-[#D4AF37]">
              {globalOunce
                ? `${globalOunce.isConfirmed ? 'مؤكد' : 'تقديري'} · ${globalOunce.sourceLabel}`
                : 'لا يوجد سعر مسجل بعد'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection('local_gold_sanaa')}
            className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 text-right hover:border-[#D4AF37]/60 transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {localSanaa?.titleAr ?? 'الذهب المحلي – صنعاء (عيار 21)'}
              </span>
              <ChevronLeft className="w-4 h-4 text-[#8C877C] shrink-0" />
            </div>
            <p className="mt-3 text-lg font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
              {localSanaa && (localSanaa.sellPrice != null || localSanaa.buyPrice != null)
                ? `بيع ${formatNumeric(localSanaa.sellPrice ?? null, 0)} · شراء ${formatNumeric(localSanaa.buyPrice ?? null, 0)}`
                : '—'}
            </p>
            <p className="mt-2 text-xs text-[#9A7418] dark:text-[#D4AF37]">
              {localSanaa
                ? localSanaa.sellPrice != null && localSanaa.buyPrice != null
                  ? `الفرق: ${formatNumeric(localSanaa.sellPrice - localSanaa.buyPrice, 0)} YER`
                  : localSanaa.sourceLabel
                : 'لا يوجد سعر مسجل بعد'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection('gold_calculator')}
            className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 text-right hover:border-[#D4AF37]/60 transition-colors cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                سعر صرف الدولار المرجعي (صنعاء)
              </span>
              <ChevronLeft className="w-4 h-4 text-[#8C877C] shrink-0" />
            </div>
            <p className="mt-3 text-xl font-bold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
              {fxRate?.spotPrice != null
                ? `${formatNumeric(fxRate.spotPrice, 2)} YER`
                : '—'}
            </p>
            <p className="mt-2 text-xs text-[#9A7418] dark:text-[#D4AF37]">
              {fxRate?.sourceLabel ?? 'مطلوب لتحويل القيم بين USD و YER'}
            </p>
          </button>
        </div>
      </section>

      {/* 3. الأقسام السريعة الفعالة بالكامل */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
          وصول سريع للأقسام
        </h3>
        <div
          className={`grid gap-3 ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {quickSections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => onNavigateToSection(section.id)}
              className="min-h-[56px] rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] px-4 py-3.5 flex items-center gap-3 text-right hover:border-[#D4AF37]/60 hover:bg-[#FAF8F4] dark:hover:bg-[#16161B] transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
                <SectionIcon id={section.id} className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED] truncate">
                {section.titleAr}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

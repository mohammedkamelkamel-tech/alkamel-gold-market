import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellPlus,
  CalendarClock,
  CheckCircle2,
  Coins,
  LineChart,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type AlertCategory,
  type AlertRuleType,
  type CachedMarketSnapshot,
  type CreatePriceAlertInput,
  type PriceAlertRecord,
} from '../services/localCacheStore';
import {
  formatArabicTimestamp,
  formatNumeric,
  KARAT_OPTIONS,
} from '../domain/marketEngine';
import type { SanaaDirectMarketPayload } from '../services/marketApiClient';
import { OfflineStatusStrip } from './HomeStageTwoView';

function formatPrice(value: number, currency: 'USD' | 'YER'): string {
  return currency === 'YER'
    ? `${formatNumeric(value, 0)} ر.ي`
    : `$${formatNumeric(value, 2)}`;
}

interface AlertsSystemViewProps {
  snapshot: CachedMarketSnapshot;
  sanaaDirect?: SanaaDirectMarketPayload | null;
  compact: boolean;
  onAddAlert: (input: CreatePriceAlertInput) => void;
  onToggleAlert: (alertId: number) => void;
  onDeleteAlert: (alertId: number) => void;
  onOpenCalendar: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

const CATEGORY_META: Record<
  AlertCategory,
  { labelAr: string; shortAr: string; descriptionAr: string }
> = {
  PRICE: {
    labelAr: 'تنبيهات الأسعار العالمية',
    shortAr: 'الأسعار',
    descriptionAr: 'وصول السعر، صعود/هبوط بنسبة مئوية، كسر دعم، أو اختراق مقاومة.',
  },
  ANALYSIS: {
    labelAr: 'تنبيهات التحليل والإشارات',
    shortAr: 'التحليل',
    descriptionAr: 'إشارة صعود/هبوط قوية، تغير الاتجاه، تعارض المؤشرات، أو إلغاء توقع سابق.',
  },
  LOCAL_SANAA: {
    labelAr: 'تنبيهات أسعار صنعاء (ريال يمني)',
    shortAr: 'أسعار صنعاء',
    descriptionAr: 'تنبيه فوري لعيارات الذهب والجنيه الذهب وسعر الصرف في صنعاء بالريال اليمني.',
  },
  NEWS_CALENDAR: {
    labelAr: 'تنبيهات الأخبار والتقويم الاقتصادي',
    shortAr: 'الأخبار والتقويم',
    descriptionAr: 'تنبيه قبل الأحداث بـ 15/30/60 دقيقة وتنبيه الأخبار الاقتصادية القوية.',
  },
};

const RULE_OPTIONS: Record<
  AlertCategory,
  Array<{ id: AlertRuleType; labelAr: string; needsNumericValue: boolean; unitAr: string }>
> = {
  PRICE: [
    { id: 'ABOVE', labelAr: 'وصول أو تجاوز السعر المستهدف ($)', needsNumericValue: true, unitAr: 'USD' },
    { id: 'BELOW', labelAr: 'هبوط السعر إلى أو دون المستهدف ($)', needsNumericValue: true, unitAr: 'USD' },
    { id: 'PCT_UP', labelAr: 'صعود يومي بنسبة مئوية (%)', needsNumericValue: true, unitAr: '%' },
    { id: 'PCT_DOWN', labelAr: 'هبوط يومي بنسبة مئوية (%)', needsNumericValue: true, unitAr: '%' },
    { id: 'BREAK_SUPPORT', labelAr: 'كسر مستوى دعم محدد ($)', needsNumericValue: true, unitAr: 'USD' },
    { id: 'BREAK_RESISTANCE', labelAr: 'اختراق مستوى مقاومة محدد ($)', needsNumericValue: true, unitAr: 'USD' },
  ],
  ANALYSIS: [
    { id: 'STRONG_BULLISH', labelAr: 'ظهور إشارة صعود قوية (70+ نقطة)', needsNumericValue: false, unitAr: '' },
    { id: 'STRONG_BEARISH', labelAr: 'ظهور إشارة هبوط قوية (70+ نقطة)', needsNumericValue: false, unitAr: '' },
    { id: 'TREND_CHANGE', labelAr: 'تغير الاتجاه العام للذهب', needsNumericValue: false, unitAr: '' },
    { id: 'INDICATOR_CONFLICT', labelAr: 'تعارض ملحوظ بين المؤشرات الفنية', needsNumericValue: false, unitAr: '' },
    { id: 'FORECAST_INVALIDATED', labelAr: 'وصول السعر لنقطة إلغاء التوقع السابق', needsNumericValue: true, unitAr: 'USD' },
  ],
  LOCAL_SANAA: [
    { id: 'LOCAL_ABOVE', labelAr: 'وصول سعر العيار إلى أو أعلى من (YER)', needsNumericValue: true, unitAr: 'YER' },
    { id: 'LOCAL_BELOW', labelAr: 'هبوط سعر العيار إلى أو دون (YER)', needsNumericValue: true, unitAr: 'YER' },
    { id: 'LOCAL_PCT_MOVE', labelAr: 'ارتفاع أو هبوط محلي بنسبة (%)', needsNumericValue: true, unitAr: '%' },
    { id: 'FX_CHANGE', labelAr: 'تغير سعر صرف الدولار في اليمن (YER)', needsNumericValue: true, unitAr: 'YER' },
    { id: 'GAP_CHANGE', labelAr: 'تغير الفجوة بين العالمي والمحلي (%)', needsNumericValue: true, unitAr: '%' },
  ],
  NEWS_CALENDAR: [
    { id: 'HIGH_IMPACT_NEWS', labelAr: 'تنبيه فوري للأخبار الاقتصادية القوية', needsNumericValue: false, unitAr: '' },
    { id: 'CALENDAR_REMINDER', labelAr: 'تذكير عام قبل الأحداث الاقتصادية المهمة', needsNumericValue: false, unitAr: '' },
  ],
};

function resolveLiveSanaaPrice(
  assetKey: string,
  snapshot: CachedMarketSnapshot,
  sanaaDirect?: SanaaDirectMarketPayload | null
): { priceYer: number; sourceLabel: string } | null {
  if (assetKey === ASSET_KEYS.SANAA_GOLD_POUND) {
    const coin = sanaaDirect?.coinReadings.find(
      (c) => c.origin !== 'UNAVAILABLE' && (c.sellYer != null || c.buyYer != null)
    );
    const val = coin?.sellYer ?? coin?.buyYer ?? null;
    if (val != null && val > 0) {
      return { priceYer: val, sourceLabel: coin?.sourceNameAr ?? 'مصادر صنعاء' };
    }
    return null;
  }

  if (assetKey === ASSET_KEYS.FX_USD_YER) {
    const savedFx = snapshot.tables.savedPrices.find(
      (p) => p.assetKey === ASSET_KEYS.FX_USD_YER
    );
    const directFx = sanaaDirect?.fxReadings.find(
      (f) => f.pairCode === 'USD_YER' && (f.sellYer != null || f.buyYer != null)
    );
    const val = savedFx?.spotPrice ?? directFx?.sellYer ?? directFx?.buyYer ?? null;
    if (val != null && val > 0) {
      return {
        priceYer: val,
        sourceLabel: savedFx?.sourceLabel ?? directFx?.sourceNameAr ?? 'صنعاء',
      };
    }
    return null;
  }

  if (assetKey.startsWith('SANAA_K')) {
    const karatNum = Number(assetKey.replace('SANAA_K', ''));
    if (Number.isFinite(karatNum)) {
      const directKarat = sanaaDirect?.karatReadings.find(
        (k) =>
          k.karat === karatNum &&
          k.origin !== 'UNAVAILABLE' &&
          (k.sellYer != null || k.spotYer != null || k.buyYer != null)
      );
      const directVal =
        directKarat?.sellYer ?? directKarat?.spotYer ?? directKarat?.buyYer ?? null;
      if (directVal != null && directVal > 0) {
        return {
          priceYer: directVal,
          sourceLabel: directKarat?.sourceNameAr ?? 'مصادر صنعاء',
        };
      }
    }
  }

  const savedRec = snapshot.tables.savedPrices.find((p) => p.assetKey === assetKey);
  const savedVal =
    savedRec?.sellPrice ?? savedRec?.spotPrice ?? savedRec?.buyPrice ?? null;
  if (savedVal != null && savedVal > 0) {
    return { priceYer: savedVal, sourceLabel: savedRec?.sourceLabel ?? 'اليمن' };
  }
  return null;
}

function evaluateAlertLiveStatus(
  alert: PriceAlertRecord,
  snapshot: CachedMarketSnapshot,
  sanaaDirect?: SanaaDirectMarketPayload | null
): { status: 'TRIGGERED' | 'MONITORING' | 'WAITING_DATA' | 'PAUSED'; labelAr: string } {
  if (!alert.isEnabled) {
    return { status: 'PAUSED', labelAr: 'متوقف مؤقتاً' };
  }

  const rule = alert.ruleType ?? alert.condition;
  const xau = snapshot.tables.savedPrices.find(
    (p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD
  );

  if (
    rule === 'ABOVE' ||
    rule === 'BELOW' ||
    rule === 'BREAK_SUPPORT' ||
    rule === 'BREAK_RESISTANCE'
  ) {
    const current = xau?.spotPrice ?? null;
    if (current == null) {
      return { status: 'WAITING_DATA', labelAr: 'بانتظار سعر عالمي محفوظ' };
    }
    const met =
      rule === 'ABOVE' || rule === 'BREAK_RESISTANCE'
        ? current >= alert.targetPrice
        : current <= alert.targetPrice;
    return met
      ? {
          status: 'TRIGGERED',
          labelAr: `تحقق الشرط وفق آخر سعر (${formatPrice(current, 'USD')})`,
        }
      : {
          status: 'MONITORING',
          labelAr: `قيد المراقبة · الحالي ${formatPrice(current, 'USD')}`,
        };
  }

  if (rule === 'PCT_UP' || rule === 'PCT_DOWN') {
    const pct = xau?.changePercent ?? null;
    if (pct == null) {
      return { status: 'WAITING_DATA', labelAr: 'بانتظار نسبة التغير اليومية' };
    }
    const met =
      rule === 'PCT_UP' ? pct >= alert.targetPrice : pct <= -Math.abs(alert.targetPrice);
    return met
      ? { status: 'TRIGGERED', labelAr: `تحقق شرط النسبة (${pct.toFixed(2)}%)` }
      : { status: 'MONITORING', labelAr: `قيد المراقبة · التغير الحالي ${pct.toFixed(2)}%` };
  }

  if (rule === 'LOCAL_ABOVE' || rule === 'LOCAL_BELOW') {
    const resolved = resolveLiveSanaaPrice(alert.assetKey, snapshot, sanaaDirect);
    if (!resolved) {
      return { status: 'WAITING_DATA', labelAr: 'بانتظار تحديث سعر هذا الصنف في صنعاء' };
    }
    const met =
      rule === 'LOCAL_ABOVE'
        ? resolved.priceYer >= alert.targetPrice
        : resolved.priceYer <= alert.targetPrice;
    return met
      ? {
          status: 'TRIGGERED',
          labelAr: `تحقق الشرط في صنعاء (${formatPrice(resolved.priceYer, 'YER')} · ${resolved.sourceLabel})`,
        }
      : {
          status: 'MONITORING',
          labelAr: `قيد المراقبة · سعر صنعاء ${formatPrice(resolved.priceYer, 'YER')}`,
        };
  }

  if (rule === 'FX_CHANGE') {
    const resolvedFx = resolveLiveSanaaPrice(ASSET_KEYS.FX_USD_YER, snapshot, sanaaDirect);
    if (!resolvedFx) {
      return { status: 'WAITING_DATA', labelAr: 'بانتظار سعر صرف الدولار في صنعاء' };
    }
    const met = resolvedFx.priceYer >= alert.targetPrice;
    return met
      ? { status: 'TRIGGERED', labelAr: `وصل الصرف إلى ${formatPrice(resolvedFx.priceYer, 'YER')}` }
      : { status: 'MONITORING', labelAr: `قيد المراقبة · الصرف الحالي ${formatPrice(resolvedFx.priceYer, 'YER')}` };
  }

  if (rule === 'CALENDAR_REMINDER' && alert.eventTimestampMillis) {
    const leadMs = (alert.leadMinutes ?? 15) * 60 * 1000;
    const now = Date.now();
    if (now >= alert.eventTimestampMillis - leadMs && now <= alert.eventTimestampMillis) {
      return { status: 'TRIGGERED', labelAr: 'اقترب موعد الحدث الاقتصادي الآن' };
    }
    if (now > alert.eventTimestampMillis) {
      return { status: 'MONITORING', labelAr: 'صدر الحدث — تحقق من النتيجة الفعلية' };
    }
    return { status: 'MONITORING', labelAr: `مجدول قبل الحدث بـ ${alert.leadMinutes ?? 15} دقيقة` };
  }

  return { status: 'MONITORING', labelAr: 'مفعّل وقيد المراقبة المستمرة' };
}

export const AlertsSystemView: React.FC<AlertsSystemViewProps> = ({
  snapshot,
  sanaaDirect = null,
  compact,
  onAddAlert,
  onToggleAlert,
  onDeleteAlert,
  onOpenCalendar,
  onToggleManualOffline,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<AlertCategory>('LOCAL_SANAA');
  const [selectedRule, setSelectedRule] = useState<AlertRuleType>('LOCAL_ABOVE');
  const [selectedLocalTarget, setSelectedLocalTarget] = useState<string>('K21');
  const [selectedLeadMinutes, setSelectedLeadMinutes] = useState<15 | 30 | 60>(30);
  const [numericValue, setNumericValue] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<'ALL' | AlertCategory>('ALL');
  const [formError, setFormError] = useState<string | null>(null);

  const currentRuleMeta = useMemo(
    () =>
      RULE_OPTIONS[selectedCategory].find((r) => r.id === selectedRule) ??
      RULE_OPTIONS[selectedCategory][0],
    [selectedCategory, selectedRule]
  );

  const previewLocalAssetKey = useMemo(() => {
    if (selectedRule === 'FX_CHANGE') return ASSET_KEYS.FX_USD_YER;
    if (selectedLocalTarget === 'POUND') return ASSET_KEYS.SANAA_GOLD_POUND;
    return ASSET_KEYS.localSanaaKarat(Number(selectedLocalTarget.replace('K', '')) || 21);
  }, [selectedRule, selectedLocalTarget]);

  const liveSanaaReference = useMemo(
    () =>
      selectedCategory === 'LOCAL_SANAA'
        ? resolveLiveSanaaPrice(previewLocalAssetKey, snapshot, sanaaDirect)
        : null,
    [selectedCategory, previewLocalAssetKey, snapshot, sanaaDirect]
  );

  const handleCategoryChange = (cat: AlertCategory) => {
    setSelectedCategory(cat);
    setSelectedRule(RULE_OPTIONS[cat][0].id);
    setNumericValue('');
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let parsedVal = 0;
    if (currentRuleMeta.needsNumericValue) {
      parsedVal = Number(numericValue);
      if (!Number.isFinite(parsedVal) || parsedVal <= 0) {
        setFormError('يرجى إدخال قيمة رقمية صحيحة أكبر من الصفر.');
        return;
      }
    }

    let assetKey: string = ASSET_KEYS.GLOBAL_XAU_USD;
    let currency: 'USD' | 'YER' = 'USD';
    let condition: 'ABOVE' | 'BELOW' = 'ABOVE';
    let karat: number | null = null;
    let leadMinutes: 15 | 30 | 60 | null = null;

    if (selectedCategory === 'PRICE') {
      assetKey = ASSET_KEYS.GLOBAL_XAU_USD;
      currency = 'USD';
      condition =
        selectedRule === 'BELOW' || selectedRule === 'PCT_DOWN' || selectedRule === 'BREAK_SUPPORT'
          ? 'BELOW'
          : 'ABOVE';
    } else if (selectedCategory === 'LOCAL_SANAA') {
      currency = 'YER';
      if (selectedRule === 'FX_CHANGE') {
        assetKey = ASSET_KEYS.FX_USD_YER;
      } else if (selectedLocalTarget === 'POUND') {
        assetKey = ASSET_KEYS.SANAA_GOLD_POUND;
        karat = 21;
      } else {
        const parsedKarat = Number(selectedLocalTarget.replace('K', '')) || 21;
        assetKey = ASSET_KEYS.localSanaaKarat(parsedKarat);
        karat = parsedKarat;
      }
      condition = selectedRule === 'LOCAL_BELOW' ? 'BELOW' : 'ABOVE';
    } else if (selectedCategory === 'ANALYSIS') {
      assetKey = 'ANALYSIS_XAU_USD';
      currency = 'USD';
      condition = selectedRule === 'STRONG_BEARISH' ? 'BELOW' : 'ABOVE';
    } else {
      assetKey =
        selectedRule === 'HIGH_IMPACT_NEWS' ? 'NEWS_HIGH_IMPACT' : `CAL_GENERAL_${selectedLeadMinutes}M`;
      currency = 'USD';
      if (selectedRule === 'CALENDAR_REMINDER') {
        leadMinutes = selectedLeadMinutes;
        parsedVal = selectedLeadMinutes;
      }
    }

    const localTargetLabel =
      selectedLocalTarget === 'POUND'
        ? 'الجنيه الذهب – صنعاء'
        : `عيار ${selectedLocalTarget.replace('K', '')} – صنعاء`;

    const defaultTitle =
      selectedCategory === 'LOCAL_SANAA' && selectedRule !== 'FX_CHANGE' && selectedRule !== 'GAP_CHANGE'
        ? `${localTargetLabel} · ${currentRuleMeta.labelAr}`
        : selectedRule === 'CALENDAR_REMINDER'
        ? `تذكير قبل الأحداث الاقتصادية المهمة بـ ${selectedLeadMinutes} دقيقة`
        : currentRuleMeta.labelAr;

    onAddAlert({
      assetKey,
      titleAr: customTitle.trim() || defaultTitle,
      condition,
      targetPrice: parsedVal,
      currency,
      category: selectedCategory,
      ruleType: selectedRule,
      karat,
      leadMinutes,
      detailsAr: currentRuleMeta.needsNumericValue
        ? `القيمة المستهدفة: ${parsedVal} ${currentRuleMeta.unitAr}`
        : CATEGORY_META[selectedCategory].descriptionAr,
    });

    setNumericValue('');
    setCustomTitle('');
  };

  const alerts = snapshot.tables.priceAlerts;
  const filteredAlerts = useMemo(() => {
    if (filterCategory === 'ALL') return alerts;
    return alerts.filter((a) => (a.category ?? 'PRICE') === filterCategory);
  }, [alerts, filterCategory]);

  const activeCount = alerts.filter((a) => a.isEnabled).length;
  const triggeredCount = useMemo(
    () =>
      alerts.filter(
        (a) => evaluateAlertLiveStatus(a, snapshot, sanaaDirect).status === 'TRIGGERED'
      ).length,
    [alerts, snapshot, sanaaDirect]
  );

  const renderCategoryIcon = (cat: AlertCategory) => {
    switch (cat) {
      case 'PRICE':
        return <Scale className="w-4 h-4" />;
      case 'ANALYSIS':
        return <LineChart className="w-4 h-4" />;
      case 'LOCAL_SANAA':
        return <Coins className="w-4 h-4" />;
      default:
        return <CalendarClock className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Overview Header */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                نظام التنبيهات المتكامل
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                أنشئ تنبيهات مخصصة للأسعار العالمية، إشارات التحليل الذكي، الذهب المحلي في اليمن بكل عياراته، والأخبار والتقويم الاقتصادي — محفوظة محلياً دون أي تنبيهات وهمية مسبقة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
            <span>جدولة من التقويم الاقتصادي</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027]">
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">إجمالي التنبيهات</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {alerts.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">قيد المراقبة</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {activeCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">متحققة وفق آخر سعر</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {triggeredCount}
            </p>
          </div>
        </div>
      </div>

      {/* Create New Alert Builder */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2">
          <BellPlus className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37]" />
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            إنشاء تنبيه جديد
          </h3>
        </div>

        {/* 4 Category Tabs */}
        <div
          className={`grid gap-2.5 ${
            compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {(['PRICE', 'ANALYSIS', 'LOCAL_SANAA', 'NEWS_CALENDAR'] as AlertCategory[]).map(
            (cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B]'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#3F3D37] dark:text-[#D4D2CB] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {renderCategoryIcon(cat)}
                    <span className="truncate">{CATEGORY_META[cat].shortAr}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#5D5A52] dark:text-[#A5A29B] line-clamp-2">
                    {CATEGORY_META[cat].descriptionAr}
                  </p>
                </button>
              );
            }
          )}
        </div>

        <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {/* Rule Type Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="alert-rule-select"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              نوع التنبيه
            </label>
            <select
              id="alert-rule-select"
              value={selectedRule}
              onChange={(e) => setSelectedRule(e.target.value as AlertRuleType)}
              className="w-full h-11 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-sm text-[#141416] dark:text-[#F4F2ED]"
            >
              {RULE_OPTIONS[selectedCategory].map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </div>

          {/* Local Sana'a Karat / Gold Pound Picker when relevant */}
          {selectedCategory === 'LOCAL_SANAA' &&
            selectedRule !== 'FX_CHANGE' &&
            selectedRule !== 'GAP_CHANGE' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="alert-karat-select"
                  className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
                >
                  الصنف المستهدف في صنعاء
                </label>
                <select
                  id="alert-karat-select"
                  value={selectedLocalTarget}
                  onChange={(e) => setSelectedLocalTarget(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-sm text-[#141416] dark:text-[#F4F2ED]"
                >
                  <option value="POUND">الجنيه الذهب – صنعاء</option>
                  {KARAT_OPTIONS.map((k) => (
                    <option key={k.karat} value={`K${k.karat}`}>
                      ذهب {k.labelAr} – صنعاء
                    </option>
                  ))}
                </select>
                {liveSanaaReference && (
                  <p className="text-[11px] font-medium text-[#9A7418] dark:text-[#D4AF37]">
                    السعر الحالي في صنعاء: {formatPrice(liveSanaaReference.priceYer, 'YER')} ({liveSanaaReference.sourceLabel})
                  </p>
                )}
              </div>
            )}

          {/* Calendar Lead Time Picker when relevant */}
          {selectedCategory === 'NEWS_CALENDAR' && selectedRule === 'CALENDAR_REMINDER' && (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
                التوقيت قبل الحدث
              </span>
              <div className="grid grid-cols-3 gap-2">
                {([15, 30, 60] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedLeadMinutes(m)}
                    className={`h-11 rounded-xl border text-xs font-semibold cursor-pointer ${
                      selectedLeadMinutes === m
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B]'
                        : 'border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED]'
                    }`}
                  >
                    قبل {m} دقيقة
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Numeric Threshold Input */}
          {currentRuleMeta.needsNumericValue && (
            <div className="space-y-1.5">
              <label
                htmlFor="alert-numeric-input"
                className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
              >
                القيمة المستهدفة ({currentRuleMeta.unitAr})
              </label>
              <input
                id="alert-numeric-input"
                type="number"
                step="any"
                min="0"
                value={numericValue}
                onChange={(e) => setNumericValue(e.target.value)}
                placeholder={
                  currentRuleMeta.unitAr === 'YER'
                    ? 'مثال: 48500'
                    : currentRuleMeta.unitAr === '%'
                    ? 'مثال: 1.5'
                    : 'مثال: 3100'
                }
                className="w-full h-11 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-sm tabular-nums text-[#141416] dark:text-[#F4F2ED]"
              />
            </div>
          )}

          {/* Optional Custom Note */}
          <div className="space-y-1.5">
            <label
              htmlFor="alert-title-input"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              عنوان مخصص للتنبيه (اختياري)
            </label>
            <input
              id="alert-title-input"
              type="text"
              maxLength={120}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="مثال: مراقبة اختراق المقاومة الأسبوعية"
              className="w-full h-11 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-sm text-[#141416] dark:text-[#F4F2ED]"
            />
          </div>
        </div>

        {formError && (
          <p className="text-xs font-medium text-[#B91C1C] dark:text-[#EF4444]">
            {formError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] flex items-center gap-2 cursor-pointer"
          >
            <BellPlus className="w-4 h-4" />
            <span>حفظ التنبيه في قاعدة البيانات</span>
          </button>
        </div>
      </form>

      {/* Saved Alerts List */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            التنبيهات المحفوظة ({filteredAlerts.length})
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'PRICE', label: 'الأسعار' },
                { id: 'ANALYSIS', label: 'التحليل' },
                { id: 'LOCAL_SANAA', label: 'صنعاء' },
                { id: 'NEWS_CALENDAR', label: 'الأخبار والتقويم' },
              ] as Array<{ id: 'ALL' | AlertCategory; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterCategory === tab.id
                    ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="py-8 text-center space-y-2 border-t border-[#EFE9DC] dark:border-[#202027]">
            <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
              لا توجد تنبيهات مضافة بعد
            </p>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              أضف تنبيهك الأول لأسعار صنعاء أو العالمي من النموذج أعلاه أو من شاشة التقويم الاقتصادي.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] border-t border-[#EFE9DC] dark:border-[#202027]">
            {filteredAlerts.map((alert) => {
              const cat: AlertCategory = alert.category ?? 'PRICE';
              const evalState = evaluateAlertLiveStatus(alert, snapshot, sanaaDirect);
              const statusColor =
                evalState.status === 'TRIGGERED'
                  ? 'text-[#15803D] dark:text-[#22C55E]'
                  : evalState.status === 'WAITING_DATA'
                  ? 'text-[#92620A] dark:text-[#EAB308]'
                  : evalState.status === 'PAUSED'
                  ? 'text-[#71717A]'
                  : 'text-[#9A7418] dark:text-[#D4AF37]';

              return (
                <div
                  key={alert.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                        {CATEGORY_META[cat].shortAr}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold inline-flex items-center gap-1 ${statusColor}`}>
                        {evalState.status === 'TRIGGERED' && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {evalState.labelAr}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {alert.titleAr}
                    </p>

                    {alert.detailsAr && (
                      <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                        {alert.detailsAr}
                      </p>
                    )}

                    <p className="text-[11px] text-[#71717A]">
                      أُنشئ في: {formatArabicTimestamp(alert.createdAtMillis)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleAlert(alert.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                        alert.isEnabled
                          ? 'border-[#D4AF37]/50 text-[#9A7418] dark:text-[#F3D06B]'
                          : 'border-[#E2DACA] dark:border-[#25252D] text-[#71717A]'
                      }`}
                    >
                      {alert.isEnabled ? (
                        <>
                          <Bell className="w-3.5 h-3.5" />
                          <span>مفعّل</span>
                        </>
                      ) : (
                        <>
                          <BellOff className="w-3.5 h-3.5" />
                          <span>متوقف</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteAlert(alert.id)}
                      aria-label="حذف التنبيه"
                      className="p-2 rounded-lg border border-[#E2DACA] dark:border-[#25252D] text-[#B91C1C] dark:text-[#EF4444] hover:bg-[#FAF8F4] dark:hover:bg-[#1B1B22] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

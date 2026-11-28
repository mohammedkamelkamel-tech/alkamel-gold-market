import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CalendarClock,
  Check,
  RefreshCw,
} from 'lucide-react';
import type {
  CachedMarketSnapshot,
  CreatePriceAlertInput,
} from '../services/localCacheStore';
import {
  fetchEconomicCalendar,
  loadCachedCalendar,
  type EconomicCalendarEvent,
  type EconomicCalendarPayload,
} from '../services/marketApiClient';
import { formatArabicTimestamp } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface EconomicCalendarViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onScheduleCalendarAlert: (input: CreatePriceAlertInput) => void;
  onOpenAlerts: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

type ImportanceFilter = 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW';
type CountryFilter = 'ALL' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CNY';

function formatEventDateAr(timestampMillis: number): { dateAr: string; timeAr: string } {
  try {
    const dt = new Date(timestampMillis);
    const dateAr = new Intl.DateTimeFormat('ar-YE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(dt);
    const timeAr = new Intl.DateTimeFormat('ar-YE', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
    return { dateAr, timeAr };
  } catch {
    return { dateAr: '—', timeAr: '—' };
  }
}

export const EconomicCalendarView: React.FC<EconomicCalendarViewProps> = ({
  snapshot,
  compact,
  onScheduleCalendarAlert,
  onOpenAlerts,
  onToggleManualOffline,
}) => {
  const [payload, setPayload] = useState<EconomicCalendarPayload | null>(() =>
    loadCachedCalendar()
  );
  const [importanceFilter, setImportanceFilter] = useState<ImportanceFilter>('ALL');
  const [countryFilter, setCountryFilter] = useState<CountryFilter>('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);
  const [noticeAr, setNoticeAr] = useState<string | null>(null);

  const loadCalendar = useCallback(
    async (forceLive: boolean) => {
      const cached = loadCachedCalendar();
      if (cached) setPayload(cached);

      if (snapshot.isEffectivelyOffline) {
        setErrorAr(
          cached
            ? 'وضع عدم الاتصال نشط — يُعرض آخر تقويم اقتصادي مخزن محلياً.'
            : 'وضع عدم الاتصال نشط ولا يوجد تقويم اقتصادي محفوظ محلياً بعد.'
        );
        return;
      }

      if (!forceLive && cached && Date.now() - cached.fetchedAtMillis < 10 * 60 * 1000) {
        setErrorAr(null);
        return;
      }

      setIsLoading(true);
      setErrorAr(null);
      try {
        const res = await fetchEconomicCalendar();
        if (res.ok) {
          setPayload(res.data);
        } else {
          setErrorAr(res.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    loadCalendar(false);
  }, [loadCalendar]);

  const scheduledAlertKeys = useMemo(() => {
    const map = new Map<string, 15 | 30 | 60>();
    for (const alert of snapshot.tables.priceAlerts) {
      if (
        alert.category === 'NEWS_CALENDAR' &&
        alert.ruleType === 'CALENDAR_REMINDER' &&
        alert.isEnabled &&
        alert.leadMinutes
      ) {
        map.set(alert.assetKey, alert.leadMinutes);
      }
    }
    return map;
  }, [snapshot.tables.priceAlerts]);

  const filteredEvents = useMemo(() => {
    const events = payload?.events ?? [];
    return events.filter((ev) => {
      if (importanceFilter !== 'ALL' && ev.importance !== importanceFilter) return false;
      if (countryFilter !== 'ALL' && ev.countryCode !== countryFilter) return false;
      return true;
    });
  }, [payload, importanceFilter, countryFilter]);

  const stats = useMemo(() => {
    const events = payload?.events ?? [];
    const now = Date.now();
    return {
      total: events.length,
      high: events.filter((e) => e.importance === 'HIGH').length,
      upcoming: events.filter((e) => e.timestampMillis > now).length,
      reminders: scheduledAlertKeys.size,
    };
  }, [payload, scheduledAlertKeys]);

  const handleSetReminder = (event: EconomicCalendarEvent, leadMinutes: 15 | 30 | 60) => {
    const { dateAr, timeAr } = formatEventDateAr(event.timestampMillis);
    onScheduleCalendarAlert({
      assetKey: `CAL_${event.id}`,
      titleAr: `قبل ${leadMinutes} د: ${event.titleAr} (${event.countryNameAr})`,
      condition: 'ABOVE',
      targetPrice: leadMinutes,
      currency: 'USD',
      category: 'NEWS_CALENDAR',
      ruleType: 'CALENDAR_REMINDER',
      leadMinutes,
      eventTimestampMillis: event.timestampMillis,
      detailsAr: `موعد الحدث: ${dateAr} · ${timeAr} — الأهمية: ${event.importanceLabelAr}. ${event.goldImpactAr}`,
    });
    setNoticeAr(
      `تم ضبط تنبيه قبل ${leadMinutes} دقيقة لحدث «${event.titleAr}» وحفظه في نظام التنبيهات.`
    );
    window.setTimeout(() => setNoticeAr(null), 4000);
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Calendar Header & Filters */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                التقويم الاقتصادي العالمي
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                مواعيد البيانات الاقتصادية المؤثرة على الذهب (التضخم، الفائدة، الوظائف، الناتج المحلي) مع المتوقع والسابق والفعلي فور صدوره وإمكانية ضبط تنبيه قبل الحدث بـ 15 أو 30 أو 60 دقيقة.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadCalendar(true)}
              disabled={isLoading || snapshot.isEffectivelyOffline}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'جارٍ التحديث...' : 'تحديث التقويم'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAlerts}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
              <span>تنبيهاتي ({stats.reminders})</span>
            </button>
          </div>
        </div>

        {/* Metrics */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الأحداث المسجلة</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {stats.total}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أحداث عالية الأهمية</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
              {stats.high}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أحداث قادمة</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {stats.upcoming}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">تنبيهات التقويم المفعّلة</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {stats.reminders}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">الأهمية:</span>
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'HIGH', label: 'مرتفع' },
                { id: 'MEDIUM', label: 'متوسط' },
                { id: 'LOW', label: 'منخفض' },
              ] as Array<{ id: ImportanceFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setImportanceFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  importanceFilter === opt.id
                    ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">الدولة / العملة:</span>
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'USD', label: 'أمريكا' },
                { id: 'EUR', label: 'أوروبا' },
                { id: 'GBP', label: 'بريطانيا' },
                { id: 'JPY', label: 'اليابان' },
                { id: 'CNY', label: 'الصين' },
              ] as Array<{ id: CountryFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCountryFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  countryFilter === opt.id
                    ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {payload && (
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            المصدر: {payload.sourceNameAr} · آخر تحديث:{' '}
            {formatArabicTimestamp(payload.fetchedAtMillis)}
          </p>
        )}

        {noticeAr && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            {noticeAr}
          </div>
        )}

        {errorAr && (
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 px-4 py-2.5 text-xs text-[#92620A] dark:text-[#FACC15]">
            {errorAr}
          </div>
        )}
      </div>

      {/* Events List */}
      {isLoading && !payload ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-8 text-center text-sm text-[#5D5A52] dark:text-[#A5A29B]">
          جارٍ تحميل جدول الأحداث الاقتصادية الحقيقية...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
            لا توجد أحداث اقتصادية مطابقة للتصفية الحالية
          </p>
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            يعرض التقويم الأحداث الفعلية القادمة والحديثة فقط دون أي بيانات مصطنعة.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((ev) => {
            const { dateAr, timeAr } = formatEventDateAr(ev.timestampMillis);
            const isPast = ev.timestampMillis < Date.now();
            const existingLead = scheduledAlertKeys.get(`CAL_${ev.id}`);

            const importanceTextColor =
              ev.importance === 'HIGH'
                ? 'text-[#B91C1C] dark:text-[#EF4444]'
                : ev.importance === 'MEDIUM'
                ? 'text-[#92620A] dark:text-[#EAB308]'
                : 'text-[#5D5A52] dark:text-[#A5A29B]';

            return (
              <div
                key={ev.id}
                className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                        {ev.countryNameAr} ({ev.countryCode})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-[#5D5A52] dark:text-[#A5A29B]">
                        {dateAr} · {timeAr}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${importanceTextColor}`}>
                        الأهمية: {ev.importanceLabelAr}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {ev.titleAr}
                    </h3>
                    {ev.titleAr !== ev.title && (
                      <p className="text-xs text-[#5D5A52] dark:text-[#8E8B82]" dir="ltr">
                        {ev.title}
                      </p>
                    )}
                  </div>

                  {/* Alert Before Event: 15 / 30 / 60 min */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {isPast ? (
                      <span className="text-xs text-[#5D5A52] dark:text-[#8E8B82]">
                        انقضى موعد الحدث
                      </span>
                    ) : (
                      <>
                        <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B] ml-1">
                          تنبيه قبل:
                        </span>
                        {([15, 30, 60] as const).map((mins) => {
                          const isSelected = existingLead === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => handleSetReminder(ev, mins)}
                              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                                isSelected
                                  ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B] font-semibold'
                                  : 'border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:border-[#D4AF37]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                              <span>{mins} د</span>
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                </div>

                {/* Forecast / Previous / Actual Data Grid */}
                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">المتوقع</p>
                    <p
                      className="mt-1 text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]"
                      dir="ltr"
                    >
                      {ev.forecast ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">السابق</p>
                    <p
                      className="mt-1 text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]"
                      dir="ltr"
                    >
                      {ev.previous ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الفعلي</p>
                    <p
                      className={`mt-1 text-sm font-bold tabular-nums ${
                        ev.actual
                          ? 'text-[#9A7418] dark:text-[#F3D06B]'
                          : 'text-[#5D5A52] dark:text-[#8E8B82]'
                      }`}
                    >
                      {ev.actual ?? 'بانتظار الصدور'}
                    </p>
                  </div>
                </div>

                {/* Expected Impact on Gold */}
                <p className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                  <span className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                    التأثير المحتمل على الذهب:{' '}
                  </span>
                  {ev.goldImpactAr}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

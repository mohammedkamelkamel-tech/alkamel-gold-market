import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Coins,
  ExternalLink,
  Info,
  Newspaper,
  RefreshCw,
  Store,
} from 'lucide-react';
import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
} from '../services/localCacheStore';
import {
  fetchSanaaDirectMarket,
  loadCachedSanaaDirect,
  type SanaaDirectMarketPayload,
  type SanaaDirectOrigin,
} from '../services/marketApiClient';
import {
  findPriceByKey,
  formatArabicTimestamp,
  formatNumeric,
} from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface SanaaDirectViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  sanaaDirect?: SanaaDirectMarketPayload | null;
  isSyncingSanaa?: boolean;
  sanaaSyncError?: string | null;
  onRefreshSanaaDirect?: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

const ORIGIN_META: Record<
  SanaaDirectOrigin,
  { labelAr: string; textClass: string }
> = {
  DIRECT_LOCAL_SOURCE: {
    labelAr: 'مستخرج مباشرة من مصدر محلي',
    textClass: 'text-[#15803D] dark:text-[#22C55E]',
  },
  ESTIMATED_COMPUTED: {
    labelAr: 'محسوب تقديرياً من بيانات السوق',
    textClass: 'text-[#B45309] dark:text-[#F59E0B]',
  },
  CACHED_OFFLINE: {
    labelAr: 'محفوظ مسبقاً (بدون إنترنت)',
    textClass: 'text-[#B45309] dark:text-[#F59E0B]',
  },
  UNAVAILABLE: {
    labelAr: 'غير متوفر حالياً من مصدر مؤكد',
    textClass: 'text-[#52525B] dark:text-[#A1A1AA]',
  },
};

export const SanaaDirectView: React.FC<SanaaDirectViewProps> = ({
  snapshot,
  compact,
  sanaaDirect,
  isSyncingSanaa,
  sanaaSyncError,
  onRefreshSanaaDirect,
  onToggleManualOffline,
}) => {
  const [localData, setLocalData] = useState<SanaaDirectMarketPayload | null>(() =>
    loadCachedSanaaDirect()
  );
  const [localRefreshing, setLocalRefreshing] = useState(false);
  const [localErrorAr, setLocalErrorAr] = useState<string | null>(null);

  const isControlled = onRefreshSanaaDirect !== undefined;
  const data = isControlled ? (sanaaDirect ?? null) : localData;
  const isRefreshing = isControlled ? Boolean(isSyncingSanaa) : localRefreshing;
  const errorAr = isControlled ? (sanaaSyncError ?? null) : localErrorAr;

  const isOffline = snapshot.isEffectivelyOffline;
  const globalOunceUsd =
    findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD)?.spotPrice ?? null;
  const savedFxYer =
    findPriceByKey(snapshot, ASSET_KEYS.FX_USD_YER)?.spotPrice ?? null;

  const handleRefreshDirect = async () => {
    if (onRefreshSanaaDirect) {
      onRefreshSanaaDirect();
      return;
    }
    if (isOffline) {
      setLocalErrorAr(
        'وضع عدم الاتصال نشط — يعرض قسم صنعاء آخر قراءة تم حفظها محلياً على جهازك.'
      );
      return;
    }
    setLocalRefreshing(true);
    setLocalErrorAr(null);
    try {
      const previous = loadCachedSanaaDirect();
      const result = await fetchSanaaDirectMarket(globalOunceUsd, savedFxYer);
      if (result.ok) {
        const fresh = result.data;
        const freshHasDirect =
          fresh.coinReadings.length > 0 ||
          fresh.karatReadings.some((k) => k.origin === 'DIRECT_LOCAL_SOURCE');
        const prevHasDirect =
          previous !== null &&
          (previous.coinReadings.length > 0 ||
            previous.karatReadings.some(
              (k) => k.origin === 'DIRECT_LOCAL_SOURCE'
            ));

        if (!freshHasDirect && prevHasDirect && previous) {
          setLocalData({
            ...previous,
            overallStatusAr: `تعذر سحب أسعار جديدة حالياً — تُعرض آخر بيانات محفوظة محلياً من ${previous.primarySourceNameAr}`,
            sourceStatuses: fresh.sourceStatuses,
          });
          setLocalErrorAr(
            'تعذر تحديث الأسعار من المصادر حالياً — تُعرض آخر قراءة محفوظة محلياً دون اختلاق أي أرقام.'
          );
        } else {
          setLocalData(fresh);
        }
      } else {
        setLocalErrorAr(result.errorAr);
      }
    } finally {
      setLocalRefreshing(false);
    }
  };

  useEffect(() => {
    const cached = isControlled ? sanaaDirect : loadCachedSanaaDirect();
    const hasBoqash =
      cached?.sourceStatuses.some((s) => s.sourceUrl.includes('boqash.com')) ??
      false;
    const isStale =
      !cached?.fetchedAtMillis ||
      Date.now() - cached.fetchedAtMillis >= 15 * 60 * 1000;
    if (!isOffline && !isRefreshing && (!cached || !hasBoqash || isStale)) {
      void handleRefreshDirect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline]);

  const resolveOrigin = (origin: SanaaDirectOrigin): SanaaDirectOrigin => {
    if (isOffline && origin !== 'UNAVAILABLE') return 'CACHED_OFFLINE';
    return origin;
  };

  const featuredKarats = (data?.karatReadings ?? [])
    .filter((k) => [21, 24, 18].includes(k.karat))
    .sort((a, b) => {
      if (a.origin === 'DIRECT_LOCAL_SOURCE' && b.origin !== 'DIRECT_LOCAL_SOURCE')
        return -1;
      if (b.origin === 'DIRECT_LOCAL_SOURCE' && a.origin !== 'DIRECT_LOCAL_SOURCE')
        return 1;
      const order = [21, 24, 18];
      return order.indexOf(a.karat) - order.indexOf(b.karat);
    });
  const secondaryKarats = (data?.karatReadings ?? []).filter((k) =>
    [22, 14, 12].includes(k.karat)
  );

  const renderTransparencyFooter = (
    sourceNameAr: string,
    updatedAtMillis: number | null,
    origin: SanaaDirectOrigin
  ) => {
    const displayed = resolveOrigin(origin);
    const meta = ORIGIN_META[displayed];
    return (
      <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1 text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
        <p className="truncate">
          <span className="font-semibold text-[#141416] dark:text-[#E4E4E7]">
            المصدر:{' '}
          </span>
          {sourceNameAr}
        </p>
        <p>
          <span className="font-semibold text-[#141416] dark:text-[#E4E4E7]">
            آخر تحديث:{' '}
          </span>
          {formatArabicTimestamp(updatedAtMillis)}
        </p>
        <p className={`font-semibold ${meta.textClass}`}>
          حالة البيانات: {meta.labelAr}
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

      {/* Header + Auto-Fetch Summary + Instant Refresh */}
      <div className="rounded-2xl border border-[#D4AF37]/45 bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                سوق صنعاء – جلب تلقائي مباشر
              </h2>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                جلب تلقائي مباشر من موقع boqash.com ورابط قناة واتساب (مجوهرات الحاشدي) دون أي إدخال أو لصق يدوي.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshDirect()}
            disabled={isRefreshing || isOffline}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {isOffline ? (
              <CloudOff className="w-4 h-4" />
            ) : (
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
              />
            )}
            <span>
              {isRefreshing
                ? 'جاري الجلب من boqash.com وقناة واتساب...'
                : isOffline
                ? 'وضع عدم الاتصال (محفوظ مسبقاً)'
                : 'تحديث الآن'}
            </span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] space-y-1 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
          <p>
            <strong className="text-[#141416] dark:text-[#F4F2ED]">
              المصدر الرئيسي:{' '}
            </strong>
            {data?.primarySourceNameAr ?? 'boqash.com + قناة واتساب'}
          </p>
          <p>
            <strong className="text-[#141416] dark:text-[#F4F2ED]">
              وقت آخر تحديث:{' '}
            </strong>
            {formatArabicTimestamp(data?.fetchedAtMillis ?? null)}
          </p>
          <p className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
            {isOffline && data
              ? 'حالة البيانات: محفوظ مسبقاً (بدون إنترنت) — يعرض آخر قراءة محفوظة محلياً.'
              : isRefreshing && !data
              ? 'جاري الجلب التلقائي المباشر من boqash.com وقناة واتساب...'
              : data?.overallStatusAr ??
                'جاري تهيئة الجلب التلقائي من مصادر صنعاء...'}
          </p>
        </div>

        {errorAr && (
          <div className="rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] dark:bg-[#231B0B] px-3.5 py-2.5 text-xs text-[#92400E] dark:text-[#FCD34D] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorAr}</span>
          </div>
        )}
      </div>

      {/* Live Status of the Two Direct Sources (boqash.com + WhatsApp Channel) */}
      {data && data.sourceStatuses.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#9A7418] dark:text-[#D4AF37]">
            <Info className="w-4 h-4" />
            <h3 className="text-sm font-bold">
              حالة المصدرين المباشرين (boqash.com · قناة واتساب)
            </h3>
          </div>
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] divide-y divide-[#EFE9DC] dark:divide-[#202027]">
            {data.sourceStatuses.map((st) => (
              <div key={st.sourceUrl} className="p-4 flex items-start gap-3">
                {st.reached ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#22C55E] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#71717A] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {st.sourceNameAr} · {st.categoryAr}
                    </p>
                    <a
                      href={st.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#9A7418] dark:text-[#D4AF37] shrink-0"
                      aria-label="فتح الرابط"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                    {st.extractedSummaryAr}
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    وقت الفحص: {formatArabicTimestamp(st.checkedAtMillis)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Gold Pound in Sana'a */}
      {data && data.coinReadings.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#9A7418] dark:text-[#D4AF37]">
            الجنيه الذهب – صنعاء
          </h3>
          <div className="grid grid-cols-1 gap-4">
            {data.coinReadings.map((coin) => (
              <div
                key={coin.titleAr}
                className="rounded-2xl border border-[#D4AF37]/50 bg-white dark:bg-[#111114] p-5 space-y-3"
              >
                <p className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                  {coin.titleAr}
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#5D5A52] dark:text-[#A5A29B]">شراء</span>
                    <p className="mt-0.5 text-lg font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                      {coin.buyYer !== null
                        ? `${formatNumeric(coin.buyYer, 0)} ر.ي`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#5D5A52] dark:text-[#A5A29B]">بيع</span>
                    <p className="mt-0.5 text-lg font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                      {coin.sellYer !== null
                        ? `${formatNumeric(coin.sellYer, 0)} ر.ي`
                        : '—'}
                    </p>
                  </div>
                </div>
                {renderTransparencyFooter(
                  coin.sourceNameAr,
                  coin.updatedAtMillis,
                  coin.origin
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Featured Gold Karats in Sana'a (21, 24, 18) */}
      {featuredKarats.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#9A7418] dark:text-[#D4AF37]">
            عيارات الذهب الرئيسية في صنعاء (21 · 24 · 18)
          </h3>
          <div
            className={`grid gap-4 ${
              compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {featuredKarats.map((item) => {
              const primaryPrice =
                item.sellYer ?? item.spotYer ?? item.buyYer ?? null;
              return (
                <div
                  key={item.karat}
                  className="rounded-2xl border border-[#D4AF37]/50 bg-white dark:bg-[#111114] p-5 space-y-3"
                >
                  <p className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                    {item.labelAr}
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                    {primaryPrice !== null
                      ? `${formatNumeric(primaryPrice, 0)} ر.ي`
                      : 'غير متوفر حالياً'}
                  </p>
                  {(item.buyYer !== null || item.sellYer !== null) && (
                    <div className="flex items-center gap-4 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      <span>
                        الشراء:{' '}
                        {item.buyYer !== null
                          ? `${formatNumeric(item.buyYer, 0)} ر.ي`
                          : '—'}
                      </span>
                      <span>
                        البيع:{' '}
                        {item.sellYer !== null
                          ? `${formatNumeric(item.sellYer, 0)} ر.ي`
                          : '—'}
                      </span>
                    </div>
                  )}
                  {renderTransparencyFooter(
                    item.sourceNameAr,
                    item.updatedAtMillis,
                    item.origin
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Secondary Karats in Sana'a */}
      {secondaryKarats.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
            بقية العيارات في صنعاء (22 · 14 · 12)
          </h3>
          <div
            className={`grid gap-4 ${
              compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
            }`}
          >
            {secondaryKarats.map((item) => {
              const primaryPrice =
                item.sellYer ?? item.spotYer ?? item.buyYer ?? null;
              return (
                <div
                  key={item.karat}
                  className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-3"
                >
                  <p className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                    {item.labelAr}
                  </p>
                  <p className="text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                    {primaryPrice !== null
                      ? `${formatNumeric(primaryPrice, 0)} ر.ي`
                      : 'غير متوفر حالياً'}
                  </p>
                  {(item.buyYer !== null || item.sellYer !== null) && (
                    <div className="flex items-center gap-4 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      <span>
                        الشراء:{' '}
                        {item.buyYer !== null
                          ? `${formatNumeric(item.buyYer, 0)} ر.ي`
                          : '—'}
                      </span>
                      <span>
                        البيع:{' '}
                        {item.sellYer !== null
                          ? `${formatNumeric(item.sellYer, 0)} ر.ي`
                          : '—'}
                      </span>
                    </div>
                  )}
                  {renderTransparencyFooter(
                    item.sourceNameAr,
                    item.updatedAtMillis,
                    item.origin
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Direct Exchange Rates if published in WhatsApp channel */}
      {data && data.fxReadings.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#9A7418] dark:text-[#D4AF37]">
            <Coins className="w-4 h-4" />
            <h3 className="text-sm font-bold">أسعار الصرف المستخرجة من المصدر</h3>
          </div>
          <div
            className={`grid gap-4 ${
              compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
            }`}
          >
            {data.fxReadings.map((fx) => {
              const displayed = resolveOrigin(fx.origin);
              return (
                <div
                  key={fx.pairCode}
                  className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {fx.labelAr}
                    </p>
                    <span
                      className={`text-[11px] font-semibold ${ORIGIN_META[displayed].textClass}`}
                    >
                      {ORIGIN_META[displayed].labelAr}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                        سعر الشراء
                      </span>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
                        {fx.buyYer !== null
                          ? `${formatNumeric(fx.buyYer, 1)} ر.ي`
                          : 'غير منشور'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                        سعر البيع
                      </span>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                        {fx.sellYer !== null
                          ? `${formatNumeric(fx.sellYer, 1)} ر.ي`
                          : 'غير منشور'}
                      </p>
                    </div>
                  </div>

                  {renderTransparencyFooter(
                    fx.sourceNameAr,
                    fx.updatedAtMillis,
                    fx.origin
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Published Texts & Latest Daily History from boqash.com and WhatsApp Channel */}
      {data && data.bulletins.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[#9A7418] dark:text-[#D4AF37]">
            <Newspaper className="w-4 h-4" />
            <h3 className="text-sm font-bold">
              المنشورات وأحدث نشرات boqash.com وقناة واتساب
            </h3>
          </div>
          <div className="space-y-3">
            {data.bulletins.map((b, idx) => (
              <div
                key={`${b.titleAr}-${idx}`}
                className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                    {b.titleAr}
                  </p>
                  {b.sourceUrl && (
                    <a
                      href={b.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#9A7418] dark:text-[#D4AF37] shrink-0"
                      aria-label="فتح المصدر"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
                {b.snippetAr && b.snippetAr !== b.titleAr && (
                  <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                    {b.snippetAr}
                  </p>
                )}
                {renderTransparencyFooter(
                  b.sourceNameAr,
                  b.fetchedAtMillis,
                  isOffline ? 'CACHED_OFFLINE' : 'DIRECT_LOCAL_SOURCE'
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

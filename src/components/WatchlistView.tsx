import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  BellPlus,
  Bookmark,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  AddWatchlistItemInput,
  CachedMarketSnapshot,
  CreatePriceAlertInput,
} from '../services/localCacheStore';
import {
  fetchWatchlistQuotes,
  loadCachedWatchlistQuotes,
  WATCHLIST_ASSET_CATALOG,
  type WatchlistLiveQuote,
  type WatchlistQuotesPayload,
} from '../services/marketApiClient';
import { formatArabicTimestamp, formatNumeric } from '../domain/marketEngine';

function formatPrice(value: number, currency: 'USD' | 'YER'): string {
  return currency === 'YER'
    ? `${formatNumeric(value, 0)} ر.ي`
    : `$${formatNumeric(value, 2)}`;
}
import { OfflineStatusStrip } from './HomeStageTwoView';

interface WatchlistViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onAddWatchlistItem: (input: AddWatchlistItemInput) => void;
  onRemoveWatchlistItem: (assetKey: string) => void;
  onReorderWatchlistItem: (assetKey: string, direction: 'UP' | 'DOWN') => void;
  onAddAlert: (input: CreatePriceAlertInput) => void;
  onOpenAlerts: () => void;
  onOpenRecordQuote: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

const MiniSparkline: React.FC<{ points: number[]; positive: boolean }> = ({
  points,
  positive,
}) => {
  if (points.length < 2) {
    return (
      <span className="text-xs text-[#8C877C] dark:text-[#71717A] tabular-nums">
        —
      </span>
    );
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const width = 92;
  const height = 28;
  const coords = points
    .map((val, idx) => {
      const x = (idx / (points.length - 1)) * width;
      const y = height - 3 - ((val - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-label="رسم مصغر لحركة السعر"
    >
      <polyline
        fill="none"
        stroke={positive ? '#22C55E' : '#EF4444'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
};

export const WatchlistView: React.FC<WatchlistViewProps> = ({
  snapshot,
  compact,
  onAddWatchlistItem,
  onRemoveWatchlistItem,
  onReorderWatchlistItem,
  onAddAlert,
  onOpenAlerts,
  onOpenRecordQuote,
  onToggleManualOffline,
}) => {
  const [quotesPayload, setQuotesPayload] = useState<WatchlistQuotesPayload | null>(() =>
    loadCachedWatchlistQuotes()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);
  const [quickAlertFeedback, setQuickAlertFeedback] = useState<string | null>(null);

  const orderedItems = useMemo(
    () =>
      [...snapshot.tables.watchlistItems].sort(
        (a, b) => (a.orderIndex ?? a.pinnedAtMillis) - (b.orderIndex ?? b.pinnedAtMillis)
      ),
    [snapshot.tables.watchlistItems]
  );

  const remoteSymbols = useMemo(() => {
    const syms: string[] = [];
    for (const item of orderedItems) {
      const catalogEntry = WATCHLIST_ASSET_CATALOG.find((c) => c.assetKey === item.assetKey);
      const sym = item.symbol ?? catalogEntry?.symbol ?? null;
      if (sym && !syms.includes(sym)) syms.push(sym);
    }
    return syms;
  }, [orderedItems]);

  const refreshQuotes = useCallback(
    async (forceLive: boolean) => {
      if (remoteSymbols.length === 0) return;

      const cached = loadCachedWatchlistQuotes();
      if (cached) setQuotesPayload(cached);

      if (snapshot.isEffectivelyOffline) {
        setErrorAr('وضع عدم الاتصال نشط — تُعرض آخر أسعار المتابعة المخزنة محلياً.');
        return;
      }

      if (
        !forceLive &&
        cached &&
        Date.now() - cached.fetchedAtMillis < 3 * 60 * 1000 &&
        remoteSymbols.every((s) => cached.quotes.some((q) => q.symbol === s))
      ) {
        setErrorAr(null);
        return;
      }

      setIsLoading(true);
      setErrorAr(null);
      try {
        const res = await fetchWatchlistQuotes(remoteSymbols);
        if (res.ok) {
          setQuotesPayload(res.data);
        } else {
          setErrorAr(res.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [remoteSymbols, snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    refreshQuotes(false);
  }, [refreshQuotes]);

  const quoteBySymbol = useMemo(() => {
    const map = new Map<string, WatchlistLiveQuote>();
    for (const q of quotesPayload?.quotes ?? []) {
      map.set(q.symbol, q);
    }
    return map;
  }, [quotesPayload]);

  const availableToAdd = useMemo(
    () =>
      WATCHLIST_ASSET_CATALOG.filter(
        (entry) => !orderedItems.some((item) => item.assetKey === entry.assetKey)
      ),
    [orderedItems]
  );

  const countLinkedAlerts = (assetKey: string): number => {
    const normalized = assetKey === 'GC=F' ? 'XAU_USD' : assetKey;
    return snapshot.tables.priceAlerts.filter(
      (a) => a.isEnabled && (a.assetKey === assetKey || a.assetKey === normalized)
    ).length;
  };

  const handleQuickCreateAlert = (
    assetKey: string,
    titleAr: string,
    currentPrice: number | null,
    currency: 'USD' | 'YER',
    marketType: 'GLOBAL' | 'LOCAL_SANAA' | 'FX'
  ) => {
    const targetPrice =
      currentPrice !== null && currentPrice > 0
        ? Number((currentPrice * 1.01).toFixed(currency === 'YER' ? 0 : 2))
        : 0;
    const isLocal = marketType === 'LOCAL_SANAA' || assetKey === 'USD_YER';
    const karatMatch = assetKey.match(/^SANAA_K(\d+)$/);

    onAddAlert({
      assetKey: assetKey === 'GC=F' ? 'XAU_USD' : assetKey,
      titleAr:
        targetPrice > 0
          ? `متابعة ${titleAr} عند ${formatPrice(targetPrice, currency)}`
          : `متابعة حركة ${titleAr}`,
      condition: 'ABOVE',
      targetPrice,
      currency,
      category: isLocal ? 'LOCAL_SANAA' : 'PRICE',
      ruleType:
        assetKey === 'USD_YER'
          ? 'FX_CHANGE'
          : isLocal
          ? 'LOCAL_ABOVE'
          : 'ABOVE',
      karat: karatMatch ? Number(karatMatch[1]) : null,
      detailsAr:
        targetPrice > 0
          ? `تنبيه سريع (+1% من السعر المرجعي الحالي) مرتبط بقائمة المتابعة.`
          : 'تنبيه مرتبط بقائمة المتابعة بانتظار تحديث السعر.',
    });
    setQuickAlertFeedback(`تم ربط تنبيه جديد لأصل «${titleAr}» في نظام التنبيهات.`);
    window.setTimeout(() => setQuickAlertFeedback(null), 3500);
  };

  const formatQuotePrice = (
    price: number,
    currency: 'USD' | 'YER' | 'PTS' | 'PCT'
  ): string => {
    if (currency === 'USD' || currency === 'YER') {
      return formatPrice(price, currency);
    }
    if (currency === 'PCT') {
      return `${price.toFixed(2)}%`;
    }
    return price.toFixed(2);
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
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                قائمة المتابعة متعددة الأسواق
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                راقب الذهب، الفضة، مؤشر الدولار (DXY)، عيارات اليمن المحلية، السندات والنفط والعملات مع الإضافة والحذف وإعادة الترتيب والرسوم المصغرة وربط التنبيهات.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refreshQuotes(true)}
              disabled={isLoading || snapshot.isEffectivelyOffline || remoteSymbols.length === 0}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'جارٍ التحديث...' : 'تحديث الأسعار'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAlerts}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
              <span>إدارة التنبيهات</span>
            </button>
          </div>
        </div>

        {quotesPayload && quotesPayload.quotes.length > 0 && (
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
            المصدر العالمي: {quotesPayload.sourceNameAr} · آخر تحديث:{' '}
            {formatArabicTimestamp(quotesPayload.fetchedAtMillis)}
          </p>
        )}

        {quickAlertFeedback && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            {quickAlertFeedback}
          </div>
        )}

        {errorAr && (
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 px-4 py-2.5 text-xs text-[#92620A] dark:text-[#FACC15]">
            {errorAr}
          </div>
        )}
      </div>

      {/* Active Watchlist Items */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            الأصول المضافة للمتابعة ({orderedItems.length})
          </h3>
          {orderedItems.some((i) => i.marketType === 'LOCAL_SANAA' || i.assetKey === 'USD_YER') && (
            <button
              type="button"
              onClick={onOpenRecordQuote}
              className="text-xs font-medium text-[#9A7418] dark:text-[#D4AF37] hover:underline cursor-pointer"
            >
              تحديث الأسعار المحلية
            </button>
          )}
        </div>

        {orderedItems.length === 0 ? (
          <div className="py-8 text-center space-y-2 border-t border-[#EFE9DC] dark:border-[#202027]">
            <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
              قائمة المتابعة فارغة حالياً
            </p>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              اختر الأصول التي ترغب في مراقبتها من الكتالوج أدناه (الذهب، الفضة، مؤشر الدولار، عيارات اليمن، والعملات والسلع).
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] border-t border-[#EFE9DC] dark:border-[#202027]">
            {orderedItems.map((item, idx) => {
              const catalogEntry = WATCHLIST_ASSET_CATALOG.find(
                (c) => c.assetKey === item.assetKey
              );
              const symbol = item.symbol ?? catalogEntry?.symbol ?? null;
              const liveQuote = symbol ? quoteBySymbol.get(symbol) ?? null : null;
              const localSaved = !symbol
                ? snapshot.tables.savedPrices.find((p) => p.assetKey === item.assetKey) ?? null
                : null;

              const currentPrice = liveQuote
                ? liveQuote.price
                : localSaved?.sellPrice ?? localSaved?.spotPrice ?? localSaved?.buyPrice ?? null;
              const changePct = liveQuote
                ? liveQuote.changePercent
                : localSaved?.changePercent ?? null;
              const displayCurrency: 'USD' | 'YER' | 'PTS' | 'PCT' = liveQuote
                ? liveQuote.currency
                : localSaved?.currency ?? 'YER';

              const localSparkline = !symbol
                ? snapshot.tables.historicalPrices
                    .filter((h) => h.assetKey === item.assetKey)
                    .slice(-20)
                    .map((h) => h.closePrice)
                : [];
              const sparklinePoints = liveQuote ? liveQuote.sparkline : localSparkline;
              const isPositive = (changePct ?? 0) >= 0;
              const linkedCount = countLinkedAlerts(item.assetKey);

              return (
                <div
                  key={item.assetKey}
                  className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                      <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                        {catalogEntry?.categoryAr ??
                          (item.marketType === 'LOCAL_SANAA' ? 'السوق المحلي' : 'السوق العالمي')}
                      </span>
                      {symbol && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{symbol}</span>
                        </>
                      )}
                      {linkedCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#15803D] dark:text-[#22C55E] font-medium">
                            {linkedCount} تنبيه مرتبط
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                      {item.titleAr}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-4">
                    <MiniSparkline points={sparklinePoints} positive={isPositive} />

                    <div className="text-left min-w-[110px]">
                      <p className="text-base font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
                        {currentPrice !== null
                          ? formatQuotePrice(currentPrice, displayCurrency)
                          : '—'}
                      </p>
                      <p
                        className={`text-xs font-semibold tabular-nums inline-flex items-center gap-0.5 ${
                          changePct === null
                            ? 'text-[#71717A]'
                            : isPositive
                            ? 'text-[#15803D] dark:text-[#22C55E]'
                            : 'text-[#B91C1C] dark:text-[#EF4444]'
                        }`}
                      >
                        {changePct !== null &&
                          (isPositive ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          ))}
                        <span>
                          {changePct !== null
                            ? `${changePct >= 0 ? '+' : ''}${changePct.toFixed(2)}%`
                            : 'بانتظار قراءة'}
                        </span>
                      </p>
                    </div>

                    {/* Reorder + Quick Alert + Delete */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onReorderWatchlistItem(item.assetKey, 'UP')}
                        disabled={idx === 0}
                        aria-label="تحريك لأعلى"
                        className="p-2 rounded-lg border border-[#E2DACA] dark:border-[#25252D] text-[#3F3D37] dark:text-[#D4D2CB] disabled:opacity-35 hover:border-[#D4AF37] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onReorderWatchlistItem(item.assetKey, 'DOWN')}
                        disabled={idx === orderedItems.length - 1}
                        aria-label="تحريك لأسفل"
                        className="p-2 rounded-lg border border-[#E2DACA] dark:border-[#25252D] text-[#3F3D37] dark:text-[#D4D2CB] disabled:opacity-35 hover:border-[#D4AF37] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickCreateAlert(
                            item.assetKey,
                            item.titleAr,
                            currentPrice,
                            displayCurrency === 'YER' ? 'YER' : 'USD',
                            item.marketType
                          )
                        }
                        aria-label="إضافة تنبيه سريع"
                        title="ربط تنبيه سريع"
                        className="p-2 rounded-lg border border-[#D4AF37]/45 text-[#9A7418] dark:text-[#D4AF37] hover:bg-[#F5ECDA]/50 dark:hover:bg-[#2A2311] cursor-pointer"
                      >
                        <BellPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveWatchlistItem(item.assetKey)}
                        aria-label="إزالة من المتابعة"
                        className="p-2 rounded-lg border border-[#E2DACA] dark:border-[#25252D] text-[#B91C1C] dark:text-[#EF4444] hover:bg-[#FAF8F4] dark:hover:bg-[#1B1B22] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Asset Catalog */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            إضافة أصول وأسواق جديدة
          </h3>
          <p className="mt-1 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            أضف الذهب والفضة ومؤشر الدولار والأسواق المحلية في اليمن والعملات والسلع القابلة للتوسع مستقبلاً.
          </p>
        </div>

        {availableToAdd.length === 0 ? (
          <p className="text-xs text-[#15803D] dark:text-[#22C55E]">
            تمت إضافة جميع الأصول المتاحة حالياً إلى قائمة المتابعة.
          </p>
        ) : (
          <div
            className={`grid gap-3 ${
              compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {availableToAdd.map((entry) => (
              <button
                key={entry.assetKey}
                type="button"
                onClick={() =>
                  onAddWatchlistItem({
                    assetKey: entry.assetKey,
                    titleAr: entry.titleAr,
                    marketType: entry.marketType,
                    symbol: entry.symbol,
                  })
                }
                className="p-3.5 rounded-xl border border-[#E2DACA] dark:border-[#25252D] hover:border-[#D4AF37] text-right flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                    {entry.categoryAr}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#141416] dark:text-[#F4F2ED] truncate">
                    {entry.titleAr}
                  </p>
                </div>
                <span className="w-8 h-8 rounded-lg bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
                  <Plus className="w-4 h-4" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

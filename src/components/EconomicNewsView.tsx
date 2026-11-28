import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BellPlus,
  ExternalLink,
  Minus,
  Newspaper,
  RefreshCw,
} from 'lucide-react';
import type {
  CachedMarketSnapshot,
  CreatePriceAlertInput,
} from '../services/localCacheStore';
import {
  fetchEconomicNews,
  loadCachedNews,
  NEWS_TOPICS,
  type EconomicNewsItem,
  type EconomicNewsPayload,
  type NewsTopicId,
} from '../services/marketApiClient';
import { formatArabicTimestamp } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface EconomicNewsViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onAddAlert: (input: CreatePriceAlertInput) => void;
  onOpenAlerts: () => void;
  onToggleManualOffline: (enabled: boolean) => void;
}

type ImpactFilter = 'ALL' | 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';

function isSafeExternalUrl(url: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function impactDirectionLabelAr(direction: EconomicNewsItem['impactDirection']): string {
  switch (direction) {
    case 'POSITIVE':
      return 'إيجابي للذهب';
    case 'NEGATIVE':
      return 'سلبي للذهب';
    default:
      return 'محايد للذهب';
  }
}

function impactStrengthLabelAr(strength: EconomicNewsItem['impactStrength']): string {
  switch (strength) {
    case 'STRONG':
      return 'قوي';
    case 'MEDIUM':
      return 'متوسط';
    default:
      return 'ضعيف';
  }
}

export const EconomicNewsView: React.FC<EconomicNewsViewProps> = ({
  snapshot,
  compact,
  onAddAlert,
  onOpenAlerts,
  onToggleManualOffline,
}) => {
  const [selectedTopic, setSelectedTopic] = useState<NewsTopicId>('all');
  const [impactFilter, setImpactFilter] = useState<ImpactFilter>('ALL');
  const [newsPayload, setNewsPayload] = useState<EconomicNewsPayload | null>(() =>
    loadCachedNews('all')
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);
  const [alertAddedNotice, setAlertAddedNotice] = useState<string | null>(null);

  const hasHighImpactNewsAlert = useMemo(
    () =>
      snapshot.tables.priceAlerts.some(
        (a) => a.category === 'NEWS_CALENDAR' && a.ruleType === 'HIGH_IMPACT_NEWS' && a.isEnabled
      ),
    [snapshot.tables.priceAlerts]
  );

  const loadTopicNews = useCallback(
    async (topic: NewsTopicId, forceLive: boolean) => {
      const cached = loadCachedNews(topic);
      if (cached) {
        setNewsPayload(cached);
      } else {
        setNewsPayload(null);
      }

      if (snapshot.isEffectivelyOffline) {
        setErrorAr(
          cached
            ? 'وضع عدم الاتصال نشط — تُعرض آخر الأخبار الاقتصادية المخزنة محلياً.'
            : 'وضع عدم الاتصال نشط ولا توجد أخبار اقتصادية مخزنة محلياً لهذا التصنيف.'
        );
        return;
      }

      if (!forceLive && cached && Date.now() - cached.fetchedAtMillis < 4 * 60 * 1000) {
        setErrorAr(null);
        return;
      }

      setIsLoading(true);
      setErrorAr(null);
      try {
        const result = await fetchEconomicNews(topic);
        if (result.ok) {
          setNewsPayload(result.data);
        } else {
          setErrorAr(result.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    loadTopicNews(selectedTopic, false);
  }, [selectedTopic, loadTopicNews]);

  const filteredItems = useMemo(() => {
    if (!newsPayload) return [];
    if (impactFilter === 'ALL') return newsPayload.items;
    return newsPayload.items.filter((item) => item.impactDirection === impactFilter);
  }, [newsPayload, impactFilter]);

  const counts = useMemo(() => {
    const list = newsPayload?.items ?? [];
    return {
      total: list.length,
      positive: list.filter((i) => i.impactDirection === 'POSITIVE').length,
      negative: list.filter((i) => i.impactDirection === 'NEGATIVE').length,
      strong: list.filter((i) => i.impactStrength === 'STRONG').length,
    };
  }, [newsPayload]);

  const handleEnableHighImpactAlert = () => {
    onAddAlert({
      assetKey: 'NEWS_HIGH_IMPACT',
      titleAr: 'تنبيه الأخبار الاقتصادية القوية المؤثرة على الذهب',
      condition: 'ABOVE',
      targetPrice: 0,
      currency: 'USD',
      category: 'NEWS_CALENDAR',
      ruleType: 'HIGH_IMPACT_NEWS',
      detailsAr: 'تفعيل متابعة الأخبار العاجلة (الفيدرالي، التضخم، الوظائف، البنوك المركزية، والأزمات الجيوسياسية).',
    });
    setAlertAddedNotice('تم حفظ تنبيه الأخبار القوية في نظام التنبيهات.');
    window.setTimeout(() => setAlertAddedNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Live Refresh Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Newspaper className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                الأخبار الاقتصادية المؤثرة على الذهب
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                تغطية حقيقية للدولار، التضخم، الفائدة والفيدرالي، الوظائف والناتج المحلي، مشتريات البنوك المركزية، والتطورات الجيوسياسية مع تقييم الأثر على الذهب.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadTopicNews(selectedTopic, true)}
              disabled={isLoading || snapshot.isEffectivelyOffline}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'جارٍ التحديث...' : 'تحديث الأخبار'}</span>
            </button>
            {hasHighImpactNewsAlert ? (
              <button
                type="button"
                onClick={onOpenAlerts}
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D4AF37]/40 text-[#9A7418] dark:text-[#F3D06B] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] whitespace-nowrap cursor-pointer"
              >
                تنبيه الأخبار مفعّل
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEnableHighImpactAlert}
                className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <BellPlus className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#D4AF37]" />
                <span>تفعيل تنبيه الأخبار القوية</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">إجمالي الأخبار الحقيقية</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {counts.total}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">إيجابي للذهب</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {counts.positive}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">سلبي للذهب</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
              {counts.negative}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أخبار قوية التأثير</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#9A7418] dark:text-[#D4AF37]">
              {counts.strong}
            </p>
          </div>
        </div>

        {/* Topic Filter Tabs + Impact Filter */}
        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {NEWS_TOPICS.map((topic) => {
              const active = selectedTopic === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopic(topic.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                      : 'bg-[#F5F1E8] dark:bg-[#19191F] text-[#3F3D37] dark:text-[#D4D2CB] hover:bg-[#ECE5D5] dark:hover:bg-[#23232B]'
                  }`}
                >
                  {topic.labelAr}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">تصفية الأثر:</span>
              {(
                [
                  { id: 'ALL', label: 'الكل' },
                  { id: 'POSITIVE', label: 'إيجابي للذهب' },
                  { id: 'NEGATIVE', label: 'سلبي للذهب' },
                  { id: 'NEUTRAL', label: 'محايد' },
                ] as Array<{ id: ImpactFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setImpactFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    impactFilter === opt.id
                      ? 'border-[#D4AF37] text-[#9A7418] dark:text-[#F3D06B] bg-[#F5ECDA]/60 dark:bg-[#2A2311]/70 font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {newsPayload && (
              <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                آخر تحديث: {formatArabicTimestamp(newsPayload.fetchedAtMillis)}
              </span>
            )}
          </div>
        </div>

        {alertAddedNotice && (
          <div className="rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            {alertAddedNotice}
          </div>
        )}

        {errorAr && (
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 px-4 py-2.5 text-xs text-[#92620A] dark:text-[#FACC15]">
            {errorAr}
          </div>
        )}
      </div>

      {/* Articles Feed */}
      {isLoading && !newsPayload ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-8 text-center text-sm text-[#5D5A52] dark:text-[#A5A29B]">
          جارٍ جلب الأخبار الاقتصادية الحقيقية وتحليل أثرها المتوقع على الذهب...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
            لا توجد أخبار مطابقة للعرض حالياً
          </p>
          <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            لا يعرض التطبيق أي أخبار مختلقة أو مولّدة؛ اضغط «تحديث الأخبار» عند توفر الاتصال أو اختر تصنيفاً آخر.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const directionColor =
              item.impactDirection === 'POSITIVE'
                ? 'text-[#15803D] dark:text-[#22C55E]'
                : item.impactDirection === 'NEGATIVE'
                ? 'text-[#B91C1C] dark:text-[#EF4444]'
                : 'text-[#92620A] dark:text-[#EAB308]';

            const strengthColor =
              item.impactStrength === 'STRONG'
                ? 'text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                : 'text-[#5D5A52] dark:text-[#A5A29B]';

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[#5D5A52] dark:text-[#A5A29B]">
                    <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                      {item.topicAr}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.source}</span>
                    {item.publishedAtMillis && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatArabicTimestamp(item.publishedAtMillis)}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1 font-semibold ${directionColor}`}>
                      {item.impactDirection === 'POSITIVE' ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : item.impactDirection === 'NEGATIVE' ? (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                      {impactDirectionLabelAr(item.impactDirection)}
                    </span>
                    <span className="text-[#8C877C] dark:text-[#52525B]" aria-hidden="true">
                      |
                    </span>
                    <span className={strengthColor}>
                      قوة الأثر: {impactStrengthLabelAr(item.impactStrength)}
                    </span>
                  </div>
                </div>

                <h3 className="text-base font-bold leading-snug text-[#141416] dark:text-[#F4F2ED]">
                  {item.title}
                </h3>

                <p className="text-sm leading-relaxed text-[#3F3D37] dark:text-[#D4D2CB]">
                  {item.summaryAr}
                </p>

                <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                    <span className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                      التأثير المتوقع على الذهب:{' '}
                    </span>
                    {item.expectedEffectAr}
                  </p>

                  {isSafeExternalUrl(item.link) && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7418] dark:text-[#D4AF37] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>قراءة المصدر الأصلي</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

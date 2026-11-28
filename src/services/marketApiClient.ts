export type GoldProviderId =
  | 'auto'
  | 'goldprice_org'
  | 'gold_api_com'
  | 'goldapi_io'
  | 'metalprice_api'
  | 'twelvedata';

export interface ProviderAvailability {
  id: GoldProviderId;
  labelAr: string;
  requiresKey: boolean;
  configured: boolean;
}

export interface IntradayPoint {
  timestamp: number;
  price: number;
}

export interface GlobalGoldQuotePayload {
  ounceUsd: number;
  openUsd: number | null;
  highUsd: number | null;
  lowUsd: number | null;
  prevCloseUsd: number | null;
  changeUsd: number | null;
  changePercent: number | null;
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';
  karatsUsdPerGram: Record<'24' | '22' | '21' | '18' | '14' | '12', number>;
  intradaySeries: IntradayPoint[];
  sourceId: Exclude<GoldProviderId, 'auto'>;
  sourceNameAr: string;
  fetchedAtMillis: number;
}

export interface InternationalFxPayload {
  usdToYerInternational: number;
  usdToSar: number | null;
  usdToAed: number | null;
  usdToEur: number | null;
  sourceNameAr: string;
  fetchedAtMillis: number;
}

export const DEFAULT_PROVIDERS: ProviderAvailability[] = [
  {
    id: 'auto',
    labelAr: 'تلقائي (تبديل ذكي عند الفشل)',
    requiresKey: false,
    configured: true,
  },
  {
    id: 'goldprice_org',
    labelAr: 'GoldPrice.org',
    requiresKey: false,
    configured: true,
  },
  {
    id: 'gold_api_com',
    labelAr: 'Gold-API.com',
    requiresKey: false,
    configured: true,
  },
  {
    id: 'goldapi_io',
    labelAr: 'GoldAPI.io',
    requiresKey: true,
    configured: false,
  },
  {
    id: 'metalprice_api',
    labelAr: 'MetalpriceAPI',
    requiresKey: true,
    configured: false,
  },
  {
    id: 'twelvedata',
    labelAr: 'Twelve Data',
    requiresKey: true,
    configured: false,
  },
];

export type ApiResult<T> =
  | { ok: true; data: T; providers?: ProviderAvailability[] }
  | { ok: false; errorAr: string; providers?: ProviderAvailability[] };

export async function fetchProviderAvailability(): Promise<ProviderAvailability[]> {
  try {
    const response = await fetch('/api/market/providers', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return DEFAULT_PROVIDERS;
    const json = (await response.json()) as { providers?: ProviderAvailability[] };
    return Array.isArray(json.providers) && json.providers.length > 0
      ? json.providers
      : DEFAULT_PROVIDERS;
  } catch {
    return DEFAULT_PROVIDERS;
  }
}

export async function fetchGlobalGoldQuote(
  provider: GoldProviderId
): Promise<ApiResult<GlobalGoldQuotePayload>> {
  try {
    const response = await fetch(
      `/api/market/global?provider=${encodeURIComponent(provider)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }
    );

    const json = (await response.json().catch(() => ({}))) as {
      quote?: GlobalGoldQuotePayload;
      error?: string;
      providers?: ProviderAvailability[];
    };

    if (!response.ok || !json.quote) {
      return {
        ok: false,
        errorAr:
          json.error ||
          'تعذر جلب سعر الذهب العالمي حالياً. يعرض التطبيق آخر بيانات مخزنة محلياً إن وجدت.',
        providers: json.providers,
      };
    }

    return {
      ok: true,
      data: json.quote,
      providers: json.providers,
    };
  } catch {
    return {
      ok: false,
      errorAr:
        'تعذر الاتصال بخادم الأسعار (تحقق من اتصال الإنترنت). يعرض التطبيق آخر قراءات مخزنة محلياً.',
    };
  }
}

export async function fetchInternationalFx(): Promise<
  ApiResult<InternationalFxPayload>
> {
  try {
    const response = await fetch('/api/market/fx', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    const json = (await response.json().catch(() => ({}))) as {
      fx?: InternationalFxPayload;
      error?: string;
    };

    if (!response.ok || !json.fx) {
      return {
        ok: false,
        errorAr:
          json.error ||
          'تعذر تحديث سعر الصرف الدولي حالياً. يعتمد التطبيق على آخر سعر صرف محفوظ محلياً.',
      };
    }

    return { ok: true, data: json.fx };
  } catch {
    return {
      ok: false,
      errorAr:
        'تعذر الاتصال بمزود أسعار الصرف. يعتمد التطبيق على آخر سعر صرف محفوظ محلياً.',
    };
  }
}

export type ChartTimeframeId = '1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W';
export type ChartRangeId = '1d' | '7d' | '1m' | '3m' | '6m' | '1y' | 'custom';

export const CHART_TIMEFRAMES: { id: ChartTimeframeId; labelAr: string }[] = [
  { id: '1m', labelAr: '1m' },
  { id: '5m', labelAr: '5m' },
  { id: '15m', labelAr: '15m' },
  { id: '30m', labelAr: '30m' },
  { id: '1H', labelAr: '1H' },
  { id: '4H', labelAr: '4H' },
  { id: '1D', labelAr: '1D' },
  { id: '1W', labelAr: '1W' },
];

export const CHART_RANGES: { id: ChartRangeId; labelAr: string }[] = [
  { id: '1d', labelAr: 'اليوم' },
  { id: '7d', labelAr: '7 أيام' },
  { id: '1m', labelAr: 'شهر' },
  { id: '3m', labelAr: '3 أشهر' },
  { id: '6m', labelAr: '6 أشهر' },
  { id: '1y', labelAr: 'سنة' },
  { id: 'custom', labelAr: 'فترة مخصصة' },
];

export interface OhlcvCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

export interface CandlesPayload {
  timeframe: ChartTimeframeId;
  range: ChartRangeId;
  symbol: string;
  sourceNameAr: string;
  hasReliableVolume: boolean;
  candles: OhlcvCandle[];
  fetchedAtMillis: number;
  noteAr?: string;
}

export interface MultiTimeframeItemPayload {
  timeframe: ChartTimeframeId;
  ok: boolean;
  sourceNameAr: string;
  hasReliableVolume: boolean;
  candles: OhlcvCandle[];
  fetchedAtMillis: number;
}

export interface MultiTimeframePayload {
  fetchedAtMillis: number;
  timeframes: MultiTimeframeItemPayload[];
}

const CANDLES_CACHE_PREFIX = 'alkamel_candles_cache_v4_';
const MTF_CACHE_KEY = 'alkamel_mtf_cache_v4';

export function saveCachedCandles(payload: CandlesPayload): void {
  try {
    const key = `${CANDLES_CACHE_PREFIX}${payload.timeframe}_${payload.range}`;
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedCandles(
  timeframe: ChartTimeframeId,
  range: ChartRangeId
): CandlesPayload | null {
  try {
    const key = `${CANDLES_CACHE_PREFIX}${timeframe}_${range}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CandlesPayload;
    if (!Array.isArray(parsed.candles) || parsed.candles.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedMultiTimeframe(payload: MultiTimeframePayload): void {
  try {
    window.localStorage.setItem(MTF_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedMultiTimeframe(): MultiTimeframePayload | null {
  try {
    const raw = window.localStorage.getItem(MTF_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MultiTimeframePayload;
    if (!Array.isArray(parsed.timeframes) || parsed.timeframes.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchMarketCandles(
  timeframe: ChartTimeframeId,
  range: ChartRangeId,
  customRange?: { fromSec: number; toSec: number }
): Promise<ApiResult<CandlesPayload>> {
  try {
    const params = new URLSearchParams({
      timeframe,
      range,
    });
    if (range === 'custom' && customRange) {
      params.set('from', String(Math.floor(customRange.fromSec)));
      params.set('to', String(Math.floor(customRange.toSec)));
    }

    const response = await fetch(`/api/market/candles?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    const json = (await response.json().catch(() => ({}))) as Partial<CandlesPayload> & {
      error?: string;
    };

    if (!response.ok || !Array.isArray(json.candles) || json.candles.length === 0) {
      return {
        ok: false,
        errorAr:
          json.error ||
          'تعذر جلب بيانات الشموع التاريخية حالياً. يعرض التطبيق آخر بيانات محفوظة إن وجدت.',
      };
    }

    const payload = json as CandlesPayload;
    if (range !== 'custom') {
      saveCachedCandles(payload);
    }
    return { ok: true, data: payload };
  } catch {
    return {
      ok: false,
      errorAr:
        'تعذر الاتصال بخادم الشموع التاريخية (تحقق من الاتصال بالإنترنت).',
    };
  }
}

export async function fetchMultiTimeframeCandles(): Promise<
  ApiResult<MultiTimeframePayload>
> {
  try {
    const response = await fetch('/api/market/multi-timeframe', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    const json = (await response.json().catch(() => ({}))) as Partial<MultiTimeframePayload> & {
      error?: string;
    };

    if (!response.ok || !Array.isArray(json.timeframes)) {
      return {
        ok: false,
        errorAr:
          json.error ||
          'تعذر تحديث التحليل متعدد الفترات حالياً. يعرض التطبيق آخر قراءة مخزنة إن وجدت.',
      };
    }

    const payload = json as MultiTimeframePayload;
    saveCachedMultiTimeframe(payload);
    return { ok: true, data: payload };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر الاتصال بخادم التحليل متعدد الفترات (تحقق من الاتصال بالإنترنت).',
    };
  }
}

export interface MacroDriverQuote {
  symbol: string;
  labelAr: string;
  value: number;
  changePercent: number;
  goldImpact: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  impactSummaryAr: string;
}

export interface MacroHeadlineItem {
  title: string;
  source: string;
  publishedAt: string | null;
  link: string | null;
  goldImpact: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export interface MacroSignalsPayload {
  available: boolean;
  fetchedAtMillis: number;
  sourceNameAr: string;
  drivers: MacroDriverQuote[];
  headlines: MacroHeadlineItem[];
}

const MACRO_CACHE_KEY = 'alkamel_macro_signals_cache_v5';

export function saveCachedMacroSignals(payload: MacroSignalsPayload): void {
  try {
    window.localStorage.setItem(MACRO_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedMacroSignals(): MacroSignalsPayload | null {
  try {
    const raw = window.localStorage.getItem(MACRO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MacroSignalsPayload;
    if (!parsed || typeof parsed.fetchedAtMillis !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchMacroSignals(): Promise<ApiResult<MacroSignalsPayload>> {
  try {
    const response = await fetch('/api/market/macro-signals', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    const json = (await response.json().catch(() => ({}))) as Partial<MacroSignalsPayload> & {
      error?: string;
    };

    if (!response.ok || !json.available) {
      return {
        ok: false,
        errorAr:
          json.error ||
          'تعذر جلب بيانات الأخبار والمؤشرات الاقتصادية حالياً. سيتم احتساب البيانات كغير مكتملة بشفافية.',
      };
    }

    const payload = json as MacroSignalsPayload;
    saveCachedMacroSignals(payload);
    return { ok: true, data: payload };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر الاتصال بخادم الأخبار والمؤشرات الاقتصادية حالياً.',
    };
  }
}

// =========================================================================
// Stage 6: Economic News, Economic Calendar, and Multi-Market Watchlist APIs
// =========================================================================

export type NewsTopicId =
  | 'all'
  | 'gold'
  | 'fed_usd'
  | 'inflation_jobs'
  | 'central_banks'
  | 'geopolitics';

export const NEWS_TOPICS: Array<{ id: NewsTopicId; labelAr: string }> = [
  { id: 'all', labelAr: 'الكل' },
  { id: 'gold', labelAr: 'الذهب والأسواق' },
  { id: 'fed_usd', labelAr: 'الفيدرالي والدولار' },
  { id: 'inflation_jobs', labelAr: 'التضخم والوظائف' },
  { id: 'central_banks', labelAr: 'البنوك المركزية' },
  { id: 'geopolitics', labelAr: 'الأزمات الجيوسياسية' },
];

export interface EconomicNewsItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string | null;
  publishedAtMillis: number | null;
  link: string | null;
  topicId: Exclude<NewsTopicId, 'all'>;
  topicAr: string;
  summaryAr: string;
  expectedEffectAr: string;
  impactDirection: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  impactStrength: 'STRONG' | 'MEDIUM' | 'WEAK';
}

export interface EconomicNewsPayload {
  topic: NewsTopicId;
  topicLabelAr: string;
  fetchedAtMillis: number;
  sourceNameAr: string;
  items: EconomicNewsItem[];
}

export interface EconomicCalendarEvent {
  id: string;
  title: string;
  titleAr: string;
  countryCode: string;
  countryNameAr: string;
  dateIso: string;
  timestampMillis: number;
  importance: 'HIGH' | 'MEDIUM' | 'LOW';
  importanceLabelAr: string;
  forecast: string | null;
  previous: string | null;
  actual: string | null;
  goldImpactAr: string;
}

export interface EconomicCalendarPayload {
  fetchedAtMillis: number;
  sourceNameAr: string;
  events: EconomicCalendarEvent[];
}

export interface WatchlistLiveQuote {
  symbol: string;
  titleAr: string;
  unitAr: string;
  currency: 'USD' | 'PTS' | 'PCT';
  categoryAr: string;
  price: number;
  changeAmount: number | null;
  changePercent: number | null;
  sparkline: number[];
  fetchedAtMillis: number;
}

export interface WatchlistQuotesPayload {
  fetchedAtMillis: number;
  sourceNameAr: string;
  quotes: WatchlistLiveQuote[];
}

export const WATCHLIST_ASSET_CATALOG: Array<{
  assetKey: string;
  symbol: string | null;
  titleAr: string;
  marketType: 'GLOBAL' | 'LOCAL_SANAA' | 'FX';
  categoryAr: string;
}> = [
  { assetKey: 'GC=F', symbol: 'GC=F', titleAr: 'الذهب العالمي (XAU/USD)', marketType: 'GLOBAL', categoryAr: 'معادن ثمينة' },
  { assetKey: 'SI=F', symbol: 'SI=F', titleAr: 'الفضة العالمية (XAG/USD)', marketType: 'GLOBAL', categoryAr: 'معادن ثمينة' },
  { assetKey: 'DX-Y.NYB', symbol: 'DX-Y.NYB', titleAr: 'مؤشر الدولار الأمريكي (DXY)', marketType: 'FX', categoryAr: 'العملات' },
  { assetKey: 'SANAA_K21', symbol: null, titleAr: 'ذهب عيار 21 – اليمن (YER)', marketType: 'LOCAL_SANAA', categoryAr: 'السوق المحلي' },
  { assetKey: 'SANAA_K24', symbol: null, titleAr: 'ذهب عيار 24 – اليمن (YER)', marketType: 'LOCAL_SANAA', categoryAr: 'السوق المحلي' },
  { assetKey: 'USD_YER', symbol: null, titleAr: 'صرف الدولار – اليمن (USD/YER)', marketType: 'FX', categoryAr: 'السوق المحلي' },
  { assetKey: '^TNX', symbol: '^TNX', titleAr: 'عائد السندات الأمريكية 10 سنوات', marketType: 'GLOBAL', categoryAr: 'السندات' },
  { assetKey: 'PL=F', symbol: 'PL=F', titleAr: 'البلاتين العالمي (XPT/USD)', marketType: 'GLOBAL', categoryAr: 'معادن ثمينة' },
  { assetKey: 'CL=F', symbol: 'CL=F', titleAr: 'النفط الخام الأمريكي (WTI)', marketType: 'GLOBAL', categoryAr: 'الطاقة' },
  { assetKey: 'EURUSD=X', symbol: 'EURUSD=X', titleAr: 'اليورو / الدولار (EUR/USD)', marketType: 'FX', categoryAr: 'العملات' },
  { assetKey: 'GBPUSD=X', symbol: 'GBPUSD=X', titleAr: 'الإسترليني / الدولار (GBP/USD)', marketType: 'FX', categoryAr: 'العملات' },
];

const NEWS_CACHE_PREFIX = 'alkamel_news_cache_v6_';
const CALENDAR_CACHE_KEY = 'alkamel_calendar_cache_v6';
const WATCHLIST_QUOTES_CACHE_KEY = 'alkamel_watchlist_quotes_v6';

export function saveCachedNews(payload: EconomicNewsPayload): void {
  try {
    window.localStorage.setItem(`${NEWS_CACHE_PREFIX}${payload.topic}`, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedNews(topic: NewsTopicId): EconomicNewsPayload | null {
  try {
    const raw = window.localStorage.getItem(`${NEWS_CACHE_PREFIX}${topic}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EconomicNewsPayload;
    return Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCachedCalendar(payload: EconomicCalendarPayload): void {
  try {
    window.localStorage.setItem(CALENDAR_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedCalendar(): EconomicCalendarPayload | null {
  try {
    const raw = window.localStorage.getItem(CALENDAR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EconomicCalendarPayload;
    return Array.isArray(parsed.events) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCachedWatchlistQuotes(payload: WatchlistQuotesPayload): void {
  try {
    window.localStorage.setItem(WATCHLIST_QUOTES_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedWatchlistQuotes(): WatchlistQuotesPayload | null {
  try {
    const raw = window.localStorage.getItem(WATCHLIST_QUOTES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WatchlistQuotesPayload;
    return Array.isArray(parsed.quotes) ? parsed : null;
  } catch {
    return null;
  }
}

export async function fetchEconomicNews(
  topic: NewsTopicId
): Promise<ApiResult<EconomicNewsPayload>> {
  try {
    const response = await fetch(`/api/market/news?topic=${encodeURIComponent(topic)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json = (await response.json().catch(() => ({}))) as Partial<EconomicNewsPayload> & {
      error?: string;
    };
    if (!response.ok || !Array.isArray(json.items)) {
      return {
        ok: false,
        errorAr: json.error || 'تعذر جلب الأخبار الاقتصادية الحقيقية حالياً.',
      };
    }
    const payload = json as EconomicNewsPayload;
    saveCachedNews(payload);
    return { ok: true, data: payload };
  } catch {
    return { ok: false, errorAr: 'تعذر الاتصال بخادم الأخبار الاقتصادية حالياً.' };
  }
}

export async function fetchEconomicCalendar(): Promise<ApiResult<EconomicCalendarPayload>> {
  try {
    const response = await fetch('/api/market/calendar', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json = (await response.json().catch(() => ({}))) as Partial<EconomicCalendarPayload> & {
      error?: string;
    };
    if (!response.ok || !Array.isArray(json.events)) {
      return {
        ok: false,
        errorAr: json.error || 'تعذر جلب التقويم الاقتصادي الحقيقي حالياً.',
      };
    }
    const payload = json as EconomicCalendarPayload;
    saveCachedCalendar(payload);
    return { ok: true, data: payload };
  } catch {
    return { ok: false, errorAr: 'تعذر الاتصال بخادم التقويم الاقتصادي حالياً.' };
  }
}

export async function fetchWatchlistQuotes(
  symbols: string[]
): Promise<ApiResult<WatchlistQuotesPayload>> {
  if (symbols.length === 0) {
    return {
      ok: true,
      data: { fetchedAtMillis: Date.now(), sourceNameAr: '', quotes: [] },
    };
  }
  try {
    const response = await fetch(
      `/api/market/watchlist-quotes?symbols=${encodeURIComponent(symbols.join(','))}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }
    );
    const json = (await response.json().catch(() => ({}))) as Partial<WatchlistQuotesPayload> & {
      error?: string;
    };
    if (!response.ok || !Array.isArray(json.quotes)) {
      return {
        ok: false,
        errorAr: json.error || 'تعذر تحديث أسعار قائمة المتابعة حالياً.',
      };
    }
    const payload = json as WatchlistQuotesPayload;
    saveCachedWatchlistQuotes(payload);
    return { ok: true, data: payload };
  } catch {
    return { ok: false, errorAr: 'تعذر الاتصال بخادم أسعار قائمة المتابعة حالياً.' };
  }
}

export type SanaaDirectOrigin =
  | 'DIRECT_LOCAL_SOURCE'
  | 'ESTIMATED_COMPUTED'
  | 'CACHED_OFFLINE'
  | 'UNAVAILABLE';

export interface SanaaDirectFxReading {
  pairCode: string;
  labelAr: string;
  buyYer: number | null;
  sellYer: number | null;
  sourceNameAr: string;
  sourceUrl: string | null;
  origin: SanaaDirectOrigin;
  updatedAtMillis: number | null;
}

export interface SanaaDirectKaratReading {
  karat: number;
  labelAr: string;
  buyYer: number | null;
  sellYer: number | null;
  spotYer: number | null;
  sourceNameAr: string;
  sourceUrl: string | null;
  origin: SanaaDirectOrigin;
  updatedAtMillis: number | null;
}

export interface SanaaDirectCoinReading {
  titleAr: string;
  buyYer: number | null;
  sellYer: number | null;
  sourceNameAr: string;
  sourceUrl: string | null;
  origin: SanaaDirectOrigin;
  updatedAtMillis: number | null;
}

export interface SanaaPublishedBulletin {
  titleAr: string;
  snippetAr: string;
  sourceNameAr: string;
  sourceUrl: string | null;
  publishedTimeAr: string | null;
  fetchedAtMillis: number;
}

export interface SanaaSourceCheckStatus {
  sourceNameAr: string;
  sourceUrl: string;
  categoryAr: string;
  reached: boolean;
  extractedSummaryAr: string;
  checkedAtMillis: number;
}

export interface SanaaDirectMarketPayload {
  fetchedAtMillis: number;
  overallStatusAr: string;
  primarySourceNameAr: string;
  fxReadings: SanaaDirectFxReading[];
  karatReadings: SanaaDirectKaratReading[];
  coinReadings: SanaaDirectCoinReading[];
  bulletins: SanaaPublishedBulletin[];
  sourceStatuses: SanaaSourceCheckStatus[];
}

const SANAA_DIRECT_CACHE_KEY = 'alkamel_sanaa_direct_cache_v1';

export function saveCachedSanaaDirect(payload: SanaaDirectMarketPayload): void {
  try {
    window.localStorage.setItem(SANAA_DIRECT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedSanaaDirect(): SanaaDirectMarketPayload | null {
  try {
    const raw = window.localStorage.getItem(SANAA_DIRECT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SanaaDirectMarketPayload>;
    if (!Array.isArray(parsed.karatReadings) || !Array.isArray(parsed.fxReadings)) {
      return null;
    }
    return parsed as SanaaDirectMarketPayload;
  } catch {
    return null;
  }
}

export async function fetchSanaaDirectMarket(
  globalOunceUsd: number | null,
  fallbackSavedFx: number | null
): Promise<ApiResult<SanaaDirectMarketPayload>> {
  try {
    const params = new URLSearchParams();
    if (globalOunceUsd && globalOunceUsd > 0) {
      params.set('globalOunceUsd', String(globalOunceUsd));
    }
    if (fallbackSavedFx && fallbackSavedFx > 0) {
      params.set('fallbackSavedFx', String(fallbackSavedFx));
    }
    const query = params.toString();
    const response = await fetch(`/api/market/sanaa-direct${query ? `?${query}` : ''}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json = (await response.json().catch(() => ({}))) as Partial<SanaaDirectMarketPayload> & {
      error?: string;
    };
    if (!response.ok || !Array.isArray(json.karatReadings)) {
      return {
        ok: false,
        errorAr: json.error || 'تعذر سحب مصادر سوق صنعاء المباشرة حالياً.',
      };
    }
    const payload = json as SanaaDirectMarketPayload;
    const prev = loadCachedSanaaDirect();
    const freshHasDirect =
      (payload.coinReadings?.length ?? 0) > 0 ||
      payload.karatReadings.some((k) => k.origin === 'DIRECT_LOCAL_SOURCE');
    const prevHasDirect =
      prev !== null &&
      ((prev.coinReadings?.length ?? 0) > 0 ||
        prev.karatReadings.some((k) => k.origin === 'DIRECT_LOCAL_SOURCE'));
    if (freshHasDirect || !prevHasDirect) {
      saveCachedSanaaDirect(payload);
    }
    return { ok: true, data: payload };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر الاتصال بخادم مصادر سوق صنعاء المباشرة حالياً. يعرض القسم آخر قراءة محفوظة محلياً.',
    };
  }
}

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TROY_OUNCE_GRAMS = 31.1034768;

type GoldProviderId =
  | 'auto'
  | 'goldprice_org'
  | 'gold_api_com'
  | 'goldapi_io'
  | 'metalprice_api'
  | 'twelvedata';

const ALLOWED_GOLD_PROVIDERS = new Set<GoldProviderId>([
  'auto',
  'goldprice_org',
  'gold_api_com',
  'goldapi_io',
  'metalprice_api',
  'twelvedata',
]);

interface IntradayPoint {
  timestamp: number;
  price: number;
}

interface GlobalGoldQuotePayload {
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

function computeKaratsUsdPerGram(ounceUsd: number) {
  const g24 = ounceUsd / TROY_OUNCE_GRAMS;
  return {
    '24': g24,
    '22': g24 * (22 / 24),
    '21': g24 * (21 / 24),
    '18': g24 * (18 / 24),
    '14': g24 * (14 / 24),
    '12': g24 * (12 / 24),
  };
}

function resolveDirection(
  changePercent: number | null
): 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR' {
  if (changePercent === null || !Number.isFinite(changePercent)) return 'UNCLEAR';
  if (changePercent > 0.05) return 'BULLISH';
  if (changePercent < -0.05) return 'BEARISH';
  return 'NEUTRAL';
}

async function fetchJsonWithTimeout(
  url: string,
  headers: Record<string, string> = {}
): Promise<unknown> {
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'AlKamelGoldMarket/3.0',
      ...headers,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }
  return res.json();
}

async function fetchIntradaySeriesOptional(): Promise<{
  series: IntradayPoint[];
  openUsd: number | null;
  highUsd: number | null;
  lowUsd: number | null;
  prevCloseUsd: number | null;
}> {
  try {
    const data = (await fetchJsonWithTimeout(
      'https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1h&range=1d'
    )) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketDayHigh?: number;
            regularMarketDayLow?: number;
            chartPreviousClose?: number;
            regularMarketOpen?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = data.chart?.result?.[0];
    if (!result) {
      return { series: [], openUsd: null, highUsd: null, lowUsd: null, prevCloseUsd: null };
    }

    const timestamps = result.timestamp ?? [];
    const closes = result.indicators?.quote?.[0]?.close ?? [];
    const opens = result.indicators?.quote?.[0]?.open ?? [];
    const highs = result.indicators?.quote?.[0]?.high ?? [];
    const lows = result.indicators?.quote?.[0]?.low ?? [];

    const series: IntradayPoint[] = [];
    for (let i = 0; i < Math.min(timestamps.length, closes.length); i++) {
      const c = closes[i];
      if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
        series.push({ timestamp: timestamps[i] * 1000, price: c });
      }
    }

    const validOpens = opens.filter((v): v is number => typeof v === 'number' && v > 0);
    const validHighs = highs.filter((v): v is number => typeof v === 'number' && v > 0);
    const validLows = lows.filter((v): v is number => typeof v === 'number' && v > 0);

    const openUsd =
      typeof result.meta?.regularMarketOpen === 'number' && result.meta.regularMarketOpen > 0
        ? result.meta.regularMarketOpen
        : validOpens[0] ?? null;
    const highUsd =
      typeof result.meta?.regularMarketDayHigh === 'number' && result.meta.regularMarketDayHigh > 0
        ? result.meta.regularMarketDayHigh
        : validHighs.length > 0
        ? Math.max(...validHighs)
        : null;
    const lowUsd =
      typeof result.meta?.regularMarketDayLow === 'number' && result.meta.regularMarketDayLow > 0
        ? result.meta.regularMarketDayLow
        : validLows.length > 0
        ? Math.min(...validLows)
        : null;
    const prevCloseUsd =
      typeof result.meta?.chartPreviousClose === 'number' && result.meta.chartPreviousClose > 0
        ? result.meta.chartPreviousClose
        : null;

    return { series, openUsd, highUsd, lowUsd, prevCloseUsd };
  } catch {
    return { series: [], openUsd: null, highUsd: null, lowUsd: null, prevCloseUsd: null };
  }
}

async function fetchFromGoldPriceOrg(): Promise<GlobalGoldQuotePayload> {
  const raw = (await fetchJsonWithTimeout(
    'https://data-asg.goldprice.org/dbXRates/USD'
  )) as {
    ts?: number;
    items?: Array<{
      xauPrice?: number;
      xauClose?: number;
      chgXau?: number;
      pcXau?: number;
    }>;
  };

  const item = raw.items?.[0];
  if (!item || typeof item.xauPrice !== 'number' || item.xauPrice <= 0) {
    throw new Error('INVALID_GOLDPRICE_PAYLOAD');
  }

  const intraday = await fetchIntradaySeriesOptional();
  const ounceUsd = item.xauPrice;
  const prevCloseUsd =
    typeof item.xauClose === 'number' && item.xauClose > 0
      ? item.xauClose
      : intraday.prevCloseUsd;
  const changeUsd =
    typeof item.chgXau === 'number'
      ? item.chgXau
      : prevCloseUsd !== null
      ? ounceUsd - prevCloseUsd
      : null;
  const changePercent =
    typeof item.pcXau === 'number'
      ? item.pcXau
      : prevCloseUsd !== null && prevCloseUsd > 0 && changeUsd !== null
      ? (changeUsd / prevCloseUsd) * 100
      : null;

  return {
    ounceUsd,
    openUsd: intraday.openUsd ?? prevCloseUsd,
    highUsd:
      intraday.highUsd !== null ? Math.max(intraday.highUsd, ounceUsd) : null,
    lowUsd:
      intraday.lowUsd !== null ? Math.min(intraday.lowUsd, ounceUsd) : null,
    prevCloseUsd,
    changeUsd,
    changePercent,
    direction: resolveDirection(changePercent),
    karatsUsdPerGram: computeKaratsUsdPerGram(ounceUsd),
    intradaySeries: intraday.series,
    sourceId: 'goldprice_org',
    sourceNameAr: 'GoldPrice.org (السعر العالمي الفوري)',
    fetchedAtMillis: typeof raw.ts === 'number' && raw.ts > 0 ? raw.ts : Date.now(),
  };
}

async function fetchFromGoldApiCom(): Promise<GlobalGoldQuotePayload> {
  const raw = (await fetchJsonWithTimeout('https://api.gold-api.com/price/XAU')) as {
    price?: number;
    updatedAt?: string;
  };

  if (typeof raw.price !== 'number' || raw.price <= 0) {
    throw new Error('INVALID_GOLD_API_COM_PAYLOAD');
  }

  const intraday = await fetchIntradaySeriesOptional();
  const ounceUsd = raw.price;
  const prevCloseUsd = intraday.prevCloseUsd;
  const changeUsd = prevCloseUsd !== null ? ounceUsd - prevCloseUsd : null;
  const changePercent =
    prevCloseUsd !== null && prevCloseUsd > 0 && changeUsd !== null
      ? (changeUsd / prevCloseUsd) * 100
      : null;

  const parsedTs = raw.updatedAt ? Date.parse(raw.updatedAt) : NaN;

  return {
    ounceUsd,
    openUsd: intraday.openUsd ?? prevCloseUsd,
    highUsd:
      intraday.highUsd !== null ? Math.max(intraday.highUsd, ounceUsd) : null,
    lowUsd:
      intraday.lowUsd !== null ? Math.min(intraday.lowUsd, ounceUsd) : null,
    prevCloseUsd,
    changeUsd,
    changePercent,
    direction: resolveDirection(changePercent),
    karatsUsdPerGram: computeKaratsUsdPerGram(ounceUsd),
    intradaySeries: intraday.series,
    sourceId: 'gold_api_com',
    sourceNameAr: 'Gold-API.com (XAU/USD مباشر)',
    fetchedAtMillis: Number.isFinite(parsedTs) ? parsedTs : Date.now(),
  };
}

async function fetchFromGoldApiIo(): Promise<GlobalGoldQuotePayload> {
  const apiKey = process.env.GOLDAPI_IO_KEY?.trim();
  if (!apiKey) {
    throw new Error('API_KEY_NOT_CONFIGURED');
  }

  const raw = (await fetchJsonWithTimeout('https://www.goldapi.io/api/XAU/USD', {
    'x-access-token': apiKey,
  })) as {
    price?: number;
    open_price?: number;
    high_price?: number;
    low_price?: number;
    prev_close_price?: number;
    ch?: number;
    chp?: number;
    timestamp?: number;
  };

  if (typeof raw.price !== 'number' || raw.price <= 0) {
    throw new Error('INVALID_GOLDAPI_IO_PAYLOAD');
  }

  const intraday = await fetchIntradaySeriesOptional();
  const changePercent = typeof raw.chp === 'number' ? raw.chp : null;

  return {
    ounceUsd: raw.price,
    openUsd: typeof raw.open_price === 'number' ? raw.open_price : intraday.openUsd,
    highUsd: typeof raw.high_price === 'number' ? raw.high_price : intraday.highUsd,
    lowUsd: typeof raw.low_price === 'number' ? raw.low_price : intraday.lowUsd,
    prevCloseUsd:
      typeof raw.prev_close_price === 'number'
        ? raw.prev_close_price
        : intraday.prevCloseUsd,
    changeUsd: typeof raw.ch === 'number' ? raw.ch : null,
    changePercent,
    direction: resolveDirection(changePercent),
    karatsUsdPerGram: computeKaratsUsdPerGram(raw.price),
    intradaySeries: intraday.series,
    sourceId: 'goldapi_io',
    sourceNameAr: 'GoldAPI.io (OHLC رسمي)',
    fetchedAtMillis:
      typeof raw.timestamp === 'number' && raw.timestamp > 0
        ? raw.timestamp * 1000
        : Date.now(),
  };
}

async function fetchFromMetalpriceApi(): Promise<GlobalGoldQuotePayload> {
  const apiKey = process.env.METALPRICE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('API_KEY_NOT_CONFIGURED');
  }

  const raw = (await fetchJsonWithTimeout(
    `https://api.metalpriceapi.com/v1/latest?api_key=${encodeURIComponent(
      apiKey
    )}&base=USD&currencies=XAU`
  )) as {
    success?: boolean;
    timestamp?: number;
    rates?: { USDXAU?: number; XAU?: number };
  };

  const ounceUsd =
    typeof raw.rates?.USDXAU === 'number' && raw.rates.USDXAU > 0
      ? raw.rates.USDXAU
      : typeof raw.rates?.XAU === 'number' && raw.rates.XAU > 0
      ? 1 / raw.rates.XAU
      : null;

  if (!ounceUsd) {
    throw new Error('INVALID_METALPRICE_PAYLOAD');
  }

  const intraday = await fetchIntradaySeriesOptional();
  const prevCloseUsd = intraday.prevCloseUsd;
  const changeUsd = prevCloseUsd !== null ? ounceUsd - prevCloseUsd : null;
  const changePercent =
    prevCloseUsd !== null && prevCloseUsd > 0 && changeUsd !== null
      ? (changeUsd / prevCloseUsd) * 100
      : null;

  return {
    ounceUsd,
    openUsd: intraday.openUsd ?? prevCloseUsd,
    highUsd:
      intraday.highUsd !== null ? Math.max(intraday.highUsd, ounceUsd) : null,
    lowUsd:
      intraday.lowUsd !== null ? Math.min(intraday.lowUsd, ounceUsd) : null,
    prevCloseUsd,
    changeUsd,
    changePercent,
    direction: resolveDirection(changePercent),
    karatsUsdPerGram: computeKaratsUsdPerGram(ounceUsd),
    intradaySeries: intraday.series,
    sourceId: 'metalprice_api',
    sourceNameAr: 'MetalpriceAPI (أسعار المعادن العالمية)',
    fetchedAtMillis:
      typeof raw.timestamp === 'number' && raw.timestamp > 0
        ? raw.timestamp * 1000
        : Date.now(),
  };
}

async function fetchFromTwelveData(): Promise<GlobalGoldQuotePayload> {
  const apiKey = process.env.TWELVEDATA_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('API_KEY_NOT_CONFIGURED');
  }

  const [quoteRaw, seriesRaw] = await Promise.all([
    fetchJsonWithTimeout(
      `https://api.twelvedata.com/quote?symbol=XAU/USD&apikey=${encodeURIComponent(
        apiKey
      )}`
    ) as Promise<Record<string, string>>,
    fetchJsonWithTimeout(
      `https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=1h&outputsize=24&apikey=${encodeURIComponent(
        apiKey
      )}`
    ).catch(() => null) as Promise<{
      values?: Array<{ datetime?: string; close?: string }>;
    } | null>,
  ]);

  const ounceUsd = Number(quoteRaw.close);
  if (!Number.isFinite(ounceUsd) || ounceUsd <= 0) {
    throw new Error('INVALID_TWELVEDATA_PAYLOAD');
  }

  const toNum = (v?: string): number | null => {
    const n = Number(v);
    return Number.isFinite(n) && n !== 0 ? n : null;
  };

  const changePercent = toNum(quoteRaw.percent_change);
  const intradaySeries: IntradayPoint[] = (seriesRaw?.values ?? [])
    .map((pt) => ({
      timestamp: pt.datetime ? Date.parse(pt.datetime) : NaN,
      price: Number(pt.close),
    }))
    .filter((pt) => Number.isFinite(pt.timestamp) && Number.isFinite(pt.price) && pt.price > 0)
    .reverse();

  return {
    ounceUsd,
    openUsd: toNum(quoteRaw.open),
    highUsd: toNum(quoteRaw.high),
    lowUsd: toNum(quoteRaw.low),
    prevCloseUsd: toNum(quoteRaw.previous_close),
    changeUsd: toNum(quoteRaw.change),
    changePercent,
    direction: resolveDirection(changePercent),
    karatsUsdPerGram: computeKaratsUsdPerGram(ounceUsd),
    intradaySeries,
    sourceId: 'twelvedata',
    sourceNameAr: 'Twelve Data (XAU/USD + شموع)',
    fetchedAtMillis: Date.now(),
  };
}

function getProviderAvailability() {
  return [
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
      configured: Boolean(process.env.GOLDAPI_IO_KEY?.trim()),
    },
    {
      id: 'metalprice_api',
      labelAr: 'MetalpriceAPI',
      requiresKey: true,
      configured: Boolean(process.env.METALPRICE_API_KEY?.trim()),
    },
    {
      id: 'twelvedata',
      labelAr: 'Twelve Data',
      requiresKey: true,
      configured: Boolean(process.env.TWELVEDATA_API_KEY?.trim()),
    },
  ];
}

type ChartTimeframeId = '1m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D' | '1W';
type ChartRangeId = '1d' | '7d' | '1m' | '3m' | '6m' | '1y' | 'custom';

const ALLOWED_TIMEFRAMES: readonly ChartTimeframeId[] = [
  '1m',
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  '1D',
  '1W',
] as const;

const ALLOWED_TIMEFRAME_SET = new Set<string>(ALLOWED_TIMEFRAMES);
const ALLOWED_RANGE_SET = new Set<string>([
  '1d',
  '7d',
  '1m',
  '3m',
  '6m',
  '1y',
  'custom',
]);

interface OhlcvCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

interface CandlesResponsePayload {
  timeframe: ChartTimeframeId;
  range: ChartRangeId;
  symbol: string;
  sourceNameAr: string;
  hasReliableVolume: boolean;
  candles: OhlcvCandle[];
  fetchedAtMillis: number;
  noteAr?: string;
}

function aggregateFourHourCandles(hourly: OhlcvCandle[]): OhlcvCandle[] {
  if (hourly.length === 0) return [];
  const buckets = new Map<number, OhlcvCandle[]>();
  const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

  for (const candle of hourly) {
    const bucketKey = Math.floor(candle.timestamp / FOUR_HOURS_MS) * FOUR_HOURS_MS;
    const arr = buckets.get(bucketKey);
    if (arr) {
      arr.push(candle);
    } else {
      buckets.set(bucketKey, [candle]);
    }
  }

  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([bucketStart, list]) => {
      const open = list[0].open;
      const close = list[list.length - 1].close;
      const high = Math.max(...list.map((c) => c.high));
      const low = Math.min(...list.map((c) => c.low));
      const validVols = list
        .map((c) => c.volume)
        .filter((v): v is number => typeof v === 'number' && v >= 0);
      const volume =
        validVols.length > 0 ? validVols.reduce((sum, v) => sum + v, 0) : null;
      return {
        timestamp: bucketStart,
        open,
        high,
        low,
        close,
        volume,
      };
    });
}

function mapYahooParams(
  timeframe: ChartTimeframeId,
  range: ChartRangeId,
  fromSec?: number,
  toSec?: number
): {
  yahooInterval: string;
  queryParams: string;
  needs4hAggregation: boolean;
  noteAr?: string;
} {
  const needs4hAggregation = timeframe === '4H';
  const yahooIntervalMap: Record<ChartTimeframeId, string> = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '30m': '30m',
    '1H': '60m',
    '4H': '60m',
    '1D': '1d',
    '1W': '1wk',
  };

  let yahooInterval = yahooIntervalMap[timeframe];
  let noteAr: string | undefined;

  const nowSec = Math.floor(Date.now() / 1000);

  if (range === 'custom' && typeof fromSec === 'number' && typeof toSec === 'number') {
    const spanDays = (toSec - fromSec) / 86400;
    // Yahoo limits intraday lookback windows; adjust only when upstream requires it and disclose honestly
    if (timeframe === '1m' && (spanDays > 7 || nowSec - fromSec > 29 * 86400)) {
      yahooInterval = spanDays > 60 ? '1d' : '60m';
      noteAr =
        'مصدر البيانات يقيّد شموع 1m بآخر 7 أيام؛ تم جلب أعلى دقة حقيقية متاحة لهذه الفترة المخصصة.';
    } else if (
      (timeframe === '5m' || timeframe === '15m' || timeframe === '30m') &&
      (spanDays > 59 || nowSec - fromSec > 59 * 86400)
    ) {
      yahooInterval = spanDays > 700 ? '1d' : '60m';
      noteAr =
        'مصدر البيانات يقيّد الشموع اللحظية (5m–30m) بآخر 60 يوماً؛ تم جلب أعلى دقة متاحة للفترة المختارة.';
    } else if ((timeframe === '1H' || timeframe === '4H') && spanDays > 720) {
      yahooInterval = '1d';
      noteAr =
        'للفترة الطويلة المختارة تم جلب شموع يومية حقيقية من المصدر.';
    }

    return {
      yahooInterval,
      queryParams: `interval=${yahooInterval}&period1=${fromSec}&period2=${toSec}`,
      needs4hAggregation: needs4hAggregation && yahooInterval === '60m',
      noteAr,
    };
  }

  // Standard range presets with upstream-safe lookbacks
  const rangeMap: Record<Exclude<ChartRangeId, 'custom'>, string> = {
    '1d': '1d',
    '7d': '5d',
    '1m': '1mo',
    '3m': '3mo',
    '6m': '6mo',
    '1y': '1y',
  };

  let yahooRange = rangeMap[range as Exclude<ChartRangeId, 'custom'>] ?? '1mo';

  if (timeframe === '1m') {
    if (range !== '1d' && range !== '7d') {
      yahooRange = '5d';
      noteAr = 'شموع الدقيقة الواحدة (1m) متاحة تاريخياً لآخر 5 أيام تداول من المصدر المباشر.';
    } else if (range === '7d') {
      yahooRange = '5d';
    }
  } else if (timeframe === '5m' || timeframe === '15m' || timeframe === '30m') {
    if (range === '3m' || range === '6m' || range === '1y') {
      yahooRange = '1mo';
      noteAr = `شموع ${timeframe} متاحة مباشرة حتى شهر واحد من المزود الحالي؛ للحصول على مدى أطول اختر 1H أو 4H أو 1D.`;
    }
  } else if (timeframe === '1D' && (range === '1d' || range === '7d')) {
    yahooRange = '1mo';
  } else if (timeframe === '1W' && (range === '1d' || range === '7d' || range === '1m')) {
    yahooRange = '1y';
  } else if (timeframe === '4H' && range === '1d') {
    yahooRange = '5d';
  }

  return {
    yahooInterval,
    queryParams: `interval=${yahooInterval}&range=${yahooRange}`,
    needs4hAggregation,
    noteAr,
  };
}

async function fetchYahooGoldCandles(
  timeframe: ChartTimeframeId,
  range: ChartRangeId,
  fromSec?: number,
  toSec?: number
): Promise<CandlesResponsePayload> {
  const mapped = mapYahooParams(timeframe, range, fromSec, toSec);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/GC=F?${mapped.queryParams}`;

  const raw = (await fetchJsonWithTimeout(url)) as {
    chart?: {
      result?: Array<{
        meta?: { symbol?: string };
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>;
            high?: Array<number | null>;
            low?: Array<number | null>;
            close?: Array<number | null>;
            volume?: Array<number | null>;
          }>;
        };
      }>;
    };
  };

  const result = raw.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0];
  const opens = quote?.open ?? [];
  const highs = quote?.high ?? [];
  const lows = quote?.low ?? [];
  const closes = quote?.close ?? [];
  const volumes = quote?.volume ?? [];

  const parsed: OhlcvCandle[] = [];
  const count = Math.min(
    timestamps.length,
    opens.length,
    highs.length,
    lows.length,
    closes.length
  );

  for (let i = 0; i < count; i++) {
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const c = closes[i];
    const v = volumes[i];
    if (
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(o) &&
      Number.isFinite(h) &&
      Number.isFinite(l) &&
      Number.isFinite(c) &&
      o > 0 &&
      h > 0 &&
      l > 0 &&
      c > 0
    ) {
      parsed.push({
        timestamp: timestamps[i] * 1000,
        open: o,
        high: Math.max(h, o, c),
        low: Math.min(l, o, c),
        close: c,
        volume: typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null,
      });
    }
  }

  const finalCandles = mapped.needs4hAggregation
    ? aggregateFourHourCandles(parsed)
    : parsed;

  if (finalCandles.length === 0) {
    throw new Error('NO_CANDLES_RETURNED');
  }

  const nonZeroVolumes = finalCandles.filter(
    (c) => typeof c.volume === 'number' && c.volume > 0
  ).length;
  const hasReliableVolume = nonZeroVolumes >= Math.max(3, Math.floor(finalCandles.length * 0.25));

  return {
    timeframe,
    range,
    symbol: 'XAU/USD (GC=F)',
    sourceNameAr: 'Yahoo Finance · عقود الذهب العالمية (GC=F)',
    hasReliableVolume,
    candles: finalCandles,
    fetchedAtMillis: Date.now(),
    noteAr: mapped.noteAr,
  };
}

async function fetchTwelveDataCandlesIfConfigured(
  timeframe: ChartTimeframeId,
  range: ChartRangeId,
  fromSec?: number,
  toSec?: number
): Promise<CandlesResponsePayload | null> {
  const apiKey = process.env.TWELVEDATA_API_KEY?.trim();
  if (!apiKey) return null;

  const tdIntervalMap: Record<ChartTimeframeId, string> = {
    '1m': '1min',
    '5m': '5min',
    '15m': '15min',
    '30m': '30min',
    '1H': '1h',
    '4H': '4h',
    '1D': '1day',
    '1W': '1week',
  };

  const outputSizeMap: Record<ChartRangeId, number> = {
    '1d': 120,
    '7d': 180,
    '1m': 240,
    '3m': 260,
    '6m': 260,
    '1y': 300,
    custom: 300,
  };

  let url = `https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=${
    tdIntervalMap[timeframe]
  }&outputsize=${outputSizeMap[range]}&apikey=${encodeURIComponent(apiKey)}`;

  if (range === 'custom' && typeof fromSec === 'number' && typeof toSec === 'number') {
    const startIso = new Date(fromSec * 1000).toISOString().slice(0, 19);
    const endIso = new Date(toSec * 1000).toISOString().slice(0, 19);
    url += `&start_date=${encodeURIComponent(startIso)}&end_date=${encodeURIComponent(endIso)}`;
  }

  const raw = (await fetchJsonWithTimeout(url)) as {
    status?: string;
    values?: Array<{
      datetime?: string;
      open?: string;
      high?: string;
      low?: string;
      close?: string;
      volume?: string;
    }>;
  };

  if (raw.status === 'error' || !Array.isArray(raw.values) || raw.values.length === 0) {
    return null;
  }

  const candles: OhlcvCandle[] = raw.values
    .map((item) => {
      const ts = item.datetime ? Date.parse(item.datetime) : NaN;
      const open = Number(item.open);
      const high = Number(item.high);
      const low = Number(item.low);
      const close = Number(item.close);
      const vol = item.volume !== undefined ? Number(item.volume) : NaN;
      return {
        timestamp: ts,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(vol) && vol >= 0 ? vol : null,
      };
    })
    .filter(
      (c) =>
        Number.isFinite(c.timestamp) &&
        Number.isFinite(c.open) &&
        Number.isFinite(c.high) &&
        Number.isFinite(c.low) &&
        Number.isFinite(c.close) &&
        c.open > 0 &&
        c.close > 0
    )
    .reverse();

  if (candles.length === 0) return null;

  const nonZeroVols = candles.filter((c) => typeof c.volume === 'number' && c.volume > 0).length;

  return {
    timeframe,
    range,
    symbol: 'XAU/USD',
    sourceNameAr: 'Twelve Data · XAU/USD مباشر',
    hasReliableVolume: nonZeroVols >= Math.max(3, Math.floor(candles.length * 0.25)),
    candles,
    fetchedAtMillis: Date.now(),
  };
}

async function fetchRealGoldCandles(
  timeframe: ChartTimeframeId,
  range: ChartRangeId,
  fromSec?: number,
  toSec?: number
): Promise<CandlesResponsePayload> {
  try {
    const td = await fetchTwelveDataCandlesIfConfigured(timeframe, range, fromSec, toSec);
    if (td) return td;
  } catch {
    // Fall through cleanly to Yahoo Finance real gold futures series
  }
  return fetchYahooGoldCandles(timeframe, range, fromSec, toSec);
}

async function createAppServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/market/providers', (_req: Request, res: Response) => {
    res.json({ providers: getProviderAvailability() });
  });

  app.get('/api/market/global', async (req: Request, res: Response) => {
    const requestedRaw =
      typeof req.query.provider === 'string' ? req.query.provider.trim() : 'auto';

    if (!ALLOWED_GOLD_PROVIDERS.has(requestedRaw as GoldProviderId)) {
      res.status(400).json({
        error: 'معرف المصدر غير صالح.',
        providers: getProviderAvailability(),
      });
      return;
    }

    const provider = requestedRaw as GoldProviderId;

    const providerMap: Record<
      Exclude<GoldProviderId, 'auto'>,
      () => Promise<GlobalGoldQuotePayload>
    > = {
      goldprice_org: fetchFromGoldPriceOrg,
      gold_api_com: fetchFromGoldApiCom,
      goldapi_io: fetchFromGoldApiIo,
      metalprice_api: fetchFromMetalpriceApi,
      twelvedata: fetchFromTwelveData,
    };

    const order: Array<Exclude<GoldProviderId, 'auto'>> =
      provider === 'auto'
        ? [
            ...(process.env.GOLDAPI_IO_KEY?.trim() ? (['goldapi_io'] as const) : []),
            ...(process.env.TWELVEDATA_API_KEY?.trim() ? (['twelvedata'] as const) : []),
            ...(process.env.METALPRICE_API_KEY?.trim()
              ? (['metalprice_api'] as const)
              : []),
            'goldprice_org',
            'gold_api_com',
          ]
        : [provider];

    const failures: string[] = [];

    for (const candidate of order) {
      try {
        const quote = await providerMap[candidate]();
        res.json({
          quote,
          providers: getProviderAvailability(),
        });
        return;
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'NETWORK_ERROR';
        failures.push(`${candidate}:${reason}`);
        if (provider !== 'auto' && reason === 'API_KEY_NOT_CONFIGURED') {
          res.status(422).json({
            error:
              'مفتاح API لهذا المصدر غير مُعد في متغيرات البيئة على الخادم. اختر مصدراً آخر أو أضف المفتاح في Secrets.',
            providers: getProviderAvailability(),
          });
          return;
        }
      }
    }

    res.status(503).json({
      error:
        'تعذر جلب سعر الذهب العالمي من المصادر المتاحة حالياً. يعرض التطبيق آخر بيانات مخزنة محلياً إن وجدت.',
      details: failures,
      providers: getProviderAvailability(),
    });
  });

  app.get('/api/market/fx', async (_req: Request, res: Response) => {
    try {
      const raw = (await fetchJsonWithTimeout(
        'https://open.er-api.com/v6/latest/USD'
      )) as {
        result?: string;
        time_last_update_unix?: number;
        rates?: { YER?: number; SAR?: number; AED?: number; EUR?: number };
      };

      const yerRate = raw.rates?.YER;
      if (typeof yerRate !== 'number' || !Number.isFinite(yerRate) || yerRate <= 0) {
        throw new Error('INVALID_FX_PAYLOAD');
      }

      res.json({
        fx: {
          usdToYerInternational: yerRate,
          usdToSar: raw.rates?.SAR ?? null,
          usdToAed: raw.rates?.AED ?? null,
          usdToEur: raw.rates?.EUR ?? null,
          sourceNameAr: 'Open Exchange Rates (مرجعي دولي — ليس سعر السوق الميداني في صنعاء)',
          fetchedAtMillis:
            typeof raw.time_last_update_unix === 'number'
              ? raw.time_last_update_unix * 1000
              : Date.now(),
        },
      });
    } catch {
      res.status(503).json({
        error:
          'تعذر تحديث سعر الصرف الدولي حالياً. يعتمد التطبيق على آخر سعر صرف محفوظ محلياً.',
      });
    }
  });

  app.get('/api/market/candles', async (req: Request, res: Response) => {
    const tfRaw =
      typeof req.query.timeframe === 'string' ? req.query.timeframe.trim() : '1H';
    const rangeRaw =
      typeof req.query.range === 'string' ? req.query.range.trim() : '1m';

    if (!ALLOWED_TIMEFRAME_SET.has(tfRaw)) {
      res.status(400).json({ error: 'الفترة الزمنية غير صالحة.' });
      return;
    }
    if (!ALLOWED_RANGE_SET.has(rangeRaw)) {
      res.status(400).json({ error: 'المدى التاريخي غير صالح.' });
      return;
    }

    const timeframe = tfRaw as ChartTimeframeId;
    const range = rangeRaw as ChartRangeId;
    let fromSec: number | undefined;
    let toSec: number | undefined;

    if (range === 'custom') {
      const parsedFrom = Number(req.query.from);
      const parsedTo = Number(req.query.to);
      const MIN_EPOCH = 946684800; // 2000-01-01
      const MAX_EPOCH = Math.floor(Date.now() / 1000) + 86400;
      const MAX_SPAN = 5 * 366 * 86400;

      if (
        !Number.isInteger(parsedFrom) ||
        !Number.isInteger(parsedTo) ||
        parsedFrom < MIN_EPOCH ||
        parsedTo > MAX_EPOCH ||
        parsedFrom >= parsedTo ||
        parsedTo - parsedFrom > MAX_SPAN
      ) {
        res.status(400).json({
          error: 'نطاق التاريخ المخصص غير صالح. يرجى اختيار تاريخ بداية أقدم من تاريخ النهاية.',
        });
        return;
      }
      fromSec = parsedFrom;
      toSec = parsedTo;
    }

    try {
      const payload = await fetchRealGoldCandles(timeframe, range, fromSec, toSec);
      res.json(payload);
    } catch {
      res.status(503).json({
        error:
          'تعذر جلب بيانات الشموع التاريخية الحقيقية حالياً. يعرض التطبيق آخر سلسلة محفوظة محلياً إن وجدت.',
      });
    }
  });

  app.get('/api/market/multi-timeframe', async (_req: Request, res: Response) => {
    const defaultRangeForTf: Record<ChartTimeframeId, ChartRangeId> = {
      '1m': '1d',
      '5m': '7d',
      '15m': '7d',
      '30m': '1m',
      '1H': '1m',
      '4H': '3m',
      '1D': '1y',
      '1W': '1y',
    };

    try {
      const results = await Promise.all(
        ALLOWED_TIMEFRAMES.map(async (tf) => {
          try {
            const payload = await fetchRealGoldCandles(tf, defaultRangeForTf[tf]);
            return {
              timeframe: tf,
              ok: true as const,
              sourceNameAr: payload.sourceNameAr,
              hasReliableVolume: payload.hasReliableVolume,
              candles: payload.candles,
              fetchedAtMillis: payload.fetchedAtMillis,
            };
          } catch {
            return {
              timeframe: tf,
              ok: false as const,
              sourceNameAr: '',
              hasReliableVolume: false,
              candles: [] as OhlcvCandle[],
              fetchedAtMillis: Date.now(),
            };
          }
        })
      );

      const anySuccess = results.some((r) => r.ok && r.candles.length > 0);
      if (!anySuccess) {
        res.status(503).json({
          error:
            'تعذر جلب بيانات التحليل متعدد الفترات من المصدر حالياً. يرجى المحاولة لاحقاً.',
        });
        return;
      }

      res.json({
        fetchedAtMillis: Date.now(),
        timeframes: results,
      });
    } catch {
      res.status(503).json({
        error: 'تعذر تحديث بيانات التحليل متعدد الفترات حالياً.',
      });
    }
  });

  // Stage 5: Real Macro & Gold News Drivers (DXY, US 10Y Yield, and public Gold RSS headlines)
  interface MacroDriverQuote {
    symbol: string;
    labelAr: string;
    value: number;
    changePercent: number;
    goldImpact: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    impactSummaryAr: string;
  }

  interface MacroHeadlineItem {
    title: string;
    source: string;
    publishedAt: string | null;
    link: string | null;
    goldImpact: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  }

  const BULLISH_GOLD_KEYWORDS = [
    'rate cut',
    'cuts rates',
    'dovish',
    'inflation rises',
    'inflation jumps',
    'safe haven',
    'safe-haven',
    'geopolitical',
    'central bank',
    'dollar falls',
    'dollar weakens',
    'weaker dollar',
    'yields fall',
    'gold rises',
    'gold surges',
    'gold rallies',
    'record high',
    'tariff',
    'recession',
  ];

  const BEARISH_GOLD_KEYWORDS = [
    'rate hike',
    'hawkish',
    'stronger dollar',
    'dollar surges',
    'dollar rallies',
    'yields surge',
    'yields rise',
    'gold falls',
    'gold drops',
    'gold slides',
    'profit taking',
    'profit-taking',
    'risk-on',
    'ceasefire',
    'easing tensions',
  ];

  function decodeXmlEntities(input: string): string {
    return input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function sanitizeHttpUrl(raw: string): string | null {
    const cleaned = decodeXmlEntities(raw);
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  function classifyGoldHeadline(title: string): 'BULLISH' | 'BEARISH' | 'NEUTRAL' {
    const lower = title.toLowerCase();
    let bullHits = 0;
    let bearHits = 0;
    for (const kw of BULLISH_GOLD_KEYWORDS) {
      if (lower.includes(kw)) bullHits += 1;
    }
    for (const kw of BEARISH_GOLD_KEYWORDS) {
      if (lower.includes(kw)) bearHits += 1;
    }
    if (bullHits > bearHits) return 'BULLISH';
    if (bearHits > bullHits) return 'BEARISH';
    return 'NEUTRAL';
  }

  async function fetchYahooMacroDriver(
    symbol: 'DX-Y.NYB' | '^TNX',
    labelAr: string
  ): Promise<MacroDriverQuote | null> {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        symbol
      )}?interval=1d&range=5d`;
      const raw = (await fetchJsonWithTimeout(url)) as {
        chart?: {
          result?: Array<{
            meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
            indicators?: { quote?: Array<{ close?: Array<number | null> }> };
          }>;
        };
      };
      const entry = raw.chart?.result?.[0];
      if (!entry) return null;

      const closes = (entry.indicators?.quote?.[0]?.close ?? []).filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
      );
      const current =
        typeof entry.meta?.regularMarketPrice === 'number' &&
        Number.isFinite(entry.meta.regularMarketPrice)
          ? entry.meta.regularMarketPrice
          : closes.length > 0
          ? closes[closes.length - 1]
          : null;
      const previous =
        closes.length >= 2
          ? closes[closes.length - 2]
          : typeof entry.meta?.chartPreviousClose === 'number'
          ? entry.meta.chartPreviousClose
          : null;

      if (current === null || previous === null || previous <= 0) return null;
      const changePercent = ((current - previous) / previous) * 100;

      // Inverse correlation for both US Dollar Index (DXY) and US 10Y Treasury Yield
      const threshold = symbol === 'DX-Y.NYB' ? 0.18 : 0.6;
      let goldImpact: 'BULLISH' | 'BEARISH' | 'NEUTRAL' = 'NEUTRAL';
      let impactSummaryAr = 'تغير محدود ذو أثر محايد حالياً على الذهب.';

      if (changePercent <= -threshold) {
        goldImpact = 'BULLISH';
        impactSummaryAr =
          symbol === 'DX-Y.NYB'
            ? 'تراجع مؤشر الدولار يدعم عادةً ارتفاع الذهب المقوّم بالدولار.'
            : 'انخفاض عائد السندات الأمريكية يقلل تكلفة الفرصة البديلة ويدعم الذهب.';
      } else if (changePercent >= threshold) {
        goldImpact = 'BEARISH';
        impactSummaryAr =
          symbol === 'DX-Y.NYB'
            ? 'ارتفاع مؤشر الدولار يضغط عادةً على أسعار الذهب عالمياً.'
            : 'ارتفاع عائد السندات الأمريكية يزيد الضغط البيعي على الذهب.';
      }

      return {
        symbol,
        labelAr,
        value: current,
        changePercent,
        goldImpact,
        impactSummaryAr,
      };
    } catch {
      return null;
    }
  }

  async function fetchGoldRssHeadlines(): Promise<MacroHeadlineItem[]> {
    const fixedFeedUrls = [
      'https://news.google.com/rss/search?q=gold+price+XAU+OR+%22Federal+Reserve%22+gold&hl=en-US&gl=US&ceid=US:en',
      'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F&region=US&lang=en-US',
    ];

    for (const feedUrl of fixedFeedUrls) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(feedUrl, {
          signal: controller.signal,
          headers: {
            Accept: 'application/rss+xml, application/xml, text/xml',
            'User-Agent': 'AlKamelGoldMarket/1.0',
          },
        });
        if (!res.ok) continue;
        const xml = await res.text();
        const items: MacroHeadlineItem[] = [];
        const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];

        for (const block of itemMatches.slice(0, 8)) {
          const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
          const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '';
          const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? '';
          const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? '';

          const title = decodeXmlEntities(titleRaw);
          if (!title) continue;

          items.push({
            title,
            source: decodeXmlEntities(sourceRaw) || 'مصدر إخباري اقتصادي',
            publishedAt: pubDateRaw ? decodeXmlEntities(pubDateRaw) : null,
            link: linkRaw ? sanitizeHttpUrl(linkRaw) : null,
            goldImpact: classifyGoldHeadline(title),
          });
        }

        if (items.length > 0) {
          return items;
        }
      } catch {
        // Try next fixed RSS feed
      } finally {
        clearTimeout(timeout);
      }
    }

    return [];
  }

  app.get('/api/market/macro-signals', async (_req: Request, res: Response) => {
    try {
      const [dxy, us10y, headlines] = await Promise.all([
        fetchYahooMacroDriver('DX-Y.NYB', 'مؤشر الدولار الأمريكي (DXY)'),
        fetchYahooMacroDriver('^TNX', 'عائد السندات الأمريكية 10 سنوات (US10Y)'),
        fetchGoldRssHeadlines(),
      ]);

      const drivers: MacroDriverQuote[] = [dxy, us10y].filter(
        (d): d is MacroDriverQuote => d !== null
      );

      const available = drivers.length > 0 || headlines.length > 0;
      if (!available) {
        res.status(503).json({
          error:
            'تعذر جلب المؤشرات الاقتصادية والأخبار الحقيقية حالياً. سيتم اعتبار هذا المحور غير مكتمل تلقائياً.',
        });
        return;
      }

      res.json({
        available: true,
        fetchedAtMillis: Date.now(),
        sourceNameAr: 'Yahoo Finance Macro (DXY / US10Y) + موجز أخبار الذهب الاقتصادي',
        drivers,
        headlines,
      });
    } catch {
      res.status(503).json({
        error: 'تعذر تحديث بيانات الأخبار والمؤشرات الاقتصادية حالياً.',
      });
    }
  });

  // =========================================================================
  // Stage 6: Real Economic News, Economic Calendar, and Multi-Market Watchlist
  // =========================================================================

  type NewsTopicId = 'all' | 'gold' | 'fed_usd' | 'inflation_jobs' | 'central_banks' | 'geopolitics';

  const NEWS_TOPIC_FEEDS: Record<NewsTopicId, { labelAr: string; urls: string[] }> = {
    all: {
      labelAr: 'كافة الأخبار الاقتصادية',
      urls: [
        'https://news.google.com/rss/search?q=gold+price+OR+XAU+OR+%22Federal+Reserve%22+OR+inflation+OR+%22central+bank+gold%22&hl=en-US&gl=US&ceid=US:en',
        'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F&region=US&lang=en-US',
      ],
    },
    gold: {
      labelAr: 'الذهب والأسواق',
      urls: [
        'https://news.google.com/rss/search?q=%22gold+price%22+OR+%22spot+gold%22+OR+XAUUSD&hl=en-US&gl=US&ceid=US:en',
        'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F&region=US&lang=en-US',
      ],
    },
    fed_usd: {
      labelAr: 'الفائدة والدولار والفيدرالي',
      urls: [
        'https://news.google.com/rss/search?q=%22Federal+Reserve%22+interest+rate+OR+%22US+dollar%22+gold&hl=en-US&gl=US&ceid=US:en',
      ],
    },
    inflation_jobs: {
      labelAr: 'التضخم والوظائف والناتج المحلي',
      urls: [
        'https://news.google.com/rss/search?q=US+CPI+inflation+OR+payrolls+unemployment+GDP+gold&hl=en-US&gl=US&ceid=US:en',
      ],
    },
    central_banks: {
      labelAr: 'البنوك المركزية ومشتريات الذهب',
      urls: [
        'https://news.google.com/rss/search?q=%22central+bank%22+gold+reserves+buying+bullion&hl=en-US&gl=US&ceid=US:en',
      ],
    },
    geopolitics: {
      labelAr: 'الأزمات الجيوسياسية والعقوبات',
      urls: [
        'https://news.google.com/rss/search?q=geopolitical+tension+OR+sanctions+OR+war+safe+haven+gold&hl=en-US&gl=US&ceid=US:en',
      ],
    },
  };

  function detectNewsTopicAr(title: string): { topicId: Exclude<NewsTopicId, 'all'>; topicAr: string } {
    const l = title.toLowerCase();
    if (l.includes('central bank') || l.includes('reserves') || l.includes('pboc') || l.includes('imf')) {
      return { topicId: 'central_banks', topicAr: 'البنوك المركزية ومشتريات الذهب' };
    }
    if (l.includes('war') || l.includes('conflict') || l.includes('geopolit') || l.includes('sanction') || l.includes('tariff') || l.includes('crisis')) {
      return { topicId: 'geopolitics', topicAr: 'الأزمات الجيوسياسية والاقتصادية' };
    }
    if (l.includes('cpi') || l.includes('inflation') || l.includes('payroll') || l.includes('jobs') || l.includes('unemployment') || l.includes('gdp') || l.includes('pce')) {
      return { topicId: 'inflation_jobs', topicAr: 'التضخم والوظائف والناتج المحلي' };
    }
    if (l.includes('fed') || l.includes('powell') || l.includes('rate') || l.includes('dollar') || l.includes('treasury') || l.includes('yield')) {
      return { topicId: 'fed_usd', topicAr: 'الفيدرالي والفائدة والدولار' };
    }
    return { topicId: 'gold', topicAr: 'سوق الذهب العالمي' };
  }

  function analyzeNewsImpactOnGold(title: string): {
    impactDirection: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    impactStrength: 'STRONG' | 'MEDIUM' | 'WEAK';
    summaryAr: string;
    expectedEffectAr: string;
    topicId: Exclude<NewsTopicId, 'all'>;
    topicAr: string;
  } {
    const l = title.toLowerCase();
    const { topicId, topicAr } = detectNewsTopicAr(title);
    const strongKeywords = [
      'federal reserve',
      'fomc',
      'rate cut',
      'rate hike',
      'cpi',
      'inflation',
      'payroll',
      'central bank',
      'record high',
      'war',
      'sanctions',
      'recession',
      'tariff',
    ];
    const strongHits = strongKeywords.filter((k) => l.includes(k)).length;
    const rawImpact = classifyGoldHeadline(title);
    const impactDirection: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' =
      rawImpact === 'BULLISH' ? 'POSITIVE' : rawImpact === 'BEARISH' ? 'NEGATIVE' : 'NEUTRAL';

    const impactStrength: 'STRONG' | 'MEDIUM' | 'WEAK' =
      strongHits >= 2 || (strongHits >= 1 && impactDirection !== 'NEUTRAL')
        ? 'STRONG'
        : impactDirection !== 'NEUTRAL' || strongHits === 1
        ? 'MEDIUM'
        : 'WEAK';

    let summaryAr: string;
    let expectedEffectAr: string;

    if (impactDirection === 'POSITIVE') {
      summaryAr = `خبر اقتصادي مصنّف ضمن محور (${topicAr}) يحمل مؤشرات داعمة للطلب التحوطي أو لتراجع ضغوط الدولار والعوائد أمام الذهب.`;
      expectedEffectAr =
        impactStrength === 'STRONG'
          ? 'تأثير إيجابي قوي محتمل يدعم ارتفاع الأونصة عالمياً ويزيد زخم الشراء.'
          : 'تأثير إيجابي متوسط محتمل يعزز تماسك الذهب أو يحد من الضغوط البيعية.';
    } else if (impactDirection === 'NEGATIVE') {
      summaryAr = `خبر اقتصادي ضمن محور (${topicAr}) يعكس عوامل قد تدعم قوة الدولار أو ارتفاع العوائد أو جني الأرباح في أسواق المعادن.`;
      expectedEffectAr =
        impactStrength === 'STRONG'
          ? 'تأثير سلبي قوي محتمل قد يضغط على سعر الأونصة عالمياً نحو مستويات دعم أدنى.'
          : 'تأثير سلبي متوسط محتمل قد يبطئ الصعود أو يسبب تذبذباً تصحيحياً.';
    } else {
      summaryAr = `تغطية إخبارية حقيقية ضمن محور (${topicAr}) تتابع تطورات السوق دون إشارة اتجاهية حاسمة بمفردها.`;
      expectedEffectAr =
        'تأثير محايد حالياً؛ يُنصح بقراءته مع حركة مؤشر الدولار والبيانات الرسمية القادمة.';
    }

    return {
      impactDirection,
      impactStrength,
      summaryAr,
      expectedEffectAr,
      topicId,
      topicAr,
    };
  }

  app.get('/api/market/news', async (req: Request, res: Response) => {
    const rawTopic = typeof req.query.topic === 'string' ? req.query.topic.trim() : 'all';
    const topic: NewsTopicId = rawTopic in NEWS_TOPIC_FEEDS ? (rawTopic as NewsTopicId) : 'all';
    const feedSpec = NEWS_TOPIC_FEEDS[topic];

    try {
      const seenTitles = new Set<string>();
      const collected: Array<{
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
      }> = [];

      for (const feedUrl of feedSpec.urls) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9000);
        try {
          const r = await fetch(feedUrl, {
            signal: controller.signal,
            headers: {
              Accept: 'application/rss+xml, application/xml, text/xml',
              'User-Agent': 'AlKamelGoldMarket/1.0',
            },
          });
          if (!r.ok) continue;
          const xml = await r.text();
          const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
          for (const block of blocks.slice(0, 18)) {
            const title = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
            if (!title) continue;
            const normKey = title.toLowerCase().slice(0, 80);
            if (seenTitles.has(normKey)) continue;
            seenTitles.add(normKey);

            const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '';
            const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? '';
            const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? '';

            const pubClean = pubDateRaw ? decodeXmlEntities(pubDateRaw) : null;
            const parsedMillis = pubClean ? Date.parse(pubClean) : NaN;
            const analysis = analyzeNewsImpactOnGold(title);

            collected.push({
              id: `news_${collected.length}_${Number.isFinite(parsedMillis) ? parsedMillis : Date.now()}`,
              title,
              source: decodeXmlEntities(sourceRaw) || 'مصدر إخباري اقتصادي',
              publishedAt: pubClean,
              publishedAtMillis: Number.isFinite(parsedMillis) ? parsedMillis : null,
              link: linkRaw ? sanitizeHttpUrl(linkRaw) : null,
              topicId: analysis.topicId,
              topicAr: analysis.topicAr,
              summaryAr: analysis.summaryAr,
              expectedEffectAr: analysis.expectedEffectAr,
              impactDirection: analysis.impactDirection,
              impactStrength: analysis.impactStrength,
            });
          }
        } catch {
          // Continue to next fixed feed
        } finally {
          clearTimeout(timeout);
        }
      }

      if (collected.length === 0) {
        res.status(503).json({
          error:
            'تعذر جلب الأخبار الاقتصادية الحقيقية حالياً من المصادر المعتمدة. لا يعرض التطبيق أي أخبار مختلقة.',
        });
        return;
      }

      collected.sort((a, b) => (b.publishedAtMillis ?? 0) - (a.publishedAtMillis ?? 0));

      res.json({
        topic,
        topicLabelAr: feedSpec.labelAr,
        fetchedAtMillis: Date.now(),
        sourceNameAr: 'Google News Economy & Yahoo Finance Gold RSS',
        items: collected.slice(0, 20),
      });
    } catch {
      res.status(503).json({
        error: 'تعذر تحديث الأخبار الاقتصادية حالياً.',
      });
    }
  });

  const COUNTRY_AR_MAP: Record<string, string> = {
    USD: 'الولايات المتحدة',
    EUR: 'منطقة اليورو',
    GBP: 'المملكة المتحدة',
    JPY: 'اليابان',
    CNY: 'الصين',
    CHF: 'سويسرا',
    CAD: 'كندا',
    AUD: 'أستراليا',
    NZD: 'نيوزيلندا',
  };

  function translateCalendarEventAr(title: string, country: string): {
    titleAr: string;
    goldImpactAr: string;
  } {
    const l = title.toLowerCase();
    const isUsd = country === 'USD';
    if (l.includes('cpi') || l.includes('inflation')) {
      return {
        titleAr: 'بيانات التضخم (مؤشر أسعار المستهلك CPI)',
        goldImpactAr: isUsd
          ? 'قراءة أعلى من المتوقع قد ترفع توقعات الفائدة وتضغط على الذهب مؤقتاً، بينما تراجع التضخم يدعم صعود الذهب.'
          : 'تؤثر على سياسة البنك المركزي للعملة وحركة الدولار المقابل للذهب.',
      };
    }
    if (l.includes('pce')) {
      return {
        titleAr: 'مؤشر نفقات الاستهلاك الشخصي (PCE)',
        goldImpactAr:
          'المقياس المفضل للفيدرالي للتضخم؛ تباطؤه يدعم خفض الفائدة وصعود الذهب، وارتفاعه يضغط على الذهب.',
      };
    }
    if (l.includes('non-farm') || l.includes('payroll') || l.includes('employment') || l.includes('unemployment') || l.includes('jobless')) {
      return {
        titleAr: 'بيانات سوق العمل والوظائف والبطالة',
        goldImpactAr: isUsd
          ? 'ضعف بيانات الوظائف أو ارتفاع البطالة يضعف الدولار ويدعم الذهب، بينما قوة الوظائف تضغط على الذهب.'
          : 'مؤشر رئيسي لنشاط الاقتصاد وتوجهات الفائدة المرتبطة بسوق المعادن.',
      };
    }
    if (l.includes('fomc') || l.includes('federal funds') || l.includes('interest rate') || l.includes('rate statement') || l.includes('powell')) {
      return {
        titleAr: 'قرار الفائدة / تصريحات البنك المركزي',
        goldImpactAr:
          'شديد التأثير على الذهب؛ أي لهجة تيسيرية أو خفض للفائدة يدعم الذهب بقوة، والتشديد النقدي يضغط عليه.',
      };
    }
    if (l.includes('gdp')) {
      return {
        titleAr: 'الناتج المحلي الإجمالي (GDP)',
        goldImpactAr:
          'تباطؤ النمو يعزز الطلب التحوطي على الذهب كملاذ آمن، بينما النمو القوي يدعم الدولار ويحد من صعود الذهب.',
      };
    }
    if (l.includes('retail sales')) {
      return {
        titleAr: 'مبيعات التجزئة',
        goldImpactAr:
          'ارتفاع الإنفاق الاستهلاكي يدعم الدولار وقد يضغط على الذهب، وتراجعه يدعم الذهب.',
      };
    }
    if (l.includes('pmi') || l.includes('ism')) {
      return {
        titleAr: 'مؤشر مديري المشتريات (PMI / ISM)',
        goldImpactAr:
          'قراءة دون 50 تشير لانكماش النشاط وتدعم الذهب كملاذ آمن، بينما القراءة القوية تدعم العملة المحلية.',
      };
    }
    if (l.includes('ppi')) {
      return {
        titleAr: 'مؤشر أسعار المنتجين (PPI)',
        goldImpactAr:
          'مؤشر مبكر لضغوط التضخم؛ قراءته المفاجئة تحرك عوائد السندات والدولار والذهب مباشرة.',
      };
    }
    return {
      titleAr: title,
      goldImpactAr: isUsd
        ? 'بيان اقتصادي أمريكي يؤثر عبر حركة مؤشر الدولار (DXY) وعوائد السندات الأمريكية على سعر الذهب.'
        : 'بيان اقتصادي دولي ذو تأثير غير مباشر على الذهب عبر تقلبات العملات العالمية.',
    };
  }

  app.get('/api/market/calendar', async (_req: Request, res: Response) => {
    const urls = [
      'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
      'https://nfs.faireconomy.media/ff_calendar_nextweek.json',
    ];

    try {
      const results = await Promise.all(
        urls.map((u) => fetchJsonWithTimeout(u).catch(() => null))
      );

      interface RawCalendarItem {
        title?: string;
        country?: string;
        date?: string;
        impact?: string;
        forecast?: string;
        previous?: string;
        actual?: string;
      }

      const seen = new Set<string>();
      const events: Array<{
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
      }> = [];

      for (const batch of results) {
        if (!Array.isArray(batch)) continue;
        for (const raw of batch as RawCalendarItem[]) {
          const title = typeof raw.title === 'string' ? raw.title.trim() : '';
          const country = typeof raw.country === 'string' ? raw.country.trim().toUpperCase() : '';
          const dateIso = typeof raw.date === 'string' ? raw.date.trim() : '';
          const impRaw = typeof raw.impact === 'string' ? raw.impact.trim().toLowerCase() : '';

          if (!title || !dateIso || impRaw === 'holiday') continue;
          const ts = Date.parse(dateIso);
          if (!Number.isFinite(ts)) continue;

          const dedupKey = `${dateIso}_${country}_${title}`;
          if (seen.has(dedupKey)) continue;
          seen.add(dedupKey);

          const importance: 'HIGH' | 'MEDIUM' | 'LOW' =
            impRaw === 'high' ? 'HIGH' : impRaw === 'medium' ? 'MEDIUM' : 'LOW';
          const importanceLabelAr =
            importance === 'HIGH' ? 'مرتفع' : importance === 'MEDIUM' ? 'متوسط' : 'منخفض';

          const translated = translateCalendarEventAr(title, country);
          const cleanOpt = (v?: string) =>
            typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;

          events.push({
            id: `cal_${ts}_${country}_${events.length}`,
            title,
            titleAr: translated.titleAr,
            countryCode: country || 'GLOBAL',
            countryNameAr: COUNTRY_AR_MAP[country] ?? (country || 'عالمي'),
            dateIso,
            timestampMillis: ts,
            importance,
            importanceLabelAr,
            forecast: cleanOpt(raw.forecast),
            previous: cleanOpt(raw.previous),
            actual: cleanOpt(raw.actual),
            goldImpactAr: translated.goldImpactAr,
          });
        }
      }

      if (events.length === 0) {
        res.status(503).json({
          error:
            'تعذر جلب أحداث التقويم الاقتصادي الحقيقية حالياً. لا يعرض التطبيق أي أحداث مختلقة.',
        });
        return;
      }

      events.sort((a, b) => a.timestampMillis - b.timestampMillis);

      res.json({
        fetchedAtMillis: Date.now(),
        sourceNameAr: 'ForexFactory / FairEconomy Economic Calendar (بيانات حقيقية)',
        events: events.slice(0, 60),
      });
    } catch {
      res.status(503).json({
        error: 'تعذر تحديث التقويم الاقتصادي حالياً.',
      });
    }
  });

  const ALLOWED_WATCHLIST_CATALOG: Record<
    string,
    { symbol: string; titleAr: string; unitAr: string; currency: 'USD' | 'PTS' | 'PCT'; categoryAr: string }
  > = {
    'GC=F': { symbol: 'GC=F', titleAr: 'الذهب العالمي (XAU/USD)', unitAr: 'دولار / أونصة', currency: 'USD', categoryAr: 'معادن ثمينة' },
    'SI=F': { symbol: 'SI=F', titleAr: 'الفضة العالمية (XAG/USD)', unitAr: 'دولار / أونصة', currency: 'USD', categoryAr: 'معادن ثمينة' },
    'DX-Y.NYB': { symbol: 'DX-Y.NYB', titleAr: 'مؤشر الدولار الأمريكي (DXY)', unitAr: 'نقطة', currency: 'PTS', categoryAr: 'العملات' },
    '^TNX': { symbol: '^TNX', titleAr: 'عائد السندات الأمريكية 10 سنوات', unitAr: '%', currency: 'PCT', categoryAr: 'السندات' },
    'PL=F': { symbol: 'PL=F', titleAr: 'البلاتين العالمي (XPT/USD)', unitAr: 'دولار / أونصة', currency: 'USD', categoryAr: 'معادن ثمينة' },
    'CL=F': { symbol: 'CL=F', titleAr: 'النفط الخام الأمريكي (WTI)', unitAr: 'دولار / برميل', currency: 'USD', categoryAr: 'الطاقة' },
    'EURUSD=X': { symbol: 'EURUSD=X', titleAr: 'اليورو / الدولار (EUR/USD)', unitAr: 'سعر صرف', currency: 'USD', categoryAr: 'العملات' },
    'GBPUSD=X': { symbol: 'GBPUSD=X', titleAr: 'الإسترليني / الدولار (GBP/USD)', unitAr: 'سعر صرف', currency: 'USD', categoryAr: 'العملات' },
  };

  app.get('/api/market/watchlist-quotes', async (req: Request, res: Response) => {
    const rawSymbols =
      typeof req.query.symbols === 'string' && req.query.symbols.trim().length > 0
        ? req.query.symbols.split(',').map((s) => s.trim())
        : ['GC=F', 'SI=F', 'DX-Y.NYB'];

    const validatedSymbols = Array.from(
      new Set(rawSymbols.filter((s) => s in ALLOWED_WATCHLIST_CATALOG))
    ).slice(0, 8);

    if (validatedSymbols.length === 0) {
      res.status(400).json({ error: 'رموز الأصول المطلوبة غير مدعومة ضمن القائمة المعتمدة.' });
      return;
    }

    try {
      const quotes = await Promise.all(
        validatedSymbols.map(async (sym) => {
          const metaInfo = ALLOWED_WATCHLIST_CATALOG[sym];
          try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
              sym
            )}?interval=1h&range=5d`;
            const raw = (await fetchJsonWithTimeout(url)) as {
              chart?: {
                result?: Array<{
                  meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
                  indicators?: { quote?: Array<{ close?: Array<number | null> }> };
                }>;
              };
            };
            const entry = raw.chart?.result?.[0];
            if (!entry) return null;
            const closes = (entry.indicators?.quote?.[0]?.close ?? []).filter(
              (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
            );
            const price =
              typeof entry.meta?.regularMarketPrice === 'number' &&
              Number.isFinite(entry.meta.regularMarketPrice)
                ? entry.meta.regularMarketPrice
                : closes.length > 0
                ? closes[closes.length - 1]
                : null;
            const prev =
              typeof entry.meta?.chartPreviousClose === 'number' &&
              entry.meta.chartPreviousClose > 0
                ? entry.meta.chartPreviousClose
                : closes.length >= 2
                ? closes[0]
                : null;
            if (price === null) return null;

            const changeAmount = prev !== null ? price - prev : null;
            const changePercent =
              changeAmount !== null && prev !== null && prev > 0
                ? (changeAmount / prev) * 100
                : null;

            return {
              symbol: sym,
              titleAr: metaInfo.titleAr,
              unitAr: metaInfo.unitAr,
              currency: metaInfo.currency,
              categoryAr: metaInfo.categoryAr,
              price,
              changeAmount,
              changePercent,
              sparkline: closes.slice(-24),
              fetchedAtMillis: Date.now(),
            };
          } catch {
            return null;
          }
        })
      );

      const validQuotes = quotes.filter((q): q is NonNullable<typeof q> => q !== null);
      if (validQuotes.length === 0) {
        res.status(503).json({
          error: 'تعذر جلب أسعار قائمة المتابعة حالياً. يعرض التطبيق آخر القراءات المخزنة محلياً.',
        });
        return;
      }

      res.json({
        fetchedAtMillis: Date.now(),
        sourceNameAr: 'Yahoo Finance Multi-Asset Quotes',
        quotes: validQuotes,
      });
    } catch {
      res.status(503).json({ error: 'تعذر تحديث أسعار قائمة المتابعة حالياً.' });
    }
  });

  // Independent «صنعاء» Direct Local Market Sources Monitor (Public Yemeni HTML + RSS)
  function normalizeArabicDigitsServer(input: string): string {
    const map: Record<string, string> = {
      '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
      '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
      '٬': ',', '٫': '.',
    };
    return input.replace(/[٠-٩٬٫]/g, (ch) => map[ch] ?? ch);
  }

  function extractNumbersServer(raw: string): number[] {
    const normalized = normalizeArabicDigitsServer(raw);
    const matches = normalized.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) ?? [];
    return matches
      .map((m) => Number(m.replace(/,/g, '')))
      .filter((n) => Number.isFinite(n));
  }

  function stripHtmlTags(html: string): string {
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function detectKaratServer(text: string): number | null {
    const normalized = normalizeArabicDigitsServer(text).toLowerCase();
    for (const k of [24, 22, 21, 18, 14, 12]) {
      const patterns = [
        new RegExp(`\\b${k}k\\b`),
        new RegExp(`\\b${k}\\s*karat`),
        new RegExp(`عيار\\s*${k}\\b`),
        new RegExp(`ذهب\\s*${k}\\b`),
      ];
      if (patterns.some((re) => re.test(normalized))) {
        return k;
      }
    }
    return null;
  }

  async function fetchHtmlWithTimeout(url: string): Promise<string> {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      },
      signal: AbortSignal.timeout(7500),
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    return res.text();
  }

  function decodeHtmlEntitiesServer(input: string): string {
    return input
      .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : '';
      })
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = parseInt(dec, 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : '';
      })
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/[\u200E\u200F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractMetaContent(html: string, attrName: 'property' | 'name', attrVal: string): string {
    const escaped = attrVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re1 = new RegExp(
      `<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
      'i'
    );
    const re2 = new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+${attrName}=["']${escaped}["']`,
      'i'
    );
    const raw = html.match(re1)?.[1] ?? html.match(re2)?.[1] ?? '';
    return decodeHtmlEntitiesServer(raw);
  }

  app.get('/api/market/sanaa-direct', async (req: Request, res: Response) => {
    const now = Date.now();
    const boqashUrl = 'https://boqash.com/prices-gold/';
    const whatsappUrl = 'https://whatsapp.com/channel/0029VamV7ve1yT2Fen5SwI33';

    const rawOunce = Number(req.query.globalOunceUsd);
    const rawFallbackFx = Number(req.query.fallbackSavedFx);
    const globalOunceUsd = Number.isFinite(rawOunce) && rawOunce > 0 ? rawOunce : null;
    const fallbackSavedFx = Number.isFinite(rawFallbackFx) && rawFallbackFx > 0 ? rawFallbackFx : null;

    type OriginCode = 'DIRECT_LOCAL_SOURCE' | 'ESTIMATED_COMPUTED' | 'CACHED_OFFLINE' | 'UNAVAILABLE';

    interface FxReading {
      pairCode: string;
      labelAr: string;
      buyYer: number | null;
      sellYer: number | null;
      sourceNameAr: string;
      sourceUrl: string | null;
      origin: OriginCode;
      updatedAtMillis: number | null;
    }

    interface KaratReading {
      karat: number;
      labelAr: string;
      buyYer: number | null;
      sellYer: number | null;
      spotYer: number | null;
      sourceNameAr: string;
      sourceUrl: string | null;
      origin: OriginCode;
      updatedAtMillis: number | null;
    }

    interface CoinReading {
      titleAr: string;
      buyYer: number | null;
      sellYer: number | null;
      sourceNameAr: string;
      sourceUrl: string | null;
      origin: OriginCode;
      updatedAtMillis: number | null;
    }

    interface BulletinItem {
      titleAr: string;
      snippetAr: string;
      sourceNameAr: string;
      sourceUrl: string | null;
      publishedTimeAr: string | null;
      fetchedAtMillis: number;
    }

    interface SourceStatus {
      sourceNameAr: string;
      sourceUrl: string;
      categoryAr: string;
      reached: boolean;
      extractedSummaryAr: string;
      checkedAtMillis: number;
    }

    let usdReading: FxReading | null = null;
    let sarReading: FxReading | null = null;
    let goldPoundReading: CoinReading | null = null;
    const directKarats = new Map<number, KaratReading>();
    const bulletins: BulletinItem[] = [];
    const statuses: SourceStatus[] = [];

    const [boqashFetch, waFetch] = await Promise.all([
      fetchHtmlWithTimeout(boqashUrl)
        .then((html) => ({ ok: true as const, html }))
        .catch(() => ({ ok: false as const, html: '' })),
      fetch(whatsappUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'ar-YE,ar;q=0.9,en-US;q=0.8,en;q=0.7',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Upgrade-Insecure-Requests': '1',
        },
        signal: AbortSignal.timeout(8500),
      })
        .then(async (r) => {
          if (!r.ok) throw new Error(`HTTP_${r.status}`);
          return { ok: true as const, html: await r.text() };
        })
        .catch(() => ({ ok: false as const, html: '' })),
    ]);

    // ------------------------------------------------------------------
    // Source 1: https://boqash.com/prices-gold/
    // ------------------------------------------------------------------
    let boqashLatestDate = '';
    const boqashExtractedNotes: string[] = [];

    if (boqashFetch.ok) {
      let boqashHistoryCount = 0;
      const trMatches = boqashFetch.html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];

      for (const trHtml of trMatches) {
        const tdMatches = trHtml.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi) ?? [];
        if (tdMatches.length < 4) continue;

        const attrCity = decodeHtmlEntitiesServer(trHtml.match(/data-city=["']([^"']*)["']/i)?.[1] ?? '');
        const attrType = decodeHtmlEntitiesServer(trHtml.match(/data-type=["']([^"']*)["']/i)?.[1] ?? '');

        const cellType = normalizeArabicDigitsServer(decodeHtmlEntitiesServer(stripHtmlTags(tdMatches[0] ?? '')));
        const cellCity = normalizeArabicDigitsServer(decodeHtmlEntitiesServer(stripHtmlTags(tdMatches[1] ?? '')));
        const cityText = attrCity || cellCity;
        const typeText = attrType || cellType;

        const isSanaa = cityText.includes('صنعاء') || cityText.toLowerCase().includes('sanaa');
        if (!isSanaa) continue;

        const buyCellText = normalizeArabicDigitsServer(decodeHtmlEntitiesServer(stripHtmlTags(tdMatches[2] ?? '')));
        const sellCellText = normalizeArabicDigitsServer(decodeHtmlEntitiesServer(stripHtmlTags(tdMatches[3] ?? '')));
        const dateText =
          tdMatches.length >= 5
            ? normalizeArabicDigitsServer(decodeHtmlEntitiesServer(stripHtmlTags(tdMatches[4] ?? '')))
            : '';

        const buyVal = extractNumbersServer(buyCellText).find((n) => n >= 10000) ?? null;
        const sellVal = extractNumbersServer(sellCellText).find((n) => n >= 10000) ?? null;
        if (buyVal === null && sellVal === null) continue;

        if (!boqashLatestDate && dateText) {
          boqashLatestDate = dateText;
        }

        const sourceTag = dateText ? `boqash.com · نشرة ${dateText}` : 'boqash.com';
        const isGoldPound = typeText.includes('جنيه');

        if (isGoldPound) {
          const validBuy = buyVal !== null && buyVal >= 200000 && buyVal <= 950000 ? buyVal : null;
          const validSell = sellVal !== null && sellVal >= 200000 && sellVal <= 950000 ? sellVal : null;
          if ((validBuy !== null || validSell !== null) && !goldPoundReading) {
            goldPoundReading = {
              titleAr: 'الجنيه الذهب – صنعاء',
              buyYer: validBuy,
              sellYer: validSell,
              sourceNameAr: sourceTag,
              sourceUrl: boqashUrl,
              origin: 'DIRECT_LOCAL_SOURCE',
              updatedAtMillis: now,
            };
            const buyStr = validBuy !== null ? validBuy.toLocaleString('en-US') : '—';
            const sellStr = validSell !== null ? validSell.toLocaleString('en-US') : '—';
            boqashExtractedNotes.push(`الجنيه الذهب (شراء ${buyStr} / بيع ${sellStr} ر.ي)`);
          }
        } else {
          const matchedKarat = detectKaratServer(typeText.toLowerCase());
          if (matchedKarat !== null) {
            const validBuy = buyVal !== null && buyVal >= 15000 && buyVal <= 180000 ? buyVal : null;
            const validSell = sellVal !== null && sellVal >= 15000 && sellVal <= 180000 ? sellVal : null;
            if ((validBuy !== null || validSell !== null) && !directKarats.has(matchedKarat)) {
              directKarats.set(matchedKarat, {
                karat: matchedKarat,
                labelAr: `عيار ${matchedKarat} – صنعاء`,
                buyYer: validBuy,
                sellYer: validSell,
                spotYer: validSell ?? validBuy,
                sourceNameAr: sourceTag,
                sourceUrl: boqashUrl,
                origin: 'DIRECT_LOCAL_SOURCE',
                updatedAtMillis: now,
              });
              const buyStr = validBuy !== null ? validBuy.toLocaleString('en-US') : '—';
              const sellStr = validSell !== null ? validSell.toLocaleString('en-US') : '—';
              boqashExtractedNotes.push(`عيار ${matchedKarat} (شراء ${buyStr} / بيع ${sellStr} ر.ي)`);
            }
          }
        }

        if (boqashHistoryCount < 6) {
          const buyStr = buyVal !== null ? buyVal.toLocaleString('en-US') : '—';
          const sellStr = sellVal !== null ? sellVal.toLocaleString('en-US') : '—';
          const displayType = isGoldPound ? 'الجنيه الذهب' : typeText;
          bulletins.push({
            titleAr: `صنعاء · ${displayType}${dateText ? ` (${dateText})` : ''}`,
            snippetAr: `الشراء: ${buyStr} ريال يمني · البيع: ${sellStr} ريال يمني`,
            sourceNameAr: 'boqash.com',
            sourceUrl: boqashUrl,
            publishedTimeAr: dateText || null,
            fetchedAtMillis: now,
          });
          boqashHistoryCount++;
        }
      }

      statuses.push({
        sourceNameAr: 'boqash.com',
        sourceUrl: boqashUrl,
        categoryAr: 'أسعار الذهب في صنعاء',
        reached: true,
        extractedSummaryAr:
          boqashExtractedNotes.length > 0
            ? `تم الاستخراج مباشرة: ${Array.from(new Set(boqashExtractedNotes)).join(' · ')}${
                boqashLatestDate ? ` · تاريخ النشرة: ${boqashLatestDate}` : ''
              }`
            : 'تم الوصول إلى boqash.com ولم تتضمن الصفحة صفوفاً صريحة لأسعار صنعاء حالياً.',
        checkedAtMillis: now,
      });
    } else {
      statuses.push({
        sourceNameAr: 'boqash.com',
        sourceUrl: boqashUrl,
        categoryAr: 'أسعار الذهب في صنعاء',
        reached: false,
        extractedSummaryAr: 'تعذر الاتصال بموقع boqash.com حالياً أو انتهت مهلة الاستجابة.',
        checkedAtMillis: now,
      });
    }

    // ------------------------------------------------------------------
    // Source 2: https://whatsapp.com/channel/0029VamV7ve1yT2Fen5SwI33
    // ------------------------------------------------------------------
    let waChannelName = 'قناة واتساب – سوق صنعاء';
    const waExtractedNotes: string[] = [];

    if (waFetch.ok) {
      const ogTitle = extractMetaContent(waFetch.html, 'property', 'og:title');
      const rawPageTitle = decodeHtmlEntitiesServer(
        stripHtmlTags(waFetch.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '')
      );
      const ogDesc = extractMetaContent(waFetch.html, 'property', 'og:description');
      const metaDesc = extractMetaContent(waFetch.html, 'name', 'description');

      const cleanedTitle = (
        ogTitle ||
        rawPageTitle.replace(/-?\s*قناة على واتساب/g, '').replace(/WhatsApp Channel/gi, '')
      ).trim();

      if (cleanedTitle) {
        waChannelName = `قناة واتساب (${cleanedTitle})`;
      }

      const candidateLines: string[] = [];
      if (ogDesc) candidateLines.push(ogDesc);
      if (metaDesc && metaDesc !== ogDesc) candidateLines.push(metaDesc);

      // Extract any JSON-LD text if present
      const ldMatches =
        waFetch.html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? [];
      for (const ldTag of ldMatches) {
        const inner = ldTag.replace(/^<script[^>]*>|<\/script>$/gi, '').trim();
        try {
          const parsed = JSON.parse(inner) as Record<string, unknown>;
          for (const key of ['headline', 'description', 'text', 'articleBody']) {
            if (typeof parsed[key] === 'string' && parsed[key].trim()) {
              candidateLines.push(decodeHtmlEntitiesServer(parsed[key] as string));
            }
          }
        } catch {
          // Ignore invalid JSON-LD
        }
      }

      // Inspect visible body text (strip scripts & styles)
      const bodyVisible = waFetch.html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<\/(p|div|li|h[1-6]|br)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ');
      for (const rawLine of bodyVisible.split('\n')) {
        const cleaned = normalizeArabicDigitsServer(decodeHtmlEntitiesServer(rawLine));
        if (cleaned.length >= 6 && cleaned.length <= 400) {
          candidateLines.push(cleaned);
        }
      }

      for (const rawLine of Array.from(new Set(candidateLines))) {
        const segments = rawLine.split(/[\n•|—]/);
        for (const seg of segments) {
          const line = normalizeArabicDigitsServer(seg).trim();
          if (line.length < 4 || line.length > 320) continue;
          const lineLower = line.toLowerCase();

          if ((line.includes('جنيه') && line.includes('ذهب')) || line.includes('الجنيه الذهب')) {
            const nums = extractNumbersServer(line).filter((n) => n >= 200000 && n <= 950000);
            if (nums.length > 0) {
              const buy = nums.length >= 2 ? Math.min(nums[0], nums[1]) : null;
              const sell = nums.length >= 2 ? Math.max(nums[0], nums[1]) : nums[0];
              if (!goldPoundReading) {
                goldPoundReading = {
                  titleAr: 'الجنيه الذهب – صنعاء',
                  buyYer: buy,
                  sellYer: sell,
                  sourceNameAr: `${waChannelName} · whatsapp.com`,
                  sourceUrl: whatsappUrl,
                  origin: 'DIRECT_LOCAL_SOURCE',
                  updatedAtMillis: now,
                };
              }
              waExtractedNotes.push('الجنيه الذهب');
            }
          }

          const matchedKarat = detectKaratServer(lineLower);
          if (matchedKarat !== null) {
            const nums = extractNumbersServer(line).filter((n) => n >= 15000 && n <= 180000);
            if (nums.length > 0) {
              const buy = nums.length >= 2 ? Math.min(nums[0], nums[1]) : null;
              const sell = nums.length >= 2 ? Math.max(nums[0], nums[1]) : nums[0];
              if (!directKarats.has(matchedKarat)) {
                directKarats.set(matchedKarat, {
                  karat: matchedKarat,
                  labelAr: `عيار ${matchedKarat} – صنعاء`,
                  buyYer: buy,
                  sellYer: sell,
                  spotYer: sell,
                  sourceNameAr: `${waChannelName} · whatsapp.com`,
                  sourceUrl: whatsappUrl,
                  origin: 'DIRECT_LOCAL_SOURCE',
                  updatedAtMillis: now,
                });
              }
              waExtractedNotes.push(`عيار ${matchedKarat}`);
            }
          }

          if (!usdReading && (line.includes('دولار') || lineLower.includes('usd'))) {
            const nums = extractNumbersServer(line).filter((n) => n >= 480 && n <= 650);
            if (nums.length > 0) {
              const buy = nums.length >= 2 ? Math.min(nums[0], nums[1]) : null;
              const sell = nums.length >= 2 ? Math.max(nums[0], nums[1]) : nums[0];
              usdReading = {
                pairCode: 'USD/YER',
                labelAr: 'الدولار الأمريكي – صنعاء (USD/YER)',
                buyYer: buy,
                sellYer: sell,
                sourceNameAr: `${waChannelName} · whatsapp.com`,
                sourceUrl: whatsappUrl,
                origin: 'DIRECT_LOCAL_SOURCE',
                updatedAtMillis: now,
              };
              waExtractedNotes.push('سعر الدولار');
            }
          }

          if (!sarReading && (line.includes('سعودي') || lineLower.includes('sar'))) {
            const nums = extractNumbersServer(line).filter((n) => n >= 125 && n <= 175);
            if (nums.length > 0) {
              const buy = nums.length >= 2 ? Math.min(nums[0], nums[1]) : null;
              const sell = nums.length >= 2 ? Math.max(nums[0], nums[1]) : nums[0];
              sarReading = {
                pairCode: 'SAR/YER',
                labelAr: 'الريال السعودي – صنعاء (SAR/YER)',
                buyYer: buy,
                sellYer: sell,
                sourceNameAr: `${waChannelName} · whatsapp.com`,
                sourceUrl: whatsappUrl,
                origin: 'DIRECT_LOCAL_SOURCE',
                updatedAtMillis: now,
              };
              waExtractedNotes.push('سعر السعودي');
            }
          }
        }
      }

      const cleanDesc = (ogDesc || metaDesc).trim();
      if (cleanDesc || cleanedTitle) {
        bulletins.unshift({
          titleAr: cleanedTitle ? `قناة واتساب: ${cleanedTitle}` : 'قناة واتساب – سوق صنعاء',
          snippetAr:
            waExtractedNotes.length > 0
              ? `تم استخراج قراءات مباشرة من القناة: ${Array.from(new Set(waExtractedNotes)).join('، ')}. ${cleanDesc}`.slice(
                  0,
                  260
                )
              : (
                  cleanDesc ||
                  'تم الوصول لصفحة المعاينة العامة للقناة، ولم تُعرض منشورات الأسعار النصية مباشرة بسبب قيود واتساب ويب.'
                ).slice(0, 260),
          sourceNameAr: `${waChannelName} · whatsapp.com`,
          sourceUrl: whatsappUrl,
          publishedTimeAr: null,
          fetchedAtMillis: now,
        });
      }

      statuses.push({
        sourceNameAr: `${waChannelName} · whatsapp.com`,
        sourceUrl: whatsappUrl,
        categoryAr: 'قناة واتساب – صنعاء',
        reached: true,
        extractedSummaryAr:
          waExtractedNotes.length > 0
            ? `تم استخراج أسعار مباشرة من القناة: ${Array.from(new Set(waExtractedNotes)).join('، ')}`
            : `تعذر استخراج أسعار مباشرة من رابط القناة حالياً بسبب قيود صفحة المعاينة العامة في واتساب (تم رصد تعريف القناة فقط: ${
                cleanedTitle || 'قناة واتساب'
              }). يعتمد العرض تلقائياً على بيانات boqash.com أو آخر بيانات محفوظة محلياً.`,
        checkedAtMillis: now,
      });
    } else {
      statuses.push({
        sourceNameAr: 'قناة واتساب – سوق صنعاء (whatsapp.com)',
        sourceUrl: whatsappUrl,
        categoryAr: 'قناة واتساب – صنعاء',
        reached: false,
        extractedSummaryAr:
          'تعذر استخراج أسعار مباشرة من رابط القناة حالياً (تعذر الاتصال بصفحة القناة). يعتمد العرض تلقائياً على بيانات boqash.com أو آخر بيانات محفوظة محلياً.',
        checkedAtMillis: now,
      });
    }

    if (!boqashFetch.ok && !waFetch.ok) {
      res.status(503).json({
        error:
          'تعذر الاتصال بموقع boqash.com ورابط قناة واتساب حالياً. يعرض التطبيق آخر بيانات محفوظة محلياً.',
      });
      return;
    }

    const fxReadings: FxReading[] = [];
    if (usdReading) fxReadings.push(usdReading);
    if (sarReading) fxReadings.push(sarReading);

    const direct21 = directKarats.get(21) ?? null;
    const effectiveFx = usdReading?.sellYer ?? usdReading?.buyYer ?? fallbackSavedFx;

    const karatReadings: KaratReading[] = [24, 22, 21, 18, 14, 12].map((k) => {
      const direct = directKarats.get(k);
      if (direct) return direct;

      if (direct21 && (direct21.buyYer !== null || direct21.sellYer !== null || direct21.spotYer !== null)) {
        const factor = k / 21;
        const estBuy = direct21.buyYer !== null ? direct21.buyYer * factor : null;
        const estSell = direct21.sellYer !== null ? direct21.sellYer * factor : null;
        const estSpot = estSell ?? estBuy ?? (direct21.spotYer !== null ? direct21.spotYer * factor : null);
        return {
          karat: k,
          labelAr: `عيار ${k} – صنعاء`,
          buyYer: estBuy,
          sellYer: estSell,
          spotYer: estSpot,
          sourceNameAr: 'محسوب تقديرياً من عيار 21 المنشور في boqash.com',
          sourceUrl: boqashUrl,
          origin: 'ESTIMATED_COMPUTED' as const,
          updatedAtMillis: now,
        };
      }

      if (globalOunceUsd && effectiveFx) {
        const gramUsd = (globalOunceUsd / TROY_OUNCE_GRAMS) * (k / 24);
        const computedYer = gramUsd * effectiveFx;
        return {
          karat: k,
          labelAr: `عيار ${k} – صنعاء`,
          buyYer: null,
          sellYer: null,
          spotYer: computedYer,
          sourceNameAr: 'محسوب تقديرياً من الأونصة العالمية × سعر الصرف المحفوظ',
          sourceUrl: null,
          origin: 'ESTIMATED_COMPUTED' as const,
          updatedAtMillis: now,
        };
      }

      return {
        karat: k,
        labelAr: `عيار ${k} – صنعاء`,
        buyYer: null,
        sellYer: null,
        spotYer: null,
        sourceNameAr: 'غير متوفر حالياً من مصدر مؤكد',
        sourceUrl: null,
        origin: 'UNAVAILABLE' as const,
        updatedAtMillis: now,
      };
    });

    const primarySourceNameAr =
      boqashExtractedNotes.length > 0 && waExtractedNotes.length > 0
        ? `boqash.com + ${waChannelName}`
        : boqashExtractedNotes.length > 0
        ? boqashLatestDate
          ? `boqash.com (نشرة ${boqashLatestDate})`
          : 'boqash.com'
        : waExtractedNotes.length > 0
        ? `${waChannelName} · whatsapp.com`
        : boqashFetch.ok
        ? 'boqash.com'
        : `${waChannelName} · whatsapp.com`;

    const overallStatusAr =
      boqashExtractedNotes.length > 0 && waExtractedNotes.length > 0
        ? `تم الجلب التلقائي بنجاح من boqash.com وقناة واتساب (${waChannelName})`
        : boqashExtractedNotes.length > 0
        ? 'تم استخراج أسعار صنعاء مباشرة من boqash.com · تعذر استخراج أسعار صريحة من رابط قناة واتساب حالياً'
        : waExtractedNotes.length > 0
        ? `تم استخراج أسعار صنعاء مباشرة من ${waChannelName}`
        : 'تم فحص المصدرين ولم تتوفر أسعار مباشرة صريحة حالياً — لا تُختلق أي أرقام';

    const seenKeys = new Set<string>();
    const uniqueBulletins = bulletins.filter((b) => {
      const key = `${b.titleAr}|${b.snippetAr}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });

    res.json({
      fetchedAtMillis: now,
      overallStatusAr,
      primarySourceNameAr,
      fxReadings,
      karatReadings,
      coinReadings: goldPoundReading ? [goldPoundReading] : [],
      bulletins: uniqueBulletins.slice(0, 10),
      sourceStatuses: statuses,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AlKamel Gold Market server listening on http://0.0.0.0:${PORT}`);
  });
}

createAppServer();

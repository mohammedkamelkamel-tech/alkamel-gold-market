import type {
  GlobalGoldQuotePayload,
  GoldProviderId,
  InternationalFxPayload,
} from './marketApiClient';

export interface SavedPriceRecord {
  assetKey: string;
  titleAr: string;
  marketType: 'GLOBAL' | 'LOCAL_SANAA' | 'FX';
  karat?: number | null;
  currency: 'USD' | 'YER';
  spotPrice?: number | null;
  buyPrice?: number | null;
  sellPrice?: number | null;
  openPrice?: number | null;
  highPrice?: number | null;
  lowPrice?: number | null;
  previousPrice?: number | null;
  changeAmount?: number | null;
  changePercent?: number | null;
  isConfirmed: boolean;
  sourceLabel: string;
  updatedAtMillis: number;
}

export interface HistoricalPriceRecord {
  id: number;
  assetKey: string;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  closePrice: number;
  currency: 'USD' | 'YER';
  recordedAtMillis: number;
}

export type ForecastEvaluationStatus =
  | 'PENDING'
  | 'CORRECT'
  | 'INCORRECT'
  | 'NEUTRAL'
  | 'NOT_EVALUABLE';

export interface ForecastRecord {
  id: number;
  assetKey: string;
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';
  entryPrice: number;
  targetPrice: number | null;
  timeframeLabel: string;
  status: 'ACTIVE' | 'HIT' | 'MISSED' | 'EXPIRED';
  notes: string;
  createdAtMillis: number;
  immutable?: boolean;
  horizonId?: 'SHORT' | 'MEDIUM' | 'LONG';
  forecastType?: string;
  forecastTypeLabelAr?: string;
  signalStrengthScore?: number;
  strengthTierLabelAr?: string;
  confidencePercent?: number;
  indicatorsUsed?: string[];
  reasonsAr?: string[];
  supportLevels?: number[];
  resistanceLevels?: number[];
  invalidationPrice?: number | null;
  evaluateAfterMillis?: number;
  evaluationStatus?: ForecastEvaluationStatus;
  evaluatedAtMillis?: number | null;
  evaluatedPrice?: number | null;
  evaluationNoteAr?: string;
}

export type AlertCategory =
  | 'PRICE'
  | 'ANALYSIS'
  | 'LOCAL_SANAA'
  | 'NEWS_CALENDAR';

export type AlertRuleType =
  | 'ABOVE'
  | 'BELOW'
  | 'PCT_UP'
  | 'PCT_DOWN'
  | 'BREAK_SUPPORT'
  | 'BREAK_RESISTANCE'
  | 'STRONG_BULLISH'
  | 'STRONG_BEARISH'
  | 'TREND_CHANGE'
  | 'INDICATOR_CONFLICT'
  | 'FORECAST_INVALIDATED'
  | 'LOCAL_ABOVE'
  | 'LOCAL_BELOW'
  | 'LOCAL_PCT_MOVE'
  | 'FX_CHANGE'
  | 'GAP_CHANGE'
  | 'CALENDAR_REMINDER'
  | 'HIGH_IMPACT_NEWS';

export interface PriceAlertRecord {
  id: number;
  assetKey: string;
  titleAr: string;
  condition: 'ABOVE' | 'BELOW';
  targetPrice: number;
  currency: 'USD' | 'YER';
  isEnabled: boolean;
  createdAtMillis: number;
  category?: AlertCategory;
  ruleType?: AlertRuleType;
  karat?: number | null;
  leadMinutes?: 15 | 30 | 60 | null;
  eventTimestampMillis?: number | null;
  detailsAr?: string;
}

export interface WatchlistItemRecord {
  assetKey: string;
  titleAr: string;
  marketType: 'GLOBAL' | 'LOCAL_SANAA' | 'FX';
  pinnedAtMillis: number;
  symbol?: string | null;
  orderIndex?: number;
}

export interface FullUserSettings {
  manualOfflineMode: boolean;
  staleThresholdMinutes: number;
  selectedGoldProvider: GoldProviderId;
  preferredCurrency: 'USD' | 'YER';
  cityNameAr: string;
  localPriceMode: 'CONFIRMED_OR_ESTIMATED' | 'CONFIRMED_ONLY';
  refreshIntervalMinutes: 0 | 5 | 15 | 30;
  defaultAnalysisHorizon: 'SHORT' | 'MEDIUM' | 'LONG';
  autoRecordForecasts: boolean;
  riskProfile: 'CONSERVATIVE' | 'BALANCED' | 'DYNAMIC';
  alertsMasterEnabled: boolean;
  alertsSoundEnabled: boolean;
  alertsVibrationEnabled: boolean;
  fontSizeScale: 'SMALL' | 'MEDIUM' | 'LARGE';
  defaultChartStyle: 'CANDLE' | 'LINE' | 'BAR';
}

export interface LocalDatabaseTables {
  savedPrices: SavedPriceRecord[];
  historicalPrices: HistoricalPriceRecord[];
  forecastRecords: ForecastRecord[];
  priceAlerts: PriceAlertRecord[];
  watchlistItems: WatchlistItemRecord[];
  userSettings: FullUserSettings;
}

export type CacheFreshnessStatus = 'EMPTY' | 'FRESH' | 'STALE' | 'OFFLINE_CACHED';

export interface CachedMarketSnapshot {
  tables: LocalDatabaseTables;
  isBrowserOnline: boolean;
  isEffectivelyOffline: boolean;
  lastUpdatedAtMillis: number | null;
  freshnessStatus: CacheFreshnessStatus;
}

export const ASSET_KEYS = {
  GLOBAL_XAU_USD: 'XAU_USD',
  FX_USD_YER: 'USD_YER',
  FX_USD_YER_INTERNATIONAL: 'USD_YER_INTL',
  SANAA_GOLD_POUND: 'SANAA_GOLD_POUND',
  localSanaaKarat: (karat: number) => `SANAA_K${karat}`,
} as const;

const STORAGE_KEY = 'alkamel_gold_market_local_room_cache_v3';
const LEGACY_STORAGE_KEY = 'alkamel_gold_market_local_room_cache_v2';

export function defaultUserSettings(): FullUserSettings {
  return {
    manualOfflineMode: false,
    staleThresholdMinutes: 30,
    selectedGoldProvider: 'auto',
    preferredCurrency: 'YER',
    cityNameAr: 'صنعاء',
    localPriceMode: 'CONFIRMED_OR_ESTIMATED',
    refreshIntervalMinutes: 15,
    defaultAnalysisHorizon: 'SHORT',
    autoRecordForecasts: true,
    riskProfile: 'BALANCED',
    alertsMasterEnabled: true,
    alertsSoundEnabled: true,
    alertsVibrationEnabled: true,
    fontSizeScale: 'MEDIUM',
    defaultChartStyle: 'CANDLE',
  };
}

export function createEmptyDatabase(): LocalDatabaseTables {
  return {
    savedPrices: [],
    historicalPrices: [],
    forecastRecords: [],
    priceAlerts: [],
    watchlistItems: [],
    userSettings: defaultUserSettings(),
  };
}

const VALID_PROVIDERS: Set<string> = new Set([
  'auto',
  'goldprice_org',
  'gold_api_com',
  'goldapi_io',
  'metalprice_api',
  'twelvedata',
]);

function normalizeUserSettings(raw?: Partial<FullUserSettings>): FullUserSettings {
  const base = defaultUserSettings();
  if (!raw || typeof raw !== 'object') return base;
  const selectedGoldProvider: GoldProviderId =
    typeof raw.selectedGoldProvider === 'string' && VALID_PROVIDERS.has(raw.selectedGoldProvider)
      ? (raw.selectedGoldProvider as GoldProviderId)
      : base.selectedGoldProvider;

  return {
    manualOfflineMode: Boolean(raw.manualOfflineMode),
    staleThresholdMinutes:
      typeof raw.staleThresholdMinutes === 'number' &&
      raw.staleThresholdMinutes >= 5 &&
      raw.staleThresholdMinutes <= 180
        ? raw.staleThresholdMinutes
        : base.staleThresholdMinutes,
    selectedGoldProvider,
    preferredCurrency: raw.preferredCurrency === 'USD' ? 'USD' : 'YER',
    cityNameAr:
      typeof raw.cityNameAr === 'string' && raw.cityNameAr.trim().length > 0
        ? raw.cityNameAr.trim().slice(0, 40)
        : base.cityNameAr,
    localPriceMode:
      raw.localPriceMode === 'CONFIRMED_ONLY'
        ? 'CONFIRMED_ONLY'
        : 'CONFIRMED_OR_ESTIMATED',
    refreshIntervalMinutes:
      raw.refreshIntervalMinutes === 0 ||
      raw.refreshIntervalMinutes === 5 ||
      raw.refreshIntervalMinutes === 15 ||
      raw.refreshIntervalMinutes === 30
        ? raw.refreshIntervalMinutes
        : base.refreshIntervalMinutes,
    defaultAnalysisHorizon:
      raw.defaultAnalysisHorizon === 'MEDIUM' || raw.defaultAnalysisHorizon === 'LONG'
        ? raw.defaultAnalysisHorizon
        : 'SHORT',
    autoRecordForecasts:
      typeof raw.autoRecordForecasts === 'boolean'
        ? raw.autoRecordForecasts
        : base.autoRecordForecasts,
    riskProfile:
      raw.riskProfile === 'CONSERVATIVE' || raw.riskProfile === 'DYNAMIC'
        ? raw.riskProfile
        : 'BALANCED',
    alertsMasterEnabled:
      typeof raw.alertsMasterEnabled === 'boolean'
        ? raw.alertsMasterEnabled
        : base.alertsMasterEnabled,
    alertsSoundEnabled:
      typeof raw.alertsSoundEnabled === 'boolean'
        ? raw.alertsSoundEnabled
        : base.alertsSoundEnabled,
    alertsVibrationEnabled:
      typeof raw.alertsVibrationEnabled === 'boolean'
        ? raw.alertsVibrationEnabled
        : base.alertsVibrationEnabled,
    fontSizeScale:
      raw.fontSizeScale === 'SMALL' || raw.fontSizeScale === 'LARGE'
        ? raw.fontSizeScale
        : 'MEDIUM',
    defaultChartStyle:
      raw.defaultChartStyle === 'LINE' || raw.defaultChartStyle === 'BAR'
        ? raw.defaultChartStyle
        : 'CANDLE',
  };
}

export function loadLocalDatabase(): LocalDatabaseTables {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createEmptyDatabase();
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseTables>;

    return {
      savedPrices: Array.isArray(parsed.savedPrices) ? parsed.savedPrices : [],
      historicalPrices: Array.isArray(parsed.historicalPrices) ? parsed.historicalPrices : [],
      forecastRecords: Array.isArray(parsed.forecastRecords) ? parsed.forecastRecords : [],
      priceAlerts: Array.isArray(parsed.priceAlerts) ? parsed.priceAlerts : [],
      watchlistItems: Array.isArray(parsed.watchlistItems) ? parsed.watchlistItems : [],
      userSettings: normalizeUserSettings(parsed.userSettings),
    };
  } catch {
    return createEmptyDatabase();
  }
}

export function persistLocalDatabase(tables: LocalDatabaseTables): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tables));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function computeSnapshot(
  tables: LocalDatabaseTables,
  isBrowserOnline: boolean,
  nowMillis: number = Date.now()
): CachedMarketSnapshot {
  const lastUpdatedAtMillis =
    tables.savedPrices.length > 0
      ? Math.max(...tables.savedPrices.map((p) => p.updatedAtMillis))
      : null;

  const isEffectivelyOffline = !isBrowserOnline || tables.userSettings.manualOfflineMode;
  const staleThresholdMs = tables.userSettings.staleThresholdMinutes * 60 * 1000;

  let freshnessStatus: CacheFreshnessStatus;
  if (tables.savedPrices.length === 0 || lastUpdatedAtMillis === null) {
    freshnessStatus = 'EMPTY';
  } else if (isEffectivelyOffline) {
    freshnessStatus = 'OFFLINE_CACHED';
  } else if (nowMillis - lastUpdatedAtMillis > staleThresholdMs) {
    freshnessStatus = 'STALE';
  } else {
    freshnessStatus = 'FRESH';
  }

  return {
    tables,
    isBrowserOnline,
    isEffectivelyOffline,
    lastUpdatedAtMillis,
    freshnessStatus,
  };
}

export interface ManualQuoteInput {
  globalOunceUsd: number | null;
  usdToYerRate: number | null;
  localKarat: number | null;
  localBuyYer: number | null;
  localSellYer: number | null;
  isConfirmed: boolean;
  sourceLabel: string;
}

function upsertPriceRecord(
  list: SavedPriceRecord[],
  record: SavedPriceRecord
): SavedPriceRecord[] {
  const next = [...list];
  const idx = next.findIndex((p) => p.assetKey === record.assetKey);
  if (idx >= 0) {
    next[idx] = record;
  } else {
    next.push(record);
  }
  return next;
}

export function upsertManualQuoteInDb(
  current: LocalDatabaseTables,
  input: ManualQuoteInput
): LocalDatabaseTables {
  const now = Date.now();
  let nextPrices = [...current.savedPrices];
  const nextHistory = [...current.historicalPrices];

  const cleanSource = input.sourceLabel.trim() || 'إدخال مرجعي مباشر';

  if (input.globalOunceUsd !== null && input.globalOunceUsd > 0) {
    const prior = nextPrices.find((p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD);
    const prevSpot = prior?.spotPrice ?? null;
    const changeAmount =
      prevSpot !== null && prevSpot > 0 ? input.globalOunceUsd - prevSpot : null;
    const changePercent =
      changeAmount !== null && prevSpot !== null && prevSpot > 0
        ? (changeAmount / prevSpot) * 100
        : null;

    nextPrices = upsertPriceRecord(nextPrices, {
      assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
      titleAr: 'الأونصة العالمية (XAU/USD)',
      marketType: 'GLOBAL',
      karat: null,
      currency: 'USD',
      spotPrice: input.globalOunceUsd,
      buyPrice: null,
      sellPrice: null,
      openPrice: prior?.openPrice ?? input.globalOunceUsd,
      highPrice:
        prior?.highPrice != null
          ? Math.max(prior.highPrice, input.globalOunceUsd)
          : input.globalOunceUsd,
      lowPrice:
        prior?.lowPrice != null
          ? Math.min(prior.lowPrice, input.globalOunceUsd)
          : input.globalOunceUsd,
      previousPrice: prevSpot,
      changeAmount,
      changePercent,
      isConfirmed: input.isConfirmed,
      sourceLabel: cleanSource,
      updatedAtMillis: now,
    });

    nextHistory.push({
      id: now + Math.floor(Math.random() * 1000),
      assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
      openPrice: input.globalOunceUsd,
      highPrice: input.globalOunceUsd,
      lowPrice: input.globalOunceUsd,
      closePrice: input.globalOunceUsd,
      currency: 'USD',
      recordedAtMillis: now,
    });
  }

  if (input.usdToYerRate !== null && input.usdToYerRate > 0) {
    const priorFx = nextPrices.find((p) => p.assetKey === ASSET_KEYS.FX_USD_YER);
    const prevFx = priorFx?.spotPrice ?? null;
    const fxChange =
      prevFx !== null && prevFx > 0 ? input.usdToYerRate - prevFx : null;
    const fxChangePct =
      fxChange !== null && prevFx !== null && prevFx > 0
        ? (fxChange / prevFx) * 100
        : null;

    nextPrices = upsertPriceRecord(nextPrices, {
      assetKey: ASSET_KEYS.FX_USD_YER,
      titleAr: 'سعر صرف الدولار (اليمن)',
      marketType: 'FX',
      karat: null,
      currency: 'YER',
      spotPrice: input.usdToYerRate,
      buyPrice: null,
      sellPrice: null,
      previousPrice: prevFx,
      changeAmount: fxChange,
      changePercent: fxChangePct,
      isConfirmed: input.isConfirmed,
      sourceLabel: cleanSource,
      updatedAtMillis: now,
    });
  }

  const hasValidBuy = input.localBuyYer !== null && input.localBuyYer > 0;
  const hasValidSell = input.localSellYer !== null && input.localSellYer > 0;

  if (input.localKarat !== null && (hasValidBuy || hasValidSell)) {
    const buyVal = hasValidBuy ? input.localBuyYer : null;
    const sellVal = hasValidSell ? input.localSellYer : null;
    const referencePrice =
      sellVal ?? buyVal ?? null;
    const key = ASSET_KEYS.localSanaaKarat(input.localKarat);

    const priorLocal = nextPrices.find((p) => p.assetKey === key);
    const prevLocalRef =
      priorLocal?.sellPrice ?? priorLocal?.spotPrice ?? priorLocal?.buyPrice ?? null;
    const localChange =
      referencePrice !== null && prevLocalRef !== null && prevLocalRef > 0
        ? referencePrice - prevLocalRef
        : null;
    const localChangePct =
      localChange !== null && prevLocalRef !== null && prevLocalRef > 0
        ? (localChange / prevLocalRef) * 100
        : null;

    nextPrices = upsertPriceRecord(nextPrices, {
      assetKey: key,
      titleAr: `ذهب عيار ${input.localKarat} – اليمن`,
      marketType: 'LOCAL_SANAA',
      karat: input.localKarat,
      currency: 'YER',
      spotPrice: referencePrice,
      buyPrice: buyVal,
      sellPrice: sellVal,
      previousPrice: prevLocalRef,
      changeAmount: localChange,
      changePercent: localChangePct,
      isConfirmed: input.isConfirmed,
      sourceLabel: cleanSource,
      updatedAtMillis: now,
    });

    if (referencePrice !== null) {
      nextHistory.push({
        id: now + Math.floor(Math.random() * 1000) + 1,
        assetKey: key,
        openPrice: referencePrice,
        highPrice: sellVal ?? referencePrice,
        lowPrice: buyVal ?? referencePrice,
        closePrice: referencePrice,
        currency: 'YER',
        recordedAtMillis: now,
      });
    }
  }

  return {
    ...current,
    savedPrices: nextPrices,
    historicalPrices: nextHistory.slice(-150),
  };
}

export function upsertRemoteGlobalGoldInDb(
  current: LocalDatabaseTables,
  quote: GlobalGoldQuotePayload
): LocalDatabaseTables {
  const prior = current.savedPrices.find(
    (p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD
  );
  const prevPrice = quote.prevCloseUsd ?? prior?.spotPrice ?? null;
  const changeAmount =
    quote.changeUsd ??
    (prevPrice !== null && prevPrice > 0 ? quote.ounceUsd - prevPrice : null);
  const changePercent =
    quote.changePercent ??
    (changeAmount !== null && prevPrice !== null && prevPrice > 0
      ? (changeAmount / prevPrice) * 100
      : null);

  const nextPrices = upsertPriceRecord(current.savedPrices, {
    assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
    titleAr: 'الأونصة العالمية (XAU/USD)',
    marketType: 'GLOBAL',
    karat: null,
    currency: 'USD',
    spotPrice: quote.ounceUsd,
    buyPrice: null,
    sellPrice: null,
    openPrice: quote.openUsd,
    highPrice: quote.highUsd,
    lowPrice: quote.lowUsd,
    previousPrice: prevPrice,
    changeAmount,
    changePercent,
    isConfirmed: true,
    sourceLabel: quote.sourceNameAr,
    updatedAtMillis: quote.fetchedAtMillis || Date.now(),
  });

  // Preserve non-global history; replace global intraday points if real series arrived, else append spot reading
  const otherHistory = current.historicalPrices.filter(
    (h) => h.assetKey !== ASSET_KEYS.GLOBAL_XAU_USD
  );
  const existingGlobalHistory = current.historicalPrices.filter(
    (h) => h.assetKey === ASSET_KEYS.GLOBAL_XAU_USD
  );

  let nextGlobalHistory: HistoricalPriceRecord[];
  if (quote.intradaySeries.length >= 2) {
    nextGlobalHistory = quote.intradaySeries.map((pt, idx) => ({
      id: pt.timestamp + idx,
      assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
      openPrice: pt.price,
      highPrice: pt.price,
      lowPrice: pt.price,
      closePrice: pt.price,
      currency: 'USD',
      recordedAtMillis: pt.timestamp,
    }));
  } else {
    nextGlobalHistory = [
      ...existingGlobalHistory,
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        assetKey: ASSET_KEYS.GLOBAL_XAU_USD,
        openPrice: quote.openUsd ?? quote.ounceUsd,
        highPrice: quote.highUsd ?? quote.ounceUsd,
        lowPrice: quote.lowUsd ?? quote.ounceUsd,
        closePrice: quote.ounceUsd,
        currency: 'USD' as const,
        recordedAtMillis: quote.fetchedAtMillis || Date.now(),
      },
    ].slice(-60);
  }

  return {
    ...current,
    savedPrices: nextPrices,
    historicalPrices: [...otherHistory, ...nextGlobalHistory].slice(-150),
  };
}

export function upsertInternationalFxInDb(
  current: LocalDatabaseTables,
  fx: InternationalFxPayload
): LocalDatabaseTables {
  const nextPrices = upsertPriceRecord(current.savedPrices, {
    assetKey: ASSET_KEYS.FX_USD_YER_INTERNATIONAL,
    titleAr: 'سعر الصرف الدولي المرجعي (USD/YER)',
    marketType: 'FX',
    karat: null,
    currency: 'YER',
    spotPrice: fx.usdToYerInternational,
    buyPrice: null,
    sellPrice: null,
    isConfirmed: false,
    sourceLabel: fx.sourceNameAr,
    updatedAtMillis: fx.fetchedAtMillis || Date.now(),
  });

  return {
    ...current,
    savedPrices: nextPrices,
  };
}

export interface CreatePriceAlertInput {
  assetKey: string;
  titleAr: string;
  condition: 'ABOVE' | 'BELOW';
  targetPrice: number;
  currency: 'USD' | 'YER';
  category: AlertCategory;
  ruleType: AlertRuleType;
  karat?: number | null;
  leadMinutes?: 15 | 30 | 60 | null;
  eventTimestampMillis?: number | null;
  detailsAr?: string;
}

export function addPriceAlertInDb(
  current: LocalDatabaseTables,
  input: CreatePriceAlertInput
): LocalDatabaseTables {
  const now = Date.now();
  const nextRecord: PriceAlertRecord = {
    id: now + Math.floor(Math.random() * 10000),
    assetKey: input.assetKey,
    titleAr: input.titleAr.trim(),
    condition: input.condition,
    targetPrice: Number.isFinite(input.targetPrice) ? input.targetPrice : 0,
    currency: input.currency,
    isEnabled: true,
    createdAtMillis: now,
    category: input.category,
    ruleType: input.ruleType,
    karat: input.karat ?? null,
    leadMinutes: input.leadMinutes ?? null,
    eventTimestampMillis: input.eventTimestampMillis ?? null,
    detailsAr: input.detailsAr?.trim() || undefined,
  };
  return {
    ...current,
    priceAlerts: [nextRecord, ...current.priceAlerts],
  };
}

export function togglePriceAlertInDb(
  current: LocalDatabaseTables,
  alertId: number
): LocalDatabaseTables {
  return {
    ...current,
    priceAlerts: current.priceAlerts.map((item) =>
      item.id === alertId ? { ...item, isEnabled: !item.isEnabled } : item
    ),
  };
}

export function deletePriceAlertInDb(
  current: LocalDatabaseTables,
  alertId: number
): LocalDatabaseTables {
  return {
    ...current,
    priceAlerts: current.priceAlerts.filter((item) => item.id !== alertId),
  };
}

export interface AddWatchlistItemInput {
  assetKey: string;
  titleAr: string;
  marketType: 'GLOBAL' | 'LOCAL_SANAA' | 'FX';
  symbol?: string | null;
}

export function addWatchlistItemInDb(
  current: LocalDatabaseTables,
  input: AddWatchlistItemInput
): LocalDatabaseTables {
  if (current.watchlistItems.some((item) => item.assetKey === input.assetKey)) {
    return current;
  }
  const maxOrder = current.watchlistItems.reduce(
    (max, item, idx) => Math.max(max, item.orderIndex ?? idx),
    -1
  );
  const nextItem: WatchlistItemRecord = {
    assetKey: input.assetKey,
    titleAr: input.titleAr,
    marketType: input.marketType,
    pinnedAtMillis: Date.now(),
    symbol: input.symbol ?? null,
    orderIndex: maxOrder + 1,
  };
  return {
    ...current,
    watchlistItems: [...current.watchlistItems, nextItem],
  };
}

export function removeWatchlistItemInDb(
  current: LocalDatabaseTables,
  assetKey: string
): LocalDatabaseTables {
  const remaining = current.watchlistItems
    .filter((item) => item.assetKey !== assetKey)
    .map((item, idx) => ({ ...item, orderIndex: idx }));
  return {
    ...current,
    watchlistItems: remaining,
  };
}

export function reorderWatchlistItemInDb(
  current: LocalDatabaseTables,
  assetKey: string,
  direction: 'UP' | 'DOWN'
): LocalDatabaseTables {
  const sorted = [...current.watchlistItems].sort(
    (a, b) => (a.orderIndex ?? a.pinnedAtMillis) - (b.orderIndex ?? b.pinnedAtMillis)
  );
  const idx = sorted.findIndex((item) => item.assetKey === assetKey);
  if (idx < 0) return current;
  const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return current;
  const copy = [...sorted];
  const temp = copy[idx];
  copy[idx] = copy[swapIdx];
  copy[swapIdx] = temp;
  const normalized = copy.map((item, i) => ({
    ...item,
    orderIndex: i,
  }));
  return {
    ...current,
    watchlistItems: normalized,
  };
}

export interface RecordImmutableForecastInput {
  assetKey: string;
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';
  entryPrice: number;
  targetPrice: number | null;
  horizonId: 'SHORT' | 'MEDIUM' | 'LONG';
  timeframeLabel: string;
  forecastType: string;
  forecastTypeLabelAr: string;
  signalStrengthScore: number;
  strengthTierLabelAr: string;
  confidencePercent: number;
  indicatorsUsed: string[];
  reasonsAr: string[];
  supportLevels: number[];
  resistanceLevels: number[];
  invalidationPrice: number | null;
  notes?: string;
  deduplicateWindowMs?: number;
}

function defaultEvaluationDurationMs(horizon: 'SHORT' | 'MEDIUM' | 'LONG'): number {
  if (horizon === 'SHORT') return 24 * 60 * 60 * 1000;
  if (horizon === 'MEDIUM') return 7 * 24 * 60 * 60 * 1000;
  return 30 * 24 * 60 * 60 * 1000;
}

/**
 * Appends a locked, immutable forecast snapshot to the local archive.
 * Existing forecast attributes are never mutated after issuance.
 */
export function recordImmutableForecastInDb(
  current: LocalDatabaseTables,
  input: RecordImmutableForecastInput
): LocalDatabaseTables {
  if (!Number.isFinite(input.entryPrice) || input.entryPrice <= 0) {
    return current;
  }
  const now = Date.now();
  const dedupeMs = input.deduplicateWindowMs ?? 0;

  if (dedupeMs > 0) {
    const duplicate = current.forecastRecords.find(
      (rec) =>
        rec.assetKey === input.assetKey &&
        rec.horizonId === input.horizonId &&
        rec.forecastType === input.forecastType &&
        now - rec.createdAtMillis < dedupeMs
    );
    if (duplicate) return current;
  }

  const record: ForecastRecord = {
    id: now + Math.floor(Math.random() * 10000),
    assetKey: input.assetKey,
    direction: input.direction,
    entryPrice: Number(input.entryPrice.toFixed(2)),
    targetPrice:
      input.targetPrice !== null && Number.isFinite(input.targetPrice)
        ? Number(input.targetPrice.toFixed(2))
        : null,
    timeframeLabel: input.timeframeLabel,
    status: 'ACTIVE',
    notes: input.notes?.trim() || input.reasonsAr.slice(0, 2).join(' · '),
    createdAtMillis: now,
    immutable: true,
    horizonId: input.horizonId,
    forecastType: input.forecastType,
    forecastTypeLabelAr: input.forecastTypeLabelAr,
    signalStrengthScore: Math.round(input.signalStrengthScore),
    strengthTierLabelAr: input.strengthTierLabelAr,
    confidencePercent: Math.round(input.confidencePercent),
    indicatorsUsed: input.indicatorsUsed.slice(0, 12),
    reasonsAr: input.reasonsAr.slice(0, 6),
    supportLevels: input.supportLevels.slice(0, 3),
    resistanceLevels: input.resistanceLevels.slice(0, 3),
    invalidationPrice:
      input.invalidationPrice !== null && Number.isFinite(input.invalidationPrice)
        ? Number(input.invalidationPrice.toFixed(2))
        : null,
    evaluateAfterMillis: now + defaultEvaluationDurationMs(input.horizonId),
    evaluationStatus: 'PENDING',
    evaluatedAtMillis: null,
    evaluatedPrice: null,
  };

  return {
    ...current,
    forecastRecords: [record, ...current.forecastRecords].slice(0, 200),
  };
}

/**
 * Records only the post-period evaluation outcome on a locked forecast without altering any original prediction fields.
 */
export function applyForecastEvaluationInDb(
  current: LocalDatabaseTables,
  forecastId: number,
  evaluationStatus: ForecastEvaluationStatus,
  evaluatedPrice: number | null,
  evaluationNoteAr: string
): LocalDatabaseTables {
  const mappedStatus: ForecastRecord['status'] =
    evaluationStatus === 'CORRECT'
      ? 'HIT'
      : evaluationStatus === 'INCORRECT'
      ? 'MISSED'
      : 'EXPIRED';

  return {
    ...current,
    forecastRecords: current.forecastRecords.map((rec) => {
      if (rec.id !== forecastId) return rec;
      if (rec.evaluationStatus && rec.evaluationStatus !== 'PENDING') {
        return rec; // Already evaluated — remains immutable
      }
      return {
        ...rec,
        status: mappedStatus,
        evaluationStatus,
        evaluatedAtMillis: Date.now(),
        evaluatedPrice:
          evaluatedPrice !== null && Number.isFinite(evaluatedPrice)
            ? Number(evaluatedPrice.toFixed(2))
            : null,
        evaluationNoteAr,
      };
    }),
  };
}

export function updateUserSettingsInDb(
  current: LocalDatabaseTables,
  patch: Partial<FullUserSettings>
): LocalDatabaseTables {
  return {
    ...current,
    userSettings: normalizeUserSettings({
      ...current.userSettings,
      ...patch,
    }),
  };
}

const MAX_BACKUP_BYTES = 1_500_000; // 1.5 MB strict import safety limit

export function serializeBackupJson(tables: LocalDatabaseTables): string {
  return JSON.stringify(
    {
      app: 'AlKamelGoldMarket',
      schemaVersion: 7,
      exportedAtMillis: Date.now(),
      data: tables,
    },
    null,
    2
  );
}

/**
 * Safely parses and validates an imported backup JSON string, rejecting oversized payloads,
 * malformed structures, or prototype-polluting keys.
 */
export function parseValidatedBackupJson(
  rawText: string
): { ok: true; tables: LocalDatabaseTables } | { ok: false; errorAr: string } {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { ok: false, errorAr: 'ملف النسخة الاحتياطية فارغ.' };
  }
  if (rawText.length > MAX_BACKUP_BYTES) {
    return { ok: false, errorAr: 'حجم ملف النسخة الاحتياطية يتجاوز الحد المسموح به (1.5 ميجابايت).' };
  }

  try {
    const parsed = JSON.parse(rawText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    }) as { app?: unknown; data?: Partial<LocalDatabaseTables> } | null;

    if (!parsed || typeof parsed !== 'object' || parsed.app !== 'AlKamelGoldMarket' || !parsed.data) {
      return {
        ok: false,
        errorAr: 'صيغة ملف النسخة الاحتياطية غير معتمدة لتطبيق «الكامل – بورصة الذهب».',
      };
    }

    const data = parsed.data;
    const restored: LocalDatabaseTables = {
      savedPrices: Array.isArray(data.savedPrices) ? data.savedPrices.slice(0, 100) : [],
      historicalPrices: Array.isArray(data.historicalPrices)
        ? data.historicalPrices.slice(0, 200)
        : [],
      forecastRecords: Array.isArray(data.forecastRecords)
        ? data.forecastRecords.slice(0, 200)
        : [],
      priceAlerts: Array.isArray(data.priceAlerts) ? data.priceAlerts.slice(0, 150) : [],
      watchlistItems: Array.isArray(data.watchlistItems)
        ? data.watchlistItems.slice(0, 50)
        : [],
      userSettings: normalizeUserSettings(data.userSettings),
    };

    return { ok: true, tables: restored };
  } catch {
    return {
      ok: false,
      errorAr: 'تعذر قراءة ملف النسخة الاحتياطية. تأكد من أنه ملف JSON سليم.',
    };
  }
}




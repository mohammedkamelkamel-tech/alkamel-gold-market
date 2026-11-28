import {
  ASSET_KEYS,
  type CachedMarketSnapshot,
  type SavedPriceRecord,
} from '../services/localCacheStore';
import type { SanaaDirectMarketPayload } from '../services/marketApiClient';

export type MarketDirection = 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'UNCLEAR';

export interface MarketStatusAnalysis {
  direction: MarketDirection;
  directionLabelAr: string;
  badgeSymbol: string;
  trendStrengthPercent: number | null;
  trendStrengthLabelAr: string;
  confidencePercent: number | null;
  confidenceLabelAr: string;
  lastUpdatedAtMillis: number | null;
  deltaPercent: number | null;
  analyticalSummaryAr: string;
  isOfflineOrStale: boolean;
}

export type WeightPresetId =
  | 'g1'
  | 'g2'
  | 'g5'
  | 'g10'
  | 'g20'
  | 'g50'
  | 'g100'
  | 'ounce'
  | 'custom';

export interface WeightPreset {
  id: WeightPresetId;
  labelAr: string;
  grams: number | null;
}

export const TROY_OUNCE_GRAMS = 31.1034768;

export const WEIGHT_PRESETS: WeightPreset[] = [
  { id: 'g1', labelAr: '1 غرام', grams: 1 },
  { id: 'g2', labelAr: '2 غرام', grams: 2 },
  { id: 'g5', labelAr: '5 غرام', grams: 5 },
  { id: 'g10', labelAr: '10 غرام', grams: 10 },
  { id: 'g20', labelAr: '20 غرام', grams: 20 },
  { id: 'g50', labelAr: '50 غرام', grams: 50 },
  { id: 'g100', labelAr: '100 غرام', grams: 100 },
  { id: 'ounce', labelAr: 'أونصة', grams: TROY_OUNCE_GRAMS },
  { id: 'custom', labelAr: 'وزن مخصص', grams: null },
];

export type KaratValue = 24 | 22 | 21 | 18 | 14 | 12;

export interface KaratOption {
  karat: KaratValue;
  labelAr: string;
  purityRatio: number;
}

export const KARAT_OPTIONS: KaratOption[] = [
  { karat: 24, labelAr: 'عيار 24', purityRatio: 1 },
  { karat: 22, labelAr: 'عيار 22', purityRatio: 22 / 24 },
  { karat: 21, labelAr: 'عيار 21', purityRatio: 21 / 24 },
  { karat: 18, labelAr: 'عيار 18', purityRatio: 18 / 24 },
  { karat: 14, labelAr: 'عيار 14', purityRatio: 14 / 24 },
  { karat: 12, labelAr: 'عيار 12', purityRatio: 12 / 24 },
];

export type PriceCertainty = 'CONFIRMED' | 'ESTIMATED_CALCULATED' | 'UNAVAILABLE';

export const CERTAINTY_LABELS: Record<PriceCertainty, string> = {
  CONFIRMED: 'مؤكد (مباشر من مصادر صنعاء)',
  ESTIMATED_CALCULATED: 'تقديري محسوب (مشتق من أسعار السوق)',
  UNAVAILABLE: 'غير متوفر — بانتظار السعر المرجعي',
};

export interface GoldCalculationResult {
  grams: number;
  karat: KaratOption;
  globalPricePerGramUsd: number | null;
  globalTotalUsd: number | null;
  globalTotalYer: number | null;
  globalCertainty: PriceCertainty;
  localBuyPerGramYer: number | null;
  localSellPerGramYer: number | null;
  localBuyTotalYer: number | null;
  localSellTotalYer: number | null;
  localBuyTotalUsd: number | null;
  localSellTotalUsd: number | null;
  spreadYer: number | null;
  spreadUsd: number | null;
  spreadPercent: number | null;
  localCertainty: PriceCertainty;
  localReferenceNoteAr: string;
  localSourceNameAr: string | null;
  localSourceUpdatedAtMillis: number | null;
  isFromSanaaDirectSource: boolean;
}

export function findPriceByKey(
  snapshot: CachedMarketSnapshot,
  assetKey: string
): SavedPriceRecord | undefined {
  return snapshot.tables.savedPrices.find((p) => p.assetKey === assetKey);
}

export function formatArabicTimestamp(millis: number | null): string {
  if (millis === null) return 'لا يوجد تحديث مسجل بعد';
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(millis));
  } catch {
    return new Date(millis).toLocaleString('ar');
  }
}

export function formatNumeric(value: number | null, decimals = 2): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Dynamic, data-driven Market Status evaluation strictly from cached DB records.
 */
export function evaluateMarketStatus(
  snapshot: CachedMarketSnapshot
): MarketStatusAnalysis {
  const isOfflineOrStale =
    snapshot.freshnessStatus === 'OFFLINE_CACHED' ||
    snapshot.freshnessStatus === 'STALE';

  const prices = snapshot.tables.savedPrices;

  if (prices.length === 0) {
    return {
      direction: 'UNCLEAR',
      directionLabelAr: 'غير واضح',
      badgeSymbol: '⚪',
      trendStrengthPercent: null,
      trendStrengthLabelAr: 'غير متاحة',
      confidencePercent: null,
      confidenceLabelAr: 'بانتظار البيانات',
      lastUpdatedAtMillis: null,
      deltaPercent: null,
      analyticalSummaryAr:
        'لا توجد قراءات أسعار محفوظة في قاعدة البيانات المحلية بعد. سجّل سعراً مرجعياً حقيقياً لتفعيل حساب الاتجاه وقوة الحركة ودرجة الثقة تلقائياً دون أي بيانات وهمية.',
      isOfflineOrStale: snapshot.isEffectivelyOffline,
    };
  }

  const globalHistory = snapshot.tables.historicalPrices
    .filter((h) => h.assetKey === ASSET_KEYS.GLOBAL_XAU_USD)
    .sort((a, b) => a.recordedAtMillis - b.recordedAtMillis);

  const localHistory = snapshot.tables.historicalPrices
    .filter((h) => h.assetKey.startsWith('SANAA_K'))
    .sort((a, b) => a.recordedAtMillis - b.recordedAtMillis);

  const primaryHistory = globalHistory.length >= 2 ? globalHistory : localHistory;
  const hasGlobal = Boolean(findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD));
  const hasLocal = prices.some((p) => p.marketType === 'LOCAL_SANAA');
  const hasConfirmed = prices.some((p) => p.isConfirmed);

  if (primaryHistory.length < 2) {
    const freshnessNote =
      snapshot.freshnessStatus === 'OFFLINE_CACHED'
        ? 'وضع عدم الاتصال نشط؛ البيانات المعروضة مخزنة محلياً وغير مباشرة.'
        : snapshot.freshnessStatus === 'STALE'
        ? 'البيانات المحفوظة قديمة وتحتاج لتحديث جديد.'
        : 'تم حفظ القراءة الأولى في قاعدة البيانات المحلية بنجاح.';

    return {
      direction: 'UNCLEAR',
      directionLabelAr: 'غير واضح',
      badgeSymbol: '⚪',
      trendStrengthPercent: null,
      trendStrengthLabelAr: 'تتطلب قراءتين على الأقل',
      confidencePercent: null,
      confidenceLabelAr: 'بيانات أولية فقط',
      lastUpdatedAtMillis: snapshot.lastUpdatedAtMillis,
      deltaPercent: null,
      analyticalSummaryAr: `يتوفر حالياً ${prices.length} سجل سعري مخزن دون سلسلة زمنية كافية (أقل من قراءتين). أضف قراءة زمنية لاحقة ليحسب النظام اتجاه السوق وقوة الاتجاه ودرجة الثقة آلياً. ${freshnessNote}`,
      isOfflineOrStale,
    };
  }

  const firstPrice = primaryHistory[0].closePrice;
  const latestPrice = primaryHistory[primaryHistory.length - 1].closePrice;
  const prevPrice = primaryHistory[primaryHistory.length - 2].closePrice;

  const cumulativeDeltaPct =
    firstPrice > 0 ? ((latestPrice - firstPrice) / firstPrice) * 100 : 0;
  const stepDeltaPct =
    prevPrice > 0 ? ((latestPrice - prevPrice) / prevPrice) * 100 : 0;

  let direction: MarketDirection;
  if (cumulativeDeltaPct > 0.15 && stepDeltaPct >= -0.05) {
    direction = 'BULLISH';
  } else if (cumulativeDeltaPct < -0.15 && stepDeltaPct <= 0.05) {
    direction = 'BEARISH';
  } else if (Math.abs(cumulativeDeltaPct) <= 0.15) {
    direction = 'NEUTRAL';
  } else {
    direction = 'UNCLEAR';
  }

  const metaByDirection: Record<
    MarketDirection,
    { labelAr: string; symbol: string }
  > = {
    BULLISH: { labelAr: 'صاعد', symbol: '🟢' },
    BEARISH: { labelAr: 'هابط', symbol: '🔴' },
    NEUTRAL: { labelAr: 'محايد', symbol: '🟡' },
    UNCLEAR: { labelAr: 'غير واضح', symbol: '⚪' },
  };

  const strengthPct = Math.min(
    100,
    Math.max(10, Math.round(Math.abs(cumulativeDeltaPct) * 25))
  );
  const trendStrengthLabelAr =
    direction === 'NEUTRAL'
      ? 'ضعيفة (نطاق عرضي)'
      : direction === 'UNCLEAR'
      ? 'متذبذبة غير مستقرة'
      : strengthPct >= 70
      ? `قوية (${strengthPct}%)`
      : strengthPct >= 40
      ? `متوسطة (${strengthPct}%)`
      : `محدودة (${strengthPct}%)`;

  let confidence = 35;
  if (primaryHistory.length >= 3) confidence += 15;
  if (primaryHistory.length >= 5) confidence += 10;
  if (hasGlobal && hasLocal) confidence += 15;
  if (hasConfirmed) confidence += 15;
  if (isOfflineOrStale) confidence -= 20;
  const finalConfidence = Math.min(95, Math.max(15, confidence));

  const confidenceLabelAr =
    finalConfidence >= 75
      ? `مرتفعة (${finalConfidence}%)`
      : finalConfidence >= 50
      ? `متوسطة (${finalConfidence}%)`
      : `منخفضة (${finalConfidence}%)`;

  const deltaSign = cumulativeDeltaPct >= 0 ? '+' : '';
  const deltaText = `${deltaSign}${cumulativeDeltaPct.toFixed(2)}%`;
  const seriesTitle =
    globalHistory.length >= 2 ? 'الأونصة العالمية' : 'السوق المحلي في اليمن';
  const offlineSuffix =
    snapshot.freshnessStatus === 'OFFLINE_CACHED'
      ? ' (البيانات مخزنة محلياً وغير مباشرة بسبب وضع عدم الاتصال).'
      : snapshot.freshnessStatus === 'STALE'
      ? ' (تنبيه: آخر قراءة محفوظة قديمة وتحتاج لتحديث).'
      : '.';

  return {
    direction,
    directionLabelAr: metaByDirection[direction].labelAr,
    badgeSymbol: metaByDirection[direction].symbol,
    trendStrengthPercent: strengthPct,
    trendStrengthLabelAr,
    confidencePercent: finalConfidence,
    confidenceLabelAr,
    lastUpdatedAtMillis: snapshot.lastUpdatedAtMillis,
    deltaPercent: cumulativeDeltaPct,
    analyticalSummaryAr: `استناداً إلى ${primaryHistory.length} قراءات مخزنة لـ${seriesTitle}، سجل السعر تغيراً تراكمياً قدره ${deltaText} مما يشير إلى اتجاه ${metaByDirection[direction].labelAr} بقوة ${trendStrengthLabelAr} وثقة ${confidenceLabelAr}${offlineSuffix}`,
    isOfflineOrStale,
  };
}

export function calculateGoldValue(
  grams: number,
  karatOption: KaratOption,
  snapshot: CachedMarketSnapshot,
  sanaaDirect?: SanaaDirectMarketPayload | null
): GoldCalculationResult {
  const safeGrams = Math.max(0, Number.isFinite(grams) ? grams : 0);
  const globalEntity = findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD);
  const globalOunceUsd = globalEntity?.spotPrice ?? null;
  const directFx = sanaaDirect?.fxReadings.find(
    (f) => f.pairCode === 'USD_YER' && (f.sellYer != null || f.buyYer != null)
  );
  const usdToYer =
    findPriceByKey(snapshot, ASSET_KEYS.FX_USD_YER)?.spotPrice ??
    directFx?.sellYer ??
    directFx?.buyYer ??
    null;

  const globalGram24Usd =
    globalOunceUsd !== null && globalOunceUsd > 0
      ? globalOunceUsd / TROY_OUNCE_GRAMS
      : null;
  const globalPricePerGramUsd =
    globalGram24Usd !== null ? globalGram24Usd * karatOption.purityRatio : null;
  const globalTotalUsd =
    globalPricePerGramUsd !== null ? globalPricePerGramUsd * safeGrams : null;
  const globalTotalYer =
    globalTotalUsd !== null && usdToYer !== null && usdToYer > 0
      ? globalTotalUsd * usdToYer
      : null;

  const globalCertainty: PriceCertainty =
    globalTotalUsd === null
      ? 'UNAVAILABLE'
      : karatOption.karat === 24 && globalEntity?.isConfirmed
      ? 'CONFIRMED'
      : 'ESTIMATED_CALCULATED';

  // Priority 1: Actual Sana'a Direct Market Sources (boqash.com / WhatsApp channel)
  const sanaaDirectReading = sanaaDirect?.karatReadings.find(
    (k) =>
      k.karat === karatOption.karat &&
      k.origin !== 'UNAVAILABLE' &&
      (k.buyYer != null || k.sellYer != null || k.spotYer != null)
  );

  // Priority 2: Stored Yemen/Sana'a local karat table
  const directLocal = findPriceByKey(
    snapshot,
    ASSET_KEYS.localSanaaKarat(karatOption.karat)
  );
  const fallbackLocal = snapshot.tables.savedPrices.find(
    (p) => p.marketType === 'LOCAL_SANAA' && typeof p.karat === 'number'
  );

  let localBuyPerGramYer: number | null = null;
  let localSellPerGramYer: number | null = null;
  let localCertainty: PriceCertainty = 'UNAVAILABLE';
  let localReferenceNoteAr = `لم يتم جلب سعر محلي لعيار ${karatOption.karat} في صنعاء بعد — اضغط تحديث لسحب أسعار السوق.`;
  let localSourceNameAr: string | null = null;
  let localSourceUpdatedAtMillis: number | null = null;
  let isFromSanaaDirectSource = false;

  if (sanaaDirectReading) {
    localBuyPerGramYer = sanaaDirectReading.buyYer ?? null;
    localSellPerGramYer =
      sanaaDirectReading.sellYer ?? sanaaDirectReading.spotYer ?? null;
    localSourceNameAr = sanaaDirectReading.sourceNameAr;
    localSourceUpdatedAtMillis =
      sanaaDirectReading.updatedAtMillis ?? sanaaDirect?.fetchedAtMillis ?? null;
    isFromSanaaDirectSource = true;
    localCertainty =
      sanaaDirectReading.origin === 'DIRECT_LOCAL_SOURCE'
        ? 'CONFIRMED'
        : 'ESTIMATED_CALCULATED';
    localReferenceNoteAr =
      sanaaDirectReading.origin === 'DIRECT_LOCAL_SOURCE'
        ? `محسوب مباشرة بأسعار الشراء والبيع الفعلية لعيار ${karatOption.karat} في سوق صنعاء (${sanaaDirectReading.sourceNameAr}).`
        : `مشتق من أسعار الشراء والبيع الفعلية المجلوبة لسوق صنعاء (${sanaaDirectReading.sourceNameAr}).`;
  } else if (directLocal) {
    localBuyPerGramYer = directLocal.buyPrice ?? null;
    localSellPerGramYer = directLocal.sellPrice ?? directLocal.spotPrice ?? null;
    localSourceNameAr = directLocal.sourceLabel;
    localSourceUpdatedAtMillis = directLocal.updatedAtMillis;
    localCertainty = directLocal.isConfirmed ? 'CONFIRMED' : 'ESTIMATED_CALCULATED';
    localReferenceNoteAr = directLocal.isConfirmed
      ? `مأخوذ مباشرة من السعر المؤكد المسجل لعيار ${karatOption.karat} في اليمن (${directLocal.sourceLabel}).`
      : `مبني على قراءة تقديرية محفوظة لعيار ${karatOption.karat} (${directLocal.sourceLabel}).`;
  } else if (fallbackLocal && fallbackLocal.karat) {
    const scaleFactor = karatOption.karat / fallbackLocal.karat;
    localBuyPerGramYer =
      fallbackLocal.buyPrice !== null && fallbackLocal.buyPrice !== undefined
        ? fallbackLocal.buyPrice * scaleFactor
        : null;
    const baseSell = fallbackLocal.sellPrice ?? fallbackLocal.spotPrice ?? null;
    localSellPerGramYer = baseSell !== null ? baseSell * scaleFactor : null;
    localSourceNameAr = fallbackLocal.sourceLabel;
    localSourceUpdatedAtMillis = fallbackLocal.updatedAtMillis;
    localCertainty = 'ESTIMATED_CALCULATED';
    localReferenceNoteAr = `سعر تقديري محسوب رياضياً من سعر عيار ${fallbackLocal.karat} المسجل في اليمن.`;
  } else if (globalTotalYer !== null && safeGrams > 0) {
    localSellPerGramYer = globalTotalYer / safeGrams;
    localSourceNameAr = 'الأونصة العالمية × سعر الصرف';
    localSourceUpdatedAtMillis = globalEntity?.updatedAtMillis ?? null;
    localCertainty = 'ESTIMATED_CALCULATED';
    localReferenceNoteAr =
      'سعر تقديري محسوب من الأونصة العالمية وسعر الصرف لعدم توفر تسعيرة مباشرة من صنعاء بعد.';
  }

  const localBuyTotalYer =
    localBuyPerGramYer !== null ? localBuyPerGramYer * safeGrams : null;
  const localSellTotalYer =
    localSellPerGramYer !== null ? localSellPerGramYer * safeGrams : null;

  const localBuyTotalUsd =
    localBuyTotalYer !== null && usdToYer !== null && usdToYer > 0
      ? localBuyTotalYer / usdToYer
      : null;
  const localSellTotalUsd =
    localSellTotalYer !== null && usdToYer !== null && usdToYer > 0
      ? localSellTotalYer / usdToYer
      : null;

  const spreadYer =
    localSellTotalYer !== null && localBuyTotalYer !== null
      ? localSellTotalYer - localBuyTotalYer
      : null;
  const spreadUsd =
    spreadYer !== null && usdToYer !== null && usdToYer > 0
      ? spreadYer / usdToYer
      : null;
  const spreadPercent =
    spreadYer !== null && localSellTotalYer !== null && localSellTotalYer > 0
      ? (spreadYer / localSellTotalYer) * 100
      : null;

  return {
    grams: safeGrams,
    karat: karatOption,
    globalPricePerGramUsd,
    globalTotalUsd,
    globalTotalYer,
    globalCertainty,
    localBuyPerGramYer,
    localSellPerGramYer,
    localBuyTotalYer,
    localSellTotalYer,
    localBuyTotalUsd,
    localSellTotalUsd,
    spreadYer,
    spreadUsd,
    spreadPercent,
    localCertainty,
    localReferenceNoteAr,
    localSourceNameAr,
    localSourceUpdatedAtMillis,
    isFromSanaaDirectSource,
  };
}

/**
 * Exact mandatory disclaimer text required when local Sana'a gold prices
 * are estimated/calculated rather than confirmed from local gold shops.
 */
export const MANDATORY_SANAA_ESTIMATE_NOTICE =
  'السعر تقديري ومحسوب، وليس سعرًا مؤكدًا من محلات الذهب';

export interface SanaaGapFactor {
  id: string;
  titleAr: string;
  explanationAr: string;
}

export const SANAA_GAP_FACTORS: SanaaGapFactor[] = [
  {
    id: 'fx_rate',
    titleAr: 'خصوصية سعر الصرف في اليمن',
    explanationAr:
      'يتأثر تسعير الذهب في اليمن بسعر صرف الدولار الفعلي في السوق الميداني المحلي، والذي يختلف عادةً عن السعر الرسمي أو المؤشرات الدولية العامة.',
  },
  {
    id: 'craftsmanship',
    titleAr: 'المصنعية وأجور الصياغة',
    explanationAr:
      'سعر الذهب الخام المشتق من الأونصة العالمية لا يشمل تكلفة الصياغة والمصنعية والدمغة، بينما يتضمن سعر البيع في المحلات مصنعية تختلف حسب العيار والتصميم والمنشأ.',
  },
  {
    id: 'supply_demand',
    titleAr: 'العرض والطلب الموسمي',
    explanationAr:
      'ارتفاع الطلب المحلي في مواسم المناسبات والأعياد أو شح المعروض من السبائك والعيارات المطلوبة (مثل 21 و18) يرفع السعر المحلي فوق المعادل العالمي.',
  },
  {
    id: 'transport_import',
    titleAr: 'تكاليف النقل والاستيراد والتأمين',
    explanationAr:
      'تشمل تكلفة وصول السبائك والمشغولات إلى السوق المحلي مصاريف الشحن والتأمين والتخليص والسيولة النقدية.',
  },
  {
    id: 'merchant_margin',
    titleAr: 'هامش التاجر وفارق البيع والشراء',
    explanationAr:
      'يضيف تجار الذهب هامشاً تشغيلياً يغطي تكاليف المحل والتحوط ضد تذبذب الأونصة العالمية وتقلبات سعر الصرف، وهو ما يظهر في الفارق بين سعري البيع والشراء.',
  },
  {
    id: 'local_conditions',
    titleAr: 'ظروف السوق المحلي والسيولة',
    explanationAr:
      'تؤثر حالة السيولة النقدية وسرعة التحويلات وتوقيت التسعير اليومي مقارنة بجلسات لندن ونيويورك على اتساع أو ضيق الفجوة بين السعرين.',
  },
];

export type GapDirection = 'HIGHER' | 'LOWER' | 'EQUAL' | 'UNAVAILABLE';

export interface GlobalLocalComparisonResult {
  karat: KaratOption;
  globalOunceUsd: number | null;
  globalGramUsd: number | null;
  sanaaFxUsdToYer: number | null;
  internationalFxUsdToYer: number | null;
  calculatedLocalRawYer: number | null;
  actualLocalSellYer: number | null;
  actualLocalBuyYer: number | null;
  isActualLocalConfirmed: boolean;
  isFromSanaaDirectSource: boolean;
  localSourceLabel: string | null;
  localUpdatedAtMillis: number | null;
  differenceYer: number | null;
  differenceUsd: number | null;
  differencePercent: number | null;
  gapDirection: GapDirection;
  gapSummaryAr: string;
}

export function compareGlobalVsLocal(
  karatOption: KaratOption,
  snapshot: CachedMarketSnapshot,
  sanaaDirect?: SanaaDirectMarketPayload | null
): GlobalLocalComparisonResult {
  const globalRecord = findPriceByKey(snapshot, ASSET_KEYS.GLOBAL_XAU_USD);
  const globalOunceUsd = globalRecord?.spotPrice ?? null;
  const globalGramUsd =
    globalOunceUsd !== null && globalOunceUsd > 0
      ? (globalOunceUsd / TROY_OUNCE_GRAMS) * karatOption.purityRatio
      : null;

  const sanaaFxRecord = findPriceByKey(snapshot, ASSET_KEYS.FX_USD_YER);
  const directFx = sanaaDirect?.fxReadings.find(
    (f) => f.pairCode === 'USD_YER' && (f.sellYer != null || f.buyYer != null)
  );
  const intlFxRecord = findPriceByKey(
    snapshot,
    ASSET_KEYS.FX_USD_YER_INTERNATIONAL
  );
  const sanaaFxUsdToYer =
    sanaaFxRecord?.spotPrice != null && sanaaFxRecord.spotPrice > 0
      ? sanaaFxRecord.spotPrice
      : directFx?.sellYer ?? directFx?.buyYer ?? null;
  const internationalFxUsdToYer =
    intlFxRecord?.spotPrice != null && intlFxRecord.spotPrice > 0
      ? intlFxRecord.spotPrice
      : null;

  // Strictly use Sana'a local FX for calculated raw price in Sana'a
  const calculatedLocalRawYer =
    globalGramUsd !== null && sanaaFxUsdToYer !== null
      ? globalGramUsd * sanaaFxUsdToYer
      : null;

  // Priority 1: Actual Sana'a price fetched from boqash.com / WhatsApp channel
  const sanaaReading = sanaaDirect?.karatReadings.find(
    (k) =>
      k.karat === karatOption.karat &&
      k.origin !== 'UNAVAILABLE' &&
      (k.sellYer != null || k.spotYer != null || k.buyYer != null)
  );
  const localRecord = findPriceByKey(
    snapshot,
    ASSET_KEYS.localSanaaKarat(karatOption.karat)
  );

  const isFromSanaaDirectSource = Boolean(sanaaReading);
  const actualLocalSellYer = sanaaReading
    ? sanaaReading.sellYer ?? sanaaReading.spotYer ?? sanaaReading.buyYer ?? null
    : localRecord?.sellPrice ?? localRecord?.spotPrice ?? null;
  const actualLocalBuyYer = sanaaReading
    ? sanaaReading.buyYer ?? null
    : localRecord?.buyPrice ?? null;
  const isActualLocalConfirmed = sanaaReading
    ? sanaaReading.origin === 'DIRECT_LOCAL_SOURCE'
    : Boolean(localRecord?.isConfirmed);
  const localSourceLabel = sanaaReading
    ? sanaaReading.sourceNameAr
    : localRecord?.sourceLabel ?? null;
  const localUpdatedAtMillis = sanaaReading
    ? sanaaReading.updatedAtMillis ?? sanaaDirect?.fetchedAtMillis ?? null
    : localRecord?.updatedAtMillis ?? null;

  let differenceYer: number | null = null;
  let differenceUsd: number | null = null;
  let differencePercent: number | null = null;
  let gapDirection: GapDirection = 'UNAVAILABLE';
  let gapSummaryAr: string;

  if (
    calculatedLocalRawYer !== null &&
    actualLocalSellYer !== null &&
    calculatedLocalRawYer > 0
  ) {
    differenceYer = actualLocalSellYer - calculatedLocalRawYer;
    differenceUsd =
      sanaaFxUsdToYer !== null && sanaaFxUsdToYer > 0
        ? differenceYer / sanaaFxUsdToYer
        : null;
    differencePercent = (differenceYer / calculatedLocalRawYer) * 100;

    if (Math.abs(differencePercent) < 0.05) {
      gapDirection = 'EQUAL';
      gapSummaryAr = `سعر صنعاء الفعلي لعيار ${karatOption.karat} متطابق تقريباً مع السعر الخام العالمي المحسوب بسعر الصرف المحلي.`;
    } else if (differenceYer > 0) {
      gapDirection = 'HIGHER';
      gapSummaryAr = `سعر صنعاء الفعلي لعيار ${karatOption.karat} أعلى من المعادل العالمي الخام بمقدار ${formatNumeric(
        Math.abs(differenceYer),
        0
      )} ريال يمني للغرام (+${Math.abs(differencePercent).toFixed(2)}%)، ويعكس ذلك المصنعية وهوامش التاجر والطلب المحلي وتكاليف النقل.`;
    } else {
      gapDirection = 'LOWER';
      gapSummaryAr = `سعر صنعاء الفعلي لعيار ${karatOption.karat} أقل من المعادل العالمي الخام بمقدار ${formatNumeric(
        Math.abs(differenceYer),
        0
      )} ريال يمني للغرام (-${Math.abs(differencePercent).toFixed(2)}%)، وقد يعود ذلك لضعف الطلب المؤقت أو تباطؤ تحديث التسعيرة المحلية مقارنة بحركة الأونصة.`;
    }
  } else if (globalGramUsd === null) {
    gapSummaryAr =
      'حدّث سعر الذهب العالمي (XAU/USD) أولاً لحساب المعادل الخام ومقارنته بسعر صنعاء الفعلي.';
  } else if (sanaaFxUsdToYer === null) {
    gapSummaryAr =
      'سجّل أو حدّث سعر صرف الدولار الميداني في صنعاء (USD/YER) لحساب المعادل الخام ومقارنته بسعر صنعاء الفعلي بدقة.';
  } else {
    gapSummaryAr = `تم حساب المعادل العالمي الخام لعيار ${karatOption.karat} بالريال اليمني. حدّث مصادر صنعاء المباشرة لسحب السعر الفعلي وحساب الفارق الدقيق.`;
  }

  return {
    karat: karatOption,
    globalOunceUsd,
    globalGramUsd,
    sanaaFxUsdToYer,
    internationalFxUsdToYer,
    calculatedLocalRawYer,
    actualLocalSellYer,
    actualLocalBuyYer,
    isActualLocalConfirmed,
    isFromSanaaDirectSource,
    localSourceLabel,
    localUpdatedAtMillis,
    differenceYer,
    differenceUsd,
    differencePercent,
    gapDirection,
    gapSummaryAr,
  };
}


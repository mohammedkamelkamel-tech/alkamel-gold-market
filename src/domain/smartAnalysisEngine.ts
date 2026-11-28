import type {
  ChartTimeframeId,
  MacroSignalsPayload,
  MultiTimeframeItemPayload,
  OhlcvCandle,
} from '../services/marketApiClient';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import {
  ASSET_KEYS,
  type SavedPriceRecord,
} from '../services/localCacheStore';
import {
  compareGlobalVsLocal,
  KARAT_OPTIONS,
  TROY_OUNCE_GRAMS,
  type MarketDirection,
} from './marketEngine';
import {
  computeTechnicalIndicators,
  evaluateMultiTimeframe,
  type MultiTimeframeSummary,
  type TechnicalIndicatorBundle,
} from './technicalIndicatorsEngine';
import {
  computeAutomaticSupportResistance,
  type SupportResistanceReport,
} from './supportResistanceEngine';

export type ForecastHorizonId = 'SHORT' | 'MEDIUM' | 'LONG';

export const FORECAST_HORIZONS: Array<{
  id: ForecastHorizonId;
  labelAr: string;
  timeframeHintAr: string;
  primaryTimeframe: ChartTimeframeId;
}> = [
  {
    id: 'SHORT',
    labelAr: 'قصير المدى',
    timeframeHintAr: '24 – 72 ساعة (إطار 1H / 15m)',
    primaryTimeframe: '1H',
  },
  {
    id: 'MEDIUM',
    labelAr: 'متوسط المدى',
    timeframeHintAr: 'أسبوع – أسبوعان (إطار 4H)',
    primaryTimeframe: '4H',
  },
  {
    id: 'LONG',
    labelAr: 'المدى العام',
    timeframeHintAr: 'شهر فأكثر (إطار 1D / 1W)',
    primaryTimeframe: '1D',
  },
];

export type SmartForecastType =
  | 'STRONG_BULLISH'
  | 'MODERATE_BULLISH'
  | 'WEAK_BULLISH'
  | 'STRONG_BEARISH'
  | 'MODERATE_BEARISH'
  | 'WEAK_BEARISH'
  | 'SIDEWAYS'
  | 'WAIT'
  | 'UNCLEAR';

export type SignalStrengthTier =
  | 'WEAK' // 0-39
  | 'UNCLEAR' // 40-54
  | 'MODERATE' // 55-69
  | 'STRONG' // 70-84
  | 'VERY_STRONG'; // 85-100

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface WeightedPillarScore {
  id: 'TECHNICAL' | 'MULTI_TIMEFRAME' | 'MACRO_NEWS' | 'SUPPORT_RESISTANCE';
  titleAr: string;
  weightPercent: number; // 40, 25, 20, 15
  earnedPoints: number; // 0..weightPercent
  directionalBias: number; // -1 (strong bearish) .. +1 (strong bullish)
  dataAvailable: boolean;
  summaryAr: string;
}

export interface IndicatorEvidenceItem {
  nameAr: string;
  readingAr: string;
  impact: 'SUPPORTING' | 'OPPOSING' | 'NEUTRAL';
}

export interface SmartAnalysisReport {
  horizonId: ForecastHorizonId;
  timeframeLabelAr: string;
  currentPriceUsd: number | null;
  totalScore100: number; // 0..100
  strengthTier: SignalStrengthTier;
  strengthTierLabelAr: string;
  forecastType: SmartForecastType;
  forecastTypeLabelAr: string;
  overallDirection: MarketDirection;
  overallDirectionLabelAr: string;
  confidencePercent: number;
  dataCompletenessPercent: number;
  strongForecastBlocked: boolean;
  strongForecastBlockedReasonAr: string | null;
  conflictDetected: boolean;
  pillars: WeightedPillarScore[];
  reasonsAr: string[];
  supportingIndicators: IndicatorEvidenceItem[];
  opposingIndicators: IndicatorEvidenceItem[];
  riskLevel: RiskLevel;
  riskLevelLabelAr: string;
  riskReasonAr: string;
  invalidationPriceUsd: number | null;
  invalidationExplanationAr: string;
  expectedRangeUsd: { min: number; max: number } | null;
  alternativeScenarioAr: string;
  probabilisticDisclaimerAr: string;
  supportResistance: SupportResistanceReport;
  indicators: TechnicalIndicatorBundle;
  mtfSummary: MultiTimeframeSummary | null;
}

export const PROBABILISTIC_DISCLAIMER_AR =
  'تنبيه مهم: هذا التحليل والتوقع احتمالي مبني على البيانات التاريخية والمؤشرات الفنية والعوامل المتاحة فقط، وليس ضماناً لحركة السوق المستقبلية ولا يمثل توصية مالية ملزمة.';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function fmtUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtYer(val: number): string {
  return `${Math.round(val).toLocaleString('en-US')} ر.ي`;
}

export function classifySignalStrength(score100: number): {
  tier: SignalStrengthTier;
  labelAr: string;
} {
  const s = clamp(Math.round(score100), 0, 100);
  if (s >= 85) return { tier: 'VERY_STRONG', labelAr: 'قوية جدًا (85–100)' };
  if (s >= 70) return { tier: 'STRONG', labelAr: 'قوية (70–84)' };
  if (s >= 55) return { tier: 'MODERATE', labelAr: 'متوسطة (55–69)' };
  if (s >= 40) return { tier: 'UNCLEAR', labelAr: 'غير واضحة (40–54)' };
  return { tier: 'WEAK', labelAr: 'ضعيفة (0–39)' };
}

export function forecastTypeLabelAr(type: SmartForecastType): string {
  switch (type) {
    case 'STRONG_BULLISH':
      return 'صعود قوي';
    case 'MODERATE_BULLISH':
      return 'صعود متوسط';
    case 'WEAK_BULLISH':
      return 'صعود ضعيف';
    case 'STRONG_BEARISH':
      return 'هبوط قوي';
    case 'MODERATE_BEARISH':
      return 'هبوط متوسط';
    case 'WEAK_BEARISH':
      return 'هبوط ضعيف';
    case 'SIDEWAYS':
      return 'اتجاه جانبي';
    case 'WAIT':
      return 'انتظار';
    case 'UNCLEAR':
    default:
      return 'غير واضح';
  }
}

export function directionLabelAr(direction: MarketDirection): string {
  switch (direction) {
    case 'BULLISH':
      return 'صاعد';
    case 'BEARISH':
      return 'هابط';
    case 'NEUTRAL':
      return 'محايد / جانبي';
    case 'UNCLEAR':
    default:
      return 'غير واضح';
  }
}

function dirToNum(d: MarketDirection): number {
  if (d === 'BULLISH') return 1;
  if (d === 'BEARISH') return -1;
  return 0;
}

export function computeSmartAnalysis(params: {
  candles: OhlcvCandle[];
  hasReliableVolume: boolean;
  mtfItems: MultiTimeframeItemPayload[] | null;
  macroSignals: MacroSignalsPayload | null;
  horizonId: ForecastHorizonId;
}): SmartAnalysisReport {
  const { candles, hasReliableVolume, mtfItems, macroSignals, horizonId } = params;
  const horizonMeta =
    FORECAST_HORIZONS.find((h) => h.id === horizonId) ?? FORECAST_HORIZONS[0];

  const indicators = computeTechnicalIndicators(candles, hasReliableVolume);
  const supportResistance = computeAutomaticSupportResistance(candles, indicators);
  const mtfSummary =
    mtfItems && mtfItems.length > 0 ? evaluateMultiTimeframe(mtfItems) : null;

  const currentPrice = indicators.latestClose;
  const candleCount = candles.length;

  // ================================================================
  // PILLAR 1: Technical Analysis (40%)
  // ================================================================
  const taAvailable = candleCount >= 20 && currentPrice !== null;
  const rawEvidence: Array<{
    nameAr: string;
    readingAr: string;
    bias: number; // -1, 0, +1
  }> = [];

  if (indicators.rsi.value !== null) {
    const v = indicators.rsi.value;
    let bias = 0;
    if (v >= 55 && v < 72) bias = 1;
    else if (v <= 45 && v > 28) bias = -1;
    else if (v <= 28) bias = 0.6; // oversold reversal watch
    else if (v >= 72) bias = -0.6; // overbought pullback risk
    rawEvidence.push({
      nameAr: 'مؤشر القوة النسبية RSI (14)',
      readingAr: `${v.toFixed(1)} — ${indicators.rsi.stateLabelAr}`,
      bias,
    });
  }

  if (indicators.macd.macdLine !== null && indicators.macd.signalLine !== null) {
    const bias = dirToNum(indicators.macd.direction);
    rawEvidence.push({
      nameAr: 'مؤشر MACD (12, 26, 9)',
      readingAr: `${indicators.macd.crossoverLabelAr} (${indicators.macd.momentumLabelAr})`,
      bias,
    });
  }

  if (indicators.ema.ema20 !== null) {
    const bias = dirToNum(indicators.ema.direction);
    rawEvidence.push({
      nameAr: 'المتوسطات الأسية EMA (20/50/100/200)',
      readingAr: indicators.ema.signalLabelAr,
      bias,
    });
  }

  if (indicators.bollinger.middle !== null && indicators.bollinger.percentB !== null) {
    const bias = dirToNum(indicators.bollinger.direction);
    rawEvidence.push({
      nameAr: 'نطاقات بولينجر Bollinger Bands',
      readingAr: `${indicators.bollinger.volatilityLabelAr} (%B = ${(
        indicators.bollinger.percentB * 100
      ).toFixed(0)}%)`,
      bias,
    });
  }

  if (indicators.volume.available && indicators.volume.ratioToAverage !== null) {
    const volStrong = indicators.volume.ratioToAverage >= 1.15;
    const priceDir =
      candles.length >= 2
        ? candles[candles.length - 1].close >= candles[candles.length - 2].close
          ? 1
          : -1
        : 0;
    rawEvidence.push({
      nameAr: 'حجم التداول الفعلي (Volume)',
      readingAr: `${indicators.volume.activityLabelAr} (${indicators.volume.ratioToAverage.toFixed(
        2
      )}x من المتوسط)`,
      bias: volStrong ? priceDir * 0.7 : 0,
    });
  }

  let taBias = 0;
  let taConflictRatio = 0;
  let taEarnedPoints = 0;

  if (taAvailable && rawEvidence.length > 0) {
    const posSum = rawEvidence.filter((e) => e.bias > 0.2).reduce((s, e) => s + e.bias, 0);
    const negSum = rawEvidence
      .filter((e) => e.bias < -0.2)
      .reduce((s, e) => s + Math.abs(e.bias), 0);
    const totalMag = posSum + negSum;

    taBias = totalMag > 0 ? clamp((posSum - negSum) / Math.max(rawEvidence.length * 0.85, 1), -1, 1) : 0;
    const minSide = Math.min(posSum, negSum);
    const maxSide = Math.max(posSum, negSum);
    taConflictRatio = maxSide > 0 ? minSide / maxSide : 0;

    // Points reflect alignment clarity + sample depth (max 40)
    const depthFactor = clamp(candleCount / 50, 0.55, 1);
    const alignmentScore = Math.abs(taBias); // 0..1
    const clarityPoints = (0.35 + 0.65 * alignmentScore) * 40 * depthFactor;
    taEarnedPoints = Math.round(clamp(clarityPoints * (1 - taConflictRatio * 0.35), 8, 40));
  }

  const technicalPillar: WeightedPillarScore = {
    id: 'TECHNICAL',
    titleAr: 'التحليل الفني (RSI / MACD / EMA / Bollinger)',
    weightPercent: 40,
    earnedPoints: taEarnedPoints,
    directionalBias: taBias,
    dataAvailable: taAvailable,
    summaryAr: taAvailable
      ? `تم تقييم ${rawEvidence.length} مؤشرات فنية حقيقية على ${candleCount} شمعة (${indicators.compositeSignalAr}).`
      : 'عدد الشموع الحالية غير كافٍ لتقييم كامل لمحور التحليل الفني.',
  };

  // ================================================================
  // PILLAR 2: Multi-Timeframe Trend (25%)
  // ================================================================
  const validMtfRows = mtfSummary
    ? mtfSummary.rows.filter((r) => r.candleCount >= 14)
    : [];
  const mtfAvailable = validMtfRows.length >= 4 && mtfSummary !== null;

  let mtfBias = 0;
  let mtfEarnedPoints = 0;

  if (mtfAvailable && mtfSummary) {
    // Weight short / medium / overall based on selected horizon
    const wShort = horizonId === 'SHORT' ? 0.5 : horizonId === 'MEDIUM' ? 0.25 : 0.15;
    const wMed = horizonId === 'SHORT' ? 0.3 : horizonId === 'MEDIUM' ? 0.5 : 0.3;
    const wLong = horizonId === 'SHORT' ? 0.2 : horizonId === 'MEDIUM' ? 0.25 : 0.55;

    mtfBias = clamp(
      dirToNum(mtfSummary.shortTerm.direction) * wShort +
        dirToNum(mtfSummary.mediumTerm.direction) * wMed +
        dirToNum(mtfSummary.overall.direction) * wLong,
      -1,
      1
    );

    const alignedCount = validMtfRows.filter((r) =>
      mtfBias >= 0.15
        ? r.direction === 'BULLISH'
        : mtfBias <= -0.15
        ? r.direction === 'BEARISH'
        : r.direction === 'NEUTRAL'
    ).length;

    const alignmentRatio = alignedCount / validMtfRows.length;
    mtfEarnedPoints = Math.round(
      clamp((0.28 + 0.72 * alignmentRatio) * 25, 5, 25)
    );

    rawEvidence.push({
      nameAr: 'التحليل متعدد الفترات (1m – 1W)',
      readingAr: `قصير: ${mtfSummary.shortTerm.labelAr} · متوسط: ${mtfSummary.mediumTerm.labelAr} · عام: ${mtfSummary.overall.labelAr}`,
      bias: mtfBias,
    });
  }

  const mtfPillar: WeightedPillarScore = {
    id: 'MULTI_TIMEFRAME',
    titleAr: 'الاتجاه متعدد الفترات (1m – 1W)',
    weightPercent: 25,
    earnedPoints: mtfEarnedPoints,
    directionalBias: mtfBias,
    dataAvailable: mtfAvailable,
    summaryAr: mtfAvailable
      ? `تم رصد ${validMtfRows.length} من 8 أطر زمنية حقيقية؛ الاتجاه العام: ${mtfSummary!.overall.labelAr}.`
      : 'بيانات الأطر الزمنية المتعددة غير مكتملة حالياً؛ يتم خفض قوة التوقع تلقائياً.',
  };

  // ================================================================
  // PILLAR 3: News & Economic Data (20%)
  // ================================================================
  const macroAvailable =
    macroSignals !== null &&
    macroSignals.available &&
    (macroSignals.drivers.length > 0 || macroSignals.headlines.length > 0);

  let macroBias = 0;
  let macroEarnedPoints = 0;

  if (macroAvailable && macroSignals) {
    let scoreSum = 0;
    let weightSum = 0;

    for (const d of macroSignals.drivers) {
      const b = d.goldImpact === 'BULLISH' ? 1 : d.goldImpact === 'BEARISH' ? -1 : 0;
      scoreSum += b * 2.0; // real quantitative DXY / US10Y carry 2x weight
      weightSum += 2.0;
      rawEvidence.push({
        nameAr: d.labelAr,
        readingAr: `${d.value.toFixed(2)} (${d.changePercent >= 0 ? '+' : ''}${d.changePercent.toFixed(2)}%)`,
        bias: b * 0.85,
      });
    }

    const activeHeadlines = macroSignals.headlines.filter(
      (h) => h.goldImpact !== 'NEUTRAL'
    );
    if (activeHeadlines.length > 0) {
      const hBull = activeHeadlines.filter((h) => h.goldImpact === 'BULLISH').length;
      const hBear = activeHeadlines.filter((h) => h.goldImpact === 'BEARISH').length;
      const hNet = (hBull - hBear) / activeHeadlines.length;
      scoreSum += hNet * 1.4;
      weightSum += 1.4;
      rawEvidence.push({
        nameAr: 'موجز الأخبار الاقتصادية للذهب',
        readingAr: `${hBull} عناوين داعمة للصعود مقابل ${hBear} عناوين ضاغطة للهبوط`,
        bias: hNet * 0.7,
      });
    }

    macroBias = weightSum > 0 ? clamp(scoreSum / weightSum, -1, 1) : 0;
    const coverageRatio = clamp(
      (macroSignals.drivers.length * 0.35 + Math.min(macroSignals.headlines.length, 6) * 0.05),
      0.35,
      1
    );
    macroEarnedPoints = Math.round(
      clamp((0.35 + 0.65 * Math.abs(macroBias)) * 20 * coverageRatio, 5, 20)
    );
  }

  const macroPillar: WeightedPillarScore = {
    id: 'MACRO_NEWS',
    titleAr: 'الأخبار والبيانات الاقتصادية (DXY / US10Y / الأخبار)',
    weightPercent: 20,
    earnedPoints: macroEarnedPoints,
    directionalBias: macroBias,
    dataAvailable: macroAvailable,
    summaryAr: macroAvailable
      ? `تم تحليل ${macroSignals!.drivers.length} مؤشرات اقتصادية حية و${macroSignals!.headlines.length} عناوين إخبارية اقتصادية.`
      : 'بيانات الأخبار والمؤشرات الاقتصادية غير متوفرة حالياً (تم احتساب 0 من 20 بشفافية دون اختلاق).',
  };

  // ================================================================
  // PILLAR 4: Support & Resistance Structure (15%)
  // ================================================================
  const srAvailable =
    supportResistance.available &&
    currentPrice !== null &&
    (supportResistance.nearestSupport !== null ||
      supportResistance.nearestResistance !== null);

  let srBias = 0;
  let srEarnedPoints = 0;

  if (srAvailable && currentPrice !== null) {
    const s1 = supportResistance.nearestSupport;
    const r1 = supportResistance.nearestResistance;
    const atr = supportResistance.atrUsd ?? currentPrice * 0.005;

    if (s1 && r1) {
      const distToS = Math.max(currentPrice - s1.price, 0.01);
      const distToR = Math.max(r1.price - currentPrice, 0.01);
      // Room to move upward vs downward
      const roomBias = clamp((distToR - distToS) / (distToR + distToS), -1, 1);
      srBias = roomBias;

      // Higher score when price has clear structural backing or clean room
      const clarity = 0.45 + 0.55 * Math.abs(roomBias);
      srEarnedPoints = Math.round(clamp(clarity * 15, 5, 15));

      rawEvidence.push({
        nameAr: 'التموضع أمام الدعم والمقاومة',
        readingAr: `دعم S1 عند ${fmtUsd(s1.price)} (${s1.distancePercent.toFixed(2)}%) · مقاومة R1 عند ${fmtUsd(r1.price)} (${r1.distancePercent.toFixed(2)}%)`,
        bias: Math.abs(roomBias) > 0.25 ? roomBias * 0.8 : 0,
      });
    } else if (s1 && currentPrice - s1.price <= atr * 1.5) {
      srBias = 0.45;
      srEarnedPoints = 10;
    } else if (r1 && r1.price - currentPrice <= atr * 1.5) {
      srBias = -0.45;
      srEarnedPoints = 10;
    } else {
      srBias = 0;
      srEarnedPoints = 8;
    }
  }

  const srPillar: WeightedPillarScore = {
    id: 'SUPPORT_RESISTANCE',
    titleAr: 'الدعم والمقاومة التلقائية (S1–S3 / R1–R3)',
    weightPercent: 15,
    earnedPoints: srEarnedPoints,
    directionalBias: srBias,
    dataAvailable: srAvailable,
    summaryAr: srAvailable
      ? supportResistance.pricePositionSummaryAr
      : 'لا تتوفر مستويات دعم ومقاومة كافية لإتمام تقييم هذا المحور.',
  };

  const pillars: WeightedPillarScore[] = [
    technicalPillar,
    mtfPillar,
    macroPillar,
    srPillar,
  ];

  // ================================================================
  // WEIGHTED AGGREGATION & MANDATORY SAFETY RULES
  // ================================================================
  const dataCompletenessPercent = Math.round(
    pillars.reduce((sum, p) => sum + (p.dataAvailable ? p.weightPercent : 0), 0)
  );

  const weightedDirectionalBias =
    pillars.reduce((sum, p) => {
      if (!p.dataAvailable) return sum;
      return sum + p.directionalBias * (p.weightPercent / 100);
    }, 0) / Math.max(dataCompletenessPercent / 100, 0.01);

  const rawTotalScore100 = Math.round(
    clamp(
      pillars.reduce((sum, p) => sum + p.earnedPoints, 0),
      0,
      100
    )
  );

  // Detect genuine conflict between pillars or inside technical indicators
  const taVsMtfConflict =
    taAvailable &&
    mtfAvailable &&
    ((taBias >= 0.28 && mtfBias <= -0.28) || (taBias <= -0.28 && mtfBias >= 0.28));

  const bullEvidenceCount = rawEvidence.filter((e) => e.bias > 0.2).length;
  const bearEvidenceCount = rawEvidence.filter((e) => e.bias < -0.2).length;
  const evidenceConflict =
    bullEvidenceCount >= 2 &&
    bearEvidenceCount >= 2 &&
    Math.abs(bullEvidenceCount - bearEvidenceCount) <= 1;

  const conflictDetected =
    taVsMtfConflict || evidenceConflict || taConflictRatio >= 0.62;

  // Rule 1: Block strong forecasts when data is insufficient/incomplete
  const insufficientDataForStrong =
    candleCount < 35 || dataCompletenessPercent < 75 || !taAvailable;

  let effectiveScore100 = rawTotalScore100;
  let strongForecastBlocked = false;
  let strongForecastBlockedReasonAr: string | null = null;

  if (insufficientDataForStrong && effectiveScore100 >= 70) {
    effectiveScore100 = 64;
    strongForecastBlocked = true;
    const missingParts: string[] = [];
    if (candleCount < 35) missingParts.push(`عدد الشموع (${candleCount} أقل من 35)`);
    if (!mtfAvailable) missingParts.push('بيانات الفترات المتعددة');
    if (!macroAvailable) missingParts.push('الأخبار والبيانات الاقتصادية');
    if (!srAvailable) missingParts.push('مستويات الدعم والمقاومة');
    strongForecastBlockedReasonAr = `تم منع إصدار توقع قوي تلقائياً بسبب نقص اكتمال البيانات (${dataCompletenessPercent}%): ${missingParts.join('، ')}.`;
  }

  if (conflictDetected && effectiveScore100 >= 68) {
    effectiveScore100 = Math.min(effectiveScore100, 56);
  }

  const { tier: strengthTier, labelAr: strengthTierLabelAr } =
    classifySignalStrength(effectiveScore100);

  // Determine exact Forecast Type (9 types) & Direction
  let forecastType: SmartForecastType;
  let overallDirection: MarketDirection;

  if (!taAvailable || dataCompletenessPercent < 40) {
    forecastType = 'UNCLEAR';
    overallDirection = 'UNCLEAR';
    effectiveScore100 = Math.min(effectiveScore100, 44);
  } else if (conflictDetected && Math.abs(weightedDirectionalBias) < 0.34) {
    // Rule 2: Explicit "WAIT" when indicators conflict
    forecastType = 'WAIT';
    overallDirection = 'NEUTRAL';
  } else if (Math.abs(weightedDirectionalBias) < 0.14) {
    forecastType = effectiveScore100 >= 45 ? 'SIDEWAYS' : 'UNCLEAR';
    overallDirection = effectiveScore100 >= 45 ? 'NEUTRAL' : 'UNCLEAR';
  } else if (weightedDirectionalBias > 0) {
    overallDirection = 'BULLISH';
    if (effectiveScore100 >= 70 && !insufficientDataForStrong && weightedDirectionalBias >= 0.42) {
      forecastType = 'STRONG_BULLISH';
    } else if (effectiveScore100 >= 55 && weightedDirectionalBias >= 0.24) {
      forecastType = 'MODERATE_BULLISH';
    } else {
      forecastType = 'WEAK_BULLISH';
    }
  } else {
    overallDirection = 'BEARISH';
    if (effectiveScore100 >= 70 && !insufficientDataForStrong && weightedDirectionalBias <= -0.42) {
      forecastType = 'STRONG_BEARISH';
    } else if (effectiveScore100 >= 55 && weightedDirectionalBias <= -0.24) {
      forecastType = 'MODERATE_BEARISH';
    } else {
      forecastType = 'WEAK_BEARISH';
    }
  }

  // Classify supporting vs opposing indicators relative to overall direction
  const targetDirSign =
    overallDirection === 'BULLISH' ? 1 : overallDirection === 'BEARISH' ? -1 : 0;

  const supportingIndicators: IndicatorEvidenceItem[] = [];
  const opposingIndicators: IndicatorEvidenceItem[] = [];

  for (const ev of rawEvidence) {
    if (targetDirSign === 0) {
      if (Math.abs(ev.bias) < 0.2) {
        supportingIndicators.push({
          nameAr: ev.nameAr,
          readingAr: ev.readingAr,
          impact: 'SUPPORTING',
        });
      } else {
        opposingIndicators.push({
          nameAr: ev.nameAr,
          readingAr: ev.readingAr,
          impact: 'OPPOSING',
        });
      }
    } else if (ev.bias * targetDirSign > 0.18) {
      supportingIndicators.push({
        nameAr: ev.nameAr,
        readingAr: ev.readingAr,
        impact: 'SUPPORTING',
      });
    } else if (ev.bias * targetDirSign < -0.18) {
      opposingIndicators.push({
        nameAr: ev.nameAr,
        readingAr: ev.readingAr,
        impact: 'OPPOSING',
      });
    }
  }

  // Confidence % anchored strictly to completeness + score + conflict penalty (never > 89% to stay realistic)
  let confidencePercent = Math.round(
    clamp(
      effectiveScore100 * 0.65 +
        dataCompletenessPercent * 0.35 -
        (conflictDetected ? 14 : 0) -
        (insufficientDataForStrong ? 10 : 0),
      15,
      89
    )
  );
  if (forecastType === 'UNCLEAR') confidencePercent = Math.min(confidencePercent, 38);
  if (forecastType === 'WAIT') confidencePercent = Math.min(confidencePercent, 52);

  // Risk assessment derived from real ATR % + conflict + proximity to S1/R1
  const atrPct = indicators.atr.percentOfPrice ?? 0.5;
  const atrUsd = indicators.atr.valueUsd ?? (currentPrice ? currentPrice * 0.005 : 15);
  let riskLevel: RiskLevel = 'MEDIUM';
  let riskLevelLabelAr = 'مخاطرة متوسطة';
  let riskReasonAr = `التذبذب الفعلي (ATR) عند ${atrPct.toFixed(2)}% من السعر (${fmtUsd(atrUsd)}).`;

  if (conflictDetected || atrPct >= 1.15 || dataCompletenessPercent < 60) {
    riskLevel = 'HIGH';
    riskLevelLabelAr = 'مخاطرة مرتفعة';
    const rParts: string[] = [];
    if (conflictDetected) rParts.push('تضارب ملحوظ بين المؤشرات');
    if (atrPct >= 1.15) rParts.push(`تذبذب سعري مرتفع (ATR ${atrPct.toFixed(2)}%)`);
    if (dataCompletenessPercent < 60) rParts.push('نقص في اكتمال مصادر التحليل');
    riskReasonAr = `يرتفع مستوى المخاطرة بسبب: ${rParts.join('، ')}.`;
  } else if (atrPct <= 0.45 && !conflictDetected && effectiveScore100 >= 65) {
    riskLevel = 'LOW';
    riskLevelLabelAr = 'مخاطرة منخفضة نسبياً';
    riskReasonAr = `اتساق جيد بين الأطر الزمنية مع تذبذب مضبوط (ATR ${atrPct.toFixed(2)}%).`;
  }

  // Invalidation price & expected probabilistic range + alternative scenario
  let invalidationPriceUsd: number | null = null;
  let invalidationExplanationAr = 'لا تتوفر بيانات سعرية كافية لتحديد نقطة إلغاء دقيقة.';
  let expectedRangeUsd: { min: number; max: number } | null = null;
  let alternativeScenarioAr =
    'في حال توفر شموع وبيانات اقتصادية مكتملة لاحقاً، سيتم تحديث السيناريو البديل تلقائياً.';

  const horizonAtrMult = horizonId === 'SHORT' ? 1.5 : horizonId === 'MEDIUM' ? 2.6 : 4.2;

  if (currentPrice !== null) {
    const s1 = supportResistance.nearestSupport;
    const r1 = supportResistance.nearestResistance;
    const s2 = supportResistance.supports[1] ?? null;
    const r2 = supportResistance.resistances[1] ?? null;

    if (overallDirection === 'BULLISH') {
      invalidationPriceUsd = s1 ? s1.price - atrUsd * 0.35 : currentPrice - atrUsd * 1.4;
      invalidationExplanationAr = `يُلغى سيناريو الصعود في حال إغلاق واضح أسفل ${fmtUsd(invalidationPriceUsd)} (كسر ${s1 ? `الدعم ${s1.code} عند ${fmtUsd(s1.price)}` : 'نطاق التذبذب السفلي'}).`;

      const upperTarget = r1
        ? Math.max(r1.price, currentPrice + atrUsd * horizonAtrMult)
        : currentPrice + atrUsd * horizonAtrMult;
      const lowerBound = Math.max(invalidationPriceUsd, currentPrice - atrUsd * 0.55);
      expectedRangeUsd = { min: lowerBound, max: upperTarget };

      alternativeScenarioAr = `السيناريو البديل: في حال فشل السعر في تجاوز ${r1 ? `المقاومة ${r1.code} (${fmtUsd(r1.price)})` : 'القمم القريبة'} وكسر ${fmtUsd(invalidationPriceUsd)}، يضعف الزخم الصاعد ويُرجّح التراجع لاختبار ${s2 ? `الدعم ${s2.code} (${fmtUsd(s2.price)})` : fmtUsd(invalidationPriceUsd - atrUsd * 1.2)}.`;
    } else if (overallDirection === 'BEARISH') {
      invalidationPriceUsd = r1 ? r1.price + atrUsd * 0.35 : currentPrice + atrUsd * 1.4;
      invalidationExplanationAr = `يُلغى سيناريو الهبوط في حال إغلاق واضح أعلى ${fmtUsd(invalidationPriceUsd)} (اختراق ${r1 ? `المقاومة ${r1.code} عند ${fmtUsd(r1.price)}` : 'نطاق التذبذب العلوي'}).`;

      const lowerTarget = s1
        ? Math.min(s1.price, currentPrice - atrUsd * horizonAtrMult)
        : currentPrice - atrUsd * horizonAtrMult;
      const upperBound = Math.min(invalidationPriceUsd, currentPrice + atrUsd * 0.55);
      expectedRangeUsd = { min: lowerTarget, max: upperBound };

      alternativeScenarioAr = `السيناريو البديل: في حال الارتداد الصاعد واختراق ${fmtUsd(invalidationPriceUsd)} بثبات، يُلغى الضغط البيعي وقد يتجه السعر لاختبار ${r2 ? `المقاومة ${r2.code} (${fmtUsd(r2.price)})` : fmtUsd(invalidationPriceUsd + atrUsd * 1.2)}.`;
    } else {
      const lowEdge = s1 ? s1.price : currentPrice - atrUsd * 1.1;
      const highEdge = r1 ? r1.price : currentPrice + atrUsd * 1.1;
      invalidationPriceUsd = highEdge;
      invalidationExplanationAr = `يخرج السوق من حالة ${forecastTypeLabelAr(forecastType)} عند اختراق ${fmtUsd(highEdge)} صعوداً أو كسر ${fmtUsd(lowEdge)} هبوطاً.`;
      expectedRangeUsd = { min: lowEdge, max: highEdge };
      alternativeScenarioAr = `السيناريو البديل: تجاوز واضح أعلى ${fmtUsd(highEdge)} يفتح المجال لموجة صعودية جديدة، بينما الكسر المؤكد أسفل ${fmtUsd(lowEdge)} يرجّح عودة الضغط البيعي.`;
    }
  }

  // Dynamic data-driven reasons (zero random/canned fluff)
  const reasonsAr: string[] = [];
  if (taAvailable) {
    const rsiStr =
      indicators.rsi.value !== null ? `RSI = ${indicators.rsi.value.toFixed(1)}` : '';
    reasonsAr.push(
      `التحليل الفني (${technicalPillar.earnedPoints}/40): ${indicators.compositeSignalAr}${rsiStr ? ` مع ${rsiStr}` : ''}، وMACD في حالة ${indicators.macd.crossoverLabelAr}.`
    );
  }
  if (mtfAvailable && mtfSummary) {
    reasonsAr.push(
      `الاتجاه متعدد الفترات (${mtfPillar.earnedPoints}/25): القصير ${mtfSummary.shortTerm.labelAr}، المتوسط ${mtfSummary.mediumTerm.labelAr}، والعام ${mtfSummary.overall.labelAr}.`
    );
  } else {
    reasonsAr.push(
      'الاتجاه متعدد الفترات (0/25): لم تكتمل سلاسل الأطر الزمنية الثمانية بعد.'
    );
  }
  if (macroAvailable && macroSignals) {
    const driverText = macroSignals.drivers
      .map(
        (d) =>
          `${d.symbol === 'DX-Y.NYB' ? 'DXY' : 'US10Y'} (${d.changePercent >= 0 ? '+' : ''}${d.changePercent.toFixed(2)}%)`
      )
      .join(' و');
    reasonsAr.push(
      `الأخبار والبيانات الاقتصادية (${macroPillar.earnedPoints}/20): ${driverText || `${macroSignals.headlines.length} أخبار اقتصادية حية`} بأثر ${macroBias > 0.15 ? 'داعم للذهب' : macroBias < -0.15 ? 'ضاغط على الذهب' : 'متوازن حالياً'}.`
    );
  }
  if (srAvailable) {
    reasonsAr.push(
      `الدعم والمقاومة (${srPillar.earnedPoints}/15): ${supportResistance.pricePositionSummaryAr}`
    );
  }
  if (conflictDetected) {
    reasonsAr.push(
      'تنبيه التضارب: يوجد تعارض فعلي بين الإشارات المؤيدة والمعارضة، ما يرفع أولوية الحذر أو الانتظار.'
    );
  }
  if (strongForecastBlockedReasonAr) {
    reasonsAr.push(strongForecastBlockedReasonAr);
  }

  return {
    horizonId,
    timeframeLabelAr: `${horizonMeta.labelAr} · ${horizonMeta.timeframeHintAr}`,
    currentPriceUsd: currentPrice,
    totalScore100: effectiveScore100,
    strengthTier,
    strengthTierLabelAr,
    forecastType,
    forecastTypeLabelAr: forecastTypeLabelAr(forecastType),
    overallDirection,
    overallDirectionLabelAr: directionLabelAr(overallDirection),
    confidencePercent,
    dataCompletenessPercent,
    strongForecastBlocked,
    strongForecastBlockedReasonAr,
    conflictDetected,
    pillars,
    reasonsAr,
    supportingIndicators,
    opposingIndicators,
    riskLevel,
    riskLevelLabelAr,
    riskReasonAr,
    invalidationPriceUsd,
    invalidationExplanationAr,
    expectedRangeUsd,
    alternativeScenarioAr,
    probabilisticDisclaimerAr: PROBABILISTIC_DISCLAIMER_AR,
    supportResistance,
    indicators,
    mtfSummary,
  };
}

// ====================================================================
// SANA'A LOCAL GOLD FORECAST ENGINE (8 REQUIRED FACTORS)
// ====================================================================

export type LocalSupplyDemandState = 'HIGH_DEMAND' | 'BALANCED' | 'WEAK_DEMAND';
export type LocalEconomicConditionState = 'PRESSURED' | 'STABLE' | 'IMPROVING';

export interface SanaaLocalContextInput {
  supplyDemand: LocalSupplyDemandState;
  economicCondition: LocalEconomicConditionState;
  makingFeeYerPerGram: number; // average craftsmanship / مصنعية (YER/g)
}

export type SanaaForecastOutcome =
  | 'EXPECTED_RISE'
  | 'EXPECTED_DROP'
  | 'EXPECTED_STABILITY'
  | 'WAIT'
  | 'UNCLEAR';

export interface SanaaKaratPriceRange {
  karat: 24 | 21 | 18;
  currentReferenceYer: number;
  isCurrentConfirmed: boolean;
  expectedMinYer: number;
  expectedMaxYer: number;
  expectedWithMakingMinYer: number;
  expectedWithMakingMaxYer: number;
}

export interface SanaaFactorItem {
  titleAr: string;
  valueAr: string;
  impactLabelAr: string;
  direction: MarketDirection;
}

export interface SanaaLocalForecastReport {
  available: boolean;
  outcome: SanaaForecastOutcome;
  outcomeLabelAr: string;
  direction: MarketDirection;
  confidencePercent: number;
  timeframeLabelAr: string;
  factors: SanaaFactorItem[];
  reasonsAr: string[];
  karatRanges: SanaaKaratPriceRange[];
  alternativeScenarioAr: string;
  missingDataNoticeAr: string | null;
  probabilisticDisclaimerAr: string;
}

export function computeSanaaLocalForecast(params: {
  snapshot: CachedMarketSnapshot;
  globalReport: SmartAnalysisReport | null;
  horizonId: ForecastHorizonId;
  context: SanaaLocalContextInput;
}): SanaaLocalForecastReport {
  const { snapshot, globalReport, horizonId, context } = params;
  const horizonMeta =
    FORECAST_HORIZONS.find((h) => h.id === horizonId) ?? FORECAST_HORIZONS[0];

  const prices = snapshot.tables.savedPrices;
  const globalPriceRec: SavedPriceRecord | undefined = prices.find(
    (p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD
  );
  const sanaaFxRec: SavedPriceRecord | undefined = prices.find(
    (p) => p.assetKey === ASSET_KEYS.FX_USD_YER
  );
  const local21Rec: SavedPriceRecord | undefined = prices.find(
    (p) => p.assetKey === ASSET_KEYS.localSanaaKarat(21)
  );
  const local24Rec: SavedPriceRecord | undefined = prices.find(
    (p) => p.assetKey === ASSET_KEYS.localSanaaKarat(24)
  );
  const local18Rec: SavedPriceRecord | undefined = prices.find(
    (p) => p.assetKey === ASSET_KEYS.localSanaaKarat(18)
  );

  const globalOunceUsd =
    globalReport?.currentPriceUsd ?? globalPriceRec?.spotPrice ?? null;
  const sanaaUsdYer = sanaaFxRec?.spotPrice ?? null;
  const karat21Opt = KARAT_OPTIONS.find((k) => k.karat === 21) ?? KARAT_OPTIONS[2];
  const comparison21 = compareGlobalVsLocal(karat21Opt, snapshot);

  if (globalOunceUsd === null || sanaaUsdYer === null || sanaaUsdYer <= 0) {
    const missingItems: string[] = [];
    if (globalOunceUsd === null) missingItems.push('السعر العالمي للأونصة XAU/USD');
    if (sanaaUsdYer === null) missingItems.push('سعر صرف الدولار في صنعاء (USD/YER)');

    return {
      available: false,
      outcome: 'UNCLEAR',
      outcomeLabelAr: 'غير واضح (بيانات محلية ناقصة)',
      direction: 'UNCLEAR',
      confidencePercent: 0,
      timeframeLabelAr: `${horizonMeta.labelAr} · ${horizonMeta.timeframeHintAr}`,
      factors: [],
      reasonsAr: [
        `لا يمكن إصدار توقع محلي موثوق لصنعاء بدون: ${missingItems.join(' و ')}.`,
        'يرجى تحديث السعر العالمي وتسجيل سعر صرف الدولار الميداني في صنعاء لاحتساب النطاق السعري المتوقع دون اختلاق أي أرقام.',
      ],
      karatRanges: [],
      alternativeScenarioAr:
        'بمجرد تسجيل سعر صرف الدولار في صنعاء وتحديث الأونصة العالمية سيتم تفعيل النطاق السعري التقديري والسيناريو البديل تلقائياً.',
      missingDataNoticeAr: `بيانات أساسية مطلوبة: ${missingItems.join(' + ')}.`,
      probabilisticDisclaimerAr: PROBABILISTIC_DISCLAIMER_AR,
    };
  }

  // Evaluate all 8 required local factors
  const factors: SanaaFactorItem[] = [];
  let localScoreBias = 0; // -1..+1

  // 1. Global Gold Price & Smart Forecast
  const globalDir = globalReport?.overallDirection ?? 'UNCLEAR';
  const globalBias =
    globalDir === 'BULLISH' ? 1 : globalDir === 'BEARISH' ? -1 : 0;
  localScoreBias += globalBias * 0.42;
  factors.push({
    titleAr: '1. السعر العالمي للأونصة (XAU/USD)',
    valueAr: `${fmtUsd(globalOunceUsd)} (${globalReport ? globalReport.forecastTypeLabelAr : 'مرجعي'})`,
    impactLabelAr:
      globalBias > 0
        ? 'ضغط صاعد على السعر المحلي'
        : globalBias < 0
        ? 'ضغط هابط على السعر المحلي'
        : 'أثر محايد/انتظار عالمياً',
    direction: globalDir,
  });

  // 2. Sana'a USD Exchange Rate
  factors.push({
    titleAr: '2. سعر الدولار في صنعاء (USD/YER)',
    valueAr: `${sanaaUsdYer.toLocaleString('en-US')} ر.ي ${sanaaFxRec?.isConfirmed ? '(مؤكد)' : '(مرجعي)'}`,
    impactLabelAr: 'الأساس المباشر لتحويل سعر الغرام العالمي إلى الريال اليمني',
    direction: 'NEUTRAL',
  });

  // 3. Local Sana'a Gold Price (21K reference)
  const gram24RawYer = (globalOunceUsd / TROY_OUNCE_GRAMS) * sanaaUsdYer;
  const local21Ref =
    local21Rec?.sellPrice ?? local21Rec?.spotPrice ?? local21Rec?.buyPrice ?? null;
  const isLocal21Confirmed = Boolean(local21Rec?.isConfirmed && local21Ref !== null);
  factors.push({
    titleAr: '3. السعر المحلي الحالي في صنعاء (عيار 21)',
    valueAr:
      local21Ref !== null
        ? `${fmtYer(local21Ref)} ${isLocal21Confirmed ? '(مؤكد من السوق)' : '(مرجعي)'}`
        : `${fmtYer(gram24RawYer * (21 / 24))} (تقديري محسوب من العالمي)`,
    impactLabelAr: isLocal21Confirmed
      ? 'تتوفر قراءة سوقية محلية للمقارنة الدقيقة'
      : 'لا يوجد سعر محلات مؤكد حالياً — يُستخدم السعر الخام المحسوب كمرجع',
    direction: isLocal21Confirmed ? 'NEUTRAL' : 'UNCLEAR',
  });

  // 4. FX Rate Change in Sana'a
  const fxChangePct = sanaaFxRec?.changePercent ?? null;
  let fxDir: MarketDirection = 'NEUTRAL';
  if (fxChangePct !== null && Math.abs(fxChangePct) >= 0.2) {
    if (fxChangePct > 0) {
      fxDir = 'BULLISH'; // weaker YER / higher USD pushes YER gold prices up
      localScoreBias += 0.25;
    } else {
      fxDir = 'BEARISH';
      localScoreBias -= 0.25;
    }
  }
  factors.push({
    titleAr: '4. تغير سعر الصرف في صنعاء',
    valueAr:
      fxChangePct !== null
        ? `${fxChangePct >= 0 ? '+' : ''}${fxChangePct.toFixed(2)}%`
        : 'مستقر / لا توجد قراءة سابقة للمقارنة',
    impactLabelAr:
      fxDir === 'BULLISH'
        ? 'ارتفاع الدولار أمام الريال يدفع أسعار الذهب المحلي للصعود'
        : fxDir === 'BEARISH'
        ? 'تراجع الدولار يخفف الضغط السعري على الذهب المحلي'
        : 'ثبات نسبي في الصرف يبقي المحرك الرئيسي هو السعر العالمي',
    direction: fxDir,
  });

  // 5. Local Supply & Demand
  const demandBias =
    context.supplyDemand === 'HIGH_DEMAND'
      ? 0.14
      : context.supplyDemand === 'WEAK_DEMAND'
      ? -0.12
      : 0;
  localScoreBias += demandBias;
  factors.push({
    titleAr: '5. العرض والطلب المحلي في صنعاء',
    valueAr:
      context.supplyDemand === 'HIGH_DEMAND'
        ? 'طلب محلي مرتفع (مواسم/شراء نشط)'
        : context.supplyDemand === 'WEAK_DEMAND'
        ? 'طلب محدود وزيادة عرض للبيع'
        : 'عرض وطلب متوازن',
    impactLabelAr:
      demandBias > 0
        ? 'يرفع هوامش التسعير ويحد من التراجع المحلي'
        : demandBias < 0
        ? 'يضغط نحو تضييق الفجوة السعرية محلياً'
        : 'أثر متوازن دون ضغط إضافي',
    direction:
      demandBias > 0 ? 'BULLISH' : demandBias < 0 ? 'BEARISH' : 'NEUTRAL',
  });

  // 6. Global vs Local Gap
  const gapPct = comparison21.differencePercent;
  let gapDir: MarketDirection = 'NEUTRAL';
  if (gapPct !== null) {
    if (gapPct > 6) {
      // Wide local premium tends to cool upside slightly unless demand is strong
      gapDir = 'BEARISH';
      localScoreBias -= 0.08;
    } else if (gapPct < 1) {
      gapDir = 'BULLISH';
      localScoreBias += 0.08;
    }
  }
  factors.push({
    titleAr: '6. الفارق بين العالمي والمحلي',
    valueAr:
      comparison21.differenceYer !== null && gapPct !== null
        ? `${comparison21.differenceYer >= 0 ? '+' : ''}${fmtYer(comparison21.differenceYer)} (${gapPct >= 0 ? '+' : ''}${gapPct.toFixed(2)}%)`
        : 'غير متاح (بانتظار سعر محلي مؤكد)',
    impactLabelAr:
      gapPct === null
        ? 'يُحسب الفارق الفعلي فور تسجيل سعر عيار 21 المحلي'
        : gapPct > 6
        ? 'فجوة محلية مرتفعة قد تبطئ وتيرة الصعود الإضافي'
        : gapPct < 1
        ? 'فجوة ضيقة تجعل السوق المحلي سريع الاستجابة لأي صعود عالمي'
        : 'فجوة طبيعية ضمن هوامش السوق المعتادة في صنعاء',
    direction: gapDir,
  });

  // 7. Craftsmanship / Making Fee (المصنعية)
  const makingFee = Math.max(0, Math.round(context.makingFeeYerPerGram));
  factors.push({
    titleAr: '7. المصنعية المحلية المتوسطة',
    valueAr: `${fmtYer(makingFee)} / غرام`,
    impactLabelAr:
      'تُضاف عند الشراء وتُخصم غالباً عند إعادة البيع، وتم فصلها بشفافية عن النطاق الخام',
    direction: 'NEUTRAL',
  });

  // 8. Local Economic Conditions
  const econBias =
    context.economicCondition === 'PRESSURED'
      ? 0.1
      : context.economicCondition === 'IMPROVING'
      ? -0.06
      : 0;
  localScoreBias += econBias;
  factors.push({
    titleAr: '8. الظروف الاقتصادية والسيولة المحلية',
    valueAr:
      context.economicCondition === 'PRESSURED'
        ? 'ضغوط سيولة وتقلب اقتصادي (زيادة التحوط بالذهب)'
        : context.economicCondition === 'IMPROVING'
        ? 'تحسن واستقرار نسبي في السيولة'
        : 'استقرار نسبي حذر',
    impactLabelAr:
      econBias > 0
        ? 'تعزز الطلب التحوطي على الذهب كحافظ للقيمة محلياً'
        : econBias < 0
        ? 'تقلل علاوة التحوط في تسعير المحلات'
        : 'أثر محدود ومحايد على الهامش السعري',
    direction: econBias > 0 ? 'BULLISH' : econBias < 0 ? 'BEARISH' : 'NEUTRAL',
  });

  // Determine Local Forecast Outcome
  const fxConflictWithGlobal =
    (globalBias > 0 && fxDir === 'BEARISH') ||
    (globalBias < 0 && fxDir === 'BULLISH');

  let outcome: SanaaForecastOutcome;
  let outcomeLabelAr: string;
  let direction: MarketDirection;

  if (globalReport?.forecastType === 'WAIT' || (fxConflictWithGlobal && Math.abs(localScoreBias) < 0.2)) {
    outcome = 'WAIT';
    outcomeLabelAr = 'انتظار ومراقبة (تعاكس بين العالمي والصرف المحلي)';
    direction = 'NEUTRAL';
  } else if (localScoreBias >= 0.22) {
    outcome = 'EXPECTED_RISE';
    outcomeLabelAr = 'ارتفاع متوقع (احتمالي)';
    direction = 'BULLISH';
  } else if (localScoreBias <= -0.22) {
    outcome = 'EXPECTED_DROP';
    outcomeLabelAr = 'انخفاض متوقع (احتمالي)';
    direction = 'BEARISH';
  } else {
    outcome = 'EXPECTED_STABILITY';
    outcomeLabelAr = 'استقرار نسبي ضمن نطاق محدود';
    direction = 'NEUTRAL';
  }

  // Realistic local confidence (reduced if no confirmed local gold quotes or incomplete global data)
  const baseGlobalConf = globalReport?.confidencePercent ?? 45;
  const localDataBonus = (sanaaFxRec?.isConfirmed ? 8 : 0) + (isLocal21Confirmed ? 10 : -8);
  const confidencePercent = Math.round(
    clamp(
      baseGlobalConf * 0.72 + 16 + localDataBonus - (fxConflictWithGlobal ? 10 : 0),
      22,
      82
    )
  );

  // Compute expected price RANGES (never a single guaranteed price!) for Karats 24, 21, 18
  const atrPct = globalReport?.indicators.atr.percentOfPrice ?? 0.65;
  const horizonMult = horizonId === 'SHORT' ? 1.4 : horizonId === 'MEDIUM' ? 2.4 : 3.8;
  const volatilitySpanPct = clamp((atrPct * horizonMult) / 100, 0.008, 0.065);
  const directionalShiftPct = clamp(localScoreBias * volatilitySpanPct * 0.85, -0.04, 0.04);

  const buildKaratRange = (
    karat: 24 | 21 | 18,
    rec?: SavedPriceRecord
  ): SanaaKaratPriceRange => {
    const rawCalc = gram24RawYer * (karat / 24);
    const localRef = rec?.sellPrice ?? rec?.spotPrice ?? rec?.buyPrice ?? null;
    const currentReferenceYer = localRef ?? rawCalc;
    const isCurrentConfirmed = Boolean(rec?.isConfirmed && localRef !== null);

    const center = currentReferenceYer * (1 + directionalShiftPct);
    const halfBand = currentReferenceYer * (volatilitySpanPct * 0.65);
    const expectedMinYer = Math.max(0, center - halfBand);
    const expectedMaxYer = center + halfBand;

    return {
      karat,
      currentReferenceYer,
      isCurrentConfirmed,
      expectedMinYer,
      expectedMaxYer,
      expectedWithMakingMinYer: expectedMinYer + makingFee,
      expectedWithMakingMaxYer: expectedMaxYer + makingFee,
    };
  };

  const karatRanges: SanaaKaratPriceRange[] = [
    buildKaratRange(24, local24Rec),
    buildKaratRange(21, local21Rec),
    buildKaratRange(18, local18Rec),
  ];

  const k21 = karatRanges[1];
  const reasonsAr: string[] = [
    `السعر العالمي للأونصة عند ${fmtUsd(globalOunceUsd)} (${globalReport ? globalReport.forecastTypeLabelAr : 'مرجعي'}) يشكل المحرك الأساسي لتسعير الخام في صنعاء.`,
    `سعر صرف الدولار في صنعاء المسجّل حالياً هو ${sanaaUsdYer.toLocaleString('en-US')} ر.ي${fxChangePct !== null ? ` بتغير ${fxChangePct >= 0 ? '+' : ''}${fxChangePct.toFixed(2)}%` : ''}.`,
    comparison21.differencePercent !== null
      ? `الفجوة السعرية الحالية لعيار 21 بين العالمي والمحلي تبلغ ${comparison21.differencePercent >= 0 ? '+' : ''}${comparison21.differencePercent.toFixed(2)}% وتؤثر على سرعة استجابة المحلات.`
      : 'لا تتوفر حالياً أسعار محلات مؤكدة لعيار 21؛ لذلك يعتمد النطاق على السعر الخام المحسوب من العالمي وصرف صنعاء.',
    `تم احتساب النطاق السعري لعيار 21 بين ${fmtYer(k21.expectedMinYer)} و${fmtYer(k21.expectedMaxYer)} للغرام الخام (مع هامش مصنعية مستقل قدره ${fmtYer(makingFee)}/غرام).`,
  ];

  const alternativeScenarioAr =
    direction === 'BULLISH'
      ? `السيناريو البديل لصنعاء: في حال تراجع الأونصة العالمية أسفل نقطة الإلغاء (${globalReport?.invalidationPriceUsd ? fmtUsd(globalReport.invalidationPriceUsd) : 'الدعم الأول'}) أو انخفاض سعر صرف الدولار في صنعاء بنسبة 1%–2%، يُتوقع تراجع عيار 21 نحو الحد الأدنى ${fmtYer(k21.expectedMinYer * 0.985)} أو أقل.`
      : direction === 'BEARISH'
      ? `السيناريو البديل لصنعاء: في حال ارتداد الأونصة عالمياً أو ارتفاع مفاجئ في سعر صرف الدولار في صنعاء أو زيادة الطلب الموسمي، قد يرتد عيار 21 صعوداً متجاوزاً ${fmtYer(k21.expectedMaxYer)}.`
      : `السيناريو البديل لصنعاء: أي تحرك يتجاوز 1% في سعر صرف الدولار بصنعاء أو اختراق حاد للأونصة عالمياً سيُخرج السوق المحلي من نطاق الاستقرار (${fmtYer(k21.expectedMinYer)} – ${fmtYer(k21.expectedMaxYer)}).`;

  return {
    available: true,
    outcome,
    outcomeLabelAr,
    direction,
    confidencePercent,
    timeframeLabelAr: `${horizonMeta.labelAr} · ${horizonMeta.timeframeHintAr}`,
    factors,
    reasonsAr,
    karatRanges,
    alternativeScenarioAr,
    missingDataNoticeAr: !isLocal21Confirmed
      ? 'تنبيه: السعر المحلي المرجعي محسوب من العالمي وسعر صرف صنعاء لعدم تسجيل سعر محلات مؤكد حالياً.'
      : null,
    probabilisticDisclaimerAr: PROBABILISTIC_DISCLAIMER_AR,
  };
}

import type { OhlcvCandle } from '../services/marketApiClient';
import {
  computeTechnicalIndicators,
  type TechnicalIndicatorBundle,
} from './technicalIndicatorsEngine';

export type LevelKind = 'SUPPORT' | 'RESISTANCE';

export type ProximityCategory = 'VERY_CLOSE' | 'CLOSE' | 'MODERATE' | 'FAR';

export type LevelStrengthCategory = 'VERY_STRONG' | 'STRONG' | 'MODERATE' | 'WEAK';

export interface AutomaticKeyLevel {
  code: 'S1' | 'S2' | 'S3' | 'R1' | 'R2' | 'R3';
  kind: LevelKind;
  price: number;
  strengthScore: number; // 0..100 computed deterministically from confluence & touches
  strengthCategory: LevelStrengthCategory;
  strengthLabelAr: string;
  distanceUsd: number;
  distancePercent: number;
  proximityCategory: ProximityCategory;
  proximityLabelAr: string;
  bounceProbabilityPercent: number; // probabilistic technical estimate
  breakoutProbabilityPercent: number; // 100 - bounceProbabilityPercent
  historicalTouches: number;
  sourcesAr: string[];
  reasonAr: string;
}

export interface SupportResistanceReport {
  available: boolean;
  currentPrice: number | null;
  atrUsd: number | null;
  candleCount: number;
  supports: AutomaticKeyLevel[]; // S1, S2, S3 ordered nearest -> farthest
  resistances: AutomaticKeyLevel[]; // R1, R2, R3 ordered nearest -> farthest
  nearestSupport: AutomaticKeyLevel | null;
  nearestResistance: AutomaticKeyLevel | null;
  pricePositionSummaryAr: string;
  insufficientDataMessageAr: string | null;
}

interface CandidateLevel {
  price: number;
  sourceKey: 'SWING' | 'PIVOT' | 'FIBONACCI' | 'VOLATILITY' | 'HISTORICAL';
  sourceLabelAr: string;
  detailAr: string;
  weight: number;
}

interface ClusteredZone {
  price: number;
  totalWeight: number;
  sourceKeys: Set<CandidateLevel['sourceKey']>;
  sourcesAr: string[];
  detailsAr: string[];
  touches: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatUsd(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function extractSwingCandidates(candles: OhlcvCandle[]): CandidateLevel[] {
  const candidates: CandidateLevel[] = [];
  if (candles.length < 7) return candidates;

  const recent = candles.slice(-140);
  const wing = 3;

  for (let i = wing; i < recent.length - wing; i++) {
    const c = recent[i];
    let isSwingHigh = true;
    let isSwingLow = true;

    for (let k = i - wing; k <= i + wing; k++) {
      if (k === i) continue;
      if (recent[k].high >= c.high) isSwingHigh = false;
      if (recent[k].low <= c.low) isSwingLow = false;
    }

    if (isSwingHigh) {
      candidates.push({
        price: c.high,
        sourceKey: 'SWING',
        sourceLabelAr: 'قمم سابقة',
        detailAr: `قمة سعرية سابقة قرب ${formatUsd(c.high)}`,
        weight: 22,
      });
    }
    if (isSwingLow) {
      candidates.push({
        price: c.low,
        sourceKey: 'SWING',
        sourceLabelAr: 'قيعان سابقة',
        detailAr: `قاع سعري سابق قرب ${formatUsd(c.low)}`,
        weight: 22,
      });
    }
  }

  return candidates;
}

function extractHistoricalDensityCandidates(
  candles: OhlcvCandle[],
  tolerance: number
): CandidateLevel[] {
  if (candles.length < 15 || tolerance <= 0) return [];
  const sample = candles.slice(-180);
  const bucketSize = Math.max(tolerance * 0.9, 1.5);
  const buckets = new Map<number, { sum: number; count: number }>();

  for (const c of sample) {
    for (const p of [c.high, c.low, c.close]) {
      const key = Math.round(p / bucketSize);
      const existing = buckets.get(key);
      if (existing) {
        existing.sum += p;
        existing.count += 1;
      } else {
        buckets.set(key, { sum: p, count: 1 });
      }
    }
  }

  const ranked = Array.from(buckets.values())
    .filter((b) => b.count >= 4)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return ranked.map((b) => {
    const avg = b.sum / b.count;
    return {
      price: avg,
      sourceKey: 'HISTORICAL' as const,
      sourceLabelAr: 'التحليل التاريخي',
      detailAr: `منطقة تداول تاريخية متكررة (${b.count} تفاعلات)`,
      weight: Math.min(26, 12 + b.count * 1.4),
    };
  });
}

function countHistoricalTouches(
  candles: OhlcvCandle[],
  levelPrice: number,
  tolerance: number
): number {
  let touches = 0;
  for (const c of candles.slice(-180)) {
    const nearHigh = Math.abs(c.high - levelPrice) <= tolerance;
    const nearLow = Math.abs(c.low - levelPrice) <= tolerance;
    const crossed = c.low <= levelPrice && c.high >= levelPrice;
    if (nearHigh || nearLow || crossed) {
      touches += 1;
    }
  }
  return touches;
}

function clusterCandidates(
  candidates: CandidateLevel[],
  tolerance: number,
  candles: OhlcvCandle[]
): ClusteredZone[] {
  const sorted = [...candidates]
    .filter((c) => Number.isFinite(c.price) && c.price > 0)
    .sort((a, b) => a.price - b.price);

  const clusters: Array<{
    weightedPriceSum: number;
    weightSum: number;
    items: CandidateLevel[];
  }> = [];

  for (const item of sorted) {
    const last = clusters[clusters.length - 1];
    if (last) {
      const center = last.weightedPriceSum / last.weightSum;
      if (Math.abs(item.price - center) <= tolerance) {
        last.weightedPriceSum += item.price * item.weight;
        last.weightSum += item.weight;
        last.items.push(item);
        continue;
      }
    }
    clusters.push({
      weightedPriceSum: item.price * item.weight,
      weightSum: item.weight,
      items: [item],
    });
  }

  return clusters.map((cluster) => {
    const avgPrice = cluster.weightedPriceSum / cluster.weightSum;
    const sourceKeys = new Set<CandidateLevel['sourceKey']>();
    const sourcesArSet = new Set<string>();
    const detailsAr: string[] = [];

    for (const it of cluster.items) {
      sourceKeys.add(it.sourceKey);
      sourcesArSet.add(it.sourceLabelAr);
      if (detailsAr.length < 3 && !detailsAr.includes(it.detailAr)) {
        detailsAr.push(it.detailAr);
      }
    }

    const touches = countHistoricalTouches(candles, avgPrice, Math.max(tolerance * 0.75, 1));
    const confluenceBonus = sourceKeys.size * 14;
    const touchBonus = Math.min(22, touches * 2.5);

    return {
      price: avgPrice,
      totalWeight: cluster.weightSum + confluenceBonus + touchBonus,
      sourceKeys,
      sourcesAr: Array.from(sourcesArSet),
      detailsAr,
      touches,
    };
  });
}

function selectThreeDistinctLevels(
  zones: ClusteredZone[],
  kind: LevelKind,
  currentPrice: number,
  minSpacing: number
): ClusteredZone[] {
  // Filter strictly below for Support, strictly above for Resistance
  const directional = zones.filter((z) =>
    kind === 'SUPPORT'
      ? z.price < currentPrice - minSpacing * 0.25
      : z.price > currentPrice + minSpacing * 0.25
  );

  // Order by proximity to currentPrice first, keeping high-quality distinct bands
  const byProximity = [...directional].sort((a, b) =>
    kind === 'SUPPORT' ? b.price - a.price : a.price - b.price
  );

  const selected: ClusteredZone[] = [];

  // Pass 1: prefer zones with >= 2 methods or strong historical weight while preserving spacing
  for (const zone of byProximity) {
    if (selected.length >= 3) break;
    const tooClose = selected.some((s) => Math.abs(s.price - zone.price) < minSpacing);
    if (!tooClose && (zone.sourceKeys.size >= 2 || zone.totalWeight >= 34)) {
      selected.push(zone);
    }
  }

  // Pass 2: fill any remaining slots from valid real candidates (still respecting spacing)
  if (selected.length < 3) {
    for (const zone of byProximity) {
      if (selected.length >= 3) break;
      const already = selected.some((s) => Math.abs(s.price - zone.price) < minSpacing * 0.65);
      if (!already) {
        selected.push(zone);
      }
    }
  }

  // Re-sort nearest -> farthest for S1..S3 / R1..R3
  return selected.sort((a, b) =>
    kind === 'SUPPORT' ? b.price - a.price : a.price - b.price
  );
}

function buildKeyLevel(
  zone: ClusteredZone,
  code: AutomaticKeyLevel['code'],
  kind: LevelKind,
  currentPrice: number,
  atrUsd: number,
  indicators: TechnicalIndicatorBundle
): AutomaticKeyLevel {
  const distanceUsd = Math.abs(zone.price - currentPrice);
  const distancePercent = currentPrice > 0 ? (distanceUsd / currentPrice) * 100 : 0;

  // Strength score 25..96 derived strictly from method confluence + historical touches
  const rawStrength =
    24 +
    zone.sourceKeys.size * 15 +
    Math.min(24, zone.touches * 3) +
    Math.min(12, zone.totalWeight * 0.12);
  const strengthScore = Math.round(clamp(rawStrength, 25, 96));

  let strengthCategory: LevelStrengthCategory;
  let strengthLabelAr: string;
  if (strengthScore >= 82) {
    strengthCategory = 'VERY_STRONG';
    strengthLabelAr = 'قوي جداً';
  } else if (strengthScore >= 66) {
    strengthCategory = 'STRONG';
    strengthLabelAr = 'قوي';
  } else if (strengthScore >= 48) {
    strengthCategory = 'MODERATE';
    strengthLabelAr = 'متوسط';
  } else {
    strengthCategory = 'WEAK';
    strengthLabelAr = 'ضعيف';
  }

  // Proximity relative to real ATR (or price %)
  const atrMultiple = atrUsd > 0 ? distanceUsd / atrUsd : distancePercent / 0.4;
  let proximityCategory: ProximityCategory;
  let proximityLabelAr: string;
  if (atrMultiple <= 0.75) {
    proximityCategory = 'VERY_CLOSE';
    proximityLabelAr = 'قريب جداً (نطاق اختبار فوري)';
  } else if (atrMultiple <= 1.6) {
    proximityCategory = 'CLOSE';
    proximityLabelAr = 'قريب';
  } else if (atrMultiple <= 3.2) {
    proximityCategory = 'MODERATE';
    proximityLabelAr = 'متوسط المسافة';
  } else {
    proximityCategory = 'FAR';
    proximityLabelAr = 'بعيد نسبياً';
  }

  // Bounce vs Breakout probabilities:
  // Stronger confluence increases bounce likelihood; strong opposing momentum or RSI extreme shifts breakout odds.
  let bounceProb = 42 + (strengthScore - 40) * 0.45;
  const rsiVal = indicators.rsi.value;
  if (kind === 'RESISTANCE') {
    if (rsiVal !== null && rsiVal >= 68) bounceProb += 7; // overbought near resistance -> bounce down more likely
    if (indicators.compositeDirection === 'BULLISH' && (indicators.compositeStrengthPercent ?? 50) >= 70) {
      bounceProb -= 9; // strong bullish trend presses resistance
    }
  } else {
    if (rsiVal !== null && rsiVal <= 32) bounceProb += 7; // oversold near support -> bounce up more likely
    if (indicators.compositeDirection === 'BEARISH' && (indicators.compositeStrengthPercent ?? 50) >= 70) {
      bounceProb -= 9; // strong bearish trend presses support
    }
  }
  if (zone.touches >= 6) {
    // Repeated tests gradually weaken a barrier
    bounceProb -= 6;
  }

  const bounceProbabilityPercent = Math.round(clamp(bounceProb, 24, 78));
  const breakoutProbabilityPercent = 100 - bounceProbabilityPercent;

  const sourcesText = zone.sourcesAr.join(' + ');
  const touchDetail =
    zone.touches > 0
      ? `مع ${zone.touches} اختبارات سعرية في السجل الفعلي`
      : 'مشتق من التلاقي الهندسي للمؤشرات';

  const reasonAr = `تلاقي ${sourcesText} (${zone.detailsAr.slice(0, 2).join('، ')}) ${touchDetail}.`;

  return {
    code,
    kind,
    price: zone.price,
    strengthScore,
    strengthCategory,
    strengthLabelAr,
    distanceUsd,
    distancePercent,
    proximityCategory,
    proximityLabelAr,
    bounceProbabilityPercent,
    breakoutProbabilityPercent,
    historicalTouches: zone.touches,
    sourcesAr: zone.sourcesAr,
    reasonAr,
  };
}

export function computeAutomaticSupportResistance(
  candles: OhlcvCandle[],
  existingIndicators?: TechnicalIndicatorBundle
): SupportResistanceReport {
  if (candles.length < 12) {
    return {
      available: false,
      currentPrice: candles.length > 0 ? candles[candles.length - 1].close : null,
      atrUsd: null,
      candleCount: candles.length,
      supports: [],
      resistances: [],
      nearestSupport: null,
      nearestResistance: null,
      pricePositionSummaryAr: 'لا تتوفر شموع تاريخية كافية لحساب مستويات الدعم والمقاومة التلقائية.',
      insufficientDataMessageAr:
        'يلزم توفر 12 شمعة حقيقية على الأقل لحساب مستويات الدعم والمقاومة التلقائية بدقة دون اختلاق أرقام.',
    };
  }

  const indicators = existingIndicators ?? computeTechnicalIndicators(candles, true);
  const currentPrice = candles[candles.length - 1].close;
  const fallbackAtr = currentPrice * 0.0045;
  const atrUsd = indicators.atr.valueUsd ?? fallbackAtr;

  // Dynamic clustering tolerance anchored to actual market volatility (ATR)
  const clusterTolerance = Math.max(atrUsd * 0.55, currentPrice * 0.0018);
  const minLevelSpacing = Math.max(atrUsd * 0.75, currentPrice * 0.0028);

  const candidates: CandidateLevel[] = [];

  // 1. Previous Swing Highs & Lows
  candidates.push(...extractSwingCandidates(candles));

  // 2. Classic Pivot Points
  const pv = indicators.pivotPoints;
  const pivotPairs: Array<[number | null, string]> = [
    [pv.r1, 'مقاومة Pivot R1'],
    [pv.r2, 'مقاومة Pivot R2'],
    [pv.r3, 'مقاومة Pivot R3'],
    [pv.pivot, 'نقطة الارتكاز Pivot'],
    [pv.s1, 'دعم Pivot S1'],
    [pv.s2, 'دعم Pivot S2'],
    [pv.s3, 'دعم Pivot S3'],
  ];
  for (const [price, label] of pivotPairs) {
    if (price !== null && Number.isFinite(price) && price > 0) {
      candidates.push({
        price,
        sourceKey: 'PIVOT',
        sourceLabelAr: 'Pivot Points',
        detailAr: label,
        weight: 20,
      });
    }
  }

  // 3. Fibonacci Retracements & Extensions
  for (const fib of [...indicators.fibonacci.retracements, ...indicators.fibonacci.extensions]) {
    if (Number.isFinite(fib.price) && fib.price > 0) {
      candidates.push({
        price: fib.price,
        sourceKey: 'FIBONACCI',
        sourceLabelAr: 'فيبوناتشي',
        detailAr: `مستوى فيبوناتشي ${fib.ratioLabel}`,
        weight: fib.ratioLabel === '61.8%' || fib.ratioLabel === '50.0%' ? 22 : 17,
      });
    }
  }

  // 4. Volatility Zones (Bollinger Bands + ATR envelopes)
  const bb = indicators.bollinger;
  if (bb.upper !== null) {
    candidates.push({
      price: bb.upper,
      sourceKey: 'VOLATILITY',
      sourceLabelAr: 'مناطق التذبذب',
      detailAr: 'الحد العلوي لـ Bollinger Bands',
      weight: 18,
    });
  }
  if (bb.middle !== null) {
    candidates.push({
      price: bb.middle,
      sourceKey: 'VOLATILITY',
      sourceLabelAr: 'مناطق التذبذب',
      detailAr: 'المتوسط الأوسط لـ Bollinger Bands',
      weight: 15,
    });
  }
  if (bb.lower !== null) {
    candidates.push({
      price: bb.lower,
      sourceKey: 'VOLATILITY',
      sourceLabelAr: 'مناطق التذبذب',
      detailAr: 'الحد السفلي لـ Bollinger Bands',
      weight: 18,
    });
  }

  // 5. Historical Touch Density Clusters
  candidates.push(...extractHistoricalDensityCandidates(candles, clusterTolerance));

  const clustered = clusterCandidates(candidates, clusterTolerance, candles);

  const supportZones = selectThreeDistinctLevels(
    clustered,
    'SUPPORT',
    currentPrice,
    minLevelSpacing
  );
  const resistanceZones = selectThreeDistinctLevels(
    clustered,
    'RESISTANCE',
    currentPrice,
    minLevelSpacing
  );

  const supportCodes: Array<'S1' | 'S2' | 'S3'> = ['S1', 'S2', 'S3'];
  const resistanceCodes: Array<'R1' | 'R2' | 'R3'> = ['R1', 'R2', 'R3'];

  const supports = supportZones.map((z, idx) =>
    buildKeyLevel(z, supportCodes[idx], 'SUPPORT', currentPrice, atrUsd, indicators)
  );
  const resistances = resistanceZones.map((z, idx) =>
    buildKeyLevel(z, resistanceCodes[idx], 'RESISTANCE', currentPrice, atrUsd, indicators)
  );

  const nearestSupport = supports[0] ?? null;
  const nearestResistance = resistances[0] ?? null;

  let pricePositionSummaryAr = 'السعر الحالي في منطقة متوازنة بين أقرب دعم ومقاومة.';
  if (nearestSupport && nearestResistance) {
    const totalBand = nearestResistance.price - nearestSupport.price;
    const posRatio =
      totalBand > 0 ? (currentPrice - nearestSupport.price) / totalBand : 0.5;
    if (posRatio >= 0.78) {
      pricePositionSummaryAr = `السعر الحالي (${formatUsd(currentPrice)}) قريب جداً من المقاومة الأولى ${nearestResistance.code} عند ${formatUsd(nearestResistance.price)} (المسافة ${nearestResistance.distancePercent.toFixed(2)}%)، مما يرفع حساسية الارتداد أو الاختراق.`;
    } else if (posRatio <= 0.22) {
      pricePositionSummaryAr = `السعر الحالي (${formatUsd(currentPrice)}) قريب جداً من الدعم الأول ${nearestSupport.code} عند ${formatUsd(nearestSupport.price)} (المسافة ${nearestSupport.distancePercent.toFixed(2)}%)، مما يجعله منطقة اختبار محورية.`;
    } else {
      pricePositionSummaryAr = `يتحرك السعر (${formatUsd(currentPrice)}) داخل نطاق محصور بين دعم ${nearestSupport.code} (${formatUsd(nearestSupport.price)}) ومقاومة ${nearestResistance.code} (${formatUsd(nearestResistance.price)}).`;
    }
  } else if (nearestSupport) {
    pricePositionSummaryAr = `أقرب دعم فعلي عند ${formatUsd(nearestSupport.price)}، بينما يتداول السعر قرب قمم تاريخية دون مقاومة أعلى مؤكدة في السلسلة الحالية.`;
  } else if (nearestResistance) {
    pricePositionSummaryAr = `أقرب مقاومة فعلية عند ${formatUsd(nearestResistance.price)}، بينما يتداول السعر قرب قيعان السلسلة الحالية.`;
  }

  return {
    available: supports.length > 0 || resistances.length > 0,
    currentPrice,
    atrUsd,
    candleCount: candles.length,
    supports,
    resistances,
    nearestSupport,
    nearestResistance,
    pricePositionSummaryAr,
    insufficientDataMessageAr: null,
  };
}

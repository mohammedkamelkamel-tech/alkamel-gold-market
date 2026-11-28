import type {
  ChartTimeframeId,
  MultiTimeframeItemPayload,
  OhlcvCandle,
} from '../services/marketApiClient';
import type { MarketDirection } from './marketEngine';

export interface EmaSetResult {
  ema20: number | null;
  ema50: number | null;
  ema100: number | null;
  ema200: number | null;
  series20: Array<number | null>;
  series50: Array<number | null>;
  series100: Array<number | null>;
  series200: Array<number | null>;
  direction: MarketDirection;
  signalLabelAr: string;
  explanationAr: string;
}

export interface RsiResult {
  value: number | null;
  stateLabelAr: string;
  signalLabelAr: string;
  direction: MarketDirection;
  series: Array<number | null>;
  explanationAr: string;
}

export interface MacdResult {
  macdLine: number | null;
  signalLine: number | null;
  histogram: number | null;
  crossoverLabelAr: string;
  momentumLabelAr: string;
  direction: MarketDirection;
  explanationAr: string;
}

export interface BollingerBandsResult {
  upper: number | null;
  middle: number | null;
  lower: number | null;
  bandwidthPercent: number | null;
  percentB: number | null;
  volatilityLabelAr: string;
  direction: MarketDirection;
  upperSeries: Array<number | null>;
  middleSeries: Array<number | null>;
  lowerSeries: Array<number | null>;
  explanationAr: string;
}

export interface AtrResult {
  valueUsd: number | null;
  percentOfPrice: number | null;
  expectedRangeUsd: number | null;
  riskLabelAr: string;
  explanationAr: string;
}

export interface VolumeResult {
  available: boolean;
  latestVolume: number | null;
  averageVolume20: number | null;
  ratioToAverage: number | null;
  activityLabelAr: string;
  explanationAr: string;
}

export interface FibonacciLevel {
  ratioLabel: string;
  price: number;
  kind: 'RETRACEMENT' | 'EXTENSION';
}

export interface FibonacciResult {
  swingHigh: number | null;
  swingLow: number | null;
  trendBias: 'UP' | 'DOWN' | 'UNCLEAR';
  retracements: FibonacciLevel[];
  extensions: FibonacciLevel[];
  nearestSupport: number | null;
  nearestResistance: number | null;
  explanationAr: string;
}

export interface PivotPointsResult {
  pivot: number | null;
  r1: number | null;
  r2: number | null;
  r3: number | null;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  positionLabelAr: string;
  explanationAr: string;
}

export interface ChartSignalMarker {
  index: number;
  timestamp: number;
  price: number;
  type: 'BULLISH' | 'BEARISH';
  labelAr: string;
}

export interface TechnicalIndicatorBundle {
  candleCount: number;
  latestClose: number | null;
  rsi: RsiResult;
  macd: MacdResult;
  ema: EmaSetResult;
  bollinger: BollingerBandsResult;
  atr: AtrResult;
  volume: VolumeResult;
  fibonacci: FibonacciResult;
  pivotPoints: PivotPointsResult;
  supportLevels: number[];
  resistanceLevels: number[];
  chartSignals: ChartSignalMarker[];
  compositeDirection: MarketDirection;
  compositeStrengthPercent: number | null;
  compositeSignalAr: string;
}

export interface TimeframeAnalysisRow {
  timeframe: ChartTimeframeId;
  candleCount: number;
  latestClose: number | null;
  direction: MarketDirection;
  directionLabelAr: string;
  strengthPercent: number | null;
  strengthLabelAr: string;
  signalLabelAr: string;
  rsiValue: number | null;
}

export interface MultiTimeframeSummary {
  rows: TimeframeAnalysisRow[];
  shortTerm: {
    direction: MarketDirection;
    labelAr: string;
    detailAr: string;
  };
  mediumTerm: {
    direction: MarketDirection;
    labelAr: string;
    detailAr: string;
  };
  overall: {
    direction: MarketDirection;
    labelAr: string;
    detailAr: string;
  };
}

export function computeEmaSeries(
  values: number[],
  period: number
): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period || period <= 0) return result;

  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let prevEma = sum / period;
  result[period - 1] = prevEma;

  const multiplier = 2 / (period + 1);
  for (let i = period; i < values.length; i++) {
    prevEma = (values[i] - prevEma) * multiplier + prevEma;
    result[i] = prevEma;
  }

  return result;
}

export function computeRsiSeries(
  closes: number[],
  period = 14
): Array<number | null> {
  const result: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  result[period] =
    avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] =
      avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return result;
}

function lastNonNull(arr: Array<number | null>): number | null {
  for (let i = arr.length - 1; i >= 0; i--) {
    const val = arr[i];
    if (val !== null && Number.isFinite(val)) return val;
  }
  return null;
}

export function computeTechnicalIndicators(
  candles: OhlcvCandle[],
  hasReliableVolumeHint = true
): TechnicalIndicatorBundle {
  const closes = candles.map((c) => c.close);
  const latestClose = closes.length > 0 ? closes[closes.length - 1] : null;

  // 1. EMA (20, 50, 100, 200)
  const series20 = computeEmaSeries(closes, 20);
  const series50 = computeEmaSeries(closes, 50);
  const series100 = computeEmaSeries(closes, 100);
  const series200 = computeEmaSeries(closes, 200);

  const ema20 = lastNonNull(series20);
  const ema50 = lastNonNull(series50);
  const ema100 = lastNonNull(series100);
  const ema200 = lastNonNull(series200);

  let emaDirection: MarketDirection = 'UNCLEAR';
  let emaSignalLabelAr = 'بيانات غير كافية لحساب المتوسطات';
  if (latestClose !== null && ema20 !== null) {
    const availableEmas = [ema20, ema50, ema100, ema200].filter(
      (v): v is number => v !== null
    );
    const aboveCount = availableEmas.filter((v) => latestClose > v).length;
    const ratio = aboveCount / availableEmas.length;

    if (ratio >= 0.75 && (ema50 === null || ema20 > ema50)) {
      emaDirection = 'BULLISH';
      emaSignalLabelAr = 'توافق صاعد أعلى المتوسطات المتحركة';
    } else if (ratio <= 0.25 && (ema50 === null || ema20 < ema50)) {
      emaDirection = 'BEARISH';
      emaSignalLabelAr = 'ضغط هابط أسفل المتوسطات المتحركة';
    } else {
      emaDirection = 'NEUTRAL';
      emaSignalLabelAr = 'تداخل بين المتوسطات (اتجاه عرضي)';
    }
  }

  const ema: EmaSetResult = {
    ema20,
    ema50,
    ema100,
    ema200,
    series20,
    series50,
    series100,
    series200,
    direction: emaDirection,
    signalLabelAr: emaSignalLabelAr,
    explanationAr:
      'المتوسط المتحرك الأسي (EMA) يعطي وزناً أكبر للشموع الأحدث لقياس اتجاه السوق. بقاء السعر أعلى EMA 20 و50 و200 يعزز الزخم الصاعد، بينما كسرها للأسفل يشير لضعف الاتجاه.',
  };

  // 2. RSI (14)
  const rsiSeries = computeRsiSeries(closes, 14);
  const rsiVal = lastNonNull(rsiSeries);
  let rsiState = 'بيانات غير كافية (يتطلب 15 شمعة)';
  let rsiSignal = 'غير واضح';
  let rsiDirection: MarketDirection = 'UNCLEAR';

  if (rsiVal !== null) {
    if (rsiVal >= 70) {
      rsiState = 'تشبع شرائي مرتفع (≥ 70)';
      rsiSignal = 'تحذير جني أرباح / احتمال تصحيح';
      rsiDirection = 'NEUTRAL';
    } else if (rsiVal <= 30) {
      rsiState = 'تشبع بيعي مرتفع (≤ 30)';
      rsiSignal = 'فرصة ارتداد محتملة / مراقبة';
      rsiDirection = 'NEUTRAL';
    } else if (rsiVal >= 55) {
      rsiState = 'زخم إيجابي متزن';
      rsiSignal = 'إشارة صاعدة';
      rsiDirection = 'BULLISH';
    } else if (rsiVal <= 45) {
      rsiState = 'زخم سلبي ضاغط';
      rsiSignal = 'إشارة هابطة';
      rsiDirection = 'BEARISH';
    } else {
      rsiState = 'نطاق محايد (45 – 55)';
      rsiSignal = 'حياد / انتظار';
      rsiDirection = 'NEUTRAL';
    }
  }

  const rsi: RsiResult = {
    value: rsiVal,
    stateLabelAr: rsiState,
    signalLabelAr: rsiSignal,
    direction: rsiDirection,
    series: rsiSeries,
    explanationAr:
      'مؤشر القوة النسبية (RSI 14) يقيس سرعة وحجم التغيرات السعرية بين 0 و100. القراءة فوق 70 تعني تشبعاً شرائياً محتملاً، وتحت 30 تعني تشبعاً بيعياً، بينما فوق 50 يدعم الزخم الصاعد.',
  };

  // 3. MACD (12, 26, 9)
  const ema12Series = computeEmaSeries(closes, 12);
  const ema26Series = computeEmaSeries(closes, 26);
  const macdValues: number[] = [];
  const macdByIndex: Array<number | null> = new Array(closes.length).fill(null);

  for (let i = 0; i < closes.length; i++) {
    const e12 = ema12Series[i];
    const e26 = ema26Series[i];
    if (e12 !== null && e26 !== null) {
      const m = e12 - e26;
      macdByIndex[i] = m;
      macdValues.push(m);
    }
  }

  const signalCompact = computeEmaSeries(macdValues, 9);
  const macdLine = macdValues.length > 0 ? macdValues[macdValues.length - 1] : null;
  const prevMacdLine =
    macdValues.length > 1 ? macdValues[macdValues.length - 2] : null;
  const signalLine = lastNonNull(signalCompact);
  const prevSignalLine =
    signalCompact.length > 1 ? signalCompact[signalCompact.length - 2] : null;
  const histogram =
    macdLine !== null && signalLine !== null ? macdLine - signalLine : null;
  const prevHistogram =
    prevMacdLine !== null && prevSignalLine !== null
      ? prevMacdLine - prevSignalLine
      : null;

  let crossoverLabelAr = 'يتطلب 35 شمعة على الأقل لحساب التقاطعات';
  let momentumLabelAr = 'غير متاح';
  let macdDirection: MarketDirection = 'UNCLEAR';

  if (macdLine !== null && signalLine !== null && histogram !== null) {
    if (prevHistogram !== null && prevHistogram <= 0 && histogram > 0) {
      crossoverLabelAr = 'تقاطع صاعد حديث (MACD أعلى Signal)';
      macdDirection = 'BULLISH';
    } else if (prevHistogram !== null && prevHistogram >= 0 && histogram < 0) {
      crossoverLabelAr = 'تقاطع هابط حديث (MACD أسفل Signal)';
      macdDirection = 'BEARISH';
    } else if (histogram > 0) {
      crossoverLabelAr = 'MACD مستقر أعلى خط الإشارة';
      macdDirection = 'BULLISH';
    } else if (histogram < 0) {
      crossoverLabelAr = 'MACD مستقر أسفل خط الإشارة';
      macdDirection = 'BEARISH';
    } else {
      crossoverLabelAr = 'تطابق عند نقطة التقاطع';
      macdDirection = 'NEUTRAL';
    }

    if (prevHistogram !== null) {
      const growing = Math.abs(histogram) > Math.abs(prevHistogram);
      if (histogram > 0) {
        momentumLabelAr = growing ? 'زخم صاعد متزايد' : 'زخم صاعد يتباطأ';
      } else if (histogram < 0) {
        momentumLabelAr = growing ? 'زخم هابط متزايد' : 'زخم هابط يتراجع';
      } else {
        momentumLabelAr = 'زخم محايد';
      }
    } else {
      momentumLabelAr = histogram >= 0 ? 'زخم إيجابي' : 'زخم سلبي';
    }
  }

  const macd: MacdResult = {
    macdLine,
    signalLine,
    histogram,
    crossoverLabelAr,
    momentumLabelAr,
    direction: macdDirection,
    explanationAr:
      'مؤشر MACD (12, 26, 9) يكشف تغيّر الزخم والاتجاه عبر الفرق بين متوسطين أسيين. اختراق خط MACD لخط Signal للأعلى يُعد إشارة صاعدة، واتساع الأعمدة (Histogram) يعكس قوة الزخم.',
  };

  // 4. Bollinger Bands (20, 2)
  const bbPeriod = 20;
  const upperSeries: Array<number | null> = new Array(closes.length).fill(null);
  const middleSeries: Array<number | null> = new Array(closes.length).fill(null);
  const lowerSeries: Array<number | null> = new Array(closes.length).fill(null);

  if (closes.length >= bbPeriod) {
    for (let i = bbPeriod - 1; i < closes.length; i++) {
      let sum = 0;
      for (let j = i - bbPeriod + 1; j <= i; j++) {
        sum += closes[j];
      }
      const mean = sum / bbPeriod;
      let varianceSum = 0;
      for (let j = i - bbPeriod + 1; j <= i; j++) {
        const d = closes[j] - mean;
        varianceSum += d * d;
      }
      const stdDev = Math.sqrt(varianceSum / bbPeriod);
      middleSeries[i] = mean;
      upperSeries[i] = mean + 2 * stdDev;
      lowerSeries[i] = mean - 2 * stdDev;
    }
  }

  const bbUpper = lastNonNull(upperSeries);
  const bbMiddle = lastNonNull(middleSeries);
  const bbLower = lastNonNull(lowerSeries);
  const bandwidthPercent =
    bbUpper !== null && bbLower !== null && bbMiddle !== null && bbMiddle > 0
      ? ((bbUpper - bbLower) / bbMiddle) * 100
      : null;
  const percentB =
    latestClose !== null &&
    bbUpper !== null &&
    bbLower !== null &&
    bbUpper > bbLower
      ? ((latestClose - bbLower) / (bbUpper - bbLower)) * 100
      : null;

  let volatilityLabelAr = 'يتطلب 20 شمعة على الأقل';
  let bbDirection: MarketDirection = 'UNCLEAR';
  if (bandwidthPercent !== null && latestClose !== null && bbMiddle !== null) {
    volatilityLabelAr =
      bandwidthPercent >= 3.5
        ? 'تذبذب مرتفع (اتساع النطاق)'
        : bandwidthPercent <= 1.2
        ? 'انضغاط سعري (تذبذب منخفض يسبق حركة قوية)'
        : 'تذبذب طبيعي متوازن';

    bbDirection =
      latestClose > bbMiddle
        ? 'BULLISH'
        : latestClose < bbMiddle
        ? 'BEARISH'
        : 'NEUTRAL';
  }

  const bollinger: BollingerBandsResult = {
    upper: bbUpper,
    middle: bbMiddle,
    lower: bbLower,
    bandwidthPercent,
    percentB,
    volatilityLabelAr,
    direction: bbDirection,
    upperSeries,
    middleSeries,
    lowerSeries,
    explanationAr:
      'نطاقات بولينجر (20, 2) تحيط بالسعر بانحرافين معياريين حول المتوسط الأوسط. اتساع النطاق يعني ارتفاع التذبذب، بينما ضيق النطاق (الانضغاط) غالباً ما يسبق حركة سعرية قوية.',
  };

  // 5. ATR (14)
  const atrPeriod = 14;
  let atrVal: number | null = null;
  if (candles.length > atrPeriod) {
    const trs: number[] = [];
    for (let i = 1; i < candles.length; i++) {
      const curr = candles[i];
      const prevClose = candles[i - 1].close;
      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prevClose),
        Math.abs(curr.low - prevClose)
      );
      trs.push(tr);
    }
    let atr =
      trs.slice(0, atrPeriod).reduce((s, v) => s + v, 0) / atrPeriod;
    for (let i = atrPeriod; i < trs.length; i++) {
      atr = (atr * (atrPeriod - 1) + trs[i]) / atrPeriod;
    }
    atrVal = atr;
  }

  const atrPercent =
    atrVal !== null && latestClose !== null && latestClose > 0
      ? (atrVal / latestClose) * 100
      : null;

  const riskLabelAr =
    atrPercent === null
      ? 'يتطلب 15 شمعة على الأقل'
      : atrPercent >= 1.5
      ? 'مخاطر مرتفعة (تقلب قوي)'
      : atrPercent >= 0.6
      ? 'مخاطر متوسطة (تقلب اعتيادي)'
      : 'مخاطر منخفضة (حركة هادئة)';

  const atr: AtrResult = {
    valueUsd: atrVal,
    percentOfPrice: atrPercent,
    expectedRangeUsd: atrVal,
    riskLabelAr,
    explanationAr:
      'متوسط المدى الحقيقي (ATR 14) يقيس مقدار التذبذب السعري الفعلي بالدولار دون تحديد الاتجاه. يُستخدم لتقدير المدى الحركي المتوقع وتحديد مستوى المخاطرة ووقف الخسارة.',
  };

  // 6. Volume (strictly only when reliable non-zero volume exists)
  const validVolumes = candles
    .map((c) => c.volume)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
  const volumeAvailable =
    hasReliableVolumeHint &&
    validVolumes.length >= Math.max(3, Math.floor(candles.length * 0.25));

  let volume: VolumeResult;
  if (volumeAvailable) {
    const latestVol = validVolumes[validVolumes.length - 1];
    const recent20 = validVolumes.slice(-20);
    const avg20 = recent20.reduce((s, v) => s + v, 0) / recent20.length;
    const ratio = avg20 > 0 ? latestVol / avg20 : null;
    const activityLabelAr =
      ratio === null
        ? 'بيانات حجم متاحة'
        : ratio >= 1.35
        ? 'نشاط تداول مرتفع أعلى من المتوسط'
        : ratio <= 0.65
        ? 'نشاط تداول منخفض دون المتوسط'
        : 'نشاط تداول طبيعي';

    volume = {
      available: true,
      latestVolume: latestVol,
      averageVolume20: avg20,
      ratioToAverage: ratio,
      activityLabelAr,
      explanationAr:
        'حجم التداول (Volume) يقيس كمية العقود المتداولة فعلياً. ارتفاع الحجم مع صعود أو هبوط السعر يؤكد مصداقية الحركة، بينما ضعف الحجم يشير لتردد السوق.',
    };
  } else {
    volume = {
      available: false,
      latestVolume: null,
      averageVolume20: null,
      ratioToAverage: null,
      activityLabelAr: 'غير متوفر بشكل موثوق لهذه الفترة من المصدر الحالي',
      explanationAr:
        'لا يعرض التطبيق أرقام حجم تداول افتراضية عندما لا يوفّر مزود الأسعار الفورية بيانات حجم موثوقة.',
    };
  }

  // 7. Fibonacci Retracement & Extension (from recent swing window up to last 90 candles)
  const fibWindow = candles.slice(-90);
  let fibonacci: FibonacciResult;
  if (fibWindow.length >= 5 && latestClose !== null) {
    let highIdx = 0;
    let lowIdx = 0;
    for (let i = 1; i < fibWindow.length; i++) {
      if (fibWindow[i].high > fibWindow[highIdx].high) highIdx = i;
      if (fibWindow[i].low < fibWindow[lowIdx].low) lowIdx = i;
    }
    const swingHigh = fibWindow[highIdx].high;
    const swingLow = fibWindow[lowIdx].low;
    const diff = swingHigh - swingLow;
    const isUpSwing = lowIdx < highIdx;

    const retRatios: Array<{ label: string; r: number }> = [
      { label: '23.6%', r: 0.236 },
      { label: '38.2%', r: 0.382 },
      { label: '50.0%', r: 0.5 },
      { label: '61.8%', r: 0.618 },
      { label: '78.6%', r: 0.786 },
    ];
    const extRatios: Array<{ label: string; r: number }> = [
      { label: '127.2%', r: 1.272 },
      { label: '161.8%', r: 1.618 },
    ];

    const retracements: FibonacciLevel[] = retRatios.map(({ label, r }) => ({
      ratioLabel: label,
      price: isUpSwing ? swingHigh - diff * r : swingLow + diff * r,
      kind: 'RETRACEMENT',
    }));

    const extensions: FibonacciLevel[] = extRatios.map(({ label, r }) => ({
      ratioLabel: label,
      price: isUpSwing ? swingLow + diff * r : swingHigh - diff * r,
      kind: 'EXTENSION',
    }));

    const allLevels = [
      swingLow,
      swingHigh,
      ...retracements.map((x) => x.price),
      ...extensions.map((x) => x.price),
    ].filter((p) => p > 0);

    const below = allLevels.filter((p) => p < latestClose).sort((a, b) => b - a);
    const above = allLevels.filter((p) => p > latestClose).sort((a, b) => a - b);

    fibonacci = {
      swingHigh,
      swingLow,
      trendBias: isUpSwing ? 'UP' : 'DOWN',
      retracements,
      extensions,
      nearestSupport: below[0] ?? null,
      nearestResistance: above[0] ?? null,
      explanationAr:
        'مستويات فيبوناتشي تُحسب من أعلى قمة وأدنى قاع حقيقي في النطاق المختار لتحديد مناطق التصحيح المحتملة (38.2% و50% و61.8%) وأهداف الامتداد (127.2% و161.8%).',
    };
  } else {
    fibonacci = {
      swingHigh: null,
      swingLow: null,
      trendBias: 'UNCLEAR',
      retracements: [],
      extensions: [],
      nearestSupport: null,
      nearestResistance: null,
      explanationAr:
        'يتطلب حساب مستويات فيبوناتشي 5 شموع حقيقية على الأقل لتحديد القمة والقاع المرجعيين.',
    };
  }

  // 8. Classic Pivot Points (from previous completed candle)
  let pivotPoints: PivotPointsResult;
  if (candles.length >= 2 && latestClose !== null) {
    const ref = candles[candles.length - 2];
    const p = (ref.high + ref.low + ref.close) / 3;
    const r1 = 2 * p - ref.low;
    const s1 = 2 * p - ref.high;
    const r2 = p + (ref.high - ref.low);
    const s2 = p - (ref.high - ref.low);
    const r3 = ref.high + 2 * (p - ref.low);
    const s3 = ref.low - 2 * (ref.high - p);

    const positionLabelAr =
      latestClose > p
        ? 'السعر يتداول أعلى نقطة الارتكاز (ميل إيجابي)'
        : latestClose < p
        ? 'السعر يتداول أسفل نقطة الارتكاز (ميل سلبي)'
        : 'السعر عند نقطة الارتكاز تماماً';

    pivotPoints = {
      pivot: p,
      r1,
      r2,
      r3,
      s1,
      s2,
      s3,
      positionLabelAr,
      explanationAr:
        'نقاط البيفوت الكلاسيكية (Pivot Points) تحسب مستوى الارتكاز المحوري وثلاث مقاومات (R1–R3) وثلاثة دعوم (S1–S3) انطلاقاً من أعلى وأدنى وإغلاق الشمعة المكتملة السابقة.',
    };
  } else {
    pivotPoints = {
      pivot: null,
      r1: null,
      r2: null,
      r3: null,
      s1: null,
      s2: null,
      s3: null,
      positionLabelAr: 'يتطلب شمعتين على الأقل',
      explanationAr:
        'نقاط البيفوت الكلاسيكية تحسب مستوى الارتكاز المحوري وثلاث مقاومات وثلاثة دعوم من الشمعة المكتملة السابقة.',
    };
  }

  // Support & Resistance levels for Chart Overlay
  const supportLevels = [
    pivotPoints.s1,
    pivotPoints.s2,
    fibonacci.nearestSupport,
  ].filter((v): v is number => v !== null && Number.isFinite(v));

  const resistanceLevels = [
    pivotPoints.r1,
    pivotPoints.r2,
    fibonacci.nearestResistance,
  ].filter((v): v is number => v !== null && Number.isFinite(v));

  // Real Chart Analysis Signals (EMA20/EMA50 crossovers + extreme RSI turns)
  const chartSignals: ChartSignalMarker[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev20 = series20[i - 1];
    const curr20 = series20[i];
    const prev50 = series50[i - 1];
    const curr50 = series50[i];

    if (prev20 !== null && curr20 !== null && prev50 !== null && curr50 !== null) {
      if (prev20 <= prev50 && curr20 > curr50) {
        chartSignals.push({
          index: i,
          timestamp: candles[i].timestamp,
          price: candles[i].low,
          type: 'BULLISH',
          labelAr: 'تقاطع EMA20/50 صاعد',
        });
      } else if (prev20 >= prev50 && curr20 < curr50) {
        chartSignals.push({
          index: i,
          timestamp: candles[i].timestamp,
          price: candles[i].high,
          type: 'BEARISH',
          labelAr: 'تقاطع EMA20/50 هابط',
        });
      }
    }
  }

  // If fewer than 2 EMA crossovers occurred in window, add real RSI rebound/rejection markers
  if (chartSignals.length < 2) {
    for (let i = 1; i < candles.length; i++) {
      const prevR = rsiSeries[i - 1];
      const currR = rsiSeries[i];
      if (prevR !== null && currR !== null) {
        if (prevR < 30 && currR >= 30) {
          chartSignals.push({
            index: i,
            timestamp: candles[i].timestamp,
            price: candles[i].low,
            type: 'BULLISH',
            labelAr: 'ارتداد RSI من تشبع بيعي',
          });
        } else if (prevR > 70 && currR <= 70) {
          chartSignals.push({
            index: i,
            timestamp: candles[i].timestamp,
            price: candles[i].high,
            type: 'BEARISH',
            labelAr: 'تراجع RSI من تشبع شرائي',
          });
        }
      }
    }
  }

  // Composite Score for Multi-Timeframe & Summary
  let score = 0;
  let votes = 0;

  if (ema.direction === 'BULLISH') {
    score += 2;
    votes += 2;
  } else if (ema.direction === 'BEARISH') {
    score -= 2;
    votes += 2;
  } else if (ema.direction === 'NEUTRAL') {
    votes += 1;
  }

  if (macd.direction === 'BULLISH') {
    score += 2;
    votes += 2;
  } else if (macd.direction === 'BEARISH') {
    score -= 2;
    votes += 2;
  } else if (macd.direction === 'NEUTRAL') {
    votes += 1;
  }

  if (rsi.value !== null) {
    votes += 1;
    if (rsi.value >= 55 && rsi.value < 75) score += 1;
    else if (rsi.value <= 45 && rsi.value > 25) score -= 1;
  }

  if (bollinger.direction === 'BULLISH') {
    score += 1;
    votes += 1;
  } else if (bollinger.direction === 'BEARISH') {
    score -= 1;
    votes += 1;
  }

  let compositeDirection: MarketDirection = 'UNCLEAR';
  let compositeStrengthPercent: number | null = null;
  let compositeSignalAr = 'بيانات غير كافية';

  if (votes >= 2) {
    const normalized = score / votes; // -1 to +1
    compositeStrengthPercent = Math.min(100, Math.max(15, Math.round(Math.abs(normalized) * 100)));
    if (normalized >= 0.35) {
      compositeDirection = 'BULLISH';
      compositeSignalAr = compositeStrengthPercent >= 70 ? 'شراء قوي (زخم صاعد)' : 'إيجابي / صاعد';
    } else if (normalized <= -0.35) {
      compositeDirection = 'BEARISH';
      compositeSignalAr = compositeStrengthPercent >= 70 ? 'بيع قوي (ضغط هابط)' : 'سلبي / هابط';
    } else {
      compositeDirection = 'NEUTRAL';
      compositeSignalAr = 'حياد / تذبذب عرضي';
    }
  }

  return {
    candleCount: candles.length,
    latestClose,
    rsi,
    macd,
    ema,
    bollinger,
    atr,
    volume,
    fibonacci,
    pivotPoints,
    supportLevels,
    resistanceLevels,
    chartSignals: chartSignals.slice(-8),
    compositeDirection,
    compositeStrengthPercent,
    compositeSignalAr,
  };
}

function directionToArabic(dir: MarketDirection): string {
  switch (dir) {
    case 'BULLISH':
      return 'صاعد';
    case 'BEARISH':
      return 'هابط';
    case 'NEUTRAL':
      return 'محايد';
    default:
      return 'غير واضح';
  }
}

function summarizeGroup(
  rows: TimeframeAnalysisRow[],
  groupNameAr: string
): { direction: MarketDirection; labelAr: string; detailAr: string } {
  const valid = rows.filter((r) => r.direction !== 'UNCLEAR');
  if (valid.length === 0) {
    return {
      direction: 'UNCLEAR',
      labelAr: 'غير واضح',
      detailAr: `لا تتوفر بيانات كافية لحساب ${groupNameAr} حالياً.`,
    };
  }

  const bullish = valid.filter((r) => r.direction === 'BULLISH').length;
  const bearish = valid.filter((r) => r.direction === 'BEARISH').length;

  if (bullish > bearish && bullish >= valid.length / 2) {
    return {
      direction: 'BULLISH',
      labelAr: 'صاعد',
      detailAr: `توافق صاعد في ${bullish} من أصل ${valid.length} فترات ضمن ${groupNameAr}.`,
    };
  }
  if (bearish > bullish && bearish >= valid.length / 2) {
    return {
      direction: 'BEARISH',
      labelAr: 'هابط',
      detailAr: `ضغط هابط في ${bearish} من أصل ${valid.length} فترات ضمن ${groupNameAr}.`,
    };
  }
  return {
    direction: 'NEUTRAL',
    labelAr: 'محايد / متباين',
    detailAr: `إشارات متباينة بين الفترات ضمن ${groupNameAr} (صاعد: ${bullish} · هابط: ${bearish}).`,
  };
}

export function evaluateMultiTimeframe(
  items: MultiTimeframeItemPayload[]
): MultiTimeframeSummary {
  const orderedOrder: ChartTimeframeId[] = [
    '1m',
    '5m',
    '15m',
    '30m',
    '1H',
    '4H',
    '1D',
    '1W',
  ];

  const rows: TimeframeAnalysisRow[] = orderedOrder.map((tf) => {
    const match = items.find((i) => i.timeframe === tf);
    if (!match || !match.ok || match.candles.length < 5) {
      return {
        timeframe: tf,
        candleCount: match?.candles.length ?? 0,
        latestClose: match?.candles[match.candles.length - 1]?.close ?? null,
        direction: 'UNCLEAR',
        directionLabelAr: 'غير واضح',
        strengthPercent: null,
        strengthLabelAr: '—',
        signalLabelAr: 'بيانات غير كافية',
        rsiValue: null,
      };
    }

    const bundle = computeTechnicalIndicators(
      match.candles,
      match.hasReliableVolume
    );

    const strengthLabelAr =
      bundle.compositeStrengthPercent === null
        ? '—'
        : bundle.compositeStrengthPercent >= 70
        ? `قوية (${bundle.compositeStrengthPercent}%)`
        : bundle.compositeStrengthPercent >= 45
        ? `متوسطة (${bundle.compositeStrengthPercent}%)`
        : `ضعيفة (${bundle.compositeStrengthPercent}%)`;

    return {
      timeframe: tf,
      candleCount: bundle.candleCount,
      latestClose: bundle.latestClose,
      direction: bundle.compositeDirection,
      directionLabelAr: directionToArabic(bundle.compositeDirection),
      strengthPercent: bundle.compositeStrengthPercent,
      strengthLabelAr,
      signalLabelAr: bundle.compositeSignalAr,
      rsiValue: bundle.rsi.value,
    };
  });

  const shortRows = rows.filter((r) =>
    ['1m', '5m', '15m', '30m'].includes(r.timeframe)
  );
  const mediumRows = rows.filter((r) => ['1H', '4H'].includes(r.timeframe));
  const longRows = rows.filter((r) => ['1D', '1W'].includes(r.timeframe));

  return {
    rows,
    shortTerm: summarizeGroup(shortRows, 'المدى القصير (1m – 30m)'),
    mediumTerm: summarizeGroup(mediumRows, 'المدى المتوسط (1H – 4H)'),
    overall: summarizeGroup(
      longRows.some((r) => r.direction !== 'UNCLEAR') ? longRows : rows,
      'الاتجاه العام (1D – 1W)'
    ),
  };
}

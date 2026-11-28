import type { OhlcvCandle } from '../services/marketApiClient';
import type {
  ForecastEvaluationStatus,
  ForecastRecord,
} from '../services/localCacheStore';

// =========================================================================
// 1. Forecast Post-Period Evaluation (Honest, Real-Price Based)
// =========================================================================

export interface ForecastEvaluationOutcome {
  status: ForecastEvaluationStatus;
  evaluatedPrice: number | null;
  noteAr: string;
}

export function evaluateForecastAgainstPrice(
  record: ForecastRecord,
  currentPriceUsd: number | null
): ForecastEvaluationOutcome {
  if (record.direction === 'UNCLEAR' || record.forecastType === 'WAIT') {
    return {
      status: 'NOT_EVALUABLE',
      evaluatedPrice: currentPriceUsd,
      noteAr: 'التوقع كان بحالة «انتظار / غير واضح» ولا يُحتسب ضمن قرارات الاتجاه المباشر.',
    };
  }

  if (currentPriceUsd === null || !Number.isFinite(currentPriceUsd) || currentPriceUsd <= 0) {
    return {
      status: 'NOT_EVALUABLE',
      evaluatedPrice: null,
      noteAr: 'لا يتوفر سعر سوقي موثق حالياً لإتمام التقييم.',
    };
  }

  const pctMove = ((currentPriceUsd - record.entryPrice) / record.entryPrice) * 100;
  const moveLabel = `${pctMove >= 0 ? '+' : ''}${pctMove.toFixed(2)}%`;

  if (record.direction === 'BULLISH') {
    if (record.invalidationPrice != null && currentPriceUsd <= record.invalidationPrice) {
      return {
        status: 'INCORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `كسر السعر نقطة الإلغاء ($${record.invalidationPrice.toFixed(2)}) بحركة ${moveLabel}.`,
      };
    }
    if (pctMove >= 0.35) {
      return {
        status: 'CORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `تحقق الاتجاه الصاعد بارتفاع فعلي قدره ${moveLabel} عن سعر الإصدار.`,
      };
    }
    if (pctMove <= -0.35) {
      return {
        status: 'INCORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `تحرك السعر عكس التوقع الصاعد بتراجع ${moveLabel}.`,
      };
    }
    return {
      status: 'NEUTRAL',
      evaluatedPrice: currentPriceUsd,
      noteAr: `تذبذب السعر في نطاق ضيق (${moveLabel}) دون حسم اتجاهي واضح.`,
    };
  }

  if (record.direction === 'BEARISH') {
    if (record.invalidationPrice != null && currentPriceUsd >= record.invalidationPrice) {
      return {
        status: 'INCORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `تجاوز السعر نقطة الإلغاء ($${record.invalidationPrice.toFixed(2)}) بحركة ${moveLabel}.`,
      };
    }
    if (pctMove <= -0.35) {
      return {
        status: 'CORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `تحقق الاتجاه الهابط بتراجع فعلي قدره ${moveLabel} عن سعر الإصدار.`,
      };
    }
    if (pctMove >= 0.35) {
      return {
        status: 'INCORRECT',
        evaluatedPrice: currentPriceUsd,
        noteAr: `تحرك السعر عكس التوقع الهابط بارتفاع ${moveLabel}.`,
      };
    }
    return {
      status: 'NEUTRAL',
      evaluatedPrice: currentPriceUsd,
      noteAr: `تذبذب السعر في نطاق ضيق (${moveLabel}) دون حسم اتجاهي واضح.`,
    };
  }

  // NEUTRAL / SIDEWAYS
  if (Math.abs(pctMove) <= 0.65) {
    return {
      status: 'CORRECT',
      evaluatedPrice: currentPriceUsd,
      noteAr: `بقي السعر ضمن النطاق الجانبي المتوقع بتغير محدود (${moveLabel}).`,
    };
  }
  return {
    status: 'INCORRECT',
    evaluatedPrice: currentPriceUsd,
    noteAr: `خرج السعر عن النطاق الجانبي بحركة قدرها ${moveLabel}.`,
  };
}

// =========================================================================
// 2. Analysis Accuracy Dashboard Metrics (100% Real Stored Forecasts Only)
// =========================================================================

export interface AccuracyBreakdownRow {
  key: string;
  labelAr: string;
  total: number;
  correct: number;
  incorrect: number;
  neutral: number;
  accuracyPercent: number | null;
}

export interface AnalysisAccuracyStats {
  totalForecasts: number;
  pendingCount: number;
  correctCount: number;
  incorrectCount: number;
  neutralCount: number;
  notEvaluableCount: number;
  overallSuccessRatePercent: number | null;
  bullishAccuracy: AccuracyBreakdownRow;
  bearishAccuracy: AccuracyBreakdownRow;
  sidewaysAccuracy: AccuracyBreakdownRow;
  byTimeframe: AccuracyBreakdownRow[];
  bySignalType: AccuracyBreakdownRow[];
  bestTimeframeAr: string | null;
  bestSignalTypeAr: string | null;
}

function buildRow(
  key: string,
  labelAr: string,
  list: ForecastRecord[]
): AccuracyBreakdownRow {
  const correct = list.filter((r) => r.evaluationStatus === 'CORRECT').length;
  const incorrect = list.filter((r) => r.evaluationStatus === 'INCORRECT').length;
  const neutral = list.filter((r) => r.evaluationStatus === 'NEUTRAL').length;
  const decisive = correct + incorrect;
  return {
    key,
    labelAr,
    total: list.length,
    correct,
    incorrect,
    neutral,
    accuracyPercent: decisive > 0 ? (correct / decisive) * 100 : null,
  };
}

export function computeAnalysisAccuracyStats(
  records: ForecastRecord[]
): AnalysisAccuracyStats {
  const pendingCount = records.filter(
    (r) => !r.evaluationStatus || r.evaluationStatus === 'PENDING'
  ).length;
  const correctCount = records.filter((r) => r.evaluationStatus === 'CORRECT').length;
  const incorrectCount = records.filter((r) => r.evaluationStatus === 'INCORRECT').length;
  const neutralCount = records.filter((r) => r.evaluationStatus === 'NEUTRAL').length;
  const notEvaluableCount = records.filter(
    (r) => r.evaluationStatus === 'NOT_EVALUABLE'
  ).length;
  const decisiveTotal = correctCount + incorrectCount;

  const bullishAccuracy = buildRow(
    'BULLISH',
    'توقعات الصعود',
    records.filter((r) => r.direction === 'BULLISH')
  );
  const bearishAccuracy = buildRow(
    'BEARISH',
    'توقعات الهبوط',
    records.filter((r) => r.direction === 'BEARISH')
  );
  const sidewaysAccuracy = buildRow(
    'NEUTRAL',
    'الاتجاه الجانبي',
    records.filter((r) => r.direction === 'NEUTRAL')
  );

  const horizonGroups: Array<{ key: 'SHORT' | 'MEDIUM' | 'LONG'; labelAr: string }> = [
    { key: 'SHORT', labelAr: 'قصير المدى (1H)' },
    { key: 'MEDIUM', labelAr: 'متوسط المدى (4H)' },
    { key: 'LONG', labelAr: 'المدى العام (1D)' },
  ];

  const byTimeframe = horizonGroups.map((hg) =>
    buildRow(
      hg.key,
      hg.labelAr,
      records.filter((r) => (r.horizonId ?? 'SHORT') === hg.key)
    )
  );

  const signalMap = new Map<string, { labelAr: string; list: ForecastRecord[] }>();
  for (const rec of records) {
    const key = rec.forecastType ?? rec.direction;
    const labelAr = rec.forecastTypeLabelAr ?? rec.direction;
    const bucket = signalMap.get(key) ?? { labelAr, list: [] };
    bucket.list.push(rec);
    signalMap.set(key, bucket);
  }
  const bySignalType = Array.from(signalMap.entries()).map(([key, val]) =>
    buildRow(key, val.labelAr, val.list)
  );

  const bestTf = byTimeframe
    .filter((row) => row.accuracyPercent !== null && row.correct + row.incorrect >= 1)
    .sort((a, b) => (b.accuracyPercent ?? -1) - (a.accuracyPercent ?? -1))[0];

  const bestSig = bySignalType
    .filter((row) => row.accuracyPercent !== null && row.correct + row.incorrect >= 1)
    .sort((a, b) => (b.accuracyPercent ?? -1) - (a.accuracyPercent ?? -1))[0];

  return {
    totalForecasts: records.length,
    pendingCount,
    correctCount,
    incorrectCount,
    neutralCount,
    notEvaluableCount,
    overallSuccessRatePercent:
      decisiveTotal > 0 ? (correctCount / decisiveTotal) * 100 : null,
    bullishAccuracy,
    bearishAccuracy,
    sidewaysAccuracy,
    byTimeframe,
    bySignalType,
    bestTimeframeAr: bestTf
      ? `${bestTf.labelAr} (${bestTf.accuracyPercent!.toFixed(1)}%)`
      : null,
    bestSignalTypeAr: bestSig
      ? `${bestSig.labelAr} (${bestSig.accuracyPercent!.toFixed(1)}%)`
      : null,
  };
}

// =========================================================================
// 3. Anti-Lookahead Strategy Backtesting Engine (Real OHLCV Candles)
// =========================================================================

export type BacktestStrategyId =
  | 'EMA_CROSS'
  | 'RSI_REVERSAL'
  | 'MACD_MOMENTUM'
  | 'BOLLINGER_REVERSION'
  | 'COMBINED_CONFLUENCE';

export type BacktestDirectionFilter = 'ALL' | 'BULLISH' | 'BEARISH' | 'SIDEWAYS';

export interface BacktestConfig {
  strategy: BacktestStrategyId;
  directionFilter: BacktestDirectionFilter;
  useEmaFilter: boolean;
  useRsiFilter: boolean;
  useMacdFilter: boolean;
  useBollingerFilter: boolean;
  stopAtrMultiplier: number; // e.g. 1.5
  rewardRiskRatio: number; // e.g. 2.0
  maxHoldingBars: number; // e.g. 12
}

export interface BacktestVirtualTrade {
  id: number;
  side: 'BULLISH' | 'BEARISH' | 'SIDEWAYS';
  signalTimestampMillis: number;
  entryTimestampMillis: number;
  exitTimestampMillis: number;
  entryPrice: number;
  exitPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  returnPercent: number;
  outcome: 'WIN' | 'LOSS' | 'NEUTRAL';
  exitReasonAr: string;
}

export interface BacktestReport {
  candlesCount: number;
  totalTrades: number;
  winCount: number;
  lossCount: number;
  neutralCount: number;
  winRatePercent: number | null;
  lossRatePercent: number | null;
  cumulativeReturnPercent: number;
  maxDrawdownPercent: number;
  averageReturnPercent: number | null;
  equityCurve: number[];
  trades: BacktestVirtualTrade[];
  lookaheadGuardNoteAr: string;
}

function calcEmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let ema = sum / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function calcRsiSeries(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function calcAtrSeries(candles: OhlcvCandle[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;
  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - prevClose),
      Math.abs(candles[i].low - prevClose)
    );
    trs.push(tr);
  }
  let atr = trs.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = atr;
  for (let i = period + 1; i < candles.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = atr;
  }
  return out;
}

function calcBollingerAt(
  closes: number[],
  index: number,
  period = 20
): { upper: number; middle: number; lower: number } | null {
  if (index < period - 1) return null;
  let sum = 0;
  for (let j = index - period + 1; j <= index; j++) sum += closes[j];
  const mean = sum / period;
  let variance = 0;
  for (let j = index - period + 1; j <= index; j++) {
    const d = closes[j] - mean;
    variance += d * d;
  }
  const sd = Math.sqrt(variance / period);
  return { upper: mean + 2 * sd, middle: mean, lower: mean - 2 * sd };
}

/**
 * Runs a causal, zero-lookahead historical backtest on real OHLCV candles.
 * Signals at bar i rely EXCLUSIVELY on data up to index i, and virtual execution begins at bar i+1 open.
 */
export function runStrategyBacktest(
  candles: OhlcvCandle[],
  config: BacktestConfig
): BacktestReport {
  const lookaheadGuardNoteAr =
    'حماية منع انحياز المستقبل (No Lookahead Bias) مفعّلة: تُحسب جميع المؤشرات عند كل شمعة باستخدام الشموع المغلقة السابقة فقط (0..i)، ويبدأ الدخول الافتراضي عند افتتاح الشمعة التالية (i+1) مع أولوية وقف الخسارة عند التزامن.';

  if (candles.length < 40) {
    return {
      candlesCount: candles.length,
      totalTrades: 0,
      winCount: 0,
      lossCount: 0,
      neutralCount: 0,
      winRatePercent: null,
      lossRatePercent: null,
      cumulativeReturnPercent: 0,
      maxDrawdownPercent: 0,
      averageReturnPercent: null,
      equityCurve: [100],
      trades: [],
      lookaheadGuardNoteAr,
    };
  }

  const closes = candles.map((c) => c.close);
  const ema20 = calcEmaSeries(closes, 20);
  const ema50 = calcEmaSeries(closes, 50);
  const ema12 = calcEmaSeries(closes, 12);
  const ema26 = calcEmaSeries(closes, 26);
  const rsi14 = calcRsiSeries(closes, 14);
  const atr14 = calcAtrSeries(candles, 14);

  // Causal MACD line & signal line
  const macdLine: Array<number | null> = closes.map((_, idx) =>
    ema12[idx] !== null && ema26[idx] !== null ? ema12[idx]! - ema26[idx]! : null
  );
  const macdSignal: Array<number | null> = new Array(closes.length).fill(null);
  const validMacdIndices: number[] = [];
  for (let i = 0; i < macdLine.length; i++) {
    if (macdLine[i] !== null) validMacdIndices.push(i);
  }
  if (validMacdIndices.length >= 9) {
    const macdVals = validMacdIndices.map((idx) => macdLine[idx]!);
    const sigSeries = calcEmaSeries(macdVals, 9);
    for (let k = 0; k < validMacdIndices.length; k++) {
      macdSignal[validMacdIndices[k]] = sigSeries[k];
    }
  }

  const trades: BacktestVirtualTrade[] = [];
  const startIdx = Math.min(52, Math.max(26, Math.floor(candles.length * 0.25)));
  let i = startIdx;

  while (i < candles.length - 2) {
    const closeNow = closes[i];
    const e20 = ema20[i];
    const e20Prev = ema20[i - 1];
    const e50 = ema50[i];
    const e50Prev = ema50[i - 1];
    const r = rsi14[i];
    const mNow = macdLine[i];
    const mPrev = macdLine[i - 1];
    const sNow = macdSignal[i];
    const sPrev = macdSignal[i - 1];
    const bb = calcBollingerAt(closes, i, 20);
    const atr = atr14[i] ?? closeNow * 0.008;

    let signalSide: 'BULLISH' | 'BEARISH' | 'SIDEWAYS' | null = null;

    if (config.strategy === 'EMA_CROSS') {
      if (e20 !== null && e50 !== null && e20Prev !== null && e50Prev !== null) {
        if (e20Prev <= e50Prev && e20 > e50) signalSide = 'BULLISH';
        else if (e20Prev >= e50Prev && e20 < e50) signalSide = 'BEARISH';
      }
    } else if (config.strategy === 'RSI_REVERSAL') {
      if (r !== null) {
        if (r <= 34) signalSide = 'BULLISH';
        else if (r >= 66) signalSide = 'BEARISH';
        else if (config.directionFilter === 'SIDEWAYS' && r >= 45 && r <= 55) {
          signalSide = 'SIDEWAYS';
        }
      }
    } else if (config.strategy === 'MACD_MOMENTUM') {
      if (mNow !== null && sNow !== null && mPrev !== null && sPrev !== null) {
        if (mPrev <= sPrev && mNow > sNow) signalSide = 'BULLISH';
        else if (mPrev >= sPrev && mNow < sNow) signalSide = 'BEARISH';
      }
    } else if (config.strategy === 'BOLLINGER_REVERSION') {
      if (bb) {
        if (closeNow <= bb.lower) signalSide = 'BULLISH';
        else if (closeNow >= bb.upper) signalSide = 'BEARISH';
        else if (
          config.directionFilter === 'SIDEWAYS' &&
          Math.abs(closeNow - bb.middle) <= (bb.upper - bb.lower) * 0.12
        ) {
          signalSide = 'SIDEWAYS';
        }
      }
    } else {
      // COMBINED_CONFLUENCE
      let bullVotes = 0;
      let bearVotes = 0;
      if (config.useEmaFilter && e20 !== null && e50 !== null) {
        if (closeNow > e20 && e20 > e50) bullVotes++;
        else if (closeNow < e20 && e20 < e50) bearVotes++;
      }
      if (config.useRsiFilter && r !== null) {
        if (r >= 52 && r <= 68) bullVotes++;
        else if (r <= 48 && r >= 32) bearVotes++;
      }
      if (config.useMacdFilter && mNow !== null && sNow !== null) {
        if (mNow > sNow) bullVotes++;
        else if (mNow < sNow) bearVotes++;
      }
      if (config.useBollingerFilter && bb) {
        if (closeNow > bb.middle && closeNow < bb.upper) bullVotes++;
        else if (closeNow < bb.middle && closeNow > bb.lower) bearVotes++;
      }
      if (bullVotes >= 3 && bearVotes === 0) signalSide = 'BULLISH';
      else if (bearVotes >= 3 && bullVotes === 0) signalSide = 'BEARISH';
      else if (
        config.directionFilter === 'SIDEWAYS' &&
        bullVotes === 1 &&
        bearVotes === 1
      ) {
        signalSide = 'SIDEWAYS';
      }
    }

    // Apply optional extra indicator confirmation filters on single strategies
    if (signalSide === 'BULLISH' || signalSide === 'BEARISH') {
      if (
        config.strategy !== 'COMBINED_CONFLUENCE' &&
        config.useRsiFilter &&
        r !== null
      ) {
        if (signalSide === 'BULLISH' && r > 75) signalSide = null;
        if (signalSide === 'BEARISH' && r < 25) signalSide = null;
      }
    }

    // Apply user direction filter
    if (
      signalSide !== null &&
      config.directionFilter !== 'ALL' &&
      signalSide !== config.directionFilter
    ) {
      signalSide = null;
    }

    if (!signalSide) {
      i++;
      continue;
    }

    // Causal execution at NEXT bar's open (zero lookahead!)
    const entryBarIdx = i + 1;
    const entryBar = candles[entryBarIdx];
    const entryPrice = entryBar.open;
    const riskDistance = Math.max(atr * config.stopAtrMultiplier, entryPrice * 0.0025);
    const rewardDistance = riskDistance * config.rewardRiskRatio;

    const stopLossPrice =
      signalSide === 'BULLISH'
        ? entryPrice - riskDistance
        : signalSide === 'BEARISH'
        ? entryPrice + riskDistance
        : entryPrice - riskDistance;
    const takeProfitPrice =
      signalSide === 'BULLISH'
        ? entryPrice + rewardDistance
        : signalSide === 'BEARISH'
        ? entryPrice - rewardDistance
        : entryPrice + riskDistance;

    let exitIdx = Math.min(entryBarIdx + config.maxHoldingBars - 1, candles.length - 1);
    let exitPrice = candles[exitIdx].close;
    let outcome: 'WIN' | 'LOSS' | 'NEUTRAL' = 'NEUTRAL';
    let exitReasonAr = 'انتهاء مدة الاختبار المحددة';

    if (signalSide === 'SIDEWAYS') {
      // Sideways test wins if price stays inside the ±riskDistance range across the window
      let breached = false;
      for (let j = entryBarIdx; j <= exitIdx; j++) {
        if (candles[j].high >= takeProfitPrice || candles[j].low <= stopLossPrice) {
          breached = true;
          exitIdx = j;
          exitPrice = candles[j].close;
          break;
        }
      }
      outcome = breached ? 'LOSS' : 'WIN';
      exitReasonAr = breached
        ? 'كسر النطاق الجانبي المتوقع'
        : 'ثبات السعر داخل النطاق الجانبي';
    } else {
      for (let j = entryBarIdx; j <= exitIdx; j++) {
        const bar = candles[j];
        if (signalSide === 'BULLISH') {
          // Conservative rule: check stop loss first if both touched in same bar
          if (bar.low <= stopLossPrice) {
            exitIdx = j;
            exitPrice = stopLossPrice;
            outcome = 'LOSS';
            exitReasonAr = 'وصول لوقف الخسارة الافتراضي';
            break;
          }
          if (bar.high >= takeProfitPrice) {
            exitIdx = j;
            exitPrice = takeProfitPrice;
            outcome = 'WIN';
            exitReasonAr = 'تحقيق الهدف الافتراضي';
            break;
          }
        } else {
          if (bar.high >= stopLossPrice) {
            exitIdx = j;
            exitPrice = stopLossPrice;
            outcome = 'LOSS';
            exitReasonAr = 'وصول لوقف الخسارة الافتراضي';
            break;
          }
          if (bar.low <= takeProfitPrice) {
            exitIdx = j;
            exitPrice = takeProfitPrice;
            outcome = 'WIN';
            exitReasonAr = 'تحقيق الهدف الافتراضي';
            break;
          }
        }
      }
    }

    const rawReturnPct =
      signalSide === 'BULLISH'
        ? ((exitPrice - entryPrice) / entryPrice) * 100
        : signalSide === 'BEARISH'
        ? ((entryPrice - exitPrice) / entryPrice) * 100
        : outcome === 'WIN'
        ? 0.45
        : -0.65;

    if (outcome === 'NEUTRAL') {
      if (rawReturnPct >= 0.15) outcome = 'WIN';
      else if (rawReturnPct <= -0.15) outcome = 'LOSS';
    }

    trades.push({
      id: trades.length + 1,
      side: signalSide,
      signalTimestampMillis: candles[i].timestamp,
      entryTimestampMillis: entryBar.timestamp,
      exitTimestampMillis: candles[exitIdx].timestamp,
      entryPrice,
      exitPrice,
      stopLossPrice,
      takeProfitPrice,
      returnPercent: rawReturnPct,
      outcome,
      exitReasonAr,
    });

    // Advance index strictly past exit bar so positions never overlap
    i = exitIdx + 1;
  }

  let equity = 100;
  let peak = 100;
  let maxDrawdown = 0;
  const equityCurve: number[] = [100];

  for (const t of trades) {
    equity = equity * (1 + t.returnPercent / 100);
    if (equity > peak) peak = equity;
    const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
    if (dd > maxDrawdown) maxDrawdown = dd;
    equityCurve.push(Number(equity.toFixed(2)));
  }

  const winCount = trades.filter((t) => t.outcome === 'WIN').length;
  const lossCount = trades.filter((t) => t.outcome === 'LOSS').length;
  const neutralCount = trades.filter((t) => t.outcome === 'NEUTRAL').length;
  const totalTrades = trades.length;

  return {
    candlesCount: candles.length,
    totalTrades,
    winCount,
    lossCount,
    neutralCount,
    winRatePercent: totalTrades > 0 ? (winCount / totalTrades) * 100 : null,
    lossRatePercent: totalTrades > 0 ? (lossCount / totalTrades) * 100 : null,
    cumulativeReturnPercent: Number((equity - 100).toFixed(2)),
    maxDrawdownPercent: Number(maxDrawdown.toFixed(2)),
    averageReturnPercent:
      totalTrades > 0
        ? trades.reduce((acc, t) => acc + t.returnPercent, 0) / totalTrades
        : null,
    equityCurve,
    trades,
    lookaheadGuardNoteAr,
  };
}

// =========================================================================
// 4. Risk Management Calculator (Analytical Only — Zero Auto-Execution)
// =========================================================================

export interface RiskPlanInput {
  accountCapitalUsd: number;
  riskPercentPerScenario: number;
  direction: 'BULLISH' | 'BEARISH';
  entryPriceUsd: number;
  stopLossPriceUsd: number;
  takeProfitPriceUsd: number;
}

export interface RiskPlanResult {
  valid: boolean;
  errorAr: string | null;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  riskLevelLabelAr: string;
  riskRewardRatio: number | null;
  riskAmountUsd: number | null;
  potentialRewardUsd: number | null;
  stopDistanceUsd: number | null;
  targetDistanceUsd: number | null;
  stopDistancePercent: number | null;
  targetDistancePercent: number | null;
  explanationAr: string;
}

export function computeRiskPlan(input: RiskPlanInput): RiskPlanResult {
  const {
    accountCapitalUsd,
    riskPercentPerScenario,
    direction,
    entryPriceUsd,
    stopLossPriceUsd,
    takeProfitPriceUsd,
  } = input;

  if (
    !Number.isFinite(entryPriceUsd) ||
    entryPriceUsd <= 0 ||
    !Number.isFinite(stopLossPriceUsd) ||
    stopLossPriceUsd <= 0 ||
    !Number.isFinite(takeProfitPriceUsd) ||
    takeProfitPriceUsd <= 0
  ) {
    return {
      valid: false,
      errorAr: 'أدخل سعر الدخول والهدف الافتراضي ووقف الخسارة الافتراضي بقيم موجبة لحساب المخاطرة.',
      riskLevel: 'MEDIUM',
      riskLevelLabelAr: 'بانتظار الإدخال',
      riskRewardRatio: null,
      riskAmountUsd: null,
      potentialRewardUsd: null,
      stopDistanceUsd: null,
      targetDistanceUsd: null,
      stopDistancePercent: null,
      targetDistancePercent: null,
      explanationAr: '',
    };
  }

  const stopDistanceUsd =
    direction === 'BULLISH'
      ? entryPriceUsd - stopLossPriceUsd
      : stopLossPriceUsd - entryPriceUsd;
  const targetDistanceUsd =
    direction === 'BULLISH'
      ? takeProfitPriceUsd - entryPriceUsd
      : entryPriceUsd - takeProfitPriceUsd;

  if (stopDistanceUsd <= 0 || targetDistanceUsd <= 0) {
    return {
      valid: false,
      errorAr:
        direction === 'BULLISH'
          ? 'في السيناريو الصاعد يجب أن يكون وقف الخسارة أقل من الدخول والهدف أعلى من الدخول.'
          : 'في السيناريو الهابط يجب أن يكون وقف الخسارة أعلى من الدخول والهدف أقل من الدخول.',
      riskLevel: 'HIGH',
      riskLevelLabelAr: 'إعداد غير متسق',
      riskRewardRatio: null,
      riskAmountUsd: null,
      potentialRewardUsd: null,
      stopDistanceUsd: null,
      targetDistanceUsd: null,
      stopDistancePercent: null,
      targetDistancePercent: null,
      explanationAr: '',
    };
  }

  const riskRewardRatio = targetDistanceUsd / stopDistanceUsd;
  const stopDistancePercent = (stopDistanceUsd / entryPriceUsd) * 100;
  const targetDistancePercent = (targetDistanceUsd / entryPriceUsd) * 100;
  const safeCapital =
    Number.isFinite(accountCapitalUsd) && accountCapitalUsd > 0 ? accountCapitalUsd : 0;
  const safeRiskPct =
    Number.isFinite(riskPercentPerScenario) && riskPercentPerScenario > 0
      ? Math.min(riskPercentPerScenario, 100)
      : 0;
  const riskAmountUsd = safeCapital > 0 ? (safeCapital * safeRiskPct) / 100 : null;
  const potentialRewardUsd =
    riskAmountUsd !== null ? riskAmountUsd * riskRewardRatio : null;

  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' = 'MEDIUM';
  let riskLevelLabelAr = 'مخاطرة متوسطة';
  if (safeRiskPct > 3 || riskRewardRatio < 1.2 || stopDistancePercent > 3) {
    riskLevel = 'HIGH';
    riskLevelLabelAr = 'مخاطرة مرتفعة';
  } else if (safeRiskPct <= 1.5 && riskRewardRatio >= 2 && stopDistancePercent <= 1.5) {
    riskLevel = 'LOW';
    riskLevelLabelAr = 'مخاطرة منضبطة';
  }

  const explanationAr =
    riskRewardRatio >= 2
      ? `نسبة المخاطرة إلى العائد (1 : ${riskRewardRatio.toFixed(2)}) منضبطة تحليلياً، حيث يفوق العائد الافتراضي ضعف المخاطرة المحسوبة.`
      : riskRewardRatio >= 1.2
      ? `نسبة المخاطرة إلى العائد (1 : ${riskRewardRatio.toFixed(2)}) مقبولة ولكنها تتطلب دقة عالية وتجنب التذبذب وقت الأخبار.`
      : `نسبة المخاطرة إلى العائد (1 : ${riskRewardRatio.toFixed(2)}) غير مواتية حالياً لأن مسافة الخسارة الافتراضية قريبة أو أكبر من الهدف.`;

  return {
    valid: true,
    errorAr: null,
    riskLevel,
    riskLevelLabelAr,
    riskRewardRatio,
    riskAmountUsd,
    potentialRewardUsd,
    stopDistanceUsd,
    targetDistanceUsd,
    stopDistancePercent,
    targetDistancePercent,
    explanationAr,
  };
}

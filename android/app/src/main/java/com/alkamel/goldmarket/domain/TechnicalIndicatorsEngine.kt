package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

data class RsiAnalysis(
    val value: Double?,
    val stateLabelAr: String,
    val signalLabelAr: String,
    val direction: MarketDirection,
    val series: List<Double?>,
    val explanationAr: String
)

data class MacdAnalysis(
    val macdLine: Double?,
    val signalLine: Double?,
    val histogram: Double?,
    val crossoverLabelAr: String,
    val momentumLabelAr: String,
    val direction: MarketDirection,
    val explanationAr: String
)

data class EmaAnalysis(
    val ema20: Double?,
    val ema50: Double?,
    val ema100: Double?,
    val ema200: Double?,
    val series20: List<Double?>,
    val series50: List<Double?>,
    val direction: MarketDirection,
    val signalLabelAr: String,
    val explanationAr: String
)

data class BollingerAnalysis(
    val upper: Double?,
    val middle: Double?,
    val lower: Double?,
    val bandwidthPercent: Double?,
    val percentB: Double?,
    val volatilityLabelAr: String,
    val direction: MarketDirection,
    val upperSeries: List<Double?>,
    val middleSeries: List<Double?>,
    val lowerSeries: List<Double?>,
    val explanationAr: String
)

data class AtrAnalysis(
    val valueUsd: Double?,
    val percentOfPrice: Double?,
    val riskLabelAr: String,
    val explanationAr: String
)

data class VolumeAnalysis(
    val available: Boolean,
    val latestVolume: Double?,
    val average20: Double?,
    val ratioToAvg: Double?,
    val activityLabelAr: String,
    val explanationAr: String
)

data class FibLevel(
    val ratioLabel: String,
    val price: Double
)

data class FibonacciAnalysis(
    val swingHigh: Double?,
    val swingLow: Double?,
    val retracements: List<FibLevel>,
    val extensions: List<FibLevel>,
    val nearestSupport: Double?,
    val nearestResistance: Double?,
    val explanationAr: String
)

data class PivotAnalysis(
    val pivot: Double?,
    val r1: Double?,
    val r2: Double?,
    val r3: Double?,
    val s1: Double?,
    val s2: Double?,
    val s3: Double?,
    val positionLabelAr: String,
    val explanationAr: String
)

data class ChartSignalPoint(
    val index: Int,
    val price: Double,
    val isBullish: Boolean,
    val labelAr: String
)

data class TechnicalIndicatorsReport(
    val candleCount: Int,
    val latestClose: Double?,
    val rsi: RsiAnalysis,
    val macd: MacdAnalysis,
    val ema: EmaAnalysis,
    val bollinger: BollingerAnalysis,
    val atr: AtrAnalysis,
    val volume: VolumeAnalysis,
    val fibonacci: FibonacciAnalysis,
    val pivotPoints: PivotAnalysis,
    val supportLevels: List<Double>,
    val resistanceLevels: List<Double>,
    val chartSignals: List<ChartSignalPoint>,
    val compositeDirection: MarketDirection,
    val compositeStrengthPercent: Int?,
    val compositeSignalAr: String
)

data class MultiTimeframeRow(
    val timeframe: ChartTimeframe,
    val direction: MarketDirection,
    val directionLabelAr: String,
    val strengthPercent: Int?,
    val strengthLabelAr: String,
    val signalLabelAr: String,
    val rsiValue: Double?
)

data class TrendSummaryGroup(
    val direction: MarketDirection,
    val labelAr: String,
    val detailAr: String
)

data class MultiTimeframeReport(
    val rows: List<MultiTimeframeRow>,
    val shortTerm: TrendSummaryGroup,
    val mediumTerm: TrendSummaryGroup,
    val overall: TrendSummaryGroup
)

/**
 * Deterministic technical analysis engine computed strictly from real OHLCV candles.
 */
object TechnicalIndicatorsEngine {

    fun computeEmaSeries(values: List<Double>, period: Int): List<Double?> {
        val out = MutableList<Double?>(values.size) { null }
        if (values.size < period || period <= 0) return out
        var sum = 0.0
        for (i in 0 until period) sum += values[i]
        var ema = sum / period
        out[period - 1] = ema
        val k = 2.0 / (period + 1.0)
        for (i in period until values.size) {
            ema = (values[i] - ema) * k + ema
            out[i] = ema
        }
        return out
    }

    fun computeRsiSeries(closes: List<Double>, period: Int = 14): List<Double?> {
        val out = MutableList<Double?>(closes.size) { null }
        if (closes.size <= period) return out
        var gains = 0.0
        var losses = 0.0
        for (i in 1..period) {
            val d = closes[i] - closes[i - 1]
            if (d > 0.0) gains += d else losses += abs(d)
        }
        var avgGain = gains / period
        var avgLoss = losses / period
        out[period] = if (avgLoss == 0.0) 100.0 else 100.0 - (100.0 / (1.0 + avgGain / avgLoss))
        for (i in (period + 1) until closes.size) {
            val d = closes[i] - closes[i - 1]
            val g = if (d > 0.0) d else 0.0
            val l = if (d < 0.0) abs(d) else 0.0
            avgGain = (avgGain * (period - 1) + g) / period
            avgLoss = (avgLoss * (period - 1) + l) / period
            out[i] = if (avgLoss == 0.0) 100.0 else 100.0 - (100.0 / (1.0 + avgGain / avgLoss))
        }
        return out
    }

    fun evaluate(candles: List<OhlcvCandle>, hasReliableVolumeHint: Boolean = true): TechnicalIndicatorsReport {
        val closes = candles.map { it.close }
        val latestClose = closes.lastOrNull()

        // 1. EMA (20, 50, 100, 200)
        val s20 = computeEmaSeries(closes, 20)
        val s50 = computeEmaSeries(closes, 50)
        val s100 = computeEmaSeries(closes, 100)
        val s200 = computeEmaSeries(closes, 200)
        val ema20 = s20.lastOrNull { it != null }
        val ema50 = s50.lastOrNull { it != null }
        val ema100 = s100.lastOrNull { it != null }
        val ema200 = s200.lastOrNull { it != null }

        val availEmas = listOfNotNull(ema20, ema50, ema100, ema200)
        val emaDir: MarketDirection
        val emaSig: String
        if (latestClose != null && availEmas.isNotEmpty() && ema20 != null) {
            val aboveRatio = availEmas.count { latestClose > it }.toDouble() / availEmas.size
            when {
                aboveRatio >= 0.75 && (ema50 == null || ema20 > ema50) -> {
                    emaDir = MarketDirection.BULLISH
                    emaSig = "توافق صاعد أعلى المتوسطات المتحركة"
                }
                aboveRatio <= 0.25 && (ema50 == null || ema20 < ema50) -> {
                    emaDir = MarketDirection.BEARISH
                    emaSig = "ضغط هابط أسفل المتوسطات المتحركة"
                }
                else -> {
                    emaDir = MarketDirection.NEUTRAL
                    emaSig = "تداخل بين المتوسطات (اتجاه عرضي)"
                }
            }
        } else {
            emaDir = MarketDirection.UNCLEAR
            emaSig = "بيانات غير كافية لحساب المتوسطات"
        }

        val ema = EmaAnalysis(
            ema20 = ema20,
            ema50 = ema50,
            ema100 = ema100,
            ema200 = ema200,
            series20 = s20,
            series50 = s50,
            direction = emaDir,
            signalLabelAr = emaSig,
            explanationAr = "المتوسط المتحرك الأسي (EMA) يعطي وزناً أكبر للشموع الأحدث لقياس اتجاه السوق. بقاء السعر أعلى EMA 20 و50 و200 يعزز الزخم الصاعد."
        )

        // 2. RSI (14)
        val rsiSeries = computeRsiSeries(closes, 14)
        val rsiVal = rsiSeries.lastOrNull { it != null }
        val (rsiState, rsiSig, rsiDir) = when {
            rsiVal == null -> Triple("بيانات غير كافية (يتطلب 15 شمعة)", "غير واضح", MarketDirection.UNCLEAR)
            rsiVal >= 70.0 -> Triple("تشبع شرائي مرتفع (≥ 70)", "تحذير جني أرباح / احتمال تصحيح", MarketDirection.NEUTRAL)
            rsiVal <= 30.0 -> Triple("تشبع بيعي مرتفع (≤ 30)", "فرصة ارتداد محتملة / مراقبة", MarketDirection.NEUTRAL)
            rsiVal >= 55.0 -> Triple("زخم إيجابي متزن", "إشارة صاعدة", MarketDirection.BULLISH)
            rsiVal <= 45.0 -> Triple("زخم سلبي ضاغط", "إشارة هابطة", MarketDirection.BEARISH)
            else -> Triple("نطاق محايد (45 – 55)", "حياد / انتظار", MarketDirection.NEUTRAL)
        }
        val rsi = RsiAnalysis(
            value = rsiVal,
            stateLabelAr = rsiState,
            signalLabelAr = rsiSig,
            direction = rsiDir,
            series = rsiSeries,
            explanationAr = "مؤشر القوة النسبية (RSI 14) يقيس سرعة التغيرات السعرية بين 0 و100؛ فوق 70 تشبع شرائي وتحت 30 تشبع بيعي."
        )

        // 3. MACD (12, 26, 9)
        val e12 = computeEmaSeries(closes, 12)
        val e26 = computeEmaSeries(closes, 26)
        val macdVals = mutableListOf<Double>()
        for (i in closes.indices) {
            val a = e12[i]
            val b = e26[i]
            if (a != null && b != null) macdVals += (a - b)
        }
        val sigSeries = computeEmaSeries(macdVals, 9)
        val macdLine = macdVals.lastOrNull()
        val prevMacd = macdVals.getOrNull(macdVals.size - 2)
        val sigLine = sigSeries.lastOrNull { it != null }
        val prevSig = sigSeries.getOrNull(sigSeries.size - 2)
        val hist = if (macdLine != null && sigLine != null) macdLine - sigLine else null
        val prevHist = if (prevMacd != null && prevSig != null) prevMacd - prevSig else null

        val (macdCross, macdDir) = when {
            hist == null -> "يتطلب 35 شمعة على الأقل لحساب التقاطعات" to MarketDirection.UNCLEAR
            prevHist != null && prevHist <= 0.0 && hist > 0.0 -> "تقاطع صاعد حديث (MACD أعلى Signal)" to MarketDirection.BULLISH
            prevHist != null && prevHist >= 0.0 && hist < 0.0 -> "تقاطع هابط حديث (MACD أسفل Signal)" to MarketDirection.BEARISH
            hist > 0.0 -> "MACD مستقر أعلى خط الإشارة" to MarketDirection.BULLISH
            hist < 0.0 -> "MACD مستقر أسفل خط الإشارة" to MarketDirection.BEARISH
            else -> "تطابق عند نقطة التقاطع" to MarketDirection.NEUTRAL
        }
        val macdMom = when {
            hist == null -> "غير متاح"
            prevHist != null && hist > 0.0 -> if (abs(hist) > abs(prevHist)) "زخم صاعد متزايد" else "زخم صاعد يتباطأ"
            prevHist != null && hist < 0.0 -> if (abs(hist) > abs(prevHist)) "زخم هابط متزايد" else "زخم هابط يتراجع"
            hist >= 0.0 -> "زخم إيجابي"
            else -> "زخم سلبي"
        }
        val macd = MacdAnalysis(
            macdLine = macdLine,
            signalLine = sigLine,
            histogram = hist,
            crossoverLabelAr = macdCross,
            momentumLabelAr = macdMom,
            direction = macdDir,
            explanationAr = "مؤشر MACD (12, 26, 9) يكشف تغير الزخم والاتجاه عبر تقاطع خط MACD مع خط Signal وحجم الأعمدة (Histogram)."
        )

        // 4. Bollinger Bands (20, 2)
        val bbPeriod = 20
        val upperS = MutableList<Double?>(closes.size) { null }
        val midS = MutableList<Double?>(closes.size) { null }
        val lowerS = MutableList<Double?>(closes.size) { null }
        if (closes.size >= bbPeriod) {
            for (i in (bbPeriod - 1) until closes.size) {
                val slice = closes.subList(i - bbPeriod + 1, i + 1)
                val mean = slice.average()
                val variance = slice.sumOf { (it - mean) * (it - mean) } / bbPeriod
                val sd = sqrt(variance)
                midS[i] = mean
                upperS[i] = mean + 2.0 * sd
                lowerS[i] = mean - 2.0 * sd
            }
        }
        val bbUpper = upperS.lastOrNull { it != null }
        val bbMid = midS.lastOrNull { it != null }
        val bbLower = lowerS.lastOrNull { it != null }
        val bwPct = if (bbUpper != null && bbLower != null && bbMid != null && bbMid > 0.0) {
            ((bbUpper - bbLower) / bbMid) * 100.0
        } else null
        val pctB = if (latestClose != null && bbUpper != null && bbLower != null && bbUpper > bbLower) {
            ((latestClose - bbLower) / (bbUpper - bbLower)) * 100.0
        } else null
        val bbVol = when {
            bwPct == null -> "يتطلب 20 شمعة على الأقل"
            bwPct >= 3.5 -> "تذبذب مرتفع (اتساع النطاق)"
            bwPct <= 1.2 -> "انضغاط سعري (تذبذب منخفض يسبق حركة قوية)"
            else -> "تذبذب طبيعي متوازن"
        }
        val bbDir = when {
            latestClose == null || bbMid == null -> MarketDirection.UNCLEAR
            latestClose > bbMid -> MarketDirection.BULLISH
            latestClose < bbMid -> MarketDirection.BEARISH
            else -> MarketDirection.NEUTRAL
        }
        val bollinger = BollingerAnalysis(
            upper = bbUpper,
            middle = bbMid,
            lower = bbLower,
            bandwidthPercent = bwPct,
            percentB = pctB,
            volatilityLabelAr = bbVol,
            direction = bbDir,
            upperSeries = upperS,
            middleSeries = midS,
            lowerSeries = lowerS,
            explanationAr = "نطاقات بولينجر (20, 2) تحدد حدود التذبذب الطبيعي حول المتوسط الأوسط؛ ضيق النطاق يسبق عادةً حركة سعرية قوية."
        )

        // 5. ATR (14)
        var atrVal: Double? = null
        if (candles.size > 14) {
            val trs = (1 until candles.size).map { i ->
                val c = candles[i]
                val prevC = candles[i - 1].close
                max(c.high - c.low, max(abs(c.high - prevC), abs(c.low - prevC)))
            }
            var atr = trs.take(14).average()
            for (i in 14 until trs.size) {
                atr = (atr * 13.0 + trs[i]) / 14.0
            }
            atrVal = atr
        }
        val atrPct = if (atrVal != null && latestClose != null && latestClose > 0.0) {
            (atrVal / latestClose) * 100.0
        } else null
        val riskAr = when {
            atrPct == null -> "يتطلب 15 شمعة على الأقل"
            atrPct >= 1.5 -> "مخاطر مرتفعة (تقلب قوي)"
            atrPct >= 0.6 -> "مخاطر متوسطة (تقلب اعتيادي)"
            else -> "مخاطر منخفضة (حركة هادئة)"
        }
        val atr = AtrAnalysis(
            valueUsd = atrVal,
            percentOfPrice = atrPct,
            riskLabelAr = riskAr,
            explanationAr = "متوسط المدى الحقيقي (ATR 14) يقيس مقدار التذبذب الفعلي بالدولار لتقدير المدى الحركي ومستوى المخاطر."
        )

        // 6. Volume (only when reliable non-zero data exists)
        val validVols = candles.mapNotNull { it.volume }.filter { it > 0.0 }
        val hasVol = hasReliableVolumeHint && validVols.size >= max(3, candles.size / 4)
        val volume = if (hasVol) {
            val latestV = validVols.last()
            val avg20 = validVols.takeLast(20).average()
            val ratio = if (avg20 > 0.0) latestV / avg20 else null
            val act = when {
                ratio == null -> "بيانات حجم متاحة"
                ratio >= 1.35 -> "نشاط تداول مرتفع أعلى من المتوسط"
                ratio <= 0.65 -> "نشاط تداول منخفض دون المتوسط"
                else -> "نشاط تداول طبيعي"
            }
            VolumeAnalysis(
                available = true,
                latestVolume = latestV,
                average20 = avg20,
                ratioToAvg = ratio,
                activityLabelAr = act,
                explanationAr = "حجم التداول (Volume) يؤكد قوة الحركة السعرية عند ارتفاعه بالتزامن مع الاختراقات."
            )
        } else {
            VolumeAnalysis(
                available = false,
                latestVolume = null,
                average20 = null,
                ratioToAvg = null,
                activityLabelAr = "غير متوفر بشكل موثوق من المصدر الحالي",
                explanationAr = "لا يتم اختلاق أرقام حجم تداول عندما لا يوفّر مزود الشموع قيماً حقيقية للحجم."
            )
        }

        // 7. Fibonacci
        val window = candles.takeLast(90)
        val fibonacci = if (window.size >= 5 && latestClose != null) {
            var hiIdx = 0
            var loIdx = 0
            for (i in 1 until window.size) {
                if (window[i].high > window[hiIdx].high) hiIdx = i
                if (window[i].low < window[loIdx].low) loIdx = i
            }
            val hi = window[hiIdx].high
            val lo = window[loIdx].low
            val diff = hi - lo
            val upSwing = loIdx < hiIdx
            val retPairs = listOf("23.6%" to 0.236, "38.2%" to 0.382, "50.0%" to 0.5, "61.8%" to 0.618, "78.6%" to 0.786)
            val extPairs = listOf("127.2%" to 1.272, "161.8%" to 1.618)
            val rets = retPairs.map { (l, r) -> FibLevel(l, if (upSwing) hi - diff * r else lo + diff * r) }
            val exts = extPairs.map { (l, r) -> FibLevel(l, if (upSwing) lo + diff * r else hi - diff * r) }
            val allPrices = (listOf(lo, hi) + rets.map { it.price } + exts.map { it.price }).filter { it > 0.0 }
            FibonacciAnalysis(
                swingHigh = hi,
                swingLow = lo,
                retracements = rets,
                extensions = exts,
                nearestSupport = allPrices.filter { it < latestClose }.maxOrNull(),
                nearestResistance = allPrices.filter { it > latestClose }.minOrNull(),
                explanationAr = "مستويات فيبوناتشي تُحسب من أعلى قمة وأدنى قاع حقيقي لتحديد مناطق التصحيح والامتداد والدعم والمقاومة."
            )
        } else {
            FibonacciAnalysis(
                swingHigh = null,
                swingLow = null,
                retracements = emptyList(),
                extensions = emptyList(),
                nearestSupport = null,
                nearestResistance = null,
                explanationAr = "يتطلب حساب فيبوناتشي 5 شموع حقيقية على الأقل."
            )
        }

        // 8. Classic Pivot Points
        val pivotPoints = if (candles.size >= 2 && latestClose != null) {
            val prev = candles[candles.size - 2]
            val p = (prev.high + prev.low + prev.close) / 3.0
            val r1 = 2.0 * p - prev.low
            val s1 = 2.0 * p - prev.high
            val r2 = p + (prev.high - prev.low)
            val s2 = p - (prev.high - prev.low)
            val r3 = prev.high + 2.0 * (p - prev.low)
            val s3 = prev.low - 2.0 * (prev.high - p)
            val pos = when {
                latestClose > p -> "السعر أعلى نقطة الارتكاز (ميل إيجابي)"
                latestClose < p -> "السعر أسفل نقطة الارتكاز (ميل سلبي)"
                else -> "السعر عند نقطة الارتكاز تماماً"
            }
            PivotAnalysis(
                pivot = p, r1 = r1, r2 = r2, r3 = r3, s1 = s1, s2 = s2, s3 = s3,
                positionLabelAr = pos,
                explanationAr = "نقاط البيفوت الكلاسيكية (Pivot, R1–R3, S1–S3) تُحسب من الشمعة المكتملة السابقة لتحديد مناطق الارتداد والمقاومة."
            )
        } else {
            PivotAnalysis(
                pivot = null, r1 = null, r2 = null, r3 = null, s1 = null, s2 = null, s3 = null,
                positionLabelAr = "يتطلب شمعتين على الأقل",
                explanationAr = "نقاط البيفوت الكلاسيكية تُحسب من الشمعة المكتملة السابقة."
            )
        }

        // Chart signals (EMA20/50 crossovers)
        val signals = mutableListOf<ChartSignalPoint>()
        for (i in 1 until candles.size) {
            val p20 = s20[i - 1]
            val c20 = s20[i]
            val p50 = s50[i - 1]
            val c50 = s50[i]
            if (p20 != null && c20 != null && p50 != null && c50 != null) {
                if (p20 <= p50 && c20 > c50) {
                    signals += ChartSignalPoint(i, candles[i].low, true, "تقاطع EMA صاعد")
                } else if (p20 >= p50 && c20 < c50) {
                    signals += ChartSignalPoint(i, candles[i].high, false, "تقاطع EMA هابط")
                }
            }
        }

        // Composite score
        var score = 0
        var votes = 0
        when (ema.direction) {
            MarketDirection.BULLISH -> { score += 2; votes += 2 }
            MarketDirection.BEARISH -> { score -= 2; votes += 2 }
            MarketDirection.NEUTRAL -> votes += 1
            else -> Unit
        }
        when (macd.direction) {
            MarketDirection.BULLISH -> { score += 2; votes += 2 }
            MarketDirection.BEARISH -> { score -= 2; votes += 2 }
            MarketDirection.NEUTRAL -> votes += 1
            else -> Unit
        }
        if (rsiVal != null) {
            votes += 1
            if (rsiVal in 55.0..74.9) score += 1
            else if (rsiVal in 25.1..45.0) score -= 1
        }
        when (bollinger.direction) {
            MarketDirection.BULLISH -> { score += 1; votes += 1 }
            MarketDirection.BEARISH -> { score -= 1; votes += 1 }
            else -> Unit
        }

        val compDir: MarketDirection
        val compStrength: Int?
        val compSignal: String
        if (votes >= 2) {
            val norm = score.toDouble() / votes.toDouble()
            compStrength = min(100, max(15, (abs(norm) * 100.0).roundToInt()))
            when {
                norm >= 0.35 -> {
                    compDir = MarketDirection.BULLISH
                    compSignal = if (compStrength >= 70) "شراء قوي (زخم صاعد)" else "إيجابي / صاعد"
                }
                norm <= -0.35 -> {
                    compDir = MarketDirection.BEARISH
                    compSignal = if (compStrength >= 70) "بيع قوي (ضغط هابط)" else "سلبي / هابط"
                }
                else -> {
                    compDir = MarketDirection.NEUTRAL
                    compSignal = "حياد / تذبذب عرضي"
                }
            }
        } else {
            compDir = MarketDirection.UNCLEAR
            compStrength = null
            compSignal = "بيانات غير كافية"
        }

        return TechnicalIndicatorsReport(
            candleCount = candles.size,
            latestClose = latestClose,
            rsi = rsi,
            macd = macd,
            ema = ema,
            bollinger = bollinger,
            atr = atr,
            volume = volume,
            fibonacci = fibonacci,
            pivotPoints = pivotPoints,
            supportLevels = listOfNotNull(pivotPoints.s1, pivotPoints.s2, fibonacci.nearestSupport),
            resistanceLevels = listOfNotNull(pivotPoints.r1, pivotPoints.r2, fibonacci.nearestResistance),
            chartSignals = signals.takeLast(8),
            compositeDirection = compDir,
            compositeStrengthPercent = compStrength,
            compositeSignalAr = compSignal
        )
    }

    fun evaluateMultiTimeframe(seriesByTf: Map<ChartTimeframe, List<OhlcvCandle>>): MultiTimeframeReport {
        val rows = ChartTimeframe.entries.map { tf ->
            val candles = seriesByTf[tf].orEmpty()
            if (candles.size < 5) {
                MultiTimeframeRow(
                    timeframe = tf,
                    direction = MarketDirection.UNCLEAR,
                    directionLabelAr = "غير واضح",
                    strengthPercent = null,
                    strengthLabelAr = "—",
                    signalLabelAr = "بيانات غير كافية",
                    rsiValue = null
                )
            } else {
                val report = evaluate(candles)
                val dirLabel = when (report.compositeDirection) {
                    MarketDirection.BULLISH -> "صاعد"
                    MarketDirection.BEARISH -> "هابط"
                    MarketDirection.NEUTRAL -> "محايد"
                    MarketDirection.UNCLEAR -> "غير واضح"
                }
                val strLabel = report.compositeStrengthPercent?.let {
                    when {
                        it >= 70 -> "قوية ($it%)"
                        it >= 45 -> "متوسطة ($it%)"
                        else -> "ضعيفة ($it%)"
                    }
                } ?: "—"

                MultiTimeframeRow(
                    timeframe = tf,
                    direction = report.compositeDirection,
                    directionLabelAr = dirLabel,
                    strengthPercent = report.compositeStrengthPercent,
                    strengthLabelAr = strLabel,
                    signalLabelAr = report.compositeSignalAr,
                    rsiValue = report.rsi.value
                )
            }
        }

        val shortRows = rows.filter { it.timeframe in listOf(ChartTimeframe.M1, ChartTimeframe.M5, ChartTimeframe.M15, ChartTimeframe.M30) }
        val medRows = rows.filter { it.timeframe in listOf(ChartTimeframe.H1, ChartTimeframe.H4) }
        val longRows = rows.filter { it.timeframe in listOf(ChartTimeframe.D1, ChartTimeframe.W1) }

        return MultiTimeframeReport(
            rows = rows,
            shortTerm = summarizeGroup(shortRows, "المدى القصير (1m – 30m)"),
            mediumTerm = summarizeGroup(medRows, "المدى المتوسط (1H – 4H)"),
            overall = summarizeGroup(
                if (longRows.any { it.direction != MarketDirection.UNCLEAR }) longRows else rows,
                "الاتجاه العام (1D – 1W)"
            )
        )
    }

    private fun summarizeGroup(rows: List<MultiTimeframeRow>, groupNameAr: String): TrendSummaryGroup {
        val valid = rows.filter { it.direction != MarketDirection.UNCLEAR }
        if (valid.isEmpty()) {
            return TrendSummaryGroup(
                direction = MarketDirection.UNCLEAR,
                labelAr = "غير واضح",
                detailAr = "لا تتوفر بيانات كافية لحساب $groupNameAr حالياً."
            )
        }
        val bullish = valid.count { it.direction == MarketDirection.BULLISH }
        val bearish = valid.count { it.direction == MarketDirection.BEARISH }
        return when {
            bullish > bearish && bullish * 2 >= valid.size -> TrendSummaryGroup(
                direction = MarketDirection.BULLISH,
                labelAr = "صاعد",
                detailAr = "توافق صاعد في $bullish من أصل ${valid.size} فترات ضمن $groupNameAr."
            )
            bearish > bullish && bearish * 2 >= valid.size -> TrendSummaryGroup(
                direction = MarketDirection.BEARISH,
                labelAr = "هابط",
                detailAr = "ضغط هابط في $bearish من أصل ${valid.size} فترات ضمن $groupNameAr."
            )
            else -> TrendSummaryGroup(
                direction = MarketDirection.NEUTRAL,
                labelAr = "محايد / متباين",
                detailAr = "إشارات متباينة ضمن $groupNameAr (صاعد: $bullish · هابط: $bearish)."
            )
        }
    }
}

package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

data class ForecastMeta(
    val forecastTypeLabelAr: String = "",
    val signalStrengthScore: Int? = null,
    val confidencePercent: Int? = null,
    val invalidationPrice: Double? = null,
    val indicatorsUsed: List<String> = emptyList(),
    val reasonsAr: List<String> = emptyList(),
    val supports: List<Double> = emptyList(),
    val resistances: List<Double> = emptyList(),
    val evaluatedPrice: Double? = null,
    val evaluationNoteAr: String? = null
)

object ForecastNotesCodec {
    fun encode(meta: ForecastMeta): String {
        val obj = JSONObject()
        obj.put("typeAr", meta.forecastTypeLabelAr)
        meta.signalStrengthScore?.let { obj.put("score", it) }
        meta.confidencePercent?.let { obj.put("conf", it) }
        meta.invalidationPrice?.let { obj.put("inv", it) }
        obj.put("indicators", JSONArray(meta.indicatorsUsed.take(10)))
        obj.put("reasons", JSONArray(meta.reasonsAr.take(6)))
        obj.put("supports", JSONArray(meta.supports.take(3)))
        obj.put("resistances", JSONArray(meta.resistances.take(3)))
        meta.evaluatedPrice?.let { obj.put("evalPrice", it) }
        meta.evaluationNoteAr?.let { obj.put("evalNote", it) }
        return obj.toString()
    }

    fun decode(notes: String): ForecastMeta {
        return runCatching {
            val obj = JSONObject(notes)
            ForecastMeta(
                forecastTypeLabelAr = obj.optString("typeAr", ""),
                signalStrengthScore = if (obj.has("score")) obj.optInt("score") else null,
                confidencePercent = if (obj.has("conf")) obj.optInt("conf") else null,
                invalidationPrice = if (obj.has("inv")) obj.optDouble("inv").takeIf { !it.isNaN() } else null,
                indicatorsUsed = jsonArrayToStrings(obj.optJSONArray("indicators")),
                reasonsAr = jsonArrayToStrings(obj.optJSONArray("reasons")),
                supports = jsonArrayToDoubles(obj.optJSONArray("supports")),
                resistances = jsonArrayToDoubles(obj.optJSONArray("resistances")),
                evaluatedPrice = if (obj.has("evalPrice")) obj.optDouble("evalPrice").takeIf { !it.isNaN() } else null,
                evaluationNoteAr = obj.optString("evalNote", "").takeIf { it.isNotBlank() }
            )
        }.getOrElse {
            ForecastMeta(reasonsAr = listOf(notes).filter { it.isNotBlank() })
        }
    }

    private fun jsonArrayToStrings(arr: JSONArray?): List<String> {
        if (arr == null) return emptyList()
        return (0 until arr.length()).mapNotNull { arr.optString(it).takeIf { s -> s.isNotBlank() } }
    }

    private fun jsonArrayToDoubles(arr: JSONArray?): List<Double> {
        if (arr == null) return emptyList()
        return (0 until arr.length()).mapNotNull {
            val v = arr.optDouble(it, Double.NaN)
            if (v.isNaN()) null else v
        }
    }
}

data class ForecastEvaluationOutcome(
    val status: String, // HIT (صحيح), MISSED (غير صحيح), NEUTRAL (محايد), NOT_EVALUABLE (غير قابل للتقييم)
    val evaluatedPrice: Double?,
    val noteAr: String
)

data class TimeframeAccuracyStat(
    val timeframeLabel: String,
    val total: Int,
    val correct: Int,
    val incorrect: Int,
    val neutral: Int,
    val accuracyPercent: Double?
)

data class SignalTypeAccuracyStat(
    val signalTypeLabelAr: String,
    val total: Int,
    val correct: Int,
    val accuracyPercent: Double?
)

data class AnalysisAccuracyStats(
    val totalRecorded: Int,
    val evaluatedCount: Int,
    val pendingCount: Int,
    val notEvaluableCount: Int,
    val correctCount: Int,
    val incorrectCount: Int,
    val neutralCount: Int,
    val overallSuccessRate: Double?,
    val bullishAccuracy: Double?,
    val bearishAccuracy: Double?,
    val sidewaysAccuracy: Double?,
    val byTimeframe: List<TimeframeAccuracyStat>,
    val bestTimeframe: TimeframeAccuracyStat?,
    val bestSignalType: SignalTypeAccuracyStat?
)

enum class BacktestStrategy(val id: String, val labelAr: String) {
    EMA_CROSS("EMA_CROSS", "تقاطع المتوسطات (EMA 20/50)"),
    RSI_REVERSAL("RSI_REVERSAL", "ارتداد التشبع (RSI 14)"),
    MACD_MOMENTUM("MACD_MOMENTUM", "زخم وتقاطع MACD"),
    BOLLINGER_REVERSION("BOLLINGER_REVERSION", "ارتداد حدود بولينجر"),
    COMBINED_CONFLUENCE("COMBINED_CONFLUENCE", "توافق متعدد المؤشرات")
}

enum class BacktestDirectionFilter(val id: String, val labelAr: String) {
    ALL("ALL", "الكل (صعود وهبوط)"),
    BULLISH("BULLISH", "صعود فقط"),
    BEARISH("BEARISH", "هبوط فقط"),
    SIDEWAYS("SIDEWAYS", "جانبي فقط")
}

data class BacktestConfig(
    val strategy: BacktestStrategy = BacktestStrategy.EMA_CROSS,
    val directionFilter: BacktestDirectionFilter = BacktestDirectionFilter.ALL,
    val stopLossPercent: Double = 1.2,
    val takeProfitPercent: Double = 2.4,
    val maxHoldingBars: Int = 18
)

data class BacktestTrade(
    val id: Int,
    val direction: String, // BULLISH | BEARISH
    val entryTimeMillis: Long,
    val exitTimeMillis: Long,
    val entryPrice: Double,
    val exitPrice: Double,
    val returnPercent: Double,
    val outcome: String, // WIN | LOSS | BREAKEVEN
    val exitReasonAr: String
)

data class BacktestReport(
    val available: Boolean,
    val errorAr: String? = null,
    val totalBarsAnalyzed: Int = 0,
    val totalTrades: Int = 0,
    val wins: Int = 0,
    val losses: Int = 0,
    val winRatePercent: Double? = null,
    val lossRatePercent: Double? = null,
    val cumulativeReturnPercent: Double = 0.0,
    val maxDrawdownPercent: Double = 0.0,
    val profitFactor: Double? = null,
    val trades: List<BacktestTrade> = emptyList(),
    val equityCurve: List<Double> = emptyList(),
    val noLookaheadAuditAr: String = "خالي من التحيز المستقبلي: تُحسب المؤشرات من الشموع 0..i فقط، ويكون الدخول الافتراضي عند افتتاح الشمعة i+1، مع أولوية وقف الخسارة عند تحقق الهدف والوقف معاً."
)

data class RiskPlanResult(
    val valid: Boolean,
    val errorAr: String? = null,
    val riskLevelLabelAr: String = "غير محدد",
    val riskRewardRatio: Double? = null,
    val stopDistanceUsd: Double? = null,
    val targetDistanceUsd: Double? = null,
    val riskAmountUsd: Double? = null,
    val potentialRewardUsd: Double? = null,
    val explanationAr: String = ""
)

object BacktestAndAccuracyEngine {

    fun evaluateForecastAgainstPrice(
        record: ForecastRecordEntity,
        currentPriceUsd: Double?
    ): ForecastEvaluationOutcome {
        if (currentPriceUsd == null || currentPriceUsd <= 0.0 || record.entryPrice <= 0.0) {
            return ForecastEvaluationOutcome(
                status = "NOT_EVALUABLE",
                evaluatedPrice = null,
                noteAr = "تعذر التقييم لعدم توفر سعر سوقي فعلي مرجعي لحظة المراجعة."
            )
        }
        val meta = ForecastNotesCodec.decode(record.notes)
        val pctMove = ((currentPriceUsd - record.entryPrice) / record.entryPrice) * 100.0
        val neutralBand = 0.35

        if (record.direction == "UNCLEAR") {
            return ForecastEvaluationOutcome(
                status = "NOT_EVALUABLE",
                evaluatedPrice = currentPriceUsd,
                noteAr = "التوقع كان بحالة «غير واضح» وقت الصدور فلا يُحتسب ربحاً أو خسارة."
            )
        }

        if (record.direction == "NEUTRAL") {
            return if (abs(pctMove) <= 1.0) {
                ForecastEvaluationOutcome(
                    status = "HIT",
                    evaluatedPrice = currentPriceUsd,
                    noteAr = "بقي السعر ضمن النطاق الجانبي (تغير ${String.format(Locale.US, "%.2f", pctMove)}%)."
                )
            } else {
                ForecastEvaluationOutcome(
                    status = "MISSED",
                    evaluatedPrice = currentPriceUsd,
                    noteAr = "خرج السعر عن النطاق الجانبي المتوقع (تغير ${String.format(Locale.US, "%.2f", pctMove)}%)."
                )
            }
        }

        val inv = meta.invalidationPrice
        if (record.direction == "BULLISH") {
            if (inv != null && currentPriceUsd <= inv) {
                return ForecastEvaluationOutcome(
                    status = "MISSED",
                    evaluatedPrice = currentPriceUsd,
                    noteAr = "كسر السعر نقطة الإلغاء المسجلة (${String.format(Locale.US, "$%.2f", inv)})."
                )
            }
            if (pctMove >= neutralBand) {
                return ForecastEvaluationOutcome(
                    status = "HIT",
                    evaluatedPrice = currentPriceUsd,
                    noteAr = "تحرك السعر صعوداً وفق الاتجاه المتوقع (+${String.format(Locale.US, "%.2f", pctMove)}%)."
                )
            }
            if (pctMove <= -neutralBand) {
                return ForecastEvaluationOutcome(
                    status = "MISSED",
                    evaluatedPrice = currentPriceUsd,
                    noteAr = "تحرك السعر هبوطاً بعكس التوقع (${String.format(Locale.US, "%.2f", pctMove)}%)."
                )
            }
            return ForecastEvaluationOutcome(
                status = "NEUTRAL",
                evaluatedPrice = currentPriceUsd,
                noteAr = "حركة محدودة ضمن نطاق الحياد (${String.format(Locale.US, "%.2f", pctMove)}%)."
            )
        }

        // BEARISH
        if (inv != null && currentPriceUsd >= inv) {
            return ForecastEvaluationOutcome(
                status = "MISSED",
                evaluatedPrice = currentPriceUsd,
                noteAr = "تجاوز السعر نقطة الإلغاء المسجلة (${String.format(Locale.US, "$%.2f", inv)})."
            )
        }
        if (pctMove <= -neutralBand) {
            return ForecastEvaluationOutcome(
                status = "HIT",
                evaluatedPrice = currentPriceUsd,
                noteAr = "تحرك السعر هبوطاً وفق الاتجاه المتوقع (${String.format(Locale.US, "%.2f", pctMove)}%)."
            )
        }
        if (pctMove >= neutralBand) {
            return ForecastEvaluationOutcome(
                status = "MISSED",
                evaluatedPrice = currentPriceUsd,
                noteAr = "تحرك السعر صعوداً بعكس التوقع (+${String.format(Locale.US, "%.2f", pctMove)}%)."
            )
        }
        return ForecastEvaluationOutcome(
            status = "NEUTRAL",
            evaluatedPrice = currentPriceUsd,
            noteAr = "حركة محدودة ضمن نطاق الحياد (${String.format(Locale.US, "%.2f", pctMove)}%)."
        )
    }

    fun computeAnalysisAccuracyStats(records: List<ForecastRecordEntity>): AnalysisAccuracyStats {
        var pending = 0
        var notEvaluable = 0
        var correct = 0
        var incorrect = 0
        var neutral = 0

        var bullDec = 0
        var bullHit = 0
        var bearDec = 0
        var bearHit = 0
        var sideDec = 0
        var sideHit = 0

        val tfMap = LinkedHashMap<String, IntArray>() // [total, correct, incorrect, neutral]
        val sigMap = LinkedHashMap<String, IntArray>() // [decisiveTotal, correct]

        for (rec in records) {
            when (rec.status) {
                "ACTIVE" -> {
                    pending++
                    continue
                }
                "NOT_EVALUABLE", "EXPIRED" -> {
                    notEvaluable++
                    continue
                }
            }

            val tfArr = tfMap.getOrPut(rec.timeframeLabel) { IntArray(4) }
            tfArr[0]++

            when (rec.status) {
                "HIT" -> {
                    correct++
                    tfArr[1]++
                }
                "MISSED" -> {
                    incorrect++
                    tfArr[2]++
                }
                else -> {
                    neutral++
                    tfArr[3]++
                }
            }

            if (rec.status == "HIT" || rec.status == "MISSED") {
                val isHit = rec.status == "HIT"
                when (rec.direction) {
                    "BULLISH" -> {
                        bullDec++
                        if (isHit) bullHit++
                    }
                    "BEARISH" -> {
                        bearDec++
                        if (isHit) bearHit++
                    }
                    "NEUTRAL" -> {
                        sideDec++
                        if (isHit) sideHit++
                    }
                }
                val meta = ForecastNotesCodec.decode(rec.notes)
                val sigLabel = meta.forecastTypeLabelAr.ifBlank { rec.direction }
                val sigArr = sigMap.getOrPut(sigLabel) { IntArray(2) }
                sigArr[0]++
                if (isHit) sigArr[1]++
            }
        }

        val decisive = correct + incorrect
        val overallSuccess = if (decisive > 0) (correct.toDouble() / decisive) * 100.0 else null

        val byTf = tfMap.entries.map { (label, arr) ->
            val dec = arr[1] + arr[2]
            TimeframeAccuracyStat(
                timeframeLabel = label,
                total = arr[0],
                correct = arr[1],
                incorrect = arr[2],
                neutral = arr[3],
                accuracyPercent = if (dec > 0) (arr[1].toDouble() / dec) * 100.0 else null
            )
        }

        val bestTf = byTf.filter { it.accuracyPercent != null }
            .maxWithOrNull(compareBy<TimeframeAccuracyStat> { it.accuracyPercent }.thenBy { it.correct })

        val bestSig = sigMap.entries.map { (label, arr) ->
            SignalTypeAccuracyStat(
                signalTypeLabelAr = label,
                total = arr[0],
                correct = arr[1],
                accuracyPercent = if (arr[0] > 0) (arr[1].toDouble() / arr[0]) * 100.0 else null
            )
        }.filter { it.accuracyPercent != null }
            .maxWithOrNull(compareBy<SignalTypeAccuracyStat> { it.accuracyPercent }.thenBy { it.correct })

        return AnalysisAccuracyStats(
            totalRecorded = records.size,
            evaluatedCount = correct + incorrect + neutral,
            pendingCount = pending,
            notEvaluableCount = notEvaluable,
            correctCount = correct,
            incorrectCount = incorrect,
            neutralCount = neutral,
            overallSuccessRate = overallSuccess,
            bullishAccuracy = if (bullDec > 0) (bullHit.toDouble() / bullDec) * 100.0 else null,
            bearishAccuracy = if (bearDec > 0) (bearHit.toDouble() / bearDec) * 100.0 else null,
            sidewaysAccuracy = if (sideDec > 0) (sideHit.toDouble() / sideDec) * 100.0 else null,
            byTimeframe = byTf,
            bestTimeframe = bestTf,
            bestSignalType = bestSig
        )
    }

    /**
     * Strictly causal historical strategy backtest (Zero Lookahead Bias).
     * Indicators at bar i only read bars 0..i; virtual entries execute at bar i+1 open.
     */
    fun runStrategyBacktest(
        candles: List<OhlcvCandle>,
        config: BacktestConfig
    ): BacktestReport {
        if (candles.size < 65) {
            return BacktestReport(
                available = false,
                errorAr = "يتطلب اختبار الاستراتيجية ما لا يقل عن 65 شمعة تاريخية فعلية لإنتاج نتائج موثوقة."
            )
        }

        val closes = candles.map { it.close }
        val ema12 = emaSeries(closes, 12)
        val ema20 = emaSeries(closes, 20)
        val ema26 = emaSeries(closes, 26)
        val ema50 = emaSeries(closes, 50)
        val rsi14 = rsiSeries(closes, 14)

        val macdLine = DoubleArray(closes.size) { Double.NaN }
        for (i in closes.indices) {
            if (!ema12[i].isNaN() && !ema26[i].isNaN()) {
                macdLine[i] = ema12[i] - ema26[i]
            }
        }
        val macdSignal = emaSeriesSkippingNaN(macdLine, 9)

        val slFrac = max(0.2, min(15.0, config.stopLossPercent)) / 100.0
        val tpFrac = max(0.3, min(30.0, config.takeProfitPercent)) / 100.0
        val maxHold = max(2, min(100, config.maxHoldingBars))

        val trades = mutableListOf<BacktestTrade>()
        val equityCurve = mutableListOf(100.0)
        var equity = 100.0
        var peak = 100.0
        var maxDd = 0.0

        var i = 52
        while (i < candles.size - 2) {
            val prevE20 = ema20[i - 1]
            val curE20 = ema20[i]
            val prevE50 = ema50[i - 1]
            val curE50 = ema50[i]
            val prevRsi = rsi14[i - 1]
            val curRsi = rsi14[i]
            val prevMacd = macdLine[i - 1]
            val curMacd = macdLine[i]
            val prevSig = macdSignal[i - 1]
            val curSig = macdSignal[i]

            var rawSignal: String? = null
            when (config.strategy) {
                BacktestStrategy.EMA_CROSS -> {
                    if (!prevE20.isNaN() && !curE20.isNaN() && !prevE50.isNaN() && !curE50.isNaN()) {
                        if (prevE20 <= prevE50 && curE20 > curE50) rawSignal = "BULLISH"
                        else if (prevE20 >= prevE50 && curE20 < curE50) rawSignal = "BEARISH"
                    }
                }
                BacktestStrategy.RSI_REVERSAL -> {
                    if (!prevRsi.isNaN() && !curRsi.isNaN()) {
                        if (prevRsi < 32.0 && curRsi >= 32.0) rawSignal = "BULLISH"
                        else if (prevRsi > 68.0 && curRsi <= 68.0) rawSignal = "BEARISH"
                    }
                }
                BacktestStrategy.MACD_MOMENTUM -> {
                    if (!prevMacd.isNaN() && !curMacd.isNaN() && !prevSig.isNaN() && !curSig.isNaN()) {
                        if (prevMacd <= prevSig && curMacd > curSig) rawSignal = "BULLISH"
                        else if (prevMacd >= prevSig && curMacd < curSig) rawSignal = "BEARISH"
                    }
                }
                BacktestStrategy.BOLLINGER_REVERSION -> {
                    if (i >= 20) {
                        val slice = closes.subList(i - 19, i + 1)
                        val mean = slice.average()
                        val std = sqrt(slice.map { (it - mean) * (it - mean) }.average())
                        val lower = mean - 2.0 * std
                        val upper = mean + 2.0 * std
                        if (candles[i - 1].close < lower && candles[i].close >= lower) rawSignal = "BULLISH"
                        else if (candles[i - 1].close > upper && candles[i].close <= upper) rawSignal = "BEARISH"
                    }
                }
                BacktestStrategy.COMBINED_CONFLUENCE -> {
                    if (!curE20.isNaN() && !curE50.isNaN() && !curRsi.isNaN() && !curMacd.isNaN() && !curSig.isNaN()) {
                        if (curE20 > curE50 && curRsi in 45.0..66.0 && curMacd > curSig && prevMacd <= prevSig) {
                            rawSignal = "BULLISH"
                        } else if (curE20 < curE50 && curRsi in 34.0..55.0 && curMacd < curSig && prevMacd >= prevSig) {
                            rawSignal = "BEARISH"
                        }
                    }
                }
            }

            if (rawSignal == null) {
                i++
                continue
            }

            val isSideways = !curE20.isNaN() && !curE50.isNaN() &&
                abs(curE20 - curE50) / max(1.0, curE50) < 0.004
            val allowed = when (config.directionFilter) {
                BacktestDirectionFilter.ALL -> true
                BacktestDirectionFilter.BULLISH -> rawSignal == "BULLISH"
                BacktestDirectionFilter.BEARISH -> rawSignal == "BEARISH"
                BacktestDirectionFilter.SIDEWAYS -> isSideways
            }
            if (!allowed) {
                i++
                continue
            }

            // Strictly causal entry at NEXT bar open (i + 1)
            val entryIdx = i + 1
            val entryBar = candles[entryIdx]
            val entryPrice = if (entryBar.open > 0.0) entryBar.open else entryBar.close
            val slPrice = if (rawSignal == "BULLISH") entryPrice * (1.0 - slFrac) else entryPrice * (1.0 + slFrac)
            val tpPrice = if (rawSignal == "BULLISH") entryPrice * (1.0 + tpFrac) else entryPrice * (1.0 - tpFrac)

            var exitIdx = min(candles.size - 1, entryIdx + maxHold)
            var exitPrice = candles[exitIdx].close
            var exitReason = "انتهاء مدة الاحتفاظ"

            for (j in entryIdx..min(candles.size - 1, entryIdx + maxHold)) {
                val bar = candles[j]
                val hitSl = if (rawSignal == "BULLISH") bar.low <= slPrice else bar.high >= slPrice
                val hitTp = if (rawSignal == "BULLISH") bar.high >= tpPrice else bar.low <= tpPrice
                if (hitSl) {
                    exitIdx = j
                    exitPrice = slPrice
                    exitReason = "وقف الخسارة الافتراضي"
                    break
                }
                if (hitTp) {
                    exitIdx = j
                    exitPrice = tpPrice
                    exitReason = "الهدف الافتراضي"
                    break
                }
            }

            val retPct = if (rawSignal == "BULLISH") {
                ((exitPrice - entryPrice) / entryPrice) * 100.0
            } else {
                ((entryPrice - exitPrice) / entryPrice) * 100.0
            }

            val outcome = when {
                retPct > 0.05 -> "WIN"
                retPct < -0.05 -> "LOSS"
                else -> "BREAKEVEN"
            }

            equity *= (1.0 + retPct / 100.0)
            if (equity > peak) peak = equity
            val dd = if (peak > 0.0) ((peak - equity) / peak) * 100.0 else 0.0
            if (dd > maxDd) maxDd = dd
            equityCurve += equity

            trades += BacktestTrade(
                id = trades.size + 1,
                direction = rawSignal,
                entryTimeMillis = entryBar.timestampMillis,
                exitTimeMillis = candles[exitIdx].timestampMillis,
                entryPrice = entryPrice,
                exitPrice = exitPrice,
                returnPercent = retPct,
                outcome = outcome,
                exitReasonAr = exitReason
            )

            i = exitIdx + 1
        }

        val wins = trades.count { it.outcome == "WIN" }
        val losses = trades.count { it.outcome == "LOSS" }
        val dec = wins + losses
        val grossWin = trades.filter { it.returnPercent > 0.0 }.sumOf { it.returnPercent }
        val grossLoss = abs(trades.filter { it.returnPercent < 0.0 }.sumOf { it.returnPercent })

        return BacktestReport(
            available = true,
            totalBarsAnalyzed = candles.size,
            totalTrades = trades.size,
            wins = wins,
            losses = losses,
            winRatePercent = if (dec > 0) (wins.toDouble() / dec) * 100.0 else null,
            lossRatePercent = if (dec > 0) (losses.toDouble() / dec) * 100.0 else null,
            cumulativeReturnPercent = equity - 100.0,
            maxDrawdownPercent = maxDd,
            profitFactor = if (grossLoss > 0.0) grossWin / grossLoss else null,
            trades = trades,
            equityCurve = equityCurve
        )
    }

    fun computeRiskPlan(
        capitalUsd: Double,
        riskPercent: Double,
        isBullish: Boolean,
        entryPrice: Double,
        stopLossPrice: Double,
        takeProfitPrice: Double
    ): RiskPlanResult {
        if (entryPrice <= 0.0 || stopLossPrice <= 0.0 || takeProfitPrice <= 0.0) {
            return RiskPlanResult(false, "أدخل سعر الدخول ووقف الخسارة والهدف الافتراضي بقيم موجبة.")
        }
        val stopDist = if (isBullish) entryPrice - stopLossPrice else stopLossPrice - entryPrice
        val targetDist = if (isBullish) takeProfitPrice - entryPrice else entryPrice - takeProfitPrice
        if (stopDist <= 0.0) {
            return RiskPlanResult(
                false,
                if (isBullish) "في السيناريو الصاعد يجب أن يكون وقف الخسارة أقل من سعر الدخول."
                else "في السيناريو الهابط يجب أن يكون وقف الخسارة أعلى من سعر الدخول."
            )
        }
        if (targetDist <= 0.0) {
            return RiskPlanResult(
                false,
                if (isBullish) "في السيناريو الصاعد يجب أن يكون الهدف أعلى من سعر الدخول."
                else "في السيناريو الهابط يجب أن يكون الهدف أقل من سعر الدخول."
            )
        }

        val rr = targetDist / stopDist
        val safeRiskPct = max(0.1, min(100.0, riskPercent))
        val riskAmt = if (capitalUsd > 0.0) capitalUsd * (safeRiskPct / 100.0) else null
        val rewardAmt = riskAmt?.let { it * rr }
        val levelAr = when {
            safeRiskPct > 3.0 || rr < 1.0 -> "مرتفع"
            safeRiskPct <= 1.5 && rr >= 2.0 -> "منخفض"
            else -> "متوسط"
        }

        return RiskPlanResult(
            valid = true,
            riskLevelLabelAr = levelAr,
            riskRewardRatio = rr,
            stopDistanceUsd = stopDist,
            targetDistanceUsd = targetDist,
            riskAmountUsd = riskAmt,
            potentialRewardUsd = rewardAmt,
            explanationAr = "نسبة المخاطرة إلى العائد 1:${String.format(Locale.US, "%.2f", rr)} بمسافة وقف ${String.format(Locale.US, "$%.2f", stopDist)} مقابل هدف ${String.format(Locale.US, "$%.2f", targetDist)} (أداة تخطيط احتمالية بدون تنفيذ تلقائي)."
        )
    }

    private fun emaSeries(values: List<Double>, period: Int): DoubleArray {
        val out = DoubleArray(values.size) { Double.NaN }
        if (values.size < period) return out
        var sum = 0.0
        for (i in 0 until period) sum += values[i]
        var prev = sum / period
        out[period - 1] = prev
        val k = 2.0 / (period + 1.0)
        for (i in period until values.size) {
            prev = (values[i] - prev) * k + prev
            out[i] = prev
        }
        return out
    }

    private fun emaSeriesSkippingNaN(values: DoubleArray, period: Int): DoubleArray {
        val out = DoubleArray(values.size) { Double.NaN }
        val validIdx = values.indices.filter { !values[it].isNaN() }
        if (validIdx.size < period) return out
        var sum = 0.0
        for (k in 0 until period) sum += values[validIdx[k]]
        var prev = sum / period
        out[validIdx[period - 1]] = prev
        val mult = 2.0 / (period + 1.0)
        for (k in period until validIdx.size) {
            val idx = validIdx[k]
            prev = (values[idx] - prev) * mult + prev
            out[idx] = prev
        }
        return out
    }

    private fun rsiSeries(values: List<Double>, period: Int): DoubleArray {
        val out = DoubleArray(values.size) { Double.NaN }
        if (values.size <= period) return out
        var gains = 0.0
        var losses = 0.0
        for (i in 1..period) {
            val d = values[i] - values[i - 1]
            if (d > 0) gains += d else losses += -d
        }
        var avgGain = gains / period
        var avgLoss = losses / period
        out[period] = if (avgLoss == 0.0) 100.0 else 100.0 - (100.0 / (1.0 + avgGain / avgLoss))
        for (i in (period + 1) until values.size) {
            val d = values[i] - values[i - 1]
            val g = if (d > 0) d else 0.0
            val l = if (d < 0) -d else 0.0
            avgGain = (avgGain * (period - 1) + g) / period
            avgLoss = (avgLoss * (period - 1) + l) / period
            out[i] = if (avgLoss == 0.0) 100.0 else 100.0 - (100.0 / (1.0 + avgGain / avgLoss))
        }
        return out
    }
}

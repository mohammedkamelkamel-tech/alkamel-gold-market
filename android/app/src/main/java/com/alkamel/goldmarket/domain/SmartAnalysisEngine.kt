package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.MacroGoldImpact
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import com.alkamel.goldmarket.data.remote.RemoteMacroSignalsResult
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class ForecastHorizon(
    val labelAr: String,
    val hintAr: String,
    val primaryTimeframe: ChartTimeframe
) {
    SHORT("قصير المدى", "24 – 72 ساعة (1H)", ChartTimeframe.H1),
    MEDIUM("متوسط المدى", "أسبوع – أسبوعان (4H)", ChartTimeframe.H4),
    LONG("المدى العام", "شهر فأكثر (1D)", ChartTimeframe.D1)
}

enum class SmartForecastType(val labelAr: String) {
    STRONG_BULLISH("صعود قوي"),
    MODERATE_BULLISH("صعود متوسط"),
    WEAK_BULLISH("صعود ضعيف"),
    STRONG_BEARISH("هبوط قوي"),
    MODERATE_BEARISH("هبوط متوسط"),
    WEAK_BEARISH("ميل هابط خفيف"),
    SIDEWAYS("استقرار ضمن نطاق محدود"),
    WAIT("انتظار ومراقبة"),
    UNCLEAR("بانتظار وضوح السوق")
}

enum class RiskLevel(val labelAr: String) {
    LOW("مخاطرة منخفضة نسبياً"),
    MEDIUM("مخاطرة متوسطة"),
    HIGH("مخاطرة مرتفعة")
}

data class WeightedPillar(
    val titleAr: String,
    val weightPercent: Int,
    val earnedPoints: Int,
    val directionalBias: Double,
    val dataAvailable: Boolean,
    val summaryAr: String
)

data class EvidenceRow(
    val nameAr: String,
    val readingAr: String
)

data class SmartAnalysisReport(
    val horizon: ForecastHorizon,
    val currentPriceUsd: Double?,
    val totalScore100: Int,
    val strengthTierLabelAr: String,
    val forecastType: SmartForecastType,
    val overallDirection: MarketDirection,
    val overallDirectionLabelAr: String,
    val confidencePercent: Int,
    val dataCompletenessPercent: Int,
    val strongForecastBlocked: Boolean,
    val strongForecastBlockedReasonAr: String?,
    val conflictDetected: Boolean,
    val pillars: List<WeightedPillar>,
    val reasonsAr: List<String>,
    val supportingIndicators: List<EvidenceRow>,
    val opposingIndicators: List<EvidenceRow>,
    val riskLevel: RiskLevel,
    val riskReasonAr: String,
    val invalidationPriceUsd: Double?,
    val invalidationExplanationAr: String,
    val expectedRangeMinUsd: Double?,
    val expectedRangeMaxUsd: Double?,
    val alternativeScenarioAr: String,
    val disclaimerAr: String,
    val supportResistance: SupportResistanceReport,
    val practicalOutlook: PracticalMarketOutlook
)

enum class LocalSupplyDemand(val labelAr: String) {
    HIGH("طلب مرتفع"),
    BALANCED("متوازن"),
    WEAK("طلب محدود")
}

enum class LocalEconomicState(val labelAr: String) {
    PRESSURED("ضغط سيولة"),
    STABLE("استقرار حذر"),
    IMPROVING("تحسن نسبي")
}

data class SanaaKaratRange(
    val karat: Int,
    val currentRefYer: Double,
    val isConfirmed: Boolean,
    val minYer: Double,
    val maxYer: Double,
    val minWithMakingYer: Double,
    val maxWithMakingYer: Double
)

data class SanaaFactorRow(
    val titleAr: String,
    val valueAr: String,
    val impactAr: String,
    val direction: MarketDirection
)

data class SanaaLocalForecastReport(
    val available: Boolean,
    val outcomeLabelAr: String,
    val direction: MarketDirection,
    val confidencePercent: Int,
    val timeframeLabelAr: String,
    val factors: List<SanaaFactorRow>,
    val reasonsAr: List<String>,
    val karatRanges: List<SanaaKaratRange>,
    val alternativeScenarioAr: String,
    val missingNoticeAr: String?,
    val disclaimerAr: String,
    val practicalOutlook: PracticalMarketOutlook
)

object SmartAnalysisEngine {

    const val PROBABILISTIC_DISCLAIMER_AR =
        "تنبيه مهم: هذا التحليل والتوقع احتمالي مبني على البيانات الحقيقية المتاحة فقط، وليس ضماناً لحركة السوق المستقبلية."

    private fun fmtUsd(v: Double): String = String.format(Locale.US, "$%,.2f", v)
    private fun fmtYer(v: Double): String = "${String.format(Locale.US, "%,d", v.roundToInt())} ر.ي"
    private fun dirNum(d: MarketDirection): Double = when (d) {
        MarketDirection.BULLISH -> 1.0
        MarketDirection.BEARISH -> -1.0
        else -> 0.0
    }

    fun classifyStrengthTier(score: Int): String = when {
        score >= 85 -> "قوية جدًا (85–100)"
        score >= 70 -> "قوية (70–84)"
        score >= 55 -> "متوسطة (55–69)"
        score >= 40 -> "غير واضحة (40–54)"
        else -> "ضعيفة (0–39)"
    }

    fun evaluateGlobal(
        candles: List<OhlcvCandle>,
        hasReliableVolume: Boolean,
        mtfCandles: Map<ChartTimeframe, List<OhlcvCandle>>,
        macro: RemoteMacroSignalsResult?,
        horizon: ForecastHorizon
    ): SmartAnalysisReport {
        val indicators = TechnicalIndicatorsEngine.evaluate(candles, hasReliableVolume)
        val sr = SupportResistanceEngine.compute(candles, indicators)
        val mtfReport = if (mtfCandles.values.any { it.isNotEmpty() }) {
            TechnicalIndicatorsEngine.evaluateMultiTimeframe(mtfCandles)
        } else null

        val currentPrice = indicators.latestClose
        val candleCount = candles.size
        val rawEvidence = mutableListOf<Triple<String, String, Double>>()

        // Pillar 1: Technical Analysis (40%)
        val taAvailable = candleCount >= 20 && currentPrice != null
        indicators.rsi.value?.let { v ->
            val b = when {
                v in 55.0..72.0 -> 1.0
                v in 28.0..45.0 -> -1.0
                v < 28.0 -> 0.6
                v > 72.0 -> -0.6
                else -> 0.0
            }
            rawEvidence += Triple("RSI (14)", "${String.format(Locale.US, "%.1f", v)} · ${indicators.rsi.stateLabelAr}", b)
        }
        if (indicators.macd.macdLine != null) {
            rawEvidence += Triple("MACD (12,26,9)", indicators.macd.crossoverLabelAr, dirNum(indicators.macd.direction))
        }
        if (indicators.ema.ema20 != null) {
            rawEvidence += Triple("EMA (20/50/100/200)", indicators.ema.signalLabelAr, dirNum(indicators.ema.direction))
        }
        if (indicators.bollinger.middle != null) {
            rawEvidence += Triple("Bollinger Bands", indicators.bollinger.volatilityLabelAr, dirNum(indicators.bollinger.direction))
        }

        var taBias = 0.0
        var taConflictRatio = 0.0
        var taPoints = 0
        if (taAvailable && rawEvidence.isNotEmpty()) {
            val pos = rawEvidence.filter { it.third > 0.2 }.sumOf { it.third }
            val neg = rawEvidence.filter { it.third < -0.2 }.sumOf { abs(it.third) }
            taBias = ((pos - neg) / max(rawEvidence.size * 0.85, 1.0)).coerceIn(-1.0, 1.0)
            val mx = max(pos, neg)
            taConflictRatio = if (mx > 0.0) min(pos, neg) / mx else 0.0
            val depth = (candleCount / 50.0).coerceIn(0.55, 1.0)
            taPoints = (((0.35 + 0.65 * abs(taBias)) * 40.0 * depth) * (1.0 - taConflictRatio * 0.35)).roundToInt().coerceIn(8, 40)
        }

        val taPillar = WeightedPillar(
            titleAr = "التحليل الفني (40%)",
            weightPercent = 40,
            earnedPoints = taPoints,
            directionalBias = taBias,
            dataAvailable = taAvailable,
            summaryAr = if (taAvailable) "تقييم ${rawEvidence.size} مؤشرات على $candleCount شمعة (${indicators.compositeSignalAr})."
            else "الشموع الحالية غير كافية لإتمام التحليل الفني."
        )

        // Pillar 2: Multi-Timeframe Trend (25%)
        val validMtfCount = mtfCandles.values.count { it.size >= 14 }
        val mtfAvailable = validMtfCount >= 4 && mtfReport != null
        var mtfBias = 0.0
        var mtfPoints = 0
        if (mtfAvailable && mtfReport != null) {
            val wS = when (horizon) { ForecastHorizon.SHORT -> 0.5; ForecastHorizon.MEDIUM -> 0.25; ForecastHorizon.LONG -> 0.15 }
            val wM = when (horizon) { ForecastHorizon.SHORT -> 0.3; ForecastHorizon.MEDIUM -> 0.5; ForecastHorizon.LONG -> 0.3 }
            val wL = when (horizon) { ForecastHorizon.SHORT -> 0.2; ForecastHorizon.MEDIUM -> 0.25; ForecastHorizon.LONG -> 0.55 }
            mtfBias = (dirNum(mtfReport.shortTerm.direction) * wS + dirNum(mtfReport.mediumTerm.direction) * wM + dirNum(mtfReport.overall.direction) * wL).coerceIn(-1.0, 1.0)
            val aligned = mtfReport.rows.count { r ->
                when {
                    mtfBias >= 0.15 -> r.direction == MarketDirection.BULLISH
                    mtfBias <= -0.15 -> r.direction == MarketDirection.BEARISH
                    else -> r.direction == MarketDirection.NEUTRAL
                }
            }
            val ratio = aligned.toDouble() / max(mtfReport.rows.size, 1)
            mtfPoints = ((0.28 + 0.72 * ratio) * 25.0).roundToInt().coerceIn(5, 25)
            rawEvidence += Triple(
                "التحليل متعدد الفترات",
                "قصير: ${mtfReport.shortTerm.labelAr} · متوسط: ${mtfReport.mediumTerm.labelAr} · عام: ${mtfReport.overall.labelAr}",
                mtfBias
            )
        }

        val mtfPillar = WeightedPillar(
            titleAr = "الاتجاه متعدد الفترات (25%)",
            weightPercent = 25,
            earnedPoints = mtfPoints,
            directionalBias = mtfBias,
            dataAvailable = mtfAvailable,
            summaryAr = if (mtfAvailable) "رصد $validMtfCount من 8 أطر زمنية؛ العام: ${mtfReport!!.overall.labelAr}."
            else "بيانات الفترات المتعددة غير مكتملة حالياً."
        )

        // Pillar 3: News & Economic Data (20%)
        val macroAvailable = macro != null && macro.available && (macro.drivers.isNotEmpty() || macro.headlines.isNotEmpty())
        var macroBias = 0.0
        var macroPoints = 0
        if (macroAvailable && macro != null) {
            var sSum = 0.0
            var wSum = 0.0
            macro.drivers.forEach { d ->
                val b = when (d.goldImpact) { MacroGoldImpact.BULLISH -> 1.0; MacroGoldImpact.BEARISH -> -1.0; else -> 0.0 }
                sSum += b * 2.0
                wSum += 2.0
                rawEvidence += Triple(d.labelAr, "${String.format(Locale.US, "%.2f", d.value)} (${String.format(Locale.US, "%+.2f%%", d.changePercent)})", b * 0.85)
            }
            val activeH = macro.headlines.filter { it.goldImpact != MacroGoldImpact.NEUTRAL }
            if (activeH.isNotEmpty()) {
                val hBull = activeH.count { it.goldImpact == MacroGoldImpact.BULLISH }
                val hBear = activeH.count { it.goldImpact == MacroGoldImpact.BEARISH }
                val net = (hBull - hBear).toDouble() / activeH.size
                sSum += net * 1.4
                wSum += 1.4
                rawEvidence += Triple("أخبار الذهب الاقتصادية", "$hBull داعم للصعود مقابل $hBear ضاغط للهبوط", net * 0.7)
            }
            macroBias = if (wSum > 0.0) (sSum / wSum).coerceIn(-1.0, 1.0) else 0.0
            val cov = (macro.drivers.size * 0.35 + min(macro.headlines.size, 6) * 0.05).coerceIn(0.35, 1.0)
            macroPoints = ((0.35 + 0.65 * abs(macroBias)) * 20.0 * cov).roundToInt().coerceIn(5, 20)
        }

        val macroPillar = WeightedPillar(
            titleAr = "الأخبار والبيانات الاقتصادية (20%)",
            weightPercent = 20,
            earnedPoints = macroPoints,
            directionalBias = macroBias,
            dataAvailable = macroAvailable,
            summaryAr = if (macroAvailable) "تم تحليل ${macro!!.drivers.size} مؤشرات اقتصادية و${macro.headlines.size} أخبار حية."
            else "تعذر جلب الأخبار والبيانات الاقتصادية (تم احتساب 0/20 بشفافية)."
        )

        // Pillar 4: Support & Resistance (15%)
        val srAvailable = sr.available && currentPrice != null
        var srBias = 0.0
        var srPoints = 0
        if (srAvailable && currentPrice != null) {
            val s1 = sr.nearestSupport
            val r1 = sr.nearestResistance
            if (s1 != null && r1 != null) {
                val dS = max(currentPrice - s1.price, 0.01)
                val dR = max(r1.price - currentPrice, 0.01)
                srBias = ((dR - dS) / (dR + dS)).coerceIn(-1.0, 1.0)
                srPoints = ((0.45 + 0.55 * abs(srBias)) * 15.0).roundToInt().coerceIn(5, 15)
            } else {
                srPoints = 9
            }
        }

        val srPillar = WeightedPillar(
            titleAr = "الدعم والمقاومة (15%)",
            weightPercent = 15,
            earnedPoints = srPoints,
            directionalBias = srBias,
            dataAvailable = srAvailable,
            summaryAr = sr.pricePositionSummaryAr
        )

        val pillars = listOf(taPillar, mtfPillar, macroPillar, srPillar)
        val completeness = pillars.sumOf { if (it.dataAvailable) it.weightPercent else 0 }
        val weightedBias = if (completeness > 0) {
            pillars.sumOf { if (it.dataAvailable) it.directionalBias * (it.weightPercent / 100.0) else 0.0 } / (completeness / 100.0)
        } else 0.0

        val bullCount = rawEvidence.count { it.third > 0.2 }
        val bearCount = rawEvidence.count { it.third < -0.2 }
        val conflict = (taAvailable && mtfAvailable && ((taBias >= 0.28 && mtfBias <= -0.28) || (taBias <= -0.28 && mtfBias >= 0.28))) ||
            (bullCount >= 2 && bearCount >= 2 && abs(bullCount - bearCount) <= 1) ||
            taConflictRatio >= 0.62

        val insufficient = candleCount < 35 || completeness < 75 || !taAvailable
        var effectiveScore = pillars.sumOf { it.earnedPoints }.coerceIn(0, 100)
        var blocked = false
        var blockedReason: String? = null
        if (insufficient && effectiveScore >= 70) {
            effectiveScore = 64
            blocked = true
            blockedReason = "تم منع إصدار توقع قوي تلقائياً بسبب نقص اكتمال البيانات ($completeness%)."
        }
        if (conflict && effectiveScore >= 68) effectiveScore = 56

        val (forecastType, overallDir) = when {
            !taAvailable || completeness < 40 -> {
                effectiveScore = min(effectiveScore, 44)
                SmartForecastType.UNCLEAR to MarketDirection.UNCLEAR
            }
            conflict && abs(weightedBias) < 0.34 -> SmartForecastType.WAIT to MarketDirection.NEUTRAL
            abs(weightedBias) < 0.14 -> (if (effectiveScore >= 45) SmartForecastType.SIDEWAYS else SmartForecastType.UNCLEAR) to
                (if (effectiveScore >= 45) MarketDirection.NEUTRAL else MarketDirection.UNCLEAR)
            weightedBias > 0.0 -> {
                val ft = when {
                    effectiveScore >= 70 && !insufficient && weightedBias >= 0.42 -> SmartForecastType.STRONG_BULLISH
                    effectiveScore >= 55 && weightedBias >= 0.24 -> SmartForecastType.MODERATE_BULLISH
                    else -> SmartForecastType.WEAK_BULLISH
                }
                ft to MarketDirection.BULLISH
            }
            else -> {
                val ft = when {
                    effectiveScore >= 70 && !insufficient && weightedBias <= -0.42 -> SmartForecastType.STRONG_BEARISH
                    effectiveScore >= 55 && weightedBias <= -0.24 -> SmartForecastType.MODERATE_BEARISH
                    else -> SmartForecastType.WEAK_BEARISH
                }
                ft to MarketDirection.BEARISH
            }
        }

        val targetSign = dirNum(overallDir)
        val supporting = mutableListOf<EvidenceRow>()
        val opposing = mutableListOf<EvidenceRow>()
        rawEvidence.forEach { (name, reading, b) ->
            if (targetSign == 0.0) {
                if (abs(b) < 0.2) supporting += EvidenceRow(name, reading) else opposing += EvidenceRow(name, reading)
            } else if (b * targetSign > 0.18) {
                supporting += EvidenceRow(name, reading)
            } else if (b * targetSign < -0.18) {
                opposing += EvidenceRow(name, reading)
            }
        }

        var confidence = (effectiveScore * 0.65 + completeness * 0.35 - (if (conflict) 14 else 0) - (if (insufficient) 10 else 0))
            .roundToInt().coerceIn(15, 89)
        if (forecastType == SmartForecastType.UNCLEAR) confidence = min(confidence, 38)
        if (forecastType == SmartForecastType.WAIT) confidence = min(confidence, 52)

        val atrPct = indicators.atr.percentOfPrice ?: 0.5
        val atrUsd = indicators.atr.valueUsd ?: ((currentPrice ?: 2000.0) * 0.005)
        val riskLevel = when {
            conflict || atrPct >= 1.15 || completeness < 60 -> RiskLevel.HIGH
            atrPct <= 0.45 && !conflict && effectiveScore >= 65 -> RiskLevel.LOW
            else -> RiskLevel.MEDIUM
        }
        val riskReason = "التذبذب الفعلي ATR عند ${String.format(Locale.US, "%.2f%%", atrPct)} (${fmtUsd(atrUsd)})."

        val hMult = when (horizon) { ForecastHorizon.SHORT -> 1.5; ForecastHorizon.MEDIUM -> 2.6; ForecastHorizon.LONG -> 4.2 }
        var invalidation: Double? = null
        var invalidationText = "بيانات غير كافية لتحديد نقطة الإلغاء."
        var minRange: Double? = null
        var maxRange: Double? = null
        var altScenario = "يُحدّث السيناريو البديل فور اكتمال البيانات."

        if (currentPrice != null) {
            val s1 = sr.nearestSupport
            val r1 = sr.nearestResistance
            when (overallDir) {
                MarketDirection.BULLISH -> {
                    val inv = if (s1 != null) s1.price - atrUsd * 0.35 else currentPrice - atrUsd * 1.4
                    invalidation = inv
                    invalidationText = "يُلغى سيناريو الصعود عند كسر وإغلاق أسفل ${fmtUsd(inv)}."
                    minRange = max(inv, currentPrice - atrUsd * 0.55)
                    maxRange = max(r1?.price ?: currentPrice, currentPrice + atrUsd * hMult)
                    altScenario = "السيناريو البديل: كسر ${fmtUsd(inv)} يضعف الزخم الصاعد ويفتح المجال لاختبار مستويات دعم أدنى."
                }
                MarketDirection.BEARISH -> {
                    val inv = if (r1 != null) r1.price + atrUsd * 0.35 else currentPrice + atrUsd * 1.4
                    invalidation = inv
                    invalidationText = "يُلغى سيناريو الهبوط عند اختراق وإغلاق أعلى ${fmtUsd(inv)}."
                    minRange = min(s1?.price ?: currentPrice, currentPrice - atrUsd * hMult)
                    maxRange = min(inv, currentPrice + atrUsd * 0.55)
                    altScenario = "السيناريو البديل: اختراق ${fmtUsd(inv)} بثبات يُلغي الضغط البيعي ويفتح ارتداداً صاعداً."
                }
                else -> {
                    val lowEdge = s1?.price ?: (currentPrice - atrUsd * 1.1)
                    val highEdge = r1?.price ?: (currentPrice + atrUsd * 1.1)
                    invalidation = highEdge
                    invalidationText = "يخرج السعر من النطاق الحالي بتجاوز ${fmtUsd(highEdge)} صعوداً أو كسر ${fmtUsd(lowEdge)} هبوطاً."
                    minRange = lowEdge
                    maxRange = highEdge
                    altScenario = "السيناريو البديل: اختراق ${fmtUsd(highEdge)} يفعّل الصعود، وكسر ${fmtUsd(lowEdge)} يرجّح الهبوط."
                }
            }
        }

        val reasons = buildList {
            add("التحليل الفني (${taPillar.earnedPoints}/40): ${taPillar.summaryAr}")
            add("الاتجاه متعدد الفترات (${mtfPillar.earnedPoints}/25): ${mtfPillar.summaryAr}")
            add("الأخبار والبيانات الاقتصادية (${macroPillar.earnedPoints}/20): ${macroPillar.summaryAr}")
            add("الدعم والمقاومة (${srPillar.earnedPoints}/15): ${srPillar.summaryAr}")
            if (conflict) add("تضارب المؤشرات: تم رصد تعارض فعلي بين الإشارات، مما يستوجب الحذر أو الانتظار.")
            blockedReason?.let { add(it) }
        }

        val dirLabel = when (overallDir) {
            MarketDirection.BULLISH -> "ميل صاعد"
            MarketDirection.BEARISH -> "ميل هابط"
            MarketDirection.NEUTRAL -> "استقرار وانتظار"
            MarketDirection.UNCLEAR -> "بانتظار وضوح السوق"
        }

        val practicalConflict = when {
            conflict -> 0.80
            forecastType == SmartForecastType.WAIT || forecastType == SmartForecastType.SIDEWAYS -> 0.68
            else -> taConflictRatio.coerceIn(0.0, 0.75)
        }
        val practicalOutlook = MarketStatusEngine.buildPracticalOutlook(
            hasEnoughData = taAvailable && completeness >= 40,
            netBias = weightedBias,
            conflictFactor = practicalConflict,
            dataQuality = (completeness / 100.0).coerceIn(0.25, 1.0),
            isOfflineOrStale = insufficient,
            insufficientMessageAr = "البيانات المتاحة حالياً غير كافية لحساب نسب الارتفاع والانخفاض أو الشراء والبيع بدقة — اضغط «تحديث التحليل» لجلب أحدث حركة للسوق."
        )

        return SmartAnalysisReport(
            horizon = horizon,
            currentPriceUsd = currentPrice,
            totalScore100 = effectiveScore,
            strengthTierLabelAr = classifyStrengthTier(effectiveScore),
            forecastType = forecastType,
            overallDirection = overallDir,
            overallDirectionLabelAr = dirLabel,
            confidencePercent = confidence,
            dataCompletenessPercent = completeness,
            strongForecastBlocked = blocked,
            strongForecastBlockedReasonAr = blockedReason,
            conflictDetected = conflict,
            pillars = pillars,
            reasonsAr = reasons,
            supportingIndicators = supporting,
            opposingIndicators = opposing,
            riskLevel = riskLevel,
            riskReasonAr = riskReason,
            invalidationPriceUsd = invalidation,
            invalidationExplanationAr = invalidationText,
            expectedRangeMinUsd = minRange,
            expectedRangeMaxUsd = maxRange,
            alternativeScenarioAr = altScenario,
            disclaimerAr = PROBABILISTIC_DISCLAIMER_AR,
            supportResistance = sr,
            practicalOutlook = practicalOutlook
        )
    }

    fun evaluateSanaaLocal(
        snapshot: CachedMarketSnapshot,
        globalReport: SmartAnalysisReport?,
        horizon: ForecastHorizon,
        supplyDemand: LocalSupplyDemand,
        economicState: LocalEconomicState,
        makingFeeYerPerGram: Double
    ): SanaaLocalForecastReport {
        val globalOunce = globalReport?.currentPriceUsd ?: snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
        val sanaaFx = snapshot.priceByKey(AssetKeys.FX_USD_YER)
        val fxRate = sanaaFx?.spotPrice

        if (globalOunce == null || fxRate == null || fxRate <= 0.0) {
            val missingOutlook = MarketStatusEngine.buildPracticalOutlook(
                hasEnoughData = false,
                netBias = 0.0,
                conflictFactor = 1.0,
                dataQuality = 0.0,
                isOfflineOrStale = true,
                insufficientMessageAr = "يرجى تحديث السعر العالمي وتحديد سعر الدولار في اليمن (YER) لحساب احتمالات الارتفاع والانخفاض ونسب الشراء والبيع لسوق اليمن."
            )
            return SanaaLocalForecastReport(
                available = false,
                outcomeLabelAr = "بانتظار سعر الدولار في اليمن",
                direction = MarketDirection.UNCLEAR,
                confidencePercent = 0,
                timeframeLabelAr = "${horizon.labelAr} · ${horizon.hintAr}",
                factors = emptyList(),
                reasonsAr = listOf(
                    "يلزم توفر السعر العالمي للأونصة (XAU/USD) وسعر صرف الدولار في اليمن (YER) لحساب التوقع المحلي دون اختلاق أي أرقام."
                ),
                karatRanges = emptyList(),
                alternativeScenarioAr = "حدّد سعر صرف الدولار في اليمن من صفحة «اليمن» أو «المزيد» لتفعيل التوقع المحلي فوراً.",
                missingNoticeAr = "يرجى تحديد سعر الدولار في اليمن أولاً.",
                disclaimerAr = PROBABILISTIC_DISCLAIMER_AR,
                practicalOutlook = missingOutlook
            )
        }

        val comp21 = GlobalLocalComparisonEngine.compare(GoldKarat.K21, snapshot)
        val gram24Raw = (globalOunce / GoldCalculatorEngine.TROY_OUNCE_GRAMS) * fxRate
        val local21 = snapshot.priceByKey(AssetKeys.localSanaaKarat(21))
        val local24 = snapshot.priceByKey(AssetKeys.localSanaaKarat(24))
        val local18 = snapshot.priceByKey(AssetKeys.localSanaaKarat(18))

        val globalDir = globalReport?.overallDirection ?: MarketDirection.UNCLEAR
        var bias = dirNum(globalDir) * 0.42
        val fxChangePct = sanaaFx.changePercent
        val fxDir = when {
            fxChangePct != null && fxChangePct >= 0.2 -> { bias += 0.25; MarketDirection.BULLISH }
            fxChangePct != null && fxChangePct <= -0.2 -> { bias -= 0.25; MarketDirection.BEARISH }
            else -> MarketDirection.NEUTRAL
        }
        val demandBias = when (supplyDemand) {
            LocalSupplyDemand.HIGH -> 0.14
            LocalSupplyDemand.WEAK -> -0.12
            LocalSupplyDemand.BALANCED -> 0.0
        }
        bias += demandBias

        val gapPct = comp21.diffPercent
        if (gapPct != null) {
            if (gapPct > 6.0) bias -= 0.08 else if (gapPct < 1.0) bias += 0.08
        }

        val econBias = when (economicState) {
            LocalEconomicState.PRESSURED -> 0.10
            LocalEconomicState.IMPROVING -> -0.06
            LocalEconomicState.STABLE -> 0.0
        }
        bias += econBias

        val fee = max(0.0, makingFeeYerPerGram)
        val isLocal21Confirmed = local21?.isConfirmed == true && (local21.sellPrice ?: local21.spotPrice) != null

        val factors = listOf(
            SanaaFactorRow("1. السعر العالمي للأونصة", fmtUsd(globalOunce), globalReport?.forecastType?.labelAr ?: "مرجعي", globalDir),
            SanaaFactorRow("2. سعر الدولار في اليمن", fmtYer(fxRate), if (sanaaFx.isConfirmed) "صرف مؤكد" else "صرف مرجعي", MarketDirection.NEUTRAL),
            SanaaFactorRow("3. السعر المحلي (عيار 21)", fmtYer(local21?.sellPrice ?: local21?.spotPrice ?: (gram24Raw * 21.0 / 24.0)), if (isLocal21Confirmed) "مؤكد من السوق" else "محسوب تقديرياً", if (isLocal21Confirmed) MarketDirection.NEUTRAL else MarketDirection.UNCLEAR),
            SanaaFactorRow("4. تغير سعر الصرف", fxChangePct?.let { String.format(Locale.US, "%+.2f%%", it) } ?: "مستقر", "تأثير مباشر على التسعير بالريال", fxDir),
            SanaaFactorRow("5. العرض والطلب المحلي", supplyDemand.labelAr, "يؤثر على هامش التسعير المحلي", if (demandBias > 0) MarketDirection.BULLISH else if (demandBias < 0) MarketDirection.BEARISH else MarketDirection.NEUTRAL),
            SanaaFactorRow("6. الفارق بين العالمي والمحلي", gapPct?.let { String.format(Locale.US, "%+.2f%%", it) } ?: "غير متاح", comp21.gapDirectionAr, MarketDirection.NEUTRAL),
            SanaaFactorRow("7. المصنعية المتوسطة", "${fmtYer(fee)} / غرام", "مفصولة بوضوح عن النطاق الخام", MarketDirection.NEUTRAL),
            SanaaFactorRow("8. الظروف الاقتصادية المحلية", economicState.labelAr, "تأثير السيولة والتحوط بالذهب", if (econBias > 0) MarketDirection.BULLISH else MarketDirection.NEUTRAL)
        )

        val (outcomeLabel, direction) = when {
            globalReport?.forecastType == SmartForecastType.WAIT -> "انتظار ومراقبة" to MarketDirection.NEUTRAL
            bias >= 0.22 -> "ارتفاع متوقع (احتمالي)" to MarketDirection.BULLISH
            bias <= -0.22 -> "انخفاض متوقع (احتمالي)" to MarketDirection.BEARISH
            else -> "استقرار نسبي ضمن نطاق محدود" to MarketDirection.NEUTRAL
        }

        val confidence = ((globalReport?.confidencePercent ?: 45) * 0.72 + 16 + (if (sanaaFx.isConfirmed) 8 else 0) + (if (isLocal21Confirmed) 10 else -8))
            .roundToInt().coerceIn(22, 82)

        val hMult = when (horizon) { ForecastHorizon.SHORT -> 1.4; ForecastHorizon.MEDIUM -> 2.4; ForecastHorizon.LONG -> 3.8 }
        val spanPct = ((0.65 * hMult) / 100.0).coerceIn(0.008, 0.065)
        val shiftPct = (bias * spanPct * 0.85).coerceIn(-0.04, 0.04)

        fun buildRange(karat: Int, rec: com.alkamel.goldmarket.data.local.entity.SavedPriceEntity?): SanaaKaratRange {
            val raw = gram24Raw * (karat.toDouble() / 24.0)
            val ref = rec?.sellPrice ?: rec?.spotPrice ?: rec?.buyPrice ?: raw
            val center = ref * (1.0 + shiftPct)
            val half = ref * (spanPct * 0.65)
            val minV = max(0.0, center - half)
            val maxV = center + half
            return SanaaKaratRange(karat, ref, rec?.isConfirmed == true && (rec.sellPrice ?: rec.spotPrice) != null, minV, maxV, minV + fee, maxV + fee)
        }

        val ranges = listOf(buildRange(24, local24), buildRange(21, local21), buildRange(18, local18))
        val k21 = ranges[1]

        val localPracticalOutlook = MarketStatusEngine.buildPracticalOutlook(
            hasEnoughData = true,
            netBias = bias.coerceIn(-1.0, 1.0),
            conflictFactor = if (globalReport?.conflictDetected == true || abs(bias) < 0.20) 0.68 else 0.22,
            dataQuality = (confidence / 100.0).coerceIn(0.35, 1.0),
            isOfflineOrStale = snapshot.isEffectivelyOffline
        )

        return SanaaLocalForecastReport(
            available = true,
            outcomeLabelAr = outcomeLabel,
            direction = direction,
            confidencePercent = confidence,
            timeframeLabelAr = "${horizon.labelAr} · ${horizon.hintAr}",
            factors = factors,
            reasonsAr = listOf(
                "الأونصة العالمية عند ${fmtUsd(globalOunce)} وسعر صرف اليمن عند ${fmtYer(fxRate)}.",
                "النطاق المتوقع لعيار 21 الخام يتراوح بين ${fmtYer(k21.minYer)} و${fmtYer(k21.maxYer)} (تقديري وليس سعراً مؤكداً من محلات الذهب).",
                "العرض والطلب (${supplyDemand.labelAr}) والظروف الاقتصادية (${economicState.labelAr}) أُدرجت ضمن التقييم."
            ),
            karatRanges = ranges,
            alternativeScenarioAr = "السيناريو البديل في اليمن: أي تغير مفاجئ في سعر الصرف بأكثر من 1% أو انعكاس للأونصة العالمية سيُخرج عيار 21 من النطاق ${fmtYer(k21.minYer)} – ${fmtYer(k21.maxYer)}.",
            missingNoticeAr = if (!isLocal21Confirmed) "تنبيه: الأسعار المحلية المعروضة تقديرية ومحسوبة من السعر العالمي وسعر صرف اليمن، وليست سعراً مؤكداً من محلات الذهب." else null,
            disclaimerAr = PROBABILISTIC_DISCLAIMER_AR,
            practicalOutlook = localPracticalOutlook
        )
    }
}

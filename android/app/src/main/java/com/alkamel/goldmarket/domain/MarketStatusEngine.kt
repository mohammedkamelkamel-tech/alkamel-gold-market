package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CacheFreshnessStatus
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import kotlin.math.abs
import kotlin.math.roundToInt

enum class MarketDirection(val labelAr: String, val badgeSymbol: String) {
    BULLISH("ميل صاعد", "🟢"),
    BEARISH("ميل هابط", "🔴"),
    NEUTRAL("استقرار / انتظار", "🟡"),
    UNCLEAR("بانتظار وضوح السوق", "⚪")
}

/**
 * Practical, plain-Arabic decision outlook computed strictly from real market data & indicators.
 * Never fabricates or randomizes percentages — returns null percentages when real data is insufficient.
 */
data class PracticalMarketOutlook(
    val hasEnoughData: Boolean,
    val headlineAr: String,
    val riseProbabilityPercent: Int?,
    val fallProbabilityPercent: Int?,
    val stabilityProbabilityPercent: Int?,
    val buyEncouragementPercent: Int?,
    val sellEncouragementPercent: Int?,
    val waitEncouragementPercent: Int?,
    val practicalSummaryAr: String
)

data class MarketStatusAnalysis(
    val direction: MarketDirection,
    val trendStrengthPercent: Int?,
    val trendStrengthLabelAr: String,
    val confidencePercent: Int?,
    val confidenceLabelAr: String,
    val lastUpdatedAtMillis: Long?,
    val deltaPercent: Double?,
    val analyticalSummaryAr: String,
    val isOfflineOrStale: Boolean,
    val practicalOutlook: PracticalMarketOutlook
)

/**
 * Computes real, data-driven market status and practical buy/sell/wait percentages
 * strictly from recorded real prices. Never outputs fabricated or random numbers.
 */
object MarketStatusEngine {

    /**
     * Deterministic converter from real directional bias [-1..+1], conflict ratio [0..1],
     * and data quality [0..1] into:
     * - Rise / Fall / Stability probabilities (sum = 100%)
     * - Buy / Sell / Wait encouragement percentages (sum = 100%)
     */
    fun buildPracticalOutlook(
        hasEnoughData: Boolean,
        netBias: Double,
        conflictFactor: Double,
        dataQuality: Double,
        isOfflineOrStale: Boolean,
        insufficientMessageAr: String = "البيانات الحالية غير كافية بعد لحساب احتمالات الارتفاع والانخفاض بدقة — اضغط تحديث مباشر لجلب حركة السوق."
    ): PracticalMarketOutlook {
        if (!hasEnoughData) {
            return PracticalMarketOutlook(
                hasEnoughData = false,
                headlineAr = "بانتظار توفر بيانات كافية",
                riseProbabilityPercent = null,
                fallProbabilityPercent = null,
                stabilityProbabilityPercent = null,
                buyEncouragementPercent = null,
                sellEncouragementPercent = null,
                waitEncouragementPercent = null,
                practicalSummaryAr = insufficientMessageAr
            )
        }

        val clampedBias = netBias.coerceIn(-1.0, 1.0)
        val clampedConflict = conflictFactor.coerceIn(0.0, 1.0)
        val clampedQuality = dataQuality.coerceIn(0.2, 1.0)

        // 1) Rise / Fall / Stability probabilities (strictly summing to 100%)
        val rawStability = ((1.0 - abs(clampedBias) * 0.72) * 50.0 + clampedConflict * 26.0)
            .roundToInt()
            .coerceIn(12, 74)
        val directionalPool = 100 - rawStability
        val riseShare = ((clampedBias + 1.0) / 2.0).coerceIn(0.08, 0.92)
        val risePct = (directionalPool * riseShare).roundToInt().coerceIn(5, directionalPool - 5)
        val fallPct = (directionalPool - risePct).coerceAtLeast(5)
        val stabilityPct = (100 - risePct - fallPct).coerceAtLeast(0)

        // 2) Buy / Sell / Wait encouragement percentages (strictly summing to 100%)
        val waitPenalty = (if (isOfflineOrStale) 14 else 0) +
            (if (clampedConflict >= 0.5) 12 else 0) +
            ((1.0 - clampedQuality) * 18.0).roundToInt()
        val waitPct = (stabilityPct + waitPenalty).coerceIn(15, 84)
        val actionPool = 100 - waitPct
        val buyShare = if (clampedBias >= 0.0) {
            (0.54 + 0.42 * abs(clampedBias)).coerceIn(0.50, 0.95)
        } else {
            (0.46 - 0.40 * abs(clampedBias)).coerceIn(0.05, 0.50)
        }
        val buyPct = (actionPool * buyShare).roundToInt().coerceIn(0, actionPool)
        val sellPct = (actionPool - buyPct).coerceAtLeast(0)

        val offlineSuffix = if (isOfflineOrStale) {
            " (ملاحظة: الأسعار المعروضة محفوظة سابقاً ويُنصح بالتحديث عند توفر الإنترنت)."
        } else {
            ""
        }

        val (headline, summary) = when {
            waitPct >= 52 -> {
                "استقرار وتذبذب محدود — يُفضّل الانتظار" to
                    "السوق متذبذب في نطاق محدود ولا توجد إشارة شراء أو بيع قوية حالياً، والأفضل الانتظار حتى تتضح حركة أوضح.$offlineSuffix"
            }
            buyPct >= sellPct + 14 -> {
                val strengthText = if (buyPct >= 55) "قوي" else "واضح"
                "ميل صاعد $strengthText — تشجيع أكبر للشراء" to
                    "يوجد ميل صاعد $strengthText في حركة الذهب حالياً (احتمال الارتفاع $risePct% مقابل $fallPct% للانخفاض)، مما يشجّع على الشراء التدريجي بحذر دون اندفاع.$offlineSuffix"
            }
            sellPct >= buyPct + 14 -> {
                val strengthText = if (sellPct >= 55) "قوي" else "واضح"
                "ميل هابط $strengthText — تشجيع أكبر للبيع أو التريّث" to
                    "يوجد ميل هابط $strengthText وضغط على الذهب حالياً (احتمال الانخفاض $fallPct% مقابل $risePct% للارتفاع)، مما يرجّح التريّث في الشراء أو التفكير في البيع وجني الأرباح.$offlineSuffix"
            }
            else -> {
                "حركة متقاربة — يُنصح بالانتظار" to
                    "فرص الارتفاع ($risePct%) والانخفاض ($fallPct%) متقاربة حالياً دون أفضلية حاسمة؛ يُفضّل الانتظار ومراقبة التحديث القادم.$offlineSuffix"
            }
        }

        return PracticalMarketOutlook(
            hasEnoughData = true,
            headlineAr = headline,
            riseProbabilityPercent = risePct,
            fallProbabilityPercent = fallPct,
            stabilityProbabilityPercent = stabilityPct,
            buyEncouragementPercent = buyPct,
            sellEncouragementPercent = sellPct,
            waitEncouragementPercent = waitPct,
            practicalSummaryAr = summary
        )
    }

    fun evaluate(snapshot: CachedMarketSnapshot): MarketStatusAnalysis {
        val isOfflineOrStale = snapshot.freshnessStatus == CacheFreshnessStatus.OFFLINE_CACHED ||
            snapshot.freshnessStatus == CacheFreshnessStatus.STALE

        if (snapshot.prices.isEmpty()) {
            val outlook = buildPracticalOutlook(
                hasEnoughData = false,
                netBias = 0.0,
                conflictFactor = 1.0,
                dataQuality = 0.0,
                isOfflineOrStale = snapshot.isEffectivelyOffline,
                insufficientMessageAr = "لا توجد أسعار محفوظة بعد — اضغط «تحديث مباشر» لجلب أسعار السوق الحقيقية وحساب احتمالات الارتفاع والانخفاض ونسبة التشجيع للشراء أو البيع."
            )
            return MarketStatusAnalysis(
                direction = MarketDirection.UNCLEAR,
                trendStrengthPercent = null,
                trendStrengthLabelAr = "بانتظار البيانات",
                confidencePercent = null,
                confidenceLabelAr = "بانتظار التحديث",
                lastUpdatedAtMillis = null,
                deltaPercent = null,
                analyticalSummaryAr = outlook.practicalSummaryAr,
                isOfflineOrStale = snapshot.isEffectivelyOffline,
                practicalOutlook = outlook
            )
        }

        val globalEntity = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)
        val globalHistory = snapshot.recentHistory.filter { it.assetKey == AssetKeys.GLOBAL_XAU_USD }
        val localHistory = snapshot.recentHistory.filter { it.assetKey.startsWith("SANAA_K") }
        val primaryHistory = if (globalHistory.size >= 2) globalHistory else localHistory

        val hasGlobal = globalEntity != null
        val hasLocal = snapshot.prices.any { it.marketType == "LOCAL_SANAA" }
        val hasConfirmed = snapshot.prices.any { it.isConfirmed }

        // Allow real daily changePercent from global gold if history has fewer than 2 points
        if (primaryHistory.size < 2 && globalEntity?.changePercent == null) {
            val outlook = buildPracticalOutlook(
                hasEnoughData = false,
                netBias = 0.0,
                conflictFactor = 1.0,
                dataQuality = 0.25,
                isOfflineOrStale = isOfflineOrStale,
                insufficientMessageAr = "تتوفر قراءة أولية واحدة فقط حالياً؛ يحتاج التطبيق لقراءة إضافية من حركة السوق لحساب احتمالات الارتفاع والانخفاض ونسب الشراء والبيع بدقة."
            )
            return MarketStatusAnalysis(
                direction = MarketDirection.UNCLEAR,
                trendStrengthPercent = null,
                trendStrengthLabelAr = "بيانات أولية فقط",
                confidencePercent = null,
                confidenceLabelAr = "قراءة أولية",
                lastUpdatedAtMillis = snapshot.lastUpdatedAtMillis,
                deltaPercent = null,
                analyticalSummaryAr = outlook.practicalSummaryAr,
                isOfflineOrStale = isOfflineOrStale,
                practicalOutlook = outlook
            )
        }

        val cumulativeDeltaPct: Double
        val stepDeltaPct: Double
        val consistencyBias: Double
        val sampleCount: Int

        if (primaryHistory.size >= 2) {
            val firstPrice = primaryHistory.first().closePrice
            val latestPrice = primaryHistory.last().closePrice
            val prevPrice = primaryHistory[primaryHistory.lastIndex - 1].closePrice

            cumulativeDeltaPct = if (firstPrice > 0.0) ((latestPrice - firstPrice) / firstPrice) * 100.0 else 0.0
            stepDeltaPct = if (prevPrice > 0.0) ((latestPrice - prevPrice) / prevPrice) * 100.0 else 0.0

            var upSteps = 0
            var downSteps = 0
            for (i in 1 until primaryHistory.size) {
                val diff = primaryHistory[i].closePrice - primaryHistory[i - 1].closePrice
                if (diff > 0.0) upSteps++ else if (diff < 0.0) downSteps++
            }
            val totalMoves = (upSteps + downSteps).coerceAtLeast(1)
            consistencyBias = (upSteps - downSteps).toDouble() / totalMoves.toDouble()
            sampleCount = primaryHistory.size
        } else {
            val dayPct = globalEntity?.changePercent ?: 0.0
            cumulativeDeltaPct = dayPct
            stepDeltaPct = dayPct
            consistencyBias = when {
                dayPct > 0.15 -> 0.55
                dayPct < -0.15 -> -0.55
                else -> 0.0
            }
            sampleCount = 2
        }

        // Compute normalized net directional bias [-1..+1] from real price changes
        val trendNorm = (cumulativeDeltaPct / 1.25).coerceIn(-1.0, 1.0)
        val stepNorm = (stepDeltaPct / 0.45).coerceIn(-1.0, 1.0)
        val netBias = (trendNorm * 0.55 + stepNorm * 0.25 + consistencyBias * 0.20).coerceIn(-1.0, 1.0)

        // Conflict occurs when overall direction and latest move disagree, or when price barely moved
        val directionDisagrees = (cumulativeDeltaPct > 0.12 && stepDeltaPct < -0.12) ||
            (cumulativeDeltaPct < -0.12 && stepDeltaPct > 0.12)
        val conflictFactor = when {
            directionDisagrees -> 0.72
            abs(cumulativeDeltaPct) < 0.15 -> 0.65
            abs(consistencyBias) < 0.20 -> 0.48
            else -> 0.15
        }

        val direction = when {
            netBias >= 0.22 && !directionDisagrees -> MarketDirection.BULLISH
            netBias <= -0.22 && !directionDisagrees -> MarketDirection.BEARISH
            abs(cumulativeDeltaPct) <= 0.18 -> MarketDirection.NEUTRAL
            else -> MarketDirection.UNCLEAR
        }

        val strengthPct = (abs(netBias) * 100.0).roundToInt().coerceIn(10, 100)
        val strengthLabel = when {
            direction == MarketDirection.NEUTRAL -> "حركة هادئة ومحدودة"
            direction == MarketDirection.UNCLEAR -> "حركة متذبذبة غير حاسمة"
            strengthPct >= 70 -> "قوية وواضحة ($strengthPct%)"
            strengthPct >= 40 -> "متوسطة ($strengthPct%)"
            else -> "خفيفة ($strengthPct%)"
        }

        var confidence = 38
        if (sampleCount >= 3) confidence += 14
        if (sampleCount >= 6) confidence += 10
        if (hasGlobal && hasLocal) confidence += 14
        if (hasConfirmed) confidence += 14
        if (isOfflineOrStale) confidence -= 20
        val finalConfidence = confidence.coerceIn(20, 92)

        val confidenceLabel = when {
            finalConfidence >= 75 -> "مرتفعة ($finalConfidence%)"
            finalConfidence >= 50 -> "متوسطة ($finalConfidence%)"
            else -> "منخفضة ($finalConfidence%)"
        }

        val dataQuality = (finalConfidence / 100.0).coerceIn(0.25, 1.0)
        val outlook = buildPracticalOutlook(
            hasEnoughData = true,
            netBias = netBias,
            conflictFactor = conflictFactor,
            dataQuality = dataQuality,
            isOfflineOrStale = isOfflineOrStale
        )

        return MarketStatusAnalysis(
            direction = direction,
            trendStrengthPercent = strengthPct,
            trendStrengthLabelAr = strengthLabel,
            confidencePercent = finalConfidence,
            confidenceLabelAr = confidenceLabel,
            lastUpdatedAtMillis = snapshot.lastUpdatedAtMillis,
            deltaPercent = cumulativeDeltaPct,
            analyticalSummaryAr = outlook.practicalSummaryAr,
            isOfflineOrStale = isOfflineOrStale,
            practicalOutlook = outlook
        )
    }
}

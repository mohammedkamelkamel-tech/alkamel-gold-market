package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CacheFreshnessStatus
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import kotlin.math.abs
import kotlin.math.roundToInt

enum class MarketDirection(val labelAr: String, val badgeSymbol: String) {
    BULLISH("صاعد", "🟢"),
    BEARISH("هابط", "🔴"),
    NEUTRAL("محايد", "🟡"),
    UNCLEAR("غير واضح", "⚪")
}

data class MarketStatusAnalysis(
    val direction: MarketDirection,
    val trendStrengthPercent: Int?,
    val trendStrengthLabelAr: String,
    val confidencePercent: Int?,
    val confidenceLabelAr: String,
    val lastUpdatedAtMillis: Long?,
    val deltaPercent: Double?,
    val analyticalSummaryAr: String,
    val isOfflineOrStale: Boolean
)

/**
 * Computes real, data-driven market status strictly from cached Room snapshots.
 * Never outputs fabricated metrics or static canned narratives.
 */
object MarketStatusEngine {

    fun evaluate(snapshot: CachedMarketSnapshot): MarketStatusAnalysis {
        val isOfflineOrStale = snapshot.freshnessStatus == CacheFreshnessStatus.OFFLINE_CACHED ||
            snapshot.freshnessStatus == CacheFreshnessStatus.STALE

        if (snapshot.prices.isEmpty()) {
            return MarketStatusAnalysis(
                direction = MarketDirection.UNCLEAR,
                trendStrengthPercent = null,
                trendStrengthLabelAr = "غير متاحة",
                confidencePercent = null,
                confidenceLabelAr = "بانتظار البيانات",
                lastUpdatedAtMillis = null,
                deltaPercent = null,
                analyticalSummaryAr = "لا توجد قراءات أسعار محفوظة في قاعدة البيانات المحلية (Room) بعد. سجّل سعراً مرجعياً حقيقياً أو اربط مزود البيانات في المرحلة القادمة ليبدأ حساب الاتجاه وقوة الحركة آلياً.",
                isOfflineOrStale = snapshot.isEffectivelyOffline
            )
        }

        val globalHistory = snapshot.recentHistory.filter { it.assetKey == AssetKeys.GLOBAL_XAU_USD }
        val localHistory = snapshot.recentHistory.filter { it.assetKey.startsWith("SANAA_K") }
        val primaryHistory = if (globalHistory.size >= 2) globalHistory else localHistory

        val hasGlobal = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD) != null
        val hasLocal = snapshot.prices.any { it.marketType == "LOCAL_SANAA" }
        val hasConfirmed = snapshot.prices.any { it.isConfirmed }

        if (primaryHistory.size < 2) {
            val savedCount = snapshot.prices.size
            val freshnessNote = when (snapshot.freshnessStatus) {
                CacheFreshnessStatus.OFFLINE_CACHED -> "وضع عدم الاتصال نشط؛ البيانات المعروضة مخزنة محلياً وغير مباشرة."
                CacheFreshnessStatus.STALE -> "البيانات المحفوظة تجاوزت مدة الحداثة وتحتاج لتحديث جديد."
                else -> "تم حفظ القراءة الأولى في قاعدة البيانات المحلية بنجاح."
            }
            return MarketStatusAnalysis(
                direction = MarketDirection.UNCLEAR,
                trendStrengthPercent = null,
                trendStrengthLabelAr = "تتطلب قراءتين على الأقل",
                confidencePercent = null,
                confidenceLabelAr = "بيانات أولية فقط",
                lastUpdatedAtMillis = snapshot.lastUpdatedAtMillis,
                deltaPercent = null,
                analyticalSummaryAr = "يتوفر حالياً $savedCount سجل سعري مخزن دون سلسلة تاريخية كافية (أقل من قراءتين زمنيتين). أضف قراءة زمنية لاحقة لحساب اتجاه السوق وقوة الاتجاه ودرجة الثقة بدقة. $freshnessNote",
                isOfflineOrStale = isOfflineOrStale
            )
        }

        val firstPrice = primaryHistory.first().closePrice
        val latestPrice = primaryHistory.last().closePrice
        val prevPrice = primaryHistory[primaryHistory.lastIndex - 1].closePrice

        val cumulativeDeltaPct = if (firstPrice > 0.0) ((latestPrice - firstPrice) / firstPrice) * 100.0 else 0.0
        val stepDeltaPct = if (prevPrice > 0.0) ((latestPrice - prevPrice) / prevPrice) * 100.0 else 0.0

        val direction = when {
            cumulativeDeltaPct > 0.15 && stepDeltaPct >= -0.05 -> MarketDirection.BULLISH
            cumulativeDeltaPct < -0.15 && stepDeltaPct <= 0.05 -> MarketDirection.BEARISH
            abs(cumulativeDeltaPct) <= 0.15 -> MarketDirection.NEUTRAL
            else -> MarketDirection.UNCLEAR
        }

        val strengthPct = (abs(cumulativeDeltaPct) * 25.0).roundToInt().coerceIn(10, 100)
        val strengthLabel = when {
            direction == MarketDirection.NEUTRAL -> "ضعيفة (نطاق عرضي)"
            direction == MarketDirection.UNCLEAR -> "متذبذبة غير مستقرة"
            strengthPct >= 70 -> "قوية ($strengthPct%)"
            strengthPct >= 40 -> "متوسطة ($strengthPct%)"
            else -> "محدودة ($strengthPct%)"
        }

        var confidence = 35
        if (primaryHistory.size >= 3) confidence += 15
        if (primaryHistory.size >= 5) confidence += 10
        if (hasGlobal && hasLocal) confidence += 15
        if (hasConfirmed) confidence += 15
        if (isOfflineOrStale) confidence -= 20
        val finalConfidence = confidence.coerceIn(15, 95)

        val confidenceLabel = when {
            finalConfidence >= 75 -> "مرتفعة ($finalConfidence%)"
            finalConfidence >= 50 -> "متوسطة ($finalConfidence%)"
            else -> "منخفضة ($finalConfidence%)"
        }

        val formattedDelta = String.format(java.util.Locale.US, "%+.2f%%", cumulativeDeltaPct)
        val seriesTitle = if (globalHistory.size >= 2) "الأونصة العالمية" else "السوق المحلي في صنعاء"
        val offlineNote = when (snapshot.freshnessStatus) {
            CacheFreshnessStatus.OFFLINE_CACHED -> " (البيانات مخزنة محلياً وغير مباشرة بسبب وضع عدم الاتصال)."
            CacheFreshnessStatus.STALE -> " (تحذير: آخر قراءة قديمة وتحتاج لتحديث)."
            else -> "."
        }

        val summary = "استناداً إلى ${primaryHistory.size} قراءات مخزنة لـ$seriesTitle، سجل السعر تغيراً تراكمياً قدره $formattedDelta مما يشير إلى اتجاه ${direction.labelAr} بقوة $strengthLabel وثقة $confidenceLabel$offlineNote"

        return MarketStatusAnalysis(
            direction = direction,
            trendStrengthPercent = strengthPct,
            trendStrengthLabelAr = strengthLabel,
            confidencePercent = finalConfidence,
            confidenceLabelAr = confidenceLabel,
            lastUpdatedAtMillis = snapshot.lastUpdatedAtMillis,
            deltaPercent = cumulativeDeltaPct,
            analyticalSummaryAr = summary,
            isOfflineOrStale = isOfflineOrStale
        )
    }
}

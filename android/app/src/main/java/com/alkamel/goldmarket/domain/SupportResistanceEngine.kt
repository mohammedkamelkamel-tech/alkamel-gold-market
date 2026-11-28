package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.remote.OhlcvCandle
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class KeyLevelKind { SUPPORT, RESISTANCE }

data class AutomaticKeyLevel(
    val code: String, // S1..S3, R1..R3
    val kind: KeyLevelKind,
    val price: Double,
    val strengthScore: Int,
    val strengthLabelAr: String,
    val distanceUsd: Double,
    val distancePercent: Double,
    val proximityLabelAr: String,
    val bounceProbabilityPercent: Int,
    val breakoutProbabilityPercent: Int,
    val historicalTouches: Int,
    val reasonAr: String
)

data class SupportResistanceReport(
    val available: Boolean,
    val currentPrice: Double?,
    val atrUsd: Double?,
    val candleCount: Int,
    val supports: List<AutomaticKeyLevel>,
    val resistances: List<AutomaticKeyLevel>,
    val nearestSupport: AutomaticKeyLevel?,
    val nearestResistance: AutomaticKeyLevel?,
    val pricePositionSummaryAr: String
)

private data class SrCandidate(
    val price: Double,
    val methodKey: String,
    val methodLabelAr: String,
    val detailAr: String,
    val weight: Double
)

private data class SrZone(
    val price: Double,
    val totalWeight: Double,
    val methodKeys: Set<String>,
    val methodsAr: List<String>,
    val detailsAr: List<String>,
    val touches: Int
)

object SupportResistanceEngine {

    private fun fmtUsd(v: Double): String = String.format(Locale.US, "$%,.2f", v)

    fun compute(
        candles: List<OhlcvCandle>,
        existingIndicators: TechnicalIndicatorsReport? = null
    ): SupportResistanceReport {
        if (candles.size < 12) {
            return SupportResistanceReport(
                available = false,
                currentPrice = candles.lastOrNull()?.close,
                atrUsd = null,
                candleCount = candles.size,
                supports = emptyList(),
                resistances = emptyList(),
                nearestSupport = null,
                nearestResistance = null,
                pricePositionSummaryAr = "يلزم توفر 12 شمعة حقيقية على الأقل لحساب مستويات الدعم والمقاومة التلقائية."
            )
        }

        val indicators = existingIndicators ?: TechnicalIndicatorsEngine.evaluate(candles, true)
        val currentPrice = candles.last().close
        val atrUsd = indicators.atr.valueUsd ?: (currentPrice * 0.0045)
        val tolerance = max(atrUsd * 0.55, currentPrice * 0.0018)
        val minSpacing = max(atrUsd * 0.75, currentPrice * 0.0028)

        val candidates = mutableListOf<SrCandidate>()

        // 1. Swing highs & lows
        val recent = candles.takeLast(140)
        val wing = 3
        if (recent.size > wing * 2) {
            for (i in wing until recent.size - wing) {
                val c = recent[i]
                var isHigh = true
                var isLow = true
                for (k in (i - wing)..(i + wing)) {
                    if (k == i) continue
                    if (recent[k].high >= c.high) isHigh = false
                    if (recent[k].low <= c.low) isLow = false
                }
                if (isHigh) {
                    candidates += SrCandidate(c.high, "SWING", "قمم سابقة", "قمة سابقة ${fmtUsd(c.high)}", 22.0)
                }
                if (isLow) {
                    candidates += SrCandidate(c.low, "SWING", "قيعان سابقة", "قاع سابق ${fmtUsd(c.low)}", 22.0)
                }
            }
        }

        // 2. Pivot Points
        val pv = indicators.pivotPoints
        listOf(
            pv.r1 to "مقاومة Pivot R1",
            pv.r2 to "مقاومة Pivot R2",
            pv.r3 to "مقاومة Pivot R3",
            pv.pivot to "نقطة Pivot",
            pv.s1 to "دعم Pivot S1",
            pv.s2 to "دعم Pivot S2",
            pv.s3 to "دعم Pivot S3"
        ).forEach { (p, label) ->
            if (p != null && p > 0.0) {
                candidates += SrCandidate(p, "PIVOT", "Pivot Points", label, 20.0)
            }
        }

        // 3. Fibonacci
        (indicators.fibonacci.retracements + indicators.fibonacci.extensions).forEach { fib ->
            if (fib.price > 0.0) {
                candidates += SrCandidate(
                    fib.price,
                    "FIBONACCI",
                    "فيبوناتشي",
                    "فيبوناتشي ${fib.ratioLabel}",
                    if (fib.ratioLabel == "61.8%" || fib.ratioLabel == "50.0%") 22.0 else 17.0
                )
            }
        }

        // 4. Volatility zones (Bollinger)
        val bb = indicators.bollinger
        bb.upper?.let { candidates += SrCandidate(it, "VOLATILITY", "مناطق التذبذب", "الحد العلوي لبولينجر", 18.0) }
        bb.middle?.let { candidates += SrCandidate(it, "VOLATILITY", "مناطق التذبذب", "متوسط بولينجر", 15.0) }
        bb.lower?.let { candidates += SrCandidate(it, "VOLATILITY", "مناطق التذبذب", "الحد السفلي لبولينجر", 18.0) }

        // 5. Historical density clusters
        val bucketSize = max(tolerance * 0.9, 1.5)
        val densityMap = HashMap<Long, Pair<Double, Int>>()
        candles.takeLast(180).forEach { c ->
            listOf(c.high, c.low, c.close).forEach { p ->
                val key = (p / bucketSize).roundToInt().toLong()
                val cur = densityMap[key]
                densityMap[key] = if (cur == null) (p to 1) else ((cur.first + p) to (cur.second + 1))
            }
        }
        densityMap.values
            .filter { it.second >= 4 }
            .sortedByDescending { it.second }
            .take(10)
            .forEach { (sum, count) ->
                val avg = sum / count
                candidates += SrCandidate(
                    avg,
                    "HISTORICAL",
                    "التحليل التاريخي",
                    "منطقة تفاعل تاريخية ($count تفاعلات)",
                    min(26.0, 12.0 + count * 1.4)
                )
            }

        // Cluster nearby candidates
        val sorted = candidates.filter { it.price > 0.0 }.sortedBy { it.price }
        val grouped = mutableListOf<MutableList<SrCandidate>>()
        for (item in sorted) {
            val last = grouped.lastOrNull()
            if (last != null) {
                val center = last.sumOf { it.price * it.weight } / last.sumOf { it.weight }
                if (abs(item.price - center) <= tolerance) {
                    last += item
                    continue
                }
            }
            grouped += mutableListOf(item)
        }

        val zones = grouped.map { group ->
            val wSum = group.sumOf { it.weight }
            val avgPrice = group.sumOf { it.price * it.weight } / wSum
            val keys = group.map { it.methodKey }.toSet()
            val methods = group.map { it.methodLabelAr }.distinct()
            val details = group.map { it.detailAr }.distinct().take(2)
            val touchTol = max(tolerance * 0.75, 1.0)
            val touches = candles.takeLast(180).count { c ->
                abs(c.high - avgPrice) <= touchTol || abs(c.low - avgPrice) <= touchTol || (c.low <= avgPrice && c.high >= avgPrice)
            }
            SrZone(
                price = avgPrice,
                totalWeight = wSum + keys.size * 14.0 + min(22.0, touches * 2.5),
                methodKeys = keys,
                methodsAr = methods,
                detailsAr = details,
                touches = touches
            )
        }

        fun pickThree(kind: KeyLevelKind): List<SrZone> {
            val directional = zones.filter { z ->
                if (kind == KeyLevelKind.SUPPORT) z.price < currentPrice - minSpacing * 0.25
                else z.price > currentPrice + minSpacing * 0.25
            }.sortedBy { z ->
                if (kind == KeyLevelKind.SUPPORT) -z.price else z.price
            }

            val chosen = mutableListOf<SrZone>()
            for (z in directional) {
                if (chosen.size >= 3) break
                val close = chosen.any { abs(it.price - z.price) < minSpacing }
                if (!close && (z.methodKeys.size >= 2 || z.totalWeight >= 34.0)) chosen += z
            }
            if (chosen.size < 3) {
                for (z in directional) {
                    if (chosen.size >= 3) break
                    val close = chosen.any { abs(it.price - z.price) < minSpacing * 0.65 }
                    if (!close) chosen += z
                }
            }
            return chosen.sortedBy { z ->
                if (kind == KeyLevelKind.SUPPORT) -z.price else z.price
            }
        }

        fun toKeyLevel(z: SrZone, code: String, kind: KeyLevelKind): AutomaticKeyLevel {
            val distUsd = abs(z.price - currentPrice)
            val distPct = if (currentPrice > 0.0) (distUsd / currentPrice) * 100.0 else 0.0
            val strength = (24.0 + z.methodKeys.size * 15.0 + min(24.0, z.touches * 3.0) + min(12.0, z.totalWeight * 0.12))
                .roundToInt().coerceIn(25, 96)
            val strengthLabel = when {
                strength >= 82 -> "قوي جداً"
                strength >= 66 -> "قوي"
                strength >= 48 -> "متوسط"
                else -> "ضعيف"
            }
            val atrMult = if (atrUsd > 0.0) distUsd / atrUsd else distPct / 0.4
            val proximityLabel = when {
                atrMult <= 0.75 -> "قريب جداً (نطاق اختبار)"
                atrMult <= 1.6 -> "قريب"
                atrMult <= 3.2 -> "متوسط المسافة"
                else -> "بعيد نسبياً"
            }
            var bounce = 42.0 + (strength - 40.0) * 0.45
            val rsiVal = indicators.rsi.value
            if (kind == KeyLevelKind.RESISTANCE) {
                if (rsiVal != null && rsiVal >= 68.0) bounce += 7.0
                if (indicators.compositeDirection == MarketDirection.BULLISH && (indicators.compositeStrengthPercent ?: 50) >= 70) bounce -= 9.0
            } else {
                if (rsiVal != null && rsiVal <= 32.0) bounce += 7.0
                if (indicators.compositeDirection == MarketDirection.BEARISH && (indicators.compositeStrengthPercent ?: 50) >= 70) bounce -= 9.0
            }
            if (z.touches >= 6) bounce -= 6.0
            val bouncePct = bounce.roundToInt().coerceIn(24, 78)
            val breakoutPct = 100 - bouncePct
            val reason = "تلاقي ${z.methodsAr.joinToString(" + ")} (${z.detailsAr.joinToString("، ")}) مع ${z.touches} اختبارات فعلية."

            return AutomaticKeyLevel(
                code = code,
                kind = kind,
                price = z.price,
                strengthScore = strength,
                strengthLabelAr = strengthLabel,
                distanceUsd = distUsd,
                distancePercent = distPct,
                proximityLabelAr = proximityLabel,
                bounceProbabilityPercent = bouncePct,
                breakoutProbabilityPercent = breakoutPct,
                historicalTouches = z.touches,
                reasonAr = reason
            )
        }

        val supports = pickThree(KeyLevelKind.SUPPORT).mapIndexed { i, z -> toKeyLevel(z, "S${i + 1}", KeyLevelKind.SUPPORT) }
        val resistances = pickThree(KeyLevelKind.RESISTANCE).mapIndexed { i, z -> toKeyLevel(z, "R${i + 1}", KeyLevelKind.RESISTANCE) }
        val s1 = supports.firstOrNull()
        val r1 = resistances.firstOrNull()

        val summary = when {
            s1 != null && r1 != null ->
                "يتداول السعر الحالي (${fmtUsd(currentPrice)}) بين دعم S1 (${fmtUsd(s1.price)}) ومقاومة R1 (${fmtUsd(r1.price)})."
            s1 != null ->
                "أقرب دعم فعلي S1 عند ${fmtUsd(s1.price)} بينما السعر قرب قمم السلسلة."
            r1 != null ->
                "أقرب مقاومة فعلية R1 عند ${fmtUsd(r1.price)} بينما السعر قرب قيعان السلسلة."
            else -> "لا تتوفر مستويات كافية ضمن السلسلة الحالية."
        }

        return SupportResistanceReport(
            available = supports.isNotEmpty() || resistances.isNotEmpty(),
            currentPrice = currentPrice,
            atrUsd = atrUsd,
            candleCount = candles.size,
            supports = supports,
            resistances = resistances,
            nearestSupport = s1,
            nearestResistance = r1,
            pricePositionSummaryAr = summary
        )
    }
}

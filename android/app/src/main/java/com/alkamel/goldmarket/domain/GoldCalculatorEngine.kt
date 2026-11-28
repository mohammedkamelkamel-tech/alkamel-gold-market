package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.remote.SanaaDataOrigin
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot

enum class GoldWeightPreset(val labelAr: String, val grams: Double?) {
    GRAM_1("1 غرام", 1.0),
    GRAM_2("2 غرام", 2.0),
    GRAM_5("5 غرام", 5.0),
    GRAM_10("10 غرام", 10.0),
    GRAM_20("20 غرام", 20.0),
    GRAM_50("50 غرام", 50.0),
    GRAM_100("100 غرام", 100.0),
    OUNCE("أونصة", 31.1034768),
    CUSTOM("وزن مخصص", null)
}

enum class GoldKarat(val karat: Int, val labelAr: String, val purityRatio: Double) {
    K24(24, "عيار 24", 1.0),
    K22(22, "عيار 22", 22.0 / 24.0),
    K21(21, "عيار 21", 21.0 / 24.0),
    K18(18, "عيار 18", 18.0 / 24.0),
    K14(14, "عيار 14", 14.0 / 24.0),
    K12(12, "عيار 12", 12.0 / 24.0)
}

enum class PriceCertainty(val labelAr: String) {
    CONFIRMED("مؤكد (مباشر من مصادر صنعاء)"),
    ESTIMATED_CALCULATED("تقديري محسوب (مشتق من أسعار السوق)"),
    UNAVAILABLE("غير متوفر — بانتظار السعر المرجعي")
}

data class GoldCalculationResult(
    val grams: Double,
    val karat: GoldKarat,
    val globalPricePerGramUsd: Double?,
    val globalTotalUsd: Double?,
    val globalTotalYer: Double?,
    val globalCertainty: PriceCertainty,
    val localBuyPerGramYer: Double? = null,
    val localSellPerGramYer: Double? = null,
    val localBuyTotalYer: Double?,
    val localSellTotalYer: Double?,
    val localBuyTotalUsd: Double?,
    val localSellTotalUsd: Double?,
    val spreadYer: Double?,
    val spreadUsd: Double?,
    val spreadPercent: Double?,
    val localCertainty: PriceCertainty,
    val localReferenceNoteAr: String,
    val localSourceNameAr: String? = null,
    val localSourceUpdatedAtMillis: Long? = null,
    val isFromSanaaDirectSource: Boolean = false
)

object GoldCalculatorEngine {
    const val TROY_OUNCE_GRAMS = 31.1034768

    fun calculate(
        grams: Double,
        karat: GoldKarat,
        snapshot: CachedMarketSnapshot
    ): GoldCalculationResult {
        val safeGrams = grams.coerceAtLeast(0.0)
        val globalOunceUsd = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
        val globalEntity = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)
        val sanaaDirect = snapshot.sanaaDirectSnapshot
        val directFx = sanaaDirect?.fxReadings?.firstOrNull {
            it.pairCode == "USD_YER" && (it.sellYer != null || it.buyYer != null)
        }
        val usdToYer = snapshot.priceByKey(AssetKeys.FX_USD_YER)?.spotPrice
            ?: directFx?.sellYer
            ?: directFx?.buyYer

        // Global Calculation (from XAU/USD Troy Ounce)
        val globalGram24Usd = globalOunceUsd?.div(TROY_OUNCE_GRAMS)
        val globalGramKaratUsd = globalGram24Usd?.times(karat.purityRatio)
        val globalTotalUsd = globalGramKaratUsd?.times(safeGrams)
        val globalTotalYer = if (globalTotalUsd != null && usdToYer != null && usdToYer > 0.0) {
            globalTotalUsd * usdToYer
        } else {
            null
        }
        val globalCertainty = when {
            globalTotalUsd == null -> PriceCertainty.UNAVAILABLE
            karat == GoldKarat.K24 && globalEntity?.isConfirmed == true -> PriceCertainty.CONFIRMED
            else -> PriceCertainty.ESTIMATED_CALCULATED
        }

        // Priority 1: Actual Sana'a Direct Market Sources (boqash.com / WhatsApp channel)
        val sanaaDirectReading = sanaaDirect?.karatReadings?.firstOrNull { reading ->
            reading.karat == karat.karat &&
                reading.origin != SanaaDataOrigin.UNAVAILABLE &&
                (reading.buyYer != null || reading.sellYer != null || reading.spotYer != null)
        }

        // Priority 2: Stored Yemen/Sana'a local karat table
        val directLocal = snapshot.priceByKey(AssetKeys.localSanaaKarat(karat.karat))
        val fallbackLocal = snapshot.prices.firstOrNull { it.marketType == "LOCAL_SANAA" && it.karat != null }

        var localBuyPerGramYer: Double? = null
        var localSellPerGramYer: Double? = null
        var localCertainty = PriceCertainty.UNAVAILABLE
        var localNote = "لم يتم جلب سعر محلي لعيار ${karat.karat} في صنعاء بعد — اضغط تحديث لسحب أسعار السوق."
        var localSourceName: String? = null
        var localUpdatedAt: Long? = null
        var fromSanaaDirect = false

        if (sanaaDirectReading != null) {
            localBuyPerGramYer = sanaaDirectReading.buyYer
            localSellPerGramYer = sanaaDirectReading.sellYer ?: sanaaDirectReading.spotYer
            localSourceName = sanaaDirectReading.sourceNameAr
            localUpdatedAt = sanaaDirectReading.updatedAtMillis ?: sanaaDirect?.fetchedAtMillis
            fromSanaaDirect = true
            localCertainty = if (sanaaDirectReading.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE) {
                PriceCertainty.CONFIRMED
            } else {
                PriceCertainty.ESTIMATED_CALCULATED
            }
            localNote = if (sanaaDirectReading.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE) {
                "محسوب مباشرة بأسعار الشراء والبيع الفعلية لعيار ${karat.karat} في سوق صنعاء (${sanaaDirectReading.sourceNameAr})."
            } else {
                "مشتق من أسعار الشراء والبيع الفعلية المجلوبة لسوق صنعاء (${sanaaDirectReading.sourceNameAr})."
            }
        } else if (directLocal != null) {
            localBuyPerGramYer = directLocal.buyPrice
            localSellPerGramYer = directLocal.sellPrice ?: directLocal.spotPrice
            localSourceName = directLocal.sourceLabel
            localUpdatedAt = directLocal.updatedAtMillis
            localCertainty = if (directLocal.isConfirmed) {
                PriceCertainty.CONFIRMED
            } else {
                PriceCertainty.ESTIMATED_CALCULATED
            }
            localNote = if (directLocal.isConfirmed) {
                "مأخوذ مباشرة من السعر المؤكد المسجل لعيار ${karat.karat} في اليمن (${directLocal.sourceLabel})."
            } else {
                "مبني على قراءة تقديرية محفوظة لعيار ${karat.karat} (${directLocal.sourceLabel})."
            }
        } else if (fallbackLocal != null && fallbackLocal.karat != null) {
            val scaleFactor = karat.karat.toDouble() / fallbackLocal.karat.toDouble()
            localBuyPerGramYer = fallbackLocal.buyPrice?.times(scaleFactor)
            localSellPerGramYer = (fallbackLocal.sellPrice ?: fallbackLocal.spotPrice)?.times(scaleFactor)
            localSourceName = fallbackLocal.sourceLabel
            localUpdatedAt = fallbackLocal.updatedAtMillis
            localCertainty = PriceCertainty.ESTIMATED_CALCULATED
            localNote = "سعر تقديري محسوب رياضياً من سعر عيار ${fallbackLocal.karat} المسجل في اليمن."
        } else if (globalTotalYer != null && safeGrams > 0.0) {
            localSellPerGramYer = globalTotalYer / safeGrams
            localSourceName = "الأونصة العالمية × سعر الصرف"
            localUpdatedAt = globalEntity?.updatedAtMillis
            localCertainty = PriceCertainty.ESTIMATED_CALCULATED
            localNote = "سعر تقديري محسوب من الأونصة العالمية وسعر الصرف لعدم توفر تسعيرة مباشرة من صنعاء بعد."
        }

        val localBuyTotalYer = localBuyPerGramYer?.times(safeGrams)
        val localSellTotalYer = localSellPerGramYer?.times(safeGrams)

        val localBuyTotalUsd = if (localBuyTotalYer != null && usdToYer != null && usdToYer > 0.0) {
            localBuyTotalYer / usdToYer
        } else null

        val localSellTotalUsd = if (localSellTotalYer != null && usdToYer != null && usdToYer > 0.0) {
            localSellTotalYer / usdToYer
        } else null

        val spreadYer = if (localSellTotalYer != null && localBuyTotalYer != null) {
            localSellTotalYer - localBuyTotalYer
        } else null

        val spreadUsd = if (spreadYer != null && usdToYer != null && usdToYer > 0.0) {
            spreadYer / usdToYer
        } else null

        val spreadPercent = if (spreadYer != null && localSellTotalYer != null && localSellTotalYer > 0.0) {
            (spreadYer / localSellTotalYer) * 100.0
        } else null

        return GoldCalculationResult(
            grams = safeGrams,
            karat = karat,
            globalPricePerGramUsd = globalGramKaratUsd,
            globalTotalUsd = globalTotalUsd,
            globalTotalYer = globalTotalYer,
            globalCertainty = globalCertainty,
            localBuyPerGramYer = localBuyPerGramYer,
            localSellPerGramYer = localSellPerGramYer,
            localBuyTotalYer = localBuyTotalYer,
            localSellTotalYer = localSellTotalYer,
            localBuyTotalUsd = localBuyTotalUsd,
            localSellTotalUsd = localSellTotalUsd,
            spreadYer = spreadYer,
            spreadUsd = spreadUsd,
            spreadPercent = spreadPercent,
            localCertainty = localCertainty,
            localReferenceNoteAr = localNote,
            localSourceNameAr = localSourceName,
            localSourceUpdatedAtMillis = localUpdatedAt,
            isFromSanaaDirectSource = fromSanaaDirect
        )
    }
}

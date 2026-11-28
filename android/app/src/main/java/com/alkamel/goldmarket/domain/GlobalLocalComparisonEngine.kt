package com.alkamel.goldmarket.domain

import com.alkamel.goldmarket.data.remote.SanaaDataOrigin
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot

data class GlobalLocalComparisonResult(
    val karat: GoldKarat,
    val globalGramUsd: Double?,
    val localUsdToYerRate: Double?,
    val computedLocalRawYer: Double?,
    val actualLocalSellYer: Double?,
    val actualLocalBuyYer: Double?,
    val actualLocalIsConfirmed: Boolean,
    val actualLocalSourceAr: String?,
    val actualLocalUpdatedAtMillis: Long? = null,
    val isFromSanaaDirectSource: Boolean = false,
    val diffYer: Double?,
    val diffUsd: Double?,
    val diffPercent: Double?,
    val gapDirectionAr: String
)

data class GapExplanationFactor(
    val titleAr: String,
    val detailAr: String
)

object GlobalLocalComparisonEngine {

    val sanaaGapFactors: List<GapExplanationFactor> = listOf(
        GapExplanationFactor(
            titleAr = "خصوصية سعر الصرف في صنعاء واليمن",
            detailAr = "تختلف أسعار الصرف الميدانية في صنعاء عن أسعار الصرف الدولية المنشورة، مما ينعكس مباشرة على تحويل الأونصة العالمية إلى الريال اليمني."
        ),
        GapExplanationFactor(
            titleAr = "العرض والطلب المحلي",
            detailAr = "تزايد الطلب الموسمي أو شح المعروض من السبائك والعيارات يؤدي إلى اتساع العلاوة السعرية فوق سعر الذهب الخام العالمي."
        ),
        GapExplanationFactor(
            titleAr = "المصنعية والتشكيل",
            detailAr = "الذهب المشغول يحمل تكاليف صياغة وتصميم وهدر تصنيع، على عكس السعر العالمي الذي يقيس الذهب الخام الفوري (Spot)."
        ),
        GapExplanationFactor(
            titleAr = "تكاليف النقل والتأمين والتوريد",
            detailAr = "شحن وتأمين السبائك وتكاليف التسوية المالية ترفع الكلفة الفعلية لوصول الذهب إلى السوق المحلي."
        ),
        GapExplanationFactor(
            titleAr = "هامش التاجر ومخاطر التقلب",
            detailAr = "يحتسب الصاغة هامشاً بين الشراء والبيع لتغطية تكاليف التشغيل والتحوط ضد تذبذب السعر العالمي والصرف."
        ),
        GapExplanationFactor(
            titleAr = "ظروف السوق المحلية والسيولة",
            detailAr = "مستوى السيولة النقدية وسرعة تداول الريال اليمني تؤثر في الفارق بين السعر المحسوب وسعر البيع الفعلي."
        )
    )

    fun compare(
        karat: GoldKarat,
        snapshot: CachedMarketSnapshot
    ): GlobalLocalComparisonResult {
        val globalOunce = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
        val sanaaDirect = snapshot.sanaaDirectSnapshot
        val directFx = sanaaDirect?.fxReadings?.firstOrNull {
            it.pairCode == "USD_YER" && (it.sellYer != null || it.buyYer != null)
        }
        val localFx = snapshot.priceByKey(AssetKeys.FX_USD_YER)?.spotPrice
            ?: directFx?.sellYer
            ?: directFx?.buyYer

        val globalGramUsd = globalOunce?.div(GoldCalculatorEngine.TROY_OUNCE_GRAMS)?.times(karat.purityRatio)
        val computedLocalRawYer = if (globalGramUsd != null && localFx != null && localFx > 0.0) {
            globalGramUsd * localFx
        } else null

        // Priority 1: Actual Sana'a price fetched from boqash.com / WhatsApp channel
        val sanaaReading = sanaaDirect?.karatReadings?.firstOrNull { reading ->
            reading.karat == karat.karat &&
                reading.origin != SanaaDataOrigin.UNAVAILABLE &&
                (reading.sellYer != null || reading.spotYer != null || reading.buyYer != null)
        }
        val directLocal = snapshot.priceByKey(AssetKeys.localSanaaKarat(karat.karat))

        val isFromDirect = sanaaReading != null
        val actualSell = if (sanaaReading != null) {
            sanaaReading.sellYer ?: sanaaReading.spotYer ?: sanaaReading.buyYer
        } else {
            directLocal?.sellPrice ?: directLocal?.spotPrice
        }
        val actualBuy = if (sanaaReading != null) {
            sanaaReading.buyYer
        } else {
            directLocal?.buyPrice
        }
        val actualConfirmed = if (sanaaReading != null) {
            sanaaReading.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE
        } else {
            directLocal?.isConfirmed == true
        }
        val actualSource = if (sanaaReading != null) {
            sanaaReading.sourceNameAr
        } else {
            directLocal?.sourceLabel
        }
        val actualUpdatedAt = if (sanaaReading != null) {
            sanaaReading.updatedAtMillis ?: sanaaDirect?.fetchedAtMillis
        } else {
            directLocal?.updatedAtMillis
        }

        val diffYer = if (actualSell != null && computedLocalRawYer != null) {
            actualSell - computedLocalRawYer
        } else null

        val diffUsd = if (diffYer != null && localFx != null && localFx > 0.0) {
            diffYer / localFx
        } else null

        val diffPercent = if (diffYer != null && computedLocalRawYer != null && computedLocalRawYer > 0.0) {
            (diffYer / computedLocalRawYer) * 100.0
        } else null

        val gapDirectionAr = when {
            diffYer == null -> "غير متاح (بانتظار توفر السعر العالمي وسعر صرف صنعاء وسعر السوق الفعلي)"
            diffYer > 0.0 -> "سعر صنعاء الفعلي أعلى من السعر العالمي الخام المحسوب"
            diffYer < 0.0 -> "سعر صنعاء الفعلي أقل من السعر العالمي الخام المحسوب"
            else -> "مطابق تماماً للسعر العالمي المحسوب"
        }

        return GlobalLocalComparisonResult(
            karat = karat,
            globalGramUsd = globalGramUsd,
            localUsdToYerRate = localFx,
            computedLocalRawYer = computedLocalRawYer,
            actualLocalSellYer = actualSell,
            actualLocalBuyYer = actualBuy,
            actualLocalIsConfirmed = actualConfirmed,
            actualLocalSourceAr = actualSource,
            actualLocalUpdatedAtMillis = actualUpdatedAt,
            isFromSanaaDirectSource = isFromDirect,
            diffYer = diffYer,
            diffUsd = diffUsd,
            diffPercent = diffPercent,
            gapDirectionAr = gapDirectionAr
        )
    }
}

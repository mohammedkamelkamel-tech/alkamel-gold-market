package com.alkamel.goldmarket.data.remote

import org.json.JSONArray
import org.json.JSONObject

/**
 * Origin classification for every reading shown in the independent «صنعاء» section,
 * ensuring full transparency between direct local source extraction, computed estimates,
 * offline cached readings, and unavailable data (zero fabricated numbers).
 */
enum class SanaaDataOrigin(val code: String, val labelAr: String) {
    DIRECT_LOCAL_SOURCE(
        code = "DIRECT_LOCAL_SOURCE",
        labelAr = "مستخرج مباشرة من مصدر محلي"
    ),
    ESTIMATED_COMPUTED(
        code = "ESTIMATED_COMPUTED",
        labelAr = "محسوب تقديرياً من بيانات السوق"
    ),
    CACHED_OFFLINE(
        code = "CACHED_OFFLINE",
        labelAr = "محفوظ مسبقاً (بدون إنترنت)"
    ),
    UNAVAILABLE(
        code = "UNAVAILABLE",
        labelAr = "غير متوفر حالياً من مصدر مؤكد"
    );

    companion object {
        fun fromCode(raw: String?): SanaaDataOrigin =
            entries.firstOrNull { it.code == raw } ?: UNAVAILABLE
    }
}

data class SanaaDirectFxReading(
    val pairCode: String,
    val labelAr: String,
    val buyYer: Double?,
    val sellYer: Double?,
    val sourceNameAr: String,
    val sourceUrl: String? = null,
    val origin: SanaaDataOrigin,
    val updatedAtMillis: Long?
)

data class SanaaDirectKaratReading(
    val karat: Int,
    val labelAr: String,
    val buyYer: Double?,
    val sellYer: Double?,
    val spotYer: Double?,
    val sourceNameAr: String,
    val sourceUrl: String? = null,
    val origin: SanaaDataOrigin,
    val updatedAtMillis: Long?
)

data class SanaaDirectCoinReading(
    val titleAr: String,
    val buyYer: Double?,
    val sellYer: Double?,
    val sourceNameAr: String,
    val sourceUrl: String? = null,
    val origin: SanaaDataOrigin,
    val updatedAtMillis: Long?
)

data class SanaaPublishedBulletin(
    val titleAr: String,
    val snippetAr: String,
    val sourceNameAr: String,
    val sourceUrl: String? = null,
    val publishedTimeAr: String? = null,
    val fetchedAtMillis: Long
)

data class SanaaSourceCheckStatus(
    val sourceNameAr: String,
    val sourceUrl: String,
    val categoryAr: String,
    val reached: Boolean,
    val extractedSummaryAr: String,
    val checkedAtMillis: Long
)

data class SanaaDirectMarketSnapshot(
    val fetchedAtMillis: Long? = null,
    val isFromOfflineCache: Boolean = false,
    val overallStatusAr: String = "بانتظار التحديث من مصادر سوق صنعاء المباشرة",
    val primarySourceNameAr: String = "مصادر سوق صنعاء المحلية",
    val fxReadings: List<SanaaDirectFxReading> = emptyList(),
    val karatReadings: List<SanaaDirectKaratReading> = emptyList(),
    val coinReadings: List<SanaaDirectCoinReading> = emptyList(),
    val bulletins: List<SanaaPublishedBulletin> = emptyList(),
    val sourceStatuses: List<SanaaSourceCheckStatus> = emptyList()
)

object SanaaDirectSnapshotCodec {

    fun toJson(snapshot: SanaaDirectMarketSnapshot): String {
        val root = JSONObject()
        if (snapshot.fetchedAtMillis != null) {
            root.put("fetchedAtMillis", snapshot.fetchedAtMillis)
        }
        root.put("overallStatusAr", snapshot.overallStatusAr)
        root.put("primarySourceNameAr", snapshot.primarySourceNameAr)

        val fxArr = JSONArray()
        snapshot.fxReadings.forEach { fx ->
            fxArr.put(
                JSONObject().apply {
                    put("pairCode", fx.pairCode)
                    put("labelAr", fx.labelAr)
                    fx.buyYer?.let { put("buyYer", it) }
                    fx.sellYer?.let { put("sellYer", it) }
                    put("sourceNameAr", fx.sourceNameAr)
                    fx.sourceUrl?.let { put("sourceUrl", it) }
                    put("origin", fx.origin.code)
                    fx.updatedAtMillis?.let { put("updatedAtMillis", it) }
                }
            )
        }
        root.put("fxReadings", fxArr)

        val karatArr = JSONArray()
        snapshot.karatReadings.forEach { k ->
            karatArr.put(
                JSONObject().apply {
                    put("karat", k.karat)
                    put("labelAr", k.labelAr)
                    k.buyYer?.let { put("buyYer", it) }
                    k.sellYer?.let { put("sellYer", it) }
                    k.spotYer?.let { put("spotYer", it) }
                    put("sourceNameAr", k.sourceNameAr)
                    k.sourceUrl?.let { put("sourceUrl", it) }
                    put("origin", k.origin.code)
                    k.updatedAtMillis?.let { put("updatedAtMillis", it) }
                }
            )
        }
        root.put("karatReadings", karatArr)

        val coinArr = JSONArray()
        snapshot.coinReadings.forEach { c ->
            coinArr.put(
                JSONObject().apply {
                    put("titleAr", c.titleAr)
                    c.buyYer?.let { put("buyYer", it) }
                    c.sellYer?.let { put("sellYer", it) }
                    put("sourceNameAr", c.sourceNameAr)
                    c.sourceUrl?.let { put("sourceUrl", it) }
                    put("origin", c.origin.code)
                    c.updatedAtMillis?.let { put("updatedAtMillis", it) }
                }
            )
        }
        root.put("coinReadings", coinArr)

        val bulletinArr = JSONArray()
        snapshot.bulletins.forEach { b ->
            bulletinArr.put(
                JSONObject().apply {
                    put("titleAr", b.titleAr)
                    put("snippetAr", b.snippetAr)
                    put("sourceNameAr", b.sourceNameAr)
                    b.sourceUrl?.let { put("sourceUrl", it) }
                    b.publishedTimeAr?.let { put("publishedTimeAr", it) }
                    put("fetchedAtMillis", b.fetchedAtMillis)
                }
            )
        }
        root.put("bulletins", bulletinArr)

        val statusArr = JSONArray()
        snapshot.sourceStatuses.forEach { st ->
            statusArr.put(
                JSONObject().apply {
                    put("sourceNameAr", st.sourceNameAr)
                    put("sourceUrl", st.sourceUrl)
                    put("categoryAr", st.categoryAr)
                    put("reached", st.reached)
                    put("extractedSummaryAr", st.extractedSummaryAr)
                    put("checkedAtMillis", st.checkedAtMillis)
                }
            )
        }
        root.put("sourceStatuses", statusArr)

        return root.toString()
    }

    fun fromJson(raw: String?, isFromOfflineCache: Boolean): SanaaDirectMarketSnapshot? {
        if (raw.isNullOrBlank()) return null
        return runCatching {
            val root = JSONObject(raw)
            val fetchedAt = if (root.has("fetchedAtMillis")) root.optLong("fetchedAtMillis").takeIf { it > 0L } else null

            val fxList = mutableListOf<SanaaDirectFxReading>()
            val fxArr = root.optJSONArray("fxReadings")
            if (fxArr != null) {
                for (i in 0 until fxArr.length()) {
                    val o = fxArr.optJSONObject(i) ?: continue
                    fxList += SanaaDirectFxReading(
                        pairCode = o.optString("pairCode"),
                        labelAr = o.optString("labelAr"),
                        buyYer = o.optDoubleOrNull("buyYer"),
                        sellYer = o.optDoubleOrNull("sellYer"),
                        sourceNameAr = o.optString("sourceNameAr"),
                        sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() },
                        origin = SanaaDataOrigin.fromCode(o.optString("origin")),
                        updatedAtMillis = o.optLong("updatedAtMillis").takeIf { it > 0L }
                    )
                }
            }

            val karatList = mutableListOf<SanaaDirectKaratReading>()
            val karatArr = root.optJSONArray("karatReadings")
            if (karatArr != null) {
                for (i in 0 until karatArr.length()) {
                    val o = karatArr.optJSONObject(i) ?: continue
                    karatList += SanaaDirectKaratReading(
                        karat = o.optInt("karat"),
                        labelAr = o.optString("labelAr"),
                        buyYer = o.optDoubleOrNull("buyYer"),
                        sellYer = o.optDoubleOrNull("sellYer"),
                        spotYer = o.optDoubleOrNull("spotYer"),
                        sourceNameAr = o.optString("sourceNameAr"),
                        sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() },
                        origin = SanaaDataOrigin.fromCode(o.optString("origin")),
                        updatedAtMillis = o.optLong("updatedAtMillis").takeIf { it > 0L }
                    )
                }
            }

            val coinList = mutableListOf<SanaaDirectCoinReading>()
            val coinArr = root.optJSONArray("coinReadings")
            if (coinArr != null) {
                for (i in 0 until coinArr.length()) {
                    val o = coinArr.optJSONObject(i) ?: continue
                    coinList += SanaaDirectCoinReading(
                        titleAr = o.optString("titleAr"),
                        buyYer = o.optDoubleOrNull("buyYer"),
                        sellYer = o.optDoubleOrNull("sellYer"),
                        sourceNameAr = o.optString("sourceNameAr"),
                        sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() },
                        origin = SanaaDataOrigin.fromCode(o.optString("origin")),
                        updatedAtMillis = o.optLong("updatedAtMillis").takeIf { it > 0L }
                    )
                }
            }

            val bulletinList = mutableListOf<SanaaPublishedBulletin>()
            val bulletinArr = root.optJSONArray("bulletins")
            if (bulletinArr != null) {
                for (i in 0 until bulletinArr.length()) {
                    val o = bulletinArr.optJSONObject(i) ?: continue
                    bulletinList += SanaaPublishedBulletin(
                        titleAr = o.optString("titleAr"),
                        snippetAr = o.optString("snippetAr"),
                        sourceNameAr = o.optString("sourceNameAr"),
                        sourceUrl = o.optString("sourceUrl").takeIf { it.isNotBlank() },
                        publishedTimeAr = o.optString("publishedTimeAr").takeIf { it.isNotBlank() },
                        fetchedAtMillis = o.optLong("fetchedAtMillis", fetchedAt ?: 0L)
                    )
                }
            }

            val statusList = mutableListOf<SanaaSourceCheckStatus>()
            val statusArr = root.optJSONArray("sourceStatuses")
            if (statusArr != null) {
                for (i in 0 until statusArr.length()) {
                    val o = statusArr.optJSONObject(i) ?: continue
                    statusList += SanaaSourceCheckStatus(
                        sourceNameAr = o.optString("sourceNameAr"),
                        sourceUrl = o.optString("sourceUrl"),
                        categoryAr = o.optString("categoryAr"),
                        reached = o.optBoolean("reached", false),
                        extractedSummaryAr = o.optString("extractedSummaryAr"),
                        checkedAtMillis = o.optLong("checkedAtMillis", fetchedAt ?: 0L)
                    )
                }
            }

            SanaaDirectMarketSnapshot(
                fetchedAtMillis = fetchedAt,
                isFromOfflineCache = isFromOfflineCache,
                overallStatusAr = root.optString("overallStatusAr", "قراءة محفوظة محلياً"),
                primarySourceNameAr = root.optString("primarySourceNameAr", "مصادر سوق صنعاء المحلية"),
                fxReadings = fxList,
                karatReadings = karatList,
                coinReadings = coinList,
                bulletins = bulletinList,
                sourceStatuses = statusList
            )
        }.getOrNull()
    }

    private fun JSONObject.optDoubleOrNull(key: String): Double? {
        if (!has(key) || isNull(key)) return null
        val v = optDouble(key, Double.NaN)
        return if (v.isNaN() || v.isInfinite() || v <= 0.0) null else v
    }
}

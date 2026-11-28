package com.alkamel.goldmarket.data.remote

import com.alkamel.goldmarket.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

enum class GoldMarketProvider(
    val id: String,
    val labelAr: String,
    val requiresApiKey: Boolean
) {
    AUTO("auto", "تحديث مباشر من السوق", false),
    GOLDPRICE_ORG("goldprice_org", "GoldPrice.org", false),
    GOLD_API_COM("gold_api_com", "Gold-API.com", false),
    GOLDAPI_IO("goldapi_io", "GoldAPI.io", true),
    METALPRICE_API("metalprice_api", "MetalpriceAPI", true),
    TWELVEDATA("twelvedata", "Twelve Data", true);

    fun isConfigured(): Boolean = when (this) {
        GOLDAPI_IO -> BuildConfig.GOLDAPI_IO_KEY.isNotBlank()
        METALPRICE_API -> BuildConfig.METALPRICE_API_KEY.isNotBlank()
        TWELVEDATA -> BuildConfig.TWELVEDATA_API_KEY.isNotBlank()
        else -> true
    }
}

data class IntradayCandlePoint(
    val timestampMillis: Long,
    val price: Double
)

data class RemoteGlobalGoldResult(
    val ounceUsd: Double,
    val openUsd: Double?,
    val highUsd: Double?,
    val lowUsd: Double?,
    val previousCloseUsd: Double?,
    val changeUsd: Double?,
    val changePercent: Double?,
    val intradaySeries: List<IntradayCandlePoint>,
    val sourceLabelAr: String,
    val fetchedAtMillis: Long
)

data class RemoteFxResult(
    val usdToYerInternational: Double,
    val sourceLabelAr: String,
    val fetchedAtMillis: Long
)

/**
 * Fetches live global gold quotes, intraday candles, and international FX rates.
 * API keys are strictly injected from BuildConfig (local.properties / CI env) and never hardcoded.
 */
class MarketRemoteDataSource {

    private val webScraper = GoldWebScraperRepository()

    suspend fun fetchGlobalGold(
        provider: GoldMarketProvider
    ): Result<RemoteGlobalGoldResult> = withContext(Dispatchers.IO) {
        if (provider == GoldMarketProvider.AUTO) {
            val scraped = webScraper.scrapeGlobalGold()
            if (scraped.isSuccess) return@withContext scraped
        }

        val candidates = if (provider == GoldMarketProvider.AUTO) {
            buildList {
                add(GoldMarketProvider.GOLDPRICE_ORG)
                add(GoldMarketProvider.GOLD_API_COM)
                if (GoldMarketProvider.GOLDAPI_IO.isConfigured()) add(GoldMarketProvider.GOLDAPI_IO)
                if (GoldMarketProvider.TWELVEDATA.isConfigured()) add(GoldMarketProvider.TWELVEDATA)
                if (GoldMarketProvider.METALPRICE_API.isConfigured()) add(GoldMarketProvider.METALPRICE_API)
            }
        } else {
            listOf(provider)
        }

        var lastError: Throwable = IllegalStateException("تعذر الوصول لمصادر أسعار الذهب العالمية.")
        for (candidate in candidates) {
            val attempt = runCatching {
                when (candidate) {
                    GoldMarketProvider.GOLDPRICE_ORG -> fetchFromGoldPriceOrg()
                    GoldMarketProvider.GOLD_API_COM -> fetchFromGoldApiCom()
                    GoldMarketProvider.GOLDAPI_IO -> fetchFromGoldApiIo()
                    GoldMarketProvider.METALPRICE_API -> fetchFromMetalpriceApi()
                    GoldMarketProvider.TWELVEDATA -> fetchFromTwelveData()
                    GoldMarketProvider.AUTO -> fetchFromGoldPriceOrg()
                }
            }
            if (attempt.isSuccess) return@withContext attempt
            lastError = attempt.exceptionOrNull() ?: lastError
        }
        Result.failure(lastError)
    }

    suspend fun fetchInternationalFx(): Result<RemoteFxResult> = withContext(Dispatchers.IO) {
        runCatching {
            val body = httpGet("https://open.er-api.com/v6/latest/USD")
            val json = JSONObject(body)
            val rates = json.getJSONObject("rates")
            val yer = rates.optDouble("YER", -1.0)
            require(yer > 0.0) { "تعذر قراءة سعر الصرف الدولي من الاستجابة." }
            val tsUnix = json.optLong("time_last_update_unix", 0L)
            RemoteFxResult(
                usdToYerInternational = yer,
                sourceLabelAr = "Open Exchange Rates (مرجعي دولي — غير مطابق بالضرورة للسوق المحلي في اليمن)",
                fetchedAtMillis = if (tsUnix > 0L) tsUnix * 1000L else System.currentTimeMillis()
            )
        }
    }

    private fun fetchFromGoldPriceOrg(): RemoteGlobalGoldResult {
        val body = httpGet("https://data-asg.goldprice.org/dbXRates/USD")
        val root = JSONObject(body)
        val item = root.getJSONArray("items").getJSONObject(0)
        val price = item.optDouble("xauPrice", -1.0)
        require(price > 0.0) { "بيانات غير صالحة من GoldPrice.org" }

        val prevClose = item.optDouble("xauClose", Double.NaN).takeIf { !it.isNaN() && it > 0.0 }
        val chg = item.optDouble("chgXau", Double.NaN).takeIf { !it.isNaN() }
        val chgPct = item.optDouble("pcXau", Double.NaN).takeIf { !it.isNaN() }
        val intraday = fetchIntradayOptional()
        val ts = root.optLong("ts", 0L).takeIf { it > 0L } ?: System.currentTimeMillis()

        return RemoteGlobalGoldResult(
            ounceUsd = price,
            openUsd = intraday.openUsd ?: prevClose,
            highUsd = intraday.highUsd?.let { maxOf(it, price) },
            lowUsd = intraday.lowUsd?.let { minOf(it, price) },
            previousCloseUsd = prevClose ?: intraday.prevCloseUsd,
            changeUsd = chg ?: prevClose?.let { price - it },
            changePercent = chgPct ?: prevClose?.let { ((price - it) / it) * 100.0 },
            intradaySeries = intraday.points,
            sourceLabelAr = "GoldPrice.org (السعر العالمي الفوري)",
            fetchedAtMillis = ts
        )
    }

    private fun fetchFromGoldApiCom(): RemoteGlobalGoldResult {
        val body = httpGet("https://api.gold-api.com/price/XAU")
        val root = JSONObject(body)
        val price = root.optDouble("price", -1.0)
        require(price > 0.0) { "بيانات غير صالحة من Gold-API.com" }

        val intraday = fetchIntradayOptional()
        val prevClose = intraday.prevCloseUsd
        val chg = prevClose?.let { price - it }
        val chgPct = if (prevClose != null && prevClose > 0.0 && chg != null) (chg / prevClose) * 100.0 else null

        return RemoteGlobalGoldResult(
            ounceUsd = price,
            openUsd = intraday.openUsd ?: prevClose,
            highUsd = intraday.highUsd?.let { maxOf(it, price) },
            lowUsd = intraday.lowUsd?.let { minOf(it, price) },
            previousCloseUsd = prevClose,
            changeUsd = chg,
            changePercent = chgPct,
            intradaySeries = intraday.points,
            sourceLabelAr = "Gold-API.com (XAU/USD مباشر)",
            fetchedAtMillis = System.currentTimeMillis()
        )
    }

    private fun fetchFromGoldApiIo(): RemoteGlobalGoldResult {
        val key = BuildConfig.GOLDAPI_IO_KEY
        require(key.isNotBlank()) { "مفتاح GoldAPI.io غير مُعد في local.properties." }
        val body = httpGet(
            urlString = "https://www.goldapi.io/api/XAU/USD",
            headers = mapOf("x-access-token" to key)
        )
        val root = JSONObject(body)
        val price = root.optDouble("price", -1.0)
        require(price > 0.0) { "بيانات غير صالحة من GoldAPI.io" }
        val intraday = fetchIntradayOptional()

        return RemoteGlobalGoldResult(
            ounceUsd = price,
            openUsd = root.optDouble("open_price", Double.NaN).takeIf { !it.isNaN() && it > 0.0 } ?: intraday.openUsd,
            highUsd = root.optDouble("high_price", Double.NaN).takeIf { !it.isNaN() && it > 0.0 } ?: intraday.highUsd,
            lowUsd = root.optDouble("low_price", Double.NaN).takeIf { !it.isNaN() && it > 0.0 } ?: intraday.lowUsd,
            previousCloseUsd = root.optDouble("prev_close_price", Double.NaN).takeIf { !it.isNaN() && it > 0.0 },
            changeUsd = root.optDouble("ch", Double.NaN).takeIf { !it.isNaN() },
            changePercent = root.optDouble("chp", Double.NaN).takeIf { !it.isNaN() },
            intradaySeries = intraday.points,
            sourceLabelAr = "GoldAPI.io (OHLC رسمي)",
            fetchedAtMillis = root.optLong("timestamp", 0L).takeIf { it > 0L }?.times(1000L)
                ?: System.currentTimeMillis()
        )
    }

    private fun fetchFromMetalpriceApi(): RemoteGlobalGoldResult {
        val key = BuildConfig.METALPRICE_API_KEY
        require(key.isNotBlank()) { "مفتاح MetalpriceAPI غير مُعد في local.properties." }
        val body = httpGet("https://api.metalpriceapi.com/v1/latest?api_key=$key&base=USD&currencies=XAU")
        val root = JSONObject(body)
        val rates = root.getJSONObject("rates")
        val direct = rates.optDouble("USDXAU", -1.0)
        val inverted = rates.optDouble("XAU", -1.0).takeIf { it > 0.0 }?.let { 1.0 / it }
        val price = if (direct > 0.0) direct else inverted ?: -1.0
        require(price > 0.0) { "بيانات غير صالحة من MetalpriceAPI" }

        val intraday = fetchIntradayOptional()
        val prevClose = intraday.prevCloseUsd
        val chg = prevClose?.let { price - it }
        val chgPct = if (prevClose != null && prevClose > 0.0 && chg != null) (chg / prevClose) * 100.0 else null

        return RemoteGlobalGoldResult(
            ounceUsd = price,
            openUsd = intraday.openUsd ?: prevClose,
            highUsd = intraday.highUsd?.let { maxOf(it, price) },
            lowUsd = intraday.lowUsd?.let { minOf(it, price) },
            previousCloseUsd = prevClose,
            changeUsd = chg,
            changePercent = chgPct,
            intradaySeries = intraday.points,
            sourceLabelAr = "MetalpriceAPI (أسعار المعادن العالمية)",
            fetchedAtMillis = root.optLong("timestamp", 0L).takeIf { it > 0L }?.times(1000L)
                ?: System.currentTimeMillis()
        )
    }

    private fun fetchFromTwelveData(): RemoteGlobalGoldResult {
        val key = BuildConfig.TWELVEDATA_API_KEY
        require(key.isNotBlank()) { "مفتاح Twelve Data غير مُعد في local.properties." }
        val body = httpGet("https://api.twelvedata.com/quote?symbol=XAU/USD&apikey=$key")
        val root = JSONObject(body)
        val price = root.optString("close").toDoubleOrNull() ?: -1.0
        require(price > 0.0) { "بيانات غير صالحة من Twelve Data" }

        val intraday = fetchIntradayOptional()
        return RemoteGlobalGoldResult(
            ounceUsd = price,
            openUsd = root.optString("open").toDoubleOrNull(),
            highUsd = root.optString("high").toDoubleOrNull(),
            lowUsd = root.optString("low").toDoubleOrNull(),
            previousCloseUsd = root.optString("previous_close").toDoubleOrNull(),
            changeUsd = root.optString("change").toDoubleOrNull(),
            changePercent = root.optString("percent_change").toDoubleOrNull(),
            intradaySeries = intraday.points,
            sourceLabelAr = "Twelve Data (XAU/USD)",
            fetchedAtMillis = System.currentTimeMillis()
        )
    }

    private data class IntradayAux(
        val points: List<IntradayCandlePoint> = emptyList(),
        val openUsd: Double? = null,
        val highUsd: Double? = null,
        val lowUsd: Double? = null,
        val prevCloseUsd: Double? = null
    )

    private fun fetchIntradayOptional(): IntradayAux = runCatching {
        val body = httpGet("https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1h&range=1d")
        val result = JSONObject(body).getJSONObject("chart").getJSONArray("result").getJSONObject(0)
        val meta = result.optJSONObject("meta")
        val timestamps = result.optJSONArray("timestamp")
        val quote = result.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0)
        val closes = quote.optJSONArray("close")

        val points = mutableListOf<IntradayCandlePoint>()
        if (timestamps != null && closes != null) {
            val count = minOf(timestamps.length(), closes.length())
            for (i in 0 until count) {
                val c = closes.optDouble(i, Double.NaN)
                if (!c.isNaN() && c > 0.0) {
                    points += IntradayCandlePoint(timestamps.getLong(i) * 1000L, c)
                }
            }
        }

        IntradayAux(
            points = points,
            openUsd = meta?.optDouble("regularMarketOpen", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 },
            highUsd = meta?.optDouble("regularMarketDayHigh", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 },
            lowUsd = meta?.optDouble("regularMarketDayLow", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 },
            prevCloseUsd = meta?.optDouble("chartPreviousClose", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 }
        )
    }.getOrDefault(IntradayAux())

    private fun httpGet(
        urlString: String,
        headers: Map<String, String> = emptyMap()
    ): String {
        val connection = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 9000
            readTimeout = 9000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "AlKamelGoldMarket/4.0")
            headers.forEach { (k, v) -> setRequestProperty(k, v) }
        }
        try {
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).use { r -> r.readText() } } ?: ""
            if (code !in 200..299) {
                throw IllegalStateException("خطأ من المزود (HTTP $code)")
            }
            return text
        } finally {
            connection.disconnect()
        }
    }

    suspend fun fetchMarketCandles(
        timeframe: ChartTimeframe,
        range: ChartHistoricalRange,
        customFromEpochSec: Long? = null,
        customToEpochSec: Long? = null
    ): Result<RemoteCandlesResult> = withContext(Dispatchers.IO) {
        runCatching {
            val needs4hAggregation = timeframe == ChartTimeframe.H4
            val baseInterval = when (timeframe) {
                ChartTimeframe.M1 -> "1m"
                ChartTimeframe.M5 -> "5m"
                ChartTimeframe.M15 -> "15m"
                ChartTimeframe.M30 -> "30m"
                ChartTimeframe.H1, ChartTimeframe.H4 -> "60m"
                ChartTimeframe.D1 -> "1d"
                ChartTimeframe.W1 -> "1wk"
            }

            val query = if (
                range == ChartHistoricalRange.CUSTOM &&
                customFromEpochSec != null &&
                customToEpochSec != null &&
                customFromEpochSec < customToEpochSec
            ) {
                val spanDays = (customToEpochSec - customFromEpochSec) / 86400L
                val safeInterval = when {
                    timeframe == ChartTimeframe.M1 && spanDays > 7L -> if (spanDays > 60L) "1d" else "60m"
                    timeframe in listOf(ChartTimeframe.M5, ChartTimeframe.M15, ChartTimeframe.M30) && spanDays > 59L ->
                        if (spanDays > 700L) "1d" else "60m"
                    timeframe in listOf(ChartTimeframe.H1, ChartTimeframe.H4) && spanDays > 720L -> "1d"
                    else -> baseInterval
                }
                "interval=$safeInterval&period1=$customFromEpochSec&period2=$customToEpochSec"
            } else {
                val safeRange = when {
                    timeframe == ChartTimeframe.M1 -> if (range == ChartHistoricalRange.TODAY) "1d" else "5d"
                    timeframe in listOf(ChartTimeframe.M5, ChartTimeframe.M15, ChartTimeframe.M30) &&
                        range in listOf(ChartHistoricalRange.THREE_MONTHS, ChartHistoricalRange.SIX_MONTHS, ChartHistoricalRange.ONE_YEAR) -> "1mo"
                    timeframe == ChartTimeframe.D1 && range in listOf(ChartHistoricalRange.TODAY, ChartHistoricalRange.SEVEN_DAYS) -> "1mo"
                    timeframe == ChartTimeframe.W1 && range in listOf(ChartHistoricalRange.TODAY, ChartHistoricalRange.SEVEN_DAYS, ChartHistoricalRange.ONE_MONTH) -> "1y"
                    timeframe == ChartTimeframe.H4 && range == ChartHistoricalRange.TODAY -> "5d"
                    else -> range.yahooCode
                }
                "interval=$baseInterval&range=$safeRange"
            }

            val body = httpGet("https://query1.finance.yahoo.com/v8/finance/chart/GC=F?$query")
            val result = JSONObject(body).getJSONObject("chart").getJSONArray("result").getJSONObject(0)
            val timestamps = result.optJSONArray("timestamp")
            val quote = result.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0)
            val opens = quote.optJSONArray("open")
            val highs = quote.optJSONArray("high")
            val lows = quote.optJSONArray("low")
            val closes = quote.optJSONArray("close")
            val volumes = quote.optJSONArray("volume")

            val parsed = mutableListOf<OhlcvCandle>()
            if (timestamps != null && opens != null && highs != null && lows != null && closes != null) {
                val count = listOf(timestamps.length(), opens.length(), highs.length(), lows.length(), closes.length()).min()
                for (i in 0 until count) {
                    val o = opens.optDouble(i, Double.NaN)
                    val h = highs.optDouble(i, Double.NaN)
                    val l = lows.optDouble(i, Double.NaN)
                    val c = closes.optDouble(i, Double.NaN)
                    val v = volumes?.optDouble(i, Double.NaN)?.takeIf { !it.isNaN() && it >= 0.0 }
                    if (!o.isNaN() && !h.isNaN() && !l.isNaN() && !c.isNaN() && o > 0.0 && c > 0.0) {
                        parsed += OhlcvCandle(
                            timestampMillis = timestamps.getLong(i) * 1000L,
                            open = o,
                            high = maxOf(h, o, c),
                            low = minOf(l, o, c),
                            close = c,
                            volume = v
                        )
                    }
                }
            }

            val finalCandles = if (needs4hAggregation && query.startsWith("interval=60m")) {
                aggregateToFourHour(parsed)
            } else {
                parsed
            }

            require(finalCandles.isNotEmpty()) { "لم يُرجع المزود شموعاً صالحة لهذه الفترة." }
            val nonZeroVol = finalCandles.count { (it.volume ?: 0.0) > 0.0 }
            val reliableVolume = nonZeroVol >= maxOf(3, finalCandles.size / 4)

            RemoteCandlesResult(
                timeframe = timeframe,
                range = range,
                symbol = "XAU/USD (GC=F)",
                sourceLabelAr = "Yahoo Finance · عقود الذهب العالمية (GC=F)",
                hasReliableVolume = reliableVolume,
                candles = finalCandles,
                fetchedAtMillis = System.currentTimeMillis()
            )
        }
    }

    suspend fun fetchMultiTimeframeCandles(): Map<ChartTimeframe, List<OhlcvCandle>> =
        withContext(Dispatchers.IO) {
            val map = linkedMapOf<ChartTimeframe, List<OhlcvCandle>>()
            val defaults = mapOf(
                ChartTimeframe.M1 to ChartHistoricalRange.TODAY,
                ChartTimeframe.M5 to ChartHistoricalRange.SEVEN_DAYS,
                ChartTimeframe.M15 to ChartHistoricalRange.SEVEN_DAYS,
                ChartTimeframe.M30 to ChartHistoricalRange.ONE_MONTH,
                ChartTimeframe.H1 to ChartHistoricalRange.ONE_MONTH,
                ChartTimeframe.H4 to ChartHistoricalRange.THREE_MONTHS,
                ChartTimeframe.D1 to ChartHistoricalRange.ONE_YEAR,
                ChartTimeframe.W1 to ChartHistoricalRange.ONE_YEAR
            )
            ChartTimeframe.entries.forEach { tf ->
                val res = fetchMarketCandles(tf, defaults[tf] ?: ChartHistoricalRange.ONE_MONTH)
                map[tf] = res.getOrNull()?.candles.orEmpty()
            }
            map
        }

    private fun aggregateToFourHour(hourly: List<OhlcvCandle>): List<OhlcvCandle> {
        if (hourly.isEmpty()) return emptyList()
        val bucketSizeMs = 4L * 60L * 60L * 1000L
        return hourly
            .groupBy { (it.timestampMillis / bucketSizeMs) * bucketSizeMs }
            .toSortedMap()
            .map { (bucketStart, group) ->
                val vols = group.mapNotNull { it.volume }
                OhlcvCandle(
                    timestampMillis = bucketStart,
                    open = group.first().open,
                    high = group.maxOf { it.high },
                    low = group.minOf { it.low },
                    close = group.last().close,
                    volume = if (vols.isNotEmpty()) vols.sum() else null
                )
            }
    }

    suspend fun fetchMacroSignals(): Result<RemoteMacroSignalsResult> = withContext(Dispatchers.IO) {
        runCatching {
            val drivers = mutableListOf<RemoteMacroDriver>()
            fetchYahooMacroQuote("DX-Y.NYB", "مؤشر الدولار الأمريكي (DXY)", 0.18)?.let { drivers += it }
            fetchYahooMacroQuote("^TNX", "عائد السندات الأمريكية 10 سنوات (US10Y)", 0.60)?.let { drivers += it }
            val headlines = fetchGoldHeadlines()
            require(drivers.isNotEmpty() || headlines.isNotEmpty()) {
                "تعذر جلب المؤشرات الاقتصادية والأخبار الحقيقية حالياً."
            }
            RemoteMacroSignalsResult(
                available = true,
                sourceLabelAr = "Yahoo Finance Macro (DXY / US10Y) + موجز أخبار الذهب",
                drivers = drivers,
                headlines = headlines,
                fetchedAtMillis = System.currentTimeMillis()
            )
        }
    }

    private fun fetchYahooMacroQuote(
        symbol: String,
        labelAr: String,
        thresholdPct: Double
    ): RemoteMacroDriver? {
        return try {
            val encoded = java.net.URLEncoder.encode(symbol, "UTF-8")
            val body = httpGet("https://query1.finance.yahoo.com/v8/finance/chart/$encoded?interval=1d&range=5d")
            val result = JSONObject(body).getJSONObject("chart").getJSONArray("result").getJSONObject(0)
            val meta = result.optJSONObject("meta")
            val closesArr = result.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0).optJSONArray("close")
            val closes = mutableListOf<Double>()
            if (closesArr != null) {
                for (i in 0 until closesArr.length()) {
                    val v = closesArr.optDouble(i, Double.NaN)
                    if (!v.isNaN() && v > 0.0) closes += v
                }
            }
            val current = meta?.optDouble("regularMarketPrice", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 }
                ?: closes.lastOrNull()
                ?: return null
            val prev = if (closes.size >= 2) {
                closes[closes.size - 2]
            } else {
                meta?.optDouble("chartPreviousClose", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 }
                    ?: return null
            }
            val changePct = ((current - prev) / prev) * 100.0
            val impact = when {
                changePct <= -thresholdPct -> MacroGoldImpact.BULLISH
                changePct >= thresholdPct -> MacroGoldImpact.BEARISH
                else -> MacroGoldImpact.NEUTRAL
            }
            val summary = when (impact) {
                MacroGoldImpact.BULLISH -> if (symbol == "DX-Y.NYB") {
                    "تراجع مؤشر الدولار يدعم عادةً ارتفاع الذهب."
                } else {
                    "انخفاض عائد السندات الأمريكية يدعم جاذبية الذهب."
                }
                MacroGoldImpact.BEARISH -> if (symbol == "DX-Y.NYB") {
                    "ارتفاع مؤشر الدولار يضغط عادةً على أسعار الذهب."
                } else {
                    "ارتفاع عائد السندات الأمريكية يزيد الضغط على الذهب."
                }
                MacroGoldImpact.NEUTRAL -> "تغير محدود ذو أثر محايد حالياً."
            }
            RemoteMacroDriver(
                symbol = symbol,
                labelAr = labelAr,
                value = current,
                changePercent = changePct,
                goldImpact = impact,
                impactSummaryAr = summary
            )
        } catch (_: Throwable) {
            null
        }
    }

    private fun fetchGoldHeadlines(): List<RemoteMacroHeadline> {
        val urls = listOf(
            "https://news.google.com/rss/search?q=gold+price+XAU+OR+%22Federal+Reserve%22+gold&hl=en-US&gl=US&ceid=US:en",
            "https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F&region=US&lang=en-US"
        )
        val itemRegex = Regex("<item>([\\s\\S]*?)</item>")
        val titleRegex = Regex("<title>([\\s\\S]*?)</title>")
        val bullishKws = listOf("rate cut", "dovish", "inflation rises", "safe haven", "geopolitical", "central bank", "dollar falls", "weaker dollar", "gold rises", "gold surges", "record high")
        val bearishKws = listOf("rate hike", "hawkish", "stronger dollar", "dollar surges", "yields rise", "gold falls", "gold drops", "profit taking")

        for (url in urls) {
            val xml = runCatching { httpGet(url) }.getOrNull() ?: continue
            val list = itemRegex.findAll(xml).take(8).mapNotNull { match ->
                val rawTitle = titleRegex.find(match.groupValues[1])?.groupValues?.getOrNull(1) ?: return@mapNotNull null
                val cleanTitle = rawTitle
                    .replace(Regex("<!\\[CDATA\\[|\\]\\]>"), "")
                    .replace(Regex("<[^>]*>"), "")
                    .replace("&amp;", "&")
                    .replace("&quot;", "\"")
                    .replace("&#39;", "'")
                    .trim()
                if (cleanTitle.isBlank()) return@mapNotNull null
                val lower = cleanTitle.lowercase()
                val bull = bullishKws.count { lower.contains(it) }
                val bear = bearishKws.count { lower.contains(it) }
                val impact = when {
                    bull > bear -> MacroGoldImpact.BULLISH
                    bear > bull -> MacroGoldImpact.BEARISH
                    else -> MacroGoldImpact.NEUTRAL
                }
                RemoteMacroHeadline(title = cleanTitle, goldImpact = impact)
            }.toList()
            if (list.isNotEmpty()) return list
        }
        return emptyList()
    }

    suspend fun fetchEconomicNews(topic: NewsTopic = NewsTopic.ALL): Result<RemoteEconomicNewsResult> =
        withContext(Dispatchers.IO) {
            val jsoupResult = webScraper.scrapeEconomicNews(topic)
            if (jsoupResult.isSuccess) return@withContext jsoupResult

            runCatching {
                val query = when (topic) {
                    NewsTopic.ALL -> "gold+price+OR+Federal+Reserve+OR+inflation+OR+central+bank+gold+OR+geopolitical"
                    NewsTopic.GOLD -> "gold+price+XAU+bullion+market"
                    NewsTopic.FED_USD -> "%22Federal+Reserve%22+OR+%22interest+rates%22+OR+%22US+dollar%22+gold"
                    NewsTopic.INFLATION_JOBS -> "inflation+CPI+OR+unemployment+OR+GDP+jobs+report"
                    NewsTopic.CENTRAL_BANKS -> "%22central+bank%22+gold+reserves+buying"
                    NewsTopic.GEOPOLITICS -> "geopolitical+crisis+OR+war+OR+sanctions+gold+safe+haven"
                }
                val url = "https://news.google.com/rss/search?q=$query&hl=en-US&gl=US&ceid=US:en"
                val xml = httpGet(url, headers = mapOf("Accept" to "application/rss+xml, application/xml, text/xml"))
                val itemRegex = Regex("<item>([\\s\\S]*?)</item>")
                val titleRegex = Regex("<title>([\\s\\S]*?)</title>")
                val sourceRegex = Regex("<source[^>]*>([\\s\\S]*?)</source>")
                val pubDateRegex = Regex("<pubDate>([\\s\\S]*?)</pubDate>")
                val linkRegex = Regex("<link>([\\s\\S]*?)</link>")

                val bullishStrong = listOf("rate cut", "dovish", "central bank buys", "record high", "war", "conflict", "sanctions", "safe haven", "dollar plunges", "gold surges")
                val bullishMid = listOf("inflation", "weaker dollar", "dollar falls", "unemployment rises", "gold rises", "gold gains")
                val bearishStrong = listOf("rate hike", "hawkish", "stronger dollar", "dollar surges", "yields surge", "gold plunges", "gold tumbles")
                val bearishMid = listOf("yields rise", "strong jobs", "gold falls", "gold drops", "profit taking")

                fun cleanXml(raw: String?): String = raw.orEmpty()
                    .replace(Regex("<!\\[CDATA\\[|\\]\\]>"), "")
                    .replace(Regex("<[^>]*>"), "")
                    .replace("&amp;", "&")
                    .replace("&quot;", "\"")
                    .replace("&#39;", "'")
                    .replace("&apos;", "'")
                    .trim()

                val items = itemRegex.findAll(xml).take(18).mapIndexedNotNull { idx, match ->
                    val block = match.groupValues[1]
                    val title = cleanXml(titleRegex.find(block)?.groupValues?.getOrNull(1))
                    if (title.isBlank()) return@mapIndexedNotNull null
                    val source = cleanXml(sourceRegex.find(block)?.groupValues?.getOrNull(1)).ifBlank { "مصدر اقتصادي دولي" }
                    val pubDate = cleanXml(pubDateRegex.find(block)?.groupValues?.getOrNull(1)).ifBlank { null }
                    val rawLink = cleanXml(linkRegex.find(block)?.groupValues?.getOrNull(1))
                    val safeLink = rawLink.takeIf { it.startsWith("https://") || it.startsWith("http://") }

                    val lower = title.lowercase()
                    val bullScore = bullishStrong.count { lower.contains(it) } * 2 + bullishMid.count { lower.contains(it) }
                    val bearScore = bearishStrong.count { lower.contains(it) } * 2 + bearishMid.count { lower.contains(it) }
                    val diff = bullScore - bearScore
                    val direction = when {
                        diff > 0 -> NewsImpactDirection.POSITIVE
                        diff < 0 -> NewsImpactDirection.NEGATIVE
                        else -> NewsImpactDirection.NEUTRAL
                    }
                    val strength = when {
                        kotlin.math.abs(diff) >= 2 -> NewsImpactStrength.STRONG
                        kotlin.math.abs(diff) == 1 -> NewsImpactStrength.MEDIUM
                        else -> NewsImpactStrength.WEAK
                    }
                    val summaryAr = when (topic) {
                        NewsTopic.FED_USD -> "تطور اقتصادي متعلق بالسياسة النقدية الأمريكية والدولار صادر عن $source."
                        NewsTopic.INFLATION_JOBS -> "تقرير حول بيانات التضخم أو سوق العمل والنمو الاقتصادي صادر عن $source."
                        NewsTopic.CENTRAL_BANKS -> "مستجدات حول احتياطيات ومشتريات البنوك المركزية من الذهب من $source."
                        NewsTopic.GEOPOLITICS -> "تطور جيوسياسي أو أزمة دولية مؤثرة على الطلب على الملاذات الآمنة من $source."
                        else -> "خبر اقتصادي حقيقي متعلق بأسواق الذهب العالمية صادر عن $source."
                    }
                    val expectedEffectAr = when (direction) {
                        NewsImpactDirection.POSITIVE -> "أثر داعم محتمل للذهب عبر تعزيز الطلب على الملاذ الآمن أو إضعاف الدولار."
                        NewsImpactDirection.NEGATIVE -> "ضغط هبوطي محتمل على الذهب نتيجة قوة الدولار أو توقعات تشديد الفائدة."
                        NewsImpactDirection.NEUTRAL -> "أثر متوازن أو غير حاسم حالياً بانتظار تأكيد حركة السوق."
                    }

                    RemoteEconomicNewsItem(
                        id = "${topic.id}_$idx",
                        title = title,
                        source = source,
                        publishedAt = pubDate,
                        link = safeLink,
                        topicAr = topic.labelAr,
                        summaryAr = summaryAr,
                        expectedEffectAr = expectedEffectAr,
                        impactDirection = direction,
                        impactStrength = strength
                    )
                }.toList()

                require(items.isNotEmpty()) { "تعذر جلب الأخبار الاقتصادية الحقيقية حالياً." }
                RemoteEconomicNewsResult(
                    topic = topic,
                    sourceLabelAr = "موجز الأخبار الاقتصادية الدولية (RSS)",
                    items = items,
                    fetchedAtMillis = System.currentTimeMillis()
                )
            }
        }

    suspend fun fetchEconomicCalendar(): Result<RemoteEconomicCalendarResult> =
        withContext(Dispatchers.IO) {
            runCatching {
                val urls = listOf(
                    "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
                    "https://nfs.faireconomy.media/ff_calendar_nextweek.json"
                )
                val events = mutableListOf<RemoteEconomicCalendarEvent>()
                val seen = mutableSetOf<String>()

                for (url in urls) {
                    val body = runCatching { httpGet(url) }.getOrNull() ?: continue
                    val arr = org.json.JSONArray(body)
                    for (i in 0 until arr.length()) {
                        val obj = arr.optJSONObject(i) ?: continue
                        val title = obj.optString("title").trim()
                        val country = obj.optString("country").trim().uppercase()
                        val dateIso = obj.optString("date").trim()
                        if (title.isBlank() || dateIso.isBlank()) continue
                        val key = "${country}_${title}_$dateIso"
                        if (!seen.add(key)) continue

                        val rawImpact = obj.optString("impact").trim().lowercase()
                        val importance = when (rawImpact) {
                            "high" -> CalendarImportance.HIGH
                            "medium" -> CalendarImportance.MEDIUM
                            else -> CalendarImportance.LOW
                        }
                        val forecast = obj.optString("forecast").trim().ifBlank { null }
                        val previous = obj.optString("previous").trim().ifBlank { null }
                        val actual = obj.optString("actual").trim().ifBlank { null }
                        val lower = title.lowercase()

                        val titleAr = when {
                            lower.contains("cpi") -> "مؤشر أسعار المستهلكين (التضخم) – $title"
                            lower.contains("pce") -> "مؤشر نفقات الاستهلاك الشخصي (PCE) – $title"
                            lower.contains("non-farm") || lower.contains("nfp") -> "تقرير الوظائف غير الزراعية – $title"
                            lower.contains("unemployment") -> "معدل البطالة / إعانات البطالة – $title"
                            lower.contains("fomc") || lower.contains("federal funds") || lower.contains("interest rate") -> "قرار الفائدة / البنك المركزي – $title"
                            lower.contains("gdp") -> "الناتج المحلي الإجمالي (GDP) – $title"
                            lower.contains("retail sales") -> "مبيعات التجزئة – $title"
                            lower.contains("pmi") -> "مؤشر مديري المشتريات (PMI) – $title"
                            lower.contains("ppi") -> "مؤشر أسعار المنتجين (PPI) – $title"
                            else -> title
                        }

                        val countryAr = when (country) {
                            "USD" -> "الولايات المتحدة"
                            "EUR" -> "منطقة اليورو"
                            "GBP" -> "المملكة المتحدة"
                            "JPY" -> "اليابان"
                            "CNY" -> "الصين"
                            "CHF" -> "سويسرا"
                            "CAD" -> "كندا"
                            "AUD" -> "أستراليا"
                            else -> country
                        }

                        val goldImpactAr = when {
                            country == "USD" && importance == CalendarImportance.HIGH ->
                                "حدث أمريكي عالي التأثير؛ القراءة الأعلى من المتوقع تقوّي الدولار وتضغط على الذهب، والأضعف تدعم صعوده."
                            country == "USD" ->
                                "بيان اقتصادي أمريكي يؤثر على توقعات الدولار وعوائد السندات المرتبطة بالذهب."
                            else ->
                                "بيان اقتصادي مؤثر على شهية المخاطرة وحركة العملات العالمية مقابل الدولار والذهب."
                        }

                        val tsMillis = runCatching {
                            java.time.OffsetDateTime.parse(dateIso).toInstant().toEpochMilli()
                        }.getOrDefault(0L)

                        events += RemoteEconomicCalendarEvent(
                            id = key.hashCode().toString(),
                            title = title,
                            titleAr = titleAr,
                            countryCode = country,
                            countryNameAr = countryAr,
                            dateIso = dateIso,
                            timestampMillis = tsMillis,
                            importance = importance,
                            forecast = forecast,
                            previous = previous,
                            actual = actual,
                            goldImpactAr = goldImpactAr
                        )
                    }
                }

                require(events.isNotEmpty()) { "تعذر جلب أحداث التقويم الاقتصادي الحقيقية حالياً." }
                RemoteEconomicCalendarResult(
                    sourceLabelAr = "التقويم الاقتصادي العالمي (FairEconomy Feed)",
                    events = events.sortedBy { it.timestampMillis },
                    fetchedAtMillis = System.currentTimeMillis()
                )
            }
        }

    suspend fun fetchWatchlistQuotes(symbols: List<String>): Result<List<RemoteWatchlistQuote>> =
        withContext(Dispatchers.IO) {
            runCatching {
                val allowed = mapOf(
                    "GC=F" to Pair("الذهب العالمي (XAU/USD)", "USD"),
                    "SI=F" to Pair("الفضة العالمية (XAG/USD)", "USD"),
                    "DX-Y.NYB" to Pair("مؤشر الدولار الأمريكي (DXY)", "PTS"),
                    "^TNX" to Pair("عائد السندات الأمريكية 10 سنوات", "PCT"),
                    "PL=F" to Pair("البلاتين العالمي (XPT/USD)", "USD"),
                    "CL=F" to Pair("النفط الخام الأمريكي (WTI)", "USD"),
                    "EURUSD=X" to Pair("اليورو / الدولار (EUR/USD)", "USD"),
                    "GBPUSD=X" to Pair("الإسترليني / الدولار (GBP/USD)", "USD")
                )
                val quotes = mutableListOf<RemoteWatchlistQuote>()
                for (sym in symbols.distinct()) {
                    val metaInfo = allowed[sym] ?: continue
                    try {
                        val encoded = java.net.URLEncoder.encode(sym, "UTF-8")
                        val body = httpGet("https://query1.finance.yahoo.com/v8/finance/chart/$encoded?interval=1h&range=5d")
                        val result = JSONObject(body).getJSONObject("chart").getJSONArray("result").getJSONObject(0)
                        val meta = result.optJSONObject("meta")
                        val closesArr = result.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0).optJSONArray("close")
                        val points = mutableListOf<Double>()
                        if (closesArr != null) {
                            for (i in 0 until closesArr.length()) {
                                val v = closesArr.optDouble(i, Double.NaN)
                                if (!v.isNaN() && v > 0.0) points += v
                            }
                        }
                        val price = meta?.optDouble("regularMarketPrice", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 }
                            ?: points.lastOrNull()
                            ?: continue
                        val prev = meta?.optDouble("chartPreviousClose", Double.NaN)?.takeIf { !it.isNaN() && it > 0.0 }
                            ?: points.firstOrNull()
                        val chgPct = if (prev != null && prev > 0.0) ((price - prev) / prev) * 100.0 else null
                        quotes += RemoteWatchlistQuote(
                            symbol = sym,
                            titleAr = metaInfo.first,
                            currency = metaInfo.second,
                            price = price,
                            changePercent = chgPct,
                            sparkline = points.takeLast(24)
                        )
                    } catch (_: Throwable) {
                        // Ignore individual symbol failure so other watchlist quotes still load
                    }
                }
                quotes
            }
        }
}

enum class NewsTopic(val id: String, val labelAr: String) {
    ALL("all", "الكل"),
    GOLD("gold", "الذهب والأسواق"),
    FED_USD("fed_usd", "الفيدرالي والدولار"),
    INFLATION_JOBS("inflation_jobs", "التضخم والوظائف"),
    CENTRAL_BANKS("central_banks", "البنوك المركزية"),
    GEOPOLITICS("geopolitics", "الأزمات الجيوسياسية")
}

enum class NewsImpactDirection(val labelAr: String) {
    POSITIVE("إيجابي للذهب"),
    NEGATIVE("سلبي للذهب"),
    NEUTRAL("محايد للذهب")
}

enum class NewsImpactStrength(val labelAr: String) {
    STRONG("قوي"),
    MEDIUM("متوسط"),
    WEAK("ضعيف")
}

data class RemoteEconomicNewsItem(
    val id: String,
    val title: String,
    val source: String,
    val publishedAt: String?,
    val link: String?,
    val topicAr: String,
    val summaryAr: String,
    val expectedEffectAr: String,
    val impactDirection: NewsImpactDirection,
    val impactStrength: NewsImpactStrength
)

data class RemoteEconomicNewsResult(
    val topic: NewsTopic,
    val sourceLabelAr: String,
    val items: List<RemoteEconomicNewsItem>,
    val fetchedAtMillis: Long
)

enum class CalendarImportance(val labelAr: String) {
    HIGH("مرتفع"),
    MEDIUM("متوسط"),
    LOW("منخفض")
}

data class RemoteEconomicCalendarEvent(
    val id: String,
    val title: String,
    val titleAr: String,
    val countryCode: String,
    val countryNameAr: String,
    val dateIso: String,
    val timestampMillis: Long,
    val importance: CalendarImportance,
    val forecast: String?,
    val previous: String?,
    val actual: String?,
    val goldImpactAr: String
)

data class RemoteEconomicCalendarResult(
    val sourceLabelAr: String,
    val events: List<RemoteEconomicCalendarEvent>,
    val fetchedAtMillis: Long
)

data class RemoteWatchlistQuote(
    val symbol: String,
    val titleAr: String,
    val currency: String,
    val price: Double,
    val changePercent: Double?,
    val sparkline: List<Double>
)

enum class ChartTimeframe(val code: String) {
    M1("1m"),
    M5("5m"),
    M15("15m"),
    M30("30m"),
    H1("1H"),
    H4("4H"),
    D1("1D"),
    W1("1W")
}

enum class ChartHistoricalRange(val labelAr: String, val yahooCode: String) {
    TODAY("اليوم", "1d"),
    SEVEN_DAYS("7 أيام", "5d"),
    ONE_MONTH("شهر", "1mo"),
    THREE_MONTHS("3 أشهر", "3mo"),
    SIX_MONTHS("6 أشهر", "6mo"),
    ONE_YEAR("سنة", "1y"),
    CUSTOM("فترة مخصصة", "1mo")
}

data class OhlcvCandle(
    val timestampMillis: Long,
    val open: Double,
    val high: Double,
    val low: Double,
    val close: Double,
    val volume: Double?
)

data class RemoteCandlesResult(
    val timeframe: ChartTimeframe,
    val range: ChartHistoricalRange,
    val symbol: String,
    val sourceLabelAr: String,
    val hasReliableVolume: Boolean,
    val candles: List<OhlcvCandle>,
    val fetchedAtMillis: Long
)

enum class MacroGoldImpact { BULLISH, BEARISH, NEUTRAL }

data class RemoteMacroDriver(
    val symbol: String,
    val labelAr: String,
    val value: Double,
    val changePercent: Double,
    val goldImpact: MacroGoldImpact,
    val impactSummaryAr: String
)

data class RemoteMacroHeadline(
    val title: String,
    val goldImpact: MacroGoldImpact
)

data class RemoteMacroSignalsResult(
    val available: Boolean,
    val sourceLabelAr: String,
    val drivers: List<RemoteMacroDriver>,
    val headlines: List<RemoteMacroHeadline>,
    val fetchedAtMillis: Long
)




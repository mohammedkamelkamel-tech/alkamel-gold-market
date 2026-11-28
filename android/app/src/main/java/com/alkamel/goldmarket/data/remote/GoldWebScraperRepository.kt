package com.alkamel.goldmarket.data.remote

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import org.jsoup.parser.Parser
import kotlin.math.abs

data class ScrapedSanaaKaratQuote(
    val karat: Int,
    val spotYer: Double,
    val buyYer: Double? = null,
    val sellYer: Double? = null,
    val isConfirmed: Boolean,
    val sourceLabelAr: String
)

data class ScrapedSanaaLocalResult(
    val usdToYerRate: Double?,
    val usdToYerBuy: Double? = null,
    val usdToYerSell: Double? = null,
    val fxIsConfirmed: Boolean,
    val fxSourceLabelAr: String,
    val karatQuotes: Map<Int, ScrapedSanaaKaratQuote>,
    val sourceLabelAr: String,
    val fetchedAtMillis: Long
)

/**
 * Automated Jsoup Web-Scraping & Open RSS Data Engine for «الكامل – بورصة الذهب».
 * Reads live global gold prices, Yemen (Sana'a) gold & USD/YER tables, and Arabic/global
 * economic RSS feeds directly from open public websites with zero paid API keys.
 */
class GoldWebScraperRepository {

    companion object {
        private const val TROY_OUNCE_GRAMS = 31.1034768
        private const val TIMEOUT_MS = 10_000
        private const val USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

        const val ESTIMATED_MARKET_LABEL_AR = "سعر تقديري محسوب من بيانات السوق"
        private val SUPPORTED_KARATS = listOf(24, 22, 21, 18, 14, 12)
    }

    /**
     * 1. Global Gold Spot & Intraday Auto-Scraper (Jsoup HTML + Public Open Endpoints).
     * Tries multiple open websites in sequence without requiring any paid API key.
     */
    suspend fun scrapeGlobalGold(): Result<RemoteGlobalGoldResult> = withContext(Dispatchers.IO) {
        val scrapers: List<Pair<String, () -> RemoteGlobalGoldResult?>> = listOf(
            "LivePriceOfGold.com" to { scrapeGlobalFromLivePriceOfGold() },
            "GoldPrice.org" to { scrapeGlobalFromGoldPriceOrg() },
            "Investing.com" to { scrapeGlobalFromInvesting() },
            "Gold-API.com" to { scrapeGlobalFromGoldApiCom() }
        )

        var lastErr: Throwable = IllegalStateException("تعذر سحب أسعار الذهب العالمية من المواقع العامة حالياً.")
        for ((_, scraper) in scrapers) {
            try {
                val res = scraper()
                if (res != null && res.ounceUsd in 1000.0..15000.0) {
                    return@withContext Result.success(res)
                }
            } catch (t: Throwable) {
                lastErr = t
            }
        }
        Result.failure(lastErr)
    }

    /**
     * 2. Yemen (Sana'a) Local Gold & USD/YER Auto-Scraper.
     * Priority 1: User-saved manual Sana'a USD/YER exchange rate (always honored and never overwritten).
     * Priority 2: Real Yemeni local exchange websites for Sana'a (realistic market range 480..650 YER).
     * Discards global tables that use the obsolete ~236-250 official rate and calculates accurate
     * Sana'a karat prices (24, 22, 21, 18, 14, 12) from global ounce × real Sana'a FX.
     */
    suspend fun scrapeSanaaLocalMarket(
        globalOunceUsd: Double?,
        userManualSanaaFx: Double? = null
    ): Result<ScrapedSanaaLocalResult> = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val hasManualFx = userManualSanaaFx != null && userManualSanaaFx > 0.0

        // Step A: Determine Sana'a USD/YER rate (Manual priority -> Real Yemeni exchange sites)
        var effectiveFx: Double?
        var fxBuy: Double? = null
        var fxSell: Double? = null
        var fxConfirmed: Boolean
        var fxSource: String

        if (hasManualFx) {
            effectiveFx = userManualSanaaFx
            fxSell = userManualSanaaFx
            fxConfirmed = true
            fxSource = "سعر صرف صنعاء المحدد يدوياً"
        } else {
            val fxScrape = scrapeSanaaUsdToYerRate()
            effectiveFx = fxScrape?.rate
            fxBuy = fxScrape?.buy
            fxSell = fxScrape?.sell
            fxConfirmed = fxScrape?.isConfirmed ?: false
            fxSource = fxScrape?.sourceLabelAr ?: "غير متاح تلقائياً — يُنصح بتحديد سعر الدولار في صنعاء"
        }

        // Step B: Scrape published Yemen gold tables ONLY when manual FX is not overriding them,
        // and discard any table whose implied FX rate is below 450 YER (e.g. old ~236-250 official rate).
        var validTableScrape: ScrapedYemenTable? = null
        if (!hasManualFx) {
            val rawTable = scrapeYemenGoldTableFromLivePriceOfGold()
                ?: scrapeYemenGoldTableFromGoldPriceEra()
                ?: scrapeYemenGoldTableFromGoldPriceZ()

            if (rawTable != null) {
                val k24Yer = rawTable.karatsYer[24]
                val impliedFx = if (k24Yer != null && globalOunceUsd != null && globalOunceUsd > 0.0) {
                    k24Yer / (globalOunceUsd / TROY_OUNCE_GRAMS)
                } else {
                    null
                }
                // Reject international-rate tables (~236-250 YER) or Aden-rate tables (> 900 YER)
                val isRealisticSanaaTable = impliedFx != null && impliedFx in 450.0..850.0
                if (isRealisticSanaaTable) {
                    validTableScrape = rawTable
                    if (effectiveFx == null) {
                        effectiveFx = impliedFx
                        fxConfirmed = false
                        fxSource = "مشتق من جدول ${rawTable.sourceNameAr} ($ESTIMATED_MARKET_LABEL_AR)"
                    }
                }
            }
        }

        // Step C: Build quotes for all 6 karats (24, 22, 21, 18, 14, 12)
        val quotes = linkedMapOf<Int, ScrapedSanaaKaratQuote>()
        for (karat in SUPPORTED_KARATS) {
            val scrapedYer = validTableScrape?.karatsYer?.get(karat)
            if (scrapedYer != null && scrapedYer > 1000.0) {
                val spreadRatio = 0.012
                quotes[karat] = ScrapedSanaaKaratQuote(
                    karat = karat,
                    spotYer = scrapedYer,
                    buyYer = scrapedYer * (1.0 - spreadRatio),
                    sellYer = scrapedYer,
                    isConfirmed = true,
                    sourceLabelAr = "${validTableScrape.sourceNameAr} (جدول أسعار الذهب في اليمن)"
                )
            } else if (globalOunceUsd != null && globalOunceUsd > 0.0 && effectiveFx != null && effectiveFx > 0.0) {
                val gramUsd = (globalOunceUsd / TROY_OUNCE_GRAMS) * (karat.toDouble() / 24.0)
                val estimatedYer = gramUsd * effectiveFx
                quotes[karat] = ScrapedSanaaKaratQuote(
                    karat = karat,
                    spotYer = estimatedYer,
                    buyYer = null,
                    sellYer = null,
                    isConfirmed = false,
                    sourceLabelAr = if (hasManualFx) {
                        "محسوب وفق سعر صرف صنعاء المحدد يدوياً ($ESTIMATED_MARKET_LABEL_AR)"
                    } else {
                        ESTIMATED_MARKET_LABEL_AR
                    }
                )
            }
        }

        if (quotes.isEmpty() && effectiveFx == null) {
            return@withContext Result.failure(
                IllegalStateException("تعذر سحب سعر الصرف الفعلي لصنعاء تلقائياً. يمكنك تحديد سعر الدولار في صنعاء مباشرة من زر التحديد اليدوي.")
            )
        }

        val overallSource = when {
            validTableScrape != null -> "${validTableScrape.sourceNameAr} · $fxSource"
            effectiveFx != null -> "$ESTIMATED_MARKET_LABEL_AR ($fxSource)"
            else -> ESTIMATED_MARKET_LABEL_AR
        }

        Result.success(
            ScrapedSanaaLocalResult(
                usdToYerRate = effectiveFx,
                usdToYerBuy = fxBuy,
                usdToYerSell = fxSell,
                fxIsConfirmed = fxConfirmed,
                fxSourceLabelAr = fxSource,
                karatQuotes = quotes,
                sourceLabelAr = overallSource,
                fetchedAtMillis = now
            )
        )
    }

    /**
     * 3. Economic News RSS Auto-Scraper via Jsoup XML Parser.
     * Pulls open Arabic & global RSS feeds (Investing Arabic, FXStreet, Google News Arabic/Global)
     * and classifies each headline's impact on gold automatically via bilingual keyword analysis.
     */
    suspend fun scrapeEconomicNews(
        topic: NewsTopic = NewsTopic.ALL
    ): Result<RemoteEconomicNewsResult> = withContext(Dispatchers.IO) {
        val feeds = buildNewsRssFeeds(topic)
        val collected = mutableListOf<RemoteEconomicNewsItem>()
        val seenTitles = mutableSetOf<String>()
        val usedSources = linkedSetOf<String>()

        for ((feedLabel, url) in feeds) {
            try {
                val doc = Jsoup.connect(url)
                    .userAgent(USER_AGENT)
                    .timeout(TIMEOUT_MS)
                    .parser(Parser.xmlParser())
                    .get()

                val items = doc.select("item")
                var addedFromFeed = 0
                for (item in items) {
                    if (addedFromFeed >= 10 || collected.size >= 22) break
                    val rawTitle = item.selectFirst("title")?.text().orEmpty().trim()
                    val title = Jsoup.parse(rawTitle).text().trim()
                    if (title.isBlank()) continue
                    val dedupKey = title.lowercase().take(70)
                    if (!seenTitles.add(dedupKey)) continue

                    val rawDesc = item.selectFirst("description")?.text().orEmpty()
                    val cleanDesc = Jsoup.parse(rawDesc).text().trim()
                    val pubDate = item.selectFirst("pubDate")?.text()?.trim()?.ifBlank { null }
                    val rawLink = item.selectFirst("link")?.text()?.trim().orEmpty()
                    val safeLink = rawLink.takeIf { it.startsWith("https://") || it.startsWith("http://") }
                    val rssSource = item.selectFirst("source")?.text()?.trim()?.ifBlank { null } ?: feedLabel

                    val (direction, strength) = classifyGoldNewsImpact("$title $cleanDesc")
                    val summaryAr = buildNewsSummaryAr(cleanDesc, topic, rssSource)
                    val expectedEffectAr = when (direction) {
                        NewsImpactDirection.POSITIVE -> "أثر داعم للذهب (إيجابي) عبر تعزيز الطلب على الملاذ الآمن أو ضعف الدولار وتوقعات خفض الفائدة."
                        NewsImpactDirection.NEGATIVE -> "ضغط هبوطي محتمل على الذهب (سلبي) نتيجة قوة الدولار أو ارتفاع عوائد السندات وتشديد الفائدة."
                        NewsImpactDirection.NEUTRAL -> "أثر متوازن أو محايد حالياً بانتظار تأكيد حركة الأسواق."
                    }

                    collected += RemoteEconomicNewsItem(
                        id = "${topic.id}_${collected.size}_${title.hashCode()}",
                        title = title,
                        source = rssSource,
                        publishedAt = pubDate,
                        link = safeLink,
                        topicAr = topic.labelAr,
                        summaryAr = summaryAr,
                        expectedEffectAr = expectedEffectAr,
                        impactDirection = direction,
                        impactStrength = strength
                    )
                    addedFromFeed++
                }
                if (addedFromFeed > 0) usedSources += feedLabel
                if (collected.size >= 16) break
            } catch (_: Throwable) {
                // Continue gracefully to next open RSS feed
            }
        }

        if (collected.isEmpty()) {
            return@withContext Result.failure(
                IllegalStateException("تعذر جلب خلاصات الأخبار الاقتصادية المفتوحة حالياً.")
            )
        }

        Result.success(
            RemoteEconomicNewsResult(
                topic = topic,
                sourceLabelAr = usedSources.joinToString(" · ").ifBlank { "خلاصات الأخبار الاقتصادية المفتوحة (RSS)" },
                items = collected,
                fetchedAtMillis = System.currentTimeMillis()
            )
        )
    }

    // ------------------------------------------------------------------------
    // Global Gold Scrapers (Jsoup HTML + Open Market Endpoints)
    // ------------------------------------------------------------------------

    private fun scrapeGlobalFromLivePriceOfGold(): RemoteGlobalGoldResult? {
        val doc = fetchHtml("https://www.livepriceofgold.com/usa-gold-price.html")
        val ounceUsd = extractOunceUsdFromLivePriceOfGold(doc) ?: return null
        val intraday = fetchIntradayOptional()
        val prevClose = intraday.prevCloseUsd
        val chg = prevClose?.let { ounceUsd - it }
        val chgPct = if (prevClose != null && prevClose > 0.0 && chg != null) (chg / prevClose) * 100.0 else null

        return RemoteGlobalGoldResult(
            ounceUsd = ounceUsd,
            openUsd = intraday.openUsd ?: prevClose,
            highUsd = intraday.highUsd?.let { maxOf(it, ounceUsd) },
            lowUsd = intraday.lowUsd?.let { minOf(it, ounceUsd) },
            previousCloseUsd = prevClose,
            changeUsd = chg,
            changePercent = chgPct,
            intradaySeries = intraday.points,
            sourceLabelAr = "LivePriceOfGold.com (تحديث مباشر من السوق)",
            fetchedAtMillis = System.currentTimeMillis()
        )
    }

    private fun extractOunceUsdFromLivePriceOfGold(doc: Document): Double? {
        // 1. Check structured table rows for "Ounce" / "Gold Price per Ounce"
        for (row in doc.select("table tr")) {
            val rowText = row.text().lowercase()
            if (rowText.contains("ounce") || rowText.contains("xau")) {
                val nums = extractNumbers(row.text()).filter { it in 1000.0..15000.0 }
                if (nums.isNotEmpty()) return nums.first()
            }
        }
        // 2. Check known price spans or 24K gram row and scale to troy ounce
        for (row in doc.select("table tr")) {
            val rowText = row.text().lowercase()
            if ((rowText.contains("24k") || rowText.contains("24 karat")) && rowText.contains("gram")) {
                val gram24 = extractNumbers(row.text()).firstOrNull { it in 40.0..500.0 }
                if (gram24 != null) return gram24 * TROY_OUNCE_GRAMS
            }
        }
        // 3. Fallback: scan elements with id/class containing gold/ounce/price
        for (el in doc.select("[id*=ounce], [class*=ounce], [id*=gxau], .data-table td")) {
            val candidate = extractNumbers(el.text()).firstOrNull { it in 1000.0..15000.0 }
            if (candidate != null) return candidate
        }
        return null
    }

    private fun scrapeGlobalFromInvesting(): RemoteGlobalGoldResult? {
        val doc = fetchHtml("https://www.investing.com/commodities/gold")
        val selectors = listOf(
            "[data-test=instrument-price-last]",
            "#last_last",
            ".instrument-price_last__KQzyA",
            "span[data-test*=price]"
        )
        var ounceUsd: Double? = null
        for (sel in selectors) {
            val text = doc.selectFirst(sel)?.text().orEmpty()
            val parsed = extractNumbers(text).firstOrNull { it in 1000.0..15000.0 }
            if (parsed != null) {
                ounceUsd = parsed
                break
            }
        }
        if (ounceUsd == null) {
            val metaDesc = doc.selectFirst("meta[name=description]")?.attr("content").orEmpty()
            ounceUsd = extractNumbers(metaDesc).firstOrNull { it in 1000.0..15000.0 }
        }
        val finalOunce = ounceUsd ?: return null
        val intraday = fetchIntradayOptional()
        val prevClose = intraday.prevCloseUsd
        val chg = prevClose?.let { finalOunce - it }
        val chgPct = if (prevClose != null && prevClose > 0.0 && chg != null) (chg / prevClose) * 100.0 else null

        return RemoteGlobalGoldResult(
            ounceUsd = finalOunce,
            openUsd = intraday.openUsd ?: prevClose,
            highUsd = intraday.highUsd?.let { maxOf(it, finalOunce) },
            lowUsd = intraday.lowUsd?.let { minOf(it, finalOunce) },
            previousCloseUsd = prevClose,
            changeUsd = chg,
            changePercent = chgPct,
            intradaySeries = intraday.points,
            sourceLabelAr = "Investing.com (تحديث مباشر من السوق)",
            fetchedAtMillis = System.currentTimeMillis()
        )
    }

    private fun scrapeGlobalFromGoldPriceOrg(): RemoteGlobalGoldResult? {
        val body = Jsoup.connect("https://data-asg.goldprice.org/dbXRates/USD")
            .userAgent(USER_AGENT)
            .timeout(TIMEOUT_MS)
            .ignoreContentType(true)
            .execute()
            .body()
        val root = JSONObject(body)
        val item = root.getJSONArray("items").getJSONObject(0)
        val price = item.optDouble("xauPrice", -1.0)
        if (price !in 1000.0..15000.0) return null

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
            sourceLabelAr = "GoldPrice.org (السعر العالمي المفتوح)",
            fetchedAtMillis = ts
        )
    }

    private fun scrapeGlobalFromGoldApiCom(): RemoteGlobalGoldResult? {
        val body = Jsoup.connect("https://api.gold-api.com/price/XAU")
            .userAgent(USER_AGENT)
            .timeout(TIMEOUT_MS)
            .ignoreContentType(true)
            .execute()
            .body()
        val root = JSONObject(body)
        val price = root.optDouble("price", -1.0)
        if (price !in 1000.0..15000.0) return null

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

    // ------------------------------------------------------------------------
    // Yemen (Sana'a) Local Gold & USD/YER Scrapers (Jsoup HTML)
    // ------------------------------------------------------------------------

    private data class ScrapedYemenTable(
        val sourceNameAr: String,
        val karatsYer: Map<Int, Double>
    )

    private data class ScrapedFxInfo(
        val rate: Double,
        val buy: Double? = null,
        val sell: Double? = null,
        val isConfirmed: Boolean,
        val sourceLabelAr: String
    )

    private fun scrapeYemenGoldTableFromLivePriceOfGold(): ScrapedYemenTable? {
        return try {
            val doc = fetchHtml("https://www.livepriceofgold.com/yemen-gold-price.html")
            val parsed = parseKaratTableYer(doc)
            if (parsed.isNotEmpty()) ScrapedYemenTable("LivePriceOfGold.com", parsed) else null
        } catch (_: Throwable) {
            null
        }
    }

    private fun scrapeYemenGoldTableFromGoldPriceEra(): ScrapedYemenTable? {
        val urls = listOf(
            "https://goldpriceera.com/gold-price-in-yemen/",
            "https://ar.goldpriceera.com/gold-price-in-yemen/",
            "https://yemen.gold-price-today.com/"
        )
        for (url in urls) {
            try {
                val doc = fetchHtml(url)
                val parsed = parseKaratTableYer(doc)
                if (parsed.isNotEmpty()) {
                    val siteName = when {
                        url.contains("goldpriceera") -> "GoldPriceEra.com"
                        else -> "Gold-Price-Today (اليمن)"
                    }
                    return ScrapedYemenTable(siteName, parsed)
                }
            } catch (_: Throwable) {
                // Try next site
            }
        }
        return null
    }

    private fun scrapeYemenGoldTableFromGoldPriceZ(): ScrapedYemenTable? {
        return try {
            val doc = fetchHtml("https://goldpricez.com/ye/gram")
            val parsed = parseKaratTableYer(doc)
            if (parsed.isNotEmpty()) ScrapedYemenTable("GoldPriceZ.com", parsed) else null
        } catch (_: Throwable) {
            null
        }
    }

    /**
     * Parses HTML tables (both English and Arabic) looking for gram prices of gold karats
     * 24, 22, 21, 18, 14, 12 denominated in Yemeni Rial (YER).
     */
    private fun parseKaratTableYer(doc: Document): Map<Int, Double> {
        val result = linkedMapOf<Int, Double>()
        val rows = doc.select("table tr")
        for (row in rows) {
            val cells = row.select("td, th")
            if (cells.size < 2) continue
            val labelText = cells.first()?.text().orEmpty().lowercase()
            // Skip ounce / kilo / tola / pound rows to ensure we only capture per-gram prices
            if (labelText.contains("ounce") || labelText.contains("أوقية") || labelText.contains("أونصة") ||
                labelText.contains("kilo") || labelText.contains("كيلو") || labelText.contains("tola") ||
                labelText.contains("جنيه") || labelText.contains("pound")
            ) {
                continue
            }

            val matchedKarat = detectKaratFromLabel(labelText) ?: continue
            if (result.containsKey(matchedKarat)) continue

            // Extract YER value from subsequent cells (plausible per-gram YER price range: 5,000 .. 500,000 YER)
            for (cIdx in 1 until cells.size) {
                val cellText = cells[cIdx].text()
                // Ignore USD columns
                if (cellText.contains("$") || cellText.lowercase().contains("usd")) continue
                val price = extractNumbers(cellText).firstOrNull { it in 5_000.0..500_000.0 }
                if (price != null) {
                    result[matchedKarat] = price
                    break
                }
            }
        }
        return result
    }

    private fun detectKaratFromLabel(labelLower: String): Int? {
        val normalized = normalizeArabicDigits(labelLower)
        for (k in SUPPORTED_KARATS) {
            val patterns = listOf(
                "\\b${k}k\\b",
                "\\b${k}\\s*karat",
                "\\bkarat\\s*${k}\\b",
                "عيار\\s*${k}\\b",
                "ذهب\\s*${k}\\b",
                "\\b${k}\\s*عيار"
            )
            if (patterns.any { Regex(it).containsMatchIn(normalized) }) {
                return k
            }
        }
        return null
    }

    private fun scrapeSanaaUsdToYerRate(): ScrapedFxInfo? {
        val candidates = listOf(
            "ye-rial.com (صرف صنعاء)" to "https://ye-rial.com/",
            "exrye.com (صرف صنعاء)" to "https://exrye.com/",
            "المهرية نت (صرف صنعاء)" to "https://almahriah.net/",
            "2dec.net (صرف صنعاء)" to "https://2dec.net/rate.html",
            "Yemen-Exchange (صرف صنعاء)" to "https://yemen-exchange.com/"
        )

        for ((label, url) in candidates) {
            try {
                val doc = fetchHtml(url)
                // Pass 1: Look for tables/sections explicitly referencing Sana'a + US Dollar
                val blocks = doc.select("table, section, div.card, div.box, article, div")
                for (block in blocks) {
                    val blockText = normalizeArabicDigits(block.text())
                    if (blockText.length > 4000) continue
                    if (!blockText.contains("صنعاء") && !blockText.lowercase().contains("sanaa")) continue
                    for (row in block.select("tr, li, p, div")) {
                        val rowText = normalizeArabicDigits(row.text())
                        if (rowText.length > 260) continue
                        val isUsdRow = rowText.contains("دولار") ||
                            rowText.lowercase().contains("usd") ||
                            rowText.contains("أمريكي") ||
                            rowText.contains("الامريكي")
                        if (!isUsdRow) continue
                        // Realistic Sana'a USD/YER market bounds (480..650 YER — excludes ~250 official and ~1500+ Aden)
                        val nums = extractNumbers(rowText).filter { it in 480.0..650.0 }
                        if (nums.size >= 2) {
                            val buy = minOf(nums[0], nums[1])
                            val sell = maxOf(nums[0], nums[1])
                            return ScrapedFxInfo(
                                rate = sell,
                                buy = buy,
                                sell = sell,
                                isConfirmed = true,
                                sourceLabelAr = label
                            )
                        } else if (nums.size == 1) {
                            return ScrapedFxInfo(
                                rate = nums[0],
                                buy = null,
                                sell = nums[0],
                                isConfirmed = true,
                                sourceLabelAr = label
                            )
                        }
                    }
                }
            } catch (_: Throwable) {
                // Move to next Yemeni exchange site
            }
        }
        return null
    }

    // ------------------------------------------------------------------------
    // Intraday Candles Helper (Yahoo Finance open chart feed)
    // ------------------------------------------------------------------------

    private data class IntradayAux(
        val points: List<IntradayCandlePoint> = emptyList(),
        val openUsd: Double? = null,
        val highUsd: Double? = null,
        val lowUsd: Double? = null,
        val prevCloseUsd: Double? = null
    )

    private fun fetchIntradayOptional(): IntradayAux {
        return try {
            val body = Jsoup.connect("https://query1.finance.yahoo.com/v8/finance/chart/GC=F?interval=1h&range=1d")
                .userAgent(USER_AGENT)
                .timeout(TIMEOUT_MS)
                .ignoreContentType(true)
                .execute()
                .body()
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
        } catch (_: Throwable) {
            IntradayAux()
        }
    }

    // ------------------------------------------------------------------------
    // Economic News RSS Feeds & Bilingual Sentiment Classifier
    // ------------------------------------------------------------------------

    private fun buildNewsRssFeeds(topic: NewsTopic): List<Pair<String, String>> {
        val arQuery = when (topic) {
            NewsTopic.ALL -> "%D8%B3%D8%B9%D8%B1+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+OR+%D8%A7%D9%84%D9%81%D9%8A%D8%AF%D8%B1%D8%A7%D9%84%D9%8A+OR+%D8%A7%D9%84%D8%AA%D8%B6%D8%AE%D9%85+OR+%D8%A7%D9%84%D8%AF%D9%88%D9%84%D8%A7%D8%B1"
            NewsTopic.GOLD -> "%D8%A3%D8%B3%D8%B9%D8%A7%D8%B1+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+OR+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+%D8%A7%D9%84%D8%B9%D8%A7%D9%84%D9%85%D9%8A+OR+%D8%A3%D9%88%D9%86%D8%B5%D8%A9+%D8%A7%D9%84%D8%B0%D9%87%D8%A8"
            NewsTopic.FED_USD -> "%D8%A7%D9%84%D9%81%D9%8A%D8%AF%D8%B1%D8%A7%D9%84%D9%8A+%D8%A7%D9%84%D8%A3%D9%85%D8%B1%D9%8A%D9%83%D9%8A+OR+%D8%A3%D8%B3%D8%B9%D8%A7%D8%B1+%D8%A7%D9%84%D9%81%D8%A7%D8%A6%D8%AF%D8%A9+OR+%D9%85%D8%A4%D8%B4%D8%B1+%D8%A7%D9%84%D8%AF%D9%88%D9%84%D8%A7%D8%B1"
            NewsTopic.INFLATION_JOBS -> "%D8%A7%D9%84%D8%AA%D8%B6%D8%AE%D9%85+%D8%A7%D9%84%D8%A3%D9%85%D8%B1%D9%8A%D9%83%D9%8A+OR+%D8%A7%D9%84%D9%88%D8%B8%D8%A7%D8%A6%D9%81+%D8%A7%D9%84%D8%A3%D9%85%D8%B1%D9%8A%D9%83%D9%8A%D8%A9+OR+%D8%A7%D9%84%D8%A8%D8%B7%D8%A7%D9%84%D8%A9"
            NewsTopic.CENTRAL_BANKS -> "%D8%A7%D9%84%D8%A8%D9%86%D9%88%D9%83+%D8%A7%D9%84%D9%85%D8%B1%D9%83%D8%B2%D9%8A%D8%A9+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+OR+%D8%A7%D8%AD%D8%AA%D9%8A%D8%A7%D8%B7%D9%8A+%D8%A7%D9%84%D8%B0%D9%87%D8%A8"
            NewsTopic.GEOPOLITICS -> "%D8%A7%D9%84%D9%85%D9%84%D8%A7%D8%B0+%D8%A7%D9%84%D8%A2%D9%85%D9%86+%D8%A7%D9%84%D8%B0%D9%87%D8%A8+OR+%D8%AA%D9%88%D8%AA%D8%B1%D8%A7%D8%AA+%D8%AC%D9%8A%D9%88%D8%B3%D9%8A%D8%A7%D8%B3%D9%8A%D8%A9+%D8%A7%D9%84%D8%B0%D9%87%D8%A8"
        }
        val enQuery = when (topic) {
            NewsTopic.ALL -> "gold+price+OR+Federal+Reserve+OR+inflation+OR+central+bank+gold"
            NewsTopic.GOLD -> "gold+price+XAU+bullion+market"
            NewsTopic.FED_USD -> "%22Federal+Reserve%22+OR+%22interest+rates%22+OR+%22US+dollar%22+gold"
            NewsTopic.INFLATION_JOBS -> "inflation+CPI+OR+unemployment+OR+GDP+jobs+gold"
            NewsTopic.CENTRAL_BANKS -> "%22central+bank%22+gold+reserves+buying"
            NewsTopic.GEOPOLITICS -> "geopolitical+crisis+OR+war+OR+sanctions+gold+safe+haven"
        }

        val list = mutableListOf<Pair<String, String>>()
        if (topic == NewsTopic.ALL || topic == NewsTopic.GOLD) {
            list += "Investing.com عربي (السلع والذهب)" to "https://sa.investing.com/rss/news_11.rss"
        }
        if (topic == NewsTopic.ALL || topic == NewsTopic.FED_USD || topic == NewsTopic.INFLATION_JOBS) {
            list += "Investing.com عربي (الاقتصاد)" to "https://sa.investing.com/rss/news_14.rss"
        }
        list += "أخبار الاقتصاد العربية (RSS)" to "https://news.google.com/rss/search?q=$arQuery&hl=ar&gl=YE&ceid=YE:ar"
        list += "FXStreet RSS" to "https://www.fxstreet.com/rss/news"
        list += "الأخبار الاقتصادية الدولية (RSS)" to "https://news.google.com/rss/search?q=$enQuery&hl=en-US&gl=US&ceid=US:en"
        return list
    }

    private fun classifyGoldNewsImpact(text: String): Pair<NewsImpactDirection, NewsImpactStrength> {
        val lower = text.lowercase()
        val bullishStrong = listOf(
            "خفض الفائدة", "تخفيض الفائدة", "قفزة الذهب", "قفز الذهب", "ارتفاع قياسي", "قمة تاريخية",
            "ملاذ آمن", "شراء البنوك المركزية", "تراجع الدولار", "هبوط الدولار", "تصعيد", "حرب", "عقوبات",
            "rate cut", "dovish", "central bank buys", "record high", "all-time high", "war", "conflict",
            "sanctions", "safe haven", "dollar plunges", "gold surges", "gold rallies"
        )
        val bullishMid = listOf(
            "ارتفاع الذهب", "صعود الذهب", "مكاسب الذهب", "تضخم", "بطالة", "ضعف الدولار", "دعم للذهب",
            "inflation", "weaker dollar", "dollar falls", "unemployment rises", "gold rises", "gold gains", "gold climbs"
        )
        val bearishStrong = listOf(
            "رفع الفائدة", "تشديد نقدي", "تشديد الفائدة", "قوة الدولار", "ارتفاع الدولار", "قفزة الدولار",
            "هبوط حاد للذهب", "تراجع حاد للذهب", "انهيار الذهب", "ارتفاع عوائد السندات",
            "rate hike", "hawkish", "stronger dollar", "dollar surges", "yields surge", "gold plunges", "gold tumbles"
        )
        val bearishMid = listOf(
            "تراجع الذهب", "هبوط الذهب", "انخفاض الذهب", "جني أرباح", "ضغط على الذهب", "وظائف قوية",
            "yields rise", "strong jobs", "gold falls", "gold drops", "gold slips", "profit taking"
        )

        val bullScore = bullishStrong.count { lower.contains(it) } * 2 + bullishMid.count { lower.contains(it) }
        val bearScore = bearishStrong.count { lower.contains(it) } * 2 + bearishMid.count { lower.contains(it) }
        val diff = bullScore - bearScore

        val direction = when {
            diff > 0 -> NewsImpactDirection.POSITIVE
            diff < 0 -> NewsImpactDirection.NEGATIVE
            else -> NewsImpactDirection.NEUTRAL
        }
        val strength = when {
            abs(diff) >= 2 -> NewsImpactStrength.STRONG
            abs(diff) == 1 -> NewsImpactStrength.MEDIUM
            else -> NewsImpactStrength.WEAK
        }
        return Pair(direction, strength)
    }

    private fun buildNewsSummaryAr(cleanDesc: String, topic: NewsTopic, source: String): String {
        val hasArabic = cleanDesc.any { it in '\u0600'..'\u06FF' }
        if (hasArabic && cleanDesc.length >= 25) {
            return if (cleanDesc.length > 210) cleanDesc.take(207).trimEnd() + "..." else cleanDesc
        }
        return when (topic) {
            NewsTopic.FED_USD -> "تطور اقتصادي متعلق بالسياسة النقدية الأمريكية والدولار صادر عن $source."
            NewsTopic.INFLATION_JOBS -> "تقرير حول بيانات التضخم أو سوق العمل والنمو الاقتصادي صادر عن $source."
            NewsTopic.CENTRAL_BANKS -> "مستجدات حول احتياطيات ومشتريات البنوك المركزية من الذهب من $source."
            NewsTopic.GEOPOLITICS -> "تطور جيوسياسي أو أزمة دولية مؤثرة على الطلب على الملاذات الآمنة من $source."
            else -> "خبر اقتصادي منشور حول أسواق الذهب العالمية صادر عن $source."
        }
    }

    // ------------------------------------------------------------------------
    // HTML & Number Parsing Utilities
    // ------------------------------------------------------------------------

    private fun fetchHtml(url: String): Document {
        return Jsoup.connect(url)
            .userAgent(USER_AGENT)
            .header("Accept-Language", "ar,en-US;q=0.9,en;q=0.8")
            .timeout(TIMEOUT_MS)
            .followRedirects(true)
            .get()
    }

    private fun normalizeArabicDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            when (ch) {
                '٠' -> sb.append('0')
                '١' -> sb.append('1')
                '٢' -> sb.append('2')
                '٣' -> sb.append('3')
                '٤' -> sb.append('4')
                '٥' -> sb.append('5')
                '٦' -> sb.append('6')
                '٧' -> sb.append('7')
                '٨' -> sb.append('8')
                '٩' -> sb.append('9')
                '٬' -> sb.append(',')
                '٫' -> sb.append('.')
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun extractNumbers(raw: String): List<Double> {
        val normalized = normalizeArabicDigits(raw)
        val regex = Regex("\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?")
        return regex.findAll(normalized)
            .mapNotNull { it.value.replace(",", "").toDoubleOrNull() }
            .toList()
    }
}

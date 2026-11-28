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
            fxSource = "سعر صرف اليمن المحدد يدوياً"
        } else {
            val fxScrape = scrapeSanaaUsdToYerRate()
            effectiveFx = fxScrape?.rate
            fxBuy = fxScrape?.buy
            fxSell = fxScrape?.sell
            fxConfirmed = fxScrape?.isConfirmed ?: false
            fxSource = fxScrape?.sourceLabelAr ?: "غير متاح تلقائياً — يُنصح بتحديد سعر الدولار في اليمن"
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
                        "محسوب وفق سعر صرف اليمن المحدد يدوياً ($ESTIMATED_MARKET_LABEL_AR)"
                    } else {
                        ESTIMATED_MARKET_LABEL_AR
                    }
                )
            }
        }

        if (quotes.isEmpty() && effectiveFx == null) {
            return@withContext Result.failure(
                IllegalStateException("تعذر سحب سعر الصرف الفعلي في اليمن تلقائياً. يمكنك تحديد سعر الدولار في اليمن مباشرة من زر التحديد اليدوي.")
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
            "ye-rial.com (صرف اليمن)" to "https://ye-rial.com/",
            "exrye.com (صرف اليمن)" to "https://exrye.com/",
            "المهرية نت (صرف اليمن)" to "https://almahriah.net/",
            "2dec.net (صرف اليمن)" to "https://2dec.net/rate.html",
            "Yemen-Exchange (صرف اليمن)" to "https://yemen-exchange.com/"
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

    // ------------------------------------------------------------------------
    // 4. Independent «صنعاء» Direct Automatic Two-Source Monitor (Jsoup)
    //    Automatically fetches and parses:
    //      1) https://boqash.com/prices-gold/
    //      2) https://whatsapp.com/channel/0029VamV7ve1yT2Fen5SwI33
    //    Displays real extracted prices & public channel texts with full
    //    source transparency (source name, timestamp, status) and zero
    //    fabricated numbers or manual paste steps.
    // ------------------------------------------------------------------------

    suspend fun scrapeSanaaDirectMarketSources(
        globalOunceUsd: Double?,
        fallbackSavedFx: Double? = null
    ): Result<SanaaDirectMarketSnapshot> = withContext(Dispatchers.IO) {
        val now = System.currentTimeMillis()
        val boqashUrl = "https://boqash.com/prices-gold/"
        val whatsappUrl = "https://whatsapp.com/channel/0029VamV7ve1yT2Fen5SwI33"

        val statuses = mutableListOf<SanaaSourceCheckStatus>()
        val bulletins = mutableListOf<SanaaPublishedBulletin>()

        var usdReading: SanaaDirectFxReading? = null
        var sarReading: SanaaDirectFxReading? = null
        var goldPoundReading: SanaaDirectCoinReading? = null
        val directKarats = linkedMapOf<Int, SanaaDirectKaratReading>()

        // --------------------------------------------------------------------
        // Source 1: https://boqash.com/prices-gold/ (Jsoup HTML table parser)
        // --------------------------------------------------------------------
        var boqashReached = false
        var boqashLatestDate = ""
        val boqashExtractedNotes = mutableListOf<String>()

        try {
            val boqashDoc = Jsoup.connect(boqashUrl)
                .userAgent(USER_AGENT)
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8")
                .header("Accept-Language", "ar-YE,ar;q=0.9,en-US;q=0.8,en;q=0.7")
                .timeout(TIMEOUT_MS)
                .followRedirects(true)
                .get()

            boqashReached = true
            var boqashHistoryCount = 0

            val rows = boqashDoc.select("table tbody tr, table tr")
            for (row in rows) {
                val cells = row.select("td")
                if (cells.size < 4) continue

                val attrCity = normalizeArabicDigits(row.attr("data-city")).trim()
                val attrType = normalizeArabicDigits(row.attr("data-type")).trim()

                val cellType = normalizeArabicDigits(cells[0].text()).trim()
                val cellCity = normalizeArabicDigits(cells[1].text()).trim()
                val cityText = attrCity.ifBlank { cellCity }
                val typeText = attrType.ifBlank { cellType }

                val isSanaa = cityText.contains("صنعاء") || cityText.lowercase().contains("sanaa")
                if (!isSanaa) continue

                val buyRaw = cells[2].selectFirst(".price-value")?.text() ?: cells[2].text()
                val sellRaw = cells[3].selectFirst(".price-value")?.text() ?: cells[3].text()
                val dateText = if (cells.size >= 5) normalizeArabicDigits(cells[4].text()).trim() else ""

                val buyVal = extractNumbers(buyRaw).firstOrNull { it >= 10_000.0 }
                val sellVal = extractNumbers(sellRaw).firstOrNull { it >= 10_000.0 }
                if (buyVal == null && sellVal == null) continue

                if (boqashLatestDate.isBlank() && dateText.isNotBlank()) {
                    boqashLatestDate = dateText
                }

                val sourceTag = if (dateText.isNotBlank()) "boqash.com · نشرة $dateText" else "boqash.com"

                // Check Gold Pound (الجنيه الذهب)
                val isGoldPound = typeText.contains("جنيه")
                if (isGoldPound) {
                    val validBuy = buyVal?.takeIf { it in 200_000.0..950_000.0 }
                    val validSell = sellVal?.takeIf { it in 200_000.0..950_000.0 }
                    if ((validBuy != null || validSell != null) && goldPoundReading == null) {
                        goldPoundReading = SanaaDirectCoinReading(
                            titleAr = "الجنيه الذهب – صنعاء",
                            buyYer = validBuy,
                            sellYer = validSell,
                            sourceNameAr = sourceTag,
                            sourceUrl = boqashUrl,
                            origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                            updatedAtMillis = now
                        )
                        val buyStr = validBuy?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                        val sellStr = validSell?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                        boqashExtractedNotes += "الجنيه الذهب (شراء $buyStr / بيع $sellStr ر.ي)"
                    }
                } else {
                    // Check Gold Karat (عيار 24 / 22 / 21 / 18 / 14 / 12)
                    val matchedKarat = detectKaratFromLabel(typeText.lowercase())
                    if (matchedKarat != null) {
                        val validBuy = buyVal?.takeIf { it in 15_000.0..180_000.0 }
                        val validSell = sellVal?.takeIf { it in 15_000.0..180_000.0 }
                        if ((validBuy != null || validSell != null) && !directKarats.containsKey(matchedKarat)) {
                            directKarats[matchedKarat] = SanaaDirectKaratReading(
                                karat = matchedKarat,
                                labelAr = "عيار $matchedKarat – صنعاء",
                                buyYer = validBuy,
                                sellYer = validSell,
                                spotYer = validSell ?: validBuy,
                                sourceNameAr = sourceTag,
                                sourceUrl = boqashUrl,
                                origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                                updatedAtMillis = now
                            )
                            val buyStr = validBuy?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                            val sellStr = validSell?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                            boqashExtractedNotes += "عيار $matchedKarat (شراء $buyStr / بيع $sellStr ر.ي)"
                        }
                    }
                }

                // Capture latest 6 published Sana'a price bulletin entries from boqash.com
                if (boqashHistoryCount < 6) {
                    val buyStr = buyVal?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                    val sellStr = sellVal?.let { String.format(java.util.Locale.US, "%,.0f", it) } ?: "—"
                    val displayType = if (isGoldPound) "الجنيه الذهب" else typeText
                    bulletins += SanaaPublishedBulletin(
                        titleAr = "صنعاء · $displayType${if (dateText.isNotBlank()) " ($dateText)" else ""}",
                        snippetAr = "الشراء: $buyStr ريال يمني · البيع: $sellStr ريال يمني",
                        sourceNameAr = "boqash.com",
                        sourceUrl = boqashUrl,
                        publishedTimeAr = dateText.ifBlank { null },
                        fetchedAtMillis = now
                    )
                    boqashHistoryCount++
                }
            }

            statuses += SanaaSourceCheckStatus(
                sourceNameAr = "boqash.com",
                sourceUrl = boqashUrl,
                categoryAr = "أسعار الذهب في صنعاء",
                reached = true,
                extractedSummaryAr = if (boqashExtractedNotes.isNotEmpty()) {
                    val datePart = if (boqashLatestDate.isNotBlank()) " · تاريخ النشرة: $boqashLatestDate" else ""
                    "تم الاستخراج مباشرة: ${boqashExtractedNotes.distinct().joinToString(" · ")}$datePart"
                } else {
                    "تم الوصول إلى boqash.com ولم تتضمن الصفحة صفوفاً صريحة لأسعار صنعاء حالياً."
                },
                checkedAtMillis = now
            )
        } catch (_: Throwable) {
            statuses += SanaaSourceCheckStatus(
                sourceNameAr = "boqash.com",
                sourceUrl = boqashUrl,
                categoryAr = "أسعار الذهب في صنعاء",
                reached = false,
                extractedSummaryAr = "تعذر الاتصال بموقع boqash.com حالياً أو انتهت مهلة الاستجابة.",
                checkedAtMillis = now
            )
        }

        // --------------------------------------------------------------------
        // Source 2: https://whatsapp.com/channel/0029VamV7ve1yT2Fen5SwI33
        //   Fetches public channel preview HTML with realistic browser headers,
        //   parses OpenGraph/meta tags, JSON-LD, and visible text for any
        //   published prices or channel posts, reporting status transparently.
        // --------------------------------------------------------------------
        var waReached = false
        var waChannelName = "قناة واتساب – سوق صنعاء"
        val waExtractedNotes = mutableListOf<String>()

        try {
            val waDoc = Jsoup.connect(whatsappUrl)
                .userAgent(USER_AGENT)
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8")
                .header("Accept-Language", "ar-YE,ar;q=0.9,en-US;q=0.8,en;q=0.7")
                .header("Sec-Fetch-Mode", "navigate")
                .header("Sec-Fetch-Site", "none")
                .header("Upgrade-Insecure-Requests", "1")
                .timeout(TIMEOUT_MS)
                .followRedirects(true)
                .get()

            waReached = true

            val ogTitle = waDoc.selectFirst("meta[property=og:title]")?.attr("content")?.trim().orEmpty()
            val pageTitle = waDoc.title().trim()
            val ogDesc = waDoc.selectFirst("meta[property=og:description]")?.attr("content")?.trim().orEmpty()
            val metaDesc = waDoc.selectFirst("meta[name=description]")?.attr("content")?.trim().orEmpty()

            val cleanedTitle = ogTitle
                .ifBlank { pageTitle.replace("- قناة على واتساب", "").replace("WhatsApp Channel", "").trim() }
                .replace("\u200F", "")
                .replace("\u200E", "")
                .trim()
            if (cleanedTitle.isNotBlank()) {
                waChannelName = "قناة واتساب ($cleanedTitle)"
            }

            // Collect candidate public text lines from meta tags, JSON-LD, and visible body text
            val candidateLines = mutableListOf<String>()
            if (ogDesc.isNotBlank()) candidateLines += ogDesc
            if (metaDesc.isNotBlank() && metaDesc != ogDesc) candidateLines += metaDesc

            waDoc.select("script[type=application/ld+json]").forEach { scriptEl ->
                val rawJson = scriptEl.data().trim()
                if (rawJson.isNotBlank()) {
                    runCatching {
                        val obj = JSONObject(rawJson)
                        listOf("headline", "description", "text", "articleBody").forEach { key ->
                            val v = obj.optString(key).trim()
                            if (v.isNotBlank()) candidateLines += v
                        }
                    }
                }
            }

            // Strip scripts/styles from a clone to inspect only visible public text
            val cleanDoc = waDoc.clone()
            cleanDoc.select("script, style, noscript").remove()
            cleanDoc.select("p, li, div, span, h1, h2, h3").forEach { el ->
                val txt = normalizeArabicDigits(el.ownText()).trim()
                if (txt.length in 6..400) {
                    candidateLines += txt
                }
            }

            // Attempt automatic extraction of any explicit Sana'a gold / FX prices from WhatsApp preview text
            for (rawLine in candidateLines.distinct()) {
                val segments = rawLine.split('\n', '•', '|', '—')
                for (seg in segments) {
                    val line = normalizeArabicDigits(seg).trim()
                    if (line.length < 4 || line.length > 320) continue
                    val lineLower = line.lowercase()

                    // Gold Pound in WhatsApp text
                    if ((line.contains("جنيه") && line.contains("ذهب")) || line.contains("الجنيه الذهب")) {
                        val nums = extractNumbers(line).filter { it in 200_000.0..950_000.0 }
                        if (nums.isNotEmpty()) {
                            val buy = if (nums.size >= 2) minOf(nums[0], nums[1]) else null
                            val sell = if (nums.size >= 2) maxOf(nums[0], nums[1]) else nums[0]
                            if (goldPoundReading == null) {
                                goldPoundReading = SanaaDirectCoinReading(
                                    titleAr = "الجنيه الذهب – صنعاء",
                                    buyYer = buy,
                                    sellYer = sell,
                                    sourceNameAr = "$waChannelName · whatsapp.com",
                                    sourceUrl = whatsappUrl,
                                    origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                                    updatedAtMillis = now
                                )
                            }
                            waExtractedNotes += "الجنيه الذهب"
                        }
                    }

                    // Gold Karats in WhatsApp text
                    val matchedKarat = detectKaratFromLabel(lineLower)
                    if (matchedKarat != null) {
                        val nums = extractNumbers(line).filter { it in 15_000.0..180_000.0 }
                        if (nums.isNotEmpty()) {
                            val buy = if (nums.size >= 2) minOf(nums[0], nums[1]) else null
                            val sell = if (nums.size >= 2) maxOf(nums[0], nums[1]) else nums[0]
                            if (!directKarats.containsKey(matchedKarat)) {
                                directKarats[matchedKarat] = SanaaDirectKaratReading(
                                    karat = matchedKarat,
                                    labelAr = "عيار $matchedKarat – صنعاء",
                                    buyYer = buy,
                                    sellYer = sell,
                                    spotYer = sell,
                                    sourceNameAr = "$waChannelName · whatsapp.com",
                                    sourceUrl = whatsappUrl,
                                    origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                                    updatedAtMillis = now
                                )
                            }
                            waExtractedNotes += "عيار $matchedKarat"
                        }
                    }

                    // USD/YER in WhatsApp text
                    if (usdReading == null && (line.contains("دولار") || lineLower.contains("usd"))) {
                        val nums = extractNumbers(line).filter { it in 480.0..650.0 }
                        if (nums.isNotEmpty()) {
                            val buy = if (nums.size >= 2) minOf(nums[0], nums[1]) else null
                            val sell = if (nums.size >= 2) maxOf(nums[0], nums[1]) else nums[0]
                            usdReading = SanaaDirectFxReading(
                                pairCode = "USD/YER",
                                labelAr = "الدولار الأمريكي – صنعاء (USD/YER)",
                                buyYer = buy,
                                sellYer = sell,
                                sourceNameAr = "$waChannelName · whatsapp.com",
                                sourceUrl = whatsappUrl,
                                origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                                updatedAtMillis = now
                            )
                            waExtractedNotes += "سعر الدولار"
                        }
                    }

                    // SAR/YER in WhatsApp text
                    if (sarReading == null && (line.contains("سعودي") || lineLower.contains("sar"))) {
                        val nums = extractNumbers(line).filter { it in 125.0..175.0 }
                        if (nums.isNotEmpty()) {
                            val buy = if (nums.size >= 2) minOf(nums[0], nums[1]) else null
                            val sell = if (nums.size >= 2) maxOf(nums[0], nums[1]) else nums[0]
                            sarReading = SanaaDirectFxReading(
                                pairCode = "SAR/YER",
                                labelAr = "الريال السعودي – صنعاء (SAR/YER)",
                                buyYer = buy,
                                sellYer = sell,
                                sourceNameAr = "$waChannelName · whatsapp.com",
                                sourceUrl = whatsappUrl,
                                origin = SanaaDataOrigin.DIRECT_LOCAL_SOURCE,
                                updatedAtMillis = now
                            )
                            waExtractedNotes += "سعر السعودي"
                        }
                    }
                }
            }

            // Always publish the extracted public channel preview description as a bulletin
            val cleanDesc = ogDesc.ifBlank { metaDesc }
                .replace("\u200F", "")
                .replace("\u200E", "")
                .trim()
            if (cleanDesc.isNotBlank() || cleanedTitle.isNotBlank()) {
                bulletins.add(
                    0,
                    SanaaPublishedBulletin(
                        titleAr = if (cleanedTitle.isNotBlank()) "قناة واتساب: $cleanedTitle" else "قناة واتساب – سوق صنعاء",
                        snippetAr = if (waExtractedNotes.isNotEmpty()) {
                            "تم استخراج قراءات مباشرة من القناة: ${waExtractedNotes.distinct().joinToString("، ")}. $cleanDesc".take(260)
                        } else {
                            cleanDesc.ifBlank {
                                "تم الوصول لصفحة المعاينة العامة للقناة، ولم تُعرض منشورات الأسعار النصية مباشرة بسبب قيود واتساب ويب."
                            }.take(260)
                        },
                        sourceNameAr = "$waChannelName · whatsapp.com",
                        sourceUrl = whatsappUrl,
                        publishedTimeAr = null,
                        fetchedAtMillis = now
                    )
                )
            }

            statuses += SanaaSourceCheckStatus(
                sourceNameAr = "$waChannelName · whatsapp.com",
                sourceUrl = whatsappUrl,
                categoryAr = "قناة واتساب – صنعاء",
                reached = true,
                extractedSummaryAr = if (waExtractedNotes.isNotEmpty()) {
                    "تم استخراج أسعار مباشرة من القناة: ${waExtractedNotes.distinct().joinToString("، ")}"
                } else {
                    "تعذر استخراج أسعار مباشرة من رابط القناة حالياً بسبب قيود صفحة المعاينة العامة في واتساب (تم رصد تعريف القناة فقط: ${cleanedTitle.ifBlank { "قناة واتساب" }}). يعتمد العرض تلقائياً على بيانات boqash.com أو آخر بيانات محفوظة محلياً."
                },
                checkedAtMillis = now
            )
        } catch (_: Throwable) {
            statuses += SanaaSourceCheckStatus(
                sourceNameAr = "قناة واتساب – سوق صنعاء (whatsapp.com)",
                sourceUrl = whatsappUrl,
                categoryAr = "قناة واتساب – صنعاء",
                reached = false,
                extractedSummaryAr = "تعذر استخراج أسعار مباشرة من رابط القناة حالياً (تعذر الاتصال بصفحة القناة). يعتمد العرض تلقائياً على بيانات boqash.com أو آخر بيانات محفوظة محلياً.",
                checkedAtMillis = now
            )
        }

        // --------------------------------------------------------------------
        // Assemble FX readings (only if extracted directly from channel)
        // --------------------------------------------------------------------
        val fxList = mutableListOf<SanaaDirectFxReading>()
        if (usdReading != null) fxList += usdReading
        if (sarReading != null) fxList += sarReading

        // --------------------------------------------------------------------
        // Assemble all 6 gold karats (24, 22, 21, 18, 14, 12):
        //   1) Direct reading from boqash.com or WhatsApp channel first.
        //   2) Proportional transparent estimate from direct boqash.com 21K
        //      (e.g. k / 21) clearly labeled ESTIMATED_COMPUTED.
        //   3) Otherwise derived from global ounce * saved FX if available,
        //      or clearly UNAVAILABLE with zero fabricated prices.
        // --------------------------------------------------------------------
        val direct21 = directKarats[21]
        val effectiveFxRate = usdReading?.sellYer ?: usdReading?.buyYer ?: fallbackSavedFx?.takeIf { it > 0.0 }

        val finalKarats = SUPPORTED_KARATS.map { k ->
            val direct = directKarats[k]
            if (direct != null) {
                direct
            } else if (direct21 != null && (direct21.buyYer != null || direct21.sellYer != null || direct21.spotYer != null)) {
                val factor = k.toDouble() / 21.0
                val estBuy = direct21.buyYer?.times(factor)
                val estSell = direct21.sellYer?.times(factor)
                val estSpot = estSell ?: estBuy ?: direct21.spotYer?.times(factor)
                SanaaDirectKaratReading(
                    karat = k,
                    labelAr = "عيار $k – صنعاء",
                    buyYer = estBuy,
                    sellYer = estSell,
                    spotYer = estSpot,
                    sourceNameAr = "محسوب تقديرياً من عيار 21 المنشور في boqash.com",
                    sourceUrl = boqashUrl,
                    origin = SanaaDataOrigin.ESTIMATED_COMPUTED,
                    updatedAtMillis = now
                )
            } else if (globalOunceUsd != null && globalOunceUsd > 0.0 && effectiveFxRate != null && effectiveFxRate > 0.0) {
                val gramUsd = (globalOunceUsd / TROY_OUNCE_GRAMS) * (k.toDouble() / 24.0)
                val computedYer = gramUsd * effectiveFxRate
                SanaaDirectKaratReading(
                    karat = k,
                    labelAr = "عيار $k – صنعاء",
                    buyYer = null,
                    sellYer = null,
                    spotYer = computedYer,
                    sourceNameAr = "محسوب تقديرياً من الأونصة العالمية × سعر الصرف المحفوظ",
                    sourceUrl = null,
                    origin = SanaaDataOrigin.ESTIMATED_COMPUTED,
                    updatedAtMillis = now
                )
            } else {
                SanaaDirectKaratReading(
                    karat = k,
                    labelAr = "عيار $k – صنعاء",
                    buyYer = null,
                    sellYer = null,
                    spotYer = null,
                    sourceNameAr = "غير متوفر حالياً من مصدر مؤكد",
                    sourceUrl = null,
                    origin = SanaaDataOrigin.UNAVAILABLE,
                    updatedAtMillis = now
                )
            }
        }

        val hasDirectData = directKarats.isNotEmpty() || goldPoundReading != null
        val primarySource = when {
            boqashExtractedNotes.isNotEmpty() && waExtractedNotes.isNotEmpty() -> "boqash.com + $waChannelName"
            boqashExtractedNotes.isNotEmpty() -> if (boqashLatestDate.isNotBlank()) "boqash.com (نشرة $boqashLatestDate)" else "boqash.com"
            waExtractedNotes.isNotEmpty() -> "$waChannelName · whatsapp.com"
            boqashReached -> "boqash.com"
            waReached -> "$waChannelName · whatsapp.com"
            else -> "boqash.com + قناة واتساب"
        }

        val overallStatus = when {
            boqashExtractedNotes.isNotEmpty() && waExtractedNotes.isNotEmpty() ->
                "تم الجلب التلقائي بنجاح من boqash.com وقناة واتساب ($waChannelName)"
            boqashExtractedNotes.isNotEmpty() ->
                "تم استخراج أسعار صنعاء مباشرة من boqash.com · تعذر استخراج أسعار صريحة من رابط قناة واتساب حالياً"
            waExtractedNotes.isNotEmpty() ->
                "تم استخراج أسعار صنعاء مباشرة من $waChannelName"
            boqashReached || waReached ->
                "تم فحص المصدرين ولم تتوفر أسعار مباشرة صريحة حالياً — لا تُختلق أي أرقام"
            else ->
                "تعذر الاتصال بالمصدرين حالياً — تُعرض آخر بيانات محفوظة محلياً إن وجدت"
        }

        if (!hasDirectData && !boqashReached && !waReached) {
            return@withContext Result.failure(
                IllegalStateException("تعذر الاتصال بـ boqash.com ورابط قناة واتساب حالياً. يعرض التطبيق آخر بيانات محفوظة محلياً.")
            )
        }

        Result.success(
            SanaaDirectMarketSnapshot(
                fetchedAtMillis = now,
                isFromOfflineCache = false,
                overallStatusAr = overallStatus,
                primarySourceNameAr = primarySource,
                fxReadings = fxList,
                karatReadings = finalKarats,
                coinReadings = listOfNotNull(goldPoundReading),
                bulletins = bulletins.distinctBy { "${it.titleAr}|${it.snippetAr}" }.take(10),
                sourceStatuses = statuses
            )
        )
    }
}

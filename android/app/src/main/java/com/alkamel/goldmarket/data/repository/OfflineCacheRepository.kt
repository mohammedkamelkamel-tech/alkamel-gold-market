package com.alkamel.goldmarket.data.repository

import com.alkamel.goldmarket.data.local.AlKamelDatabase
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.local.entity.HistoricalPriceEntity
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.local.entity.SavedPriceEntity
import com.alkamel.goldmarket.data.local.entity.UserSettingEntity
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity
import com.alkamel.goldmarket.data.network.NetworkMonitor
import com.alkamel.goldmarket.data.remote.GoldMarketProvider
import com.alkamel.goldmarket.data.remote.GoldWebScraperRepository
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.domain.BacktestAndAccuracyEngine
import com.alkamel.goldmarket.domain.ForecastMeta
import com.alkamel.goldmarket.domain.ForecastNotesCodec
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import org.json.JSONArray
import org.json.JSONObject

object AssetKeys {
    const val GLOBAL_XAU_USD = "XAU_USD"
    const val FX_USD_YER = "USD_YER"
    const val FX_USD_YER_INTERNATIONAL = "USD_YER_INTL"
    fun localSanaaKarat(karat: Int): String = "SANAA_K$karat"
}

enum class CacheFreshnessStatus {
    EMPTY,
    FRESH,
    STALE,
    OFFLINE_CACHED
}

data class LocalCacheCounts(
    val savedPrices: Int = 0,
    val historicalPoints: Int = 0,
    val forecasts: Int = 0,
    val alerts: Int = 0,
    val watchlist: Int = 0,
    val settings: Int = 0
)

data class CachedMarketSnapshot(
    val prices: List<SavedPriceEntity> = emptyList(),
    val recentHistory: List<HistoricalPriceEntity> = emptyList(),
    val forecasts: List<ForecastRecordEntity> = emptyList(),
    val alerts: List<PriceAlertEntity> = emptyList(),
    val watchlistItems: List<WatchlistItemEntity> = emptyList(),
    val userSettingsMap: Map<String, String> = emptyMap(),
    val isDeviceOnline: Boolean = true,
    val manualOfflineMode: Boolean = false,
    val lastUpdatedAtMillis: Long? = null,
    val freshnessStatus: CacheFreshnessStatus = CacheFreshnessStatus.EMPTY,
    val counts: LocalCacheCounts = LocalCacheCounts(),
    val selectedProvider: GoldMarketProvider = GoldMarketProvider.AUTO,
    val isSyncing: Boolean = false,
    val lastNetworkError: String? = null
) {
    val isEffectivelyOffline: Boolean
        get() = !isDeviceOnline || manualOfflineMode

    fun priceByKey(key: String): SavedPriceEntity? =
        prices.firstOrNull { it.assetKey == key }

    fun setting(key: String, defaultValue: String): String =
        userSettingsMap[key] ?: defaultValue
}

class OfflineCacheRepository(
    private val database: AlKamelDatabase,
    private val networkMonitor: NetworkMonitor,
    private val remoteDataSource: MarketRemoteDataSource = MarketRemoteDataSource(),
    private val webScraper: GoldWebScraperRepository = GoldWebScraperRepository()
) {
    companion object {
        private const val SETTING_MANUAL_OFFLINE = "manual_offline_mode"
        private const val SETTING_GOLD_PROVIDER = "selected_gold_provider"
        private const val STALE_THRESHOLD_MILLIS = 30 * 60 * 1000L // 30 minutes
    }

    private val syncStateFlow = MutableStateFlow(Pair(false, null as String?))

    val cachedMarketSnapshotFlow: Flow<CachedMarketSnapshot> = combine(
        database.savedPriceDao().observeAllPrices(),
        database.historicalPriceDao().observeRecentHistory(),
        networkMonitor.isOnlineFlow,
        database.userSettingDao().observeAll(),
        combine(
            database.forecastRecordDao().observeAll(),
            database.priceAlertDao().observeAll(),
            database.watchlistDao().observeAll(),
            syncStateFlow
        ) { fList, alertsList, watchlistList, sync -> QuadState(fList, alertsList, watchlistList, sync) }
    ) { prices, history, isOnline, settings, extra ->
        val settingsMap = settings.associate { it.key to it.value }
        val manualOffline = settingsMap[SETTING_MANUAL_OFFLINE] == "true"
        val providerId = settingsMap[SETTING_GOLD_PROVIDER]
        val selectedProvider = GoldMarketProvider.entries.firstOrNull { it.id == providerId }
            ?: GoldMarketProvider.AUTO
        val lastUpdated = prices.maxOfOrNull { it.updatedAtMillis }
        val effectivelyOffline = !isOnline || manualOffline
        val now = System.currentTimeMillis()

        val freshness = when {
            prices.isEmpty() || lastUpdated == null -> CacheFreshnessStatus.EMPTY
            effectivelyOffline -> CacheFreshnessStatus.OFFLINE_CACHED
            (now - lastUpdated) > STALE_THRESHOLD_MILLIS -> CacheFreshnessStatus.STALE
            else -> CacheFreshnessStatus.FRESH
        }

        CachedMarketSnapshot(
            prices = prices,
            recentHistory = history.sortedBy { it.recordedAtMillis },
            forecasts = extra.forecasts,
            alerts = extra.alerts,
            watchlistItems = extra.watchlist,
            userSettingsMap = settingsMap,
            isDeviceOnline = isOnline,
            manualOfflineMode = manualOffline,
            lastUpdatedAtMillis = lastUpdated,
            freshnessStatus = freshness,
            counts = LocalCacheCounts(
                savedPrices = prices.size,
                historicalPoints = history.size,
                forecasts = extra.forecasts.size,
                alerts = extra.alerts.size,
                watchlist = extra.watchlist.size,
                settings = settings.size
            ),
            selectedProvider = selectedProvider,
            isSyncing = extra.syncState.first,
            lastNetworkError = extra.syncState.second
        )
    }

    suspend fun selectGoldProvider(provider: GoldMarketProvider) {
        database.userSettingDao().upsert(
            UserSettingEntity(
                key = SETTING_GOLD_PROVIDER,
                value = provider.id,
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    /**
     * Full automatic background scrape & Room sync:
     * 1) Scrapes Global XAU/USD + intraday candles via Jsoup / open market endpoints.
     * 2) Scrapes Yemen (Sana'a) local gold karats (24..12) + Sana'a USD/YER rate via Jsoup.
     * 3) Computes automatic estimated Sana'a prices («سعر تقديري محسوب من بيانات السوق»)
     *    whenever a direct published Sana'a table is unreachable, never fabricating data.
     */
    suspend fun syncAllMarketDataAuto(provider: GoldMarketProvider, isEffectivelyOffline: Boolean) {
        refreshGlobalMarket(provider, isEffectivelyOffline)
    }

    suspend fun refreshGlobalMarket(provider: GoldMarketProvider, isEffectivelyOffline: Boolean) {
        if (isEffectivelyOffline) {
            syncStateFlow.value = Pair(
                false,
                "وضع عدم الاتصال نشط — يعرض التطبيق آخر بيانات تم سحبها وتخزينها محلياً."
            )
            return
        }

        syncStateFlow.value = Pair(true, null)

        val result = remoteDataSource.fetchGlobalGold(provider)
        var latestOunceUsd: Double? = database.savedPriceDao().getByAssetKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
        var globalError: String? = null

        result.fold(
            onSuccess = { remote ->
                latestOunceUsd = remote.ounceUsd
                val previous = database.savedPriceDao().getByAssetKey(AssetKeys.GLOBAL_XAU_USD)
                val prevClose = remote.previousCloseUsd ?: previous?.spotPrice
                val changeAmt = remote.changeUsd ?: prevClose?.let { remote.ounceUsd - it }
                val changePct = remote.changePercent ?: if (prevClose != null && prevClose > 0.0 && changeAmt != null) {
                    (changeAmt / prevClose) * 100.0
                } else null

                database.savedPriceDao().upsert(
                    SavedPriceEntity(
                        assetKey = AssetKeys.GLOBAL_XAU_USD,
                        titleAr = "الأونصة العالمية (XAU/USD)",
                        marketType = "GLOBAL",
                        karat = null,
                        currency = "USD",
                        spotPrice = remote.ounceUsd,
                        buyPrice = null,
                        sellPrice = null,
                        openPrice = remote.openUsd,
                        highPrice = remote.highUsd,
                        lowPrice = remote.lowUsd,
                        previousPrice = prevClose,
                        changeAmount = changeAmt,
                        changePercent = changePct,
                        isConfirmed = true,
                        sourceLabel = remote.sourceLabelAr,
                        updatedAtMillis = remote.fetchedAtMillis
                    )
                )

                if (remote.intradaySeries.isNotEmpty()) {
                    remote.intradaySeries.takeLast(24).forEach { pt ->
                        database.historicalPriceDao().insert(
                            HistoricalPriceEntity(
                                assetKey = AssetKeys.GLOBAL_XAU_USD,
                                openPrice = pt.price,
                                highPrice = pt.price,
                                lowPrice = pt.price,
                                closePrice = pt.price,
                                currency = "USD",
                                recordedAtMillis = pt.timestampMillis
                            )
                        )
                    }
                } else {
                    database.historicalPriceDao().insert(
                        HistoricalPriceEntity(
                            assetKey = AssetKeys.GLOBAL_XAU_USD,
                            openPrice = remote.openUsd ?: remote.ounceUsd,
                            highPrice = remote.highUsd ?: remote.ounceUsd,
                            lowPrice = remote.lowUsd ?: remote.ounceUsd,
                            closePrice = remote.ounceUsd,
                            currency = "USD",
                            recordedAtMillis = remote.fetchedAtMillis
                        )
                    )
                }
            },
            onFailure = { error ->
                globalError = error.message ?: "تعذر الاتصال بمصادر الذهب العالمية. يعرض التطبيق آخر بيانات مخزنة."
            }
        )

        // Step 2: Refresh international FX reference quietly
        remoteDataSource.fetchInternationalFx().onSuccess { fx ->
            database.savedPriceDao().upsert(
                SavedPriceEntity(
                    assetKey = AssetKeys.FX_USD_YER_INTERNATIONAL,
                    titleAr = "سعر الصرف الدولي المرجعي (USD/YER)",
                    marketType = "FX",
                    karat = null,
                    currency = "YER",
                    spotPrice = fx.usdToYerInternational,
                    isConfirmed = false,
                    sourceLabel = fx.sourceLabelAr,
                    updatedAtMillis = fx.fetchedAtMillis
                )
            )
        }

        // Step 3: Scrape Yemen (Sana'a) local gold karats & USD/YER rate via Jsoup
        webScraper.scrapeSanaaLocalMarket(latestOunceUsd).onSuccess { sanaa ->
            val existingFx = database.savedPriceDao().getByAssetKey(AssetKeys.FX_USD_YER)
            val userManuallyLockedFx = existingFx != null &&
                existingFx.sourceLabel.contains("تعديل يدوي") &&
                !sanaa.fxIsConfirmed

            if (sanaa.usdToYerRate != null && sanaa.usdToYerRate > 0.0 && !userManuallyLockedFx) {
                val prevFx = existingFx?.spotPrice
                val chg = prevFx?.let { sanaa.usdToYerRate - it }
                val chgPct = if (prevFx != null && prevFx > 0.0 && chg != null) (chg / prevFx) * 100.0 else null
                database.savedPriceDao().upsert(
                    SavedPriceEntity(
                        assetKey = AssetKeys.FX_USD_YER,
                        titleAr = "سعر صرف الدولار – صنعاء (USD/YER)",
                        marketType = "FX",
                        karat = null,
                        currency = "YER",
                        spotPrice = sanaa.usdToYerRate,
                        buyPrice = sanaa.usdToYerBuy,
                        sellPrice = sanaa.usdToYerSell ?: sanaa.usdToYerRate,
                        previousPrice = prevFx,
                        changeAmount = chg,
                        changePercent = chgPct,
                        isConfirmed = sanaa.fxIsConfirmed,
                        sourceLabel = sanaa.fxSourceLabelAr,
                        updatedAtMillis = sanaa.fetchedAtMillis
                    )
                )
            }

            // Persist all scraped or estimated local Sana'a karats (24, 22, 21, 18, 14, 12)
            sanaa.karatQuotes.values.forEach { quote ->
                val key = AssetKeys.localSanaaKarat(quote.karat)
                val existingKarat = database.savedPriceDao().getByAssetKey(key)
                // Do not overwrite a manually entered confirmed quote with an unconfirmed estimate
                val keepManualConfirmed = existingKarat != null &&
                    existingKarat.isConfirmed &&
                    existingKarat.sourceLabel.contains("تعديل يدوي") &&
                    !quote.isConfirmed

                if (!keepManualConfirmed) {
                    val prevSpot = existingKarat?.sellPrice ?: existingKarat?.spotPrice
                    val newRef = quote.sellYer ?: quote.spotYer
                    val chg = prevSpot?.let { newRef - it }
                    val chgPct = if (prevSpot != null && prevSpot > 0.0 && chg != null) (chg / prevSpot) * 100.0 else null

                    database.savedPriceDao().upsert(
                        SavedPriceEntity(
                            assetKey = key,
                            titleAr = "ذهب محلي صنعاء – عيار ${quote.karat}",
                            marketType = "LOCAL_SANAA",
                            karat = quote.karat,
                            currency = "YER",
                            spotPrice = quote.spotYer,
                            buyPrice = quote.buyYer,
                            sellPrice = quote.sellYer,
                            previousPrice = prevSpot,
                            changeAmount = chg,
                            changePercent = chgPct,
                            isConfirmed = quote.isConfirmed,
                            sourceLabel = quote.sourceLabelAr,
                            updatedAtMillis = sanaa.fetchedAtMillis
                        )
                    )
                }
            }
        }

        syncStateFlow.value = Pair(false, globalError)
    }

    suspend fun saveManualReferenceQuote(
        globalOunceUsd: Double?,
        usdToYerRate: Double?,
        localKarat: Int?,
        localBuyYer: Double?,
        localSellYer: Double?,
        isConfirmed: Boolean,
        sourceLabel: String
    ) {
        val now = System.currentTimeMillis()
        val entries = mutableListOf<SavedPriceEntity>()

        if (globalOunceUsd != null && globalOunceUsd > 0.0) {
            val prev = database.savedPriceDao().getByAssetKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
            val chg = prev?.let { globalOunceUsd - it }
            val chgPct = if (prev != null && prev > 0.0 && chg != null) (chg / prev) * 100.0 else null
            entries += SavedPriceEntity(
                assetKey = AssetKeys.GLOBAL_XAU_USD,
                titleAr = "الأونصة العالمية (XAU/USD)",
                marketType = "GLOBAL",
                karat = null,
                currency = "USD",
                spotPrice = globalOunceUsd,
                previousPrice = prev,
                changeAmount = chg,
                changePercent = chgPct,
                isConfirmed = isConfirmed,
                sourceLabel = sourceLabel,
                updatedAtMillis = now
            )
            database.historicalPriceDao().insert(
                HistoricalPriceEntity(
                    assetKey = AssetKeys.GLOBAL_XAU_USD,
                    openPrice = globalOunceUsd,
                    highPrice = globalOunceUsd,
                    lowPrice = globalOunceUsd,
                    closePrice = globalOunceUsd,
                    currency = "USD",
                    recordedAtMillis = now
                )
            )
        }

        if (usdToYerRate != null && usdToYerRate > 0.0) {
            val prev = database.savedPriceDao().getByAssetKey(AssetKeys.FX_USD_YER)?.spotPrice
            val chg = prev?.let { usdToYerRate - it }
            val chgPct = if (prev != null && prev > 0.0 && chg != null) (chg / prev) * 100.0 else null
            entries += SavedPriceEntity(
                assetKey = AssetKeys.FX_USD_YER,
                titleAr = "سعر صرف الدولار – صنعاء",
                marketType = "FX",
                karat = null,
                currency = "YER",
                spotPrice = usdToYerRate,
                previousPrice = prev,
                changeAmount = chg,
                changePercent = chgPct,
                isConfirmed = isConfirmed,
                sourceLabel = sourceLabel,
                updatedAtMillis = now
            )
        }

        if (localKarat != null && ((localBuyYer != null && localBuyYer > 0.0) || (localSellYer != null && localSellYer > 0.0))) {
            val midPrice = when {
                localBuyYer != null && localSellYer != null -> (localBuyYer + localSellYer) / 2.0
                else -> localSellYer ?: localBuyYer
            }
            val key = AssetKeys.localSanaaKarat(localKarat)
            val prevRecord = database.savedPriceDao().getByAssetKey(key)
            val prevComparable = prevRecord?.sellPrice ?: prevRecord?.spotPrice
            val currentComparable = localSellYer ?: midPrice
            val chg = if (prevComparable != null && currentComparable != null) currentComparable - prevComparable else null
            val chgPct = if (prevComparable != null && prevComparable > 0.0 && chg != null) (chg / prevComparable) * 100.0 else null

            entries += SavedPriceEntity(
                assetKey = key,
                titleAr = "ذهب عيار $localKarat – صنعاء",
                marketType = "LOCAL_SANAA",
                karat = localKarat,
                currency = "YER",
                spotPrice = midPrice,
                buyPrice = localBuyYer?.takeIf { it > 0.0 },
                sellPrice = localSellYer?.takeIf { it > 0.0 },
                previousPrice = prevComparable,
                changeAmount = chg,
                changePercent = chgPct,
                isConfirmed = isConfirmed,
                sourceLabel = sourceLabel,
                updatedAtMillis = now
            )
            if (midPrice != null) {
                database.historicalPriceDao().insert(
                    HistoricalPriceEntity(
                        assetKey = key,
                        openPrice = midPrice,
                        highPrice = localSellYer ?: midPrice,
                        lowPrice = localBuyYer ?: midPrice,
                        closePrice = midPrice,
                        currency = "YER",
                        recordedAtMillis = now
                    )
                )
            }
        }

        if (entries.isNotEmpty()) {
            database.savedPriceDao().upsertAll(entries)
        }
    }

    suspend fun setManualOfflineMode(enabled: Boolean) {
        database.userSettingDao().upsert(
            UserSettingEntity(
                key = SETTING_MANUAL_OFFLINE,
                value = enabled.toString(),
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun addAlert(
        assetKey: String,
        titleAr: String,
        condition: String,
        targetPrice: Double,
        currency: String
    ) {
        database.priceAlertDao().insert(
            PriceAlertEntity(
                assetKey = assetKey,
                titleAr = titleAr.trim(),
                condition = condition,
                targetPrice = targetPrice,
                currency = currency,
                isEnabled = true,
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun toggleAlert(alert: PriceAlertEntity) {
        database.priceAlertDao().insert(alert.copy(isEnabled = !alert.isEnabled))
    }

    suspend fun deleteAlert(alertId: Long) {
        database.priceAlertDao().deleteById(alertId)
    }

    suspend fun addWatchlistItem(assetKey: String, titleAr: String, marketType: String) {
        database.watchlistDao().upsert(
            WatchlistItemEntity(
                assetKey = assetKey,
                titleAr = titleAr,
                marketType = marketType,
                pinnedAtMillis = System.currentTimeMillis()
            )
        )
    }

    suspend fun removeWatchlistItem(assetKey: String) {
        database.watchlistDao().remove(assetKey)
    }

    suspend fun reorderWatchlistItem(
        currentList: List<WatchlistItemEntity>,
        assetKey: String,
        moveUp: Boolean
    ) {
        val idx = currentList.indexOfFirst { it.assetKey == assetKey }
        if (idx < 0) return
        val swapIdx = if (moveUp) idx - 1 else idx + 1
        if (swapIdx !in currentList.indices) return
        val a = currentList[idx]
        val b = currentList[swapIdx]
        val tsA = a.pinnedAtMillis
        val tsB = if (b.pinnedAtMillis == tsA) tsA + 1L else b.pinnedAtMillis
        database.watchlistDao().upsert(a.copy(pinnedAtMillis = tsB))
        database.watchlistDao().upsert(b.copy(pinnedAtMillis = tsA))
    }

    suspend fun updateUserSetting(key: String, value: String) {
        database.userSettingDao().upsert(
            UserSettingEntity(
                key = key,
                value = value,
                updatedAtMillis = System.currentTimeMillis()
            )
        )
    }

    /**
     * Records a locked, immutable forecast snapshot into Room.
     */
    suspend fun recordImmutableForecast(
        assetKey: String,
        direction: String,
        entryPrice: Double,
        targetPrice: Double?,
        timeframeLabel: String,
        meta: ForecastMeta
    ) {
        if (entryPrice <= 0.0) return
        database.forecastRecordDao().insert(
            ForecastRecordEntity(
                assetKey = assetKey,
                direction = direction,
                entryPrice = entryPrice,
                targetPrice = targetPrice,
                timeframeLabel = timeframeLabel,
                status = "ACTIVE",
                notes = ForecastNotesCodec.encode(meta),
                createdAtMillis = System.currentTimeMillis()
            )
        )
    }

    /**
     * Evaluates an ACTIVE forecast against real market price without modifying original forecast fields.
     */
    suspend fun evaluateForecast(record: ForecastRecordEntity, currentPriceUsd: Double?) {
        if (record.status != "ACTIVE") return
        val outcome = BacktestAndAccuracyEngine.evaluateForecastAgainstPrice(record, currentPriceUsd)
        val existingMeta = ForecastNotesCodec.decode(record.notes)
        val updatedMeta = existingMeta.copy(
            evaluatedPrice = outcome.evaluatedPrice,
            evaluationNoteAr = outcome.noteAr
        )
        database.forecastRecordDao().insert(
            record.copy(
                status = outcome.status,
                notes = ForecastNotesCodec.encode(updatedMeta)
            )
        )
    }

    fun exportBackupJson(snapshot: CachedMarketSnapshot): String {
        val root = JSONObject()
        root.put("app", "AlKamelGoldMarket")
        root.put("schemaVersion", 1)
        root.put("exportedAtMillis", System.currentTimeMillis())
        val forecastsArr = JSONArray()
        snapshot.forecasts.forEach { f ->
            forecastsArr.put(
                JSONObject()
                    .put("id", f.id)
                    .put("assetKey", f.assetKey)
                    .put("direction", f.direction)
                    .put("entryPrice", f.entryPrice)
                    .put("timeframeLabel", f.timeframeLabel)
                    .put("status", f.status)
                    .put("createdAtMillis", f.createdAtMillis)
            )
        }
        root.put("forecastRecords", forecastsArr)
        val settingsObj = JSONObject()
        snapshot.userSettingsMap.forEach { (k, v) -> settingsObj.put(k, v) }
        root.put("userSettings", settingsObj)
        return root.toString(2)
    }

    suspend fun clearAllLocalCache(keepForecasts: Boolean = false) {
        database.savedPriceDao().clearAll()
        database.historicalPriceDao().clearAll()
        if (!keepForecasts) {
            database.forecastRecordDao().clearAll()
        }
        database.priceAlertDao().clearAll()
        database.watchlistDao().clearAll()
        syncStateFlow.value = Pair(false, null)
    }

    private data class QuadState(
        val forecasts: List<ForecastRecordEntity>,
        val alerts: List<PriceAlertEntity>,
        val watchlist: List<WatchlistItemEntity>,
        val syncState: Pair<Boolean, String?>
    )
}

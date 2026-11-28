package com.alkamel.goldmarket

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.alkamel.goldmarket.core.preferences.ThemePreferences
import com.alkamel.goldmarket.core.theme.AlKamelTheme
import com.alkamel.goldmarket.data.local.AlKamelDatabase
import com.alkamel.goldmarket.data.network.NetworkMonitor
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.data.repository.OfflineCacheRepository
import com.alkamel.goldmarket.ui.AlKamelApp
import kotlinx.coroutines.launch
import java.util.Locale

class MainActivity : AppCompatActivity() {

    override fun attachBaseContext(newBase: Context) {
        val arabicLocale = Locale("ar")
        Locale.setDefault(arabicLocale)
        val config = Configuration(newBase.resources.configuration).apply {
            setLocale(arabicLocale)
            setLayoutDirection(arabicLocale)
        }
        super.attachBaseContext(newBase.createConfigurationContext(config))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT)
        )

        val database = AlKamelDatabase.getInstance(applicationContext)
        val networkMonitor = NetworkMonitor(applicationContext)
        val cacheRepository = OfflineCacheRepository(database, networkMonitor)

        setContent {
            val themePreferences = remember { ThemePreferences(applicationContext) }
            val isDarkTheme by themePreferences.isDarkModeFlow.collectAsState(initial = true)
            val cachedSnapshot by cacheRepository.cachedMarketSnapshotFlow.collectAsState(
                initial = CachedMarketSnapshot()
            )
            val coroutineScope = rememberCoroutineScope()

            LaunchedEffect(Unit) {
                cacheRepository.syncIfStaleOnAppOpen()
            }

            LaunchedEffect(isDarkTheme) {
                enableEdgeToEdge(
                    statusBarStyle = if (isDarkTheme) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    },
                    navigationBarStyle = if (isDarkTheme) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    }
                )
            }

            AlKamelTheme(darkTheme = isDarkTheme) {
                AlKamelApp(
                    isDarkTheme = isDarkTheme,
                    cachedSnapshot = cachedSnapshot,
                    onToggleTheme = { darkEnabled ->
                        coroutineScope.launch {
                            themePreferences.setDarkMode(darkEnabled)
                        }
                    },
                    onToggleManualOffline = { offlineEnabled ->
                        coroutineScope.launch {
                            cacheRepository.setManualOfflineMode(offlineEnabled)
                        }
                    },
                    onSelectProvider = { provider ->
                        coroutineScope.launch {
                            cacheRepository.selectGoldProvider(provider)
                            cacheRepository.syncAllMarketDataAuto(provider, cachedSnapshot.isEffectivelyOffline)
                        }
                    },
                    onRefreshGlobal = {
                        coroutineScope.launch {
                            cacheRepository.syncAllMarketDataAuto(
                                cachedSnapshot.selectedProvider,
                                cachedSnapshot.isEffectivelyOffline
                            )
                        }
                    },
                    onRefreshSanaaDirect = {
                        coroutineScope.launch {
                            cacheRepository.refreshSanaaDirectSources(
                                cachedSnapshot.isEffectivelyOffline
                            )
                        }
                    },
                    onSaveSanaaFxRate = { rateYer ->
                        coroutineScope.launch {
                            cacheRepository.saveManualSanaaFxRate(rateYer)
                        }
                    },
                    onResetSanaaFxToAuto = {
                        coroutineScope.launch {
                            cacheRepository.resetManualSanaaFxAndSync(
                                cachedSnapshot.selectedProvider,
                                cachedSnapshot.isEffectivelyOffline
                            )
                        }
                    },
                    onSaveManualQuote = { globalUsd, fxYer, karat, buyYer, sellYer, confirmed, source ->
                        coroutineScope.launch {
                            cacheRepository.saveManualReferenceQuote(
                                globalOunceUsd = globalUsd,
                                usdToYerRate = fxYer,
                                localKarat = karat,
                                localBuyYer = buyYer,
                                localSellYer = sellYer,
                                isConfirmed = confirmed,
                                sourceLabel = source
                            )
                        }
                    },
                    onAddAlert = { assetKey, titleAr, condition, targetPrice, currency ->
                        coroutineScope.launch {
                            cacheRepository.addAlert(
                                assetKey = assetKey,
                                titleAr = titleAr,
                                condition = condition,
                                targetPrice = targetPrice,
                                currency = currency
                            )
                        }
                    },
                    onToggleAlert = { alert ->
                        coroutineScope.launch {
                            cacheRepository.toggleAlert(alert)
                        }
                    },
                    onDeleteAlert = { alertId ->
                        coroutineScope.launch {
                            cacheRepository.deleteAlert(alertId)
                        }
                    },
                    onAddWatchlistItem = { assetKey, titleAr, marketType ->
                        coroutineScope.launch {
                            cacheRepository.addWatchlistItem(assetKey, titleAr, marketType)
                        }
                    },
                    onRemoveWatchlistItem = { assetKey ->
                        coroutineScope.launch {
                            cacheRepository.removeWatchlistItem(assetKey)
                        }
                    },
                    onReorderWatchlistItem = { currentList, assetKey, moveUp ->
                        coroutineScope.launch {
                            cacheRepository.reorderWatchlistItem(currentList, assetKey, moveUp)
                        }
                    },
                    onRecordForecast = { assetKey, direction, entryPrice, targetPrice, timeframeLabel, meta ->
                        coroutineScope.launch {
                            cacheRepository.recordImmutableForecast(
                                assetKey = assetKey,
                                direction = direction,
                                entryPrice = entryPrice,
                                targetPrice = targetPrice,
                                timeframeLabel = timeframeLabel,
                                meta = meta
                            )
                        }
                    },
                    onEvaluateForecast = { record, currentPriceUsd ->
                        coroutineScope.launch {
                            cacheRepository.evaluateForecast(record, currentPriceUsd)
                        }
                    },
                    onUpdateSetting = { key, value ->
                        coroutineScope.launch {
                            cacheRepository.updateUserSetting(key, value)
                        }
                    },
                    onExportBackupJson = {
                        cacheRepository.exportBackupJson(cachedSnapshot)
                    },
                    onClearLocalCache = { keepForecasts ->
                        coroutineScope.launch {
                            cacheRepository.clearAllLocalCache(keepForecasts)
                        }
                    }
                )
            }
        }
    }
}

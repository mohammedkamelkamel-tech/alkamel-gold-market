package com.alkamel.goldmarket.ui.screens

import androidx.compose.runtime.Composable
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity
import com.alkamel.goldmarket.data.remote.GoldMarketProvider
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.ForecastMeta
import com.alkamel.goldmarket.navigation.AlKamelSection

/**
 * Exhaustive Section Router for all 17 sections of «الكامل – بورصة الذهب».
 * Every single section is backed by a complete, real-data implementation (Stages 1–7).
 */
@Composable
fun SectionScreenHost(
    section: AlKamelSection,
    isDarkTheme: Boolean,
    cachedSnapshot: CachedMarketSnapshot,
    onToggleTheme: (Boolean) -> Unit,
    onToggleManualOffline: (Boolean) -> Unit,
    onSelectProvider: (GoldMarketProvider) -> Unit,
    onRefreshGlobal: () -> Unit,
    onRefreshSanaaDirect: () -> Unit,
    onOpenSanaaFxDialog: () -> Unit,
    onOpenRecordQuote: () -> Unit,
    onOpenComparison: () -> Unit,
    onAddAlert: (assetKey: String, titleAr: String, condition: String, targetPrice: Double, currency: String) -> Unit,
    onToggleAlert: (PriceAlertEntity) -> Unit,
    onDeleteAlert: (Long) -> Unit,
    onAddWatchlistItem: (assetKey: String, titleAr: String, marketType: String) -> Unit,
    onRemoveWatchlistItem: (assetKey: String) -> Unit,
    onReorderWatchlistItem: (List<WatchlistItemEntity>, String, Boolean) -> Unit,
    onRecordForecast: (
        assetKey: String,
        direction: String,
        entryPrice: Double,
        targetPrice: Double?,
        timeframeLabel: String,
        meta: ForecastMeta
    ) -> Unit,
    onEvaluateForecast: (ForecastRecordEntity, Double?) -> Unit,
    onUpdateSetting: (key: String, value: String) -> Unit,
    onExportBackupJson: () -> String,
    onClearLocalCache: (keepForecasts: Boolean) -> Unit,
    onNavigateToSection: (AlKamelSection) -> Unit
) {
    when (section) {
        AlKamelSection.HOME -> HomeScreen(
            snapshot = cachedSnapshot,
            onNavigateToSection = onNavigateToSection,
            onRefreshAllMarketData = onRefreshGlobal
        )
        AlKamelSection.GLOBAL_GOLD -> GlobalGoldScreen(
            snapshot = cachedSnapshot,
            onSelectProvider = onSelectProvider,
            onRefreshGlobal = onRefreshGlobal,
            onOpenComparison = onOpenComparison
        )
        AlKamelSection.LOCAL_GOLD_SANAA -> LocalGoldSanaaScreen(
            snapshot = cachedSnapshot,
            onRefreshAllMarketData = onRefreshGlobal,
            onOpenSanaaFxDialog = onOpenSanaaFxDialog,
            onOpenComparison = onOpenComparison
        )
        AlKamelSection.SANAA_DIRECT -> SanaaDirectScreen(
            snapshot = cachedSnapshot,
            onRefreshSanaaDirect = onRefreshSanaaDirect
        )
        AlKamelSection.SMART_ANALYSIS -> SmartAnalysisScreen(
            snapshot = cachedSnapshot,
            onOpenSupportResistance = { onNavigateToSection(AlKamelSection.SUPPORT_RESISTANCE) },
            onOpenForecasts = { onNavigateToSection(AlKamelSection.MARKET_FORECASTS) },
            onRecordForecast = onRecordForecast,
            onOpenForecastHistory = { onNavigateToSection(AlKamelSection.FORECAST_HISTORY) }
        )
        AlKamelSection.CHARTS -> ChartsScreen(
            snapshot = cachedSnapshot,
            onOpenIndicators = { onNavigateToSection(AlKamelSection.TECHNICAL_INDICATORS) }
        )
        AlKamelSection.TECHNICAL_INDICATORS -> TechnicalIndicatorsScreen(
            snapshot = cachedSnapshot,
            onOpenCharts = { onNavigateToSection(AlKamelSection.CHARTS) }
        )
        AlKamelSection.SUPPORT_RESISTANCE -> SupportResistanceScreen(
            snapshot = cachedSnapshot,
            onOpenSmartAnalysis = { onNavigateToSection(AlKamelSection.SMART_ANALYSIS) }
        )
        AlKamelSection.MARKET_FORECASTS -> MarketForecastsScreen(
            snapshot = cachedSnapshot,
            onRefreshAllMarketData = onRefreshGlobal,
            onOpenSmartAnalysis = { onNavigateToSection(AlKamelSection.SMART_ANALYSIS) }
        )
        AlKamelSection.NEWS -> EconomicNewsScreen(
            snapshot = cachedSnapshot,
            onAddAlert = onAddAlert,
            onOpenAlerts = { onNavigateToSection(AlKamelSection.ALERTS) }
        )
        AlKamelSection.ECONOMIC_CALENDAR -> EconomicCalendarScreen(
            snapshot = cachedSnapshot,
            onScheduleCalendarAlert = onAddAlert,
            onOpenAlerts = { onNavigateToSection(AlKamelSection.ALERTS) }
        )
        AlKamelSection.ALERTS -> AlertsScreen(
            snapshot = cachedSnapshot,
            onAddAlert = onAddAlert,
            onToggleAlert = onToggleAlert,
            onDeleteAlert = onDeleteAlert,
            onOpenCalendar = { onNavigateToSection(AlKamelSection.ECONOMIC_CALENDAR) }
        )
        AlKamelSection.GOLD_CALCULATOR -> GoldCalculatorScreen(
            snapshot = cachedSnapshot,
            onRefreshAllMarketData = onRefreshGlobal
        )
        AlKamelSection.FORECAST_HISTORY -> ForecastHistoryScreen(
            snapshot = cachedSnapshot,
            onEvaluateForecast = onEvaluateForecast,
            onOpenSmartAnalysis = { onNavigateToSection(AlKamelSection.SMART_ANALYSIS) },
            onOpenAccuracy = { onNavigateToSection(AlKamelSection.ANALYSIS_ACCURACY) }
        )
        AlKamelSection.ANALYSIS_ACCURACY -> AnalysisAccuracyScreen(
            snapshot = cachedSnapshot,
            onOpenForecastHistory = { onNavigateToSection(AlKamelSection.FORECAST_HISTORY) },
            onOpenSmartAnalysis = { onNavigateToSection(AlKamelSection.SMART_ANALYSIS) }
        )
        AlKamelSection.STRATEGY_BACKTEST -> StrategyBacktestScreen(
            snapshot = cachedSnapshot
        )
        AlKamelSection.WATCHLIST -> WatchlistScreen(
            snapshot = cachedSnapshot,
            onAddWatchlistItem = onAddWatchlistItem,
            onRemoveWatchlistItem = onRemoveWatchlistItem,
            onReorderWatchlistItem = onReorderWatchlistItem,
            onAddAlert = onAddAlert,
            onOpenAlerts = { onNavigateToSection(AlKamelSection.ALERTS) }
        )
        AlKamelSection.SETTINGS -> SettingsScreen(
            isDarkTheme = isDarkTheme,
            cachedSnapshot = cachedSnapshot,
            onToggleTheme = onToggleTheme,
            onToggleManualOffline = onToggleManualOffline,
            onSelectProvider = onSelectProvider,
            onUpdateSetting = onUpdateSetting,
            onExportBackupJson = onExportBackupJson,
            onClearLocalCache = onClearLocalCache,
            onOpenForecastHistory = { onNavigateToSection(AlKamelSection.FORECAST_HISTORY) },
            onOpenManualOverride = onOpenRecordQuote
        )
    }
}

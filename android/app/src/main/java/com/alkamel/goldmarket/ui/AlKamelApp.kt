package com.alkamel.goldmarket.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.alkamel.goldmarket.core.branding.AlKamelCompactLogo
import com.alkamel.goldmarket.core.branding.AlKamelEmblemMark
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity
import com.alkamel.goldmarket.data.remote.GoldMarketProvider
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.ForecastMeta
import com.alkamel.goldmarket.navigation.AlKamelSection
import com.alkamel.goldmarket.navigation.NavigationGroup
import com.alkamel.goldmarket.ui.components.ManualQuoteDialog
import com.alkamel.goldmarket.ui.components.SanaaFxRateDialog
import com.alkamel.goldmarket.ui.screens.AppGuideScreen
import com.alkamel.goldmarket.ui.screens.GlobalVsLocalComparisonScreen
import com.alkamel.goldmarket.ui.screens.MoreHubScreen
import com.alkamel.goldmarket.ui.screens.SectionScreenHost
import com.alkamel.goldmarket.ui.splash.AlKamelSplashScreen
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlKamelApp(
    isDarkTheme: Boolean,
    cachedSnapshot: CachedMarketSnapshot,
    onToggleTheme: (Boolean) -> Unit,
    onToggleManualOffline: (Boolean) -> Unit,
    onSelectProvider: (GoldMarketProvider) -> Unit,
    onRefreshGlobal: () -> Unit,
    onRefreshSanaaDirect: () -> Unit,
    onSaveSanaaFxRate: (Double) -> Unit,
    onResetSanaaFxToAuto: () -> Unit,
    onSaveManualQuote: (
        globalOunceUsd: Double?,
        usdToYerRate: Double?,
        localKarat: Int?,
        localBuyYer: Double?,
        localSellYer: Double?,
        isConfirmed: Boolean,
        sourceLabel: String
    ) -> Unit,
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
    onClearLocalCache: (keepForecasts: Boolean) -> Unit
) {
    var showSplash by remember { mutableStateOf(true) }
    var showRecordQuoteDialog by remember { mutableStateOf(false) }
    var showSanaaFxDialog by remember { mutableStateOf(false) }

    if (showSplash) {
        AlKamelSplashScreen(onFinished = { showSplash = false })
        return
    }

    val navController = rememberNavController()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: AlKamelSection.HOME.route
    val currentSection = AlKamelSection.fromRoute(currentRoute)
    val semantics = LocalAlKamelSemanticColors.current

    fun navigateToRoute(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    if (showRecordQuoteDialog) {
        ManualQuoteDialog(
            onDismiss = { showRecordQuoteDialog = false },
            onSave = { globalUsd, fxYer, karat, buyYer, sellYer, confirmed, source ->
                onSaveManualQuote(globalUsd, fxYer, karat, buyYer, sellYer, confirmed, source)
                showRecordQuoteDialog = false
            }
        )
    }

    if (showSanaaFxDialog) {
        SanaaFxRateDialog(
            currentRateYer = cachedSnapshot.priceByKey(AssetKeys.FX_USD_YER)?.spotPrice,
            isManualActive = cachedSnapshot.isManualSanaaFxActive,
            onDismiss = { showSanaaFxDialog = false },
            onSaveRate = { rateYer ->
                onSaveSanaaFxRate(rateYer)
                showSanaaFxDialog = false
            },
            onResetToAuto = {
                onResetSanaaFxToAuto()
                showSanaaFxDialog = false
            }
        )
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor = MaterialTheme.colorScheme.surface,
                drawerContentColor = MaterialTheme.colorScheme.onSurface
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(vertical = 20.dp)
                ) {
                    AlKamelCompactLogo(
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = semantics.subtleBorder)
                    Spacer(modifier = Modifier.height(12.dp))

                    NavigationGroup.entries.forEach { group ->
                        Text(
                            text = group.titleAr,
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(horizontal = 24.dp, vertical = 8.dp)
                        )
                        AlKamelSection.entries
                            .filter { it.group == group }
                            .forEach { section ->
                                val selected = currentRoute == section.route
                                NavigationDrawerItem(
                                    label = {
                                        Text(
                                            text = section.titleAr,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    },
                                    icon = {
                                        Icon(
                                            imageVector = section.icon,
                                            contentDescription = section.titleAr
                                        )
                                    },
                                    selected = selected,
                                    onClick = {
                                        scope.launch { drawerState.close() }
                                        navigateToRoute(section.route)
                                    },
                                    colors = NavigationDrawerItemDefaults.colors(
                                        selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                        selectedIconColor = MaterialTheme.colorScheme.primary,
                                        selectedTextColor = MaterialTheme.colorScheme.primary,
                                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                        unselectedTextColor = MaterialTheme.colorScheme.onSurface
                                    ),
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                                )
                            }
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                }
            }
        }
    ) {
        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            topBar = {
                TopAppBar(
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AlKamelEmblemMark(size = 30.dp)
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = when (currentRoute) {
                                    AlKamelSection.GLOBAL_VS_LOCAL_ROUTE -> "مقارنة العالمي والمحلي"
                                    AlKamelSection.APP_GUIDE_ROUTE -> "دليل استخدام التطبيق"
                                    AlKamelSection.MORE_HUB_ROUTE -> "المزيد"
                                    else -> currentSection?.titleAr ?: "المزيد"
                                },
                                style = MaterialTheme.typography.titleLarge,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = { scope.launch { drawerState.open() } }) {
                            Icon(
                                imageVector = Icons.Rounded.Menu,
                                contentDescription = "القائمة الجانبية"
                            )
                        }
                    },
                    actions = {
                        val isAnySyncing = cachedSnapshot.isSyncing || cachedSnapshot.isSyncingSanaaDirect
                        IconButton(
                            onClick = onRefreshGlobal,
                            enabled = !isAnySyncing && !cachedSnapshot.isEffectivelyOffline
                        ) {
                            if (isAnySyncing) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    strokeWidth = 2.dp,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = "تحديث أسعار العالمي وصنعاء",
                                    tint = if (cachedSnapshot.isEffectivelyOffline) {
                                        MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f)
                                    } else {
                                        MaterialTheme.colorScheme.primary
                                    }
                                )
                            }
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface,
                        titleContentColor = MaterialTheme.colorScheme.onSurface,
                        navigationIconContentColor = MaterialTheme.colorScheme.primary
                    )
                )
            },
            bottomBar = {
                NavigationBar(
                    containerColor = MaterialTheme.colorScheme.surface,
                    tonalElevation = 0.dp
                ) {
                    AlKamelSection.bottomPrimarySections.forEach { section ->
                        val selected = currentRoute == section.route
                        NavigationBarItem(
                            selected = selected,
                            onClick = { navigateToRoute(section.route) },
                            icon = {
                                Icon(
                                    imageVector = section.icon,
                                    contentDescription = section.titleAr
                                )
                            },
                            label = {
                                Text(
                                    text = section.shortTitleAr,
                                    style = MaterialTheme.typography.labelSmall,
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = MaterialTheme.colorScheme.primary,
                                selectedTextColor = MaterialTheme.colorScheme.primary,
                                indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        )
                    }

                    val isMoreSelected = currentRoute == AlKamelSection.MORE_HUB_ROUTE ||
                        currentRoute == AlKamelSection.APP_GUIDE_ROUTE ||
                        (currentSection != null && !currentSection.isBottomPrimary)

                    NavigationBarItem(
                        selected = isMoreSelected,
                        onClick = { navigateToRoute(AlKamelSection.MORE_HUB_ROUTE) },
                        icon = {
                            Icon(
                                imageVector = AlKamelSection.moreHubIcon,
                                contentDescription = "المزيد"
                            )
                        },
                        label = {
                            Text(
                                text = "المزيد",
                                style = MaterialTheme.typography.labelSmall,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = MaterialTheme.colorScheme.primary,
                            selectedTextColor = MaterialTheme.colorScheme.primary,
                            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                            unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                            unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    )
                }
            }
        ) { innerPadding ->
            NavHost(
                navController = navController,
                startDestination = AlKamelSection.HOME.route,
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                AlKamelSection.entries.forEach { section ->
                    composable(route = section.route) {
                        SectionScreenHost(
                            section = section,
                            isDarkTheme = isDarkTheme,
                            cachedSnapshot = cachedSnapshot,
                            onToggleTheme = onToggleTheme,
                            onToggleManualOffline = onToggleManualOffline,
                            onSelectProvider = onSelectProvider,
                            onRefreshGlobal = onRefreshGlobal,
                            onRefreshSanaaDirect = onRefreshSanaaDirect,
                            onOpenSanaaFxDialog = { showSanaaFxDialog = true },
                            onOpenRecordQuote = { showRecordQuoteDialog = true },
                            onOpenComparison = { navigateToRoute(AlKamelSection.GLOBAL_VS_LOCAL_ROUTE) },
                            onAddAlert = onAddAlert,
                            onToggleAlert = onToggleAlert,
                            onDeleteAlert = onDeleteAlert,
                            onAddWatchlistItem = onAddWatchlistItem,
                            onRemoveWatchlistItem = onRemoveWatchlistItem,
                            onReorderWatchlistItem = onReorderWatchlistItem,
                            onRecordForecast = onRecordForecast,
                            onEvaluateForecast = onEvaluateForecast,
                            onUpdateSetting = onUpdateSetting,
                            onExportBackupJson = onExportBackupJson,
                            onClearLocalCache = onClearLocalCache,
                            onNavigateToSection = { target -> navigateToRoute(target.route) }
                        )
                    }
                }

                composable(route = AlKamelSection.GLOBAL_VS_LOCAL_ROUTE) {
                    GlobalVsLocalComparisonScreen(
                        snapshot = cachedSnapshot,
                        onRefreshAllMarketData = onRefreshGlobal
                    )
                }

                composable(route = AlKamelSection.APP_GUIDE_ROUTE) {
                    AppGuideScreen(
                        onOpenSanaaFxDialog = { showSanaaFxDialog = true }
                    )
                }

                composable(route = AlKamelSection.MORE_HUB_ROUTE) {
                    MoreHubScreen(
                        snapshot = cachedSnapshot,
                        onOpenSanaaFxDialog = { showSanaaFxDialog = true },
                        onOpenAppGuide = { navigateToRoute(AlKamelSection.APP_GUIDE_ROUTE) },
                        onSelectSection = { target ->
                            navigateToRoute(target.route)
                        }
                    )
                }
            }
        }
    }
}

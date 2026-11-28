package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.local.entity.WatchlistItemEntity
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.RemoteWatchlistQuote
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch

private data class WatchlistCatalogEntry(
    val assetKey: String,
    val titleAr: String,
    val marketType: String,
    val isRemoteSymbol: Boolean
)

private val WATCHLIST_CATALOG = listOf(
    WatchlistCatalogEntry("GC=F", "الذهب العالمي (XAU/USD)", "GLOBAL", true),
    WatchlistCatalogEntry("SI=F", "الفضة العالمية (XAG/USD)", "GLOBAL", true),
    WatchlistCatalogEntry("DX-Y.NYB", "مؤشر الدولار الأمريكي (DXY)", "FX", true),
    WatchlistCatalogEntry("SANAA_K21", "ذهب عيار 21 – اليمن (YER)", "LOCAL_SANAA", false),
    WatchlistCatalogEntry("SANAA_K24", "ذهب عيار 24 – اليمن (YER)", "LOCAL_SANAA", false),
    WatchlistCatalogEntry("USD_YER", "صرف الدولار – اليمن (USD/YER)", "FX", false),
    WatchlistCatalogEntry("^TNX", "عائد السندات الأمريكية 10 سنوات", "GLOBAL", true),
    WatchlistCatalogEntry("PL=F", "البلاتين العالمي (XPT/USD)", "GLOBAL", true),
    WatchlistCatalogEntry("CL=F", "النفط الخام الأمريكي (WTI)", "GLOBAL", true),
    WatchlistCatalogEntry("EURUSD=X", "اليورو / الدولار (EUR/USD)", "FX", true)
)

@Composable
fun WatchlistScreen(
    snapshot: CachedMarketSnapshot,
    onAddWatchlistItem: (assetKey: String, titleAr: String, marketType: String) -> Unit,
    onRemoveWatchlistItem: (assetKey: String) -> Unit,
    onReorderWatchlistItem: (List<WatchlistItemEntity>, String, Boolean) -> Unit,
    onAddAlert: (assetKey: String, titleAr: String, condition: String, targetPrice: Double, currency: String) -> Unit,
    onOpenAlerts: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var quotesMap by remember { mutableStateOf<Map<String, RemoteWatchlistQuote>>(emptyMap()) }
    var isLoading by remember { mutableStateOf(false) }

    val remoteSymbols = remember(snapshot.watchlistItems) {
        snapshot.watchlistItems.mapNotNull { item ->
            WATCHLIST_CATALOG.firstOrNull { it.assetKey == item.assetKey && it.isRemoteSymbol }?.assetKey
        }
    }

    fun refreshQuotes() {
        if (snapshot.isEffectivelyOffline || remoteSymbols.isEmpty()) return
        scope.launch {
            isLoading = true
            remote.fetchWatchlistQuotes(remoteSymbols).onSuccess { list ->
                quotesMap = list.associateBy { it.symbol }
            }
            isLoading = false
        }
    }

    LaunchedEffect(remoteSymbols, snapshot.isEffectivelyOffline) {
        refreshQuotes()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        OfflineCacheBanner(snapshot = snapshot)

        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, semantics.subtleBorder)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "قائمة المتابعة متعددة الأسواق",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "تابع الذهب، الفضة، مؤشر الدولار، وعيارات اليمن والعملات والسلع مع إعادة الترتيب والرسوم المصغرة وربط التنبيهات.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { refreshQuotes() },
                        enabled = !isLoading && !snapshot.isEffectivelyOffline && remoteSymbols.isNotEmpty(),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        Text(if (isLoading) "جارٍ التحديث..." else "تحديث الأسعار")
                    }
                    OutlinedButton(onClick = onOpenAlerts) {
                        Text("التنبيهات (${snapshot.alerts.size})")
                    }
                }
            }
        }

        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, semantics.subtleBorder)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "الأصول قيد المتابعة (${snapshot.watchlistItems.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                if (snapshot.watchlistItems.isEmpty()) {
                    Text(
                        text = "قائمة المتابعة فارغة حالياً. أضف الأصول المطلوبة من القائمة أدناه.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    snapshot.watchlistItems.forEachIndexed { idx, item ->
                        if (idx > 0) HorizontalDivider(color = semantics.subtleBorder)
                        val live = quotesMap[item.assetKey]
                        val localSaved = snapshot.priceByKey(item.assetKey)
                        val price = live?.price ?: localSaved?.sellPrice ?: localSaved?.spotPrice
                        val changePct = live?.changePercent ?: localSaved?.changePercent
                        val isPositive = (changePct ?: 0.0) >= 0.0
                        val linkedAlerts = snapshot.alerts.count {
                            it.isEnabled && (it.assetKey == item.assetKey || (item.assetKey == "GC=F" && it.assetKey == "XAU_USD"))
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(item.titleAr.replace("صنعاء", "اليمن"), fontWeight = FontWeight.Bold)
                                    Text(
                                        text = if (linkedAlerts > 0) "$linkedAlerts تنبيه مرتبط" else item.marketType,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }

                                if (live != null && live.sparkline.size >= 2) {
                                    WatchlistMiniSparklineCanvas(
                                        points = live.sparkline,
                                        strokeColor = if (isPositive) semantics.bullish else semantics.bearish
                                    )
                                }

                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        text = price?.let { String.format(java.util.Locale.US, "%.2f", it) } ?: "—",
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = changePct?.let {
                                            "${if (it >= 0) "+" else ""}${String.format(java.util.Locale.US, "%.2f", it)}%"
                                        } ?: "—",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = when {
                                            changePct == null -> MaterialTheme.colorScheme.onSurfaceVariant
                                            isPositive -> semantics.bullish
                                            else -> semantics.bearish
                                        }
                                    )
                                }
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedButton(
                                    onClick = { onReorderWatchlistItem(snapshot.watchlistItems, item.assetKey, true) },
                                    enabled = idx > 0
                                ) { Text("أعلى") }
                                OutlinedButton(
                                    onClick = { onReorderWatchlistItem(snapshot.watchlistItems, item.assetKey, false) },
                                    enabled = idx < snapshot.watchlistItems.lastIndex
                                ) { Text("أسفل") }
                                OutlinedButton(
                                    onClick = {
                                        val target = (price ?: 0.0) * 1.01
                                        onAddAlert(
                                            if (item.assetKey == "GC=F") "XAU_USD" else item.assetKey,
                                            "تنبيه ${item.titleAr}",
                                            if (item.marketType == "LOCAL_SANAA") "LOCAL:ABOVE" else "PRICE:ABOVE",
                                            target,
                                            if (item.marketType == "LOCAL_SANAA") "YER" else "USD"
                                        )
                                    }
                                ) { Text("+ تنبيه") }
                                OutlinedButton(onClick = { onRemoveWatchlistItem(item.assetKey) }) {
                                    Text("حذف")
                                }
                            }
                        }
                    }
                }
            }
        }

        val available = WATCHLIST_CATALOG.filter { entry ->
            snapshot.watchlistItems.none { it.assetKey == entry.assetKey }
        }
        if (available.isNotEmpty()) {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, semantics.subtleBorder)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "إضافة أسواق وأصول للمتابعة",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    available.forEach { entry ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(entry.titleAr, modifier = Modifier.weight(1f))
                            OutlinedButton(
                                onClick = {
                                    onAddWatchlistItem(entry.assetKey, entry.titleAr, entry.marketType)
                                }
                            ) {
                                Text("إضافة")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun WatchlistMiniSparklineCanvas(
    points: List<Double>,
    strokeColor: Color
) {
    Canvas(
        modifier = Modifier
            .width(72.dp)
            .height(26.dp)
            .padding(horizontal = 4.dp)
    ) {
        val min = points.minOrNull() ?: return@Canvas
        val max = points.maxOrNull() ?: return@Canvas
        val span = (max - min).takeIf { it > 0.0 } ?: 1.0
        val path = Path()
        points.forEachIndexed { idx, v ->
            val x = (idx.toFloat() / (points.size - 1).coerceAtLeast(1)) * size.width
            val y = size.height - (((v - min) / span).toFloat() * size.height)
            if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(
            path = path,
            color = strokeColor,
            style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
        )
        val lastX = size.width
        val lastY = size.height - (((points.last() - min) / span).toFloat() * size.height)
        drawCircle(color = strokeColor, radius = 2.5.dp.toPx(), center = Offset(lastX, lastY))
    }
}

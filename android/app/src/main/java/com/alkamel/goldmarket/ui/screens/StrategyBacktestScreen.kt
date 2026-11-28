package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.ChartHistoricalRange
import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.BacktestAndAccuracyEngine
import com.alkamel.goldmarket.domain.BacktestConfig
import com.alkamel.goldmarket.domain.BacktestDirectionFilter
import com.alkamel.goldmarket.domain.BacktestStrategy
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun StrategyBacktestScreen(
    snapshot: CachedMarketSnapshot,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var timeframe by remember { mutableStateOf(ChartTimeframe.D1) }
    var range by remember { mutableStateOf(ChartHistoricalRange.SIX_MONTHS) }
    var strategy by remember { mutableStateOf(BacktestStrategy.EMA_CROSS) }
    var dirFilter by remember { mutableStateOf(BacktestDirectionFilter.ALL) }
    var candles by remember { mutableStateOf<List<OhlcvCandle>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun loadData() {
        if (snapshot.isEffectivelyOffline) {
            errorMsg = "وضع عدم الاتصال نشط — تعذر جلب الشموع التاريخية للاختبار."
            return
        }
        scope.launch {
            isLoading = true
            errorMsg = null
            remote.fetchMarketCandles(timeframe, range)
                .onSuccess { candles = it.candles }
                .onFailure { errorMsg = it.message ?: "تعذر جلب الشموع التاريخية." }
            isLoading = false
        }
    }

    LaunchedEffect(timeframe, range) {
        loadData()
    }

    val report = remember(candles, strategy, dirFilter) {
        BacktestAndAccuracyEngine.runStrategyBacktest(
            candles = candles,
            config = BacktestConfig(
                strategy = strategy,
                directionFilter = dirFilter
            )
        )
    }

    val lineColor = MaterialTheme.colorScheme.primary

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item { OfflineCacheBanner(snapshot = snapshot) }

        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "محرك سببي خالي من التحيز المستقبلي (No Lookahead Bias)",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "اختبار الاستراتيجيات التاريخي",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Text("الاستراتيجية:", style = MaterialTheme.typography.labelLarge)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BacktestStrategy.entries.forEach { st ->
                            FilterChip(
                                selected = strategy == st,
                                onClick = { strategy = st },
                                label = { Text(st.labelAr) }
                            )
                        }
                    }

                    Text("اتجاه الصفقات الافتراضية:", style = MaterialTheme.typography.labelLarge)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        BacktestDirectionFilter.entries.forEach { df ->
                            FilterChip(
                                selected = dirFilter == df,
                                onClick = { dirFilter = df },
                                label = { Text(df.labelAr) }
                            )
                        }
                    }

                    Text("الإطار والفترة التاريخية:", style = MaterialTheme.typography.labelLarge)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(ChartTimeframe.H1, ChartTimeframe.H4, ChartTimeframe.D1).forEach { tf ->
                            FilterChip(
                                selected = timeframe == tf,
                                onClick = { timeframe = tf },
                                label = { Text(tf.code) }
                            )
                        }
                        listOf(ChartHistoricalRange.THREE_MONTHS, ChartHistoricalRange.SIX_MONTHS, ChartHistoricalRange.ONE_YEAR).forEach { rg ->
                            FilterChip(
                                selected = range == rg,
                                onClick = { range = rg },
                                label = { Text(rg.labelAr) }
                            )
                        }
                    }

                    Button(
                        onClick = { loadData() },
                        enabled = !isLoading,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (isLoading) "جاري تحميل الشموع..." else "تحديث البيانات وإعادة الاختبار")
                    }

                    if (!errorMsg.isNullOrBlank()) {
                        Text(text = errorMsg!!, color = semantics.neutralWarning, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        if (!report.available) {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = report.errorAr ?: "لا تتوفر شموع كافية.",
                        modifier = Modifier.padding(18.dp),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("نتائج الاختبار التاريخي (${report.totalBarsAnalyzed} شمعة)", style = MaterialTheme.typography.titleMedium)
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("الصفقات الافتراضية: ${report.totalTrades}", fontWeight = FontWeight.Bold)
                            Text(
                                "النجاح: ${report.winRatePercent?.let { String.format(Locale.US, "%.1f%%", it) } ?: "—"}",
                                color = semantics.bullish,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(
                                "العائد التراكمي: ${String.format(Locale.US, "%+.2f%%", report.cumulativeReturnPercent)}",
                                color = if (report.cumulativeReturnPercent >= 0) semantics.bullish else semantics.bearish,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                "أقصى تراجع: -${String.format(Locale.US, "%.2f%%", report.maxDrawdownPercent)}",
                                color = semantics.bearish
                            )
                        }
                        Text(
                            text = report.noLookaheadAuditAr,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        if (report.equityCurve.size >= 2) {
                            Canvas(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(140.dp)
                            ) {
                                val minVal = report.equityCurve.minOrNull() ?: 95.0
                                val maxVal = report.equityCurve.maxOrNull() ?: 105.0
                                val span = (maxVal - minVal).coerceAtLeast(1.0)
                                val path = Path()
                                report.equityCurve.forEachIndexed { idx, v ->
                                    val x = (idx.toFloat() / (report.equityCurve.size - 1).coerceAtLeast(1)) * size.width
                                    val y = size.height - (((v - minVal) / span).toFloat() * size.height)
                                    if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                                }
                                drawPath(path = path, color = lineColor, style = Stroke(width = 4f))
                                drawLine(
                                    color = semantics.subtleBorder,
                                    start = Offset(0f, size.height),
                                    end = Offset(size.width, size.height),
                                    strokeWidth = 2f
                                )
                            }
                        }
                    }
                }
            }

            items(report.trades.takeLast(20).reversed(), key = { it.id }) { trade ->
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(
                                text = "#${trade.id} · ${if (trade.direction == "BULLISH") "صعود افتراضي" else "هبوط افتراضي"}",
                                fontWeight = FontWeight.Bold,
                                color = if (trade.direction == "BULLISH") semantics.bullish else semantics.bearish
                            )
                            Text(
                                text = String.format(Locale.US, "%+.2f%%", trade.returnPercent),
                                fontWeight = FontWeight.Bold,
                                color = if (trade.returnPercent >= 0) semantics.bullish else semantics.bearish
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        HorizontalDivider(color = semantics.subtleBorder)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "دخول: ${String.format(Locale.US, "$%.2f", trade.entryPrice)} → خروج: ${String.format(Locale.US, "$%.2f", trade.exitPrice)} (${trade.exitReasonAr})",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = formatArabicTimestamp(trade.entryTimeMillis),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

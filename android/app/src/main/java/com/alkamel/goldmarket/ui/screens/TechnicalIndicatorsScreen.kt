package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.ChartHistoricalRange
import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import com.alkamel.goldmarket.data.remote.RemoteCandlesResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.MarketDirection
import com.alkamel.goldmarket.domain.TechnicalIndicatorsEngine
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun TechnicalIndicatorsScreen(
    snapshot: CachedMarketSnapshot,
    onOpenCharts: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var selectedTf by remember { mutableStateOf(ChartTimeframe.H1) }
    var activeResult by remember { mutableStateOf<RemoteCandlesResult?>(null) }
    var mtfMap by remember { mutableStateOf<Map<ChartTimeframe, List<OhlcvCandle>>>(emptyMap()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val expandedMap = remember { mutableStateMapOf<String, Boolean>() }

    fun defaultRangeFor(tf: ChartTimeframe): ChartHistoricalRange = when (tf) {
        ChartTimeframe.M1 -> ChartHistoricalRange.TODAY
        ChartTimeframe.M5, ChartTimeframe.M15 -> ChartHistoricalRange.SEVEN_DAYS
        ChartTimeframe.M30 -> ChartHistoricalRange.ONE_MONTH
        ChartTimeframe.H1 -> ChartHistoricalRange.THREE_MONTHS
        ChartTimeframe.H4 -> ChartHistoricalRange.SIX_MONTHS
        ChartTimeframe.D1, ChartTimeframe.W1 -> ChartHistoricalRange.ONE_YEAR
    }

    fun loadAll() {
        if (snapshot.isEffectivelyOffline) {
            errorMsg = "وضع عدم الاتصال نشط — تعذر تحديث المؤشرات من الخادم."
            return
        }
        scope.launch {
            isLoading = true
            errorMsg = null
            remote.fetchMarketCandles(selectedTf, defaultRangeFor(selectedTf)).fold(
                onSuccess = { activeResult = it },
                onFailure = { errorMsg = it.message ?: "تعذر جلب الشموع للمؤشرات الفنية." }
            )
            mtfMap = remote.fetchMultiTimeframeCandles()
            isLoading = false
        }
    }

    LaunchedEffect(selectedTf) {
        loadAll()
    }

    val report = remember(activeResult) {
        TechnicalIndicatorsEngine.evaluate(
            activeResult?.candles.orEmpty(),
            activeResult?.hasReliableVolume ?: false
        )
    }
    val mtfReport = remember(mtfMap) {
        TechnicalIndicatorsEngine.evaluateMultiTimeframe(mtfMap)
    }

    fun fmtPrice(v: Double?): String = if (v == null) "—" else "$" + String.format(Locale.US, "%.2f", v)
    fun fmtNum(v: Double?, d: Int = 2): String = if (v == null) "—" else String.format(Locale.US, "%.${d}f", v)

    fun dirColor(dir: MarketDirection) = when (dir) {
        MarketDirection.BULLISH -> semantics.bullish
        MarketDirection.BEARISH -> semantics.bearish
        MarketDirection.NEUTRAL -> semantics.neutralWarning
        MarketDirection.UNCLEAR -> semantics.unclear
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        OfflineCacheBanner(snapshot = snapshot)

        // Header Card
        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "المؤشرات الفنية والتحليل متعدد الفترات",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "محسوبة من ${report.candleCount} شمعة حقيقية (${selectedTf.code})",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Button(onClick = { loadAll() }, enabled = !isLoading) {
                        Text(if (isLoading) "جاري..." else "تحديث")
                    }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ChartTimeframe.entries.forEach { tf ->
                        FilterChip(
                            selected = selectedTf == tf,
                            onClick = { selectedTf = tf },
                            label = { Text(tf.code) }
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "الخلاصة: ${report.compositeSignalAr}",
                        style = MaterialTheme.typography.labelLarge,
                        color = dirColor(report.compositeDirection)
                    )
                    OutlinedButton(onClick = onOpenCharts) { Text("فتح الرسم") }
                }

                if (errorMsg != null) {
                    Text(errorMsg!!, style = MaterialTheme.typography.bodySmall, color = semantics.bearish)
                }
            }
        }

        // 1. RSI
        IndicatorCard(
            id = "rsi",
            title = "01. مؤشر القوة النسبية (RSI 14)",
            subtitle = "${report.rsi.stateLabelAr} · ${report.rsi.signalLabelAr}",
            trailingValue = fmtNum(report.rsi.value, 2),
            explanation = report.rsi.explanationAr,
            expanded = expandedMap["rsi"] == true,
            onToggleExpand = { expandedMap["rsi"] = !(expandedMap["rsi"] ?: false) }
        )

        // 2. MACD
        IndicatorCard(
            id = "macd",
            title = "02. مؤشر MACD (12, 26, 9)",
            subtitle = "${report.macd.crossoverLabelAr} · ${report.macd.momentumLabelAr}",
            trailingValue = fmtNum(report.macd.histogram, 3),
            explanation = report.macd.explanationAr,
            expanded = expandedMap["macd"] == true,
            onToggleExpand = { expandedMap["macd"] = !(expandedMap["macd"] ?: false) }
        ) {
            Text(
                text = "MACD: ${fmtNum(report.macd.macdLine, 3)}  |  Signal: ${fmtNum(report.macd.signalLine, 3)}  |  Hist: ${fmtNum(report.macd.histogram, 3)}",
                style = MaterialTheme.typography.bodySmall
            )
        }

        // 3. EMA 20 / 50 / 100 / 200
        IndicatorCard(
            id = "ema",
            title = "03. المتوسطات المتحركة الأسية (EMA)",
            subtitle = report.ema.signalLabelAr,
            trailingValue = fmtPrice(report.ema.ema20),
            explanation = report.ema.explanationAr,
            expanded = expandedMap["ema"] == true,
            onToggleExpand = { expandedMap["ema"] = !(expandedMap["ema"] ?: false) }
        ) {
            Text(
                text = "EMA20: ${fmtPrice(report.ema.ema20)} · EMA50: ${fmtPrice(report.ema.ema50)}",
                style = MaterialTheme.typography.bodySmall
            )
            Text(
                text = "EMA100: ${fmtPrice(report.ema.ema100)} · EMA200: ${fmtPrice(report.ema.ema200)}",
                style = MaterialTheme.typography.bodySmall
            )
        }

        // 4. Bollinger Bands
        IndicatorCard(
            id = "bb",
            title = "04. نطاقات بولينجر (Bollinger Bands)",
            subtitle = report.bollinger.volatilityLabelAr,
            trailingValue = report.bollinger.bandwidthPercent?.let { "${"%.2f".format(Locale.US, it)}%" } ?: "—",
            explanation = report.bollinger.explanationAr,
            expanded = expandedMap["bb"] == true,
            onToggleExpand = { expandedMap["bb"] = !(expandedMap["bb"] ?: false) }
        ) {
            Text(
                text = "العلوي: ${fmtPrice(report.bollinger.upper)} · الأوسط: ${fmtPrice(report.bollinger.middle)} · السفلي: ${fmtPrice(report.bollinger.lower)}",
                style = MaterialTheme.typography.bodySmall
            )
        }

        // 5. ATR
        IndicatorCard(
            id = "atr",
            title = "05. متوسط المدى الحقيقي (ATR 14)",
            subtitle = "تقييم المخاطر: ${report.atr.riskLabelAr}",
            trailingValue = fmtPrice(report.atr.valueUsd),
            explanation = report.atr.explanationAr,
            expanded = expandedMap["atr"] == true,
            onToggleExpand = { expandedMap["atr"] = !(expandedMap["atr"] ?: false) }
        )

        // 6. Volume
        IndicatorCard(
            id = "vol",
            title = "06. حجم التداول (Volume)",
            subtitle = report.volume.activityLabelAr,
            trailingValue = if (report.volume.available) fmtNum(report.volume.latestVolume, 0) else "غير متوفر",
            explanation = report.volume.explanationAr,
            expanded = expandedMap["vol"] == true,
            onToggleExpand = { expandedMap["vol"] = !(expandedMap["vol"] ?: false) }
        )

        // 7. Fibonacci
        IndicatorCard(
            id = "fib",
            title = "07. مستويات فيبوناتشي (التصحيح والامتداد)",
            subtitle = "أقرب دعم: ${fmtPrice(report.fibonacci.nearestSupport)} · أقرب مقاومة: ${fmtPrice(report.fibonacci.nearestResistance)}",
            trailingValue = fmtPrice(report.fibonacci.swingHigh),
            explanation = report.fibonacci.explanationAr,
            expanded = expandedMap["fib"] == true,
            onToggleExpand = { expandedMap["fib"] = !(expandedMap["fib"] ?: false) }
        ) {
            if (report.fibonacci.retracements.isNotEmpty()) {
                Text(
                    text = report.fibonacci.retracements.joinToString(" · ") { "${it.ratioLabel}: ${fmtPrice(it.price)}" },
                    style = MaterialTheme.typography.bodySmall
                )
                Text(
                    text = "الامتداد: " + report.fibonacci.extensions.joinToString(" · ") { "${it.ratioLabel}: ${fmtPrice(it.price)}" },
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }

        // 8. Pivot Points
        IndicatorCard(
            id = "pivot",
            title = "08. نقاط البيفوت (Pivot · R1–R3 · S1–S3)",
            subtitle = report.pivotPoints.positionLabelAr,
            trailingValue = fmtPrice(report.pivotPoints.pivot),
            explanation = report.pivotPoints.explanationAr,
            expanded = expandedMap["pivot"] == true,
            onToggleExpand = { expandedMap["pivot"] = !(expandedMap["pivot"] ?: false) }
        ) {
            Text(
                text = "R1: ${fmtPrice(report.pivotPoints.r1)} · R2: ${fmtPrice(report.pivotPoints.r2)} · R3: ${fmtPrice(report.pivotPoints.r3)}",
                style = MaterialTheme.typography.bodySmall,
                color = semantics.bearish
            )
            Text(
                text = "S1: ${fmtPrice(report.pivotPoints.s1)} · S2: ${fmtPrice(report.pivotPoints.s2)} · S3: ${fmtPrice(report.pivotPoints.s3)}",
                style = MaterialTheme.typography.bodySmall,
                color = semantics.bullish
            )
        }

        // Multi-Timeframe Summary & Table
        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "التحليل متعدد الفترات (1m – 1W)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "قصير المدى: ${mtfReport.shortTerm.labelAr} — ${mtfReport.shortTerm.detailAr}",
                    style = MaterialTheme.typography.bodySmall,
                    color = dirColor(mtfReport.shortTerm.direction)
                )
                Text(
                    text = "متوسط المدى: ${mtfReport.mediumTerm.labelAr} — ${mtfReport.mediumTerm.detailAr}",
                    style = MaterialTheme.typography.bodySmall,
                    color = dirColor(mtfReport.mediumTerm.direction)
                )
                Text(
                    text = "الاتجاه العام: ${mtfReport.overall.labelAr} — ${mtfReport.overall.detailAr}",
                    style = MaterialTheme.typography.bodySmall,
                    color = dirColor(mtfReport.overall.direction)
                )

                HorizontalDivider(color = semantics.subtleBorder)

                // Table Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("الفترة", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.7f))
                    Text("الاتجاه", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(0.9f))
                    Text("القوة", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
                    Text("الإشارة", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1.4f))
                }

                mtfReport.rows.forEach { row ->
                    HorizontalDivider(color = semantics.subtleBorder)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(row.timeframe.code, style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(0.7f))
                        Text(row.directionLabelAr, style = MaterialTheme.typography.bodySmall, color = dirColor(row.direction), modifier = Modifier.weight(0.9f))
                        Text(row.strengthLabelAr, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                        Text(row.signalLabelAr, style = MaterialTheme.typography.bodySmall, color = dirColor(row.direction), modifier = Modifier.weight(1.4f))
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun IndicatorCard(
    id: String,
    title: String,
    subtitle: String,
    trailingValue: String,
    explanation: String,
    expanded: Boolean,
    onToggleExpand: () -> Unit,
    extraContent: @Composable (() -> Unit)? = null
) {
    val semantics = LocalAlKamelSemanticColors.current
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text(
                    text = trailingValue,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            if (extraContent != null) {
                extraContent()
            }

            HorizontalDivider(color = semantics.subtleBorder)

            TextButton(onClick = onToggleExpand) {
                Text(if (expanded) "إخفاء الشرح المختصر" else "شرح مبسط للمؤشر")
            }

            if (expanded) {
                Text(
                    text = explanation,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

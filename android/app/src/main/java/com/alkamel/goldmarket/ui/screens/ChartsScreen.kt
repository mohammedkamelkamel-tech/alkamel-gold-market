package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.ChartHistoricalRange
import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import com.alkamel.goldmarket.data.remote.RemoteCandlesResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.TechnicalIndicatorsEngine
import com.alkamel.goldmarket.domain.TechnicalIndicatorsReport
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private enum class ComposeChartType(val labelAr: String) {
    CANDLESTICK("شموع يابانية"),
    LINE("خطي"),
    BAR("أعمدة OHLC")
}

@Composable
fun ChartsScreen(
    snapshot: CachedMarketSnapshot,
    onOpenIndicators: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var chartType by remember { mutableStateOf(ComposeChartType.CANDLESTICK) }
    var timeframe by remember { mutableStateOf(ChartTimeframe.H1) }
    var range by remember { mutableStateOf(ChartHistoricalRange.ONE_MONTH) }
    var customDaysInput by remember { mutableStateOf("45") }

    var showEma by remember { mutableStateOf(true) }
    var showBollinger by remember { mutableStateOf(true) }
    var showSupportResistance by remember { mutableStateOf(true) }
    var showSignals by remember { mutableStateOf(true) }

    var candlesResult by remember { mutableStateOf<RemoteCandlesResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    var visibleCount by remember { mutableIntStateOf(48) }
    var rightOffset by remember { mutableIntStateOf(0) }
    var touchedIndex by remember { mutableStateOf<Int?>(null) }

    fun loadSeries() {
        if (snapshot.isEffectivelyOffline) {
            errorMessage = "وضع عدم الاتصال نشط — تعذر تحديث الشموع من الخادم."
            return
        }
        scope.launch {
            isLoading = true
            errorMessage = null
            val customDays = customDaysInput.toLongOrNull()?.coerceIn(1L, 1825L) ?: 45L
            val nowSec = System.currentTimeMillis() / 1000L
            val fromSec = if (range == ChartHistoricalRange.CUSTOM) nowSec - customDays * 86400L else null
            val toSec = if (range == ChartHistoricalRange.CUSTOM) nowSec else null

            remote.fetchMarketCandles(timeframe, range, fromSec, toSec).fold(
                onSuccess = { res ->
                    candlesResult = res
                    visibleCount = min(res.candles.size, 48).coerceAtLeast(10)
                    rightOffset = 0
                    touchedIndex = null
                },
                onFailure = { err ->
                    errorMessage = err.message ?: "تعذر جلب بيانات الشموع التاريخية."
                }
            )
            isLoading = false
        }
    }

    LaunchedEffect(timeframe, range) {
        if (range != ChartHistoricalRange.CUSTOM) {
            loadSeries()
        }
    }

    val candles = candlesResult?.candles.orEmpty()
    val report = remember(candlesResult) {
        TechnicalIndicatorsEngine.evaluate(candles, candlesResult?.hasReliableVolume ?: false)
    }

    val safeVisible = visibleCount.coerceIn(10, max(10, candles.size))
    val maxOffset = max(0, candles.size - safeVisible)
    val safeOffset = rightOffset.coerceIn(0, maxOffset)
    val endIdx = max(0, candles.size - safeOffset)
    val startIdx = max(0, endIdx - safeVisible)

    val inspectedCandle = touchedIndex?.takeIf { it in candles.indices }?.let { candles[it] }
        ?: candles.lastOrNull()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        OfflineCacheBanner(snapshot = snapshot)

        // Header Controls Card
        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "الرسوم البيانية التفاعلية (XAU/USD)",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = candlesResult?.sourceLabelAr ?: "بيانات شموع حقيقية بدون أي أرقام وهمية",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Button(onClick = { loadSeries() }, enabled = !isLoading) {
                        Text(if (isLoading) "جاري التحميل..." else "تحديث")
                    }
                }

                // Chart Type Row
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ComposeChartType.entries.forEach { mode ->
                        FilterChip(
                            selected = chartType == mode,
                            onClick = { chartType = mode },
                            label = { Text(mode.labelAr) }
                        )
                    }
                }

                // Timeframes (1m - 1W)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ChartTimeframe.entries.forEach { tf ->
                        FilterChip(
                            selected = timeframe == tf,
                            onClick = { timeframe = tf },
                            label = { Text(tf.code) }
                        )
                    }
                }

                // Historical Ranges
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ChartHistoricalRange.entries.forEach { rng ->
                        FilterChip(
                            selected = range == rng,
                            onClick = { range = rng },
                            label = { Text(rng.labelAr) }
                        )
                    }
                }

                if (range == ChartHistoricalRange.CUSTOM) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = customDaysInput,
                            onValueChange = { customDaysInput = it.filter(Char::isDigit) },
                            label = { Text("عدد الأيام السابقة") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        Button(onClick = { loadSeries() }) {
                            Text("تطبيق")
                        }
                    }
                }

                // Overlay Toggles
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FilterChip(selected = showEma, onClick = { showEma = !showEma }, label = { Text("EMA 20/50") })
                    FilterChip(selected = showBollinger, onClick = { showBollinger = !showBollinger }, label = { Text("Bollinger") })
                    FilterChip(selected = showSupportResistance, onClick = { showSupportResistance = !showSupportResistance }, label = { Text("الدعم والمقاومة") })
                    FilterChip(selected = showSignals, onClick = { showSignals = !showSignals }, label = { Text("الإشارات") })
                }

                if (errorMessage != null) {
                    Text(
                        text = errorMessage!!,
                        style = MaterialTheme.typography.bodySmall,
                        color = semantics.bearish
                    )
                }
            }
        }

        // OHLC Touch Readout + Zoom/Pan Controls
        Card(
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (inspectedCandle != null) {
                    val fmt = SimpleDateFormat("yyyy/MM/dd HH:mm", Locale("ar"))
                    Text(
                        text = "الوقت: ${fmt.format(Date(inspectedCandle.timestampMillis))}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("O: ${"%.2f".format(Locale.US, inspectedCandle.open)}", style = MaterialTheme.typography.labelSmall)
                        Text("H: ${"%.2f".format(Locale.US, inspectedCandle.high)}", style = MaterialTheme.typography.labelSmall, color = semantics.bullish)
                        Text("L: ${"%.2f".format(Locale.US, inspectedCandle.low)}", style = MaterialTheme.typography.labelSmall, color = semantics.bearish)
                        Text("C: ${"%.2f".format(Locale.US, inspectedCandle.close)}", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                    }
                } else {
                    Text(
                        text = "المس الرسم لعرض Open / High / Low / Close والوقت الدقيق.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                // Interactive Canvas
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(260.dp)
                        .background(Color(0xFF0B0B0E), RoundedCornerShape(12.dp))
                        .border(1.dp, semantics.subtleBorder, RoundedCornerShape(12.dp))
                ) {
                    if (candles.isEmpty()) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Text(
                                text = "لا توجد شموع معروضة بعد",
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFFA5A29B)
                            )
                        }
                    } else {
                        InteractiveComposeChartCanvas(
                            candles = candles,
                            startIdx = startIdx,
                            endIdx = endIdx,
                            report = report,
                            chartType = chartType,
                            showEma = showEma,
                            showBollinger = showBollinger,
                            showSupportResistance = showSupportResistance,
                            showSignals = showSignals,
                            touchedIndex = touchedIndex,
                            onTouchIndex = { touchedIndex = it },
                            onPanDelta = { delta ->
                                rightOffset = (rightOffset + delta).coerceIn(0, maxOffset)
                            }
                        )
                    }
                }

                // Zoom / Pan / Reset Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = { visibleCount = (visibleCount * 0.75).roundToInt().coerceAtLeast(10) },
                        modifier = Modifier.weight(1f)
                    ) { Text("تكبير +") }
                    OutlinedButton(
                        onClick = { visibleCount = (visibleCount * 1.33).roundToInt().coerceAtMost(max(10, candles.size)) },
                        modifier = Modifier.weight(1f)
                    ) { Text("تصغير -") }
                    OutlinedButton(
                        onClick = {
                            visibleCount = min(candles.size, 48).coerceAtLeast(10)
                            rightOffset = 0
                            touchedIndex = null
                        },
                        modifier = Modifier.weight(1f)
                    ) { Text("إعادة ضبط") }
                }

                HorizontalDivider(color = semantics.subtleBorder)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "الإشارة (${timeframe.code}): ${report.compositeSignalAr}",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary
                    )
                    OutlinedButton(onClick = onOpenIndicators) {
                        Text("المؤشرات الفنية")
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun InteractiveComposeChartCanvas(
    candles: List<OhlcvCandle>,
    startIdx: Int,
    endIdx: Int,
    report: TechnicalIndicatorsReport,
    chartType: ComposeChartType,
    showEma: Boolean,
    showBollinger: Boolean,
    showSupportResistance: Boolean,
    showSignals: Boolean,
    touchedIndex: Int?,
    onTouchIndex: (Int) -> Unit,
    onPanDelta: (Int) -> Unit
) {
    val visible = candles.subList(startIdx, endIdx)
    if (visible.isEmpty()) return

    var minP = visible.minOf { it.low }
    var maxP = visible.maxOf { it.high }
    if (showBollinger) {
        for (i in startIdx until endIdx) {
            report.bollinger.upperSeries.getOrNull(i)?.let { maxP = max(maxP, it) }
            report.bollinger.lowerSeries.getOrNull(i)?.let { minP = min(minP, it) }
        }
    }
    val span = max(0.5, maxP - minP)
    val padMin = minP - span * 0.08
    val padMax = maxP + span * 0.08
    val padSpan = padMax - padMin

    Canvas(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 10.dp, vertical = 12.dp)
            .pointerInput(startIdx, endIdx) {
                detectTapGestures { offset ->
                    val slotW = size.width / max(1, visible.size).toFloat()
                    val local = (offset.x / slotW).toInt().coerceIn(0, visible.lastIndex)
                    onTouchIndex(startIdx + local)
                }
            }
            .pointerInput(startIdx, endIdx) {
                detectHorizontalDragGestures { change, dragAmount ->
                    change.consume()
                    val slotW = size.width / max(1, visible.size).toFloat()
                    val local = (change.position.x / slotW).toInt().coerceIn(0, visible.lastIndex)
                    onTouchIndex(startIdx + local)
                    if (kotlin.math.abs(dragAmount) > 6f) {
                        val step = if (dragAmount > 0f) 1 else -1
                        onPanDelta(step)
                    }
                }
            }
    ) {
        val w = size.width
        val h = size.height
        val slotW = w / max(1, visible.size).toFloat()
        fun yFor(price: Double): Float = (((padMax - price) / padSpan) * h).toFloat()
        fun xFor(local: Int): Float = local * slotW + slotW / 2f

        // Grid lines
        for (k in 0..4) {
            val y = (h / 4f) * k
            drawLine(Color(0xFF23232C), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
        }

        val dash = PathEffect.dashPathEffect(floatArrayOf(8f, 6f), 0f)

        // Support / Resistance Lines
        if (showSupportResistance) {
            report.resistanceLevels.take(2).forEach { lvl ->
                if (lvl in padMin..padMax) {
                    val y = yFor(lvl)
                    drawLine(Color(0xCCEF4444), Offset(0f, y), Offset(w, y), strokeWidth = 1.4f, pathEffect = dash)
                }
            }
            report.supportLevels.take(2).forEach { lvl ->
                if (lvl in padMin..padMax) {
                    val y = yFor(lvl)
                    drawLine(Color(0xCC22C55E), Offset(0f, y), Offset(w, y), strokeWidth = 1.4f, pathEffect = dash)
                }
            }
        }

        // Bollinger Bands
        if (showBollinger) {
            fun drawSeries(series: List<Double?>, color: Color) {
                val path = Path()
                var started = false
                for (local in visible.indices) {
                    val v = series.getOrNull(startIdx + local) ?: continue
                    val x = xFor(local)
                    val y = yFor(v)
                    if (!started) { path.moveTo(x, y); started = true } else path.lineTo(x, y)
                }
                if (started) drawPath(path, color, style = Stroke(width = 1.5f, pathEffect = dash))
            }
            drawSeries(report.bollinger.upperSeries, Color(0xFF60A5FA))
            drawSeries(report.bollinger.lowerSeries, Color(0xFF60A5FA))
        }

        // Main Price Series
        when (chartType) {
            ComposeChartType.LINE -> {
                val path = Path()
                visible.forEachIndexed { local, c ->
                    val x = xFor(local)
                    val y = yFor(c.close)
                    if (local == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                drawPath(path, Color(0xFFD4AF37), style = Stroke(width = 3f))
            }
            ComposeChartType.CANDLESTICK -> {
                val bodyW = (slotW * 0.64f).coerceIn(3f, 18f)
                visible.forEachIndexed { local, c ->
                    val x = xFor(local)
                    val color = if (c.close >= c.open) Color(0xFF22C55E) else Color(0xFFEF4444)
                    drawLine(color, Offset(x, yFor(c.high)), Offset(x, yFor(c.low)), strokeWidth = 1.6f)
                    val top = yFor(max(c.open, c.close))
                    val bot = yFor(min(c.open, c.close))
                    drawRect(
                        color = color,
                        topLeft = Offset(x - bodyW / 2f, top),
                        size = Size(bodyW, max(2f, bot - top))
                    )
                }
            }
            ComposeChartType.BAR -> {
                val tick = (slotW * 0.35f).coerceIn(3f, 9f)
                visible.forEachIndexed { local, c ->
                    val x = xFor(local)
                    val color = if (c.close >= c.open) Color(0xFF22C55E) else Color(0xFFEF4444)
                    drawLine(color, Offset(x, yFor(c.high)), Offset(x, yFor(c.low)), strokeWidth = 2f)
                    drawLine(color, Offset(x - tick, yFor(c.open)), Offset(x, yFor(c.open)), strokeWidth = 2f)
                    drawLine(color, Offset(x, yFor(c.close)), Offset(x + tick, yFor(c.close)), strokeWidth = 2f)
                }
            }
        }

        // EMA 20 & 50
        if (showEma) {
            fun drawEma(series: List<Double?>, color: Color) {
                val path = Path()
                var started = false
                for (local in visible.indices) {
                    val v = series.getOrNull(startIdx + local) ?: continue
                    val x = xFor(local)
                    val y = yFor(v)
                    if (!started) { path.moveTo(x, y); started = true } else path.lineTo(x, y)
                }
                if (started) drawPath(path, color, style = Stroke(width = 2f))
            }
            drawEma(report.ema.series20, Color(0xFFF59E0B))
            drawEma(report.ema.series50, Color(0xFFA855F7))
        }

        // Signals
        if (showSignals) {
            report.chartSignals.filter { it.index in startIdx until endIdx }.forEach { sig ->
                val x = xFor(sig.index - startIdx)
                val y = yFor(sig.price)
                drawCircle(
                    color = if (sig.isBullish) Color(0xFF22C55E) else Color(0xFFEF4444),
                    radius = 5f,
                    center = Offset(x, y)
                )
            }
        }

        // Crosshair
        if (touchedIndex != null && touchedIndex in startIdx until endIdx) {
            val x = xFor(touchedIndex - startIdx)
            val y = yFor(candles[touchedIndex].close)
            drawLine(Color(0xFFD4AF37), Offset(x, 0f), Offset(x, h), strokeWidth = 1.2f, pathEffect = dash)
            drawLine(Color(0xFFD4AF37), Offset(0f, y), Offset(w, y), strokeWidth = 1.2f, pathEffect = dash)
            drawCircle(Color(0xFFD4AF37), radius = 5.5f, center = Offset(x, y))
        }
    }
}

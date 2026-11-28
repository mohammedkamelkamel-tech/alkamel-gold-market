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
import androidx.compose.material3.LinearProgressIndicator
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.ChartHistoricalRange
import com.alkamel.goldmarket.data.remote.ChartTimeframe
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.RemoteCandlesResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.AutomaticKeyLevel
import com.alkamel.goldmarket.domain.KeyLevelKind
import com.alkamel.goldmarket.domain.SupportResistanceEngine
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun SupportResistanceScreen(
    snapshot: CachedMarketSnapshot,
    onOpenSmartAnalysis: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    val selectableTimeframes = remember {
        listOf(
            ChartTimeframe.M15 to ChartHistoricalRange.SEVEN_DAYS,
            ChartTimeframe.H1 to ChartHistoricalRange.ONE_MONTH,
            ChartTimeframe.H4 to ChartHistoricalRange.THREE_MONTHS,
            ChartTimeframe.D1 to ChartHistoricalRange.ONE_YEAR,
            ChartTimeframe.W1 to ChartHistoricalRange.ONE_YEAR
        )
    }

    var selectedTf by remember { mutableStateOf(ChartTimeframe.H1) }
    var candlesResult by remember { mutableStateOf<RemoteCandlesResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun loadLevels(tf: ChartTimeframe) {
        if (snapshot.isEffectivelyOffline) {
            errorMsg = "وضع عدم الاتصال نشط — يتطلب حساب المستويات توفر سلسلة شموع."
            return
        }
        val range = selectableTimeframes.firstOrNull { it.first == tf }?.second ?: ChartHistoricalRange.ONE_MONTH
        scope.launch {
            isLoading = true
            errorMsg = null
            remote.fetchMarketCandles(tf, range)
                .onSuccess { candlesResult = it }
                .onFailure { errorMsg = it.message ?: "تعذر جلب البيانات التاريخية." }
            isLoading = false
        }
    }

    LaunchedEffect(selectedTf) {
        loadLevels(selectedTf)
    }

    val report = remember(candlesResult) {
        SupportResistanceEngine.compute(candlesResult?.candles.orEmpty())
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        OfflineCacheBanner(snapshot = snapshot)

        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "الدعم والمقاومة التلقائية (S1–S3 / R1–R3)",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "تُحسب من القمم والقيعان السابقة، Pivot Points، فيبوناتشي، مناطق التذبذب، والتحليل التاريخي.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    selectableTimeframes.forEach { (tf, _) ->
                        FilterChip(
                            selected = selectedTf == tf,
                            onClick = { selectedTf = tf },
                            label = { Text(tf.code) }
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { loadLevels(selectedTf) }, enabled = !isLoading) {
                        Text(if (isLoading) "جاري الحساب..." else "تحديث المستويات")
                    }
                    OutlinedButton(onClick = onOpenSmartAnalysis) {
                        Text("التحليل الذكي")
                    }
                }

                errorMsg?.let { Text(it, color = semantics.neutralWarning, style = MaterialTheme.typography.bodySmall) }
            }
        }

        // Price Position Summary
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                report.currentPrice?.let { price ->
                    Text(
                        text = "السعر الحالي: ${String.format(Locale.US, "$%,.2f", price)}",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
                Text(report.pricePositionSummaryAr, style = MaterialTheme.typography.bodySmall)
            }
        }

        // Resistance R1..R3
        LevelGroupCard(
            titleAr = "مستويات المقاومة (R1 – R3)",
            levels = report.resistances,
            accentColor = semantics.bearish,
            emptyTextAr = "لا توجد مقاومة أعلى مؤكدة ضمن السلسلة الحالية."
        )

        // Support S1..S3
        LevelGroupCard(
            titleAr = "مستويات الدعم (S1 – S3)",
            levels = report.supports,
            accentColor = semantics.bullish,
            emptyTextAr = "لا يوجد دعم أدنى مؤكد ضمن السلسلة الحالية."
        )

        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
private fun LevelGroupCard(
    titleAr: String,
    levels: List<AutomaticKeyLevel>,
    accentColor: androidx.compose.ui.graphics.Color,
    emptyTextAr: String
) {
    val semantics = LocalAlKamelSemanticColors.current
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(titleAr, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = accentColor)
            if (levels.isEmpty()) {
                Text(emptyTextAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else {
                levels.forEachIndexed { idx, lvl ->
                    if (idx > 0) HorizontalDivider()
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(
                                text = "${lvl.code} · ${String.format(Locale.US, "$%,.2f", lvl.price)}",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${if (lvl.kind == KeyLevelKind.RESISTANCE) "+" else "-"}${String.format(Locale.US, "%.2f%%", lvl.distancePercent)} (${String.format(Locale.US, "$%,.2f", lvl.distanceUsd)})",
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = FontWeight.SemiBold,
                                color = accentColor
                            )
                        }
                        Text(
                            text = "القوة: ${lvl.strengthLabelAr} (${lvl.strengthScore}/100) · القرب: ${lvl.proximityLabelAr}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("احتمالية الارتداد: ${lvl.bounceProbabilityPercent}%", style = MaterialTheme.typography.labelSmall, color = semantics.bullish)
                            Text("احتمالية الاختراق: ${lvl.breakoutProbabilityPercent}%", style = MaterialTheme.typography.labelSmall, color = semantics.neutralWarning)
                        }
                        LinearProgressIndicator(
                            progress = { lvl.bounceProbabilityPercent / 100f },
                            modifier = Modifier.fillMaxWidth().height(5.dp)
                        )
                        Text(
                            text = "سبب التحديد: ${lvl.reasonAr}",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }
    }
}

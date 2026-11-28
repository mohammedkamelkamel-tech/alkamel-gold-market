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
import androidx.compose.material3.OutlinedTextField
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
import com.alkamel.goldmarket.data.remote.OhlcvCandle
import com.alkamel.goldmarket.data.remote.RemoteCandlesResult
import com.alkamel.goldmarket.data.remote.RemoteMacroSignalsResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.ForecastHorizon
import com.alkamel.goldmarket.domain.LocalEconomicState
import com.alkamel.goldmarket.domain.LocalSupplyDemand
import com.alkamel.goldmarket.domain.MarketDirection
import com.alkamel.goldmarket.domain.SmartAnalysisEngine
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.PracticalOutlookSection
import kotlinx.coroutines.launch
import java.util.Locale
import kotlin.math.roundToInt

@Composable
fun MarketForecastsScreen(
    snapshot: CachedMarketSnapshot,
    onRefreshAllMarketData: () -> Unit,
    onOpenSmartAnalysis: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var horizon by remember { mutableStateOf(ForecastHorizon.SHORT) }
    var supplyDemand by remember { mutableStateOf(LocalSupplyDemand.BALANCED) }
    var economicState by remember { mutableStateOf(LocalEconomicState.STABLE) }
    var makingFeeInput by remember { mutableStateOf("3500") }

    var candlesResult by remember { mutableStateOf<RemoteCandlesResult?>(null) }
    var mtfMap by remember { mutableStateOf<Map<ChartTimeframe, List<OhlcvCandle>>>(emptyMap()) }
    var macroResult by remember { mutableStateOf<RemoteMacroSignalsResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }

    fun loadInputs(target: ForecastHorizon) {
        if (snapshot.isEffectivelyOffline) return
        val range = when (target) {
            ForecastHorizon.SHORT -> ChartHistoricalRange.ONE_MONTH
            ForecastHorizon.MEDIUM -> ChartHistoricalRange.THREE_MONTHS
            ForecastHorizon.LONG -> ChartHistoricalRange.ONE_YEAR
        }
        scope.launch {
            isLoading = true
            remote.fetchMarketCandles(target.primaryTimeframe, range).onSuccess { candlesResult = it }
            mtfMap = remote.fetchMultiTimeframeCandles()
            macroResult = remote.fetchMacroSignals().getOrNull()
            isLoading = false
        }
    }

    LaunchedEffect(horizon) {
        loadInputs(horizon)
    }

    val globalReport = remember(candlesResult, mtfMap, macroResult, horizon) {
        SmartAnalysisEngine.evaluateGlobal(
            candles = candlesResult?.candles.orEmpty(),
            hasReliableVolume = candlesResult?.hasReliableVolume ?: false,
            mtfCandles = mtfMap,
            macro = macroResult,
            horizon = horizon
        )
    }

    val makingFee = makingFeeInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val sanaaReport = remember(snapshot, globalReport, horizon, supplyDemand, economicState, makingFee) {
        SmartAnalysisEngine.evaluateSanaaLocal(
            snapshot = snapshot,
            globalReport = globalReport,
            horizon = horizon,
            supplyDemand = supplyDemand,
            economicState = economicState,
            makingFeeYerPerGram = makingFee
        )
    }

    fun fmtYer(v: Double): String = "${String.format(Locale.US, "%,d", v.roundToInt())} ر.ي"
    fun dirColor(d: MarketDirection) = when (d) {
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

        // Header & Horizon
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "توقعات السوق (الذهب المحلي في صنعاء والعالمي)",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ForecastHorizon.entries.forEach { h ->
                        FilterChip(selected = horizon == h, onClick = { horizon = h }, label = { Text(h.labelAr) })
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            onRefreshAllMarketData()
                            loadInputs(horizon)
                        },
                        enabled = !isLoading && !snapshot.isSyncing
                    ) {
                        Text(if (isLoading || snapshot.isSyncing) "جاري التحديث..." else "تحديث تلقائي للتوقعات")
                    }
                    OutlinedButton(onClick = onOpenSmartAnalysis) {
                        Text("التحليل الذكي")
                    }
                }
            }
        }

        // Sana'a Local Context Inputs
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("معطيات السوق المحلي في صنعاء", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text("العرض والطلب المحلي:", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LocalSupplyDemand.entries.forEach { s ->
                        FilterChip(selected = supplyDemand == s, onClick = { supplyDemand = s }, label = { Text(s.labelAr) })
                    }
                }
                Text("الظروف الاقتصادية والسيولة:", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LocalEconomicState.entries.forEach { e ->
                        FilterChip(selected = economicState == e, onClick = { economicState = e }, label = { Text(e.labelAr) })
                    }
                }
                OutlinedTextField(
                    value = makingFeeInput,
                    onValueChange = { makingFeeInput = it.filter { ch -> ch.isDigit() } },
                    label = { Text("متوسط المصنعية المحلية (ر.ي / غرام)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // Sana'a Local Forecast Result Card
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("توقع الذهب المحلي – صنعاء", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                Text(
                    text = sanaaReport.outcomeLabelAr,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = dirColor(sanaaReport.direction)
                )
                Text(
                    text = "درجة الثقة: ${sanaaReport.confidencePercent}% · ${sanaaReport.timeframeLabelAr}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                PracticalOutlookSection(outlook = sanaaReport.practicalOutlook)

                sanaaReport.missingNoticeAr?.let {
                    Text(it, color = semantics.neutralWarning, style = MaterialTheme.typography.bodySmall)
                }

                if (!sanaaReport.available) {
                    sanaaReport.reasonsAr.forEach { Text("• $it", style = MaterialTheme.typography.bodySmall) }
                    Button(
                        onClick = onRefreshAllMarketData,
                        enabled = !snapshot.isSyncing && !snapshot.isEffectivelyOffline
                    ) {
                        Text(if (snapshot.isSyncing) "جاري التحديث..." else "تحديث بيانات صنعاء والصرف")
                    }
                } else {
                    HorizontalDivider()
                    Text("النطاق السعري المتوقع (نطاق احتمالي وليس رقماً مؤكداً):", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    sanaaReport.karatRanges.forEach { kr ->
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "عيار ${kr.karat} (${if (kr.isConfirmed) "مرجع مؤكد" else "مرجع محسوب"}): ${fmtYer(kr.minYer)} – ${fmtYer(kr.maxYer)}",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                text = "شاملاً المصنعية: ${fmtYer(kr.minWithMakingYer)} – ${fmtYer(kr.maxWithMakingYer)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    HorizontalDivider()
                    Text("العوامل الثمانية للسوق المحلي في صنعاء", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    sanaaReport.factors.forEach { f ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(f.titleAr, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            Text(f.valueAr, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold, color = dirColor(f.direction))
                        }
                    }

                    HorizontalDivider()
                    Text("السيناريو البديل (صنعاء)", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                    Text(sanaaReport.alternativeScenarioAr, style = MaterialTheme.typography.bodySmall)
                }

                HorizontalDivider()
                Text(sanaaReport.disclaimerAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        // Global Forecast Summary Card
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("توقع الذهب العالمي (XAU/USD)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(
                    text = "${globalReport.forecastType.labelAr} · الثقة ${globalReport.confidencePercent}% · الدرجة ${globalReport.totalScore100}/100",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = dirColor(globalReport.overallDirection)
                )
                PracticalOutlookSection(outlook = globalReport.practicalOutlook)
                if (globalReport.expectedRangeMinUsd != null && globalReport.expectedRangeMaxUsd != null) {
                    Text(
                        text = "النطاق العالمي المتوقع: ${String.format(Locale.US, "$%,.2f – $%,.2f", globalReport.expectedRangeMinUsd, globalReport.expectedRangeMaxUsd)}",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
                Text(globalReport.alternativeScenarioAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

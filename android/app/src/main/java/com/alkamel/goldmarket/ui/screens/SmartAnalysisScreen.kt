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
import com.alkamel.goldmarket.data.remote.RemoteMacroSignalsResult
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.ForecastHorizon
import com.alkamel.goldmarket.domain.ForecastMeta
import com.alkamel.goldmarket.domain.MarketDirection
import com.alkamel.goldmarket.domain.RiskLevel
import com.alkamel.goldmarket.domain.SmartAnalysisEngine
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.PracticalOutlookSection
import kotlinx.coroutines.launch
import java.util.Locale

@Composable
fun SmartAnalysisScreen(
    snapshot: CachedMarketSnapshot,
    onOpenSupportResistance: () -> Unit,
    onOpenForecasts: () -> Unit,
    onRecordForecast: (
        assetKey: String,
        direction: String,
        entryPrice: Double,
        targetPrice: Double?,
        timeframeLabel: String,
        meta: ForecastMeta
    ) -> Unit,
    onOpenForecastHistory: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()
    var archivedNotice by remember { mutableStateOf<String?>(null) }

    var horizon by remember { mutableStateOf(ForecastHorizon.SHORT) }
    var candlesResult by remember { mutableStateOf<RemoteCandlesResult?>(null) }
    var mtfMap by remember { mutableStateOf<Map<ChartTimeframe, List<OhlcvCandle>>>(emptyMap()) }
    var macroResult by remember { mutableStateOf<RemoteMacroSignalsResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun rangeFor(h: ForecastHorizon): ChartHistoricalRange = when (h) {
        ForecastHorizon.SHORT -> ChartHistoricalRange.ONE_MONTH
        ForecastHorizon.MEDIUM -> ChartHistoricalRange.THREE_MONTHS
        ForecastHorizon.LONG -> ChartHistoricalRange.ONE_YEAR
    }

    fun loadAll(target: ForecastHorizon) {
        if (snapshot.isEffectivelyOffline) {
            errorMsg = "وضع عدم الاتصال نشط — لا يمكن جلب بيانات جديدة الآن."
            return
        }
        scope.launch {
            isLoading = true
            errorMsg = null
            val cRes = remote.fetchMarketCandles(target.primaryTimeframe, rangeFor(target))
            cRes.onSuccess { candlesResult = it }
                .onFailure { errorMsg = it.message ?: "تعذر جلب الشموع التاريخية." }
            mtfMap = remote.fetchMultiTimeframeCandles()
            macroResult = remote.fetchMacroSignals().getOrNull()
            isLoading = false
        }
    }

    LaunchedEffect(horizon) {
        loadAll(horizon)
    }

    val report = remember(candlesResult, mtfMap, macroResult, horizon) {
        SmartAnalysisEngine.evaluateGlobal(
            candles = candlesResult?.candles.orEmpty(),
            hasReliableVolume = candlesResult?.hasReliableVolume ?: false,
            mtfCandles = mtfMap,
            macro = macroResult,
            horizon = horizon
        )
    }

    val directionColor = when (report.overallDirection) {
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

        // Header & Horizon Picker
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "التحليل الذكي (نموذج 100 نقطة)",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "التحليل الفني 40% · متعدد الفترات 25% · الأخبار والاقتصاد 20% · الدعم والمقاومة 15%",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ForecastHorizon.entries.forEach { h ->
                        FilterChip(
                            selected = horizon == h,
                            onClick = { horizon = h },
                            label = { Text("${h.labelAr} (${h.primaryTimeframe.code})") }
                        )
                    }
                }

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(onClick = { loadAll(horizon) }, enabled = !isLoading) {
                        Text(if (isLoading) "جاري التحديث..." else "تحديث التحليل")
                    }
                    OutlinedButton(onClick = {
                        val price = report.currentPriceUsd
                        if (price != null && price > 0.0) {
                            onRecordForecast(
                                AssetKeys.GLOBAL_XAU_USD,
                                report.overallDirection.name,
                                price,
                                if (report.overallDirection == MarketDirection.BEARISH) {
                                    report.expectedRangeMinUsd
                                } else {
                                    report.expectedRangeMaxUsd
                                },
                                "${report.horizon.labelAr} (${report.horizon.primaryTimeframe.code})",
                                ForecastMeta(
                                    forecastTypeLabelAr = report.forecastType.labelAr,
                                    signalStrengthScore = report.totalScore100,
                                    confidencePercent = report.confidencePercent,
                                    invalidationPrice = report.invalidationPriceUsd,
                                    indicatorsUsed = (report.supportingIndicators + report.opposingIndicators)
                                        .map { it.nameAr }
                                        .ifEmpty { listOf("RSI", "MACD", "EMA", "Bollinger", "ATR") },
                                    reasonsAr = report.reasonsAr,
                                    supports = report.supportResistance.supports.map { it.price },
                                    resistances = report.supportResistance.resistances.map { it.price }
                                )
                            )
                            archivedNotice = "تم توثيق التوقع في السجل غير القابل للتعديل."
                        } else {
                            archivedNotice = "لا تتوفر شموع فعلية كافية للتوثيق الآن."
                        }
                    }) {
                        Text("توثيق في السجل")
                    }
                    OutlinedButton(onClick = onOpenForecastHistory) {
                        Text("سجل التوقعات")
                    }
                    OutlinedButton(onClick = onOpenSupportResistance) {
                        Text("الدعم والمقاومة")
                    }
                    OutlinedButton(onClick = onOpenForecasts) {
                        Text("توقعات اليمن")
                    }
                }

                errorMsg?.let {
                    Text(it, color = semantics.neutralWarning, style = MaterialTheme.typography.bodySmall)
                }
                archivedNotice?.let {
                    Text(it, color = semantics.bullish, style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        // Focal Smart Forecast Decision Card
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "ملخص التحليل والقرار · ${report.horizon.labelAr} (${report.horizon.hintAr})",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    text = report.forecastType.labelAr,
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = directionColor
                )
                Text(
                    text = "الاتجاه العام: ${report.overallDirectionLabelAr} · قوة الإشارة: ${report.strengthTierLabelAr}",
                    style = MaterialTheme.typography.bodyMedium
                )

                PracticalOutlookSection(outlook = report.practicalOutlook)

                HorizontalDivider()

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("الدرجة الموزونة", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("${report.totalScore100} / 100", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                    }
                    Column {
                        Text("درجة الثقة", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("${report.confidencePercent}%", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    }
                    Column {
                        Text("اكتمال البيانات", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("${report.dataCompletenessPercent}%", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    }
                }

                if (report.strongForecastBlocked || report.conflictDetected) {
                    HorizontalDivider()
                    report.strongForecastBlockedReasonAr?.let {
                        Text(it, color = semantics.neutralWarning, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                    }
                    if (report.conflictDetected) {
                        Text(
                            text = "رُصد تضارب فعلي بين المؤشرات — يوصى بالحذر أو الالتزام بقرار «انتظار».",
                            color = semantics.neutralWarning,
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }

                HorizontalDivider()
                val riskColor = when (report.riskLevel) {
                    RiskLevel.HIGH -> semantics.bearish
                    RiskLevel.LOW -> semantics.bullish
                    RiskLevel.MEDIUM -> semantics.neutralWarning
                }
                Text("مستوى المخاطرة: ${report.riskLevel.labelAr}", color = riskColor, fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodyMedium)
                Text(report.riskReasonAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

                report.invalidationPriceUsd?.let { inv ->
                    Text(
                        text = "نقطة إلغاء التوقع: ${String.format(Locale.US, "$%,.2f", inv)}",
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Text(report.invalidationExplanationAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }

                if (report.expectedRangeMinUsd != null && report.expectedRangeMaxUsd != null) {
                    Text(
                        text = "النطاق الاحتمالي: ${String.format(Locale.US, "$%,.2f – $%,.2f", report.expectedRangeMinUsd, report.expectedRangeMaxUsd)}",
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.primary,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }

                HorizontalDivider()
                Text(
                    text = report.disclaimerAr,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // 100-Point Weighted Model Breakdown
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("تفصيل الأوزان (100 نقطة)", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                report.pillars.forEach { pillar ->
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(pillar.titleAr, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                            Text("${pillar.earnedPoints} / ${pillar.weightPercent}", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                        }
                        LinearProgressIndicator(
                            progress = { (pillar.earnedPoints.toFloat() / pillar.weightPercent.toFloat()).coerceIn(0f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(6.dp)
                        )
                        Text(pillar.summaryAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }

        // Supporting vs Opposing Indicators
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("المؤشرات المؤيدة (${report.supportingIndicators.size})", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = semantics.bullish)
                if (report.supportingIndicators.isEmpty()) {
                    Text("لا توجد مؤشرات مؤيدة حاسمة حالياً.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else {
                    report.supportingIndicators.forEach { ev ->
                        Text("• ${ev.nameAr}: ${ev.readingAr}", style = MaterialTheme.typography.bodySmall)
                    }
                }
                HorizontalDivider()
                Text("المؤشرات المعارضة (${report.opposingIndicators.size})", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = semantics.bearish)
                if (report.opposingIndicators.isEmpty()) {
                    Text("لا توجد مؤشرات معارضة قوية حالياً.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                } else {
                    report.opposingIndicators.forEach { ev ->
                        Text("• ${ev.nameAr}: ${ev.readingAr}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        // Reasons & Alternative Scenario
        Card(
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("أسباب التحليل المبنية على البيانات", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                report.reasonsAr.forEachIndexed { idx, r ->
                    Text("${idx + 1}. $r", style = MaterialTheme.typography.bodySmall)
                }
                HorizontalDivider()
                Text("السيناريو البديل", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                Text(report.alternativeScenarioAr, style = MaterialTheme.typography.bodySmall)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))
    }
}

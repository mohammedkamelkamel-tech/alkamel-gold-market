package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.local.entity.PriceAlertEntity
import com.alkamel.goldmarket.data.remote.SanaaDataOrigin
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatNumber

private enum class AlertTab(val labelAr: String) {
    LOCAL_SANAA("أسعار صنعاء (ريال يمني)"),
    PRICE("الأسعار العالمية"),
    ANALYSIS("التحليل والإشارات"),
    NEWS_CALENDAR("الأخبار والتقويم")
}

private enum class AlertLiveStatus {
    TRIGGERED,
    MONITORING,
    WAITING_DATA,
    PAUSED
}

private data class EvaluatedAlertState(
    val status: AlertLiveStatus,
    val labelAr: String
)

private fun resolveCurrentSanaaPriceYer(
    assetKey: String,
    snapshot: CachedMarketSnapshot
): Pair<Double, String>? {
    val sanaaDirect = snapshot.sanaaDirectSnapshot
    if (assetKey == AssetKeys.SANAA_GOLD_POUND) {
        val coin = sanaaDirect?.coinReadings?.firstOrNull {
            it.origin != SanaaDataOrigin.UNAVAILABLE && (it.sellYer != null || it.buyYer != null)
        }
        val coinPrice = coin?.sellYer ?: coin?.buyYer
        if (coin != null && coinPrice != null && coinPrice > 0.0) {
            return coinPrice to coin.sourceNameAr.ifBlank { "مصادر صنعاء" }
        }
        return null
    }

    if (assetKey == AssetKeys.FX_USD_YER) {
        val directFx = sanaaDirect?.fxReadings?.firstOrNull {
            it.pairCode == "USD_YER" && (it.sellYer != null || it.buyYer != null)
        }
        val savedFx = snapshot.priceByKey(AssetKeys.FX_USD_YER)
        val fxVal = savedFx?.spotPrice ?: directFx?.sellYer ?: directFx?.buyYer
        if (fxVal != null && fxVal > 0.0) {
            val src = savedFx?.sourceLabel?.ifBlank { null }
                ?: directFx?.sourceNameAr?.ifBlank { null }
                ?: "صنعاء"
            return fxVal to src
        }
        return null
    }

    val karatNum = assetKey.removePrefix("SANAA_K").toIntOrNull()
    if (karatNum != null) {
        val directReading = sanaaDirect?.karatReadings?.firstOrNull {
            it.karat == karatNum &&
                it.origin != SanaaDataOrigin.UNAVAILABLE &&
                (it.sellYer != null || it.spotYer != null || it.buyYer != null)
        }
        val directPrice = directReading?.sellYer ?: directReading?.spotYer ?: directReading?.buyYer
        if (directReading != null && directPrice != null && directPrice > 0.0) {
            return directPrice to directReading.sourceNameAr.ifBlank { "مصادر صنعاء" }
        }
    }

    val saved = snapshot.priceByKey(assetKey)
    val savedPrice = saved?.sellPrice ?: saved?.spotPrice ?: saved?.buyPrice
    if (saved != null && savedPrice != null && savedPrice > 0.0) {
        return savedPrice to saved.sourceLabel.ifBlank { "اليمن" }
    }
    return null
}

private fun evaluateAlertLive(
    alert: PriceAlertEntity,
    snapshot: CachedMarketSnapshot
): EvaluatedAlertState {
    if (!alert.isEnabled) {
        return EvaluatedAlertState(AlertLiveStatus.PAUSED, "متوقف مؤقتاً")
    }

    val cond = alert.condition
    if (cond == "LOCAL:ABOVE" || cond == "LOCAL:BELOW") {
        val resolved = resolveCurrentSanaaPriceYer(alert.assetKey, snapshot)
            ?: return EvaluatedAlertState(AlertLiveStatus.WAITING_DATA, "بانتظار تحديث سعر صنعاء لهذا الصنف")
        val (currentYer, srcName) = resolved
        val met = if (cond == "LOCAL:ABOVE") currentYer >= alert.targetPrice else currentYer <= alert.targetPrice
        return if (met) {
            EvaluatedAlertState(
                AlertLiveStatus.TRIGGERED,
                "تم الوصول للسعر المستهدف ✓ · الحالي ${formatNumber(currentYer, 0)} YER ($srcName)"
            )
        } else {
            EvaluatedAlertState(
                AlertLiveStatus.MONITORING,
                "قيد المراقبة · سعر صنعاء الحالي ${formatNumber(currentYer, 0)} YER"
            )
        }
    }

    if (cond == "LOCAL:FX_CHANGE") {
        val resolved = resolveCurrentSanaaPriceYer(AssetKeys.FX_USD_YER, snapshot)
            ?: return EvaluatedAlertState(AlertLiveStatus.WAITING_DATA, "بانتظار سعر صرف الدولار في صنعاء")
        val (currentFx, _) = resolved
        val met = currentFx >= alert.targetPrice
        return if (met) {
            EvaluatedAlertState(AlertLiveStatus.TRIGGERED, "تم الوصول لسعر الصرف ✓ · الحالي ${formatNumber(currentFx, 0)} YER")
        } else {
            EvaluatedAlertState(AlertLiveStatus.MONITORING, "قيد المراقبة · الصرف الحالي ${formatNumber(currentFx, 0)} YER")
        }
    }

    if (cond == "PRICE:ABOVE" || cond == "PRICE:BELOW" || cond == "PRICE:BREAK_SUPPORT" || cond == "PRICE:BREAK_RESISTANCE") {
        val xau = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
            ?: return EvaluatedAlertState(AlertLiveStatus.WAITING_DATA, "بانتظار السعر العالمي للأونصة")
        val met = if (cond == "PRICE:ABOVE" || cond == "PRICE:BREAK_RESISTANCE") {
            xau >= alert.targetPrice
        } else {
            xau <= alert.targetPrice
        }
        return if (met) {
            EvaluatedAlertState(AlertLiveStatus.TRIGGERED, "تحقق الشرط ✓ · السعر العالمي $${formatNumber(xau, 2)}")
        } else {
            EvaluatedAlertState(AlertLiveStatus.MONITORING, "قيد المراقبة · العالمي $${formatNumber(xau, 2)}")
        }
    }

    if (cond == "PRICE:PCT_UP" || cond == "PRICE:PCT_DOWN") {
        val pct = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.changePercent
            ?: return EvaluatedAlertState(AlertLiveStatus.WAITING_DATA, "بانتظار نسبة التغير اليومية")
        val met = if (cond == "PRICE:PCT_UP") pct >= alert.targetPrice else pct <= -kotlin.math.abs(alert.targetPrice)
        return if (met) {
            EvaluatedAlertState(AlertLiveStatus.TRIGGERED, "تحقق شرط النسبة ✓ (${formatNumber(pct, 2)}%)")
        } else {
            EvaluatedAlertState(AlertLiveStatus.MONITORING, "قيد المراقبة · التغير الحالي ${formatNumber(pct, 2)}%")
        }
    }

    return EvaluatedAlertState(AlertLiveStatus.MONITORING, "مفعّل وقيد المراقبة المستمرة")
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AlertsScreen(
    snapshot: CachedMarketSnapshot,
    onAddAlert: (assetKey: String, titleAr: String, condition: String, targetPrice: Double, currency: String) -> Unit,
    onToggleAlert: (PriceAlertEntity) -> Unit,
    onDeleteAlert: (Long) -> Unit,
    onOpenCalendar: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    var selectedTab by remember { mutableStateOf(AlertTab.LOCAL_SANAA) }
    var selectedRuleCode by remember { mutableStateOf("LOCAL:ABOVE") }
    var selectedKarat by remember { mutableIntStateOf(21) }
    var isGoldPoundSelected by remember { mutableStateOf(false) }
    var numericInput by remember { mutableStateOf("") }
    var customTitle by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }

    val rulesForTab: List<Triple<String, String, Boolean>> = when (selectedTab) {
        AlertTab.LOCAL_SANAA -> listOf(
            Triple("LOCAL:ABOVE", "ارتفاع السعر في صنعاء إلى أو فوق (YER)", true),
            Triple("LOCAL:BELOW", "هبوط السعر في صنعاء إلى أو دون (YER)", true),
            Triple("LOCAL:FX_CHANGE", "وصول سعر صرف الدولار في صنعاء إلى (YER)", true),
            Triple("LOCAL:PCT_MOVE", "تغير محلي بنسبة (%)", true),
            Triple("LOCAL:GAP_CHANGE", "تغير الفجوة بين العالمي وصنعاء (%)", true)
        )
        AlertTab.PRICE -> listOf(
            Triple("PRICE:ABOVE", "وصول أو تجاوز السعر العالمي ($)", true),
            Triple("PRICE:BELOW", "هبوط السعر العالمي إلى أو دون ($)", true),
            Triple("PRICE:PCT_UP", "صعود يومي بنسبة (%)", true),
            Triple("PRICE:PCT_DOWN", "هبوط يومي بنسبة (%)", true),
            Triple("PRICE:BREAK_SUPPORT", "كسر مستوى دعم ($)", true),
            Triple("PRICE:BREAK_RESISTANCE", "اختراق مستوى مقاومة ($)", true)
        )
        AlertTab.ANALYSIS -> listOf(
            Triple("ANALYSIS:STRONG_BULLISH", "ظهور إشارة صعود قوية", false),
            Triple("ANALYSIS:STRONG_BEARISH", "ظهور إشارة هبوط قوية", false),
            Triple("ANALYSIS:TREND_CHANGE", "تغير الاتجاه العام", false),
            Triple("ANALYSIS:INDICATOR_CONFLICT", "تعارض المؤشرات الفنية", false),
            Triple("ANALYSIS:FORECAST_INVALIDATED", "إلغاء التوقع السابق ($)", true)
        )
        AlertTab.NEWS_CALENDAR -> listOf(
            Triple("NEWS:HIGH_IMPACT", "الأخبار الاقتصادية القوية", false),
            Triple("CALENDAR:15M", "تذكير قبل الأحداث بـ 15 دقيقة", false),
            Triple("CALENDAR:30M", "تذكير قبل الأحداث بـ 30 دقيقة", false),
            Triple("CALENDAR:60M", "تذكير قبل الأحداث بـ 60 دقيقة", false)
        )
    }

    val activeRule = rulesForTab.firstOrNull { it.first == selectedRuleCode } ?: rulesForTab.first()
    val previewSanaaKey = when {
        activeRule.first == "LOCAL:FX_CHANGE" -> AssetKeys.FX_USD_YER
        isGoldPoundSelected -> AssetKeys.SANAA_GOLD_POUND
        else -> AssetKeys.localSanaaKarat(selectedKarat)
    }
    val liveSanaaReference = resolveCurrentSanaaPriceYer(previewSanaaKey, snapshot)
    val evaluatedAlerts = snapshot.alerts.map { it to evaluateAlertLive(it, snapshot) }
    val triggeredCount = evaluatedAlerts.count { it.second.status == AlertLiveStatus.TRIGGERED }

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
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "نظام التنبيهات المتكامل",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "مراقبة فورية لأسعار الذهب والجنيه الذهب في صنعاء بالريال اليمني والأسعار العالمية بالدولار — مربوطة تلقائياً بآخر تحديث من مصادر صنعاء.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    AlertTab.entries.forEach { tab ->
                        FilterChip(
                            selected = selectedTab == tab,
                            onClick = {
                                selectedTab = tab
                                selectedRuleCode = when (tab) {
                                    AlertTab.LOCAL_SANAA -> "LOCAL:ABOVE"
                                    AlertTab.PRICE -> "PRICE:ABOVE"
                                    AlertTab.ANALYSIS -> "ANALYSIS:STRONG_BULLISH"
                                    AlertTab.NEWS_CALENDAR -> "NEWS:HIGH_IMPACT"
                                }
                                errorText = null
                            },
                            label = { Text(tab.labelAr) }
                        )
                    }
                }

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    rulesForTab.forEach { (code, label, _) ->
                        FilterChip(
                            selected = activeRule.first == code,
                            onClick = { selectedRuleCode = code },
                            label = { Text(label) }
                        )
                    }
                }

                if (selectedTab == AlertTab.LOCAL_SANAA &&
                    activeRule.first != "LOCAL:FX_CHANGE" &&
                    activeRule.first != "LOCAL:GAP_CHANGE"
                ) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        FilterChip(
                            selected = isGoldPoundSelected,
                            onClick = { isGoldPoundSelected = true },
                            label = { Text("الجنيه الذهب – صنعاء") }
                        )
                        listOf(21, 24, 18, 22, 14, 12).forEach { karat ->
                            FilterChip(
                                selected = !isGoldPoundSelected && selectedKarat == karat,
                                onClick = {
                                    isGoldPoundSelected = false
                                    selectedKarat = karat
                                },
                                label = { Text("عيار $karat – صنعاء") }
                            )
                        }
                    }
                }

                if (selectedTab == AlertTab.LOCAL_SANAA && liveSanaaReference != null) {
                    Text(
                        text = "السعر الحالي المرجعي في صنعاء: ${formatNumber(liveSanaaReference.first, 0)} YER (${liveSanaaReference.second})",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                if (activeRule.third) {
                    OutlinedTextField(
                        value = numericInput,
                        onValueChange = { numericInput = it },
                        label = {
                            Text(
                                if (selectedTab == AlertTab.LOCAL_SANAA && activeRule.first != "LOCAL:PCT_MOVE" && activeRule.first != "LOCAL:GAP_CHANGE") {
                                    "السعر المستهدف بالريال اليمني (YER)"
                                } else {
                                    "القيمة المستهدفة"
                                }
                            )
                        },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                }

                OutlinedTextField(
                    value = customTitle,
                    onValueChange = { customTitle = it },
                    label = { Text("عنوان التنبيه (اختياري)") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
                )

                errorText?.let {
                    Text(it, style = MaterialTheme.typography.bodySmall, color = semantics.bearish)
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            val value = if (activeRule.third) {
                                numericInput.toDoubleOrNull()
                            } else {
                                0.0
                            }
                            if (activeRule.third && (value == null || value <= 0.0)) {
                                errorText = "يرجى إدخال قيمة رقمية صحيحة أكبر من الصفر."
                            } else {
                                val assetKey = when (selectedTab) {
                                    AlertTab.PRICE -> AssetKeys.GLOBAL_XAU_USD
                                    AlertTab.ANALYSIS -> "ANALYSIS_XAU_USD"
                                    AlertTab.LOCAL_SANAA -> when {
                                        activeRule.first == "LOCAL:FX_CHANGE" -> AssetKeys.FX_USD_YER
                                        isGoldPoundSelected -> AssetKeys.SANAA_GOLD_POUND
                                        else -> AssetKeys.localSanaaKarat(selectedKarat)
                                    }
                                    AlertTab.NEWS_CALENDAR -> activeRule.first
                                }
                                val currency = if (selectedTab == AlertTab.LOCAL_SANAA) "YER" else "USD"
                                val finalTitle = customTitle.trim().ifBlank {
                                    if (selectedTab == AlertTab.LOCAL_SANAA && activeRule.first != "LOCAL:FX_CHANGE") {
                                        val itemLabel = if (isGoldPoundSelected) "الجنيه الذهب – صنعاء" else "عيار $selectedKarat – صنعاء"
                                        "$itemLabel · ${activeRule.second}"
                                    } else {
                                        activeRule.second
                                    }
                                }
                                onAddAlert(assetKey, finalTitle, activeRule.first, value ?: 0.0, currency)
                                numericInput = ""
                                customTitle = ""
                                errorText = null
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        Text("حفظ التنبيه")
                    }

                    OutlinedButton(onClick = onOpenCalendar) {
                        Text("التقويم الاقتصادي")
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
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "التنبيهات المحفوظة (${snapshot.alerts.size})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    if (triggeredCount > 0) {
                        Text(
                            text = "متحققة الآن: $triggeredCount",
                            style = MaterialTheme.typography.labelMedium,
                            color = semantics.bullish,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                if (evaluatedAlerts.isEmpty()) {
                    Text(
                        text = "لا توجد تنبيهات مضافة بعد. أنشئ تنبيهك الأول لأسعار صنعاء أو العالمي من النموذج أعلاه.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    evaluatedAlerts.forEachIndexed { idx, (alert, liveState) ->
                        if (idx > 0) HorizontalDivider(color = semantics.subtleBorder)
                        val statusColor = when (liveState.status) {
                            AlertLiveStatus.TRIGGERED -> semantics.bullish
                            AlertLiveStatus.WAITING_DATA -> semantics.neutralWarning
                            AlertLiveStatus.PAUSED -> MaterialTheme.colorScheme.onSurfaceVariant
                            AlertLiveStatus.MONITORING -> MaterialTheme.colorScheme.primary
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Text(
                                    text = alert.titleAr,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = if (alert.targetPrice > 0.0) {
                                        val decimals = if (alert.currency == "YER") 0 else 2
                                        "المستهدف: ${formatNumber(alert.targetPrice, decimals)} ${alert.currency}"
                                    } else {
                                        alert.condition
                                    },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = liveState.labelAr,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = statusColor,
                                    fontWeight = if (liveState.status == AlertLiveStatus.TRIGGERED) FontWeight.Bold else FontWeight.Medium
                                )
                            }
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Switch(
                                    checked = alert.isEnabled,
                                    onCheckedChange = { onToggleAlert(alert) }
                                )
                                OutlinedButton(onClick = { onDeleteAlert(alert.id) }) {
                                    Text("حذف")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

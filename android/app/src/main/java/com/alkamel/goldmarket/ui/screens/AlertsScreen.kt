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
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner

private enum class AlertTab(val labelAr: String) {
    PRICE("الأسعار العالمية"),
    ANALYSIS("التحليل والإشارات"),
    LOCAL_SANAA("محلي صنعاء"),
    NEWS_CALENDAR("الأخبار والتقويم")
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
    var selectedTab by remember { mutableStateOf(AlertTab.PRICE) }
    var selectedRuleCode by remember { mutableStateOf("PRICE:ABOVE") }
    var selectedKarat by remember { mutableIntStateOf(21) }
    var numericInput by remember { mutableStateOf("") }
    var customTitle by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }

    val rulesForTab: List<Triple<String, String, Boolean>> = when (selectedTab) {
        AlertTab.PRICE -> listOf(
            Triple("PRICE:ABOVE", "وصول أو تجاوز السعر ($)", true),
            Triple("PRICE:BELOW", "هبوط السعر إلى أو دون ($)", true),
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
        AlertTab.LOCAL_SANAA -> listOf(
            Triple("LOCAL:ABOVE", "سعر العيار أعلى من (YER)", true),
            Triple("LOCAL:BELOW", "سعر العيار أدنى من (YER)", true),
            Triple("LOCAL:PCT_MOVE", "تغير محلي بنسبة (%)", true),
            Triple("LOCAL:FX_CHANGE", "تغير سعر صرف الدولار صنعاء (YER)", true),
            Triple("LOCAL:GAP_CHANGE", "تغير الفجوة بين العالمي والمحلي (%)", true)
        )
        AlertTab.NEWS_CALENDAR -> listOf(
            Triple("NEWS:HIGH_IMPACT", "الأخبار الاقتصادية القوية", false),
            Triple("CALENDAR:15M", "تذكير قبل الأحداث بـ 15 دقيقة", false),
            Triple("CALENDAR:30M", "تذكير قبل الأحداث بـ 30 دقيقة", false),
            Triple("CALENDAR:60M", "تذكير قبل الأحداث بـ 60 دقيقة", false)
        )
    }

    val activeRule = rulesForTab.firstOrNull { it.first == selectedRuleCode } ?: rulesForTab.first()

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
                    text = "تنبيهات الأسعار العالمية، إشارات التحليل، الذهب المحلي في صنعاء لكل عيار، والأخبار والتقويم الاقتصادي — محفوظة في قاعدة Room المحلية دون تنبيهات وهمية.",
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
                                    AlertTab.PRICE -> "PRICE:ABOVE"
                                    AlertTab.ANALYSIS -> "ANALYSIS:STRONG_BULLISH"
                                    AlertTab.LOCAL_SANAA -> "LOCAL:ABOVE"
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
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(24, 22, 21, 18, 14, 12).forEach { karat ->
                            FilterChip(
                                selected = selectedKarat == karat,
                                onClick = { selectedKarat = karat },
                                label = { Text("عيار $karat") }
                            )
                        }
                    }
                }

                if (activeRule.third) {
                    OutlinedTextField(
                        value = numericInput,
                        onValueChange = { numericInput = it },
                        label = { Text("القيمة المستهدفة") },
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
                                    AlertTab.LOCAL_SANAA ->
                                        if (activeRule.first == "LOCAL:FX_CHANGE") AssetKeys.FX_USD_YER
                                        else AssetKeys.localSanaaKarat(selectedKarat)
                                    AlertTab.NEWS_CALENDAR -> activeRule.first
                                }
                                val currency = if (selectedTab == AlertTab.LOCAL_SANAA) "YER" else "USD"
                                val finalTitle = customTitle.trim().ifBlank {
                                    if (selectedTab == AlertTab.LOCAL_SANAA && activeRule.first != "LOCAL:FX_CHANGE") {
                                        "عيار $selectedKarat صنعاء · ${activeRule.second}"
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
                Text(
                    text = "التنبيهات المحفوظة (${snapshot.alerts.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                if (snapshot.alerts.isEmpty()) {
                    Text(
                        text = "لا توجد تنبيهات مضافة بعد. أنشئ تنبيهك الأول من النموذج أعلاه أو من التقويم الاقتصادي.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    snapshot.alerts.forEachIndexed { idx, alert ->
                        if (idx > 0) HorizontalDivider(color = semantics.subtleBorder)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = alert.titleAr,
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = if (alert.targetPrice > 0.0) {
                                        "${alert.condition} · ${String.format(java.util.Locale.US, "%.2f", alert.targetPrice)} ${alert.currency}"
                                    } else {
                                        alert.condition
                                    },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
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

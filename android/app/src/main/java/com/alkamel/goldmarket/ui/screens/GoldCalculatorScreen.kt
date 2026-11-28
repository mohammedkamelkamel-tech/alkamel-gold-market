package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.GoldCalculatorEngine
import com.alkamel.goldmarket.domain.GoldKarat
import com.alkamel.goldmarket.domain.GoldWeightPreset
import com.alkamel.goldmarket.domain.PriceCertainty
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GoldCalculatorScreen(
    snapshot: CachedMarketSnapshot,
    onRefreshAllMarketData: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current

    var selectedPreset by remember { mutableStateOf(GoldWeightPreset.GRAM_10) }
    var customWeightInput by remember { mutableStateOf("") }
    var selectedKarat by remember { mutableStateOf(GoldKarat.K21) }

    val effectiveGrams = when (selectedPreset) {
        GoldWeightPreset.CUSTOM -> customWeightInput.trim().toDoubleOrNull() ?: 0.0
        else -> selectedPreset.grams ?: 0.0
    }

    val result = GoldCalculatorEngine.calculate(
        grams = effectiveGrams,
        karat = selectedKarat,
        snapshot = snapshot
    )

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            OfflineCacheBanner(snapshot = snapshot)
        }

        // Weight Selection
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = "1. اختيار الوزن",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        GoldWeightPreset.entries.forEach { preset ->
                            FilterChip(
                                selected = selectedPreset == preset,
                                onClick = { selectedPreset = preset },
                                label = { Text(preset.labelAr) }
                            )
                        }
                    }

                    if (selectedPreset == GoldWeightPreset.CUSTOM) {
                        Spacer(modifier = Modifier.height(12.dp))
                        OutlinedTextField(
                            value = customWeightInput,
                            onValueChange = { customWeightInput = it },
                            label = { Text("أدخل الوزن المخصص بالغرام") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        // Karat Selection
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = "2. اختيار العيار",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(10.dp))

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        GoldKarat.entries.forEach { karat ->
                            FilterChip(
                                selected = selectedKarat == karat,
                                onClick = { selectedKarat = karat },
                                label = { Text(karat.labelAr) }
                            )
                        }
                    }
                }
            }
        }

        // Calculation Output — Global Price
        item {
            val globalCertaintyColor = when (result.globalCertainty) {
                PriceCertainty.CONFIRMED -> semantics.bullish
                PriceCertainty.ESTIMATED_CALCULATED -> semantics.neutralWarning
                PriceCertainty.UNAVAILABLE -> semantics.unclear
            }

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = "النتيجة حسب السعر العالمي (XAU/USD)",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "تصنيف السعر: ${result.globalCertainty.labelAr}",
                        style = MaterialTheme.typography.labelMedium,
                        color = globalCertaintyColor
                    )

                    Spacer(modifier = Modifier.height(14.dp))
                    CalculatorResultRow(
                        label = "القيمة بالدولار (USD)",
                        value = if (result.globalTotalUsd != null) "${formatNumber(result.globalTotalUsd, 2)} USD" else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "القيمة بالريال اليمني (YER)",
                        value = if (result.globalTotalYer != null) "${formatNumber(result.globalTotalYer, 0)} YER" else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "سعر الغرام العالمي (${selectedKarat.labelAr})",
                        value = if (result.globalPricePerGramUsd != null) "${formatNumber(result.globalPricePerGramUsd, 2)} USD" else "—"
                    )
                }
            }
        }

        // Calculation Output — Local Sana'a Price (Buy / Sell / Spread)
        item {
            val localCertaintyColor = when (result.localCertainty) {
                PriceCertainty.CONFIRMED -> semantics.bullish
                PriceCertainty.ESTIMATED_CALCULATED -> semantics.neutralWarning
                PriceCertainty.UNAVAILABLE -> semantics.unclear
            }

            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(
                    width = if (result.isFromSanaaDirectSource) 1.2.dp else 1.dp,
                    color = if (result.isFromSanaaDirectSource) {
                        MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                    } else {
                        semantics.subtleBorder
                    }
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text(
                        text = if (result.isFromSanaaDirectSource) {
                            "النتيجة حسب أسعار صنعاء الفعلية (السوق المحلي)"
                        } else {
                            "النتيجة حسب السوق المحلي – اليمن"
                        },
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "تصنيف السعر: ${result.localCertainty.labelAr}",
                        style = MaterialTheme.typography.labelMedium,
                        color = localCertaintyColor
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = result.localReferenceNoteAr,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (!result.localSourceNameAr.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "المصدر: ${result.localSourceNameAr} · آخر تحديث: ${formatArabicTimestamp(result.localSourceUpdatedAtMillis)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    CalculatorResultRow(
                        label = "سعر الغرام الفعلي (${selectedKarat.labelAr} · بيع / شراء)",
                        value = if (result.localSellPerGramYer != null || result.localBuyPerGramYer != null) {
                            "${formatNumber(result.localSellPerGramYer, 0)} / ${formatNumber(result.localBuyPerGramYer, 0)} YER"
                        } else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "إجمالي قيمة البيع بالريال (YER)",
                        value = if (result.localSellTotalYer != null) "${formatNumber(result.localSellTotalYer, 0)} YER" else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "إجمالي قيمة الشراء بالريال (YER)",
                        value = if (result.localBuyTotalYer != null) "${formatNumber(result.localBuyTotalYer, 0)} YER" else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "المقابل بالدولار (بيع / شراء)",
                        value = if (result.localSellTotalUsd != null || result.localBuyTotalUsd != null) {
                            "${formatNumber(result.localSellTotalUsd, 2)} / ${formatNumber(result.localBuyTotalUsd, 2)} USD"
                        } else "—"
                    )
                    HorizontalDivider(
                        color = semantics.subtleBorder,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    CalculatorResultRow(
                        label = "الفرق بين البيع والشراء (Spread)",
                        value = if (result.spreadYer != null) {
                            val pctText = if (result.spreadPercent != null) " (${formatNumber(result.spreadPercent, 2)}%)" else ""
                            val usdText = if (result.spreadUsd != null) " · $${formatNumber(result.spreadUsd, 2)}" else ""
                            "${formatNumber(result.spreadYer, 0)} YER$pctText$usdText"
                        } else "—"
                    )
                }
            }
        }

        // Auto-refresh prices from Global + Sana'a direct sources
        item {
            val isAnySyncing = snapshot.isSyncing || snapshot.isSyncingSanaaDirect
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "آخر تحديث للبيانات: ${formatArabicTimestamp(result.localSourceUpdatedAtMillis ?: snapshot.lastUpdatedAtMillis)}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Button(
                    onClick = onRefreshAllMarketData,
                    enabled = !isAnySyncing && !snapshot.isEffectivelyOffline,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (isAnySyncing) "جاري تحديث أسعار العالمي وصنعاء..." else "تحديث أسعار العالمي ومصادر صنعاء الآن")
                }
            }
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun CalculatorResultRow(
    label: String,
    value: String
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.GlobalLocalComparisonEngine
import com.alkamel.goldmarket.domain.GoldKarat
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GlobalVsLocalComparisonScreen(
    snapshot: CachedMarketSnapshot,
    onRefreshAllMarketData: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    var selectedKarat by remember { mutableStateOf(GoldKarat.K21) }
    val comparison = GlobalLocalComparisonEngine.compare(selectedKarat, snapshot)

    val diffColor = when {
        comparison.diffYer == null -> semantics.unclear
        comparison.diffYer > 0.0 -> semantics.neutralWarning
        comparison.diffYer < 0.0 -> semantics.bullish
        else -> semantics.unclear
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item { OfflineCacheBanner(snapshot = snapshot) }

        // Karat selector
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "اختر العيار للمقارنة بين السعر العالمي الخام وسوق صنعاء الفعلي",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        GoldKarat.entries.forEach { k ->
                            FilterChip(
                                selected = selectedKarat == k,
                                onClick = { selectedKarat = k },
                                label = { Text(k.labelAr) }
                            )
                        }
                    }
                }
            }
        }

        // Comparison Breakdown Table
        item {
            val isAnySyncing = snapshot.isSyncing || snapshot.isSyncingSanaaDirect
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(
                    width = if (comparison.isFromSanaaDirectSource) 1.2.dp else 1.dp,
                    color = if (comparison.isFromSanaaDirectSource) {
                        MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)
                    } else {
                        semantics.subtleBorder
                    }
                ),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(
                        text = "نتائج المقارنة (${selectedKarat.labelAr} / غرام)",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (!comparison.actualLocalSourceAr.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "مصدر سعر صنعاء الفعلي: ${comparison.actualLocalSourceAr} (${if (comparison.actualLocalIsConfirmed) "مباشر من السوق" else "مشتق من السوق"})",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    Spacer(modifier = Modifier.height(14.dp))

                    ComparisonRow(
                        label = "سعر الغرام عالمياً (USD خام)",
                        value = if (comparison.globalGramUsd != null) "${formatNumber(comparison.globalGramUsd, 2)} USD" else "—"
                    )
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))

                    ComparisonRow(
                        label = "سعر صرف الدولار في صنعاء (USD/YER)",
                        value = if (comparison.localUsdToYerRate != null) "${formatNumber(comparison.localUsdToYerRate, 2)} YER" else "—"
                    )
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))

                    ComparisonRow(
                        label = "السعر العالمي الخام المحسوب بالريال",
                        value = if (comparison.computedLocalRawYer != null) "${formatNumber(comparison.computedLocalRawYer, 0)} YER" else "—"
                    )
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))

                    ComparisonRow(
                        label = "سعر البيع الفعلي في صنعاء",
                        value = if (comparison.actualLocalSellYer != null) "${formatNumber(comparison.actualLocalSellYer, 0)} YER" else "غير متوفر بعد"
                    )
                    if (comparison.actualLocalBuyYer != null) {
                        HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                        ComparisonRow(
                            label = "سعر الشراء الفعلي في صنعاء",
                            value = "${formatNumber(comparison.actualLocalBuyYer, 0)} YER"
                        )
                    }
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))

                    ComparisonRow(
                        label = "مقدار الفارق الحقيقي في السوق",
                        value = if (comparison.diffYer != null) {
                            val sign = if (comparison.diffYer > 0) "+" else ""
                            val usdSuffix = if (comparison.diffUsd != null) {
                                " (${if (comparison.diffUsd > 0) "+" else ""}$${formatNumber(comparison.diffUsd, 2)})"
                            } else ""
                            "$sign${formatNumber(comparison.diffYer, 0)} YER$usdSuffix"
                        } else "—",
                        valueColor = diffColor
                    )
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))

                    ComparisonRow(
                        label = "نسبة الفارق الحقيقي (%)",
                        value = if (comparison.diffPercent != null) {
                            val sign = if (comparison.diffPercent > 0) "+" else ""
                            "$sign${formatNumber(comparison.diffPercent, 2)}%"
                        } else "—",
                        valueColor = diffColor
                    )

                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "الحالة: ${comparison.gapDirectionAr}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = diffColor
                    )

                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "آخر تحديث للبيانات: ${formatArabicTimestamp(comparison.actualLocalUpdatedAtMillis ?: snapshot.lastUpdatedAtMillis)}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    Spacer(modifier = Modifier.height(14.dp))
                    Button(
                        onClick = onRefreshAllMarketData,
                        enabled = !isAnySyncing && !snapshot.isEffectivelyOffline,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (isAnySyncing) "جاري تحديث أسعار العالمي وصنعاء..." else "تحديث أسعار العالمي وصنعاء المباشرة")
                    }
                }
            }
        }

        // Gap Factors Explanation
        item {
            Text(
                text = "أسباب الفارق بين السعر العالمي وسعر صنعاء الفعلي",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )
        }

        items(GlobalLocalComparisonEngine.sanaaGapFactors) { factor ->
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = factor.titleAr,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = factor.detailAr,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun ComparisonRow(
    label: String,
    value: String,
    valueColor: androidx.compose.ui.graphics.Color = MaterialTheme.colorScheme.onSurface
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
            color = valueColor
        )
    }
}

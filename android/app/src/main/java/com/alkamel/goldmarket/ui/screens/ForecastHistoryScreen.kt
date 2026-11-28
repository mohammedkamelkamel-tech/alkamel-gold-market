package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material3.OutlinedButton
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
import com.alkamel.goldmarket.data.local.entity.ForecastRecordEntity
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.ForecastNotesCodec
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import java.util.Locale

@Composable
fun ForecastHistoryScreen(
    snapshot: CachedMarketSnapshot,
    onEvaluateForecast: (ForecastRecordEntity, Double?) -> Unit,
    onOpenSmartAnalysis: () -> Unit,
    onOpenAccuracy: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val currentXauUsd = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
    var filterStatus by remember { mutableStateOf("ALL") }

    val filtered = remember(snapshot.forecasts, filterStatus) {
        if (filterStatus == "ALL") snapshot.forecasts
        else snapshot.forecasts.filter { it.status == filterStatus }
    }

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
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "أرشيف موثق غير قابل للتعديل بعد الصدور",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "سجل التوقعات التاريخي",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "تُحفظ التوقعات تلقائياً بسعرها ووقتها ومؤشراتها وأسبابها ونقطة الإلغاء، ولا يمكن تعديل بياناتها الأصلية؛ ويُضاف فقط تقييم النتيجة بعد انتهاء الفترة.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = onOpenAccuracy,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("لوحة دقة التحليل")
                        }
                        OutlinedButton(
                            onClick = onOpenSmartAnalysis,
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("التحليل الذكي")
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(
                            "ALL" to "الكل (${snapshot.forecasts.size})",
                            "ACTIVE" to "قيد الانتظار",
                            "HIT" to "صحيح",
                            "MISSED" to "غير صحيح",
                            "NEUTRAL" to "محايد",
                            "NOT_EVALUABLE" to "غير قابل للتقييم"
                        ).forEach { (code, label) ->
                            FilterChip(
                                selected = filterStatus == code,
                                onClick = { filterStatus = code },
                                label = { Text(label) }
                            )
                        }
                    }
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "لا توجد توقعات محفوظة في هذا التصنيف بعد",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "افتح شاشة التحليل الذكي لإصدار وتوثيق التوقعات الحقيقية تلقائياً دون أي سجلات وهمية.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        } else {
            items(filtered, key = { it.id }) { rec ->
                val meta = remember(rec.notes) { ForecastNotesCodec.decode(rec.notes) }
                val dirColor = when (rec.direction) {
                    "BULLISH" -> semantics.bullish
                    "BEARISH" -> semantics.bearish
                    "NEUTRAL" -> semantics.neutralWarning
                    else -> semantics.unclear
                }
                val statusLabel = when (rec.status) {
                    "HIT" -> "صحيح"
                    "MISSED" -> "غير صحيح"
                    "NEUTRAL" -> "محايد"
                    "NOT_EVALUABLE", "EXPIRED" -> "غير قابل للتقييم"
                    else -> "قيد الانتظار"
                }
                val statusColor = when (rec.status) {
                    "HIT" -> semantics.bullish
                    "MISSED" -> semantics.bearish
                    "NEUTRAL" -> semantics.neutralWarning
                    else -> MaterialTheme.colorScheme.primary
                }

                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "موثّق · ${formatArabicTimestamp(rec.createdAtMillis)}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = statusLabel,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = statusColor
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = meta.forecastTypeLabelAr.ifBlank { rec.direction },
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = dirColor
                        )
                        Text(
                            text = "${rec.timeframeLabel} · السعر وقت التوقع: ${String.format(Locale.US, "$%.2f", rec.entryPrice)}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        Spacer(modifier = Modifier.height(10.dp))
                        HorizontalDivider(color = semantics.subtleBorder)
                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "القوة: ${meta.signalStrengthScore?.let { "$it/100" } ?: "—"}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "الثقة: ${meta.confidencePercent?.let { "$it%" } ?: "—"}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "الإلغاء: ${meta.invalidationPrice?.let { String.format(Locale.US, "$%.2f", it) } ?: "—"}",
                                style = MaterialTheme.typography.labelMedium,
                                color = semantics.bearish
                            )
                        }

                        if (meta.reasonsAr.isNotEmpty()) {
                            Spacer(modifier = Modifier.height(8.dp))
                            meta.reasonsAr.take(3).forEach { reason ->
                                Text(
                                    text = "• $reason",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        if (rec.status == "ACTIVE") {
                            Spacer(modifier = Modifier.height(10.dp))
                            OutlinedButton(
                                onClick = { onEvaluateForecast(rec, currentXauUsd) },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("تقييم التوقع الآن وفق السعر الفعلي")
                            }
                        } else {
                            meta.evaluationNoteAr?.takeIf { it.isNotBlank() }?.let { evalNote ->
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = "نتيجة التقييم: $evalNote",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = statusColor
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

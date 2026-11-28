package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.BacktestAndAccuracyEngine
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import java.util.Locale

@Composable
fun AnalysisAccuracyScreen(
    snapshot: CachedMarketSnapshot,
    onOpenForecastHistory: () -> Unit,
    onOpenSmartAnalysis: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val stats = remember(snapshot.forecasts) {
        BacktestAndAccuracyEngine.computeAnalysisAccuracyStats(snapshot.forecasts)
    }

    fun fmtPct(v: Double?): String = if (v == null) "—" else String.format(Locale.US, "%.1f%%", v)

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
                        text = "لوحة إحصائيات دقة التحليل",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "تُحتسب جميع النسب أدناه من التوقعات المحفوظة والمقيّمة فعلياً في قاعدة Room المحلية فقط دون أي نسب وهمية.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text("نسبة النجاح الفعلية", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(
                                text = fmtPct(stats.overallSuccessRate),
                                style = MaterialTheme.typography.headlineMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        Column {
                            Text("إجمالي السجل", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${stats.totalRecorded}", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = semantics.subtleBorder)
                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("صحيحة: ${stats.correctCount}", color = semantics.bullish, fontWeight = FontWeight.SemiBold)
                        Text("خاطئة: ${stats.incorrectCount}", color = semantics.bearish, fontWeight = FontWeight.SemiBold)
                        Text("محايدة: ${stats.neutralCount}", color = semantics.neutralWarning, fontWeight = FontWeight.SemiBold)
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(onClick = onOpenForecastHistory, modifier = Modifier.weight(1f)) {
                            Text("سجل التوقعات")
                        }
                        OutlinedButton(onClick = onOpenSmartAnalysis, modifier = Modifier.weight(1f)) {
                            Text("التحليل الذكي")
                        }
                    }
                }
            }
        }

        // Direction Breakdown
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "الدقة حسب الاتجاه",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("دقة الصعود")
                        Text(fmtPct(stats.bullishAccuracy), color = semantics.bullish, fontWeight = FontWeight.Bold)
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("دقة الهبوط")
                        Text(fmtPct(stats.bearishAccuracy), color = semantics.bearish, fontWeight = FontWeight.Bold)
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("دقة الجانبي")
                        Text(fmtPct(stats.sidewaysAccuracy), color = semantics.neutralWarning, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Best Timeframe & Best Signal
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "أفضل فترة تحليل وأفضل نوع إشارة",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "أفضل فترة تحليل: ${stats.bestTimeframe?.let { "${it.timeframeLabel} (${fmtPct(it.accuracyPercent)})" } ?: "بانتظار توقعات مقيّمة"}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "أفضل نوع إشارة: ${stats.bestSignalType?.let { "${it.signalTypeLabelAr} (${fmtPct(it.accuracyPercent)})" } ?: "بانتظار توقعات مقيّمة"}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }
        }

        // Per-Timeframe Table
        if (stats.byTimeframe.isNotEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "دقة كل فترة زمنية",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        stats.byTimeframe.forEach { row ->
                            HorizontalDivider(color = semantics.subtleBorder)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column {
                                    Text(row.timeframeLabel, fontWeight = FontWeight.SemiBold)
                                    Text(
                                        "إجمالي: ${row.total} · صحيح: ${row.correct} · خطأ: ${row.incorrect} · محايد: ${row.neutral}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Text(
                                    fmtPct(row.accuracyPercent),
                                    color = MaterialTheme.colorScheme.primary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

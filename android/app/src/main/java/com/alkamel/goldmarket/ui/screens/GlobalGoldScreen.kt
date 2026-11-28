package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.CompareArrows
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.GoldMarketProvider
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.GoldCalculatorEngine
import com.alkamel.goldmarket.domain.GoldKarat
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

@Composable
fun GlobalGoldScreen(
    snapshot: CachedMarketSnapshot,
    onSelectProvider: (GoldMarketProvider) -> Unit,
    onRefreshGlobal: () -> Unit,
    onOpenComparison: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val globalEntity = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)
    val ounceUsd = globalEntity?.spotPrice
    val changeAmt = globalEntity?.changeAmount
    val changePct = globalEntity?.changePercent

    val openProviders = GoldMarketProvider.entries.filter { !it.requiresApiKey }
    val activeSourceDisplay = when {
        snapshot.selectedProvider == GoldMarketProvider.GOLDPRICE_ORG -> "GoldPrice.org"
        snapshot.selectedProvider == GoldMarketProvider.GOLD_API_COM -> "Gold-API.com"
        !globalEntity?.sourceLabel.isNullOrBlank() -> globalEntity!!.sourceLabel
        else -> snapshot.selectedProvider.labelAr
    }

    val sparklineValues = snapshot.recentHistory
        .filter { it.assetKey == AssetKeys.GLOBAL_XAU_USD }
        .takeLast(24)
        .map { it.closePrice }

    val (directionLabel, directionColor, directionIcon) = when {
        changePct == null -> Triple("بانتظار الحركة", semantics.unclear, Icons.Rounded.Remove)
        changePct > 0.05 -> Triple("صعود", semantics.bullish, Icons.Rounded.ArrowUpward)
        changePct < -0.05 -> Triple("هبوط", semantics.bearish, Icons.Rounded.ArrowDownward)
        else -> Triple("استقرار", semantics.neutralWarning, Icons.Rounded.Remove)
    }

    val connectionStatusText = if (snapshot.isEffectivelyOffline) {
        "🟡 غير متصل – آخر سعر محفوظ"
    } else {
        "🟢 متصل – تحديث مباشر"
    }
    val connectionStatusColor = if (snapshot.isEffectivelyOffline) {
        semantics.neutralWarning
    } else {
        semantics.bullish
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Show transient network error ONLY while online (never duplicate offline message)
        val netError = snapshot.lastNetworkError
        if (!snapshot.isEffectivelyOffline && !netError.isNullOrBlank()) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.bearish.copy(alpha = 0.5f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = netError,
                        style = MaterialTheme.typography.bodyMedium,
                        color = semantics.bearish,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }

        // Clean, Organized Global Data Source Card (Open Sources Only)
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Top Row: Title + Active Source & Refresh Button
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "مصدر البيانات العالمي",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = "المصدر النشط: $activeSourceDisplay",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Button(
                            onClick = onRefreshGlobal,
                            enabled = !snapshot.isSyncing && !snapshot.isEffectivelyOffline,
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp)
                        ) {
                            if (snapshot.isSyncing) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    strokeWidth = 2.dp
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (snapshot.isSyncing) "جاري التحديث..." else "تحديث الأسعار",
                                maxLines = 1
                            )
                        }
                    }

                    // Single Organized Status & Timestamp Line
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                        border = BorderStroke(1.dp, connectionStatusColor.copy(alpha = 0.35f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = connectionStatusText,
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = connectionStatusColor,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = formatArabicTimestamp(globalEntity?.updatedAtMillis ?: snapshot.lastUpdatedAtMillis),
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    // Equal-Width Clean Open Source Buttons (Paid-key sources live in Settings only)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        openProviders.forEach { provider ->
                            val isSelected = snapshot.selectedProvider == provider
                            val shortLabel = when (provider) {
                                GoldMarketProvider.AUTO -> "تلقائي"
                                GoldMarketProvider.GOLDPRICE_ORG -> "GoldPrice.org"
                                GoldMarketProvider.GOLD_API_COM -> "Gold-API.com"
                                else -> provider.labelAr
                            }
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = if (isSelected) {
                                    MaterialTheme.colorScheme.primaryContainer
                                } else {
                                    MaterialTheme.colorScheme.surface
                                },
                                border = BorderStroke(
                                    width = if (isSelected) 1.4.dp else 1.dp,
                                    color = if (isSelected) MaterialTheme.colorScheme.primary else semantics.subtleBorder
                                ),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { onSelectProvider(provider) }
                            ) {
                                Text(
                                    text = shortLabel,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) {
                                        MaterialTheme.colorScheme.primary
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    textAlign = TextAlign.Center,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 6.dp, vertical = 10.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // Hero Ounce Card (XAU/USD)
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "أونصة الذهب العالمية (XAU/USD)",
                                style = MaterialTheme.typography.labelLarge,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = if (ounceUsd != null) "${formatNumber(ounceUsd, 2)} USD" else "—",
                                style = MaterialTheme.typography.displaySmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = directionIcon,
                                contentDescription = directionLabel,
                                tint = directionColor,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (changePct != null) {
                                    val sign = if (changePct > 0) "+" else ""
                                    "$sign${formatNumber(changePct, 2)}%"
                                } else directionLabel,
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = directionColor
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // Mini Daily Sparkline
                    if (sparklineValues.size >= 2) {
                        MiniSparklineCanvas(
                            values = sparklineValues,
                            lineColor = directionColor,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(54.dp)
                        )
                    } else {
                        Text(
                            text = "الرسم المصغر للحركة اليومية يظهر تلقائياً عند توفر قراءتين زمنيتين فأكثر.",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    HorizontalDivider(color = semantics.subtleBorder)
                    Spacer(modifier = Modifier.height(14.dp))

                    // OHLC & Change Grid
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        MetricMiniColumn("الافتتاح", formatNumber(globalEntity?.openPrice, 2), Modifier.weight(1f))
                        MetricMiniColumn("أعلى اليوم", formatNumber(globalEntity?.highPrice, 2), Modifier.weight(1f))
                        MetricMiniColumn("أقل اليوم", formatNumber(globalEntity?.lowPrice, 2), Modifier.weight(1f))
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        MetricMiniColumn(
                            "مقدار التغير",
                            if (changeAmt != null) "${if (changeAmt > 0) "+" else ""}${formatNumber(changeAmt, 2)} USD" else "—",
                            Modifier.weight(1f)
                        )
                        MetricMiniColumn("الاتجاه", directionLabel, Modifier.weight(1f))
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "المصدر: ${globalEntity?.sourceLabel ?: activeSourceDisplay} · آخر تحديث: ${formatArabicTimestamp(globalEntity?.updatedAtMillis)}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Global Karats per Gram (24, 22, 21, 18, 14, 12)
        item {
            Text(
                text = "سعر الغرام عالمياً حسب العيار (USD)",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                GoldKarat.entries.chunked(2).forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        pair.forEach { k ->
                            val gramUsd = ounceUsd
                                ?.div(GoldCalculatorEngine.TROY_OUNCE_GRAMS)
                                ?.times(k.purityRatio)

                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, semantics.subtleBorder),
                                modifier = Modifier.weight(1f)
                            ) {
                                Column(modifier = Modifier.padding(14.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = k.labelAr,
                                            style = MaterialTheme.typography.titleMedium,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        Icon(
                                            imageVector = directionIcon,
                                            contentDescription = null,
                                            tint = directionColor,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = if (gramUsd != null) "${formatNumber(gramUsd, 2)} $" else "—",
                                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Spacer(modifier = Modifier.height(4.dp))
                                    Text(
                                        text = if (changePct != null) {
                                            "${if (changePct > 0) "+" else ""}${formatNumber(changePct, 2)}%"
                                        } else "—",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = directionColor
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            OutlinedButton(
                onClick = onOpenComparison,
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(
                    imageVector = Icons.Rounded.CompareArrows,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text("فتح شاشة مقارنة الذهب العالمي والمحلي")
            }
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun MetricMiniColumn(
    label: String,
    value: String,
    modifier: Modifier = Modifier
) {
    Column(modifier = modifier) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.height(3.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
fun MiniSparklineCanvas(
    values: List<Double>,
    lineColor: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        if (values.size < 2) return@Canvas
        val minVal = values.minOrNull() ?: return@Canvas
        val maxVal = values.maxOrNull() ?: return@Canvas
        val range = (maxVal - minVal).takeIf { it > 0.0 } ?: 1.0
        val stepX = size.width / (values.size - 1).coerceAtLeast(1)

        val path = Path()
        values.forEachIndexed { index, value ->
            val x = index * stepX
            val normalizedY = ((value - minVal) / range).toFloat()
            val y = size.height - (normalizedY * size.height * 0.85f) - (size.height * 0.075f)
            if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }

        drawPath(
            path = path,
            color = lineColor,
            style = Stroke(width = 3.5f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )
    }
}

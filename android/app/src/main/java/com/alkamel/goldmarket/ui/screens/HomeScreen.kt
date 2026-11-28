package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.MarketDirection
import com.alkamel.goldmarket.domain.MarketStatusEngine
import com.alkamel.goldmarket.navigation.AlKamelSection
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

@Composable
fun HomeScreen(
    snapshot: CachedMarketSnapshot,
    onNavigateToSection: (AlKamelSection) -> Unit,
    onRefreshAllMarketData: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val marketStatus = MarketStatusEngine.evaluate(snapshot)

    val directionColor = when (marketStatus.direction) {
        MarketDirection.BULLISH -> semantics.bullish
        MarketDirection.BEARISH -> semantics.bearish
        MarketDirection.NEUTRAL -> semantics.neutralWarning
        MarketDirection.UNCLEAR -> semantics.unclear
    }

    val globalOunce = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)
    val sanaa21 = snapshot.priceByKey(AssetKeys.localSanaaKarat(21))
        ?: snapshot.prices.firstOrNull { it.marketType == "LOCAL_SANAA" }
    val fxRate = snapshot.priceByKey(AssetKeys.FX_USD_YER)

    val quickSections = listOf(
        AlKamelSection.GOLD_CALCULATOR,
        AlKamelSection.SMART_ANALYSIS,
        AlKamelSection.CHARTS,
        AlKamelSection.ALERTS,
        AlKamelSection.WATCHLIST,
        AlKamelSection.FORECAST_HISTORY
    )

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            OfflineCacheBanner(snapshot = snapshot)
        }

        // 1. بطاقة حالة السوق (Market Status Card)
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
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "حالة السوق",
                            style = MaterialTheme.typography.headlineSmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "${marketStatus.direction.badgeSymbol} ${marketStatus.direction.labelAr}",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                            color = directionColor
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "قوة الاتجاه",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = marketStatus.trendStrengthLabelAr,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "درجة الثقة",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = marketStatus.confidenceLabelAr,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "آخر تحديث: ${formatArabicTimestamp(marketStatus.lastUpdatedAtMillis)}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )

                    Spacer(modifier = Modifier.height(14.dp))
                    HorizontalDivider(color = semantics.subtleBorder)
                    Spacer(modifier = Modifier.height(14.dp))

                    Text(
                        text = marketStatus.analyticalSummaryAr,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = onRefreshAllMarketData,
                            enabled = !snapshot.isSyncing && !snapshot.isEffectivelyOffline,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (snapshot.isSyncing) "جاري التحديث..." else "تحديث تلقائي")
                        }
                        OutlinedButton(
                            onClick = { onNavigateToSection(AlKamelSection.GOLD_CALCULATOR) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("حاسبة الذهب")
                        }
                    }
                }
            }
        }

        // 2. بطاقات مختصرة لأهم الأسعار
        item {
            Text(
                text = "ملخص الأسعار المخزنة محلياً",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                PriceSummaryCard(
                    title = "الذهب العالمي (الأونصة XAU/USD)",
                    primaryValue = if (globalOunce?.spotPrice != null) {
                        "${formatNumber(globalOunce.spotPrice, 2)} USD"
                    } else "—",
                    detailText = if (globalOunce != null) {
                        "${globalOunce.sourceLabel} · ${formatArabicTimestamp(globalOunce.updatedAtMillis)}"
                    } else "جاري السحب التلقائي من مواقع البورصة",
                    onClick = { onNavigateToSection(AlKamelSection.GLOBAL_GOLD) }
                )

                PriceSummaryCard(
                    title = sanaa21?.titleAr ?: "الذهب المحلي – صنعاء (عيار 21)",
                    primaryValue = if (sanaa21 != null && (sanaa21.sellPrice != null || sanaa21.buyPrice != null)) {
                        "بيع: ${formatNumber(sanaa21.sellPrice, 0)} · شراء: ${formatNumber(sanaa21.buyPrice, 0)} YER"
                    } else if (sanaa21?.spotPrice != null) {
                        "${formatNumber(sanaa21.spotPrice, 0)} YER"
                    } else "—",
                    detailText = if (sanaa21 != null) {
                        val cert = if (sanaa21.isConfirmed) sanaa21.sourceLabel else "سعر تقديري محسوب من بيانات السوق"
                        "$cert · ${formatArabicTimestamp(sanaa21.updatedAtMillis)}"
                    } else "يُجلب تلقائياً من مواقع اليمن أو يُحسب تقديرياً",
                    onClick = { onNavigateToSection(AlKamelSection.LOCAL_GOLD_SANAA) }
                )

                PriceSummaryCard(
                    title = "سعر صرف الدولار المرجعي (صنعاء)",
                    primaryValue = if (fxRate?.spotPrice != null) {
                        "${formatNumber(fxRate.spotPrice, 2)} YER"
                    } else "—",
                    detailText = if (fxRate != null) {
                        "${fxRate.sourceLabel} · ${formatArabicTimestamp(fxRate.updatedAtMillis)}"
                    } else "يُجلب تلقائياً لحساب أسعار صنعاء والذهب",
                    onClick = { onNavigateToSection(AlKamelSection.GOLD_CALCULATOR) }
                )
            }
        }

        // 3. الأقسام السريعة الفعالة بالكامل
        item {
            Text(
                text = "وصول سريع للأقسام",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                quickSections.chunked(2).forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        pair.forEach { section ->
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, semantics.subtleBorder),
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable { onNavigateToSection(section) }
                            ) {
                                Row(
                                    modifier = Modifier.padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = section.icon,
                                        contentDescription = section.titleAr,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(22.dp)
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Text(
                                        text = section.titleAr,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun PriceSummaryCard(
    title: String,
    primaryValue: String,
    detailText: String,
    onClick: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current

    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, semantics.subtleBorder),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = primaryValue,
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = detailText,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }
            Icon(
                imageVector = Icons.Rounded.ChevronLeft,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

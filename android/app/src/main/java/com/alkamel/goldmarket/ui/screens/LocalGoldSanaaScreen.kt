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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CompareArrows
import androidx.compose.material.icons.rounded.CurrencyExchange
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.GoldCalculatorEngine
import com.alkamel.goldmarket.domain.GoldKarat
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

@Composable
fun LocalGoldSanaaScreen(
    snapshot: CachedMarketSnapshot,
    onRefreshAllMarketData: () -> Unit,
    onOpenSanaaFxDialog: () -> Unit,
    onOpenComparison: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    var showUsdEquivalent by remember { mutableStateOf(true) }

    val globalOunce = snapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
    val localFxEntity = snapshot.priceByKey(AssetKeys.FX_USD_YER)
    val intlFxEntity = snapshot.priceByKey(AssetKeys.FX_USD_YER_INTERNATIONAL)
    val effectiveFx = localFxEntity?.spotPrice

    val hasAnyEstimated = GoldKarat.entries.any { k ->
        val direct = snapshot.priceByKey(AssetKeys.localSanaaKarat(k.karat))
        direct == null || !direct.isConfirmed
    }

    val featuredKarats = listOf(GoldKarat.K24, GoldKarat.K21, GoldKarat.K18)
    val otherKarats = listOf(GoldKarat.K22, GoldKarat.K14, GoldKarat.K12)

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item { OfflineCacheBanner(snapshot = snapshot) }

        // Explicit Mandatory Disclaimer Banner when prices are calculated/estimated
        if (hasAnyEstimated) {
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.neutralWarning.copy(alpha = 0.55f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.WarningAmber,
                            contentDescription = "تنبيه",
                            tint = semantics.neutralWarning,
                            modifier = Modifier.size(20.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "سعر تقديري محسوب من بيانات السوق",
                                style = MaterialTheme.typography.titleMedium,
                                color = semantics.neutralWarning
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "الأسعار المحسوبة تقديرية وليست سعراً مؤكداً من محلات الذهب — يحسبها التطبيق من السعر العالمي وسعر صرف الدولار في صنعاء، ويمكنك تعديل سعر الدولار الفعلي مباشرة من الزر أدناه.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }

        // Sana'a FX Specificity & Controls Card
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "سعر صرف الدولار في صنعاء (YER)",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = if (snapshot.isManualSanaaFxActive) "محدد يدوياً" else "تلقائي من السوق",
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = if (snapshot.isManualSanaaFxActive) semantics.bullish else MaterialTheme.colorScheme.primary
                        )
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = if (effectiveFx != null) "${formatNumber(effectiveFx, 2)} YER" else "غير مسجل بعد — حدّده الآن",
                        style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                    if (intlFxEntity?.spotPrice != null) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "السعر الدولي الرسمي (للمعلومة فقط — لا يُعتمد لصنعاء): ${formatNumber(intlFxEntity.spotPrice, 2)} YER",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = onOpenSanaaFxDialog,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CurrencyExchange,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("تحديد سعر الدولار (صنعاء – YER)")
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "إظهار المقابل بالدولار (USD)",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Switch(
                            checked = showUsdEquivalent,
                            onCheckedChange = { showUsdEquivalent = it }
                        )
                    }

                    if (localFxEntity != null) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "المصدر: ${localFxEntity.sourceLabel} · آخر تحديث: ${formatArabicTimestamp(localFxEntity.updatedAtMillis)}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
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
                            Text(if (snapshot.isSyncing) "جاري التحديث..." else "تحديث مباشر")
                        }
                        OutlinedButton(
                            onClick = onOpenComparison,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CompareArrows,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("مقارنة العالمي")
                        }
                    }
                }
            }
        }

        // Featured Karats: 24, 21, 18
        item {
            Text(
                text = "العيارات الرئيسية في صنعاء (24 · 21 · 18)",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )
        }

        items(featuredKarats) { karat ->
            LocalKaratDetailCard(
                karat = karat,
                snapshot = snapshot,
                globalOunceUsd = globalOunce,
                localFxYer = effectiveFx,
                showUsd = showUsdEquivalent,
                highlighted = true
            )
        }

        // Remaining Karats: 22, 14, 12
        item {
            Text(
                text = "بقية العيارات (22 · 14 · 12)",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onBackground,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        items(otherKarats) { karat ->
            LocalKaratDetailCard(
                karat = karat,
                snapshot = snapshot,
                globalOunceUsd = globalOunce,
                localFxYer = effectiveFx,
                showUsd = showUsdEquivalent,
                highlighted = false
            )
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun LocalKaratDetailCard(
    karat: GoldKarat,
    snapshot: CachedMarketSnapshot,
    globalOunceUsd: Double?,
    localFxYer: Double?,
    showUsd: Boolean,
    highlighted: Boolean
) {
    val semantics = LocalAlKamelSemanticColors.current
    val direct = snapshot.priceByKey(AssetKeys.localSanaaKarat(karat.karat))
    val rawGlobalGramUsd = globalOunceUsd?.div(GoldCalculatorEngine.TROY_OUNCE_GRAMS)?.times(karat.purityRatio)
    val rawEstimatedYer = if (rawGlobalGramUsd != null && localFxYer != null && localFxYer > 0.0) {
        rawGlobalGramUsd * localFxYer
    } else null

    val isConfirmedLocal = direct?.isConfirmed == true
    val displayYer = direct?.sellPrice ?: direct?.spotPrice ?: rawEstimatedYer
    val displayUsd = if (displayYer != null && localFxYer != null && localFxYer > 0.0) {
        displayYer / localFxYer
    } else rawGlobalGramUsd

    val chgPct = direct?.changePercent
    val chgAmt = direct?.changeAmount
    val chgColor = when {
        chgPct == null -> semantics.unclear
        chgPct > 0.05 -> semantics.bullish
        chgPct < -0.05 -> semantics.bearish
        else -> semantics.neutralWarning
    }

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            width = 1.dp,
            color = if (highlighted) MaterialTheme.colorScheme.primary.copy(alpha = 0.5f) else semantics.subtleBorder
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${karat.labelAr} – صنعاء",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = if (isConfirmedLocal) "سعر محلي مؤكد" else "تقديري محسوب (خام)",
                    style = MaterialTheme.typography.labelMedium,
                    color = if (isConfirmedLocal) semantics.bullish else semantics.neutralWarning
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = if (displayYer != null) "${formatNumber(displayYer, 0)} YER / غرام" else "—",
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.primary
            )

            if (showUsd && displayUsd != null) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "المقابل بالدولار: ${formatNumber(displayUsd, 2)} USD / غرام",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = semantics.subtleBorder)
            Spacer(modifier = Modifier.height(10.dp))

            if (direct != null && (direct.buyPrice != null || direct.sellPrice != null)) {
                Text(
                    text = "سعر البيع المحلي: ${formatNumber(direct.sellPrice, 0)} YER · سعر الشراء المحلي: ${formatNumber(direct.buyPrice, 0)} YER",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(modifier = Modifier.height(4.dp))
            }

            if (rawEstimatedYer != null) {
                Text(
                    text = "سعر الذهب الخام المحسوب عالمياً: ${formatNumber(rawEstimatedYer, 0)} YER (بدون مصنعية أو هامش)",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = if (chgAmt != null && chgPct != null) {
                    val sign = if (chgAmt > 0) "+" else ""
                    "التغير عن السابق: $sign${formatNumber(chgAmt, 0)} YER ($sign${formatNumber(chgPct, 2)}%)"
                } else {
                    "التغير عن السابق: —"
                },
                style = MaterialTheme.typography.labelMedium,
                color = chgColor
            )

            if (!isConfirmedLocal) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "سعر تقديري محسوب من بيانات السوق.",
                    style = MaterialTheme.typography.labelMedium,
                    color = semantics.neutralWarning
                )
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "المصدر: ${direct?.sourceLabel ?: "سعر تقديري محسوب من بيانات السوق"} · التحديث: ${formatArabicTimestamp(direct?.updatedAtMillis ?: snapshot.lastUpdatedAtMillis)}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

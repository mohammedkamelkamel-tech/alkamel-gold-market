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
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.CurrencyExchange
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Newspaper
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.SanaaDataOrigin
import com.alkamel.goldmarket.data.remote.SanaaDirectCoinReading
import com.alkamel.goldmarket.data.remote.SanaaDirectFxReading
import com.alkamel.goldmarket.data.remote.SanaaDirectKaratReading
import com.alkamel.goldmarket.data.remote.SanaaPublishedBulletin
import com.alkamel.goldmarket.data.remote.SanaaSourceCheckStatus
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import com.alkamel.goldmarket.ui.components.formatNumber

/**
 * Independent «صنعاء» screen dedicated to monitoring direct local Yemeni sources
 * for Sana'a gold prices, exchange rates, and published market bulletins.
 * Displays source name, last update time, and exact data origin on every single card.
 */
@Composable
fun SanaaDirectScreen(
    snapshot: CachedMarketSnapshot,
    onRefreshSanaaDirect: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val direct = snapshot.sanaaDirectSnapshot
    val isOffline = snapshot.isEffectivelyOffline

    // Automatically fetch from boqash.com and WhatsApp channel in the background whenever online
    // and cached data is absent, from an older schema, or older than 15 minutes (no manual paste required)
    LaunchedEffect(isOffline) {
        val now = System.currentTimeMillis()
        val hasBoqashSource = direct?.sourceStatuses?.any { it.sourceUrl.contains("boqash.com") } == true
        val isStale = direct?.fetchedAtMillis == null || (now - (direct.fetchedAtMillis ?: 0L)) >= 15 * 60 * 1000L
        if (!isOffline && !snapshot.isSyncingSanaaDirect && (direct == null || !hasBoqashSource || isStale)) {
            onRefreshSanaaDirect()
        }
    }

    fun resolveDisplayedOrigin(origin: SanaaDataOrigin): SanaaDataOrigin {
        if (isOffline && origin != SanaaDataOrigin.UNAVAILABLE) {
            return SanaaDataOrigin.CACHED_OFFLINE
        }
        return origin
    }

    fun originColor(origin: SanaaDataOrigin): Color = when (origin) {
        SanaaDataOrigin.DIRECT_LOCAL_SOURCE -> semantics.bullish
        SanaaDataOrigin.ESTIMATED_COMPUTED -> semantics.neutralWarning
        SanaaDataOrigin.CACHED_OFFLINE -> semantics.neutralWarning
        SanaaDataOrigin.UNAVAILABLE -> semantics.unclear
    }

    // Show directly extracted karats (like عيار 21 from boqash.com) first, then featured 24/21/18
    val featuredKarats = direct?.karatReadings
        ?.filter { it.karat in listOf(21, 24, 18) }
        ?.sortedBy { reading ->
            when {
                reading.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE -> 0
                reading.karat == 21 -> 1
                reading.karat == 24 -> 2
                else -> 3
            }
        }
        .orEmpty()
    val secondaryKarats = direct?.karatReadings?.filter { it.karat in listOf(22, 14, 12) }.orEmpty()

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            OfflineCacheBanner(snapshot = snapshot)
        }

        // 1. Header Card + Auto-Fetch Status + Instant Refresh
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.2.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.size(44.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Storefront,
                                contentDescription = "صنعاء",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "سوق صنعاء – جلب تلقائي مباشر",
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "جلب تلقائي مباشر من موقع boqash.com ورابط قناة واتساب (مجوهرات الحاشدي) دون أي إدخال أو لصق يدوي.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    HorizontalDivider(color = semantics.subtleBorder)
                    Spacer(modifier = Modifier.height(12.dp))

                    // Overall Source & Last Updated Transparency
                    TransparencyMetaBlock(
                        sourceNameAr = direct?.primarySourceNameAr ?: "boqash.com + قناة واتساب",
                        updatedAtMillis = direct?.fetchedAtMillis,
                        statusLabelAr = if (isOffline && direct != null) {
                            "محفوظ مسبقاً (بدون إنترنت) — يعرض آخر قراءة تم حفظها محلياً"
                        } else if (snapshot.isSyncingSanaaDirect && direct == null) {
                            "جاري الجلب التلقائي المباشر من boqash.com وقناة واتساب..."
                        } else {
                            direct?.overallStatusAr ?: "جاري تهيئة الجلب التلقائي من مصادر صنعاء..."
                        },
                        statusColor = when {
                            isOffline && direct != null -> semantics.neutralWarning
                            direct?.karatReadings?.any { it.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE } == true ||
                                direct?.coinReadings?.any { it.origin == SanaaDataOrigin.DIRECT_LOCAL_SOURCE } == true -> semantics.bullish
                            direct != null -> semantics.neutralWarning
                            else -> semantics.unclear
                        }
                    )

                    snapshot.lastSanaaDirectError?.let { err ->
                        Spacer(modifier = Modifier.height(10.dp))
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = semantics.neutralWarning.copy(alpha = 0.10f),
                            border = BorderStroke(1.dp, semantics.neutralWarning.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.WarningAmber,
                                    contentDescription = null,
                                    tint = semantics.neutralWarning,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = err,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    Button(
                        onClick = onRefreshSanaaDirect,
                        enabled = !snapshot.isSyncingSanaaDirect && !isOffline,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        if (snapshot.isSyncingSanaaDirect) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text("جاري التحديث التلقائي من boqash.com وقناة واتساب...")
                        } else {
                            Icon(
                                imageVector = if (isOffline) Icons.Rounded.CloudOff else Icons.Rounded.Refresh,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(if (isOffline) "وضع عدم الاتصال (يعرض آخر قراءة محفوظة)" else "تحديث الآن")
                        }
                    }
                }
            }
        }

        // 2. Live Status of the Two Direct Sources (boqash.com & WhatsApp Channel)
        if (direct != null && direct.sourceStatuses.isNotEmpty()) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Rounded.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "حالة المصدرين المباشرين (boqash.com · قناة واتساب)",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        direct.sourceStatuses.forEachIndexed { idx, status ->
                            if (idx > 0) {
                                HorizontalDivider(
                                    color = semantics.subtleBorder,
                                    modifier = Modifier.padding(vertical = 10.dp)
                                )
                            }
                            SanaaSourceStatusRow(status = status)
                        }
                    }
                }
            }
        }

        // 3. Published Gold Pound Reading in Sana'a (from boqash.com / WhatsApp)
        if (direct != null && direct.coinReadings.isNotEmpty()) {
            item {
                Text(
                    text = "الجنيه الذهب – صنعاء",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            items(direct.coinReadings) { coin ->
                val displayedOrigin = resolveDisplayedOrigin(coin.origin)
                SanaaDirectCoinCard(
                    coin = coin,
                    displayedOrigin = displayedOrigin,
                    originColor = originColor(displayedOrigin)
                )
            }
        }

        // 4. Featured Karats (21, 24, 18) in Sana'a
        if (featuredKarats.isNotEmpty()) {
            item {
                Text(
                    text = "عيارات الذهب الرئيسية في صنعاء (21 · 24 · 18)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            items(featuredKarats) { karat ->
                val displayedOrigin = resolveDisplayedOrigin(karat.origin)
                SanaaDirectKaratCard(
                    reading = karat,
                    isFeatured = true,
                    displayedOrigin = displayedOrigin,
                    originColor = originColor(displayedOrigin)
                )
            }
        }

        // 5. Secondary Karats (22, 14, 12) in Sana'a
        if (secondaryKarats.isNotEmpty()) {
            item {
                Text(
                    text = "بقية العيارات في صنعاء (22 · 14 · 12)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = MaterialTheme.colorScheme.onBackground
                )
            }

            items(secondaryKarats) { karat ->
                val displayedOrigin = resolveDisplayedOrigin(karat.origin)
                SanaaDirectKaratCard(
                    reading = karat,
                    isFeatured = false,
                    displayedOrigin = displayedOrigin,
                    originColor = originColor(displayedOrigin)
                )
            }
        }

        // 6. Direct Exchange Rates if published in WhatsApp channel
        if (direct != null && direct.fxReadings.isNotEmpty()) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Rounded.CurrencyExchange,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "أسعار الصرف المستخرجة من المصدر",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            items(direct.fxReadings) { fx ->
                val displayedOrigin = resolveDisplayedOrigin(fx.origin)
                SanaaDirectFxCard(
                    fx = fx,
                    displayedOrigin = displayedOrigin,
                    originColor = originColor(displayedOrigin)
                )
            }
        }

        // Empty state when no data has been fetched yet
        if (direct == null && !snapshot.isSyncingSanaaDirect) {
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, semantics.subtleBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "لا توجد قراءات محفوظة لقسم صنعاء بعد",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "يقوم القسم بالجلب التلقائي المباشر من boqash.com وقناة واتساب عند توفر الإنترنت ويحفظ آخر قراءة محلياً للعمل بدون إنترنت.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        // 7. Published Texts & Latest Daily History from boqash.com and WhatsApp Channel
        if (direct != null && direct.bulletins.isNotEmpty()) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Rounded.Newspaper,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "المنشورات وأحدث نشرات boqash.com وقناة واتساب",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            items(direct.bulletins) { bulletin ->
                SanaaBulletinCard(
                    bulletin = bulletin,
                    isOffline = isOffline
                )
            }
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun SanaaDirectFxCard(
    fx: SanaaDirectFxReading,
    displayedOrigin: SanaaDataOrigin,
    originColor: Color
) {
    val semantics = LocalAlKamelSemanticColors.current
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
                    text = fx.labelAr,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = displayedOrigin.labelAr,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = originColor
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            if (fx.buyYer != null || fx.sellYer != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "سعر الشراء",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = fx.buyYer?.let { "${formatNumber(it, 1)} ر.ي" } ?: "غير منشور",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "سعر البيع",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = fx.sellYer?.let { "${formatNumber(it, 1)} ر.ي" } ?: "غير منشور",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            } else {
                Text(
                    text = "تعذر استخراج قراءة مؤكدة حالياً — لا تُعرض أرقام وهمية.",
                    style = MaterialTheme.typography.bodySmall,
                    color = semantics.unclear
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = semantics.subtleBorder)
            Spacer(modifier = Modifier.height(8.dp))

            TransparencyMetaBlock(
                sourceNameAr = fx.sourceNameAr,
                updatedAtMillis = fx.updatedAtMillis,
                statusLabelAr = displayedOrigin.labelAr,
                statusColor = originColor
            )
        }
    }
}

@Composable
private fun SanaaDirectCoinCard(
    coin: SanaaDirectCoinReading,
    displayedOrigin: SanaaDataOrigin,
    originColor: Color
) {
    val semantics = LocalAlKamelSemanticColors.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.2.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.55f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = coin.titleAr,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = displayedOrigin.labelAr,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = originColor
                )
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "شراء",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = coin.buyYer?.let { "${formatNumber(it, 0)} ر.ي" } ?: "—",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "بيع",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = coin.sellYer?.let { "${formatNumber(it, 0)} ر.ي" } ?: "—",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = semantics.subtleBorder)
            Spacer(modifier = Modifier.height(8.dp))

            TransparencyMetaBlock(
                sourceNameAr = coin.sourceNameAr,
                updatedAtMillis = coin.updatedAtMillis,
                statusLabelAr = displayedOrigin.labelAr,
                statusColor = originColor
            )
        }
    }
}

@Composable
private fun SanaaDirectKaratCard(
    reading: SanaaDirectKaratReading,
    isFeatured: Boolean,
    displayedOrigin: SanaaDataOrigin,
    originColor: Color
) {
    val semantics = LocalAlKamelSemanticColors.current
    val primaryPrice = reading.sellYer ?: reading.spotYer ?: reading.buyYer

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(
            width = if (isFeatured) 1.2.dp else 1.dp,
            color = if (isFeatured) MaterialTheme.colorScheme.primary.copy(alpha = 0.55f) else semantics.subtleBorder
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = reading.labelAr,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = displayedOrigin.labelAr,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold,
                    color = originColor
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = primaryPrice?.let { "${formatNumber(it, 0)} ريال يمني / غرام" } ?: "غير متوفر حالياً",
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                color = if (primaryPrice != null) MaterialTheme.colorScheme.onSurface else semantics.unclear
            )

            if (reading.buyYer != null || reading.sellYer != null) {
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Text(
                        text = "الشراء: ${reading.buyYer?.let { "${formatNumber(it, 0)} ر.ي" } ?: "—"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "البيع: ${reading.sellYer?.let { "${formatNumber(it, 0)} ر.ي" } ?: "—"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            if (reading.origin == SanaaDataOrigin.ESTIMATED_COMPUTED) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "ملاحظة: سعر ذهب خام محسوب من الأونصة العالمية وسعر الصرف لعدم توفر جدول محلي مباشر لهذا العيار (بدون مصنعية).",
                    style = MaterialTheme.typography.labelSmall,
                    color = semantics.neutralWarning
                )
            }

            Spacer(modifier = Modifier.height(10.dp))
            HorizontalDivider(color = semantics.subtleBorder)
            Spacer(modifier = Modifier.height(8.dp))

            TransparencyMetaBlock(
                sourceNameAr = reading.sourceNameAr,
                updatedAtMillis = reading.updatedAtMillis,
                statusLabelAr = displayedOrigin.labelAr,
                statusColor = originColor
            )
        }
    }
}

@Composable
private fun SanaaBulletinCard(
    bulletin: SanaaPublishedBulletin,
    isOffline: Boolean
) {
    val semantics = LocalAlKamelSemanticColors.current
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, semantics.subtleBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = bulletin.titleAr,
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
            if (bulletin.snippetAr.isNotBlank() && bulletin.snippetAr != bulletin.titleAr) {
                Text(
                    text = bulletin.snippetAr,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            HorizontalDivider(color = semantics.subtleBorder)
            TransparencyMetaBlock(
                sourceNameAr = bulletin.sourceNameAr,
                updatedAtMillis = bulletin.fetchedAtMillis.takeIf { it > 0L },
                statusLabelAr = if (isOffline) "نشرة محفوظة مسبقاً (بدون إنترنت)" else "مستخرج مباشرة من النشرات المنشورة",
                statusColor = if (isOffline) semantics.neutralWarning else semantics.bullish
            )
        }
    }
}

@Composable
private fun SanaaSourceStatusRow(status: SanaaSourceCheckStatus) {
    val semantics = LocalAlKamelSemanticColors.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = if (status.reached) Icons.Rounded.CheckCircle else Icons.Rounded.WarningAmber,
            contentDescription = null,
            tint = if (status.reached) semantics.bullish else semantics.unclear,
            modifier = Modifier
                .padding(top = 2.dp)
                .size(18.dp)
        )
        Spacer(modifier = Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = "${status.sourceNameAr} · ${status.categoryAr}",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = status.extractedSummaryAr,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = "وقت الفحص: ${formatArabicTimestamp(status.checkedAtMillis.takeIf { it > 0L })}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun TransparencyMetaBlock(
    sourceNameAr: String,
    updatedAtMillis: Long?,
    statusLabelAr: String,
    statusColor: Color
) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            text = "المصدر: $sourceNameAr",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = "آخر تحديث: ${formatArabicTimestamp(updatedAtMillis)}",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            text = "حالة البيانات: $statusLabelAr",
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = statusColor
        )
    }
}

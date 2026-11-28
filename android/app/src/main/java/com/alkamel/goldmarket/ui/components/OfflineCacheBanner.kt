package com.alkamel.goldmarket.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Update
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.repository.CacheFreshnessStatus
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun formatArabicTimestamp(millis: Long?): String {
    if (millis == null) return "لا يوجد تحديث مسجل بعد"
    val formatter = SimpleDateFormat("yyyy/MM/dd · hh:mm a", Locale("ar"))
    return formatter.format(Date(millis))
}

fun formatNumber(value: Double?, decimals: Int = 2): String {
    if (value == null) return "—"
    return String.format(Locale.US, "%,.${decimals}f", value)
}

@Composable
fun OfflineCacheBanner(
    snapshot: CachedMarketSnapshot,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current

    val (icon, title, subtitle, tint) = when (snapshot.freshnessStatus) {
        CacheFreshnessStatus.OFFLINE_CACHED -> Quadruple(
            Icons.Rounded.CloudOff,
            "وضع عدم الاتصال — بيانات مخزنة غير مباشرة",
            "آخر تحديث محفوظ: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}. البيانات معروضة من قاعدة Room المحلية.",
            semantics.neutralWarning
        )
        CacheFreshnessStatus.STALE -> Quadruple(
            Icons.Rounded.Update,
            "بيانات مخزنة قديمة (غير محدثة مؤخراً)",
            "آخر تحديث محفوظ: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}. يُنصح بتحديث الأسعار عند توفر الاتصال.",
            semantics.neutralWarning
        )
        CacheFreshnessStatus.FRESH -> Quadruple(
            Icons.Rounded.CloudDone,
            "بيانات محفوظة ومحدثة في قاعدة Room المحلية",
            "آخر تحديث: ${formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}",
            semantics.bullish
        )
        CacheFreshnessStatus.EMPTY -> Quadruple(
            if (snapshot.isEffectivelyOffline) Icons.Rounded.CloudOff else Icons.Rounded.Info,
            if (snapshot.isEffectivelyOffline) {
                "وضع عدم الاتصال — لا توجد بيانات مخزنة بعد"
            } else {
                "قاعدة البيانات المحلية (Room) جاهزة — لا توجد أسعار مخزنة بعد"
            },
            "لا يتم عرض أي أسعار مختلقة. سجّل سعراً مرجعياً حقيقياً لتفعيل التحليل والحاسبة والعمل بدون إنترنت.",
            semantics.unclear
        )
    }

    Surface(
        shape = RoundedCornerShape(16.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, tint.copy(alpha = 0.45f)),
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.Start
        ) {
            Icon(
                imageVector = icon,
                contentDescription = title,
                tint = tint,
                modifier = Modifier
                    .padding(top = 2.dp)
                    .size(20.dp)
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    color = tint
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

private data class Quadruple<A, B, C, D>(
    val first: A,
    val second: B,
    val third: C,
    val fourth: D
)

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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.CalendarImportance
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.RemoteEconomicCalendarResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EconomicCalendarScreen(
    snapshot: CachedMarketSnapshot,
    onScheduleCalendarAlert: (assetKey: String, titleAr: String, condition: String, targetPrice: Double, currency: String) -> Unit,
    onOpenAlerts: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var importanceFilter by remember { mutableStateOf<CalendarImportance?>(null) }
    var calendarResult by remember { mutableStateOf<RemoteEconomicCalendarResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var feedbackMessage by remember { mutableStateOf<String?>(null) }

    fun loadCalendar() {
        if (snapshot.isEffectivelyOffline) {
            errorMessage = "وضع عدم الاتصال نشط — تعذر تحديث التقويم الاقتصادي المباشر."
            return
        }
        scope.launch {
            isLoading = true
            errorMessage = null
            remote.fetchEconomicCalendar().fold(
                onSuccess = { calendarResult = it },
                onFailure = { errorMessage = it.message ?: "تعذر جلب التقويم الاقتصادي الحقيقي." }
            )
            isLoading = false
        }
    }

    LaunchedEffect(snapshot.isEffectivelyOffline) {
        loadCalendar()
    }

    val events = remember(calendarResult, importanceFilter) {
        val list = calendarResult?.events.orEmpty()
        if (importanceFilter == null) list else list.filter { it.importance == importanceFilter }
    }

    val formatter = remember { SimpleDateFormat("EEE d MMM · HH:mm", Locale("ar")) }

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
                    text = "التقويم الاقتصادي العالمي",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "الأحداث الاقتصادية الحقيقية القادمة مع الدولة والوقت والأهمية والمتوقع والسابق والفعلي عند صدوره، وإمكانية ضبط تنبيه قبل الحدث بـ 15 أو 30 أو 60 دقيقة.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = importanceFilter == null,
                        onClick = { importanceFilter = null },
                        label = { Text("الكل") }
                    )
                    CalendarImportance.entries.forEach { imp ->
                        FilterChip(
                            selected = importanceFilter == imp,
                            onClick = { importanceFilter = imp },
                            label = { Text(imp.labelAr) }
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { loadCalendar() },
                        enabled = !isLoading && !snapshot.isEffectivelyOffline,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        Text(if (isLoading) "جارٍ التحديث..." else "تحديث التقويم")
                    }
                    OutlinedButton(onClick = onOpenAlerts) {
                        Text("إدارة التنبيهات")
                    }
                }

                feedbackMessage?.let {
                    Text(
                        text = it,
                        style = MaterialTheme.typography.bodySmall,
                        color = semantics.bullish
                    )
                }
                errorMessage?.let {
                    Text(
                        text = it,
                        style = MaterialTheme.typography.bodySmall,
                        color = semantics.neutralWarning
                    )
                }
            }
        }

        if (isLoading && events.isEmpty()) {
            Text(
                text = "جارٍ تحميل الأحداث الاقتصادية الحقيقية...",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else if (events.isEmpty()) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, semantics.subtleBorder)
            ) {
                Text(
                    text = "لا توجد أحداث اقتصادية مطابقة للعرض حالياً.",
                    modifier = Modifier.padding(16.dp),
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        } else {
            events.forEach { ev ->
                val impColor = when (ev.importance) {
                    CalendarImportance.HIGH -> semantics.bearish
                    CalendarImportance.MEDIUM -> semantics.neutralWarning
                    CalendarImportance.LOW -> MaterialTheme.colorScheme.onSurfaceVariant
                }
                val dateLabel = if (ev.timestampMillis > 0L) {
                    formatter.format(Date(ev.timestampMillis))
                } else {
                    ev.dateIso
                }

                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, semantics.subtleBorder)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "${ev.countryNameAr} (${ev.countryCode}) · $dateLabel",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "الأهمية: ${ev.importance.labelAr}",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = impColor
                            )
                        }

                        Text(
                            text = ev.titleAr,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text("المتوقع", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(ev.forecast ?: "—", fontWeight = FontWeight.Bold)
                            }
                            Column {
                                Text("السابق", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(ev.previous ?: "—", fontWeight = FontWeight.Bold)
                            }
                            Column {
                                Text("الفعلي", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text(
                                    text = ev.actual ?: "بانتظار الصدور",
                                    fontWeight = FontWeight.Bold,
                                    color = if (ev.actual != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        HorizontalDivider(color = semantics.subtleBorder)

                        Text(
                            text = "التأثير المحتمل على الذهب: ${ev.goldImpactAr}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(15, 30, 60).forEach { mins ->
                                OutlinedButton(
                                    onClick = {
                                        onScheduleCalendarAlert(
                                            "CAL_${ev.id}",
                                            "قبل $mins د: ${ev.titleAr} (${ev.countryNameAr})",
                                            "CALENDAR:${mins}M",
                                            mins.toDouble(),
                                            "USD"
                                        )
                                        feedbackMessage = "تم حفظ تنبيه قبل $mins دقيقة لحدث «${ev.titleAr}»."
                                    }
                                ) {
                                    Text("تنبيه $mins د")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

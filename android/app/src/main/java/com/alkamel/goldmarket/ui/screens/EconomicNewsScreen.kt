package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.MarketRemoteDataSource
import com.alkamel.goldmarket.data.remote.NewsImpactDirection
import com.alkamel.goldmarket.data.remote.NewsTopic
import com.alkamel.goldmarket.data.remote.RemoteEconomicNewsResult
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.ui.components.OfflineCacheBanner
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EconomicNewsScreen(
    snapshot: CachedMarketSnapshot,
    onAddAlert: (assetKey: String, titleAr: String, condition: String, targetPrice: Double, currency: String) -> Unit,
    onOpenAlerts: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val remote = remember { MarketRemoteDataSource() }
    val scope = rememberCoroutineScope()

    var selectedTopic by remember { mutableStateOf(NewsTopic.ALL) }
    var impactFilter by remember { mutableStateOf<NewsImpactDirection?>(null) }
    var newsResult by remember { mutableStateOf<RemoteEconomicNewsResult?>(null) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    fun loadNews(topic: NewsTopic) {
        if (snapshot.isEffectivelyOffline) {
            errorMessage = "وضع عدم الاتصال نشط — لا يمكن تحديث الأخبار المباشرة حالياً."
            return
        }
        scope.launch {
            isLoading = true
            errorMessage = null
            remote.fetchEconomicNews(topic).fold(
                onSuccess = { newsResult = it },
                onFailure = { errorMessage = it.message ?: "تعذر جلب الأخبار الاقتصادية الحقيقية." }
            )
            isLoading = false
        }
    }

    LaunchedEffect(selectedTopic, snapshot.isEffectivelyOffline) {
        loadNews(selectedTopic)
    }

    val displayed = remember(newsResult, impactFilter) {
        val list = newsResult?.items.orEmpty()
        if (impactFilter == null) list else list.filter { it.impactDirection == impactFilter }
    }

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
                    text = "الأخبار الاقتصادية المؤثرة على الذهب",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "مصادر اقتصادية حقيقية حول الدولار، التضخم، الفائدة، الفيدرالي، الوظائف، البنوك المركزية، والأزمات الجيوسياسية مع تقييم الأثر دون اختلاق أخبار.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    NewsTopic.entries.forEach { topic ->
                        FilterChip(
                            selected = selectedTopic == topic,
                            onClick = { selectedTopic = topic },
                            label = { Text(topic.labelAr) }
                        )
                    }
                }

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FilterChip(
                        selected = impactFilter == null,
                        onClick = { impactFilter = null },
                        label = { Text("كل الآثار") }
                    )
                    NewsImpactDirection.entries.forEach { dir ->
                        FilterChip(
                            selected = impactFilter == dir,
                            onClick = { impactFilter = dir },
                            label = { Text(dir.labelAr) }
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { loadNews(selectedTopic) },
                        enabled = !isLoading && !snapshot.isEffectivelyOffline,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        )
                    ) {
                        Text(if (isLoading) "جارٍ التحديث..." else "تحديث الأخبار")
                    }

                    OutlinedButton(
                        onClick = {
                            onAddAlert(
                                "NEWS_HIGH_IMPACT",
                                "تنبيه الأخبار الاقتصادية القوية المؤثرة على الذهب",
                                "NEWS:HIGH_IMPACT",
                                0.0,
                                "USD"
                            )
                            onOpenAlerts()
                        }
                    ) {
                        Text("تنبيه الأخبار القوية")
                    }
                }

                errorMessage?.let { err ->
                    Text(
                        text = err,
                        style = MaterialTheme.typography.bodySmall,
                        color = semantics.neutralWarning
                    )
                }
            }
        }

        if (isLoading && displayed.isEmpty()) {
            Text(
                text = "جارٍ جلب الأخبار الاقتصادية الحقيقية...",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        } else if (displayed.isEmpty()) {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, semantics.subtleBorder)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(
                        text = "لا توجد أخبار مطابقة للعرض حالياً",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "لا يقوم التطبيق باختلاق أي أخبار. اضغط تحديث الأخبار عند توفر الاتصال.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            displayed.forEach { item ->
                val impactColor = when (item.impactDirection) {
                    NewsImpactDirection.POSITIVE -> semantics.bullish
                    NewsImpactDirection.NEGATIVE -> semantics.bearish
                    NewsImpactDirection.NEUTRAL -> semantics.neutralWarning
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
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${item.source} · ${item.topicAr}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "${item.impactDirection.labelAr} (${item.impactStrength.labelAr})",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = impactColor
                            )
                        }

                        Text(
                            text = item.title,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold
                        )

                        Text(
                            text = item.summaryAr,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )

                        HorizontalDivider(color = semantics.subtleBorder)

                        Text(
                            text = "التأثير المتوقع على الذهب: ${item.expectedEffectAr}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        item.publishedAt?.let { pub ->
                            Text(
                                text = "وقت النشر: $pub",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }
}

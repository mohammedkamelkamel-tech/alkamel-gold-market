package com.alkamel.goldmarket.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.domain.PracticalMarketOutlook

/**
 * Direct, practical Arabic decision summary component displaying:
 * 1) Rise / Fall / Stability probabilities (%)
 * 2) Buy / Sell / Wait encouragement percentages (%)
 * 3) Clear everyday Arabic summary of what the current market means
 * Strictly reflects real data — never displays fake or random numbers when data is missing.
 */
@Composable
fun PracticalOutlookSection(
    outlook: PracticalMarketOutlook,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Headline & Plain-Arabic Conclusion
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
            border = BorderStroke(1.dp, semantics.subtleBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(14.dp)) {
                Text(
                    text = outlook.headlineAr,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = outlook.practicalSummaryAr,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
        }

        if (outlook.hasEnoughData) {
            // 1. احتمالية الارتفاع والانخفاض والاستقرار
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "احتمالات حركة الذهب الآن",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                ProbabilityBarRow(
                    label = "احتمالية الارتفاع",
                    percent = outlook.riseProbabilityPercent ?: 0,
                    barColor = semantics.bullish
                )
                ProbabilityBarRow(
                    label = "احتمالية الانخفاض",
                    percent = outlook.fallProbabilityPercent ?: 0,
                    barColor = semantics.bearish
                )
                ProbabilityBarRow(
                    label = "الاستقرار / التذبذب المحدود",
                    percent = outlook.stabilityProbabilityPercent ?: 0,
                    barColor = semantics.neutralWarning
                )
            }

            HorizontalDivider(color = semantics.subtleBorder)

            // 2. نسبة التشجيع للشراء أو البيع أو الانتظار
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "مؤشر القرار العملي (بناءً على بيانات السوق)",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ActionPercentTile(
                        title = "تشجيع للشراء",
                        percent = outlook.buyEncouragementPercent ?: 0,
                        accent = semantics.bullish,
                        modifier = Modifier.weight(1f)
                    )
                    ActionPercentTile(
                        title = "تشجيع للبيع",
                        percent = outlook.sellEncouragementPercent ?: 0,
                        accent = semantics.bearish,
                        modifier = Modifier.weight(1f)
                    )
                    ActionPercentTile(
                        title = "الانتظار",
                        percent = outlook.waitEncouragementPercent ?: 0,
                        accent = semantics.neutralWarning,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun ProbabilityBarRow(
    label: String,
    percent: Int,
    barColor: Color
) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "$percent%",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold,
                color = barColor
            )
        }
        LinearProgressIndicator(
            progress = { (percent / 100f).coerceIn(0f, 1f) },
            color = barColor,
            trackColor = MaterialTheme.colorScheme.surfaceVariant,
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(4.dp))
        )
    }
}

@Composable
private fun ActionPercentTile(
    title: String,
    percent: Int,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.45f)),
        modifier = modifier
    ) {
        Column(
            modifier = Modifier.padding(vertical = 12.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "$percent%",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = accent
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1
            )
        }
    }
}

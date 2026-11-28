package com.alkamel.goldmarket.core.branding

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.alkamel.goldmarket.core.theme.GoldDeep
import com.alkamel.goldmarket.core.theme.GoldLight
import com.alkamel.goldmarket.core.theme.GoldPrimary

/**
 * Compact geometric metallic gold emblem (matches Adaptive Icon geometry for brand unity).
 */
@Composable
fun AlKamelEmblemMark(
    size: Dp = 44.dp,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height

        val goldBrush = Brush.linearGradient(
            colors = listOf(GoldLight, GoldPrimary, GoldDeep),
            start = Offset(0f, 0f),
            end = Offset(w, h)
        )

        val outerOctagon = Path().apply {
            moveTo(w * 0.30f, h * 0.08f)
            lineTo(w * 0.70f, h * 0.08f)
            lineTo(w * 0.92f, h * 0.30f)
            lineTo(w * 0.92f, h * 0.70f)
            lineTo(w * 0.70f, h * 0.92f)
            lineTo(w * 0.30f, h * 0.92f)
            lineTo(w * 0.08f, h * 0.70f)
            lineTo(w * 0.08f, h * 0.30f)
            close()
        }

        drawPath(
            path = outerOctagon,
            brush = goldBrush,
            style = Stroke(width = w * 0.065f, join = StrokeJoin.Miter)
        )

        val innerDiamond = Path().apply {
            moveTo(w * 0.50f, h * 0.22f)
            lineTo(w * 0.78f, h * 0.50f)
            lineTo(w * 0.50f, h * 0.78f)
            lineTo(w * 0.22f, h * 0.50f)
            close()
        }

        drawPath(
            path = innerDiamond,
            brush = goldBrush,
            style = Stroke(width = w * 0.048f, join = StrokeJoin.Miter)
        )

        val coreDiamond = Path().apply {
            moveTo(w * 0.50f, h * 0.38f)
            lineTo(w * 0.62f, h * 0.50f)
            lineTo(w * 0.50f, h * 0.62f)
            lineTo(w * 0.38f, h * 0.50f)
            close()
        }

        drawPath(
            path = coreDiamond,
            brush = goldBrush
        )
    }
}

/**
 * Full vertical brand lockup used on the Splash Screen and Brand Identity section.
 */
@Composable
fun AlKamelFullLogo(
    emblemSize: Dp = 92.dp,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        AlKamelEmblemMark(size = emblemSize)
        Spacer(modifier = Modifier.height(20.dp))
        Text(
            text = "الكامل – بورصة الذهب",
            style = MaterialTheme.typography.headlineMedium.copy(
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onBackground
            )
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "ALKAMEL GOLD MARKET",
            style = MaterialTheme.typography.labelMedium.copy(
                letterSpacing = 2.2.sp,
                color = MaterialTheme.colorScheme.primary
            )
        )
    }
}

/**
 * Compact horizontal brand lockup used in Navigation Drawer header and Top App Bar.
 */
@Composable
fun AlKamelCompactLogo(
    modifier: Modifier = Modifier,
    titleColor: Color = MaterialTheme.colorScheme.onSurface
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically
    ) {
        AlKamelEmblemMark(size = 34.dp)
        Spacer(modifier = Modifier.width(12.dp))
        Column {
            Text(
                text = "الكامل – بورصة الذهب",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    color = titleColor
                )
            )
            Text(
                text = "AlKamel Gold Market",
                style = MaterialTheme.typography.labelSmall.copy(
                    color = MaterialTheme.colorScheme.primary
                )
            )
        }
    }
}

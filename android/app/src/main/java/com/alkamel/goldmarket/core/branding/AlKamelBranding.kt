package com.alkamel.goldmarket.core.branding

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.alkamel.goldmarket.R
import com.alkamel.goldmarket.core.theme.GoldPrimary

/**
 * Official AlKamel Gold Market logo badge rendered from the app's official branding artwork.
 */
@Composable
fun AlKamelEmblemMark(
    size: Dp = 44.dp,
    modifier: Modifier = Modifier
) {
    val cornerRadius = (size.value * 0.22f).dp
    val shape = RoundedCornerShape(cornerRadius)
    Surface(
        shape = shape,
        color = Color(0xFF0B0B0D),
        border = BorderStroke(1.dp, GoldPrimary.copy(alpha = 0.55f)),
        modifier = modifier.size(size)
    ) {
        Image(
            painter = painterResource(id = R.drawable.alkamel_official_logo),
            contentDescription = "شعار الكامل – بورصة الذهب",
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .fillMaxSize()
                .clip(shape)
        )
    }
}

/**
 * Full vertical brand lockup used on the Splash Screen and Brand Identity section.
 */
@Composable
fun AlKamelFullLogo(
    emblemSize: Dp = 152.dp,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        AlKamelEmblemMark(size = emblemSize)
        Spacer(modifier = Modifier.height(22.dp))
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
 * Compact horizontal brand lockup used in Navigation Drawer header and Settings.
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
        AlKamelEmblemMark(size = 40.dp)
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

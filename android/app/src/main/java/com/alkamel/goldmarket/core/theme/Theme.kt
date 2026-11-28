package com.alkamel.goldmarket.core.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection

private val AlKamelDarkColorScheme = darkColorScheme(
    primary = GoldPrimary,
    onPrimary = ObsidianBackground,
    primaryContainer = GoldMutedDark,
    onPrimaryContainer = GoldLight,
    secondary = GoldLight,
    onSecondary = ObsidianBackground,
    background = ObsidianBackground,
    onBackground = TextPrimaryDark,
    surface = ObsidianSurface,
    onSurface = TextPrimaryDark,
    surfaceVariant = ObsidianSurfaceElevated,
    onSurfaceVariant = TextSecondaryDark,
    outline = ObsidianOutline,
    outlineVariant = ObsidianOutline
)

private val AlKamelLightColorScheme = lightColorScheme(
    primary = GoldLightModePrimary,
    onPrimary = IvorySurface,
    primaryContainer = GoldMutedLight,
    onPrimaryContainer = GoldLightModePrimary,
    secondary = GoldPrimary,
    onSecondary = TextPrimaryLight,
    background = IvoryBackground,
    onBackground = TextPrimaryLight,
    surface = IvorySurface,
    onSurface = TextPrimaryLight,
    surfaceVariant = IvorySurfaceElevated,
    onSurfaceVariant = TextSecondaryLight,
    outline = IvoryOutline,
    outlineVariant = IvoryOutline
)

val LocalAlKamelSemanticColors = staticCompositionLocalOf { DarkSemanticColors }

@Composable
fun AlKamelTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) AlKamelDarkColorScheme else AlKamelLightColorScheme
    val semanticColors = if (darkTheme) DarkSemanticColors else LightSemanticColors

    CompositionLocalProvider(
        LocalLayoutDirection provides LayoutDirection.Rtl,
        LocalAlKamelSemanticColors provides semanticColors
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = AlKamelTypography,
            content = content
        )
    }
}

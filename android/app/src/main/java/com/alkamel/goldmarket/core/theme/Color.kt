package com.alkamel.goldmarket.core.theme

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color

// Metallic Gold Palette
val GoldLight = Color(0xFFF3D06B)
val GoldPrimary = Color(0xFFD4AF37)
val GoldDeep = Color(0xFFA88420)
val GoldMutedDark = Color(0xFF3A3014)
val GoldMutedLight = Color(0xFFF5ECDA)
val GoldLightModePrimary = Color(0xFF9A7418)

// Luxury Dark Surfaces (Obsidian / Charcoal)
val ObsidianBackground = Color(0xFF09090B)
val ObsidianSurface = Color(0xFF111114)
val ObsidianSurfaceElevated = Color(0xFF18181D)
val ObsidianOutline = Color(0xFF282830)
val TextPrimaryDark = Color(0xFFF4F2ED)
val TextSecondaryDark = Color(0xFFA5A29B)

// Luxury Light Surfaces (Ivory / Alabaster)
val IvoryBackground = Color(0xFFFAF8F4)
val IvorySurface = Color(0xFFFFFFFF)
val IvorySurfaceElevated = Color(0xFFF3EFE6)
val IvoryOutline = Color(0xFFE2DACA)
val TextPrimaryLight = Color(0xFF141416)
val TextSecondaryLight = Color(0xFF5D5A52)

// Approved Semantic Colors
val SemanticBullishDark = Color(0xFF22C55E)      // الأخضر للصعود
val SemanticBullishLight = Color(0xFF15803D)
val SemanticBearishDark = Color(0xFFEF4444)      // الأحمر للهبوط
val SemanticBearishLight = Color(0xFFB91C1C)
val SemanticNeutralDark = Color(0xFFF59E0B)      // الأصفر للحياد أو التحذير
val SemanticNeutralLight = Color(0xFFB45309)
val SemanticUnclearDark = Color(0xFFD4D4D8)      // الأبيض/الرمادي الفاتح للحالات غير الواضحة
val SemanticUnclearLight = Color(0xFF52525B)

@Immutable
data class AlKamelSemanticColors(
    val bullish: Color,
    val bearish: Color,
    val neutralWarning: Color,
    val unclear: Color,
    val goldHighlight: Color,
    val goldDeep: Color,
    val subtleBorder: Color
)

val DarkSemanticColors = AlKamelSemanticColors(
    bullish = SemanticBullishDark,
    bearish = SemanticBearishDark,
    neutralWarning = SemanticNeutralDark,
    unclear = SemanticUnclearDark,
    goldHighlight = GoldLight,
    goldDeep = GoldDeep,
    subtleBorder = ObsidianOutline
)

val LightSemanticColors = AlKamelSemanticColors(
    bullish = SemanticBullishLight,
    bearish = SemanticBearishLight,
    neutralWarning = SemanticNeutralLight,
    unclear = SemanticUnclearLight,
    goldHighlight = GoldPrimary,
    goldDeep = GoldLightModePrimary,
    subtleBorder = IvoryOutline
)

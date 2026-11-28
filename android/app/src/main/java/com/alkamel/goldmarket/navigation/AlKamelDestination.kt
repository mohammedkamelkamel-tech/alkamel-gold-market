package com.alkamel.goldmarket.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Analytics
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Newspaper
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.ShowChart
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.ui.graphics.vector.ImageVector

enum class NavigationGroup(val titleAr: String) {
    MARKETS("السوق والأسعار"),
    ANALYSIS("التحليل والأدوات الفنية"),
    INTELLIGENCE("الأخبار والتقويم والمتابعة"),
    TOOLS_AND_SYSTEM("الأدوات والإعدادات")
}

/**
 * Complete Stage 1 navigation schema covering all 17 required sections of AlKamel Gold Market.
 */
enum class AlKamelSection(
    val route: String,
    val titleAr: String,
    val shortTitleAr: String,
    val subtitleAr: String,
    val icon: ImageVector,
    val group: NavigationGroup,
    val isBottomPrimary: Boolean = false
) {
    HOME(
        route = "home",
        titleAr = "الرئيسية",
        shortTitleAr = "الرئيسية",
        subtitleAr = "لوحة الملخص التنفيذي للذهب العالمي والمحلي وحالة السوق.",
        icon = Icons.Rounded.Home,
        group = NavigationGroup.MARKETS,
        isBottomPrimary = true
    ),
    GLOBAL_GOLD(
        route = "global_gold",
        titleAr = "الذهب العالمي",
        shortTitleAr = "العالمي",
        subtitleAr = "متابعة سعر الأونصة الفوري XAU/USD والجلسات العالمية.",
        icon = Icons.Rounded.Public,
        group = NavigationGroup.MARKETS,
        isBottomPrimary = true
    ),
    LOCAL_GOLD_SANAA(
        route = "local_gold_sanaa",
        titleAr = "الذهب المحلي – اليمن",
        shortTitleAr = "اليمن",
        subtitleAr = "أسعار عيارات الذهب والجنيه الذهب في سوق اليمن المحلي.",
        icon = Icons.Rounded.LocationOn,
        group = NavigationGroup.MARKETS,
        isBottomPrimary = true
    ),
    SANAA_DIRECT(
        route = "sanaa_direct",
        titleAr = "صنعاء",
        shortTitleAr = "صنعاء",
        subtitleAr = "متابعة مصادر السوق المحلي المباشرة لأسعار الذهب والصرافة في صنعاء.",
        icon = Icons.Rounded.Storefront,
        group = NavigationGroup.MARKETS,
        isBottomPrimary = true
    ),
    SMART_ANALYSIS(
        route = "smart_analysis",
        titleAr = "التحليل الذكي",
        shortTitleAr = "التحليل",
        subtitleAr = "قراءة شاملة للاتجاه والزخم والمخاطر وفق مؤشرات السوق.",
        icon = Icons.Rounded.AutoAwesome,
        group = NavigationGroup.ANALYSIS,
        isBottomPrimary = true
    ),
    CHARTS(
        route = "charts",
        titleAr = "الرسوم البيانية",
        shortTitleAr = "الرسوم",
        subtitleAr = "رسوم بيانية تفاعلية للشموع اليابانية والأطر الزمنية المتعددة.",
        icon = Icons.Rounded.ShowChart,
        group = NavigationGroup.ANALYSIS
    ),
    TECHNICAL_INDICATORS(
        route = "technical_indicators",
        titleAr = "المؤشرات الفنية",
        shortTitleAr = "المؤشرات",
        subtitleAr = "المتوسطات المتحركة ومؤشرات الزخم والتذبذب وحالة الإشارات.",
        icon = Icons.Rounded.Analytics,
        group = NavigationGroup.ANALYSIS
    ),
    SUPPORT_RESISTANCE(
        route = "support_resistance",
        titleAr = "الدعم والمقاومة",
        shortTitleAr = "الدعم",
        subtitleAr = "مستويات الدعم والمقاومة المحورية ومناطق السيولة السعرية.",
        icon = Icons.Rounded.Layers,
        group = NavigationGroup.ANALYSIS
    ),
    MARKET_FORECASTS(
        route = "market_forecasts",
        titleAr = "توقعات السوق",
        shortTitleAr = "التوقعات",
        subtitleAr = "سيناريوهات حركة الذهب قصيرة ومتوسطة المدى المبنية على البيانات.",
        icon = Icons.Rounded.TrendingUp,
        group = NavigationGroup.ANALYSIS
    ),
    NEWS(
        route = "news",
        titleAr = "الأخبار",
        shortTitleAr = "الأخبار",
        subtitleAr = "آخر أخبار الذهب والبنوك المركزية والأسواق المالية العالمية.",
        icon = Icons.Rounded.Newspaper,
        group = NavigationGroup.INTELLIGENCE
    ),
    ECONOMIC_CALENDAR(
        route = "economic_calendar",
        titleAr = "التقويم الاقتصادي",
        shortTitleAr = "التقويم",
        subtitleAr = "مواعيد البيانات الاقتصادية وقرارات الفائدة والتضخم المؤثرة على الذهب.",
        icon = Icons.Rounded.CalendarMonth,
        group = NavigationGroup.INTELLIGENCE
    ),
    ALERTS(
        route = "alerts",
        titleAr = "التنبيهات",
        shortTitleAr = "التنبيهات",
        subtitleAr = "إدارة التنبيهات السعرية وتنبيهات المستويات والإشارات الفنية.",
        icon = Icons.Rounded.Notifications,
        group = NavigationGroup.INTELLIGENCE
    ),
    WATCHLIST(
        route = "watchlist",
        titleAr = "قائمة المتابعة",
        shortTitleAr = "المتابعة",
        subtitleAr = "حفظ ومتابعة العيارات والأزواج والمستويات ذات الأولوية.",
        icon = Icons.Rounded.Bookmark,
        group = NavigationGroup.INTELLIGENCE
    ),
    GOLD_CALCULATOR(
        route = "gold_calculator",
        titleAr = "حاسبة الذهب",
        shortTitleAr = "الحاسبة",
        subtitleAr = "حساب قيمة الذهب حسب العيار والوزن والمصنعية والعملة.",
        icon = Icons.Rounded.Calculate,
        group = NavigationGroup.TOOLS_AND_SYSTEM
    ),
    FORECAST_HISTORY(
        route = "forecast_history",
        titleAr = "سجل التوقعات",
        shortTitleAr = "السجل",
        subtitleAr = "أرشيف التوقعات السابقة ومقارنتها بالأداء الفعلي للسوق.",
        icon = Icons.Rounded.History,
        group = NavigationGroup.TOOLS_AND_SYSTEM
    ),
    ANALYSIS_ACCURACY(
        route = "analysis_accuracy",
        titleAr = "إحصائيات دقة التحليل",
        shortTitleAr = "الدقة",
        subtitleAr = "قياس موضوعي لدقة الإشارات والتوقعات عبر الفترات الزمنية.",
        icon = Icons.Rounded.Verified,
        group = NavigationGroup.TOOLS_AND_SYSTEM
    ),
    STRATEGY_BACKTEST(
        route = "strategy_backtest",
        titleAr = "اختبار الاستراتيجيات",
        shortTitleAr = "الاستراتيجيات",
        subtitleAr = "اختبار قواعد التداول على البيانات التاريخية الحقيقية للذهب.",
        icon = Icons.Rounded.Science,
        group = NavigationGroup.TOOLS_AND_SYSTEM
    ),
    SETTINGS(
        route = "settings",
        titleAr = "الإعدادات",
        shortTitleAr = "الإعدادات",
        subtitleAr = "إعدادات المظهر الداكن والفاتح، الهوية البصرية، وتفضيلات التطبيق.",
        icon = Icons.Rounded.Settings,
        group = NavigationGroup.TOOLS_AND_SYSTEM
    );

    companion object {
        const val MORE_HUB_ROUTE = "more_hub"
        const val GLOBAL_VS_LOCAL_ROUTE = "global_vs_local"
        const val APP_GUIDE_ROUTE = "app_guide"
        val moreHubIcon: ImageVector = Icons.Rounded.GridView

        val bottomPrimarySections: List<AlKamelSection> = entries.filter { it.isBottomPrimary }

        fun fromRoute(route: String?): AlKamelSection? =
            entries.firstOrNull { it.route == route }
    }
}

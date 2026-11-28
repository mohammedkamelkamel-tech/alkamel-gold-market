import buildApkWorkflow from '../../.github/workflows/build-apk.yml?raw';
import settingsGradle from '../../android/settings.gradle.kts?raw';
import rootBuildGradle from '../../android/build.gradle.kts?raw';
import libsVersionsToml from '../../android/gradle/libs.versions.toml?raw';
import appBuildGradle from '../../android/app/build.gradle.kts?raw';
import androidManifest from '../../android/app/src/main/AndroidManifest.xml?raw';
import localesConfig from '../../android/app/src/main/res/xml/locales_config.xml?raw';
import stringsXml from '../../android/app/src/main/res/values/strings.xml?raw';
import themesXml from '../../android/app/src/main/res/values/themes.xml?raw';
import icLauncherForeground from '../../android/app/src/main/res/drawable/ic_launcher_foreground.xml?raw';
import icLauncherXml from '../../android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml?raw';
import alKamelApplication from '../../android/app/src/main/java/com/alkamel/goldmarket/AlKamelApplication.kt?raw';
import mainActivity from '../../android/app/src/main/java/com/alkamel/goldmarket/MainActivity.kt?raw';
import themePreferences from '../../android/app/src/main/java/com/alkamel/goldmarket/core/preferences/ThemePreferences.kt?raw';
import colorKt from '../../android/app/src/main/java/com/alkamel/goldmarket/core/theme/Color.kt?raw';
import themeKt from '../../android/app/src/main/java/com/alkamel/goldmarket/core/theme/Theme.kt?raw';
import brandingKt from '../../android/app/src/main/java/com/alkamel/goldmarket/core/branding/AlKamelBranding.kt?raw';
import destinationKt from '../../android/app/src/main/java/com/alkamel/goldmarket/navigation/AlKamelDestination.kt?raw';
import splashScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/splash/SplashScreen.kt?raw';
import sectionScaffoldKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/components/StageOneSectionScaffold.kt?raw';
import allSectionScreensKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AllSectionScreens.kt?raw';
import moreHubScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/MoreHubScreen.kt?raw';
import settingsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SettingsScreen.kt?raw';
import alKamelAppKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/AlKamelApp.kt?raw';
import alKamelEntitiesKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/local/entity/AlKamelEntities.kt?raw';
import alKamelDaosKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/local/dao/AlKamelDaos.kt?raw';
import alKamelDatabaseKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/local/AlKamelDatabase.kt?raw';
import networkMonitorKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/network/NetworkMonitor.kt?raw';
import offlineCacheRepoKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/repository/OfflineCacheRepository.kt?raw';
import marketStatusEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/MarketStatusEngine.kt?raw';
import goldCalculatorEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/GoldCalculatorEngine.kt?raw';
import offlineCacheBannerKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/components/OfflineCacheBanner.kt?raw';
import manualQuoteDialogKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/components/ManualQuoteDialog.kt?raw';
import homeScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/HomeScreen.kt?raw';
import goldCalculatorScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GoldCalculatorScreen.kt?raw';
import marketRemoteDataSourceKt from '../../android/app/src/main/java/com/alkamel/goldmarket/data/remote/MarketRemoteDataSource.kt?raw';
import globalLocalComparisonEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/GlobalLocalComparisonEngine.kt?raw';
import globalGoldScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GlobalGoldScreen.kt?raw';
import localGoldSanaaScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/LocalGoldSanaaScreen.kt?raw';
import globalVsLocalComparisonScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GlobalVsLocalComparisonScreen.kt?raw';
import technicalIndicatorsEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/TechnicalIndicatorsEngine.kt?raw';
import chartsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/ChartsScreen.kt?raw';
import technicalIndicatorsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/TechnicalIndicatorsScreen.kt?raw';
import supportResistanceEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/SupportResistanceEngine.kt?raw';
import smartAnalysisEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/SmartAnalysisEngine.kt?raw';
import smartAnalysisScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SmartAnalysisScreen.kt?raw';
import supportResistanceScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SupportResistanceScreen.kt?raw';
import marketForecastsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/MarketForecastsScreen.kt?raw';
import economicNewsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/EconomicNewsScreen.kt?raw';
import economicCalendarScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/EconomicCalendarScreen.kt?raw';
import alertsScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AlertsScreen.kt?raw';
import watchlistScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/WatchlistScreen.kt?raw';
import backtestAndAccuracyEngineKt from '../../android/app/src/main/java/com/alkamel/goldmarket/domain/BacktestAndAccuracyEngine.kt?raw';
import forecastHistoryScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/ForecastHistoryScreen.kt?raw';
import analysisAccuracyScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AnalysisAccuracyScreen.kt?raw';
import strategyBacktestScreenKt from '../../android/app/src/main/java/com/alkamel/goldmarket/ui/screens/StrategyBacktestScreen.kt?raw';

export interface ProjectFileEntry {
  path: string;
  category: 'CI/CD' | 'Gradle' | 'Resources' | 'Room & Domain' | 'Kotlin Compose';
  summaryAr: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: ProjectFileEntry[] = [
  {
    path: '.github/workflows/build-apk.yml',
    category: 'CI/CD',
    summaryAr: 'سير عمل GitHub Actions لبناء APK حقيقي تلقائياً ورفعه ضمن Artifacts.',
    content: buildApkWorkflow,
  },
  {
    path: 'android/app/build.gradle.kts',
    category: 'Gradle',
    summaryAr: 'إعدادات تطبيق أندرويد (Kotlin 2.0، Compose، Material 3، Room + KSP، DataStore).',
    content: appBuildGradle,
  },
  {
    path: 'android/gradle/libs.versions.toml',
    category: 'Gradle',
    summaryAr: 'إدارة إصدارات الاعتماديات المتوافقة لـ Kotlin وCompose BOM وRoom 2.6.1 وKSP.',
    content: libsVersionsToml,
  },
  {
    path: 'android/settings.gradle.kts',
    category: 'Gradle',
    summaryAr: 'تعريف المشروع المستقل AlKamelGoldMarket ومستودعات الحزم.',
    content: settingsGradle,
  },
  {
    path: 'android/build.gradle.kts',
    category: 'Gradle',
    summaryAr: 'إعدادات الإضافات الجذرية للمشروع (بما فيها KSP).',
    content: rootBuildGradle,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/local/entity/AlKamelEntities.kt',
    category: 'Room & Domain',
    summaryAr: 'جداول Room الستة: الأسعار، السجل التاريخي، التوقعات، التنبيهات، المتابعة، والإعدادات.',
    content: alKamelEntitiesKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/local/dao/AlKamelDaos.kt',
    category: 'Room & Domain',
    summaryAr: 'واجهات DAO التفاعلية (Flow) للاستعلام والحفظ والمسح لجميع جداول Room.',
    content: alKamelDaosKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/local/AlKamelDatabase.kt',
    category: 'Room & Domain',
    summaryAr: 'قاعدة بيانات Room المحلية المفردة alkamel_gold_market.db.',
    content: alKamelDatabaseKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/network/NetworkMonitor.kt',
    category: 'Room & Domain',
    summaryAr: 'مراقبة حالة اتصال الإنترنت عبر ConnectivityManager لتشغيل Offline Mode.',
    content: networkMonitorKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/repository/OfflineCacheRepository.kt',
    category: 'Room & Domain',
    summaryAr: 'مستودع الكاش المحلي وتحديد حداثة البيانات (محدثة / قديمة / بدون إنترنت / فارغة).',
    content: offlineCacheRepoKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/MarketStatusEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'محرك حساب حالة السوق (صاعد/هابط/محايد/غير واضح، قوة الاتجاه، الثقة، والملخص الديناميكي).',
    content: marketStatusEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/GoldCalculatorEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'محرك حاسبة الذهب (9 أوزان، 6 عيارات، USD/YER، عالمي ومحلي، بيع وشراء وفرق السعر).',
    content: goldCalculatorEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/data/remote/MarketRemoteDataSource.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلتان 3 و4: عميل API حقيقي لأسعار الذهب العالمية، والشموع التاريخية (1m–1W و4H المجمّعة)، وأسعار الصرف عبر BuildConfig.',
    content: marketRemoteDataSourceKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/TechnicalIndicatorsEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلة 4: محرك المؤشرات الفنية الحقيقية (RSI، MACD، EMA 20/50/100/200، Bollinger، ATR، Volume، Fibonacci، Pivot Points) والتحليل متعدد الفترات.',
    content: technicalIndicatorsEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/SupportResistanceEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلة 5: محرك الدعم والمقاومة التلقائية (S1–S3 وR1–R3) من 5 مصادر حقيقية مع القوة والمسافة والقرب واحتمالات الارتداد والاختراق.',
    content: supportResistanceEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/SmartAnalysisEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلة 5: نموذج التقييم الموزون (100 نقطة: 40/25/20/15)، أنواع التوقع الـ 9، قواعد منع التوقع القوي عند نقص البيانات وعرض انتظار عند التضارب، ومحرك توقعات صنعاء المحلي.',
    content: smartAnalysisEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/GlobalLocalComparisonEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلة 3: محرك مقارنة الذهب العالمي بسوق صنعاء المحلي وتوضيح عوامل الفجوة السعرية.',
    content: globalLocalComparisonEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/domain/BacktestAndAccuracyEngine.kt',
    category: 'Room & Domain',
    summaryAr: 'المرحلة 7: محرك تقييم التوقعات غير القابلة للتعديل، إحصائيات دقة التحليل الحقيقية، اختبار الاستراتيجيات الخالي من التحيز المستقبلي (No Lookahead Bias)، وحاسبة إدارة المخاطر.',
    content: backtestAndAccuracyEngineKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SmartAnalysisScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 5: شاشة التحليل الذكي ونظام التوقعات الموزون (100 نقطة) والمؤشرات المؤيدة والمعارضة ونقطة الإلغاء والسيناريو البديل.',
    content: smartAnalysisScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SupportResistanceScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 5: شاشة الدعم والمقاومة التلقائية (S1–S3 وR1–R3) مع القوة والمسافة والقرب واحتمالية الارتداد/الاختراق وسبب التحديد.',
    content: supportResistanceScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/MarketForecastsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 5: شاشة توقعات السوق وتوقعات الذهب المحلي في صنعاء (8 عوامل محلية، نطاقات سعرية احتمالية لعيارات 24/21/18، وسيناريو بديل).',
    content: marketForecastsScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/EconomicNewsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 6: شاشة الأخبار الاقتصادية الحقيقية (الدولار، التضخم، الفائدة، الفيدرالي، البنوك المركزية، الجيوسياسة) مع ملخص عربي وتصنيف الأثر على الذهب.',
    content: economicNewsScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/EconomicCalendarScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 6: شاشة التقويم الاقتصادي الحقيقي مع الدولة والأهمية والمتوقع والسابق والفعلي وضبط تنبيه قبل الحدث بـ 15 أو 30 أو 60 دقيقة.',
    content: economicCalendarScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AlertsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 6: شاشة نظام التنبيهات المتكامل (الأسعار العالمية، إشارات التحليل، الذهب المحلي في صنعاء لكل عيار، والأخبار والتقويم) المحفوظة في Room.',
    content: alertsScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/WatchlistScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 6: شاشة قائمة المتابعة متعددة الأسواق (الذهب، الفضة، مؤشر الدولار، صنعاء، السلع والعملات) مع الترتيب والرسوم المصغرة وربط التنبيهات.',
    content: watchlistScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/ForecastHistoryScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 7: سجل التوقعات التاريخي غير القابل للتعديل بعد الصدور مع تقييم النتيجة بعد انتهاء الفترة.',
    content: forecastHistoryScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AnalysisAccuracyScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 7: لوحة إحصائيات دقة التحليل المحسوبة من التوقعات المحفوظة والمقيّمة فعلياً فقط (دون أي أرقام وهمية).',
    content: analysisAccuracyScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/StrategyBacktestScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 7: شاشة اختبار الاستراتيجيات التاريخي (5 استراتيجيات، فلتر اتجاه، منحنى الأداء، وخالية من التحيز المستقبلي).',
    content: strategyBacktestScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/ChartsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 4: شاشة الرسوم البيانية التفاعلية (شموع، خطي، أعمدة OHLC، تكبير/تحريك، مؤشر اللمس، EMA، Bollinger، الدعم/المقاومة، الإشارات، الفترات والمدى المخصص).',
    content: chartsScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/TechnicalIndicatorsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 4: شاشة المؤشرات الفنية الحقيقية مع شرح عربي مبسط لكل مؤشر، وجدول التحليل متعدد الفترات (1m–1W) وملخص الاتجاه القصير والمتوسط والعام.',
    content: technicalIndicatorsScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GlobalGoldScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 3: شاشة أسعار الذهب العالمية XAU/USD وعيارات 24–12 وOHLC والتبديل بين المصادر ورسم الحركة اليومية.',
    content: globalGoldScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/LocalGoldSanaaScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 3: شاشة أسعار الذهب المحلية في صنعاء (YER/USD) مع إبراز 24 و21 و18 وتنبيه السعر التقديري المحسوب.',
    content: localGoldSanaaScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GlobalVsLocalComparisonScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 3: شاشة مقارنة العالمي والمحلي وحساب الفارق ونسبته وشرح أسباب الفجوة في سوق صنعاء.',
    content: globalVsLocalComparisonScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/HomeScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'الصفحة الرئيسية (المرحلة الثانية): بطاقة حالة السوق، ملخص الأسعار، والأقسام السريعة.',
    content: homeScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/GoldCalculatorScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'شاشة حاسبة الذهب المتكاملة مع تصنيف السعر المؤكد مقابل التقديري المحسوب.',
    content: goldCalculatorScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/components/OfflineCacheBanner.kt',
    category: 'Kotlin Compose',
    summaryAr: 'شريط حالة الكاش المحلي ووضع عدم الاتصال مع عرض وقت آخر تحديث.',
    content: offlineCacheBannerKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/components/ManualQuoteDialog.kt',
    category: 'Kotlin Compose',
    summaryAr: 'نافذة تسجيل الأسعار الفعلية المرجعية داخل قاعدة Room المحلية.',
    content: manualQuoteDialogKt,
  },
  {
    path: 'android/app/src/main/AndroidManifest.xml',
    category: 'Resources',
    summaryAr: 'دعم العربية RTL وصلاحية ACCESS_NETWORK_STATE والأيقونات التكيفية وشاشة البداية.',
    content: androidManifest,
  },
  {
    path: 'android/app/src/main/res/xml/locales_config.xml',
    category: 'Resources',
    summaryAr: 'تخصيص اللغة العربية كإعداد لغة أساسي للتطبيق.',
    content: localesConfig,
  },
  {
    path: 'android/app/src/main/res/values/strings.xml',
    category: 'Resources',
    summaryAr: 'النصوص العربية لاسم التطبيق والأقسام الـ 17.',
    content: stringsXml,
  },
  {
    path: 'android/app/src/main/res/values/themes.xml',
    category: 'Resources',
    summaryAr: 'سمة شاشة البداية لنظام أندرويد 12+ والسمة الداكنة الأساسية.',
    content: themesXml,
  },
  {
    path: 'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    category: 'Resources',
    summaryAr: 'أيقونة التطبيق التكيفية (Adaptive Icon) بخلفية سوداء ورمز ذهبي وأيقونة أحادية.',
    content: icLauncherXml,
  },
  {
    path: 'android/app/src/main/res/drawable/ic_launcher_foreground.xml',
    category: 'Resources',
    summaryAr: 'الرمز الذهبي المثمّن المبسط عالي الوضوح للأحجام الصغيرة داخل منطقة الأمان.',
    content: icLauncherForeground,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/AlKamelApplication.kt',
    category: 'Kotlin Compose',
    summaryAr: 'تهيئة اللغة العربية RTL على مستوى دورة حياة التطبيق.',
    content: alKamelApplication,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/MainActivity.kt',
    category: 'Kotlin Compose',
    summaryAr: 'نقطة الدخول الرئيسية: SplashScreen، فرض RTL، وربط Room DB وDataStore.',
    content: mainActivity,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/core/theme/Color.kt',
    category: 'Kotlin Compose',
    summaryAr: 'لوحة الألوان الفاخرة (أسود وذهبي معدني / فاتح عاجي) والألوان الدلالية الأربعة.',
    content: colorKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/core/theme/Theme.kt',
    category: 'Kotlin Compose',
    summaryAr: 'تغليف Compose Theme مع فرض LayoutDirection.Rtl وتوفير الألوان الدلالية.',
    content: themeKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/core/preferences/ThemePreferences.kt',
    category: 'Kotlin Compose',
    summaryAr: 'تخزين تفضيل الوضع الداكن/الفاتح عبر Jetpack DataStore (الافتراضي: داكن).',
    content: themePreferences,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/core/branding/AlKamelBranding.kt',
    category: 'Kotlin Compose',
    summaryAr: 'مكونات الشعار الكامل والمختصر والرمز الذهبي الهندسي داخل Compose.',
    content: brandingKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/navigation/AlKamelDestination.kt',
    category: 'Kotlin Compose',
    summaryAr: 'تعريف المسارات الـ 17 الكاملة وتجميعها في الشريط السفلي والقائمة الجانبية.',
    content: destinationKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/AlKamelApp.kt',
    category: 'Kotlin Compose',
    summaryAr: 'هيكل التنقل الرئيسي مع ربط شاشات المرحلة الثانية ونافذة الكاش المحلي.',
    content: alKamelAppKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/splash/SplashScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'شاشة البداية الفاخرة بشعار الكامل الذهبي وحركة دخول متزنة.',
    content: splashScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/components/StageOneSectionScaffold.kt',
    category: 'Kotlin Compose',
    summaryAr: 'القالب البنيوي النظيف لبقية الأقسام دون أي أسعار أو بيانات وهمية.',
    content: sectionScaffoldKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/AllSectionScreens.kt',
    category: 'Kotlin Compose',
    summaryAr: 'توجيه شامل لجميع الأقسام الـ 17 المكتملة (المراحل 1–7) دون أي شاشات فارغة أو مؤقتة.',
    content: allSectionScreensKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/MoreHubScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'صفحة «المزيد» للوصول المنظم والسريع لجميع الأقسام الـ 17.',
    content: moreHubScreenKt,
  },
  {
    path: 'android/app/src/main/java/com/alkamel/goldmarket/ui/screens/SettingsScreen.kt',
    category: 'Kotlin Compose',
    summaryAr: 'المرحلة 7: شاشة الإعدادات الكاملة (الأسعار، التحليل، إدارة المخاطر، التنبيهات، العرض، الخصوصية، والنسخ الاحتياطي JSON).',
    content: settingsScreenKt,
  },
];

export const WORKFLOW_FILE_CONTENT = buildApkWorkflow;

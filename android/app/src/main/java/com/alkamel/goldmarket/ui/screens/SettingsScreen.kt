package com.alkamel.goldmarket.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.branding.AlKamelCompactLogo
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors
import com.alkamel.goldmarket.data.remote.GoldMarketProvider
import com.alkamel.goldmarket.data.repository.AssetKeys
import com.alkamel.goldmarket.data.repository.CachedMarketSnapshot
import com.alkamel.goldmarket.domain.BacktestAndAccuracyEngine
import com.alkamel.goldmarket.ui.components.formatArabicTimestamp
import java.util.Locale

@Composable
fun SettingsScreen(
    isDarkTheme: Boolean,
    cachedSnapshot: CachedMarketSnapshot,
    onToggleTheme: (Boolean) -> Unit,
    onToggleManualOffline: (Boolean) -> Unit,
    onSelectProvider: (GoldMarketProvider) -> Unit,
    onUpdateSetting: (key: String, value: String) -> Unit,
    onExportBackupJson: () -> String,
    onClearLocalCache: (keepForecasts: Boolean) -> Unit,
    onOpenForecastHistory: () -> Unit,
    onOpenManualOverride: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current
    val context = LocalContext.current

    val preferredCurrency = cachedSnapshot.setting("preferred_currency", "YER")
    val cityName = cachedSnapshot.setting("city_name_ar", "صنعاء")
    val refreshMinutes = cachedSnapshot.setting("refresh_interval_minutes", "15")
    val defaultHorizon = cachedSnapshot.setting("default_analysis_horizon", "SHORT")
    val autoRecord = cachedSnapshot.setting("auto_record_forecasts", "true") == "true"
    val alertsEnabled = cachedSnapshot.setting("alerts_master_enabled", "true") == "true"
    val alertsSound = cachedSnapshot.setting("alerts_sound_enabled", "true") == "true"
    val alertsVibration = cachedSnapshot.setting("alerts_vibration_enabled", "true") == "true"
    val fontScale = cachedSnapshot.setting("font_size_scale", "MEDIUM")
    val chartStyle = cachedSnapshot.setting("default_chart_style", "CANDLE")

    // Risk Management calculator state
    val spotXau = cachedSnapshot.priceByKey(AssetKeys.GLOBAL_XAU_USD)?.spotPrice
    var riskCapital by remember { mutableStateOf("10000") }
    var riskPercent by remember { mutableStateOf("1.5") }
    var riskEntry by remember(spotXau) { mutableStateOf(spotXau?.let { String.format(Locale.US, "%.2f", it) } ?: "") }
    var riskStop by remember(spotXau) { mutableStateOf(spotXau?.let { String.format(Locale.US, "%.2f", it * 0.988) } ?: "") }
    var riskTarget by remember(spotXau) { mutableStateOf(spotXau?.let { String.format(Locale.US, "%.2f", it * 1.024) } ?: "") }
    var isBullishPlan by remember { mutableStateOf(true) }

    val riskPlan = remember(riskCapital, riskPercent, riskEntry, riskStop, riskTarget, isBullishPlan) {
        BacktestAndAccuracyEngine.computeRiskPlan(
            capitalUsd = riskCapital.toDoubleOrNull() ?: 0.0,
            riskPercent = riskPercent.toDoubleOrNull() ?: 1.5,
            isBullish = isBullishPlan,
            entryPrice = riskEntry.toDoubleOrNull() ?: 0.0,
            stopLossPrice = riskStop.toDoubleOrNull() ?: 0.0,
            takeProfitPrice = riskTarget.toDoubleOrNull() ?: 0.0
        )
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    AlKamelCompactLogo()
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "الإصدار النهائي المتكامل (1.0.0) · إدارة الأسعار، التحليل، المخاطر، التنبيهات، العرض، والنسخ الاحتياطي المحلي.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // 1. Price & Source Settings
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("إعدادات الأسعار ومصادر البيانات", style = MaterialTheme.typography.titleMedium)

                    Text("العملة الأساسية:", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("YER" to "الريال اليمني", "USD" to "الدولار الأمريكي").forEach { (code, label) ->
                            FilterChip(
                                selected = preferredCurrency == code,
                                onClick = { onUpdateSetting("preferred_currency", code) },
                                label = { Text(label) }
                            )
                        }
                    }

                    Text("المدينة:", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("صنعاء", "عدن", "تعز").forEach { c ->
                            FilterChip(
                                selected = cityName == c,
                                onClick = { onUpdateSetting("city_name_ar", c) },
                                label = { Text(c) }
                            )
                        }
                    }

                    Text("المصادر المفتوحة للذهب العالمي (بدون مفتاح):", style = MaterialTheme.typography.labelMedium)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        GoldMarketProvider.entries.filter { !it.requiresApiKey }.forEach { p ->
                            FilterChip(
                                selected = cachedSnapshot.selectedProvider == p,
                                onClick = { onSelectProvider(p) },
                                label = { Text(p.labelAr) }
                            )
                        }
                    }

                    Text("مصادر متقدمة (تتطلب مفتاح API — اختياري):", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        GoldMarketProvider.entries.filter { it.requiresApiKey }.forEach { p ->
                            FilterChip(
                                selected = cachedSnapshot.selectedProvider == p,
                                onClick = { onSelectProvider(p) },
                                label = {
                                    Text(
                                        if (p.isConfigured()) "${p.labelAr} (مفعّل)" else "${p.labelAr} (مفتاح)"
                                    )
                                }
                            )
                        }
                    }

                    Text("فترة التحديث (بالدقائق):", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("0" to "يدوي", "5" to "5 د", "15" to "15 د", "30" to "30 د").forEach { (v, l) ->
                            FilterChip(
                                selected = refreshMinutes == v,
                                onClick = { onUpdateSetting("refresh_interval_minutes", v) },
                                label = { Text(l) }
                            )
                        }
                    }
                }
            }
        }

        // 2. Analysis & Risk Management Settings
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("إعدادات التحليل وإدارة المخاطر", style = MaterialTheme.typography.titleMedium)

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("SHORT" to "قصير (1H)", "MEDIUM" to "متوسط (4H)", "LONG" to "عام (1D)").forEach { (id, lbl) ->
                            FilterChip(
                                selected = defaultHorizon == id,
                                onClick = { onUpdateSetting("default_analysis_horizon", id) },
                                label = { Text(lbl) }
                            )
                        }
                    }

                    SettingSwitchRow(
                        title = "توثيق التوقعات تلقائياً",
                        subtitle = "حفظ توقعات التحليل الذكي في السجل غير القابل للتعديل",
                        checked = autoRecord,
                        onCheckedChange = { onUpdateSetting("auto_record_forecasts", it.toString()) }
                    )

                    HorizontalDivider(color = semantics.subtleBorder)

                    Text("حاسبة إدارة المخاطر (تخطيط افتراضي)", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(selected = isBullishPlan, onClick = { isBullishPlan = true }, label = { Text("سيناريو صاعد") })
                        FilterChip(selected = !isBullishPlan, onClick = { isBullishPlan = false }, label = { Text("سيناريو هابط") })
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = riskCapital, onValueChange = { riskCapital = it }, label = { Text("رأس المال $") }, modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(value = riskPercent, onValueChange = { riskPercent = it }, label = { Text("المخاطرة %") }, modifier = Modifier.weight(1f), singleLine = true)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = riskEntry, onValueChange = { riskEntry = it }, label = { Text("الدخول $") }, modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(value = riskStop, onValueChange = { riskStop = it }, label = { Text("الوقف $") }, modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(value = riskTarget, onValueChange = { riskTarget = it }, label = { Text("الهدف $") }, modifier = Modifier.weight(1f), singleLine = true)
                    }

                    if (riskPlan.valid) {
                        Text(
                            text = "مستوى المخاطرة: ${riskPlan.riskLevelLabelAr} · نسبة المخاطرة للعائد: 1:${String.format(Locale.US, "%.2f", riskPlan.riskRewardRatio ?: 0.0)}",
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(text = riskPlan.explanationAr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        riskPlan.errorAr?.takeIf { it.isNotBlank() }?.let { errText ->
                            Text(text = errText, style = MaterialTheme.typography.bodySmall, color = semantics.neutralWarning)
                        }
                    }

                    Text(
                        text = "• تحذير وقت الأخبار القوية: ترتفع التذبذبات والانزلاقات السعرية بشدة قبل وبعد بيانات الفائدة والتضخم والوظائف.\n• التوقع ليس ضماناً، ولا يوجد أي تنفيذ تلقائي لصفقات البيع أو الشراء داخل التطبيق.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // 3. Alerts Settings
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("إعدادات التنبيهات", style = MaterialTheme.typography.titleMedium)
                    SettingSwitchRow("تفعيل التنبيهات", "تفعيل أو إيقاف نظام التنبيهات بالكامل", alertsEnabled) {
                        onUpdateSetting("alerts_master_enabled", it.toString())
                    }
                    HorizontalDivider(color = semantics.subtleBorder)
                    SettingSwitchRow("صوت التنبيه", "إصدار نغمة تنبيه واضحة", alertsSound) {
                        onUpdateSetting("alerts_sound_enabled", it.toString())
                    }
                    HorizontalDivider(color = semantics.subtleBorder)
                    SettingSwitchRow("الاهتزاز", "تفعيل الاهتزاز عند التنبيهات المهمة", alertsVibration) {
                        onUpdateSetting("alerts_vibration_enabled", it.toString())
                    }
                }
            }
        }

        // 4. Display Settings (Dark/Light, Font Size, Chart Style)
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.size(44.dp)
                        ) {
                            Icon(
                                imageVector = if (isDarkTheme) Icons.Rounded.DarkMode else Icons.Rounded.LightMode,
                                contentDescription = "تبديل المظهر",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("المظهر الداكن الفاخر (الافتراضي)", style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = if (isDarkTheme) "الوضع الداكن بالأسود والذهبي مفعّل" else "الوضع الفاتح العاجي والذهبي مفعّل",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = isDarkTheme,
                            onCheckedChange = onToggleTheme,
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = MaterialTheme.colorScheme.onPrimary,
                                checkedTrackColor = MaterialTheme.colorScheme.primary
                            )
                        )
                    }

                    HorizontalDivider(color = semantics.subtleBorder)
                    Text("حجم الخط:", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("SMALL" to "مضغوط", "MEDIUM" to "قياسي", "LARGE" to "كبير").forEach { (id, lbl) ->
                            FilterChip(selected = fontScale == id, onClick = { onUpdateSetting("font_size_scale", id) }, label = { Text(lbl) })
                        }
                    }

                    Text("شكل الرسوم البيانية الافتراضي:", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("CANDLE" to "شموع", "LINE" to "خطي", "BAR" to "أعمدة").forEach { (id, lbl) ->
                            FilterChip(selected = chartStyle == id, onClick = { onUpdateSetting("default_chart_style", id) }, label = { Text(lbl) })
                        }
                    }
                }
            }
        }

        // 5. Privacy, Offline Mode, Room Data & JSON Backup
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.size(44.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CloudOff,
                                contentDescription = "وضع عدم الاتصال",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("وضع العمل بدون إنترنت (Offline Mode)", style = MaterialTheme.typography.titleMedium)
                            Text(
                                text = if (cachedSnapshot.isEffectivelyOffline) "نشط — يعرض آخر الأسعار المحفوظة على جهازك" else "متصل بالشبكة",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(checked = cachedSnapshot.manualOfflineMode, onCheckedChange = onToggleManualOffline)
                    }

                    HorizontalDivider(color = semantics.subtleBorder)
                    Text(
                        text = "الأسعار: ${cachedSnapshot.counts.savedPrices} · التاريخي: ${cachedSnapshot.counts.historicalPoints} · سجل التوقعات: ${cachedSnapshot.counts.forecasts} · التنبيهات: ${cachedSnapshot.counts.alerts} · المتابعة: ${cachedSnapshot.counts.watchlist}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "آخر تحديث محفوظ: ${formatArabicTimestamp(cachedSnapshot.lastUpdatedAtMillis)}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )

                    Button(
                        onClick = {
                            val json = onExportBackupJson()
                            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "application/json"
                                putExtra(Intent.EXTRA_SUBJECT, "نسخة احتياطية – الكامل بورصة الذهب")
                                putExtra(Intent.EXTRA_TEXT, json)
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "حفظ أو مشاركة النسخة الاحتياطية"))
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("تصدير نسخة احتياطية (JSON)")
                    }

                    OutlinedButton(onClick = onOpenForecastHistory, modifier = Modifier.fillMaxWidth()) {
                        Text("استعراض سجل التوقعات الموثق")
                    }

                    HorizontalDivider(color = semantics.subtleBorder)
                    Text(
                        text = "خيار ثانوي: تعديل يدوي اختياري لسعر الصرف",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "يعتمد التطبيق على التحديث المباشر من السوق تلقائياً. استخدم هذا الخيار فقط إذا أردت تعديل سعر محلي أو سعر صرف بشكل مخصص.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedButton(onClick = onOpenManualOverride, modifier = Modifier.fillMaxWidth()) {
                        Text("تعديل يدوي اختياري لسعر الصرف / السعر المحلي")
                    }

                    OutlinedButton(onClick = { onClearLocalCache(true) }, modifier = Modifier.fillMaxWidth()) {
                        Text("مسح البيانات المؤقتة مع الاحتفاظ بسجل التوقعات")
                    }

                    OutlinedButton(onClick = { onClearLocalCache(false) }, modifier = Modifier.fillMaxWidth()) {
                        Icon(imageVector = Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("حذف جميع البيانات المحلية")
                    }
                }
            }
        }

        // Semantic Color Legend
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Text("نظام الألوان الدلالية المعتمد", style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(12.dp))
                    SemanticColorRow("الصعود (إيجابي)", "حالات الارتفاع والإشارات الصاعدة", semantics.bullish)
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                    SemanticColorRow("الهبوط (سلبي)", "حالات التراجع والإشارات الهابطة", semantics.bearish)
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                    SemanticColorRow("الحياد أو التحذير", "حالات التذبذب الجانبي والتنبيهات الاحترازية", semantics.neutralWarning)
                    HorizontalDivider(color = semantics.subtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                    SemanticColorRow("غير واضح / بانتظار البيانات", "عند غياب إشارة حاسمة", semantics.unclear)
                }
            }
        }
    }
}

@Composable
private fun SettingSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun SemanticColorRow(
    label: String,
    description: String,
    color: Color
) {
    Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(18.dp)
                .clip(RoundedCornerShape(5.dp))
                .background(color)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(text = label, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
            Text(text = description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

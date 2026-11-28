package com.alkamel.goldmarket.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.domain.GoldKarat

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ManualQuoteDialog(
    onDismiss: () -> Unit,
    onSave: (
        globalOunceUsd: Double?,
        usdToYerRate: Double?,
        localKarat: Int?,
        localBuyYer: Double?,
        localSellYer: Double?,
        isConfirmed: Boolean,
        sourceLabel: String
    ) -> Unit
) {
    var globalOunceInput by remember { mutableStateOf("") }
    var usdToYerInput by remember { mutableStateOf("") }
    var selectedKarat by remember { mutableIntStateOf(21) }
    var localBuyInput by remember { mutableStateOf("") }
    var localSellInput by remember { mutableStateOf("") }
    var sourceInput by remember { mutableStateOf("تعديل يدوي اختياري من الإعدادات") }
    var isConfirmed by remember { mutableStateOf(true) }

    val parsedGlobal = globalOunceInput.trim().toDoubleOrNull()
    val parsedFx = usdToYerInput.trim().toDoubleOrNull()
    val parsedBuy = localBuyInput.trim().toDoubleOrNull()
    val parsedSell = localSellInput.trim().toDoubleOrNull()
    val canSave = (parsedGlobal != null && parsedGlobal > 0.0) ||
        (parsedFx != null && parsedFx > 0.0) ||
        (parsedBuy != null && parsedBuy > 0.0) ||
        (parsedSell != null && parsedSell > 0.0)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "تعديل يدوي اختياري لسعر الصرف والأسعار",
                style = MaterialTheme.typography.titleLarge
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "يجلب التطبيق الأسعار تلقائياً من مواقع البورصة المفتوحة. يمكنك استخدام هذا الخيار الثانوي فقط إذا رغبت في تعديل سعر صرف الدولار في اليمن أو أي عيار محلي يدوياً.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedTextField(
                    value = globalOunceInput,
                    onValueChange = { globalOunceInput = it },
                    label = { Text("سعر الأونصة العالمية (USD)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = usdToYerInput,
                    onValueChange = { usdToYerInput = it },
                    label = { Text("سعر صرف الدولار – اليمن (YER)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )

                Text(
                    text = "العيار المحلي (اليمن) للغرام الواحد:",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.primary
                )

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    GoldKarat.entries.forEach { k ->
                        FilterChip(
                            selected = selectedKarat == k.karat,
                            onClick = { selectedKarat = k.karat },
                            label = { Text(k.labelAr) }
                        )
                    }
                }

                OutlinedTextField(
                    value = localBuyInput,
                    onValueChange = { localBuyInput = it },
                    label = { Text("سعر شراء الغرام – عيار $selectedKarat (YER)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = localSellInput,
                    onValueChange = { localSellInput = it },
                    label = { Text("سعر بيع الغرام – عيار $selectedKarat (YER)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )

                OutlinedTextField(
                    value = sourceInput,
                    onValueChange = { sourceInput = it },
                    label = { Text("مصدر التسعيرة") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isConfirmed) "سعر مؤكد (مباشر)" else "سعر تقديري",
                            style = MaterialTheme.typography.titleMedium
                        )
                        Text(
                            text = "يظهر هذا التصنيف بوضوح داخل حاسبة الذهب والصفحة الرئيسية.",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Switch(
                        checked = isConfirmed,
                        onCheckedChange = { isConfirmed = it }
                    )
                }

                Spacer(modifier = Modifier.height(4.dp))
            }
        },
        confirmButton = {
            Button(
                enabled = canSave,
                onClick = {
                    onSave(
                        parsedGlobal,
                        parsedFx,
                        selectedKarat,
                        parsedBuy,
                        parsedSell,
                        isConfirmed,
                        sourceInput.trim().ifEmpty { "تعديل يدوي اختياري من الإعدادات" }
                    )
                }
            ) {
                Text("حفظ التعديلات")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("إلغاء")
            }
        }
    )
}

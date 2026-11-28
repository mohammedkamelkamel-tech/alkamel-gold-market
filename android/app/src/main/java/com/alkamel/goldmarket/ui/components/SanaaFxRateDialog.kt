package com.alkamel.goldmarket.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors

/**
 * Clean, user-friendly dialog allowing the user to set the real Sana'a USD/YER exchange rate
 * manually (e.g. ~530 - 535 YER) and propagate it immediately across all Sana'a gold prices,
 * or revert back to automatic market fetching.
 */
@Composable
fun SanaaFxRateDialog(
    currentRateYer: Double?,
    isManualActive: Boolean,
    onDismiss: () -> Unit,
    onSaveRate: (Double) -> Unit,
    onResetToAuto: () -> Unit
) {
    val semantics = LocalAlKamelSemanticColors.current
    val initialText = remember(currentRateYer) {
        if (currentRateYer != null && currentRateYer > 0.0) {
            if (currentRateYer % 1.0 == 0.0) currentRateYer.toInt().toString() else String.format(java.util.Locale.US, "%.2f", currentRateYer)
        } else {
            ""
        }
    }
    var rateInput by remember(initialText) { mutableStateOf(initialText) }

    val parsedRate = rateInput.trim().replace(",", ".").toDoubleOrNull()
    val isValidRate = parsedRate != null && parsedRate in 100.0..5000.0

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "تحديد سعر الدولار (اليمن – YER)",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
        },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = if (isManualActive) {
                        "الوضع الحالي: سعر محدد يدوياً (${formatNumber(currentRateYer, 2)} ريال يمني للدولار)."
                    } else if (currentRateYer != null) {
                        "الوضع الحالي: تحديث تلقائي من السوق (${formatNumber(currentRateYer, 2)} ريال يمني للدولار)."
                    } else {
                        "الوضع الحالي: لم يتم تسجيل سعر صرف لليمن بعد."
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (isManualActive) semantics.bullish else MaterialTheme.colorScheme.primary
                )

                Text(
                    text = "أدخل سعر صرف الدولار الفعلي في السوق المحلي باليمن (مثلاً 535 ريال يمني) لتحديث أسعار الذهب المحلي في اليمن وحاسبة الذهب والمقارنة فوراً. تنبيه: الأسعار المحسوبة بهذه الطريقة تقديرية وليست سعراً مؤكداً من محلات الذهب.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                OutlinedTextField(
                    value = rateInput,
                    onValueChange = { rateInput = it },
                    label = { Text("سعر الدولار في اليمن (ريال يمني)") },
                    placeholder = { Text("مثال: 535") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    isError = rateInput.isNotBlank() && !isValidRate,
                    supportingText = {
                        if (rateInput.isNotBlank() && !isValidRate) {
                            Text("يرجى إدخال رقم صحيح لسعر الصرف بالريال اليمني (مثلاً 535).")
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )

                Spacer(modifier = Modifier.height(2.dp))

                OutlinedButton(
                    onClick = onResetToAuto,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("العودة للجلب التلقائي")
                }
            }
        },
        confirmButton = {
            Button(
                enabled = isValidRate,
                onClick = {
                    val valid = parsedRate ?: return@Button
                    onSaveRate(valid)
                }
            ) {
                Text("حفظ وتحديث الأسعار")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("إلغاء")
            }
        }
    )
}

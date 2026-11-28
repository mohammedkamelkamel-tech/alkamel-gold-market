package com.alkamel.goldmarket.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CurrencyExchange
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.TrendingUp
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.alkamel.goldmarket.core.theme.LocalAlKamelSemanticColors

/**
 * Simple, jargon-free Arabic user guide («دليل استخدام التطبيق») explaining:
 * 1) What each section of the app does
 * 2) How to set/update the Sana'a USD exchange rate accurately
 * 3) How to read buy/sell signals, colors, confidence, and invalidation points
 */
@Composable
fun AppGuideScreen(
    onOpenSanaaFxDialog: () -> Unit,
    modifier: Modifier = Modifier
) {
    val semantics = LocalAlKamelSemanticColors.current

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Header Card
        item {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Rounded.MenuBook,
                            contentDescription = "دليل استخدام التطبيق",
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(26.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "دليل استخدام «الكامل – بورصة الذهب»",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "دليل مبسّط باللغة العربية الواضحة يساعدك على الاستفادة الكاملة من أسعار الذهب العالمية، وأسعار السوق المحلي في اليمن، وقراءة إشارات التحليل والتوقعات بثقة.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Card 1: Local USD Exchange Rate Guide + Direct Action Button
        item {
            GuideSectionCard(
                icon = Icons.Rounded.CurrencyExchange,
                title = "1. كيف تضبط سعر الدولار في اليمن بدقة؟",
                points = listOf(
                    "بعض المواقع العالمية تستخدم سعر الصرف الرسمي القديم (~250 ريال للدولار)، وهو لا يعبّر عن السعر الفعلي المتداول في محلات الصرافة والذهب في اليمن (~530 إلى 535 ريال).",
                    "لذلك وفّرنا لك خيار «تحديد سعر الدولار (اليمن – YER)» في صفحة «اليمن» وفي أعلى صفحة «المزيد».",
                    "بمجرد إدخال سعر الصرف الفعلي في اليمن وحفظه، يقوم التطبيق فوراً بحساب وتحديث جميع عيارات الذهب (24، 22، 21، 18، 14، 12) في اليمن، وحاسبة الذهب، ومقارنة العالمي والمحلي، والتوقعات.",
                    "يمكنك في أي وقت الضغط على «العودة للجلب التلقائي» ليعود التطبيق لجلب سعر الصرف تلقائياً من مواقع الصرافة اليمنية."
                ),
                footerContent = {
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(
                        onClick = onOpenSanaaFxDialog,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CurrencyExchange,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("تحديد سعر الدولار في اليمن الآن")
                    }
                }
            )
        }

        // Card 2: How to Read Buy/Sell & Trend Signals
        item {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, semantics.subtleBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Rounded.TrendingUp,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(22.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "2. كيف تقرأ إشارات الشراء والبيع والتحليل؟",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }

                    HorizontalDivider(color = semantics.subtleBorder)

                    ColorMeaningRow(
                        label = "الأخضر — صعود / إشارة إيجابية",
                        description = "يعني أن الزخم والمؤشرات تميل لصالح ارتفاع الذهب.",
                        color = semantics.bullish
                    )
                    ColorMeaningRow(
                        label = "الأحمر — هبوط / إشارة سلبية",
                        description = "يعني وجود ضغط بيعي أو مؤشرات ترجّح تراجع السعر.",
                        color = semantics.bearish
                    )
                    ColorMeaningRow(
                        label = "الذهبي أو الأصفر — محايد / انتظار",
                        description = "يعني أن السوق متذبذب أو لم يحسم اتجاهه بعد، ويُفضّل التريّث.",
                        color = semantics.neutralWarning
                    )
                    ColorMeaningRow(
                        label = "الرمادي — غير واضح",
                        description = "يعني أن البيانات الحالية لا تكفي لإصدار قرار واضح، والتطبيق لا يختلق إشارة.",
                        color = semantics.unclear
                    )

                    HorizontalDivider(color = semantics.subtleBorder)

                    Text(
                        text = "• درجة الثقة: تُظهر مدى توافق المؤشرات الفنية مع بعضها؛ كلما زادت النسبة كان الإجماع الفني أقوى.\n" +
                            "• الدعم والمقاومة: الدعم هو منطقة يميل السعر للارتداد منها صعوداً، والمقاومة هي منطقة يواجه فيها السعر صعوبة في الصعود.\n" +
                            "• نقطة الإلغاء: السعر الذي إذا كسره السوق يتوقف السيناريو المتوقع ويحتاج لإعادة تقييم.\n" +
                            "• تنبيه مهم: التحليل والتوقعات أدوات مساعدة مبنية على بيانات السوق وليست نصيحة استثمارية مضمونة.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Card 3: Overview of Every Section
        item {
            GuideSectionCard(
                icon = Icons.Rounded.Explore,
                title = "3. وظيفة أقسام التطبيق باختصار",
                points = listOf(
                    "الرئيسية: ملخص سريع لأهم الأسعار العالمية، وسعر اليمن، وحالة السوق الآن.",
                    "الذهب العالمي: سعر الأونصة (XAU/USD) وأسعار الغرام لجميع العيارات عالمياً مع التغير اليومي.",
                    "الذهب المحلي – اليمن: أسعار عيارات الذهب في اليمن بالريال اليمني وما يقابلها بالدولار، مع إمكانية ضبط سعر الصرف ومقارنة المحلي بالعالمي.",
                    "التحليل الذكي والمؤشرات والرسوم: قراءة جاهزة للاتجاه والزخم، ومستويات الدعم والمقاومة، ومخططات السعر.",
                    "توقعات السوق وسجل التوقعات والدقة: متابعة السيناريوهات المحتملة، وحفظ التوقعات لتقييم دقتها الفعلية لاحقاً بشفافية.",
                    "الأخبار والتقويم الاقتصادي: متابعة أخبار الذهب والدولار والفائدة ومواعيد البيانات المؤثرة على السوق.",
                    "حاسبة الذهب والتنبيهات والمتابعة: حساب قيمة أي وزن وعيار مع المصنعية، وتفعيل تنبيهات الأسعار، وحفظ العيارات المفضلة."
                )
            )
        }

        // Card 4: Quick Tips
        item {
            GuideSectionCard(
                icon = Icons.Rounded.AutoAwesome,
                title = "4. نصائح سريعة للاستخدام اليومي",
                points = listOf(
                    "اضغط على زر «تحديث» في الرئيسية أو اليمن عند تغير السوق لجلب أحدث الأسعار العالمية فوراً.",
                    "إذا انقطع الإنترنت، سيعرض التطبيق تلقائياً آخر أسعار محفوظة على جهازك مع توضيح وقت آخر تحديث.",
                    "استخدم حاسبة الذهب قبل الشراء أو البيع لمعرفة القيمة التقريبية شاملة المصنعية أو الهامش المحلي."
                )
            )
        }

        item { Spacer(modifier = Modifier.height(12.dp)) }
    }
}

@Composable
private fun GuideSectionCard(
    icon: ImageVector,
    title: String,
    points: List<String>,
    footerContent: (@Composable () -> Unit)? = null
) {
    val semantics = LocalAlKamelSemanticColors.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, semantics.subtleBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }

            HorizontalDivider(color = semantics.subtleBorder)

            points.forEach { pt ->
                Text(
                    text = "• $pt",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            footerContent?.invoke()
        }
    }
}

@Composable
private fun ColorMeaningRow(
    label: String,
    description: String,
    color: androidx.compose.ui.graphics.Color
) {
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.Bold,
            color = color
        )
        Text(
            text = description,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

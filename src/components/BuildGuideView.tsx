import React, { useState } from 'react';
import { Check, Copy, Database, GitBranch, ShieldCheck, Terminal } from 'lucide-react';
import { WORKFLOW_FILE_CONTENT } from '../data/androidProjectFiles';

const FULL_PROJECT_CHECKLIST = [
  'المرحلة 1: مشروع أندرويد مستقل بـ Kotlin وJetpack Compose ودعم العربية RTL والوضع الداكن/الفاتح والأيقونات وشاشة البداية و17 قسماً وGitHub Actions.',
  'المرحلة 2: قاعدة بيانات Room المحلية (6 جداول) ونظام Cache مع Offline Mode، والصفحة الرئيسية ببطاقة حالة السوق الديناميكية، وحاسبة الذهب المتكاملة.',
  'المرحلة 3: ربط مصادر API حقيقية لأسعار الذهب العالمية والبيانات اليومية وأسعار الصرف، شاشة الذهب المحلي في اليمن مع التمييز الصريح بين المؤكد والتقديري، وشاشة مقارنة العالمي والمحلي.',
  'المرحلة 4: رسوم بيانية تفاعلية (شموع يابانية، خطي، أعمدة OHLC) مع التكبير واللمس والطبقات، والمؤشرات الفنية الحقيقية (RSI، MACD، EMA، Bollinger، ATR، Volume، Fibonacci، Pivot Points) والتحليل متعدد الفترات (1m–1W).',
  'المرحلة 5: التحليل الذكي الموزون (100 نقطة: 40/25/20/15)، أنواع التوقع التسعة، منع التوقع القوي عند نقص البيانات و«انتظار» عند التضارب، الدعم والمقاومة التلقائية (S1–S3 وR1–R3)، وتوقعات اليمن المحلية بالنطاقات السعرية الاحتمالية.',
  'المرحلة 6: الأخبار الاقتصادية الحقيقية المصنّفة الأثر على الذهب، التقويم الاقتصادي الحقيقي مع تنبيهات قبل الحدث (15/30/60 د)، نظام التنبيهات المتكامل، وقائمة المتابعة متعددة الأسواق.',
  'المرحلة 7: سجل التوقعات غير القابل للتعديل بعد الصدور مع تقييم ما بعد انتهاء الفترة، لوحة إحصائيات دقة التحليل من السجل الفعلي فقط، اختبار الاستراتيجيات الخالي من التحيز المستقبلي (No Lookahead Bias)، أدوات إدارة المخاطر دون أي تنفيذ تلقائي، والإعدادات الكاملة مع النسخ الاحتياطي JSON.',
  'التزام كامل بالتحقق النهائي: صفر شاشات مؤقتة، صفر أرقام أو أخبار أو نتائج وهمية، مع معالجة كاملة لأخطاء API ووضع عدم الاتصال.',
];

const DATA_SOURCES_TABLE = [
  {
    scope: 'أسعار الذهب العالمية (XAU/USD)',
    providers: 'GoldPrice.org · Gold-API.com · GoldAPI.io · MetalpriceAPI · Twelve Data',
    auth: 'مجاني افتراضياً + مفاتيح اختيارية عبر متغيرات البيئة / local.properties فقط (BuildConfig)',
    endpoint: '/api/market/global-gold',
  },
  {
    scope: 'الشموع التاريخية والتحليل متعدد الفترات واختبار الاستراتيجيات',
    providers: 'Yahoo Finance OHLCV (GC=F) مع تجميع رياضي لـ 4H',
    auth: 'عام بدون مفاتيح حساسة',
    endpoint: '/api/market/candles · /api/market/multi-timeframe',
  },
  {
    scope: 'أسعار الصرف المرجعية الدولية',
    providers: 'Open Exchange Rates (open.er-api.com)',
    auth: 'عام (مرجعي دولي منفصل عن صرف اليمن المحلي)',
    endpoint: '/api/market/fx',
  },
  {
    scope: 'العوامل الاقتصادية الكلية وقائمة المتابعة',
    providers: 'Yahoo Finance (DXY · US10Y · XAG · EUR/USD · النفط · S&P 500)',
    auth: 'عام بدون مفاتيح حساسة',
    endpoint: '/api/market/macro-signals · /api/market/watchlist-quotes',
  },
  {
    scope: 'الأخبار الاقتصادية الحقيقية المؤثرة على الذهب',
    providers: 'مصادر RSS اقتصادية موثوقة (تضخم، فائدة، فيدرالي، بنوك مركزية، جيوسياسة)',
    auth: 'عام عبر الخادم الوسيط مع تصنيف الأثر تلقائياً',
    endpoint: '/api/market/news',
  },
  {
    scope: 'التقويم الاقتصادي الحقيقي',
    providers: 'FairEconomy Economic Calendar (الأحداث القادمة والسابقة والمتوقع والفعلي)',
    auth: 'عام مع تخزين مؤقت للعمل بدون إنترنت',
    endpoint: '/api/market/calendar',
  },
];

export const BuildGuideView: React.FC = () => {
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);

  const handleCopyWorkflow = async () => {
    try {
      await navigator.clipboard.writeText(WORKFLOW_FILE_CONTENT);
      setCopiedWorkflow(true);
      window.setTimeout(() => setCopiedWorkflow(false), 1800);
    } catch {
      setCopiedWorkflow(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#E2DACA] dark:border-[#202027]">
        <h1 className="text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
          توثيق مصادر البيانات، APIs، وبناء ملف APK (الإصدار النهائي 1.0.0)
        </h1>
        <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
          الدليل الشامل لمصادر البيانات الحقيقية، حماية المفاتيح، وخطوات بناء ملف{' '}
          <span className="font-mono">app-debug.apk</span> عبر GitHub Actions أو Android Studio.
        </p>
      </div>

      {/* Data Sources & APIs Documentation */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              توثيق مصادر البيانات وواجهات API المستخدمة
            </h2>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تُحفظ مفاتيح المزوّدين الاختياريين حصراً في متغيرات البيئة (للخادم) أو <span className="font-mono">local.properties</span> / <span className="font-mono">GitHub Secrets</span> (لأندرويد عبر BuildConfig) ولا تُضمَّن أبداً داخل الكود المصدري.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="border-b border-[#EFE9DC] dark:border-[#202027] text-[#5D5A52] dark:text-[#A5A29B]">
                <th className="py-2.5 pl-4 font-semibold">نطاق البيانات</th>
                <th className="py-2.5 px-4 font-semibold">المصادر المعتمدة</th>
                <th className="py-2.5 px-4 font-semibold">المصادقة والأمان</th>
                <th className="py-2.5 pr-4 font-semibold">المسار (الويب)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
              {DATA_SOURCES_TABLE.map((row) => (
                <tr key={row.scope}>
                  <td className="py-3 pl-4 font-semibold text-[#141416] dark:text-[#F4F2ED]">
                    {row.scope}
                  </td>
                  <td className="py-3 px-4 text-[#3F3D37] dark:text-[#D4D2CB]">
                    {row.providers}
                  </td>
                  <td className="py-3 px-4 text-[#5D5A52] dark:text-[#A5A29B]">
                    {row.auth}
                  </td>
                  <td dir="ltr" className="py-3 pr-4 font-mono text-[#9A7418] dark:text-[#F3D06B] text-left">
                    {row.endpoint}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two-Column Build Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              01. البناء التلقائي عبر GitHub Actions
            </h2>
          </div>

          <ol className="space-y-3 text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB] list-decimal list-inside">
            <li>ارفع المستودع شاملاً مجلد <span className="font-mono text-[#9A7418] dark:text-[#D4AF37]">android/</span> وملف <span className="font-mono text-[#9A7418] dark:text-[#D4AF37]">.github/workflows/build-apk.yml</span> إلى GitHub.</li>
            <li>افتح تبويب <strong>Actions</strong> داخل المستودع واختر <strong>Build Android APK - AlKamel Gold Market</strong>.</li>
            <li>اضغط <strong>Run workflow</strong> (أو سيبدأ البناء تلقائياً عند كل دفع إلى فرع <span className="font-mono">main</span>).</li>
            <li>يجهز سير العمل تلقائياً <strong>JDK 17</strong> و<strong>Android SDK</strong> و<strong>Gradle 8.9</strong> ثم ينفذ الأمر <span className="font-mono">gradle :app:assembleDebug</span>.</li>
            <li>بعد اكتمال البناء، حمّل حزمة <span className="font-mono">alkamel-gold-market-debug-apk</span> من قسم <strong>Artifacts</strong> وثبّت ملف <span className="font-mono">app-debug.apk</span> على هاتفك.</li>
          </ol>
        </div>

        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              02. التشغيل والبناء محلياً عبر Android Studio
            </h2>
          </div>

          <ol className="space-y-3 text-sm leading-relaxed text-[#2C2B28] dark:text-[#D4D2CB] list-decimal list-inside">
            <li>افتح المجلد <span className="font-mono text-[#9A7418] dark:text-[#D4AF37]">android/</span> في <strong>Android Studio Ladybug</strong> أو أحدث باستخدام JDK 17.</li>
            <li>اختيارياً: أضف مفاتيح المزودين الإضافيين في <span className="font-mono">android/local.properties</span> دون رفع الملف لـ Git.</li>
            <li>انتظر اكتمال مزامنة Gradle واختر محاكياً (API 26+) أو هاتفاً حقيقياً ثم اضغط <strong>Run</strong>.</li>
            <li>لبناء ملف APK من سطر الأوامر داخل مجلد <span className="font-mono">android/</span> نفّذ:</li>
          </ol>

          <pre
            dir="ltr"
            className="p-4 rounded-xl bg-[#0C0C0F] text-[#F3D06B] font-mono text-xs overflow-x-auto text-left"
          >
            <code>{`gradle :app:assembleDebug\n# Output: android/app/build/outputs/apk/debug/app-debug.apk`}</code>
          </pre>
        </div>
      </div>

      {/* Live Workflow YAML */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE9DC] dark:border-[#202027] flex items-center justify-between gap-4">
          <div>
            <p dir="ltr" className="font-mono text-sm font-medium text-[#141416] dark:text-[#F3D06B] text-left">
              .github/workflows/build-apk.yml
            </p>
            <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              ملف البناء الفعلي المُعد في المستودع لإنتاج APK حقيقي تلقائياً.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyWorkflow}
            className="px-3.5 py-2 rounded-lg border border-[#E2DACA] dark:border-[#2A2A33] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {copiedWorkflow ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                <span>تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ YAML</span>
              </>
            )}
          </button>
        </div>
        <pre
          dir="ltr"
          className="p-5 overflow-x-auto text-xs leading-relaxed font-mono bg-[#0C0C0F] text-[#E6E3DC] text-left"
        >
          <code>{WORKFLOW_FILE_CONTENT}</code>
        </pre>
      </div>

      {/* Complete Stages 1–7 Checklist */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#15803D] dark:text-[#22C55E]" />
          <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            قائمة التحقق النهائية لإنجاز المشروع بالكامل (المراحل 1 إلى 7)
          </h2>
        </div>
        <ul className="space-y-2.5 text-sm text-[#2C2B28] dark:text-[#D4D2CB]">
          {FULL_PROJECT_CHECKLIST.map((item) => (
            <li key={item} className="flex items-start gap-3">
              <Check className="w-4 h-4 mt-1 text-[#15803D] dark:text-[#22C55E] shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

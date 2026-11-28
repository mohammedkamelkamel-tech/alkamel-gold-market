import React, { useState } from 'react';
import { AdaptiveIconTile, AlKamelEmblemSvg } from './AlKamelBrandMark';
import { SEMANTIC_COLOR_SYSTEM } from '../data/sections';

interface BrandIdentityViewProps {
  onReplaySplash: () => void;
}

export const BrandIdentityView: React.FC<BrandIdentityViewProps> = ({
  onReplaySplash,
}) => {
  const [emblemImgFailed, setEmblemImgFailed] = useState(false);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DACA] dark:border-[#202027]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
            الهوية البصرية والأيقونات التكيفية
          </h1>
          <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
            الأصول البصرية الفاخرة لتطبيق «الكامل – بورصة الذهب» بوضوح عالٍ في الأحجام الصغيرة والوضعين الداكن والفاتح.
          </p>
        </div>
        <button
          type="button"
          onClick={onReplaySplash}
          className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          معاينة شاشة البداية (Splash)
        </button>
      </div>

      {/* Hero Visual Showcase: Generated Emblem Render + Full & Compact Logo Lockups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-[#0B0B0E] overflow-hidden flex flex-col">
          <div className="relative flex-1 min-h-[280px] flex items-center justify-center bg-[#09090B]">
            {!emblemImgFailed ? (
              <img
                src="/src/assets/images/alkamel_emblem_icon_1795830116169.jpg"
                alt="شعار الكامل الذهبي المعدني على خلفية سوداء فحمية"
                referrerPolicy="no-referrer"
                onError={() => setEmblemImgFailed(true)}
                className="w-full h-full max-h-[340px] object-cover"
              />
            ) : (
              <div className="p-12 flex items-center justify-center">
                <AlKamelEmblemSvg size={136} />
              </div>
            )}
          </div>
          <div className="p-5 bg-[#111114] border-t border-[#222229] flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#F4F2ED]">
                الرمز الرئيسي (Main App Emblem)
              </p>
              <p className="mt-0.5 text-xs text-[#A5A29B]">
                مثمّن ذهبي معدني بخلفية سوداء فحمية يرمز للثبات والنقاء الهندسي للذهب.
              </p>
            </div>
            <span className="font-mono text-xs text-[#D4AF37] shrink-0">108×108dp</span>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          {/* Full Logo on Obsidian Dark */}
          <div className="flex-1 rounded-2xl border border-[#25252D] bg-[#09090B] p-6 flex flex-col items-center justify-center text-center">
            <AlKamelEmblemSvg size={68} />
            <p className="mt-4 font-display text-2xl font-bold text-[#F4F2ED]">
              الكامل – بورصة الذهب
            </p>
            <p className="mt-1 font-mono text-[11px] tracking-[0.24em] text-[#D4AF37]">
              ALKAMEL GOLD MARKET
            </p>
            <p className="mt-3 text-xs text-[#8E8B82]">
              النسخة الكاملة للشعار · الوضع الداكن (الافتراضي)
            </p>
          </div>

          {/* Compact Lockup on Ivory Light */}
          <div className="rounded-2xl border border-[#E2DACA] bg-[#FAF8F4] p-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0B0B0E] flex items-center justify-center shrink-0">
                <AlKamelEmblemSvg size={28} />
              </div>
              <div>
                <p className="text-base font-bold text-[#141416]">
                  الكامل – بورصة الذهب
                </p>
                <p className="text-xs text-[#8D6C15]">
                  النسخة المختصرة · الوضع الفاتح
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-[#5D5A52]">AlKamelCompactLogo</span>
          </div>
        </div>
      </div>

      {/* Android Adaptive Icon Mask Shapes & Small Size Legibility */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              معاينة الأيقونة التكيفية لأندرويد (Adaptive Icon &amp; Monochrome)
            </h2>
            <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
              تم تصميم الرمز داخل منطقة الأمان (Safe Zone) لضمان عدم اقتصاصه تحت أي قناع في واجهات أندرويد.
            </p>
          </div>
          <span className="font-mono text-xs text-[#9A7418] dark:text-[#D4AF37]">
            mipmap-anydpi-v26/ic_launcher.xml
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 pt-2">
          {[
            { shape: 'squircle' as const, label: 'مربع انسيابي' },
            { shape: 'circle' as const, label: 'دائري' },
            { shape: 'rounded' as const, label: 'زوايا دائرية' },
            { shape: 'teardrop' as const, label: 'قطرة' },
          ].map((item) => (
            <div key={item.shape} className="flex flex-col items-center gap-3">
              <AdaptiveIconTile shape={item.shape} size={74} />
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                {item.label}
              </span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-3">
            <AdaptiveIconTile shape="squircle" size={74} monochrome />
            <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
              أحادي اللون (Android 13+)
            </span>
          </div>
        </div>

        <div className="pt-5 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
            اختبار الوضوح في الأحجام الصغيرة (شريط الإشعارات ودرج التطبيقات):
          </span>
          <div className="flex items-center gap-5">
            {[24, 32, 48].map((sz) => (
              <div key={sz} className="flex items-center gap-2">
                <AdaptiveIconTile shape="squircle" size={sz} />
                <span className="font-mono text-xs text-[#8C877C] dark:text-[#8E8B82] tabular-nums">
                  {sz}dp
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Approved Semantic Color Palette */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            لوحة الألوان الدلالية والأساسية المعتمدة
          </h2>
          <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
            معرّفة في <span className="font-mono">Color.kt</span> و<span className="font-mono">Theme.kt</span> مع تباين WCAG AA في الوضعين الداكن والفاتح.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SEMANTIC_COLOR_SYSTEM.map((token) => (
            <div
              key={token.id}
              className="rounded-xl border border-[#EFE9DC] dark:border-[#222229] p-4 space-y-3"
            >
              <div className={`h-11 w-full rounded-lg ${token.swatchClass}`} />
              <div>
                <p className={`text-sm font-semibold ${token.textClass}`}>
                  {token.labelAr}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                  {token.usageAr}
                </p>
              </div>
              <div className="pt-2 border-t border-[#EFE9DC] dark:border-[#202027] flex items-center justify-between font-mono text-[11px] text-[#8C877C] dark:text-[#8E8B82]">
                <span>Dark: {token.hexDark}</span>
                <span>Light: {token.hexLight}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

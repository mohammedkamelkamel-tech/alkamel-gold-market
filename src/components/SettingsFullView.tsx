import React, { useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CloudOff,
  Coins,
  Download,
  HelpCircle,
  History,
  Minus,
  Moon,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { SEMANTIC_COLOR_SYSTEM } from '../data/sections';
import {
  ASSET_KEYS,
  parseValidatedBackupJson,
  serializeBackupJson,
  type CachedMarketSnapshot,
  type FullUserSettings,
  type LocalDatabaseTables,
} from '../services/localCacheStore';
import {
  type GoldProviderId,
  type ProviderAvailability,
} from '../services/marketApiClient';
import { formatArabicTimestamp } from '../domain/marketEngine';
import { RiskManagementPanel } from './RiskManagementPanel';

interface SettingsFullViewProps {
  isDarkTheme: boolean;
  compact: boolean;
  snapshot: CachedMarketSnapshot;
  providers: ProviderAvailability[];
  onToggleTheme: (dark: boolean) => void;
  onUpdateSettings: (patch: Partial<FullUserSettings>) => void;
  onRestoreBackup: (tables: LocalDatabaseTables) => void;
  onClearLocalCache: (keepForecasts: boolean) => void;
  onOpenRecordQuote: () => void;
  onOpenForecastHistory: () => void;
}

export const SettingsFullView: React.FC<SettingsFullViewProps> = ({
  isDarkTheme,
  compact,
  snapshot,
  providers,
  onToggleTheme,
  onUpdateSettings,
  onRestoreBackup,
  onClearLocalCache,
  onOpenRecordQuote,
  onOpenForecastHistory,
}) => {
  const settings = snapshot.tables.userSettings;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [confirmFullReset, setConfirmFullReset] = useState(false);

  const currentXauUsd =
    snapshot.tables.savedPrices.find((p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD)
      ?.spotPrice ?? null;

  const handleExportBackup = () => {
    try {
      const json = serializeBackupJson(snapshot.tables);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `alkamel-gold-backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupFeedback({
        type: 'ok',
        text: 'تم تصدير النسخة الاحتياطية الكاملة (JSON) بنجاح.',
      });
    } catch {
      setBackupFeedback({
        type: 'err',
        text: 'تعذر تصدير النسخة الاحتياطية في هذا المتصفح.',
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1_500_000) {
      setBackupFeedback({
        type: 'err',
        text: 'حجم الملف يتجاوز 1.5 ميجابايت ولا يمكن استيراده.',
      });
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseValidatedBackupJson(text);
      if (!parsed.ok) {
        setBackupFeedback({ type: 'err', text: parsed.errorAr });
        return;
      }
      onRestoreBackup(parsed.tables);
      setBackupFeedback({
        type: 'ok',
        text: `تمت استعادة النسخة الاحتياطية بنجاح (${parsed.tables.forecastRecords.length} توقع، ${parsed.tables.priceAlerts.length} تنبيه).`,
      });
    } catch {
      setBackupFeedback({
        type: 'err',
        text: 'تعذر قراءة الملف المختار.',
      });
    }
  };

  const renderSwitch = (
    checked: boolean,
    label: string,
    onChange: (next: boolean) => void
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
        checked
          ? 'bg-[#D4AF37] border-[#D4AF37]'
          : 'bg-[#E5DEC9] dark:bg-[#25252D] border-[#C9BE9E] dark:border-[#32323D]'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-[#09090B] transition-transform ${
          checked ? '-translate-x-1' : '-translate-x-6'
        }`}
      />
    </button>
  );

  const renderSemanticIcon = (id: string) => {
    switch (id) {
      case 'bullish':
        return <ArrowUpRight className="w-4 h-4" />;
      case 'bearish':
        return <ArrowDownRight className="w-4 h-4" />;
      case 'neutral':
        return <Minus className="w-4 h-4" />;
      default:
        return <HelpCircle className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Price Settings */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              إعدادات الأسعار ومصادر البيانات
            </h3>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تخصيص العملة، المدينة، نوع السعر المحلي، مصدر الأسعار العالمية، وفترة التحديث.
            </p>
          </div>
        </div>

        <div
          className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              العملة الأساسية للعرض
            </label>
            <select
              value={settings.preferredCurrency}
              onChange={(e) =>
                onUpdateSettings({
                  preferredCurrency: e.target.value as 'USD' | 'YER',
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value="YER">الريال اليمني (YER)</option>
              <option value="USD">الدولار الأمريكي (USD)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              المدينة للسوق المحلي
            </label>
            <select
              value={settings.cityNameAr}
              onChange={(e) => onUpdateSettings({ cityNameAr: e.target.value })}
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value="صنعاء">صنعاء – اليمن (الأساسية)</option>
              <option value="عدن">عدن – اليمن (قابل للتوسع)</option>
              <option value="تعز">تعز – اليمن (قابل للتوسع)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              نوع السعر المحلي المفضل
            </label>
            <select
              value={settings.localPriceMode}
              onChange={(e) =>
                onUpdateSettings({
                  localPriceMode: e.target.value as FullUserSettings['localPriceMode'],
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value="CONFIRMED_OR_ESTIMATED">
                مؤكد من السوق مع تقديري محسوب عند الغياب
              </option>
              <option value="CONFIRMED_ONLY">عرض الأسعار المؤكدة المسجلة فقط</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              مصدر أسعار الذهب العالمية
            </label>
            <select
              value={settings.selectedGoldProvider}
              onChange={(e) =>
                onUpdateSettings({
                  selectedGoldProvider: e.target.value as GoldProviderId,
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.labelAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              فترة التحديث المفضلة
            </label>
            <select
              value={settings.refreshIntervalMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  refreshIntervalMinutes: Number(
                    e.target.value
                  ) as FullUserSettings['refreshIntervalMinutes'],
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value={0}>تحديث يدوي فقط</option>
              <option value={5}>كل 5 دقائق</option>
              <option value={15}>كل 15 دقيقة</option>
              <option value={30}>كل 30 دقيقة</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Analysis Settings & Integrated Risk Management */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              إعدادات التحليل الذكي
            </h3>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تخصيص الأفق التحليلي الافتراضي، درجة حساسية المخاطرة، وتوثيق التوقعات تلقائياً.
            </p>
          </div>
        </div>

        <div
          className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              الإطار التحليلي الافتراضي
            </label>
            <select
              value={settings.defaultAnalysisHorizon}
              onChange={(e) =>
                onUpdateSettings({
                  defaultAnalysisHorizon: e.target
                    .value as FullUserSettings['defaultAnalysisHorizon'],
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value="SHORT">قصير المدى (1H)</option>
              <option value="MEDIUM">متوسط المدى (4H)</option>
              <option value="LONG">المدى العام (1D)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              ملف حساسية المخاطرة
            </label>
            <select
              value={settings.riskProfile}
              onChange={(e) =>
                onUpdateSettings({
                  riskProfile: e.target.value as FullUserSettings['riskProfile'],
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs"
            >
              <option value="CONSERVATIVE">محافظ (تشدد في تأكيد الإشارات)</option>
              <option value="BALANCED">متوازن (الافتراضي)</option>
              <option value="DYNAMIC">ديناميكي (متابعة أسرع للحركة)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 pt-4 sm:pt-5">
            <div>
              <p className="text-xs font-semibold text-[#141416] dark:text-[#F4F2ED]">
                حفظ التوقعات تلقائياً
              </p>
              <p className="text-[11px] text-[#5D5A52] dark:text-[#A5A29B]">
                توثيق التوقع فوراً في السجل غير القابل للتعديل
              </p>
            </div>
            {renderSwitch(
              settings.autoRecordForecasts,
              'حفظ التوقعات تلقائياً',
              (next) => onUpdateSettings({ autoRecordForecasts: next })
            )}
          </div>
        </div>
      </div>

      {/* Risk Management Calculator Panel */}
      <RiskManagementPanel defaultEntryPriceUsd={currentXauUsd} compact={compact} />

      {/* 3. Alerts Settings */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
              إعدادات التنبيهات
            </h3>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تفعيل أو إيقاف التنبيهات والتحكم بالصوت والاهتزاز.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027] border-t border-[#EFE9DC] dark:border-[#202027]">
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                تفعيل نظام التنبيهات العام
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                تفعيل أو إيقاف جميع تنبيهات الأسعار والتحليل والتقويم مؤقتاً.
              </p>
            </div>
            {renderSwitch(
              settings.alertsMasterEnabled,
              'تفعيل التنبيهات',
              (next) => onUpdateSettings({ alertsMasterEnabled: next })
            )}
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                صوت التنبيهات
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                إصدار نغمة تنبيه واضحة عند تحقق الشرط.
              </p>
            </div>
            {renderSwitch(
              settings.alertsSoundEnabled,
              'صوت التنبيهات',
              (next) => onUpdateSettings({ alertsSoundEnabled: next })
            )}
          </div>
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                الاهتزاز (Vibration)
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                تفعيل الاهتزاز على أجهزة أندرويد عند صدور تنبيه مهم.
              </p>
            </div>
            {renderSwitch(
              settings.alertsVibrationEnabled,
              'الاهتزاز',
              (next) => onUpdateSettings({ alertsVibrationEnabled: next })
            )}
          </div>
        </div>
      </div>

      {/* 4. Display Settings (Theme, Font Size, Chart Style) */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              {isDarkTheme ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                إعدادات العرض والمظهر
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {isDarkTheme
                  ? 'الوضع الداكن بالأسود الفخم والذهبي المعدني مفعّل حالياً.'
                  : 'الوضع الفاتح العاجي والذهبي مفعّل حالياً.'}
              </p>
            </div>
          </div>
          {renderSwitch(isDarkTheme, 'تبديل الوضع الداكن والفاتح', onToggleTheme)}
        </div>

        <div
          className={`grid gap-4 pt-4 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              حجم الخط
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'SMALL', label: 'مضغوط' },
                  { id: 'MEDIUM', label: 'قياسي' },
                  { id: 'LARGE', label: 'كبير' },
                ] as Array<{ id: FullUserSettings['fontSizeScale']; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fontSizeScale: opt.id })}
                  className={`h-10 rounded-xl border text-xs font-semibold cursor-pointer ${
                    settings.fontSizeScale === opt.id
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B]'
                      : 'border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]">
              شكل الرسوم البيانية الافتراضي
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'CANDLE', label: 'شموع يابانية' },
                  { id: 'LINE', label: 'خطي' },
                  { id: 'BAR', label: 'أعمدة' },
                ] as Array<{ id: FullUserSettings['defaultChartStyle']; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ defaultChartStyle: opt.id })}
                  className={`h-10 rounded-xl border text-xs font-semibold cursor-pointer ${
                    settings.defaultChartStyle === opt.id
                      ? 'bg-[#D4AF37] border-[#D4AF37] text-[#09090B]'
                      : 'border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Privacy, Offline Mode, Room Local Data, Forecast Archive & Backup */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
                الخصوصية، البيانات المحلية، والنسخ الاحتياطي
              </h3>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                تُحفظ جميع بياناتك وإعداداتك وتنبيهاتك وسجل توقعاتك محلياً على جهازك فقط.
              </p>
            </div>
          </div>
        </div>

        {/* Manual Offline Mode Switch */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CloudOff className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED]">
                وضع العمل بدون إنترنت (Offline Mode)
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                {snapshot.isEffectivelyOffline
                  ? 'نشط — يعرض التطبيق آخر البيانات المخزنة محلياً.'
                  : 'متصل — يتحول تلقائياً لوضع عدم الاتصال عند انقطاع الإنترنت.'}
              </p>
            </div>
          </div>
          {renderSwitch(
            settings.manualOfflineMode,
            'تفعيل وضع عدم الاتصال',
            (next) => onUpdateSettings({ manualOfflineMode: next })
          )}
        </div>

        {/* Room Table Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-3 border-t border-[#EFE9DC] dark:border-[#202027]">
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">الأسعار المحفوظة</span>
            <p className="mt-1 text-base font-bold tabular-nums">
              {snapshot.tables.savedPrices.length}
            </p>
          </div>
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">النقاط التاريخية</span>
            <p className="mt-1 text-base font-bold tabular-nums">
              {snapshot.tables.historicalPrices.length}
            </p>
          </div>
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">سجل التوقعات (الموثق)</span>
            <p className="mt-1 text-base font-bold tabular-nums">
              {snapshot.tables.forecastRecords.length}
            </p>
          </div>
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">التنبيهات</span>
            <p className="mt-1 text-base font-bold tabular-nums">
              {snapshot.tables.priceAlerts.length}
            </p>
          </div>
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">قائمة المتابعة</span>
            <p className="mt-1 text-base font-bold tabular-nums">
              {snapshot.tables.watchlistItems.length}
            </p>
          </div>
          <div>
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">آخر تحديث محفوظ</span>
            <p className="mt-1 text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37]">
              {formatArabicTimestamp(snapshot.lastUpdatedAtMillis)}
            </p>
          </div>
        </div>

        {/* Backup / Restore / Data Actions */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير نسخة احتياطية (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد نسخة احتياطية</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={onOpenForecastHistory}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>استعراض سجل التوقعات</span>
          </button>

          <button
            type="button"
            onClick={onOpenRecordQuote}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A20] cursor-pointer"
          >
            تسجيل سعر مرجعي
          </button>

          <button
            type="button"
            onClick={() => onClearLocalCache(true)}
            className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#92620A] dark:text-[#EAB308] hover:bg-[#FAF8F4] dark:hover:bg-[#1B1B22] cursor-pointer"
          >
            مسح الكاش مع إبقاء سجل التوقعات
          </button>

          {!confirmFullReset ? (
            <button
              type="button"
              onClick={() => setConfirmFullReset(true)}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#B91C1C] dark:text-[#EF4444] hover:bg-[#FAF8F4] dark:hover:bg-[#1B1B22] flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف جميع البيانات المحلية</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearLocalCache(false);
                  setConfirmFullReset(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#B91C1C] text-white cursor-pointer"
              >
                تأكيد الحذف الكامل
              </button>
              <button
                type="button"
                onClick={() => setConfirmFullReset(false)}
                className="px-3 py-2 text-xs rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>

        {backupFeedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
              backupFeedback.type === 'ok'
                ? 'border-[#22C55E]/35 bg-[#22C55E]/10 text-[#15803D] dark:text-[#4ADE80]'
                : 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#F87171]'
            }`}
          >
            {backupFeedback.text}
          </div>
        )}
      </div>

      {/* Semantic Color Legend */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6">
        <h3 className="text-base font-semibold text-[#141416] dark:text-[#F4F2ED]">
          نظام الألوان الدلالية المعتمد
        </h3>
        <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
          تُعرض الحالات الدلالية دائماً مع نص وأيقونة واضحة دون الاعتماد على اللون وحده.
        </p>

        <div
          className={`mt-5 grid gap-4 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {SEMANTIC_COLOR_SYSTEM.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3.5 py-3 border-t border-[#ECE6D8] dark:border-[#222229]"
            >
              <div
                className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white dark:text-[#09090B] ${item.swatchClass}`}
              >
                {renderSemanticIcon(item.id)}
              </div>
              <div className="min-w-0">
                <p className={`text-sm font-semibold ${item.textClass}`}>
                  {item.labelAr}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
                  {item.usageAr}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

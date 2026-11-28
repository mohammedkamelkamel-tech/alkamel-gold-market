import React, { useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { computeRiskPlan } from '../domain/stageSevenEngine';
import { formatNumeric } from '../domain/marketEngine';

interface RiskManagementPanelProps {
  defaultEntryPriceUsd: number | null;
  compact?: boolean;
}

export const RiskManagementPanel: React.FC<RiskManagementPanelProps> = ({
  defaultEntryPriceUsd,
  compact = false,
}) => {
  const initialEntry = defaultEntryPriceUsd && defaultEntryPriceUsd > 0 ? defaultEntryPriceUsd : 0;
  const [direction, setDirection] = useState<'BULLISH' | 'BEARISH'>('BULLISH');
  const [capitalUsd, setCapitalUsd] = useState<string>('10000');
  const [riskPct, setRiskPct] = useState<string>('1.5');
  const [entryInput, setEntryInput] = useState<string>(
    initialEntry > 0 ? initialEntry.toFixed(2) : ''
  );
  const [stopInput, setStopInput] = useState<string>(
    initialEntry > 0 ? (initialEntry * 0.988).toFixed(2) : ''
  );
  const [targetInput, setTargetInput] = useState<string>(
    initialEntry > 0 ? (initialEntry * 1.024).toFixed(2) : ''
  );

  const plan = useMemo(
    () =>
      computeRiskPlan({
        accountCapitalUsd: Number(capitalUsd),
        riskPercentPerScenario: Number(riskPct),
        direction,
        entryPriceUsd: Number(entryInput),
        stopLossPriceUsd: Number(stopInput),
        takeProfitPriceUsd: Number(targetInput),
      }),
    [capitalUsd, riskPct, direction, entryInput, stopInput, targetInput]
  );

  const riskColor =
    plan.riskLevel === 'LOW'
      ? 'text-[#15803D] dark:text-[#22C55E]'
      : plan.riskLevel === 'HIGH'
      ? 'text-[#B91C1C] dark:text-[#EF4444]'
      : 'text-[#92620A] dark:text-[#EAB308]';

  return (
    <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            أدوات إدارة المخاطر التحليلية
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
            حساب مستوى المخاطرة ونسبة المخاطرة إلى العائد (R:R) والهدف الافتراضي ووقف الخسارة الافتراضي لأغراض التخطيط التحليلي فقط.
          </p>
        </div>
      </div>

      {/* Direction Selector */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-[#5D5A52] dark:text-[#A5A29B]">نوع السيناريو الافتراضي:</span>
        <button
          type="button"
          onClick={() => setDirection('BULLISH')}
          className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
            direction === 'BULLISH'
              ? 'border-[#15803D] bg-[#22C55E]/10 text-[#15803D] dark:text-[#22C55E] font-semibold'
              : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
          }`}
        >
          سيناريو صاعد
        </button>
        <button
          type="button"
          onClick={() => setDirection('BEARISH')}
          className={`px-3 py-1.5 rounded-lg border cursor-pointer ${
            direction === 'BEARISH'
              ? 'border-[#B91C1C] bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#EF4444] font-semibold'
              : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
          }`}
        >
          سيناريو هابط
        </button>
      </div>

      {/* Inputs */}
      <div
        className={`grid gap-3 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
        }`}
      >
        <div className="space-y-1">
          <label className="block text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            رأس المال الافتراضي ($)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={capitalUsd}
            onChange={(e) => setCapitalUsd(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            نسبة المخاطرة (%)
          </label>
          <input
            type="number"
            min="0.1"
            max="100"
            step="0.1"
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            سعر الدخول الافتراضي ($)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={entryInput}
            onChange={(e) => setEntryInput(e.target.value)}
            placeholder="مثال: 3650"
            className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            وقف الخسارة الافتراضي ($)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={stopInput}
            onChange={(e) => setStopInput(e.target.value)}
            placeholder="مثال: 3610"
            className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs tabular-nums"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs text-[#5D5A52] dark:text-[#A5A29B]">
            الهدف الافتراضي ($)
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            placeholder="مثال: 3730"
            className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs tabular-nums"
          />
        </div>
      </div>

      {/* Results */}
      {plan.valid ? (
        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-3">
          <div
            className={`grid gap-3 ${
              compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">مستوى المخاطرة</p>
              <p className={`mt-1 text-base font-bold ${riskColor}`}>
                {plan.riskLevelLabelAr}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نسبة المخاطرة إلى العائد</p>
              <p className="mt-1 text-base font-bold tabular-nums text-[#9A7418] dark:text-[#F3D06B]">
                1 : {plan.riskRewardRatio?.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">مسافة الوقف / المخاطرة</p>
              <p className="mt-1 text-sm font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
                ${formatNumeric(plan.stopDistanceUsd, 2)} ({plan.stopDistancePercent?.toFixed(2)}%)
                {plan.riskAmountUsd !== null ? ` · -$${formatNumeric(plan.riskAmountUsd, 0)}` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">مسافة الهدف / العائد</p>
              <p className="mt-1 text-sm font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
                ${formatNumeric(plan.targetDistanceUsd, 2)} ({plan.targetDistancePercent?.toFixed(2)}%)
                {plan.potentialRewardUsd !== null
                  ? ` · +$${formatNumeric(plan.potentialRewardUsd, 0)}`
                  : ''}
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#3F3D37] dark:text-[#D4D2CB]">
            {plan.explanationAr}
          </p>
        </div>
      ) : (
        <p className="text-xs text-[#92620A] dark:text-[#EAB308]">{plan.errorAr}</p>
      )}

      {/* Mandatory Risk Warnings & Non-Execution Disclosure */}
      <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027] space-y-2 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[#92620A] dark:text-[#EAB308] shrink-0 mt-0.5" />
          <p>
            <strong className="text-[#141416] dark:text-[#F4F2ED]">تحذير وقت الأخبار القوية:</strong>{' '}
            ترتفع التذبذبات والانزلاقات السعرية بشدة قبل وبعد صدور بيانات التضخم والفائدة والوظائف والأحداث الجيوسياسية المفاجئة.
          </p>
        </div>
        <p>
          • <strong className="text-[#141416] dark:text-[#F4F2ED]">التوقع ليس ضماناً:</strong> جميع التحليلات والأهداف ووقف الخسارة الافتراضية احتمالية وتعليمية ولا تمثل ضماناً لأي نتيجة مستقبلية.
        </p>
        <p>
          • <strong className="text-[#141416] dark:text-[#F4F2ED]">لا يوجد أي تنفيذ تلقائي للصفقات:</strong> تطبيق «الكامل – بورصة الذهب» أداة متابعة وتحليل فقط ولا يرتبط بأي وسيط ولا ينفذ أي أوامر شراء أو بيع تلقائياً.
        </p>
      </div>
    </div>
  );
};

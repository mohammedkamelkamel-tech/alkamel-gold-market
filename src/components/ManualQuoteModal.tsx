import React, { useState } from 'react';
import { X } from 'lucide-react';
import { KARAT_OPTIONS, type KaratValue } from '../domain/marketEngine';
import type { ManualQuoteInput } from '../services/localCacheStore';

interface ManualQuoteModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: ManualQuoteInput) => void;
}

export const ManualQuoteModal: React.FC<ManualQuoteModalProps> = ({
  open,
  onClose,
  onSave,
}) => {
  const [globalOunce, setGlobalOunce] = useState('');
  const [usdToYer, setUsdToYer] = useState('');
  const [selectedKarat, setSelectedKarat] = useState<KaratValue>(21);
  const [localBuy, setLocalBuy] = useState('');
  const [localSell, setLocalSell] = useState('');
  const [sourceLabel, setSourceLabel] = useState('إدخال مرجعي مباشر');
  const [isConfirmed, setIsConfirmed] = useState(true);

  if (!open) return null;

  const parsePositive = (val: string): number | null => {
    const n = Number(val.trim());
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const parsedGlobal = parsePositive(globalOunce);
  const parsedFx = parsePositive(usdToYer);
  const parsedBuy = parsePositive(localBuy);
  const parsedSell = parsePositive(localSell);

  const canSubmit =
    parsedGlobal !== null ||
    parsedFx !== null ||
    parsedBuy !== null ||
    parsedSell !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSave({
      globalOunceUsd: parsedGlobal,
      usdToYerRate: parsedFx,
      localKarat: parsedBuy !== null || parsedSell !== null ? selectedKarat : null,
      localBuyYer: parsedBuy,
      localSellYer: parsedSell,
      isConfirmed,
      sourceLabel: sourceLabel.trim() || 'إدخال مرجعي مباشر',
    });
    setGlobalOunce('');
    setUsdToYer('');
    setLocalBuy('');
    setLocalSell('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تسجيل أسعار فعلية في قاعدة البيانات المحلية"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2DACA] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#111114] text-[#141416] dark:text-[#F4F2ED] shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DACA] dark:border-[#222229] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">تسجيل أسعار فعلية في الكاش المحلي</h2>
            <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              تُحفظ القيم محلياً (Room / Cache) لحساب حالة السوق وتشغيل حاسبة الذهب بدون إنترنت.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#5D5A52] dark:text-[#A5A29B] hover:bg-[#EFE9DC] dark:hover:bg-[#1B1B22] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                سعر الأونصة العالمية (USD)
              </span>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={globalOunce}
                onChange={(e) => setGlobalOunce(e.target.value)}
                placeholder="مثال: السعر الفعلي للأونصة"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-white dark:bg-[#0B0B0E] text-sm text-left tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                سعر صرف الدولار – صنعاء (YER)
              </span>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={usdToYer}
                onChange={(e) => setUsdToYer(e.target.value)}
                placeholder="سعر الصرف الفعلي"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-white dark:bg-[#0B0B0E] text-sm text-left tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <span className="text-xs font-semibold text-[#9A7418] dark:text-[#D4AF37]">
              العيار المحلي المسجل في صنعاء (للغرام الواحد)
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {KARAT_OPTIONS.map((k) => {
                const selected = selectedKarat === k.karat;
                return (
                  <button
                    key={k.karat}
                    type="button"
                    onClick={() => setSelectedKarat(k.karat)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#D4AF37] text-[#09090B] border-[#D4AF37]'
                        : 'bg-white dark:bg-[#0B0B0E] text-[#2C2B28] dark:text-[#D4D2CB] border-[#D8CEB8] dark:border-[#2A2A34]'
                    }`}
                  >
                    {k.karat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                سعر شراء الغرام – عيار {selectedKarat} (YER)
              </span>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={localBuy}
                onChange={(e) => setLocalBuy(e.target.value)}
                placeholder="الشراء بالريال"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-white dark:bg-[#0B0B0E] text-sm text-left tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
                سعر بيع الغرام – عيار {selectedKarat} (YER)
              </span>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={localSell}
                onChange={(e) => setLocalSell(e.target.value)}
                placeholder="البيع بالريال"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-white dark:bg-[#0B0B0E] text-sm text-left tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#5D5A52] dark:text-[#A5A29B]">
              مصدر التسعيرة
            </span>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-white dark:bg-[#0B0B0E] text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </label>

          <div className="pt-2 flex items-center justify-between gap-4 border-t border-[#E2DACA] dark:border-[#222229]">
            <div>
              <p className="text-sm font-semibold">
                {isConfirmed ? 'سعر مؤكد (مباشر)' : 'سعر تقديري'}
              </p>
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                يظهر التصنيف بوضوح في نتائج حاسبة الذهب وبطاقات الصفحة الرئيسية.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isConfirmed}
              onClick={() => setIsConfirmed((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                isConfirmed ? 'bg-[#D4AF37]' : 'bg-[#D8CEB8] dark:bg-[#2A2A34]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-[#09090B] transition-transform ${
                  isConfirmed ? '-translate-x-1' : '-translate-x-6'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              حفظ في قاعدة البيانات المحلية
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

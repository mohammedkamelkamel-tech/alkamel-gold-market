import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlaskConical,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { CachedMarketSnapshot } from '../services/localCacheStore';
import {
  fetchMarketCandles,
  loadCachedCandles,
  type CandlesPayload,
  type ChartRangeId,
  type ChartTimeframeId,
} from '../services/marketApiClient';
import {
  runStrategyBacktest,
  type BacktestConfig,
  type BacktestDirectionFilter,
  type BacktestStrategyId,
} from '../domain/stageSevenEngine';
import { formatArabicTimestamp, formatNumeric } from '../domain/marketEngine';
import { OfflineStatusStrip } from './HomeStageTwoView';

interface StrategyBacktestViewProps {
  snapshot: CachedMarketSnapshot;
  compact: boolean;
  onToggleManualOffline: (enabled: boolean) => void;
}

const STRATEGY_OPTIONS: Array<{ id: BacktestStrategyId; labelAr: string }> = [
  { id: 'EMA_CROSS', labelAr: 'تقاطع المتوسطات (EMA 20 / 50)' },
  { id: 'RSI_REVERSAL', labelAr: 'ارتداد التشبع (RSI 14)' },
  { id: 'MACD_MOMENTUM', labelAr: 'زخم وتقاطع MACD' },
  { id: 'BOLLINGER_REVERSION', labelAr: 'ارتداد حدود بولينجر باندز' },
  { id: 'COMBINED_CONFLUENCE', labelAr: 'توافق متعدد المؤشرات (EMA + RSI + MACD)' },
];

const TIMEFRAME_OPTIONS: Array<{ id: ChartTimeframeId; labelAr: string }> = [
  { id: '1H', labelAr: 'ساعة (1H)' },
  { id: '4H', labelAr: '4 ساعات (4H)' },
  { id: '1D', labelAr: 'يومي (1D)' },
  { id: '1W', labelAr: 'أسبوعي (1W)' },
];

const RANGE_OPTIONS: Array<{ id: ChartRangeId; labelAr: string }> = [
  { id: '1m', labelAr: 'شهر' },
  { id: '3m', labelAr: '3 أشهر' },
  { id: '6m', labelAr: '6 أشهر' },
  { id: '1y', labelAr: 'سنة كاملة' },
];

const EquityCurveSvg: React.FC<{ curve: number[] }> = ({ curve }) => {
  if (curve.length < 2) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-[#5D5A52] dark:text-[#A5A29B]">
        لا توجد صفقات افتراضية كافية لرسم منحنى الأداء التاريخي.
      </div>
    );
  }
  const width = 560;
  const height = 140;
  const min = Math.min(...curve);
  const max = Math.max(...curve);
  const span = max - min || 1;
  const positive = curve[curve.length - 1] >= curve[0];
  const points = curve
    .map((val, idx) => {
      const x = (idx / (curve.length - 1)) * width;
      const y = height - 12 - ((val - min) / span) * (height - 24);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const baselineY = height - 12 - ((100 - min) / span) * (height - 24);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-36 overflow-visible"
      aria-label="منحنى الأداء التاريخي للاختبار"
    >
      <line
        x1={0}
        y1={baselineY}
        x2={width}
        y2={baselineY}
        stroke="#71717A"
        strokeOpacity="0.35"
        strokeDasharray="4 4"
      />
      <polyline
        fill="none"
        stroke={positive ? '#22C55E' : '#EF4444'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

export const StrategyBacktestView: React.FC<StrategyBacktestViewProps> = ({
  snapshot,
  compact,
  onToggleManualOffline,
}) => {
  const [timeframe, setTimeframe] = useState<ChartTimeframeId>('1D');
  const [range, setRange] = useState<ChartRangeId>('1y');
  const [config, setConfig] = useState<BacktestConfig>({
    strategy: 'EMA_CROSS',
    directionFilter: 'ALL',
    useEmaFilter: true,
    useRsiFilter: true,
    useMacdFilter: true,
    useBollingerFilter: false,
    stopAtrMultiplier: 1.5,
    rewardRiskRatio: 2.0,
    maxHoldingBars: 12,
  });

  const [candlesPayload, setCandlesPayload] = useState<CandlesPayload | null>(() =>
    loadCachedCandles('1D', '1y')
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorAr, setErrorAr] = useState<string | null>(null);

  const loadHistoricalData = useCallback(
    async (tf: ChartTimeframeId, rg: ChartRangeId, forceLive: boolean) => {
      const cached = loadCachedCandles(tf, rg);
      if (cached) setCandlesPayload(cached);

      if (snapshot.isEffectivelyOffline) {
        setErrorAr(
          cached
            ? 'وضع عدم الاتصال نشط — يُجرى الاختبار على الشموع التاريخية المحفوظة محلياً.'
            : 'وضع عدم الاتصال نشط ولا توجد شموع تاريخية مخزنة لهذه الفترة.'
        );
        return;
      }

      if (!forceLive && cached && Date.now() - cached.fetchedAtMillis < 10 * 60 * 1000) {
        setErrorAr(null);
        return;
      }

      setIsLoading(true);
      setErrorAr(null);
      try {
        const res = await fetchMarketCandles(tf, rg);
        if (res.ok) {
          setCandlesPayload(res.data);
        } else {
          setErrorAr(res.errorAr);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [snapshot.isEffectivelyOffline]
  );

  useEffect(() => {
    loadHistoricalData(timeframe, range, false);
  }, [timeframe, range, loadHistoricalData]);

  const report = useMemo(
    () => runStrategyBacktest(candlesPayload?.candles ?? [], config),
    [candlesPayload, config]
  );

  return (
    <div className="space-y-6">
      <OfflineStatusStrip
        snapshot={snapshot}
        onToggleManualOffline={onToggleManualOffline}
      />

      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
                اختبار الاستراتيجيات التاريخي (Backtesting)
              </h2>
              <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
                اختبر الاستراتيجيات والمؤشرات على الشموع التاريخية الحقيقية للذهب (XAU/USD) مع منع كامل لانحياز المستقبل (No Lookahead Bias) — نتائج افتراضية تحليلية فقط.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadHistoricalData(timeframe, range, true)}
            disabled={isLoading || snapshot.isEffectivelyOffline}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{isLoading ? 'جارٍ تحميل الشموع...' : 'تحديث وتشغيل الاختبار'}</span>
          </button>
        </div>

        {/* Lookahead Bias Protection Notice */}
        <div className="rounded-xl border border-[#D4AF37]/35 bg-[#F5ECDA]/45 dark:bg-[#2A2311]/45 px-4 py-3 flex items-start gap-2.5 text-xs text-[#5D5A52] dark:text-[#E5DFD0]">
          <ShieldCheck className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37] shrink-0 mt-0.5" />
          <span>{report.lookaheadGuardNoteAr}</span>
        </div>

        {/* Strategy Configuration Grid */}
        <div
          className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          <div className="space-y-1.5">
            <label
              htmlFor="bt-strategy"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              الاستراتيجية
            </label>
            <select
              id="bt-strategy"
              value={config.strategy}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  strategy: e.target.value as BacktestStrategyId,
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs text-[#141416] dark:text-[#F4F2ED]"
            >
              {STRATEGY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bt-timeframe"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              الإطار الزمني
            </label>
            <select
              id="bt-timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as ChartTimeframeId)}
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs text-[#141416] dark:text-[#F4F2ED]"
            >
              {TIMEFRAME_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bt-range"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              الفترة التاريخية
            </label>
            <select
              id="bt-range"
              value={range}
              onChange={(e) => setRange(e.target.value as ChartRangeId)}
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs text-[#141416] dark:text-[#F4F2ED]"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bt-rr"
              className="block text-xs font-semibold text-[#3F3D37] dark:text-[#D4D2CB]"
            >
              نسبة العائد إلى المخاطرة (R:R)
            </label>
            <select
              id="bt-rr"
              value={config.rewardRiskRatio}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  rewardRiskRatio: Number(e.target.value),
                }))
              }
              className="w-full h-10 px-3 rounded-xl border border-[#D8CEB8] dark:border-[#2A2A34] bg-[#FAF8F4] dark:bg-[#0E0E11] text-xs text-[#141416] dark:text-[#F4F2ED]"
            >
              <option value={1.5}>1 : 1.5</option>
              <option value={2.0}>1 : 2.0</option>
              <option value={2.5}>1 : 2.5</option>
              <option value={3.0}>1 : 3.0</option>
            </select>
          </div>
        </div>

        {/* Direction Filter & Indicator Toggles */}
        <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#202027] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#5D5A52] dark:text-[#A5A29B] ml-1">اختبار الاتجاه:</span>
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'BULLISH', label: 'صعود فقط' },
                { id: 'BEARISH', label: 'هبوط فقط' },
                { id: 'SIDEWAYS', label: 'جانبي (Range)' },
              ] as Array<{ id: BacktestDirectionFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, directionFilter: opt.id }))
                }
                className={`px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  config.directionFilter === opt.id
                    ? 'border-[#D4AF37] bg-[#F5ECDA]/70 dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                    : 'border-[#E2DACA] dark:border-[#25252D] text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#5D5A52] dark:text-[#A5A29B]">المؤشرات:</span>
            {(
              [
                { key: 'useEmaFilter', label: 'EMA' },
                { key: 'useRsiFilter', label: 'RSI' },
                { key: 'useMacdFilter', label: 'MACD' },
                { key: 'useBollingerFilter', label: 'Bollinger' },
              ] as Array<{ key: keyof BacktestConfig; label: string }>
            ).map((ind) => {
              const checked = Boolean(config[ind.key]);
              return (
                <button
                  key={ind.key}
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({ ...prev, [ind.key]: !checked }))
                  }
                  className={`px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                    checked
                      ? 'border-[#D4AF37] text-[#9A7418] dark:text-[#F3D06B] font-semibold'
                      : 'border-[#E2DACA] dark:border-[#25252D] text-[#71717A]'
                  }`}
                >
                  {ind.label}
                </button>
              );
            })}
          </div>
        </div>

        {errorAr && (
          <div className="rounded-xl border border-[#EAB308]/40 bg-[#EAB308]/10 px-4 py-2.5 text-xs text-[#92620A] dark:text-[#FACC15]">
            {errorAr}
          </div>
        )}
      </div>

      {/* Results Metrics & Equity Curve */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
            ملخص نتائج الاختبار التاريخي ({report.candlesCount} شمعة حقيقية)
          </h3>
          {candlesPayload && (
            <span className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">
              المصدر: {candlesPayload.sourceNameAr}
            </span>
          )}
        </div>

        <div
          className={`grid gap-4 pt-3 border-t border-[#EFE9DC] dark:border-[#202027] ${
            compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
          }`}
        >
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">الصفقات الافتراضية</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {report.totalTrades}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نسبة النجاح</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#15803D] dark:text-[#22C55E]">
              {report.winRatePercent !== null ? `${report.winRatePercent.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نسبة الخطأ</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#B91C1C] dark:text-[#EF4444]">
              {report.lossRatePercent !== null ? `${report.lossRatePercent.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">العائد التراكمي الافتراضي</p>
            <p
              className={`mt-1 text-xl font-bold tabular-nums ${
                report.cumulativeReturnPercent >= 0
                  ? 'text-[#15803D] dark:text-[#22C55E]'
                  : 'text-[#B91C1C] dark:text-[#EF4444]'
              }`}
            >
              {report.cumulativeReturnPercent >= 0 ? '+' : ''}
              {report.cumulativeReturnPercent.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">أقصى تراجع (Drawdown)</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#92620A] dark:text-[#EAB308]">
              -{report.maxDrawdownPercent.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B]">نجاح / خطأ / محايد</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-[#141416] dark:text-[#F4F2ED]">
              {report.winCount} / {report.lossCount} / {report.neutralCount}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFE9DC] dark:border-[#202027]">
          <p className="text-xs font-semibold text-[#5D5A52] dark:text-[#A5A29B] mb-2">
            منحنى الأداء التاريخي التراكمي (الأساس = 100)
          </p>
          <EquityCurveSvg curve={report.equityCurve} />
        </div>
      </div>

      {/* Historical Virtual Trade Log */}
      <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold text-[#141416] dark:text-[#F4F2ED]">
          سجل الصفقات الافتراضية التاريخية ({report.trades.length})
        </h3>
        {report.trades.length === 0 ? (
          <p className="py-6 text-xs text-center text-[#5D5A52] dark:text-[#A5A29B] border-t border-[#EFE9DC] dark:border-[#202027]">
            لم تتحقق شروط الاستراتيجية المختارة في الشموع المتاحة حالياً. جرّب إطاراً زمنياً أو استراتيجية أخرى.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-[#EFE9DC] dark:border-[#202027]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[#EFE9DC] dark:border-[#202027] text-[#5D5A52] dark:text-[#A5A29B]">
                  <th className="py-2.5 px-2 font-semibold">#</th>
                  <th className="py-2.5 px-2 font-semibold">الاتجاه</th>
                  <th className="py-2.5 px-2 font-semibold">الدخول (الشمعة التالية)</th>
                  <th className="py-2.5 px-2 font-semibold">الخروج</th>
                  <th className="py-2.5 px-2 font-semibold">العائد</th>
                  <th className="py-2.5 px-2 font-semibold">النتيجة والسبب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
                {report.trades
                  .slice()
                  .reverse()
                  .slice(0, 30)
                  .map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-2 tabular-nums text-[#71717A]">{t.id}</td>
                      <td className="py-2.5 px-2 font-semibold">
                        {t.side === 'BULLISH'
                          ? 'صعود'
                          : t.side === 'BEARISH'
                          ? 'هبوط'
                          : 'جانبي'}
                      </td>
                      <td className="py-2.5 px-2 tabular-nums">
                        ${formatNumeric(t.entryPrice, 2)}
                        <div className="text-[11px] text-[#71717A]">
                          {formatArabicTimestamp(t.entryTimestampMillis)}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 tabular-nums">
                        ${formatNumeric(t.exitPrice, 2)}
                      </td>
                      <td
                        className={`py-2.5 px-2 font-bold tabular-nums ${
                          t.returnPercent >= 0
                            ? 'text-[#15803D] dark:text-[#22C55E]'
                            : 'text-[#B91C1C] dark:text-[#EF4444]'
                        }`}
                      >
                        {t.returnPercent >= 0 ? '+' : ''}
                        {t.returnPercent.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`font-semibold ${
                            t.outcome === 'WIN'
                              ? 'text-[#15803D] dark:text-[#22C55E]'
                              : t.outcome === 'LOSS'
                              ? 'text-[#B91C1C] dark:text-[#EF4444]'
                              : 'text-[#92620A] dark:text-[#EAB308]'
                          }`}
                        >
                          {t.outcome === 'WIN'
                            ? 'ناجحة'
                            : t.outcome === 'LOSS'
                            ? 'خاسرة'
                            : 'محايدة'}
                        </span>
                        <span className="text-[#5D5A52] dark:text-[#A5A29B]">
                          {' '}
                          · {t.exitReasonAr}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

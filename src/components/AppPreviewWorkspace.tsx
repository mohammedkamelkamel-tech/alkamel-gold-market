import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Menu,
  RefreshCw,
  Smartphone,
  Monitor,
  X,
} from 'lucide-react';
import {
  ALKAMEL_SECTIONS,
  BOTTOM_PRIMARY_SECTIONS,
  NAVIGATION_GROUPS,
  type ActiveRoute,
  type NavigationGroupId,
} from '../data/sections';
import { SectionIcon } from './SectionIcon';
import { AlKamelEmblemSvg } from './AlKamelBrandMark';
import {
  ASSET_KEYS,
  addPriceAlertInDb,
  addWatchlistItemInDb,
  applyForecastEvaluationInDb,
  computeSnapshot,
  createEmptyDatabase,
  deletePriceAlertInDb,
  loadLocalDatabase,
  persistLocalDatabase,
  recordImmutableForecastInDb,
  removeWatchlistItemInDb,
  reorderWatchlistItemInDb,
  togglePriceAlertInDb,
  updateUserSettingsInDb,
  upsertInternationalFxInDb,
  upsertManualQuoteInDb,
  upsertRemoteGlobalGoldInDb,
  type AddWatchlistItemInput,
  type CreatePriceAlertInput,
  type ForecastEvaluationStatus,
  type FullUserSettings,
  type LocalDatabaseTables,
  type ManualQuoteInput,
  type RecordImmutableForecastInput,
} from '../services/localCacheStore';
import {
  DEFAULT_PROVIDERS,
  fetchGlobalGoldQuote,
  fetchInternationalFx,
  fetchProviderAvailability,
  fetchSanaaDirectMarket,
  loadCachedSanaaDirect,
  type GoldProviderId,
  type ProviderAvailability,
  type SanaaDirectMarketPayload,
} from '../services/marketApiClient';
import { HomeStageTwoView } from './HomeStageTwoView';
import { GoldCalculatorView } from './GoldCalculatorView';
import { ManualQuoteModal } from './ManualQuoteModal';
import { GlobalGoldView } from './GlobalGoldView';
import { LocalGoldSanaaView } from './LocalGoldSanaaView';
import { SanaaDirectView } from './SanaaDirectView';
import { GlobalVsLocalComparisonView } from './GlobalVsLocalComparisonView';
import { ChartsStageFourView } from './ChartsStageFourView';
import { TechnicalIndicatorsView } from './TechnicalIndicatorsView';
import { SmartAnalysisView } from './SmartAnalysisView';
import { SupportResistanceView } from './SupportResistanceView';
import { MarketForecastsView } from './MarketForecastsView';
import { EconomicNewsView } from './EconomicNewsView';
import { EconomicCalendarView } from './EconomicCalendarView';
import { AlertsSystemView } from './AlertsSystemView';
import { WatchlistView } from './WatchlistView';
import { ForecastHistoryView } from './ForecastHistoryView';
import { AnalysisAccuracyView } from './AnalysisAccuracyView';
import { StrategyBacktestView } from './StrategyBacktestView';
import { SettingsFullView } from './SettingsFullView';

interface AppPreviewWorkspaceProps {
  isDarkTheme: boolean;
  onToggleTheme: (dark: boolean) => void;
}

const GROUP_ORDER: NavigationGroupId[] = [
  'markets',
  'analysis',
  'intelligence',
  'tools_and_system',
];

export const AppPreviewWorkspace: React.FC<AppPreviewWorkspaceProps> = ({
  isDarkTheme,
  onToggleTheme,
}) => {
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('home');
  const [layoutMode, setLayoutMode] = useState<'desktop' | 'mobile'>('desktop');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [recordModalOpen, setRecordModalOpen] = useState(false);

  const [dbTables, setDbTables] = useState<LocalDatabaseTables>(() =>
    loadLocalDatabase()
  );
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [providers, setProviders] = useState<ProviderAvailability[]>(DEFAULT_PROVIDERS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [sanaaDirect, setSanaaDirect] = useState<SanaaDirectMarketPayload | null>(() =>
    loadCachedSanaaDirect()
  );
  const [isSyncingSanaa, setIsSyncingSanaa] = useState(false);
  const [sanaaSyncError, setSanaaSyncError] = useState<string | null>(null);
  const didRunStartupAutoRefresh = useRef(false);

  useEffect(() => {
    const onOnline = () => setIsBrowserOnline(true);
    const onOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchProviderAvailability().then((list) => {
      if (active) setProviders(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    persistLocalDatabase(dbTables);
  }, [dbTables]);

  const cachedSnapshot = useMemo(
    () => computeSnapshot(dbTables, isBrowserOnline),
    [dbTables, isBrowserOnline]
  );

  const handleSaveManualQuote = (input: ManualQuoteInput) => {
    setDbTables((prev) => upsertManualQuoteInDb(prev, input));
  };

  const handleSelectProvider = (provider: GoldProviderId) => {
    setSyncError(null);
    setDbTables((prev) => ({
      ...prev,
      userSettings: {
        ...prev.userSettings,
        selectedGoldProvider: provider,
      },
    }));
  };

  const handleRefreshSanaaDirect = async (
    overrideGlobalOunce?: number | null,
    overrideSavedFx?: number | null
  ) => {
    if (cachedSnapshot.isEffectivelyOffline) {
      setSanaaSyncError(
        'وضع عدم الاتصال نشط — يعرض قسم صنعاء آخر قراءة تم حفظها محلياً على جهازك.'
      );
      return;
    }

    const globalOunce =
      overrideGlobalOunce ??
      dbTables.savedPrices.find((p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD)
        ?.spotPrice ??
      null;
    const savedFx =
      overrideSavedFx ??
      dbTables.savedPrices.find((p) => p.assetKey === ASSET_KEYS.FX_USD_YER)
        ?.spotPrice ??
      null;

    setIsSyncingSanaa(true);
    setSanaaSyncError(null);
    try {
      const previous = loadCachedSanaaDirect();
      const result = await fetchSanaaDirectMarket(globalOunce, savedFx);
      if (result.ok) {
        const fresh = result.data;
        const freshHasDirect =
          fresh.coinReadings.length > 0 ||
          fresh.karatReadings.some((k) => k.origin === 'DIRECT_LOCAL_SOURCE');
        const prevHasDirect =
          previous !== null &&
          (previous.coinReadings.length > 0 ||
            previous.karatReadings.some(
              (k) => k.origin === 'DIRECT_LOCAL_SOURCE'
            ));

        if (!freshHasDirect && prevHasDirect && previous) {
          setSanaaDirect({
            ...previous,
            overallStatusAr: `تعذر سحب أسعار جديدة حالياً — تُعرض آخر بيانات محفوظة محلياً من ${previous.primarySourceNameAr}`,
            sourceStatuses: fresh.sourceStatuses,
          });
          setSanaaSyncError(
            'تعذر تحديث الأسعار من المصادر حالياً — تُعرض آخر قراءة محفوظة محلياً دون اختلاق أي أرقام.'
          );
        } else {
          setSanaaDirect(fresh);
        }
      } else {
        setSanaaSyncError(result.errorAr);
      }
    } finally {
      setIsSyncingSanaa(false);
    }
  };

  const handleRefreshGlobalMarket = async (
    overrideProvider?: GoldProviderId,
    alsoRefreshSanaa = false
  ) => {
    if (cachedSnapshot.isEffectivelyOffline) {
      setSyncError(
        'وضع عدم الاتصال نشط حالياً. يعرض التطبيق آخر البيانات المحفوظة محلياً دون محاولة الاتصال بالشبكة.'
      );
      return;
    }

    const activeProvider =
      overrideProvider ?? dbTables.userSettings.selectedGoldProvider;

    setIsSyncing(true);
    setSyncError(null);

    let freshOunce: number | null = null;
    try {
      const [goldResult, fxResult] = await Promise.all([
        fetchGlobalGoldQuote(activeProvider),
        fetchInternationalFx(),
      ]);

      if (goldResult.providers) {
        setProviders(goldResult.providers);
      }

      if (goldResult.ok) {
        freshOunce = goldResult.data.ounceUsd;
        setDbTables((prev) => {
          let next = upsertRemoteGlobalGoldInDb(prev, goldResult.data);
          if (fxResult.ok) {
            next = upsertInternationalFxInDb(next, fxResult.data);
          }
          return next;
        });
      } else {
        setSyncError(goldResult.errorAr);
        if (fxResult.ok) {
          setDbTables((prev) => upsertInternationalFxInDb(prev, fxResult.data));
        }
      }
    } finally {
      setIsSyncing(false);
    }

    if (alsoRefreshSanaa) {
      await handleRefreshSanaaDirect(freshOunce);
    }
  };

  const handleRefreshAllMarkets = async () => {
    await handleRefreshGlobalMarket(undefined, true);
  };

  // Smart 15-minute background auto-refresh on app launch (Global + Sana'a)
  useEffect(() => {
    if (didRunStartupAutoRefresh.current || cachedSnapshot.isEffectivelyOffline) {
      return;
    }
    didRunStartupAutoRefresh.current = true;

    const AUTO_REFRESH_MS = 15 * 60 * 1000;
    const now = Date.now();
    const globalRec = dbTables.savedPrices.find(
      (p) => p.assetKey === ASSET_KEYS.GLOBAL_XAU_USD
    );
    const isGlobalStale =
      !globalRec || now - globalRec.updatedAtMillis >= AUTO_REFRESH_MS;

    const cachedSanaa = loadCachedSanaaDirect();
    const hasBoqash =
      cachedSanaa?.sourceStatuses.some((s) => s.sourceUrl.includes('boqash.com')) ??
      false;
    const isSanaaStale =
      !cachedSanaa?.fetchedAtMillis ||
      !hasBoqash ||
      now - cachedSanaa.fetchedAtMillis >= AUTO_REFRESH_MS;

    if (isGlobalStale && isSanaaStale) {
      void handleRefreshAllMarkets();
    } else if (isGlobalStale) {
      void handleRefreshGlobalMarket(undefined, false);
    } else if (isSanaaStale) {
      void handleRefreshSanaaDirect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cachedSnapshot.isEffectivelyOffline]);

  const isAnySyncing = isSyncing || isSyncingSanaa;

  const handleToggleManualOffline = (enabled: boolean) => {
    if (!enabled) setSyncError(null);
    setDbTables((prev) => ({
      ...prev,
      userSettings: {
        ...prev.userSettings,
        manualOfflineMode: enabled,
      },
    }));
  };

  const handleClearLocalCache = (keepForecasts = false) => {
    setDbTables((prev) => ({
      ...createEmptyDatabase(),
      forecastRecords: keepForecasts ? prev.forecastRecords : [],
      userSettings: prev.userSettings,
    }));
  };

  const handleUpdateSettings = (patch: Partial<FullUserSettings>) => {
    if (patch.manualOfflineMode === false) setSyncError(null);
    setDbTables((prev) => updateUserSettingsInDb(prev, patch));
  };

  const handleRestoreBackup = (tables: LocalDatabaseTables) => {
    setDbTables(tables);
  };

  const handleRecordForecast = (input: RecordImmutableForecastInput) => {
    setDbTables((prev) => recordImmutableForecastInDb(prev, input));
  };

  const handleEvaluateForecast = (
    forecastId: number,
    status: ForecastEvaluationStatus,
    evaluatedPrice: number | null,
    noteAr: string
  ) => {
    setDbTables((prev) =>
      applyForecastEvaluationInDb(prev, forecastId, status, evaluatedPrice, noteAr)
    );
  };

  const handleAddAlert = (input: CreatePriceAlertInput) => {
    setDbTables((prev) => addPriceAlertInDb(prev, input));
  };

  const handleToggleAlert = (alertId: number) => {
    setDbTables((prev) => togglePriceAlertInDb(prev, alertId));
  };

  const handleDeleteAlert = (alertId: number) => {
    setDbTables((prev) => deletePriceAlertInDb(prev, alertId));
  };

  const handleAddWatchlistItem = (input: AddWatchlistItemInput) => {
    setDbTables((prev) => addWatchlistItemInDb(prev, input));
  };

  const handleRemoveWatchlistItem = (assetKey: string) => {
    setDbTables((prev) => removeWatchlistItemInDb(prev, assetKey));
  };

  const handleReorderWatchlistItem = (
    assetKey: string,
    direction: 'UP' | 'DOWN'
  ) => {
    setDbTables((prev) => reorderWatchlistItemInDb(prev, assetKey, direction));
  };

  const activeSection =
    activeRoute === 'more_hub' || activeRoute === 'global_vs_local'
      ? null
      : ALKAMEL_SECTIONS.find((s) => s.id === activeRoute) ?? ALKAMEL_SECTIONS[0];

  const isMoreTabSelected =
    activeRoute === 'more_hub' ||
    activeRoute === 'global_vs_local' ||
    (activeSection !== null && !activeSection.isBottomPrimary);

  const handleSelectRoute = (route: ActiveRoute) => {
    setActiveRoute(route);
    setMobileDrawerOpen(false);
  };

  const fontScaleClass =
    dbTables.userSettings.fontSizeScale === 'SMALL'
      ? 'text-[13px]'
      : dbTables.userSettings.fontSizeScale === 'LARGE'
      ? 'text-[16px]'
      : '';

  const renderMoreHubContent = (compact: boolean) => (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#141416] dark:text-[#F4F2ED]">
            جميع أقسام التطبيق
          </h2>
          <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
            دليل منظم للأقسام الـ 18 في «الكامل – بورصة الذهب» وشاشة مقارنة العالمي والمحلي.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleSelectRoute('global_vs_local')}
          className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <SectionIcon id="global_vs_local" className="w-4 h-4" />
          <span>مقارنة العالمي والمحلي</span>
        </button>
      </div>

      <div
        className={`grid gap-6 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'
        }`}
      >
        {GROUP_ORDER.map((groupId) => {
          const group = NAVIGATION_GROUPS[groupId];
          const items = ALKAMEL_SECTIONS.filter((s) => s.group === groupId);

          return (
            <div key={groupId} className="space-y-3">
              <h3 className="text-sm font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                {group.titleAr}
              </h3>
              <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] divide-y divide-[#EFE9DC] dark:divide-[#202027]">
                {items.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleSelectRoute(section.id)}
                    className="w-full min-h-[56px] px-4 py-3.5 flex items-center gap-3.5 text-right hover:bg-[#FAF8F4] dark:hover:bg-[#18181D] transition-colors first:rounded-t-2xl last:rounded-b-2xl cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#D4AF37] flex items-center justify-center shrink-0">
                      <SectionIcon id={section.id} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#141416] dark:text-[#F4F2ED] truncate">
                        {section.order}. {section.titleAr}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5D5A52] dark:text-[#A5A29B] truncate">
                        {section.subtitleAr}
                      </p>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-[#8C877C] dark:text-[#71717A] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderSectionContent = (compact: boolean) => {
    if (activeRoute === 'more_hub') {
      return renderMoreHubContent(compact);
    }

    if (activeRoute === 'global_vs_local') {
      return (
        <GlobalVsLocalComparisonView
          snapshot={cachedSnapshot}
          sanaaDirect={sanaaDirect}
          compact={compact}
          isSyncing={isAnySyncing}
          onRefreshLive={() => handleRefreshAllMarkets()}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (!activeSection) return null;

    if (activeSection.id === 'home') {
      return (
        <HomeStageTwoView
          snapshot={cachedSnapshot}
          compact={compact}
          onNavigateToSection={(target) => handleSelectRoute(target)}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'global_gold') {
      return (
        <GlobalGoldView
          snapshot={cachedSnapshot}
          compact={compact}
          providers={providers}
          selectedProvider={dbTables.userSettings.selectedGoldProvider}
          isSyncing={isAnySyncing}
          syncError={syncError}
          onSelectProvider={(p) => {
            handleSelectProvider(p);
          }}
          onRefreshLive={() => handleRefreshAllMarkets()}
          onOpenComparison={() => handleSelectRoute('global_vs_local')}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'local_gold_sanaa') {
      return (
        <LocalGoldSanaaView
          snapshot={cachedSnapshot}
          compact={compact}
          isSyncing={isAnySyncing}
          onRefreshLive={() => handleRefreshAllMarkets()}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onOpenComparison={() => handleSelectRoute('global_vs_local')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'sanaa_direct') {
      return (
        <SanaaDirectView
          snapshot={cachedSnapshot}
          compact={compact}
          sanaaDirect={sanaaDirect}
          isSyncingSanaa={isSyncingSanaa}
          sanaaSyncError={sanaaSyncError}
          onRefreshSanaaDirect={() => void handleRefreshSanaaDirect()}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'smart_analysis') {
      return (
        <SmartAnalysisView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenSupportResistance={() => handleSelectRoute('support_resistance')}
          onOpenForecasts={() => handleSelectRoute('market_forecasts')}
          onRecordForecast={handleRecordForecast}
          onOpenForecastHistory={() => handleSelectRoute('forecast_history')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'support_resistance') {
      return (
        <SupportResistanceView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenSmartAnalysis={() => handleSelectRoute('smart_analysis')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'market_forecasts') {
      return (
        <MarketForecastsView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onOpenSmartAnalysis={() => handleSelectRoute('smart_analysis')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'charts') {
      return (
        <ChartsStageFourView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenIndicators={() => handleSelectRoute('technical_indicators')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'technical_indicators') {
      return (
        <TechnicalIndicatorsView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenCharts={() => handleSelectRoute('charts')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'news') {
      return (
        <EconomicNewsView
          snapshot={cachedSnapshot}
          compact={compact}
          onAddAlert={handleAddAlert}
          onOpenAlerts={() => handleSelectRoute('alerts')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'economic_calendar') {
      return (
        <EconomicCalendarView
          snapshot={cachedSnapshot}
          compact={compact}
          onScheduleCalendarAlert={handleAddAlert}
          onOpenAlerts={() => handleSelectRoute('alerts')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'alerts') {
      return (
        <AlertsSystemView
          snapshot={cachedSnapshot}
          sanaaDirect={sanaaDirect}
          compact={compact}
          onAddAlert={handleAddAlert}
          onToggleAlert={handleToggleAlert}
          onDeleteAlert={handleDeleteAlert}
          onOpenCalendar={() => handleSelectRoute('economic_calendar')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'watchlist') {
      return (
        <WatchlistView
          snapshot={cachedSnapshot}
          compact={compact}
          onAddWatchlistItem={handleAddWatchlistItem}
          onRemoveWatchlistItem={handleRemoveWatchlistItem}
          onReorderWatchlistItem={handleReorderWatchlistItem}
          onAddAlert={handleAddAlert}
          onOpenAlerts={() => handleSelectRoute('alerts')}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'gold_calculator') {
      return (
        <GoldCalculatorView
          snapshot={cachedSnapshot}
          sanaaDirect={sanaaDirect}
          compact={compact}
          isSyncing={isAnySyncing}
          onRefreshAll={() => void handleRefreshAllMarkets()}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'forecast_history') {
      return (
        <ForecastHistoryView
          snapshot={cachedSnapshot}
          compact={compact}
          onEvaluateForecast={handleEvaluateForecast}
          onOpenSmartAnalysis={() => handleSelectRoute('smart_analysis')}
          onOpenAccuracy={() => handleSelectRoute('analysis_accuracy')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'analysis_accuracy') {
      return (
        <AnalysisAccuracyView
          snapshot={cachedSnapshot}
          compact={compact}
          onOpenForecastHistory={() => handleSelectRoute('forecast_history')}
          onOpenSmartAnalysis={() => handleSelectRoute('smart_analysis')}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'strategy_backtest') {
      return (
        <StrategyBacktestView
          snapshot={cachedSnapshot}
          compact={compact}
          onToggleManualOffline={handleToggleManualOffline}
        />
      );
    }

    if (activeSection.id === 'settings') {
      return (
        <SettingsFullView
          isDarkTheme={isDarkTheme}
          compact={compact}
          snapshot={cachedSnapshot}
          providers={providers}
          onToggleTheme={onToggleTheme}
          onUpdateSettings={handleUpdateSettings}
          onRestoreBackup={handleRestoreBackup}
          onClearLocalCache={handleClearLocalCache}
          onOpenRecordQuote={() => setRecordModalOpen(true)}
          onOpenForecastHistory={() => handleSelectRoute('forecast_history')}
        />
      );
    }

    return null;
  };

  return (
    <div className={`space-y-6 ${fontScaleClass}`}>
      <ManualQuoteModal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        onSave={handleSaveManualQuote}
      />

      {/* Workspace Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2DACA] dark:border-[#202027]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
            التطبيق التفاعلي · النسخة النهائية المتكاملة (المراحل 1–7)
          </h1>
          <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
            جميع الأقسام الـ 17 مكتملة: سجل التوقعات غير القابل للتعديل، لوحة دقة التحليل الحقيقية، اختبار الاستراتيجيات دون تحيز مستقبلي، إدارة المخاطر، والإعدادات الكاملة مع النسخ الاحتياطي.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRefreshAllMarkets()}
            disabled={isAnySyncing || cachedSnapshot.isEffectivelyOffline}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#D4AF37] text-[#09090B] hover:bg-[#E2BE57] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isAnySyncing ? 'animate-spin' : ''}`} />
            <span>{isAnySyncing ? 'جاري التحديث...' : 'تحديث العالمي وصنعاء'}</span>
          </button>

          <div className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#151519] border border-[#E2DACA] dark:border-[#25252D]">
            <button
              type="button"
              onClick={() => setLayoutMode('desktop')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                layoutMode === 'desktop'
                  ? 'bg-white dark:bg-[#23232B] text-[#141416] dark:text-[#F3D06B]'
                  : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>عرض موسّع</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('mobile')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                layoutMode === 'mobile'
                  ? 'bg-white dark:bg-[#23232B] text-[#141416] dark:text-[#F3D06B]'
                  : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>محاكاة أندرويد</span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Spacious 2-Column RTL Architecture */}
      {layoutMode === 'desktop' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
          {/* RTL Navigation Sidebar (All 17 Sections + More Hub) */}
          <aside className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-4 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#202027]">
              <div className="flex items-center gap-3">
                <AlKamelEmblemSvg size={32} />
                <div>
                  <p className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                    هيكل التنقل
                  </p>
                  <p className="text-xs text-[#9A7418] dark:text-[#D4AF37]">
                    17 قسماً · RTL
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectRoute('more_hub')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeRoute === 'more_hub'
                    ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#9A7418] dark:text-[#F3D06B]'
                    : 'text-[#5D5A52] dark:text-[#A5A29B] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                }`}
              >
                المزيد
              </button>
            </div>

            <nav aria-label="أقسام تطبيق الكامل" className="space-y-4">
              {GROUP_ORDER.map((groupId) => {
                const group = NAVIGATION_GROUPS[groupId];
                const items = ALKAMEL_SECTIONS.filter((s) => s.group === groupId);

                return (
                  <div key={groupId} className="space-y-1">
                    <p className="px-2.5 py-1 text-xs font-semibold text-[#8C877C] dark:text-[#8E8B82]">
                      {group.titleAr}
                    </p>
                    {items.map((section) => {
                      const isSelected = activeRoute === section.id;
                      return (
                        <button
                          key={section.id}
                          type="button"
                          onClick={() => handleSelectRoute(section.id)}
                          className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-right text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                              : 'text-[#2C2B28] dark:text-[#D4D2CB] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                          }`}
                        >
                          <SectionIcon
                            id={section.id}
                            className={`w-4 h-4 shrink-0 ${
                              isSelected
                                ? 'text-[#9A7418] dark:text-[#D4AF37]'
                                : 'text-[#8C877C] dark:text-[#7A7872]'
                            }`}
                          />
                          <span className="flex-1 truncate">{section.titleAr}</span>
                          {section.isBottomPrimary && (
                            <span className="text-[11px] text-[#9A7418] dark:text-[#D4AF37] shrink-0">
                              سفلي
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {groupId === 'markets' && (
                      <button
                        type="button"
                        onClick={() => handleSelectRoute('global_vs_local')}
                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-3 text-right text-sm transition-colors cursor-pointer ${
                          activeRoute === 'global_vs_local'
                            ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                            : 'text-[#2C2B28] dark:text-[#D4D2CB] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                        }`}
                      >
                        <SectionIcon
                          id="global_vs_local"
                          className={`w-4 h-4 shrink-0 ${
                            activeRoute === 'global_vs_local'
                              ? 'text-[#9A7418] dark:text-[#D4AF37]'
                              : 'text-[#8C877C] dark:text-[#7A7872]'
                          }`}
                        />
                        <span className="flex-1 truncate">مقارنة العالمي والمحلي</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </nav>
          </aside>

          {/* Main Active Screen Canvas */}
          <div className="min-w-0 space-y-6">
            {renderSectionContent(false)}

            {/* Quick Bottom Navigation Preview Strip */}
            <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-4">
              <p className="text-xs text-[#5D5A52] dark:text-[#A5A29B] mb-3">
                شريط التنقل السفلي الأساسي في أندرويد (5 تبويبات رئيسية)
              </p>
              <div className="grid grid-cols-5 gap-2">
                {BOTTOM_PRIMARY_SECTIONS.map((section) => {
                  const selected = activeRoute === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleSelectRoute(section.id)}
                      className={`min-h-[56px] px-2 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B]'
                          : 'text-[#5D5A52] dark:text-[#A5A29B] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                      }`}
                    >
                      <SectionIcon id={section.id} className="w-5 h-5" />
                      <span className="text-xs font-medium truncate max-w-full">
                        {section.shortTitleAr}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectRoute('more_hub')}
                  className={`min-h-[56px] px-2 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isMoreTabSelected
                      ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B]'
                      : 'text-[#5D5A52] dark:text-[#A5A29B] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                  }`}
                >
                  <SectionIcon id="more_hub" className="w-5 h-5" />
                  <span className="text-xs font-medium">المزيد</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Android Handheld Ergonomics Preview paired with Section Inspector */
        <div className="grid grid-cols-1 lg:grid-cols-[410px_minmax(0,1fr)] gap-8 items-start">
          {/* Android Interactive Frame */}
          <div className="relative mx-auto w-full max-w-[400px] h-[740px] rounded-[34px] border-2 border-[#D4AF37]/35 bg-[#FAF8F4] dark:bg-[#09090B] shadow-2xl overflow-hidden flex flex-col">
            {/* Android Top App Bar */}
            <div className="h-14 px-4 bg-white dark:bg-[#111114] border-b border-[#E2DACA] dark:border-[#222229] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="فتح القائمة الجانبية"
                className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-[#9A7418] dark:text-[#D4AF37] hover:bg-[#FAF8F4] dark:hover:bg-[#18181D] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED] truncate">
                {activeRoute === 'global_vs_local'
                  ? 'مقارنة العالمي والمحلي'
                  : activeSection
                  ? activeSection.titleAr
                  : 'المزيد'}
              </span>
              <button
                type="button"
                onClick={() => void handleRefreshAllMarkets()}
                disabled={isAnySyncing || cachedSnapshot.isEffectivelyOffline}
                aria-label="تحديث أسعار العالمي وصنعاء"
                className="w-11 h-11 -ml-2 rounded-xl flex items-center justify-center text-[#9A7418] dark:text-[#D4AF37] disabled:opacity-45 hover:bg-[#FAF8F4] dark:hover:bg-[#18181D] cursor-pointer"
              >
                <RefreshCw className={`w-5 h-5 ${isAnySyncing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {renderSectionContent(true)}
            </div>

            {/* Android 6-Tab Bottom Navigation Bar */}
            <div className="h-[68px] px-1.5 bg-white dark:bg-[#111114] border-t border-[#E2DACA] dark:border-[#222229] grid grid-cols-6 items-center shrink-0">
              {BOTTOM_PRIMARY_SECTIONS.map((section) => {
                const selected = activeRoute === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleSelectRoute(section.id)}
                    className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      selected
                        ? 'text-[#9A7418] dark:text-[#F3D06B]'
                        : 'text-[#5D5A52] dark:text-[#8E8B82]'
                    }`}
                  >
                    <SectionIcon id={section.id} className="w-5 h-5" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {section.shortTitleAr}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleSelectRoute('more_hub')}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isMoreTabSelected
                    ? 'text-[#9A7418] dark:text-[#F3D06B]'
                    : 'text-[#5D5A52] dark:text-[#8E8B82]'
                }`}
              >
                <SectionIcon id="more_hub" className="w-5 h-5" />
                <span className="text-[11px] font-medium">المزيد</span>
              </button>
            </div>

            {/* RTL Slide-Over Drawer inside Phone Frame */}
            {mobileDrawerOpen && (
              <div className="absolute inset-0 z-20 flex">
                <div className="w-[82%] h-full bg-white dark:bg-[#111114] border-l border-[#E2DACA] dark:border-[#25252D] flex flex-col shadow-2xl">
                  <div className="p-4 border-b border-[#EFE9DC] dark:border-[#202027] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <AlKamelEmblemSvg size={28} />
                      <span className="text-sm font-bold text-[#141416] dark:text-[#F4F2ED]">
                        الكامل – بورصة الذهب
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileDrawerOpen(false)}
                      aria-label="إغلاق القائمة"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5D5A52] dark:text-[#A5A29B] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-4">
                    {GROUP_ORDER.map((groupId) => (
                      <div key={groupId} className="space-y-1">
                        <p className="px-2.5 text-[11px] font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                          {NAVIGATION_GROUPS[groupId].titleAr}
                        </p>
                        {ALKAMEL_SECTIONS.filter((s) => s.group === groupId).map((section) => (
                          <button
                            key={section.id}
                            type="button"
                            onClick={() => handleSelectRoute(section.id)}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-3 text-right text-xs cursor-pointer ${
                              activeRoute === section.id
                                ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                                : 'text-[#2C2B28] dark:text-[#D4D2CB]'
                            }`}
                          >
                            <SectionIcon id={section.id} className="w-4 h-4 shrink-0" />
                            <span className="truncate">{section.titleAr}</span>
                          </button>
                        ))}
                        {groupId === 'markets' && (
                          <button
                            type="button"
                            onClick={() => handleSelectRoute('global_vs_local')}
                            className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-3 text-right text-xs cursor-pointer ${
                              activeRoute === 'global_vs_local'
                                ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B] font-semibold'
                                : 'text-[#2C2B28] dark:text-[#D4D2CB]'
                            }`}
                          >
                            <SectionIcon id="global_vs_local" className="w-4 h-4 shrink-0" />
                            <span className="truncate">مقارنة العالمي والمحلي</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق القائمة الجانبية"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex-1 bg-black/50 backdrop-blur-[1px]"
                />
              </div>
            )}
          </div>

          {/* Architectural Context Panel beside Handheld Preview */}
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#141416] dark:text-[#F4F2ED]">
              مواصفات تجربة التنقل على أندرويد (RTL)
            </h2>
            <p className="text-sm leading-relaxed text-[#5D5A52] dark:text-[#A5A29B]">
              تم تصميم هيكل التنقل في Jetpack Compose ليجمع بين سرعة الوصول بيد واحدة عبر
              شريط التنقل السفلي، والشمولية الكاملة للأقسام الـ 17 عبر القائمة الجانبية
              (ModalNavigationDrawer) وصفحة «المزيد».
            </p>
            <div className="divide-y divide-[#EFE9DC] dark:divide-[#202027]">
              <div className="py-3.5 flex items-center justify-between text-sm">
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">تبويبات الشريط السفلي</span>
                <span className="font-semibold text-[#141416] dark:text-[#F4F2ED]">
                  6 تبويبات (الرئيسية · العالمي · اليمن · صنعاء · التحليل · المزيد)
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between text-sm">
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">إجمالي الأقسام المعرّفة</span>
                <span className="font-semibold text-[#141416] dark:text-[#F4F2ED] tabular-nums">
                  18 قسماً + صفحة المزيد
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between text-sm">
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">المظهر الافتراضي</span>
                <span className="font-semibold text-[#9A7418] dark:text-[#D4AF37]">
                  الوضع الداكن الفاخر (DataStore)
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between text-sm">
                <span className="text-[#5D5A52] dark:text-[#A5A29B]">البيانات الوهمية</span>
                <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
                  صفر — أسعار حية حقيقية وتخزين محلي شفاف
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

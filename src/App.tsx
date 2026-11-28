import { useEffect, useState } from 'react';
import { SplashOverlay } from './components/SplashOverlay';
import { AppPreviewWorkspace } from './components/AppPreviewWorkspace';
import { BrandIdentityView } from './components/BrandIdentityView';
import { AndroidCodeExplorer } from './components/AndroidCodeExplorer';
import { BuildGuideView } from './components/BuildGuideView';

type WorkspaceTab = 'preview' | 'brand' | 'code' | 'build';

const WORKSPACE_LINKS: { id: WorkspaceTab; label: string }[] = [
  { id: 'preview', label: 'التطبيق التفاعلي' },
  { id: 'brand', label: 'الهوية والأيقونات' },
  { id: 'code', label: 'ملفات أندرويد' },
  { id: 'build', label: 'بناء APK' },
];

export default function App() {
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('alkamel_dark_mode');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [splashVisible, setSplashVisible] = useState<boolean>(true);

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkTheme) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('alkamel_dark_mode', String(isDarkTheme));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [isDarkTheme]);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#FAF8F4] dark:bg-[#09090B] text-[#141416] dark:text-[#F4F2ED] transition-colors duration-200 flex flex-col"
    >
      <SplashOverlay
        visible={splashVisible}
        onDismiss={() => setSplashVisible(false)}
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2DACA] dark:border-[#202027] bg-[#FAF8F4]/92 dark:bg-[#09090B]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className="font-display text-xl font-bold tracking-tight text-[#141416] dark:text-[#F3D06B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            الكامل – بورصة الذهب
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {WORKSPACE_LINKS.map((link) => {
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setActiveTab(link.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#141416] dark:text-[#F3D06B] border-[#9A7418] dark:border-[#D4AF37]'
                      : 'text-[#5D5A52] dark:text-[#A5A29B] border-transparent hover:text-[#141416] dark:hover:text-[#F4F2ED]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setSplashVisible(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#141416] text-[#FAF8F4] dark:bg-[#D4AF37] dark:text-[#09090B] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              عرض شاشة البداية
            </button>
          </div>
        </div>

        {/* Mobile Compact Workspace Navigation Bar */}
        <div className="md:hidden border-t border-[#E2DACA] dark:border-[#1E1E25] px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {WORKSPACE_LINKS.map((link) => {
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => setActiveTab(link.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#F5ECDA] dark:bg-[#2A2311] text-[#8D6C15] dark:text-[#F3D06B]'
                    : 'text-[#5D5A52] dark:text-[#A5A29B]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'preview' && (
          <AppPreviewWorkspace
            isDarkTheme={isDarkTheme}
            onToggleTheme={setIsDarkTheme}
          />
        )}
        {activeTab === 'brand' && (
          <BrandIdentityView onReplaySplash={() => setSplashVisible(true)} />
        )}
        {activeTab === 'code' && <AndroidCodeExplorer />}
        {activeTab === 'build' && <BuildGuideView />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E2DACA] dark:border-[#1E1E25] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5D5A52] dark:text-[#8E8B82]">
          <span>الكامل – بورصة الذهب (AlKamel Gold Market) · الإصدار 1.0.0</span>
          <span>النسخة النهائية المتكاملة (المراحل 1–7): سجل التوقعات غير القابل للتعديل، لوحة دقة التحليل، اختبار الاستراتيجيات، إدارة المخاطر، والإعدادات الكاملة</span>
        </div>
      </footer>
    </div>
  );
}

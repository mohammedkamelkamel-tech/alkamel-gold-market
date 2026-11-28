import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import { ANDROID_PROJECT_FILES, type ProjectFileEntry } from '../data/androidProjectFiles';

type CategoryFilter = 'الكل' | ProjectFileEntry['category'];

const CATEGORIES: CategoryFilter[] = [
  'الكل',
  'Room & Domain',
  'Kotlin Compose',
  'Resources',
  'Gradle',
  'CI/CD',
];

export const AndroidCodeExplorer: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('الكل');
  const [selectedPath, setSelectedPath] = useState<string>(
    ANDROID_PROJECT_FILES[0].path
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    if (selectedCategory === 'الكل') return ANDROID_PROJECT_FILES;
    return ANDROID_PROJECT_FILES.filter((f) => f.category === selectedCategory);
  }, [selectedCategory]);

  const activeFile =
    filteredFiles.find((f) => f.path === selectedPath) ?? filteredFiles[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E2DACA] dark:border-[#202027]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#141416] dark:text-[#F4F2ED]">
            ملفات مشروع أندرويد المستقل (Kotlin &amp; Jetpack Compose)
          </h1>
          <p className="mt-1 text-sm text-[#5D5A52] dark:text-[#A5A29B]">
            جميع ملفات المرحلة الأولى مكتوبة فعلياً داخل مجلد <span className="font-mono">android/</span> و<span className="font-mono">.github/workflows/</span> وجاهزة للبناء.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F3EFE6] dark:bg-[#151519] border border-[#E2DACA] dark:border-[#25252D]">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => {
                setSelectedCategory(category);
                const nextList =
                  category === 'الكل'
                    ? ANDROID_PROJECT_FILES
                    : ANDROID_PROJECT_FILES.filter((f) => f.category === category);
                if (nextList[0]) {
                  setSelectedPath(nextList[0].path);
                }
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === category
                  ? 'bg-white dark:bg-[#23232B] text-[#141416] dark:text-[#F3D06B]'
                  : 'text-[#5D5A52] dark:text-[#A5A29B] hover:text-[#141416] dark:hover:text-[#F4F2ED]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] gap-6 items-start">
        {/* File List */}
        <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] divide-y divide-[#EFE9DC] dark:divide-[#202027] max-h-[680px] overflow-y-auto">
          {filteredFiles.map((file) => {
            const isSelected = activeFile?.path === file.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full px-4 py-3 text-right transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#F5ECDA] dark:bg-[#2A2311]'
                    : 'hover:bg-[#FAF8F4] dark:hover:bg-[#18181D]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCode2
                    className={`w-4 h-4 shrink-0 ${
                      isSelected
                        ? 'text-[#9A7418] dark:text-[#D4AF37]'
                        : 'text-[#8C877C] dark:text-[#71717A]'
                    }`}
                  />
                  <span
                    dir="ltr"
                    className={`font-mono text-xs truncate text-left flex-1 ${
                      isSelected
                        ? 'text-[#8D6C15] dark:text-[#F3D06B] font-medium'
                        : 'text-[#141416] dark:text-[#E5E3DC]'
                    }`}
                  >
                    {file.path.split('/').pop()}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#5D5A52] dark:text-[#A5A29B] line-clamp-1">
                  {file.summaryAr}
                </p>
              </button>
            );
          })}
        </div>

        {/* Source Viewer */}
        {activeFile && (
          <div className="rounded-2xl border border-[#E2DACA] dark:border-[#25252D] bg-white dark:bg-[#111114] overflow-hidden min-w-0">
            <div className="px-5 py-4 border-b border-[#EFE9DC] dark:border-[#202027] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p
                  dir="ltr"
                  className="font-mono text-xs sm:text-sm font-medium text-[#141416] dark:text-[#F3D06B] truncate text-left"
                >
                  {activeFile.path}
                </p>
                <p className="mt-1 text-xs text-[#5D5A52] dark:text-[#A5A29B]">
                  {activeFile.summaryAr}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-lg border border-[#E2DACA] dark:border-[#2A2A33] text-xs font-medium text-[#141416] dark:text-[#F4F2ED] hover:bg-[#FAF8F4] dark:hover:bg-[#1A1A21] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#22C55E]" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ الملف</span>
                  </>
                )}
              </button>
            </div>

            <pre
              dir="ltr"
              className="p-5 overflow-x-auto max-h-[600px] text-xs leading-relaxed font-mono bg-[#0C0C0F] text-[#E6E3DC] text-left"
            >
              <code>{activeFile.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

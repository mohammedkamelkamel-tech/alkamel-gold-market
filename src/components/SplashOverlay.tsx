import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlKamelEmblemSvg } from './AlKamelBrandMark';

interface SplashOverlayProps {
  visible: boolean;
  onDismiss: () => void;
}

export const SplashOverlay: React.FC<SplashOverlayProps> = ({
  visible,
  onDismiss,
}) => {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [visible, onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          onClick={onDismiss}
          role="dialog"
          aria-label="شاشة بداية الكامل – بورصة الذهب"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090B] text-[#F4F2ED] px-6 cursor-pointer select-none"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-25 bg-cover bg-center"
            style={{
              backgroundImage:
                'url("/src/assets/images/alkamel_obsidian_gold_banner_1795830114779.jpg")',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09090B]/70 via-[#09090B]/88 to-[#060608]" />

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            <AlKamelEmblemSvg size={108} />

            <h1 className="mt-7 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2ED]">
              الكامل – بورصة الذهب
            </h1>

            <p className="mt-2 font-mono text-xs tracking-[0.26em] text-[#D4AF37]">
              ALKAMEL GOLD MARKET
            </p>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.75, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 h-px w-36 origin-center bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"
            />

            <p className="mt-5 text-sm text-[#A5A29B]">
              منصة متابعة وتحليل أسواق الذهب
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className="mt-8 px-4 py-2 text-xs font-medium text-[#D4AF37] border border-[#D4AF37]/30 rounded-lg hover:bg-[#D4AF37]/10 transition-colors"
            >
              الدخول إلى التطبيق
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

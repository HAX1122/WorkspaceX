import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WorkspaceXMark } from '@/lib/icons';

/**
 * Brief, non-blocking logo opening animation (~650ms).
 * Instantly skipped when Reduced Motion is enabled or on click.
 */
export function SplashOverlay({ reducedMotion, tagline }: { reducedMotion: boolean; tagline: string }) {
  const [visible, setVisible] = useState(!reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(false);
      return;
    }
    const t = setTimeout(() => setVisible(false), 680);
    return () => clearTimeout(t);
  }, [reducedMotion]);

  if (reducedMotion || !visible) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.22 } }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080C16] select-none cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center gap-4"
          >
            <div className="relative">
              <div className="absolute -inset-6 rounded-full bg-[#6A63E9]/20 blur-2xl" />
              <WorkspaceXMark size={76} className="relative drop-shadow-2xl" />
            </div>
            <div className="text-center">
              <div dir="ltr" className="text-2xl font-bold tracking-tight text-[#F8FAFC] inline-flex items-center gap-2">
                <span>
                  Workspace<span className="text-[#9560F0]">X</span>
                </span>
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded-md bg-[#6A63E9]/20 text-[#C4B5FD]">
                  2.0
                </span>
              </div>
              <div className="text-xs text-[#94A3B8] mt-1.5">{tagline}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

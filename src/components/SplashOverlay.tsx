import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WorkspaceXMark } from '@/lib/icons';

/**
 * Brief, non-blocking Obsidian Monochrome Chrome opening pop-in (~650ms).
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
          exit={{ opacity: 0, transition: { duration: 0.24 } }}
          onClick={() => setVisible(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060607] select-none cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.86, opacity: 0, filter: 'blur(6px)' }}
            animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-4"
          >
            <div className="relative">
              <div className="absolute -inset-8 rounded-full bg-white/10 blur-2xl" />
              <WorkspaceXMark size={78} className="relative drop-shadow-2xl" />
            </div>
            <div className="text-center">
              <div dir="ltr" className="text-2xl font-bold tracking-tight text-[#F5F5F3] inline-flex items-center gap-2">
                <span>
                  Workspace<span className="text-[#A1A1AA]">X</span>
                </span>
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[#F5F5F3]">
                  2.0
                </span>
              </div>
              <div className="text-xs text-[#8A8A93] mt-1.5">{tagline}</div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

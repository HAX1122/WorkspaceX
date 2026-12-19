import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Focus, Mic, Play, Search, Settings } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon, WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';

/**
 * Floating Quick Launcher Window (hatm.site Obsidian Chrome command palette, Alt+Space).
 */
export function QuickLauncherView() {
  const { workspaces, launchWorkspace, toggleVoiceListening, voiceStatus, t, isRtl } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && hasElectronBridge()) {
        void getApi().windowControl('hide');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const wsEntries = workspaces
      .filter(
        (w) =>
          !q ||
          w.name.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q) ||
          w.voicePhrases.some((v) => v.phrase.toLowerCase().includes(q))
      )
      .map((w) => ({
        id: w.id,
        kind: 'workspace' as const,
        title: w.name,
        subtitle: `${w.items.length} ${t.common.items}${w.hotkey ? ` · ${w.hotkey}` : ''}`,
        icon: w.icon,
        action: async () => {
          if (hasElectronBridge()) void getApi().windowControl('hide');
          await launchWorkspace(w.id, 'quick_launcher');
        },
      }));

    const quickCommands = [
      {
        id: 'cmd-capture',
        kind: 'command' as const,
        title: t.dashboard.captureSession,
        subtitle: isRtl ? 'التقاط النوافذ المفتوحة الآن' : 'Capture currently open windows',
        icon: 'Camera',
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            void getApi().windowControl('open-main');
          }
        },
      },
      {
        id: 'cmd-voice',
        kind: 'command' as const,
        title: voiceStatus.listening ? t.dashboard.voiceListeningOn : t.voice.masterToggle,
        subtitle: isRtl ? 'تشغيل أو إيقاف الاستماع الصوتي' : 'Toggle local voice listening',
        icon: 'Mic',
        action: async () => {
          await toggleVoiceListening();
        },
      },
    ].filter((c) => !q || c.title.toLowerCase().includes(q));

    return [...wsEntries, ...quickCommands];
  }, [workspaces, query, t, isRtl, launchWorkspace, toggleVoiceListening, voiceStatus.listening]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.min(entries.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && entries[selectedIdx]) {
      e.preventDefault();
      void entries[selectedIdx].action();
    }
  };

  return (
    <div className="h-screen w-screen p-3 flex flex-col">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex-1 rounded-2xl border border-white/18 bg-[#0A0A0D]/95 backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden text-[#F5F5F3]"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-[#F5F5F3] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.quickLauncher.placeholder}
            className="flex-1 bg-transparent outline-none text-sm text-[#F5F5F3] placeholder:text-[#8A8A93]"
          />
          <WorkspaceXMark size={22} />
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8A8A93]">{t.common.noResults}</div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => void entry.action()}
                className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                  idx === selectedIdx ? 'bg-white/10 border border-white/20' : 'border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-white/8 border border-white/12 flex items-center justify-center shrink-0 text-[#F5F5F3]">
                    {entry.id === 'cmd-capture' ? (
                      <Camera className="w-4 h-4" />
                    ) : entry.id === 'cmd-voice' ? (
                      <Mic className="w-4 h-4 text-[#3DD68C]" />
                    ) : (
                      <WorkspaceIcon name={entry.icon} className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{entry.title}</div>
                    <div className="text-[11px] text-[#8A8A93] truncate">{entry.subtitle}</div>
                  </div>
                </div>
                <Play className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" />
              </button>
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 bg-[#060607]/90 flex items-center justify-between text-[11px] text-[#8A8A93]">
          <span>{t.quickLauncher.hint}</span>
          <div className="flex items-center gap-3">
            <Focus className="w-3.5 h-3.5" />
            <Settings className="w-3.5 h-3.5" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

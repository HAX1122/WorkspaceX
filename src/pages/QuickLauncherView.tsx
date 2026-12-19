import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AppWindow,
  Camera,
  Focus,
  LayoutPanelLeft,
  Mic,
  Play,
  Search,
  Settings,
} from 'lucide-react';
import type { InstalledApp } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon, WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';

interface LauncherEntry {
  id: string;
  group: 'workspace' | 'command' | 'app';
  title: string;
  subtitle: string;
  badge?: string;
  iconName?: string;
  iconDataUrl?: string | null;
  commandIcon?: React.ComponentType<{ className?: string }>;
  action: () => Promise<void>;
}

/**
 * Floating Quick Launcher Window (hatm.site Obsidian Chrome command palette, Alt+Space).
 * Searches Workspaces, Installed Desktop & Microsoft Store Apps, and Quick Commands.
 */
export function QuickLauncherView() {
  const { workspaces, launchWorkspace, toggleVoiceListening, startFocusTimer, voiceStatus, t, isRtl } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    if (hasElectronBridge()) {
      void getApi().listInstalledApps(false).then(setInstalledApps).catch(() => {});
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && hasElectronBridge()) {
        void getApi().windowControl('hide');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const entries = useMemo<LauncherEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const wsEntries: LauncherEntry[] = workspaces
      .filter(
        (w) =>
          !q ||
          w.name.toLowerCase().includes(q) ||
          w.description.toLowerCase().includes(q) ||
          w.voicePhrases.some((v) => v.phrase.toLowerCase().includes(q))
      )
      .map((w) => ({
        id: `ws-${w.id}`,
        group: 'workspace',
        title: w.name,
        subtitle: `${w.items.length} ${t.common.items}${w.voicePhrases[0] ? ` · "${w.voicePhrases[0].phrase}"` : ''}`,
        badge: w.hotkey ? w.hotkey.replace(/CommandOrControl/gi, 'Ctrl') : isRtl ? 'مساحة' : 'Workspace',
        iconName: w.icon,
        action: async () => {
          if (hasElectronBridge()) void getApi().windowControl('hide');
          await launchWorkspace(w.id, 'quick_launcher');
        },
      }));

    const allQuickCommands: LauncherEntry[] = [
      {
        id: 'cmd-capture',
        group: 'command',
        title: t.dashboard.captureSession,
        subtitle: isRtl ? 'التقاط النوافذ المفتوحة وحفظها كمساحة عمل' : 'Capture currently open windows into a workspace',
        badge: isRtl ? 'أمر' : 'Command',
        commandIcon: Camera,
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().navigateMainTo('capture');
          }
        },
      },
      {
        id: 'cmd-voice',
        group: 'command',
        title: voiceStatus.listening ? t.dashboard.voiceListeningOn : t.voice.masterToggle,
        subtitle: isRtl ? 'تشغيل أو إيقاف الاستماع الصوتي المحلي' : 'Toggle offline Voice Launch listening',
        badge: voiceStatus.listening ? 'ON' : 'OFF',
        commandIcon: Mic,
        action: async () => {
          await toggleVoiceListening();
        },
      },
      {
        id: 'cmd-focus',
        group: 'command',
        title: isRtl ? 'بدء جلسة تركيز (بومودورو 25 دقيقة)' : 'Start Focus Session (25m Pomodoro)',
        subtitle: isRtl ? 'تشغيل مؤقت التركيز وفتح شاشة التركيز' : 'Start Pomodoro timer and open Focus Mode',
        badge: '25m',
        commandIcon: Focus,
        action: async () => {
          startFocusTimer({
            workspaceId: null,
            workspaceName: isRtl ? 'تركيز سريع' : 'Quick Focus',
            mode: 'pomodoro',
            workMinutes: 25,
            breakMinutes: 5,
            muteAlerts: true,
          });
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().navigateMainTo('focus');
          }
        },
      },
      {
        id: 'cmd-layout',
        group: 'command',
        title: t.nav.layout,
        subtitle: isRtl ? 'توزيع النوافذ على الشاشات المتعددة' : 'Arrange windows across multiple monitors',
        badge: isRtl ? 'أمر' : 'Command',
        commandIcon: LayoutPanelLeft,
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().navigateMainTo('layout');
          }
        },
      },
      {
        id: 'cmd-health',
        group: 'command',
        title: t.insights.healthTitle,
        subtitle: isRtl ? 'فحص المسارات المفقودة وتعارضات الاختصارات' : 'Check broken paths & hotkey conflicts',
        badge: isRtl ? 'أمر' : 'Command',
        commandIcon: Activity,
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().navigateMainTo('insights');
          }
        },
      },
      {
        id: 'cmd-settings',
        group: 'command',
        title: t.nav.settings,
        subtitle: isRtl ? 'فتح إعدادات WorkspaceX' : 'Open WorkspaceX settings',
        badge: isRtl ? 'أمر' : 'Command',
        commandIcon: Settings,
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().navigateMainTo('settings');
          }
        },
      },
    ];
    const quickCommands = allQuickCommands.filter(
      (c) => !q || c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
    );

    // Show installed desktop & Microsoft Store apps when searching (or top 6 when empty)
    const matchingApps: LauncherEntry[] = installedApps
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.target.toLowerCase().includes(q))
      .slice(0, q ? 12 : 6)
      .map((app) => ({
        id: `app-${app.target}`,
        group: 'app',
        title: app.name,
        subtitle: app.source === 'uwp_store' ? (isRtl ? 'تطبيق متجر Microsoft Store' : 'Microsoft Store App') : app.target,
        badge: app.source === 'uwp_store' ? 'Store' : 'App',
        iconDataUrl: app.iconDataUrl,
        action: async () => {
          if (hasElectronBridge()) {
            void getApi().windowControl('hide');
            await getApi().launchInstalledApp(app.target, app.arguments);
          }
        },
      }));

    return [...wsEntries, ...quickCommands, ...matchingApps];
  }, [workspaces, installedApps, query, t, isRtl, launchWorkspace, toggleVoiceListening, startFocusTimer, voiceStatus.listening]);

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
            placeholder={
              isRtl
                ? 'ابحث في المساحات، التطبيقات المثبتة، أو الأوامر السريعة...'
                : 'Search workspaces, installed apps, or quick commands...'
            }
            className="flex-1 bg-transparent outline-none text-sm text-[#F5F5F3] placeholder:text-[#8A8A93]"
          />
          <WorkspaceXMark size={22} />
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8A8A93]">{t.common.noResults}</div>
          ) : (
            entries.map((entry, idx) => {
              const CmdIcon = entry.commandIcon;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => void entry.action()}
                  className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                    idx === selectedIdx ? 'bg-white/10 border border-white/20' : 'border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-lg bg-white/8 border border-white/12 flex items-center justify-center shrink-0 text-[#F5F5F3] overflow-hidden">
                      {entry.iconDataUrl ? (
                        <img src={entry.iconDataUrl} alt="" className="w-5 h-5 object-contain" />
                      ) : CmdIcon ? (
                        <CmdIcon className={`w-4 h-4 ${entry.id === 'cmd-voice' ? 'text-[#3DD68C]' : ''}`} />
                      ) : entry.iconName ? (
                        <WorkspaceIcon name={entry.iconName} className="w-4 h-4" />
                      ) : (
                        <AppWindow className="w-4 h-4 text-[#C8C8CE]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{entry.title}</div>
                      <div className="text-[11px] text-[#8A8A93] truncate">{entry.subtitle}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {entry.badge && (
                      <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-md bg-white/6 border border-white/12 text-[#C8C8CE]">
                        {entry.badge}
                      </span>
                    )}
                    <Play className="w-3.5 h-3.5 text-[#8A8A93]" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/10 bg-[#060607]/90 flex items-center justify-between text-[11px] text-[#8A8A93]">
          <span>{t.quickLauncher.hint}</span>
          <span className="font-mono-tech">
            {workspaces.length} WS · {installedApps.length} Apps
          </span>
        </div>
      </motion.div>
    </div>
  );
}

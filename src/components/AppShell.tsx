import React from 'react';
import { clsx } from 'clsx';
import {
  Activity,
  Camera,
  Clock,
  Command,
  Focus,
  Home,
  Info,
  Languages,
  Layers,
  LayoutPanelLeft,
  Mic,
  MicOff,
  Minus,
  Moon,
  PictureInPicture2,
  PlusCircle,
  Settings,
  Sparkles,
  Square,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { useApp, type NavRoute } from '@/context/AppContext';
import { WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { ToastViewport } from './ui';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    openWorkspaceEditor,
    settings,
    updateSettings,
    resolvedTheme,
    t,
    isRtl,
    voiceStatus,
    toggleVoiceListening,
    focusTimer,
    healthIssues,
    toasts,
    dismissToast,
  } = useApp();

  const navGroups: Array<{
    items: Array<{ id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string | number }>;
  }> = [
    {
      items: [
        { id: 'dashboard', label: t.nav.dashboard, icon: Home },
        { id: 'workspaces', label: t.nav.workspaces, icon: Layers },
        { id: 'editor', label: t.nav.editor, icon: PlusCircle },
        { id: 'templates', label: t.nav.templates, icon: Sparkles },
      ],
    },
    {
      items: [
        {
          id: 'voice',
          label: t.nav.voice,
          icon: voiceStatus.listening ? Mic : MicOff,
          badge: voiceStatus.listening ? (isRtl ? 'نشط' : 'ON') : undefined,
        },
        { id: 'capture', label: t.nav.capture, icon: Camera },
        { id: 'layout', label: t.nav.layout, icon: LayoutPanelLeft },
        {
          id: 'focus',
          label: t.nav.focus,
          icon: Focus,
          badge: focusTimer.running
            ? `${Math.floor(focusTimer.secondsLeft / 60)}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`
            : undefined,
        },
        { id: 'automation', label: t.nav.automation, icon: Workflow },
      ],
    },
    {
      items: [
        {
          id: 'insights',
          label: t.nav.insights,
          icon: Activity,
          badge: healthIssues.length > 0 ? healthIssues.length : undefined,
        },
        { id: 'settings', label: t.nav.settings, icon: Settings },
        { id: 'about', label: t.nav.about, icon: Info },
      ],
    },
  ];

  const handleWindowControl = (action: 'minimize' | 'maximize' | 'close' | 'toggle-quick' | 'toggle-mini') => {
    if (hasElectronBridge()) void getApi().windowControl(action);
  };

  return (
    <div className="h-screen w-screen flex flex-col wx-canvas-bg text-[var(--text-primary)] select-none overflow-hidden">
      {/* Custom Frameless Titlebar */}
      <header className="h-12 shrink-0 flex items-center justify-between px-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/90 backdrop-blur-md drag-region">
        <div className="flex items-center gap-2.5 no-drag">
          <WorkspaceXMark size={24} />
          <span className="font-bold text-sm tracking-tight">
            Workspace<span className="text-[var(--accent)]">X</span>
          </span>
          <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--primary)]/15 text-[#A78BFA] border border-[var(--primary)]/30">
            2.0
          </span>
        </div>

        {/* Center Status & Quick Tools */}
        <div className="flex items-center gap-2 no-drag">
          {/* Quick Launcher Trigger */}
          <button
            type="button"
            onClick={() => handleWindowControl('toggle-quick')}
            className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--border-accent)] text-xs text-[var(--text-secondary)] transition-colors cursor-pointer"
            title={t.dashboard.quickLauncher}
          >
            <Command className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>{t.dashboard.quickLauncher}</span>
            <span className="wx-kbd">{settings.shortcuts.quickLauncher || 'Alt+Space'}</span>
          </button>

          {/* Permanent Voice Status Indicator (Privacy Requirement) */}
          <button
            type="button"
            onClick={() => (voiceStatus.enabled ? void toggleVoiceListening() : setRoute('voice'))}
            className={clsx(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer',
              voiceStatus.listening
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                : voiceStatus.pausedUntil
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--border-accent)]'
            )}
            title={voiceStatus.listening ? t.dashboard.voiceListeningOn : t.dashboard.voiceListeningOff}
          >
            <span
              className={clsx(
                'w-2 h-2 rounded-full',
                voiceStatus.listening
                  ? 'bg-emerald-400 animate-pulse'
                  : voiceStatus.pausedUntil
                    ? 'bg-amber-400'
                    : 'bg-[var(--text-muted)]'
              )}
            />
            {voiceStatus.listening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">
              {voiceStatus.listening
                ? t.dashboard.voiceListeningOn
                : voiceStatus.pausedUntil
                  ? t.dashboard.voiceSnoozed
                  : t.dashboard.voiceListeningOff}
            </span>
          </button>

          {/* Active Focus Timer Pill */}
          {focusTimer.running && (
            <button
              type="button"
              onClick={() => setRoute('focus')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#6A63E9]/20 border border-[#6A63E9]/40 text-xs font-mono-tech text-[#C4B5FD] cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              {String(Math.floor(focusTimer.secondsLeft / 60)).padStart(2, '0')}:
              {String(focusTimer.secondsLeft % 60).padStart(2, '0')}
            </button>
          )}
        </div>

        {/* Window Controls + Quick Theme/Lang */}
        <div className="flex items-center gap-1 no-drag">
          <button
            type="button"
            onClick={() => handleWindowControl('toggle-mini')}
            title={t.dashboard.miniMode}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <PictureInPicture2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              void updateSettings({
                general: { ...settings.general, language: isRtl ? 'en' : 'ar' },
              })
            }
            title={isRtl ? 'Switch to English' : 'التبديل إلى العربية'}
            className="px-2 py-1 rounded-lg text-xs font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-1 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            {isRtl ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={() =>
              void updateSettings({
                appearance: {
                  ...settings.appearance,
                  theme: resolvedTheme === 'dark' ? 'light' : 'dark',
                },
              })
            }
            title={resolvedTheme === 'dark' ? t.settings.themeLight : t.settings.themeDark}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <div className="w-px h-4 bg-[var(--border-default)] mx-1" />
          <button
            type="button"
            onClick={() => handleWindowControl('minimize')}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleWindowControl('maximize')}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleWindowControl('close')}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-white hover:bg-red-500/85 transition-colors cursor-pointer"
            title={settings.background.minimizeToTrayOnClose ? t.settings.minimizeToTray : t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-60 shrink-0 border-e border-[var(--border-default)] bg-[var(--bg-surface)]/80 backdrop-blur-md flex flex-col justify-between p-3 overflow-y-auto">
          <nav className="flex flex-col gap-4">
            {navGroups.map((group, gIdx) => (
              <div key={gIdx} className="flex flex-col gap-1">
                {gIdx > 0 && <div className="h-px bg-[var(--border-subtle)] my-1 mx-2" />}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = route === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'editor') openWorkspaceEditor(null);
                        else setRoute(item.id);
                      }}
                      className={clsx(
                        'relative flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer',
                        active
                          ? 'bg-[var(--bg-active)] text-[var(--text-primary)] border border-[var(--border-accent)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={clsx(
                            'w-4 h-4 shrink-0',
                            active ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={clsx(
                            'font-mono-tech text-[10px] px-1.5 py-0.5 rounded-full',
                            item.id === 'voice'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : item.id === 'insights'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-[#6A63E9]/20 text-[#C4B5FD]'
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Subtle Local Privacy Footer */}
          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] px-2">
            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="truncate">{t.app.offlineBadge}</span>
            </div>
          </div>
        </aside>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8 select-text">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

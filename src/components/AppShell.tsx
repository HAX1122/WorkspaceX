import React from 'react';
import { clsx } from 'clsx';
import { AnimatePresence, motion } from 'framer-motion';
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
import { CursorGlow } from './MotionPrimitives';
import { ToastViewport } from './ui';
import { UpgradeLicenseModal } from './UpgradeLicenseModal';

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
    licenseStatus,
    openUpgradeModal,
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
    <div className="h-screen w-screen flex flex-col wx-canvas-bg text-[var(--text-primary)] select-none overflow-hidden relative">
      {/* Exact hatm.site smooth ambient cursor spotlight */}
      <CursorGlow enabled={!settings.appearance.reducedMotion && resolvedTheme === 'dark'} />

      {/* Custom Frameless Glass Titlebar */}
      <header className="h-12 shrink-0 flex items-center justify-between px-3 border-b border-[var(--border-default)] bg-[var(--bg-glass)] backdrop-blur-xl drag-region z-20">
        <div className="flex items-center gap-2.5 no-drag">
          <WorkspaceXMark size={24} />
          <span dir="ltr" className="font-bold text-sm tracking-tight text-[var(--text-primary)]">
            Workspace<span className="text-[var(--text-muted)]">X</span>
          </span>
          <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-md bg-[var(--bg-active)] text-[var(--text-primary)] border border-[var(--border-strong)]">
            2.0
          </span>
        </div>

        {/* Center Status & Quick Tools */}
        <div className="flex items-center gap-2 no-drag">
          <button
            type="button"
            onClick={() => handleWindowControl('toggle-quick')}
            className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--border-accent)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
            title={t.dashboard.quickLauncher}
          >
            <Command className="w-3.5 h-3.5 text-[var(--text-primary)]" />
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
                ? 'bg-[#3DD68C]/12 text-[#3DD68C] border-[#3DD68C]/35'
                : voiceStatus.pausedUntil
                  ? 'bg-[#F0B24A]/12 text-[#F0B24A] border-[#F0B24A]/35'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--border-accent)]'
            )}
            title={voiceStatus.listening ? t.dashboard.voiceListeningOn : t.dashboard.voiceListeningOff}
          >
            <span
              className={clsx(
                'w-2 h-2 rounded-full',
                voiceStatus.listening
                  ? 'bg-[#3DD68C] animate-pulse'
                  : voiceStatus.pausedUntil
                    ? 'bg-[#F0B24A]'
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
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-active)] border border-[var(--border-strong)] text-xs font-mono-tech text-[var(--text-primary)] cursor-pointer"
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
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-white hover:bg-[#FF7066]/85 transition-colors cursor-pointer"
            title={settings.background.minimizeToTrayOnClose ? t.settings.minimizeToTray : t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 flex min-h-0 overflow-hidden z-10">
        {/* Sidebar */}
        <aside className="w-60 shrink-0 border-e border-[var(--border-default)] bg-[var(--bg-surface)]/85 backdrop-blur-xl flex flex-col justify-between p-3 overflow-y-auto">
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
                          ? 'bg-[var(--bg-active)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={clsx(
                            'w-4 h-4 shrink-0',
                            active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={clsx(
                            'font-mono-tech text-[10px] px-1.5 py-0.5 rounded-full',
                            item.id === 'voice'
                              ? 'bg-[#3DD68C]/15 text-[#3DD68C]'
                              : item.id === 'insights'
                                ? 'bg-[#F0B24A]/15 text-[#F0B24A]'
                                : 'bg-[var(--bg-active)] text-[var(--text-primary)]'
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

          {/* Workspace Quota & Extra Slots Card */}
          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] px-1 space-y-2.5">
            <button
              type="button"
              onClick={openUpgradeModal}
              className="w-full text-start p-2.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-all cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {isRtl ? 'مساحات العمل' : 'Workspaces'}
                </span>
                <span className="font-mono-tech text-[var(--text-secondary)]">
                  {licenseStatus.usedWorkspaces}/{licenseStatus.totalLimit}
                </span>
              </div>
              <div className="h-1 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                <div
                  style={{
                    width: `${Math.min(100, Math.round((licenseStatus.usedWorkspaces / Math.max(1, licenseStatus.totalLimit)) * 100))}%`,
                  }}
                  className={clsx(
                    'h-full transition-all',
                    licenseStatus.canCreateMore ? 'bg-[var(--text-primary)]' : 'bg-[#F0B24A]'
                  )}
                />
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
                {licenseStatus.canCreateMore
                  ? isRtl
                    ? '+ تفعيل كود مساحة إضافية'
                    : '+ Redeem extra slot code'
                  : isRtl
                    ? 'وصلت للحد — زيادة مساحة (5 ر.س)'
                    : 'Limit reached — +1 slot (5 SAR)'}
              </div>
            </button>

            <div className="flex items-center gap-2 px-1 text-[11px] text-[var(--text-muted)]">
              <span className="w-2 h-2 rounded-full bg-[#3DD68C] shrink-0" />
              <span className="truncate">{t.app.offlineBadge}</span>
            </div>
          </div>
        </aside>

        {/* Scrollable Content Viewport with hatm.site blur+lift pop-in page transitions */}
        <main className="flex-1 min-w-0 overflow-y-auto p-6 lg:p-8 select-text">
          <div className="max-w-6xl mx-auto">
            {settings.appearance.reducedMotion ? (
              <div>{children}</div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={route}
                  initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>
      </div>

      <UpgradeLicenseModal />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

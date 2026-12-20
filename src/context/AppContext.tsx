import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveSession,
  AppSettings,
  AutomationRule,
  DEFAULT_SETTINGS,
  EXTRA_SLOT_PRICE_SAR,
  FREE_WORKSPACE_LIMIT,
  HealthIssue,
  LaunchItemResult,
  LaunchLog,
  LicenseStatus,
  VoiceStatus,
  Workspace,
} from '@shared/types';
import { getDictionary, type TranslationDict } from '@/i18n';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { LiveVoiceCapturer, playConfirmationChime } from '@/lib/voiceCapturer';

export type NavRoute =
  | 'dashboard'
  | 'workspaces'
  | 'editor'
  | 'voice'
  | 'capture'
  | 'layout'
  | 'focus'
  | 'automation'
  | 'templates'
  | 'insights'
  | 'settings'
  | 'about';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface FocusTimerState {
  running: boolean;
  phase: 'work' | 'break';
  mode: 'pomodoro' | 'custom';
  workspaceId: string | null;
  workspaceName: string;
  workMinutes: number;
  breakMinutes: number;
  secondsLeft: number;
  startedAt: string | null;
  muteAlerts: boolean;
}

interface AppContextValue {
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  editingWorkspaceId: string | null;
  openWorkspaceEditor: (workspaceId?: string | null) => void;

  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  resetSettingsSection: (section: keyof AppSettings) => Promise<void>;

  t: TranslationDict;
  isRtl: boolean;
  resolvedTheme: 'dark' | 'light';

  workspaces: Workspace[];
  automations: AutomationRule[];
  healthIssues: HealthIssue[];
  activeSession: ActiveSession | null;
  launchingWorkspaceId: string | null;
  launchProgress: { workspaceId: string; index: number; total: number; item: LaunchItemResult } | null;

  refreshAll: () => Promise<void>;
  launchWorkspace: (workspaceId: string, source?: LaunchLog['triggerSource']) => Promise<LaunchLog | null>;
  saveWorkspace: (ws: Partial<Workspace> & { name: string }, summary?: string) => Promise<Workspace>;
  deleteWorkspace: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  smartCloseSession: (selectedPids?: number[]) => Promise<void>;

  // Voice live state
  voiceStatus: VoiceStatus;
  voiceLevel: number;
  voiceBars: number[];
  voiceMicError: string | null;
  toggleVoiceListening: () => Promise<void>;
  snoozeVoice: (minutes: number) => Promise<void>;
  triggerPushToTalk: () => void;

  // Focus Mode persistent timer
  focusTimer: FocusTimerState;
  startFocusTimer: (opts: {
    workspaceId: string | null;
    workspaceName: string;
    mode: 'pomodoro' | 'custom';
    workMinutes: number;
    breakMinutes: number;
    muteAlerts: boolean;
  }) => void;
  pauseFocusTimer: () => void;
  resumeFocusTimer: () => void;
  stopAndSaveFocusTimer: () => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Licensing & Extra Workspace Slots
  licenseStatus: LicenseStatus;
  upgradeModalOpen: boolean;
  openUpgradeModal: () => void;
  closeUpgradeModal: () => void;
  redeemLicenseCode: (code: string) => Promise<{ ok: boolean; slots?: number; error?: string }>;
}

const DEFAULT_LICENSE_STATUS: LicenseStatus = {
  freeLimit: FREE_WORKSPACE_LIMIT,
  extraSlots: 0,
  totalLimit: FREE_WORKSPACE_LIMIT,
  usedWorkspaces: 0,
  remainingSlots: FREE_WORKSPACE_LIMIT,
  canCreateMore: true,
  pricePerSlotSar: EXTRA_SLOT_PRICE_SAR,
  discordPurchaseUrl: 'https://www.hatm.site/projects/workspacex#upgrade',
  redeemedKeys: [],
};

const DEFAULT_VOICE_STATUS: VoiceStatus = {
  enabled: false,
  listening: false,
  pausedUntil: null,
  pausedByLockScreen: false,
  mode: 'direct',
  engine: 'hybrid',
  whisperModelReady: false,
  whisperModelLoading: false,
  whisperDownloadProgress: 0,
  lastTranscript: '',
  lastMatchedWorkspace: null,
  micDeviceId: 'default',
  error: null,
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children, windowMode }: { children: React.ReactNode; windowMode: 'main' | 'quick' | 'mini' }) {
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [editingWorkspaceId, setEditingWorkspaceId] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [automations, setAutomations] = useState<AutomationRule[]>([]);
  const [healthIssues, setHealthIssues] = useState<HealthIssue[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [launchingWorkspaceId, setLaunchingWorkspaceId] = useState<string | null>(null);
  const [launchProgress, setLaunchProgress] = useState<AppContextValue['launchProgress']>(null);

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>(DEFAULT_VOICE_STATUS);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceBars, setVoiceBars] = useState<number[]>(new Array(24).fill(0.08));
  const [voiceMicError, setVoiceMicError] = useState<string | null>(null);
  const capturerRef = useRef<LiveVoiceCapturer | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>(DEFAULT_LICENSE_STATUS);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true
  );

  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    running: false,
    phase: 'work',
    mode: 'pomodoro',
    workspaceId: null,
    workspaceName: '',
    workMinutes: 25,
    breakMinutes: 5,
    secondsLeft: 25 * 60,
    startedAt: null,
    muteAlerts: true,
  });

  const resolvedTheme: 'dark' | 'light' =
    settings.appearance.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.appearance.theme;
  const isRtl = settings.general.language === 'ar';
  const t = useMemo(() => getDictionary(settings.general.language), [settings.general.language]);

  const pushToast = useCallback((title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Sync HTML attributes for Design System (theme, RTL/LTR, reduced motion)
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', resolvedTheme);
    html.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    html.setAttribute('lang', settings.general.language);
    html.setAttribute('data-reduced-motion', String(settings.appearance.reducedMotion));
    if (windowMode !== 'main') {
      document.body.classList.add('transparent-window');
    } else {
      document.body.classList.remove('transparent-window');
    }
  }, [resolvedTheme, isRtl, settings.general.language, settings.appearance.reducedMotion, windowMode]);

  // Listen to Windows OS light/dark changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!hasElectronBridge()) return;
    const api = getApi();
    const [st, ws, auto, issues, sess, vStat, lic] = await Promise.all([
      api.getSettings(),
      api.listWorkspaces(),
      api.listAutomations(),
      api.runHealthCheck(),
      api.getActiveSession(),
      api.getVoiceStatus(),
      api.getLicenseStatus(),
    ]);
    setSettings(st);
    setWorkspaces(ws);
    setAutomations(auto);
    setHealthIssues(issues);
    setActiveSession(sess);
    setVoiceStatus(vStat);
    setLicenseStatus(lic);
  }, []);

  // Initial load + IPC subscriptions
  useEffect(() => {
    void refreshAll();
    if (!hasElectronBridge()) return;
    const api = getApi();

    const unsubs = [
      api.onLaunchProgress((p) => setLaunchProgress(p)),
      api.onVoiceStatus((st) => setVoiceStatus(st)),
      api.onVoiceMatched((m) => {
        if (settings.voice.confirmationSound) playConfirmationChime();
        pushToast(
          isRtl ? `تم التعرف الصوتي: "${m.phrase}"` : `Voice Match: "${m.phrase}"`,
          isRtl ? `جارٍ تشغيل ${m.workspaceName}` : `Launching ${m.workspaceName}`,
          'success'
        );
      }),
      api.onPushToTalkTrigger(() => {
        capturerRef.current?.triggerPushToTalkWindow(3200);
        pushToast(isRtl ? 'استماع فوري (تحدث الآن)...' : 'Push-to-Talk active (speak now)...', undefined, 'info');
      }),
      api.onNavigate((r) => setRoute(r as NavRoute)),
      api.onWorkspacesChanged(() => void refreshAll()),
      api.onAutomationSuggestion((s) => {
        pushToast(
          isRtl ? `اقتراح أتمتة: ${s.workspaceName}` : `Automation Suggestion: ${s.workspaceName}`,
          s.ruleName,
          'info'
        );
      }),
    ];

    return () => unsubs.forEach((u) => u());
  }, [refreshAll, pushToast, isRtl, settings.voice.confirmationSound]);

  // Manage Live Microphone Capturer ONLY in main window to avoid double capture
  useEffect(() => {
    if (windowMode !== 'main' || !hasElectronBridge()) return;
    const api = getApi();

    if (!capturerRef.current) {
      capturerRef.current = new LiveVoiceCapturer(
        (level, bars) => {
          setVoiceLevel(level);
          setVoiceBars(bars);
        },
        (pcm16k, mfccFrames) => {
          void api.processVoiceUtterance({ pcm16k, mfccFrames, testOnly: false });
        },
        (err) => setVoiceMicError(err)
      );
    }

    capturerRef.current.updateConfig({
      sensitivity: settings.voice.sensitivity,
      mode: settings.voice.mode,
    });

    if (voiceStatus.listening) {
      void capturerRef.current.start(settings.voice.micDeviceId);
    } else {
      capturerRef.current.stop();
    }
  }, [windowMode, voiceStatus.listening, settings.voice.micDeviceId]);

  // Update sensitivity & mode dynamically WITHOUT restarting the active microphone stream
  useEffect(() => {
    capturerRef.current?.updateConfig({
      sensitivity: settings.voice.sensitivity,
      mode: settings.voice.mode,
    });
  }, [settings.voice.sensitivity, settings.voice.mode]);

  useEffect(() => {
    return () => {
      capturerRef.current?.stop();
    };
  }, []);

  // Focus Mode countdown tick
  useEffect(() => {
    if (!focusTimer.running) return;
    const id = setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running) return prev;
        if (prev.secondsLeft > 1) {
          return { ...prev, secondsLeft: prev.secondsLeft - 1 };
        }
        // Phase complete
        playConfirmationChime();
        if (prev.phase === 'work') {
          if (hasElectronBridge()) {
            void getApi().recordFocusSession({
              workspaceId: prev.workspaceId,
              workspaceName: prev.workspaceName || 'Focus Session',
              mode: prev.mode,
              plannedMinutes: prev.workMinutes,
              completedMinutes: prev.workMinutes,
              completed: true,
              startedAt: prev.startedAt || new Date().toISOString(),
              endedAt: new Date().toISOString(),
            });
          }
          if (prev.mode === 'pomodoro' && prev.breakMinutes > 0) {
            return {
              ...prev,
              phase: 'break',
              secondsLeft: prev.breakMinutes * 60,
            };
          }
          return { ...prev, running: false, secondsLeft: 0 };
        } else {
          return {
            ...prev,
            phase: 'work',
            secondsLeft: prev.workMinutes * 60,
            startedAt: new Date().toISOString(),
          };
        }
      });
    }, 1000);
    return () => clearInterval(id);
  }, [focusTimer.running]);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    if (!hasElectronBridge()) return;
    const saved = await getApi().saveSettings(partial);
    setSettings(saved);
  }, []);

  const resetSettingsSection = useCallback(
    async (section: keyof AppSettings) => {
      if (!hasElectronBridge()) return;
      const saved = await getApi().resetSettingsSection(section);
      setSettings(saved);
      pushToast(isRtl ? 'تمت إعادة ضبط القسم بنجاح' : 'Section reset to defaults', undefined, 'success');
    },
    [isRtl, pushToast]
  );

  const openUpgradeModal = useCallback(() => setUpgradeModalOpen(true), []);
  const closeUpgradeModal = useCallback(() => setUpgradeModalOpen(false), []);

  const redeemLicenseCode = useCallback(
    async (code: string) => {
      if (!hasElectronBridge()) return { ok: false, error: 'NO_BRIDGE' };
      const res = await getApi().redeemLicenseCode(code);
      setLicenseStatus(res.status);
      if (res.ok) {
        pushToast(
          isRtl ? `تم فتح +${res.slots} مساحة إضافية!` : `Unlocked +${res.slots} extra workspace slot(s)!`,
          isRtl ? `الحد المتاح الآن: ${res.status.totalLimit} مساحات عمل.` : `Total limit is now ${res.status.totalLimit} workspaces.`,
          'success'
        );
      }
      return { ok: res.ok, slots: res.slots, error: res.error };
    },
    [isRtl, pushToast]
  );

  const openWorkspaceEditor = useCallback(
    (workspaceId?: string | null) => {
      if (!workspaceId && !licenseStatus.canCreateMore) {
        setUpgradeModalOpen(true);
        return;
      }
      setEditingWorkspaceId(workspaceId ?? null);
      setRoute('editor');
    },
    [licenseStatus.canCreateMore]
  );

  const launchWorkspace = useCallback(
    async (workspaceId: string, source: LaunchLog['triggerSource'] = 'manual') => {
      if (!hasElectronBridge()) return null;
      setLaunchingWorkspaceId(workspaceId);
      setLaunchProgress(null);
      try {
        const log = await getApi().launchWorkspace(workspaceId, source);
        const sess = await getApi().getActiveSession();
        setActiveSession(sess);
        await refreshAll();
        if (log) {
          pushToast(
            t.dashboard.readyToast,
            isRtl
              ? `${log.workspaceName}: تم تشغيل ${log.succeededItems} من ${log.totalItems}`
              : `${log.workspaceName}: launched ${log.succeededItems} of ${log.totalItems}`,
            log.failedItems > 0 ? 'warning' : 'success'
          );
        }
        return log;
      } finally {
        setLaunchingWorkspaceId(null);
        setTimeout(() => setLaunchProgress(null), 1500);
      }
    },
    [refreshAll, pushToast, t.dashboard.readyToast, isRtl]
  );

  const saveWorkspace = useCallback(
    async (ws: Partial<Workspace> & { name: string }, summary?: string) => {
      try {
        const saved = await getApi().saveWorkspace(ws, summary);
        await refreshAll();
        return saved;
      } catch (err) {
        const msg = (err as Error)?.message || String(err);
        if (msg.includes('WORKSPACE_LIMIT_REACHED')) {
          setUpgradeModalOpen(true);
          pushToast(
            isRtl ? 'وصلت للحد الأقصى للمساحات المتاحة' : 'Workspace limit reached',
            isRtl
              ? `النسخة المجانية تشمل ${licenseStatus.freeLimit} مساحات. يمكنك إضافة مساحة جديدة بـ 5 ريال.`
              : `Free plan includes ${licenseStatus.freeLimit} workspaces. Unlock extra slots for 5 SAR each.`,
            'warning'
          );
        }
        throw err;
      }
    },
    [refreshAll, isRtl, pushToast, licenseStatus.freeLimit]
  );

  const deleteWorkspace = useCallback(
    async (id: string) => {
      await getApi().deleteWorkspace(id);
      await refreshAll();
    },
    [refreshAll]
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      await getApi().toggleFavorite(id);
      await refreshAll();
    },
    [refreshAll]
  );

  const smartCloseSession = useCallback(
    async (selectedPids?: number[]) => {
      const res = await getApi().smartCloseSession(selectedPids);
      setActiveSession(null);
      pushToast(
        isRtl ? 'تم إنهاء الجلسة بأمان' : 'Session closed safely',
        isRtl ? `تم إغلاق ${res.closed} تطبيقًا بشكل آمن.` : `Gracefully closed ${res.closed} app(s).`,
        'info'
      );
    },
    [isRtl, pushToast]
  );

  const toggleVoiceListening = useCallback(async () => {
    const st = await getApi().toggleVoiceListening();
    setVoiceStatus(st);
  }, []);

  const snoozeVoice = useCallback(async (minutes: number) => {
    const st = await getApi().snoozeVoice(minutes);
    setVoiceStatus(st);
  }, []);

  const triggerPushToTalk = useCallback(() => {
    capturerRef.current?.triggerPushToTalkWindow(3200);
  }, []);

  const startFocusTimer = useCallback(
    (opts: {
      workspaceId: string | null;
      workspaceName: string;
      mode: 'pomodoro' | 'custom';
      workMinutes: number;
      breakMinutes: number;
      muteAlerts: boolean;
    }) => {
      setFocusTimer({
        running: true,
        phase: 'work',
        mode: opts.mode,
        workspaceId: opts.workspaceId,
        workspaceName: opts.workspaceName,
        workMinutes: opts.workMinutes,
        breakMinutes: opts.breakMinutes,
        secondsLeft: opts.workMinutes * 60,
        startedAt: new Date().toISOString(),
        muteAlerts: opts.muteAlerts,
      });
      if (hasElectronBridge()) void getApi().setFocusModeState(true);
    },
    []
  );

  const pauseFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, running: false }));
  }, []);

  const resumeFocusTimer = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, running: true }));
  }, []);

  const stopAndSaveFocusTimer = useCallback(async () => {
    const elapsedMin = Math.max(
      1,
      Math.round((focusTimer.workMinutes * 60 - focusTimer.secondsLeft) / 60)
    );
    if (focusTimer.startedAt && hasElectronBridge()) {
      await getApi().recordFocusSession({
        workspaceId: focusTimer.workspaceId,
        workspaceName: focusTimer.workspaceName || 'Focus Session',
        mode: focusTimer.mode,
        plannedMinutes: focusTimer.workMinutes,
        completedMinutes: Math.min(focusTimer.workMinutes, elapsedMin),
        completed: focusTimer.secondsLeft === 0,
        startedAt: focusTimer.startedAt,
        endedAt: new Date().toISOString(),
      });
      await getApi().setFocusModeState(false);
    }
    setFocusTimer((prev) => ({
      ...prev,
      running: false,
      phase: 'work',
      secondsLeft: prev.workMinutes * 60,
      startedAt: null,
    }));
  }, [focusTimer]);

  return (
    <AppContext.Provider
      value={{
        route,
        setRoute,
        editingWorkspaceId,
        openWorkspaceEditor,
        settings,
        updateSettings,
        resetSettingsSection,
        t,
        isRtl,
        resolvedTheme,
        workspaces,
        automations,
        healthIssues,
        activeSession,
        launchingWorkspaceId,
        launchProgress,
        refreshAll,
        launchWorkspace,
        saveWorkspace,
        deleteWorkspace,
        toggleFavorite,
        smartCloseSession,
        voiceStatus,
        voiceLevel,
        voiceBars,
        voiceMicError,
        toggleVoiceListening,
        snoozeVoice,
        triggerPushToTalk,
        focusTimer,
        startFocusTimer,
        pauseFocusTimer,
        resumeFocusTimer,
        stopAndSaveFocusTimer,
        toasts,
        pushToast,
        dismissToast,
        licenseStatus,
        upgradeModalOpen,
        openUpgradeModal,
        closeUpgradeModal,
        redeemLicenseCode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

import { contextBridge, ipcRenderer } from 'electron';
import type {
  ActiveSession,
  AppSettings,
  AutomationRule,
  BackupEntry,
  CapturedWindow,
  FocusSession,
  HealthIssue,
  InstalledApp,
  LaunchItemResult,
  LaunchLog,
  LicenseStatus,
  MonitorInfo,
  TriggerSource,
  UpdateCheckResult,
  UsageInsights,
  VoiceStatus,
  Workspace,
  WorkspaceVersion,
  WsxImportPreview,
} from '../../shared/types';

const api = {
  // Window Controls
  windowControl: (action: 'minimize' | 'maximize' | 'close' | 'hide' | 'open-main' | 'toggle-mini' | 'toggle-quick') =>
    ipcRenderer.invoke('window:control', action),
  getWindowMode: (): Promise<'main' | 'quick' | 'mini'> => ipcRenderer.invoke('window:mode'),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:open-external', url),

  // Workspaces CRUD & History
  listWorkspaces: (): Promise<Workspace[]> => ipcRenderer.invoke('workspaces:list'),
  getWorkspace: (id: string): Promise<Workspace | null> => ipcRenderer.invoke('workspaces:get', id),
  saveWorkspace: (ws: Partial<Workspace> & { name: string }, summary?: string): Promise<Workspace> =>
    ipcRenderer.invoke('workspaces:save', ws, summary),
  deleteWorkspace: (id: string): Promise<boolean> => ipcRenderer.invoke('workspaces:delete', id),
  toggleFavorite: (id: string): Promise<Workspace | null> => ipcRenderer.invoke('workspaces:toggle-favorite', id),
  listVersions: (workspaceId: string): Promise<WorkspaceVersion[]> =>
    ipcRenderer.invoke('workspaces:versions', workspaceId),
  restoreVersion: (workspaceId: string, versionId: string): Promise<Workspace | null> =>
    ipcRenderer.invoke('workspaces:restore-version', workspaceId, versionId),

  // Launch, Active Session & Smart Close
  launchWorkspace: (workspaceId: string, source?: TriggerSource): Promise<LaunchLog | null> =>
    ipcRenderer.invoke('launcher:launch', workspaceId, source),
  launchInstalledApp: (target: string, args?: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('launcher:launch-app', target, args),
  navigateMainTo: (route: string): Promise<void> =>
    ipcRenderer.invoke('launcher:navigate-main', route),
  getActiveSession: (): Promise<ActiveSession | null> => ipcRenderer.invoke('launcher:active-session'),
  smartCloseSession: (selectedPids?: number[]): Promise<{ closed: number; skipped: number }> =>
    ipcRenderer.invoke('launcher:smart-close', selectedPids),
  listLaunchLogs: (limit?: number): Promise<LaunchLog[]> => ipcRenderer.invoke('launcher:logs', limit),

  // Smart Capture, Monitors, Installed Apps & Native Pickers
  captureOpenWindows: (): Promise<CapturedWindow[]> => ipcRenderer.invoke('native:capture-windows'),
  getMonitors: (): Promise<MonitorInfo[]> => ipcRenderer.invoke('native:monitors'),
  listInstalledApps: (forceRefresh?: boolean): Promise<InstalledApp[]> =>
    ipcRenderer.invoke('native:installed-apps', forceRefresh),
  extractIcon: (filePath: string): Promise<string | null> => ipcRenderer.invoke('native:extract-icon', filePath),
  pickPath: (kind: 'app' | 'file' | 'folder'): Promise<{ path: string; name: string; iconDataUrl?: string | null } | null> =>
    ipcRenderer.invoke('dialog:pick-path', kind),

  // Health Check & .wsx Sharing
  runHealthCheck: (): Promise<HealthIssue[]> => ipcRenderer.invoke('health:check'),
  exportWsx: (workspaceId: string): Promise<{ ok: boolean; filePath?: string }> =>
    ipcRenderer.invoke('wsx:export', workspaceId),
  inspectWsxFile: (): Promise<WsxImportPreview | null> => ipcRenderer.invoke('wsx:pick-and-inspect'),
  confirmWsxImport: (filePath: string): Promise<Workspace | null> => ipcRenderer.invoke('wsx:import', filePath),

  // Voice Control
  getVoiceStatus: (): Promise<VoiceStatus> => ipcRenderer.invoke('voice:status'),
  toggleVoiceListening: (): Promise<VoiceStatus> => ipcRenderer.invoke('voice:toggle'),
  snoozeVoice: (minutes: number): Promise<VoiceStatus> => ipcRenderer.invoke('voice:snooze', minutes),
  downloadWhisperModel: (): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('voice:download-model'),
  processVoiceUtterance: (payload: { pcm16k?: number[]; mfccFrames?: number[][]; testOnly?: boolean }) =>
    ipcRenderer.invoke('voice:process', payload),
  testVoiceText: (sample: string) => ipcRenderer.invoke('voice:test-text', sample),

  // Automation
  listAutomations: (): Promise<AutomationRule[]> => ipcRenderer.invoke('automations:list'),
  saveAutomation: (rule: Partial<AutomationRule> & { name: string; workspaceId: string; triggerType: AutomationRule['triggerType'] }): Promise<AutomationRule> =>
    ipcRenderer.invoke('automations:save', rule),
  deleteAutomation: (id: string): Promise<boolean> => ipcRenderer.invoke('automations:delete', id),

  // Focus & Usage Insights
  recordFocusSession: (session: Omit<FocusSession, 'id'>): Promise<FocusSession> =>
    ipcRenderer.invoke('focus:record', session),
  listFocusSessions: (): Promise<FocusSession[]> => ipcRenderer.invoke('focus:list'),
  setFocusModeState: (active: boolean): Promise<void> => ipcRenderer.invoke('focus:set-active', active),
  getUsageInsights: (): Promise<UsageInsights> => ipcRenderer.invoke('insights:get'),

  // Settings, Backups, Updates, Privacy & Logs
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial: Partial<AppSettings>): Promise<AppSettings> => ipcRenderer.invoke('settings:save', partial),
  resetSettingsSection: (section: keyof AppSettings): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:reset-section', section),
  createBackup: (reason?: string): Promise<BackupEntry> => ipcRenderer.invoke('backup:create', reason),
  listBackups: (): Promise<BackupEntry[]> => ipcRenderer.invoke('backup:list'),
  restoreBackup: (fullPath: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('backup:restore', fullPath),
  exportAllData: (): Promise<{ ok: boolean; filePath?: string }> => ipcRenderer.invoke('privacy:export-all'),
  wipeAllData: (): Promise<{ ok: boolean }> => ipcRenderer.invoke('privacy:wipe-all'),
  checkForUpdates: (): Promise<UpdateCheckResult> => ipcRenderer.invoke('updates:check'),
  getSystemInfo: (): Promise<{
    version: string;
    dbPath: string;
    backupsDir: string;
    logPath: string;
    wifiSsid: string;
    memoryMB: number;
    startupMs: number;
    shortcutConflicts: string[];
  }> => ipcRenderer.invoke('system:info'),
  readLogs: (): Promise<string> => ipcRenderer.invoke('system:logs'),
  generateDiagnosticReport: (userNote?: string): Promise<string> =>
    ipcRenderer.invoke('diagnostics:generate', userNote),
  saveDiagnosticReport: (userNote?: string): Promise<{ ok: boolean; filePath?: string }> =>
    ipcRenderer.invoke('diagnostics:save', userNote),
  getLicenseStatus: (): Promise<LicenseStatus> => ipcRenderer.invoke('license:status'),
  redeemLicenseCode: (code: string): Promise<{ ok: boolean; slots?: number; status: LicenseStatus; error?: string }> =>
    ipcRenderer.invoke('license:redeem', code),
  quitApp: (): Promise<void> => ipcRenderer.invoke('app:quit'),

  // Event Subscriptions (returns unsubscribe fn)
  onLaunchProgress: (cb: (data: { workspaceId: string; index: number; total: number; item: LaunchItemResult }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, data: { workspaceId: string; index: number; total: number; item: LaunchItemResult }) => cb(data);
    ipcRenderer.on('event:launch-progress', handler);
    return () => ipcRenderer.removeListener('event:launch-progress', handler);
  },
  onVoiceStatus: (cb: (status: VoiceStatus) => void) => {
    const handler = (_: Electron.IpcRendererEvent, status: VoiceStatus) => cb(status);
    ipcRenderer.on('event:voice-status', handler);
    return () => ipcRenderer.removeListener('event:voice-status', handler);
  },
  onVoiceMatched: (cb: (data: { workspaceId: string; workspaceName: string; phrase: string; score: number; method: string }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, data: { workspaceId: string; workspaceName: string; phrase: string; score: number; method: string }) => cb(data);
    ipcRenderer.on('event:voice-matched', handler);
    return () => ipcRenderer.removeListener('event:voice-matched', handler);
  },
  onPushToTalkTrigger: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('event:push-to-talk', handler);
    return () => ipcRenderer.removeListener('event:push-to-talk', handler);
  },
  onNavigate: (cb: (route: string) => void) => {
    const handler = (_: Electron.IpcRendererEvent, route: string) => cb(route);
    ipcRenderer.on('event:navigate', handler);
    return () => ipcRenderer.removeListener('event:navigate', handler);
  },
  onWorkspacesChanged: (cb: () => void) => {
    const handler = () => cb();
    ipcRenderer.on('event:workspaces-changed', handler);
    return () => ipcRenderer.removeListener('event:workspaces-changed', handler);
  },
  onAutomationSuggestion: (cb: (data: { ruleName: string; workspaceId: string; workspaceName: string }) => void) => {
    const handler = (_: Electron.IpcRendererEvent, data: { ruleName: string; workspaceId: string; workspaceName: string }) => cb(data);
    ipcRenderer.on('event:automation-suggestion', handler);
    return () => ipcRenderer.removeListener('event:automation-suggestion', handler);
  },
};

contextBridge.exposeInMainWorld('workspacex', api);

export type WorkspaceXApi = typeof api;

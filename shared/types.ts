export type LanguageCode = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light' | 'system';
export type ViewMode = 'grid' | 'list';
export type WorkspaceItemType = 'app' | 'website' | 'file' | 'folder';
export type WindowStateType = 'normal' | 'maximized' | 'minimized';
export type VoiceMode = 'direct' | 'wake_word' | 'push_to_talk';
export type VoiceEngineType = 'hybrid' | 'acoustic_dtw' | 'whisper_offline' | 'windows_speech';
export type TriggerSource =
  | 'manual'
  | 'hotkey'
  | 'voice'
  | 'quick_launcher'
  | 'mini_mode'
  | 'tray'
  | 'automation';

export interface WindowLayoutRect {
  monitorIndex: number;
  monitorId?: string;
  /** Normalized 0..1 relative to monitor workArea for resolution/DPI resilience */
  relX: number;
  relY: number;
  relWidth: number;
  relHeight: number;
  /** Absolute fallback pixels */
  x: number;
  y: number;
  width: number;
  height: number;
  state: WindowStateType;
}

export interface WorkspaceItem {
  id: string;
  workspaceId: string;
  type: WorkspaceItemType;
  name: string;
  target: string;
  arguments?: string;
  iconDataUrl?: string | null;
  orderIndex: number;
  delayMs: number;
  enabled: boolean;
  windowLayout?: WindowLayoutRect | null;
}

export interface AcousticFingerprint {
  id: string;
  /** Compact MFCC frames (frames x 13 coefficients) - non-reversible, no raw audio stored */
  frames: number[][];
  durationMs: number;
  recordedAt: string;
}

export interface VoicePhrase {
  id: string;
  workspaceId: string;
  phrase: string;
  language: 'ar' | 'en' | 'mixed';
  fingerprints: AcousticFingerprint[];
  createdAt: string;
}

export interface FocusModeConfig {
  enabled: boolean;
  mode: 'pomodoro' | 'custom';
  workMinutes: number;
  breakMinutes: number;
  muteAppNotifications: boolean;
  breakReminders: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  isFavorite: boolean;
  hotkey: string;
  launchDelayMs: number;
  smartLaunch: boolean;
  focusConfig: FocusModeConfig;
  items: WorkspaceItem[];
  voicePhrases: VoicePhrase[];
  createdAt: string;
  updatedAt: string;
  lastLaunchedAt: string | null;
  launchCount: number;
  sortOrder: number;
}

export interface WorkspaceVersion {
  id: string;
  workspaceId: string;
  versionNumber: number;
  changeSummary: string;
  snapshot: Workspace;
  createdAt: string;
}

export type AutomationTriggerType = 'schedule' | 'display_connected' | 'wifi_connected' | 'login';
export type AutomationActionType = 'launch_workspace' | 'suggest_workspace';

export interface AutomationCondition {
  type: 'days_of_week' | 'wifi_ssid' | 'min_displays' | 'not_focus_mode';
  value: string | number | number[] | boolean;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: AutomationTriggerType;
  triggerConfig: {
    time?: string; // HH:mm
    daysOfWeek?: number[]; // 0=Sun..6=Sat
    wifiSsid?: string;
    minDisplays?: number;
  };
  conditions: AutomationCondition[];
  actionType: AutomationActionType;
  workspaceId: string;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface LaunchItemResult {
  itemId: string;
  name: string;
  type: WorkspaceItemType;
  target: string;
  status: 'launched' | 'reused' | 'failed' | 'skipped';
  pid?: number;
  hwnd?: number;
  message?: string;
  durationMs: number;
}

export interface LaunchLog {
  id: string;
  workspaceId: string;
  workspaceName: string;
  triggerSource: TriggerSource;
  totalItems: number;
  succeededItems: number;
  failedItems: number;
  durationMs: number;
  results: LaunchItemResult[];
  launchedAt: string;
}

export interface FocusSession {
  id: string;
  workspaceId: string | null;
  workspaceName: string;
  mode: 'pomodoro' | 'custom';
  plannedMinutes: number;
  completedMinutes: number;
  completed: boolean;
  startedAt: string;
  endedAt: string | null;
}

export interface MonitorInfo {
  index: number;
  id: string;
  label: string;
  isPrimary: boolean;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

export interface CapturedWindow {
  hwnd: number;
  pid: number;
  title: string;
  processName: string;
  exePath: string;
  iconDataUrl?: string | null;
  monitorIndex: number;
  bounds: { x: number; y: number; width: number; height: number };
  state: WindowStateType;
  isBrowser: boolean;
  browserUrls?: string[];
}

export interface InstalledApp {
  name: string;
  target: string;
  arguments?: string;
  source: 'start_menu' | 'registry' | 'uwp_store';
  iconDataUrl?: string | null;
}

export interface HealthIssue {
  id: string;
  workspaceId: string;
  workspaceName: string;
  itemId?: string;
  itemName?: string;
  severity: 'error' | 'warning';
  code:
    | 'missing_app'
    | 'missing_file'
    | 'missing_folder'
    | 'invalid_url'
    | 'hotkey_conflict'
    | 'duplicate_item'
    | 'duplicate_voice_phrase';
  detail: string;
  suggestedFix: string;
}

export interface UsageInsights {
  totalWorkspaces: number;
  totalLaunches: number;
  totalFocusMinutes: number;
  itemSuccessRate: number | null; // null when zero launches recorded
  issuesCount: number;
  topWorkspaces: Array<{
    workspaceId: string;
    name: string;
    color: string;
    launchCount: number;
    lastLaunchedAt: string | null;
  }>;
  hourlyDistribution: Array<{ hour: number; count: number }>;
  recentLaunches: LaunchLog[];
}

export interface ActiveSession {
  workspaceId: string;
  workspaceName: string;
  startedAt: string;
  launchedPids: Array<{ pid: number; hwnd?: number; name: string; target: string; launchedByWorkspaceX: boolean }>;
}

export interface VoiceStatus {
  enabled: boolean;
  listening: boolean;
  pausedUntil: number | null;
  pausedByLockScreen: boolean;
  mode: VoiceMode;
  engine: VoiceEngineType;
  whisperModelReady: boolean;
  whisperModelLoading: boolean;
  whisperDownloadProgress: number;
  lastTranscript: string;
  lastMatchedWorkspace: string | null;
  micDeviceId: string;
  error: string | null;
}

export interface WsxExportFile {
  format: 'workspacex-bundle';
  schemaVersion: 2;
  exportedAt: string;
  exportedBy: string;
  workspace: {
    name: string;
    description: string;
    icon: string;
    color: string;
    category: string;
    launchDelayMs: number;
    smartLaunch: boolean;
    focusConfig: FocusModeConfig;
    items: Array<Omit<WorkspaceItem, 'id' | 'workspaceId' | 'iconDataUrl'>>;
    voicePhrases: Array<{ phrase: string; language: 'ar' | 'en' | 'mixed' }>;
  };
}

export interface WsxImportPreview {
  valid: boolean;
  filePath: string;
  bundle?: WsxExportFile;
  warnings: string[];
  errors: string[];
}

export interface AppSettings {
  general: {
    language: LanguageCode;
    userName: string;
    onboardingCompleted: boolean;
    defaultViewMode: ViewMode;
    confirmBeforeSmartClose: boolean;
  };
  appearance: {
    theme: ThemeMode;
    reducedMotion: boolean;
    compactDensity: boolean;
    accentColor: string;
  };
  workspaces: {
    defaultLaunchDelayMs: number;
    smartLaunchDefault: boolean;
    restoreWindowLayouts: boolean;
    keepHistoryVersions: number;
  };
  voice: {
    enabled: boolean; // OFF by default for strict privacy
    consentGranted: boolean;
    mode: VoiceMode;
    engine: VoiceEngineType;
    wakeWord: string;
    sensitivity: number; // 0.35..0.90
    cooldownMs: number;
    micDeviceId: string;
    confirmationSound: boolean;
    showRecognitionToast: boolean;
    pauseOnLockScreen: boolean;
    whisperModelId: 'Xenova/whisper-tiny' | 'Xenova/whisper-base';
  };
  background: {
    minimizeToTrayOnClose: boolean;
    launchAtStartup: boolean;
    startMinimized: boolean;
    lowPowerIdleMode: boolean;
  };
  shortcuts: {
    quickLauncher: string;
    captureSession: string;
    toggleVoiceMute: string;
    pushToTalk: string;
    toggleMiniMode: string;
  };
  automation: {
    enabled: boolean;
    checkIntervalSeconds: number;
    enableDisplayTriggers: boolean;
    enableWifiTriggers: boolean;
  };
  notifications: {
    enabled: boolean;
    launchComplete: boolean;
    voiceRecognized: boolean;
    automationTriggered: boolean;
    focusReminders: boolean;
  };
  privacy: {
    allowOptionalBrowserCapture: boolean;
    redactPathsInLogs: boolean;
    localAnalyticsEnabled: boolean;
  };
  backup: {
    autoBackupBeforeUpgrade: boolean;
    autoBackupWeekly: boolean;
    lastBackupAt: string | null;
  };
  updates: {
    autoCheckOnStartup: boolean;
    channel: 'stable';
    githubRepo: string;
    lastCheckedAt: string | null;
  };
}

export interface BackupEntry {
  fileName: string;
  fullPath: string;
  sizeBytes: number;
  createdAt: string;
  reason: string;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseUrl: string;
  releaseNotes: string;
  checkedAt: string;
  error?: string;
}

export const FREE_WORKSPACE_LIMIT = 2;
export const EXTRA_SLOT_PRICE_SAR = 5;

export interface RedeemedLicenseEntry {
  keyId: string;
  codePreview: string;
  slots: number;
  redeemedAt: string;
}

export interface LicenseStatus {
  freeLimit: number;
  extraSlots: number;
  totalLimit: number;
  usedWorkspaces: number;
  remainingSlots: number;
  canCreateMore: boolean;
  pricePerSlotSar: number;
  discordPurchaseUrl: string;
  redeemedKeys: RedeemedLicenseEntry[];
}

export const DEFAULT_FOCUS_CONFIG: FocusModeConfig = {
  enabled: false,
  mode: 'pomodoro',
  workMinutes: 25,
  breakMinutes: 5,
  muteAppNotifications: true,
  breakReminders: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  general: {
    language: 'ar',
    userName: '',
    onboardingCompleted: false,
    defaultViewMode: 'grid',
    confirmBeforeSmartClose: true,
  },
  appearance: {
    theme: 'dark',
    reducedMotion: false,
    compactDensity: false,
    accentColor: '#F5F5F3',
  },
  workspaces: {
    defaultLaunchDelayMs: 400,
    smartLaunchDefault: true,
    restoreWindowLayouts: true,
    keepHistoryVersions: 15,
  },
  voice: {
    enabled: false,
    consentGranted: false,
    mode: 'wake_word',
    engine: 'hybrid',
    wakeWord: 'ورك سبيس',
    sensitivity: 0.62,
    cooldownMs: 3500,
    micDeviceId: 'default',
    confirmationSound: true,
    showRecognitionToast: true,
    pauseOnLockScreen: true,
    whisperModelId: 'Xenova/whisper-tiny',
  },
  background: {
    minimizeToTrayOnClose: true,
    launchAtStartup: false,
    startMinimized: false,
    lowPowerIdleMode: true,
  },
  shortcuts: {
    quickLauncher: 'Alt+Space',
    captureSession: 'CommandOrControl+Shift+C',
    toggleVoiceMute: 'CommandOrControl+Shift+M',
    pushToTalk: 'CommandOrControl+Shift+V',
    toggleMiniMode: 'CommandOrControl+Shift+X',
  },
  automation: {
    enabled: true,
    checkIntervalSeconds: 30,
    enableDisplayTriggers: true,
    enableWifiTriggers: true,
  },
  notifications: {
    enabled: true,
    launchComplete: true,
    voiceRecognized: true,
    automationTriggered: true,
    focusReminders: true,
  },
  privacy: {
    allowOptionalBrowserCapture: false,
    redactPathsInLogs: true,
    localAnalyticsEnabled: true,
  },
  backup: {
    autoBackupBeforeUpgrade: true,
    autoBackupWeekly: true,
    lastBackupAt: null,
  },
  updates: {
    autoCheckOnStartup: true,
    channel: 'stable',
    githubRepo: 'HAX1122/WorkspaceX',
    lastCheckedAt: null,
  },
};

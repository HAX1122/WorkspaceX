import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  powerMonitor,
  screen,
  session,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  AppSettings,
  AutomationRule,
  FocusSession,
  MonitorInfo,
  TriggerSource,
  Workspace,
} from '../../shared/types';
import { AutomationEngine } from './automationEngine';
import { WorkspaceDatabase } from './database';
import { buildDiagnosticReportMarkdown } from './diagnostics';
import { WorkspaceLauncher } from './launcher';
import { AppLogger } from './logger';
import { NativeHelperBridge, resolveNativeHelperPath } from './nativeHelper';
import { checkForUpdates } from './updater';
import { OfflineVoiceService } from './voiceService';

const BOOT_START_MS = Date.now();
const APP_VERSION = app.isPackaged ? app.getVersion() : '2.0.0';
let readyDurationMs = 0;

// Keep v1-compatible %LOCALAPPDATA%\WorkspaceX data directory!
function resolveDataDir(): string {
  const localAppData = process.env.LOCALAPPDATA || app.getPath('appData');
  return path.join(localAppData, 'WorkspaceX');
}

function resolveBrandPath(fileName: string): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'brand', fileName);
  }
  return path.join(process.cwd(), 'assets', 'brand', fileName);
}

// Single Instance Lock (Section 05) — exit immediately before any DB/Tray/Shortcut initialization
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.exit(0);
} else {
  // Keep Web Audio live voice capture responsive even when minimized/hidden in Windows System Tray
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('disable-background-timer-throttling');
}

let mainWindow: BrowserWindow | null = null;
let quickWindow: BrowserWindow | null = null;
let miniWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let shortcutConflicts: string[] = [];

let logger: AppLogger;
let db: WorkspaceDatabase;
let nativeHelper: NativeHelperBridge;
let launcher: WorkspaceLauncher;
let voiceService: OfflineVoiceService;
let automationEngine: AutomationEngine;

function getMonitors(): MonitorInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, index) => ({
    index,
    id: String(d.id),
    label: d.label || `Display ${index + 1}`,
    isPrimary: d.id === primaryId,
    bounds: d.bounds,
    workArea: d.workArea,
    scaleFactor: d.scaleFactor,
  }));
}

function broadcast(channel: string, payload?: unknown): void {
  for (const win of [mainWindow, quickWindow, miniWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  }
}

function showDesktopNotification(title: string, body: string): void {
  const settings = db.getSettings().notifications;
  if (!settings.enabled) return;
  if (!Notification.isSupported()) return;
  try {
    const icon = nativeImage.createFromPath(resolveBrandPath('app-icon-256.png'));
    new Notification({ title, body, icon, silent: false }).show();
  } catch {
    // ignore
  }
}

function getRendererUrl(mode: 'main' | 'quick' | 'mini'): string {
  const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL || process.env.NODE_ENV === 'development');
  if (isDev) {
    const base = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';
    return `${base}?window=${mode}`;
  }
  return `file://${path.join(__dirname, '../../dist/index.html').replace(/\\/g, '/')}?window=${mode}`;
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    title: 'WorkspaceX 2.0',
    backgroundColor: '#060607',
    icon: resolveBrandPath('app-icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  win.loadURL(getRendererUrl('main'));

  win.once('ready-to-show', () => {
    readyDurationMs = Date.now() - BOOT_START_MS;
    const startMinimized =
      process.argv.includes('--hidden') || db.getSettings().background.startMinimized;
    if (!startMinimized) {
      win.show();
    }
    logger.info('Boot', `Main window ready in ${readyDurationMs}ms`, { startMinimized });
  });

  win.on('close', (event) => {
    if (!isQuitting && db.getSettings().background.minimizeToTrayOnClose) {
      event.preventDefault();
      win.hide();
      logger.info('Window', 'Minimized main window to System Tray');
    }
  });

  return win;
}

function ensureMainWindowVisible(navigateTo?: string): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = createMainWindow();
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (navigateTo) {
    mainWindow.webContents.send('event:navigate', navigateTo);
  }
}

function toggleQuickLauncher(): void {
  if (quickWindow && !quickWindow.isDestroyed()) {
    if (quickWindow.isVisible()) {
      quickWindow.hide();
    } else {
      const cursor = screen.getCursorScreenPoint();
      const disp = screen.getDisplayNearestPoint(cursor);
      const x = Math.round(disp.workArea.x + (disp.workArea.width - 680) / 2);
      const y = Math.round(disp.workArea.y + disp.workArea.height * 0.18);
      quickWindow.setPosition(x, y);
      quickWindow.show();
      quickWindow.focus();
    }
    return;
  }

  const disp = screen.getPrimaryDisplay();
  quickWindow = new BrowserWindow({
    width: 680,
    height: 460,
    x: Math.round(disp.workArea.x + (disp.workArea.width - 680) / 2),
    y: Math.round(disp.workArea.y + disp.workArea.height * 0.18),
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  quickWindow.loadURL(getRendererUrl('quick'));
  quickWindow.once('ready-to-show', () => {
    quickWindow?.show();
    quickWindow?.focus();
  });
  quickWindow.on('blur', () => {
    if (quickWindow && !quickWindow.isDestroyed() && quickWindow.isVisible()) {
      quickWindow.hide();
    }
  });
}

function toggleMiniMode(): void {
  if (miniWindow && !miniWindow.isDestroyed()) {
    if (miniWindow.isVisible()) miniWindow.hide();
    else {
      miniWindow.show();
      miniWindow.focus();
    }
    return;
  }

  const disp = screen.getPrimaryDisplay();
  miniWindow = new BrowserWindow({
    width: 340,
    height: 440,
    x: disp.workArea.x + disp.workArea.width - 364,
    y: disp.workArea.y + disp.workArea.height - 464,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    icon: resolveBrandPath('app-icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  });

  miniWindow.loadURL(getRendererUrl('mini'));
  miniWindow.once('ready-to-show', () => {
    miniWindow?.show();
  });
}

function updateTray(): void {
  const settings = db.getSettings();
  const isAr = settings.general.language === 'ar';
  const voiceStatus = voiceService.getStatus();
  const workspaces = db.listWorkspaces();
  const favorites = workspaces.filter((w) => w.isFavorite);

  const iconFile = voiceStatus.listening ? 'tray-listening-32.png' : 'tray-icon-32.png';
  const trayImg = nativeImage.createFromPath(resolveBrandPath(iconFile)).resize({ width: 16, height: 16 });

  if (!tray) {
    tray = new Tray(trayImg);
    tray.on('double-click', () => ensureMainWindowVisible());
  } else {
    tray.setImage(trayImg);
  }

  tray.setToolTip(
    voiceStatus.listening
      ? isAr
        ? 'WorkspaceX 2.0 — الاستماع الصوتي نشط'
        : 'WorkspaceX 2.0 — Voice Listening Active'
      : 'WorkspaceX 2.0'
  );

  const menu = Menu.buildFromTemplate([
    {
      label: isAr ? 'فتح WorkspaceX' : 'Open WorkspaceX',
      click: () => ensureMainWindowVisible('dashboard'),
    },
    {
      label: isAr ? 'المشغّل السريع (Quick Launcher)' : 'Quick Launcher',
      click: () => toggleQuickLauncher(),
    },
    {
      label: isAr ? 'الوضع المصغّر (Mini Mode)' : 'Mini Mode',
      click: () => toggleMiniMode(),
    },
    { type: 'separator' },
    {
      label: isAr ? 'المساحات المفضلة' : 'Favorite Workspaces',
      submenu:
        favorites.length > 0
          ? favorites.map((ws) => ({
              label: ws.name,
              click: () => void handleLaunchWorkspace(ws.id, 'tray'),
            }))
          : [{ label: isAr ? 'لا توجد مساحات مفضلة' : 'No favorites yet', enabled: false }],
    },
    {
      label: isAr ? 'تشغيل مساحة عمل' : 'Launch Workspace',
      submenu:
        workspaces.length > 0
          ? workspaces.map((ws) => ({
              label: ws.name,
              click: () => void handleLaunchWorkspace(ws.id, 'tray'),
            }))
          : [{ label: isAr ? 'لا توجد مساحات بعد' : 'No workspaces yet', enabled: false }],
    },
    {
      label: isAr ? 'التقاط الجلسة الحالية' : 'Capture Current Session',
      click: () => ensureMainWindowVisible('capture'),
    },
    { type: 'separator' },
    {
      label: voiceStatus.listening
        ? isAr
          ? 'إيقاف الاستماع الصوتي'
          : 'Pause Voice Listening'
        : isAr
          ? 'تفعيل الاستماع الصوتي'
          : 'Enable Voice Listening',
      click: () => {
        voiceService.toggleEnabled();
        updateTray();
      },
    },
    {
      label: isAr ? 'إيقاف مؤقت للاستماع' : 'Snooze Voice Listening',
      submenu: [
        { label: isAr ? '15 دقيقة' : '15 minutes', click: () => voiceService.snooze(15) },
        { label: isAr ? '30 دقيقة' : '30 minutes', click: () => voiceService.snooze(30) },
        { label: isAr ? 'ساعة واحدة' : '1 hour', click: () => voiceService.snooze(60) },
        { label: isAr ? 'استئناف الآن' : 'Resume now', click: () => voiceService.snooze(0) },
      ],
    },
    { type: 'separator' },
    {
      label: isAr ? 'الإعدادات' : 'Settings',
      click: () => ensureMainWindowVisible('settings'),
    },
    {
      label: isAr ? 'خروج كامل' : 'Quit WorkspaceX',
      click: () => performFullQuit(),
    },
  ]);

  tray.setContextMenu(menu);
}

function registerAllShortcuts(): void {
  globalShortcut.unregisterAll();
  shortcutConflicts = [];

  const settings = db.getSettings();
  const safeRegister = (accel: string, label: string, handler: () => void) => {
    if (!accel || !accel.trim()) return;
    try {
      const ok = globalShortcut.register(accel.trim(), handler);
      if (!ok) {
        shortcutConflicts.push(`${label}: ${accel}`);
        logger.warn('Shortcuts', `Failed registering shortcut ${accel} for ${label}`);
      }
    } catch (err) {
      shortcutConflicts.push(`${label}: ${accel}`);
      logger.warn('Shortcuts', `Invalid shortcut ${accel}`, err);
    }
  };

  safeRegister(settings.shortcuts.quickLauncher, 'Quick Launcher', () => toggleQuickLauncher());
  safeRegister(settings.shortcuts.captureSession, 'Capture Session', () => ensureMainWindowVisible('capture'));
  safeRegister(settings.shortcuts.toggleVoiceMute, 'Toggle Voice Mute', () => {
    voiceService.toggleEnabled();
    updateTray();
  });
  safeRegister(settings.shortcuts.pushToTalk, 'Push to Talk', () => {
    broadcast('event:push-to-talk');
  });
  safeRegister(settings.shortcuts.toggleMiniMode, 'Mini Mode', () => toggleMiniMode());

  for (const ws of db.listWorkspaces()) {
    if (ws.hotkey && ws.hotkey.trim()) {
      safeRegister(ws.hotkey, ws.name, () => void handleLaunchWorkspace(ws.id, 'hotkey'));
    }
  }
}

function applyStartupLoginSetting(settings: AppSettings): void {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: settings.background.launchAtStartup,
      args: settings.background.startMinimized ? ['--hidden'] : [],
    });
  } catch (err) {
    logger.warn('Startup', 'Could not update Windows login item setting', err);
  }
}

async function handleLaunchWorkspace(workspaceId: string, source: TriggerSource) {
  const log = await launcher.launchWorkspace(workspaceId, source);
  if (log) {
    const isAr = db.getSettings().general.language === 'ar';
    if (db.getSettings().notifications.launchComplete) {
      showDesktopNotification(
        isAr ? `مساحتك جاهزة: ${log.workspaceName}` : `Workspace Ready: ${log.workspaceName}`,
        isAr
          ? `تم تشغيل ${log.succeededItems} من ${log.totalItems} عنصر.`
          : `Launched ${log.succeededItems} of ${log.totalItems} items.`
      );
    }
    broadcast('event:workspaces-changed');
    updateTray();
  }
  return log;
}

function performFullQuit(): void {
  logger.info('App', 'Performing full clean shutdown');
  isQuitting = true;
  globalShortcut.unregisterAll();
  automationEngine?.stop();
  voiceService?.dispose();
  if (tray) {
    tray.destroy();
    tray = null;
  }
  for (const win of [quickWindow, miniWindow, mainWindow]) {
    if (win && !win.isDestroyed()) win.destroy();
  }
  db?.close();
  app.quit();
}

function registerIpcHandlers(): void {
  // Window controls
  ipcMain.handle('window:control', (event, action: string) => {
    const senderWin = BrowserWindow.fromWebContents(event.sender);
    if (action === 'minimize') senderWin?.minimize();
    else if (action === 'maximize') {
      if (senderWin?.isMaximized()) senderWin.unmaximize();
      else senderWin?.maximize();
    } else if (action === 'close') senderWin?.close();
    else if (action === 'hide') senderWin?.hide();
    else if (action === 'open-main') ensureMainWindowVisible();
    else if (action === 'toggle-mini') toggleMiniMode();
    else if (action === 'toggle-quick') toggleQuickLauncher();
  });

  ipcMain.handle('window:mode', (event) => {
    const senderWin = BrowserWindow.fromWebContents(event.sender);
    if (senderWin === quickWindow) return 'quick';
    if (senderWin === miniWindow) return 'mini';
    return 'main';
  });

  ipcMain.handle('shell:open-external', async (_e, url: string) => {
    const parsed = new URL(url);
    if (['http:', 'https:'].includes(parsed.protocol)) {
      await shell.openExternal(parsed.toString());
    }
  });

  // Workspaces CRUD & History
  ipcMain.handle('workspaces:list', () => db.listWorkspaces());
  ipcMain.handle('workspaces:get', (_e, id: string) => db.getWorkspace(id));
  ipcMain.handle('workspaces:save', (_e, ws: Partial<Workspace> & { name: string }, summary?: string) => {
    const saved = db.saveWorkspace(ws, summary);
    registerAllShortcuts();
    updateTray();
    broadcast('event:workspaces-changed');
    return saved;
  });
  ipcMain.handle('workspaces:delete', (_e, id: string) => {
    const ok = db.deleteWorkspace(id);
    registerAllShortcuts();
    updateTray();
    broadcast('event:workspaces-changed');
    return ok;
  });
  ipcMain.handle('workspaces:toggle-favorite', (_e, id: string) => {
    const updated = db.toggleFavorite(id);
    updateTray();
    broadcast('event:workspaces-changed');
    return updated;
  });
  ipcMain.handle('workspaces:versions', (_e, workspaceId: string) => db.listWorkspaceVersions(workspaceId));
  ipcMain.handle('workspaces:restore-version', (_e, workspaceId: string, versionId: string) => {
    const restored = db.restoreWorkspaceVersion(workspaceId, versionId);
    registerAllShortcuts();
    updateTray();
    broadcast('event:workspaces-changed');
    return restored;
  });

  // Launcher & Session
  ipcMain.handle('launcher:launch', (_e, workspaceId: string, source: TriggerSource = 'manual') =>
    handleLaunchWorkspace(workspaceId, source)
  );
  ipcMain.handle('launcher:launch-app', async (_e, target: string, argsStr = '') => {
    const { spawn } = await import('node:child_process');
    if (target.toLowerCase().startsWith('uwp://')) {
      const appId = target.slice('uwp://'.length).trim();
      if (!appId || /[&|<>^"`]/.test(appId)) return { ok: false };
      const child = spawn('explorer.exe', [`shell:AppsFolder\\${appId}`], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      return { ok: true };
    }
    if (!fs.existsSync(target)) return { ok: false };
    const args = argsStr
      ? argsStr.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((s: string) => s.replace(/^"|"$/g, '')) ?? []
      : [];
    const child = spawn(target, args, {
      detached: true,
      stdio: 'ignore',
      cwd: path.dirname(target),
    });
    child.unref();
    return { ok: true };
  });
  ipcMain.handle('launcher:navigate-main', (_e, targetRoute: string) => {
    ensureMainWindowVisible(targetRoute);
  });
  ipcMain.handle('launcher:active-session', () => launcher.getActiveSession());
  ipcMain.handle('launcher:smart-close', (_e, selectedPids?: number[]) =>
    launcher.smartCloseActiveSession(selectedPids)
  );
  ipcMain.handle('launcher:logs', (_e, limit = 40) => db.listLaunchLogs(limit));

  // Native Win32 & Dialogs
  ipcMain.handle('native:capture-windows', async () => {
    const windows = await nativeHelper.listOpenWindows();
    const monitors = getMonitors();
    return windows.map((w) => {
      const cx = w.bounds.x + w.bounds.width / 2;
      const cy = w.bounds.y + w.bounds.height / 2;
      const mon = monitors.find(
        (m) => cx >= m.bounds.x && cx <= m.bounds.x + m.bounds.width && cy >= m.bounds.y && cy <= m.bounds.y + m.bounds.height
      );
      return { ...w, monitorIndex: mon ? mon.index : 0 };
    });
  });
  ipcMain.handle('native:monitors', () => getMonitors());
  ipcMain.handle('native:installed-apps', (_e, forceRefresh = false) =>
    nativeHelper.listInstalledApps(forceRefresh)
  );
  ipcMain.handle('native:extract-icon', (_e, filePath: string) => nativeHelper.extractIcon(filePath));

  ipcMain.handle('dialog:pick-path', async (_e, kind: 'app' | 'file' | 'folder') => {
    const opts: Electron.OpenDialogOptions =
      kind === 'folder'
        ? { properties: ['openDirectory'] }
        : kind === 'app'
          ? {
              properties: ['openFile'],
              filters: [{ name: 'Applications', extensions: ['exe', 'lnk'] }],
            }
          : { properties: ['openFile'] };
    const result = await dialog.showOpenDialog(mainWindow!, opts);
    if (result.canceled || !result.filePaths[0]) return null;
    const chosen = result.filePaths[0];
    const name = path.basename(chosen, path.extname(chosen)) || chosen;
    const iconDataUrl = kind === 'folder' ? null : await nativeHelper.extractIcon(chosen);
    return { path: chosen, name, iconDataUrl };
  });

  // Health Check & .wsx Sharing
  ipcMain.handle('health:check', () => launcher.runHealthCheck(db.listWorkspaces()));

  ipcMain.handle('wsx:export', async (_e, workspaceId: string) => {
    const ws = db.getWorkspace(workspaceId);
    if (!ws) return { ok: false };
    const safeName = ws.name.replace(/[<>:"/\\|?*]/g, '_');
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `${safeName}.wsx`,
      filters: [{ name: 'WorkspaceX Bundle (.wsx)', extensions: ['wsx'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    const bundle = launcher.buildWsxExport(ws);
    fs.writeFileSync(result.filePath, JSON.stringify(bundle, null, 2), 'utf8');
    return { ok: true, filePath: result.filePath };
  });

  ipcMain.handle('wsx:pick-and-inspect', async () => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile'],
      filters: [{ name: 'WorkspaceX Bundle (.wsx)', extensions: ['wsx', 'json'] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return launcher.inspectWsxFile(result.filePaths[0]);
  });

  ipcMain.handle('wsx:import', (_e, filePath: string) => {
    const preview = launcher.inspectWsxFile(filePath);
    if (!preview.valid || !preview.bundle) return null;
    const w = preview.bundle.workspace;
    // Imported items are NEVER auto-launched; saved cleanly for user review
    const saved = db.saveWorkspace({
      name: w.name,
      description: w.description,
      icon: w.icon,
      color: w.color,
      category: w.category,
      launchDelayMs: w.launchDelayMs,
      smartLaunch: w.smartLaunch,
      focusConfig: w.focusConfig,
      items: w.items.map((it, idx) => ({
        ...it,
        id: '',
        workspaceId: '',
        orderIndex: idx,
      })),
      voicePhrases: w.voicePhrases.map((vp) => ({
        id: '',
        workspaceId: '',
        phrase: vp.phrase,
        language: vp.language,
        fingerprints: [],
        createdAt: new Date().toISOString(),
      })),
    });
    broadcast('event:workspaces-changed');
    updateTray();
    return saved;
  });

  // Voice Control
  ipcMain.handle('voice:status', () => voiceService.getStatus());
  ipcMain.handle('voice:toggle', () => {
    const st = voiceService.toggleEnabled();
    updateTray();
    return st;
  });
  ipcMain.handle('voice:snooze', (_e, minutes: number) => {
    voiceService.snooze(minutes);
    updateTray();
    return voiceService.getStatus();
  });
  ipcMain.handle('voice:download-model', () => voiceService.ensureWhisperModelLoaded(true));
  ipcMain.handle('voice:process', (_e, payload) => voiceService.processUtterance(payload));
  ipcMain.handle('voice:test-text', (_e, sample: string) => voiceService.testTextPhrase(sample));

  // Automations
  ipcMain.handle('automations:list', () => db.listAutomations());
  ipcMain.handle('automations:save', (_e, rule: Partial<AutomationRule> & { name: string; workspaceId: string; triggerType: AutomationRule['triggerType'] }) =>
    db.saveAutomation(rule)
  );
  ipcMain.handle('automations:delete', (_e, id: string) => db.deleteAutomation(id));

  // Focus & Insights
  ipcMain.handle('focus:record', (_e, session: Omit<FocusSession, 'id'>) => db.recordFocusSession(session));
  ipcMain.handle('focus:list', () => db.listFocusSessions());
  ipcMain.handle('focus:set-active', (_e, active: boolean) => automationEngine.setFocusModeActive(active));
  ipcMain.handle('insights:get', () => {
    const issues = launcher.runHealthCheck(db.listWorkspaces());
    return db.getUsageInsights(issues.length);
  });

  // Settings, Backups, Privacy & Updates
  ipcMain.handle('settings:get', () => db.getSettings());
  ipcMain.handle('settings:save', (_e, partial: Partial<AppSettings>) => {
    const merged = db.saveSettings(partial);
    logger.setRedactPaths(merged.privacy.redactPathsInLogs);
    applyStartupLoginSetting(merged);
    registerAllShortcuts();
    updateTray();
    voiceService.emitStatus();
    automationEngine.start();
    return merged;
  });
  ipcMain.handle('settings:reset-section', (_e, section: keyof AppSettings) => {
    const merged = db.resetSettingsSection(section);
    registerAllShortcuts();
    updateTray();
    voiceService.emitStatus();
    return merged;
  });

  ipcMain.handle('backup:create', (_e, reason = 'manual') => db.createBackup(reason));
  ipcMain.handle('backup:list', () => db.listBackups());
  ipcMain.handle('backup:restore', (_e, fullPath: string) => {
    const res = db.restoreBackup(fullPath);
    if (res.ok) {
      registerAllShortcuts();
      updateTray();
      broadcast('event:workspaces-changed');
    }
    return res;
  });

  ipcMain.handle('privacy:export-all', async () => {
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `workspacex-export-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'JSON Export', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    fs.writeFileSync(result.filePath, db.exportAllDataJson(), 'utf8');
    return { ok: true, filePath: result.filePath };
  });

  ipcMain.handle('privacy:wipe-all', () => {
    db.wipeAllUserData();
    registerAllShortcuts();
    updateTray();
    broadcast('event:workspaces-changed');
    return { ok: true };
  });

  ipcMain.handle('updates:check', async () => {
    const settings = db.getSettings();
    const res = await checkForUpdates(APP_VERSION, settings.updates.githubRepo);
    db.saveSettings({ updates: { ...settings.updates, lastCheckedAt: res.checkedAt } });
    return res;
  });

  ipcMain.handle('system:info', async () => {
    const mem = process.memoryUsage();
    const wifiSsid = await nativeHelper.getWifiSsid();
    return {
      version: APP_VERSION,
      dbPath: db.dbPath,
      backupsDir: db.backupsDir,
      logPath: logger.getLogPath(),
      wifiSsid,
      memoryMB: Math.round(mem.rss / (1024 * 1024)),
      startupMs: readyDurationMs,
      shortcutConflicts,
    };
  });

  ipcMain.handle('system:logs', () => logger.readRecentLogs(150));

  ipcMain.handle('diagnostics:generate', (_e, userNote = '') =>
    buildDiagnosticReportMarkdown({
      appVersion: APP_VERSION,
      startupMs: readyDurationMs,
      shortcutConflicts,
      userNote,
      db,
      launcher,
      logger,
      nativeHelper,
      monitors: getMonitors(),
      voiceStatus: voiceService.getStatus(),
    })
  );

  ipcMain.handle('diagnostics:save', async (_e, userNote = '') => {
    const markdown = buildDiagnosticReportMarkdown({
      appVersion: APP_VERSION,
      startupMs: readyDurationMs,
      shortcutConflicts,
      userNote,
      db,
      launcher,
      logger,
      nativeHelper,
      monitors: getMonitors(),
      voiceStatus: voiceService.getStatus(),
    });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const result = await dialog.showSaveDialog(mainWindow!, {
      defaultPath: `WorkspaceX-Diagnostic-${stamp}.md`,
      filters: [
        { name: 'Diagnostic Report (.md)', extensions: ['md'] },
        { name: 'Text File (.txt)', extensions: ['txt'] },
      ],
    });
    if (result.canceled || !result.filePath) return { ok: false };
    fs.writeFileSync(result.filePath, markdown, 'utf8');
    logger.info('Diagnostics', 'Saved diagnostic report');
    return { ok: true, filePath: result.filePath };
  });

  // Licensing & Extra Workspace Slots
  ipcMain.handle('license:status', () => db.getLicenseStatus());
  ipcMain.handle('license:redeem', (_e, code: string) => {
    const res = db.redeemLicenseCode(code);
    if (res.ok) {
      logger.info('License', `Redeemed extra workspace slots (+${res.slots})`);
      broadcast('event:workspaces-changed');
    }
    return res;
  });

  ipcMain.handle('app:quit', () => performFullQuit());
}

if (gotLock) {
  app.on('second-instance', () => {
    ensureMainWindowVisible();
  });

  app.whenReady().then(() => {
  // Explicitly allow local microphone capture for the app renderer when the user enables Voice Launch
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'notifications') {
      callback(true);
      return;
    }
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return permission === 'media' || permission === 'notifications';
  });

  const dataDir = resolveDataDir();
  logger = new AppLogger(dataDir, true);
  db = new WorkspaceDatabase(dataDir);
  const settings = db.getSettings();
  logger.setRedactPaths(settings.privacy.redactPathsInLogs);

  nativeHelper = new NativeHelperBridge(resolveNativeHelperPath(app.isPackaged, process.resourcesPath));
  launcher = new WorkspaceLauncher(
    db,
    nativeHelper,
    {
      openExternal: (url) => shell.openExternal(url),
      openPath: (p) => shell.openPath(p),
    },
    getMonitors,
    logger,
    (progress) => broadcast('event:launch-progress', progress)
  );

  voiceService = new OfflineVoiceService(
    dataDir,
    db,
    logger,
    (status) => {
      broadcast('event:voice-status', status);
      updateTray();
    },
    (matched) => {
      broadcast('event:voice-matched', matched);
      const isAr = db.getSettings().general.language === 'ar';
      if (db.getSettings().voice.showRecognitionToast) {
        showDesktopNotification(
          isAr ? `تم التعرف على الأمر الصوتي` : `Voice Command Recognized`,
          isAr ? `جارٍ تشغيل "${matched.workspaceName}" (${matched.phrase})` : `Launching "${matched.workspaceName}" (${matched.phrase})`
        );
      }
      void handleLaunchWorkspace(matched.workspaceId, 'voice');
    }
  );

  automationEngine = new AutomationEngine(
    db,
    nativeHelper,
    () => screen.getAllDisplays().length,
    logger,
    (rule) => {
      const ws = db.getWorkspace(rule.workspaceId);
      if (!ws) return;
      if (rule.actionType === 'launch_workspace') {
        void handleLaunchWorkspace(ws.id, 'automation');
      } else {
        const isAr = db.getSettings().general.language === 'ar';
        showDesktopNotification(
          isAr ? `اقتراح مساحة عمل: ${ws.name}` : `Suggested Workspace: ${ws.name}`,
          isAr ? `انطبقت قاعدة "${rule.name}". افتح WorkspaceX للتشغيل.` : `Rule "${rule.name}" matched. Open WorkspaceX to launch.`
        );
        broadcast('event:automation-suggestion', {
          ruleName: rule.name,
          workspaceId: ws.id,
          workspaceName: ws.name,
        });
      }
    }
  );

  registerIpcHandlers();
  mainWindow = createMainWindow();
  updateTray();
  registerAllShortcuts();
  applyStartupLoginSetting(settings);
  automationEngine.start();

  // PowerMonitor & Display events (Section 05 & 07)
  powerMonitor.on('lock-screen', () => voiceService.setLockScreenPaused(true));
  powerMonitor.on('unlock-screen', () => voiceService.setLockScreenPaused(false));
  powerMonitor.on('suspend', () => {
    logger.info('Power', 'System entering sleep/hibernate');
    voiceService.setLockScreenPaused(true);
    automationEngine.stop();
  });
  powerMonitor.on('resume', () => {
    logger.info('Power', 'System resumed from sleep/hibernate');
    voiceService.setLockScreenPaused(false);
    automationEngine.start();
    registerAllShortcuts();
  });
  screen.on('display-added', () => {
    void automationEngine.handleDisplayConnected();
  });
  });
}

app.on('window-all-closed', () => {
  // Stay alive in System Tray if Background Mode is active
  if (!db?.getSettings().background.minimizeToTrayOnClose) {
    performFullQuit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});

process.on('uncaughtException', (err) => {
  logger?.error('UncaughtException', err.message, err);
});

process.on('unhandledRejection', (reason) => {
  logger?.error('UnhandledRejection', String(reason));
});

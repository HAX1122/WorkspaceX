import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  ActiveSession,
  HealthIssue,
  LaunchItemResult,
  LaunchLog,
  MonitorInfo,
  TriggerSource,
  Workspace,
  WorkspaceItem,
  WsxExportFile,
  WsxImportPreview,
} from '../../shared/types';
import { detectPhraseConflicts } from '../../shared/voiceMatcher';
import { WorkspaceDatabase } from './database';
import { AppLogger } from './logger';
import { NativeHelperBridge } from './nativeHelper';

export interface ShellOpener {
  openExternal(url: string): Promise<void>;
  openPath(filePath: string): Promise<string>;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

const DANGEROUS_EXTENSIONS = new Set(['.bat', '.cmd', '.ps1', '.vbs', '.js', '.jse', '.hta', '.scr', '.msi', '.reg']);

export class WorkspaceLauncher {
  private activeSession: ActiveSession | null = null;

  constructor(
    private db: WorkspaceDatabase,
    private nativeHelper: NativeHelperBridge,
    private shellOpener: ShellOpener,
    private getMonitors: () => MonitorInfo[],
    private logger: AppLogger,
    private onProgress?: (payload: { workspaceId: string; index: number; total: number; item: LaunchItemResult }) => void
  ) {}

  getActiveSession(): ActiveSession | null {
    return this.activeSession;
  }

  async launchWorkspace(workspaceId: string, triggerSource: TriggerSource = 'manual'): Promise<LaunchLog | null> {
    const workspace = this.db.getWorkspace(workspaceId);
    if (!workspace) return null;

    const settings = this.db.getSettings();
    const enabledItems = workspace.items.filter((i) => i.enabled).sort((a, b) => a.orderIndex - b.orderIndex);
    const startTs = Date.now();
    const results: LaunchItemResult[] = [];
    const sessionLaunched: ActiveSession['launchedPids'] = [];
    const monitors = this.getMonitors();

    this.logger.info('Launcher', `Launching workspace "${workspace.name}"`, {
      triggerSource,
      itemCount: enabledItems.length,
    });

    for (let idx = 0; idx < enabledItems.length; idx++) {
      const item = enabledItems[idx];
      const itemStart = Date.now();
      const result = await this.launchSingleItem(item, workspace.smartLaunch, settings.workspaces.restoreWindowLayouts, monitors);
      results.push(result);

      if (result.status === 'launched' && result.pid) {
        sessionLaunched.push({
          pid: result.pid,
          hwnd: result.hwnd,
          name: item.name,
          target: item.target,
          launchedByWorkspaceX: true,
        });
      }

      this.onProgress?.({
        workspaceId: workspace.id,
        index: idx + 1,
        total: enabledItems.length,
        item: result,
      });

      const waitMs = item.delayMs > 0 ? item.delayMs : workspace.launchDelayMs;
      if (idx < enabledItems.length - 1 && waitMs > 0) {
        await delay(Math.min(waitMs, 10000));
      }
      void itemStart;
    }

    if (sessionLaunched.length > 0) {
      this.activeSession = {
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        startedAt: new Date().toISOString(),
        launchedPids: sessionLaunched,
      };
    }

    const succeededItems = results.filter((r) => r.status === 'launched' || r.status === 'reused').length;
    const failedItems = results.filter((r) => r.status === 'failed').length;

    const log = this.db.recordLaunchLog({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      triggerSource,
      totalItems: enabledItems.length,
      succeededItems,
      failedItems,
      durationMs: Date.now() - startTs,
      results,
      launchedAt: new Date().toISOString(),
    });

    return log;
  }

  private async launchSingleItem(
    item: WorkspaceItem,
    smartLaunch: boolean,
    restoreLayout: boolean,
    monitors: MonitorInfo[]
  ): Promise<LaunchItemResult> {
    const t0 = Date.now();
    try {
      if (item.type === 'website') {
        const parsed = new URL(item.target);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          return {
            itemId: item.id,
            name: item.name,
            type: item.type,
            target: item.target,
            status: 'failed',
            message: 'Only http/https URLs are allowed',
            durationMs: Date.now() - t0,
          };
        }
        await this.shellOpener.openExternal(parsed.toString());
        return {
          itemId: item.id,
          name: item.name,
          type: item.type,
          target: item.target,
          status: 'launched',
          durationMs: Date.now() - t0,
        };
      }

      if (item.type === 'file' || item.type === 'folder') {
        if (!fs.existsSync(item.target)) {
          return {
            itemId: item.id,
            name: item.name,
            type: item.type,
            target: item.target,
            status: 'failed',
            message: 'Path not found',
            durationMs: Date.now() - t0,
          };
        }
        const errMsg = await this.shellOpener.openPath(item.target);
        if (errMsg) {
          return {
            itemId: item.id,
            name: item.name,
            type: item.type,
            target: item.target,
            status: 'failed',
            message: errMsg,
            durationMs: Date.now() - t0,
          };
        }
        return {
          itemId: item.id,
          name: item.name,
          type: item.type,
          target: item.target,
          status: 'launched',
          durationMs: Date.now() - t0,
        };
      }

      // Microsoft Store (UWP / MSIX) application launch via explorer shell:AppsFolder
      if (item.target.toLowerCase().startsWith('uwp://')) {
        const appId = item.target.slice('uwp://'.length).trim();
        if (!appId || /[&|<>^"`]/.test(appId)) {
          return {
            itemId: item.id,
            name: item.name,
            type: item.type,
            target: item.target,
            status: 'failed',
            message: 'Invalid Microsoft Store AppID',
            durationMs: Date.now() - t0,
          };
        }
        const child = spawn('explorer.exe', [`shell:AppsFolder\\${appId}`], {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
        });
        child.unref();
        return {
          itemId: item.id,
          name: item.name,
          type: item.type,
          target: item.target,
          status: 'launched',
          pid: child.pid,
          durationMs: Date.now() - t0,
        };
      }

      // Standard Win32 Application launch
      if (!fs.existsSync(item.target)) {
        return {
          itemId: item.id,
          name: item.name,
          type: item.type,
          target: item.target,
          status: 'failed',
          message: 'Application executable not found',
          durationMs: Date.now() - t0,
        };
      }

      // Smart Launch: check if app is already running and reuse its window
      if (smartLaunch && item.target.toLowerCase().endsWith('.exe')) {
        const existing = await this.nativeHelper.focusProcessByExe(item.target);
        if (existing.found && existing.hwnd) {
          if (restoreLayout && item.windowLayout) {
            await this.applyWindowLayout('hwnd', existing.hwnd, item, monitors);
          }
          return {
            itemId: item.id,
            name: item.name,
            type: item.type,
            target: item.target,
            status: 'reused',
            pid: existing.pid,
            hwnd: existing.hwnd,
            durationMs: Date.now() - t0,
          };
        }
      }

      const args = item.arguments
        ? item.arguments.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((s) => s.replace(/^"|"$/g, '')) ?? []
        : [];

      const child = spawn(item.target, args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
        cwd: path.dirname(item.target),
      });
      child.unref();

      const pid = child.pid;
      let hwnd: number | undefined;

      // Attempt DPI-aware multi-monitor placement if configured
      if (restoreLayout && item.windowLayout && pid) {
        for (let attempt = 0; attempt < 6; attempt++) {
          await delay(350);
          const placed = await this.applyWindowLayout('pid', pid, item, monitors);
          if (placed.ok) {
            hwnd = placed.hwnd;
            break;
          }
        }
      }

      return {
        itemId: item.id,
        name: item.name,
        type: item.type,
        target: item.target,
        status: 'launched',
        pid,
        hwnd,
        durationMs: Date.now() - t0,
      };
    } catch (err) {
      this.logger.error('Launcher', `Failed launching item "${item.name}"`, err);
      return {
        itemId: item.id,
        name: item.name,
        type: item.type,
        target: item.target,
        status: 'failed',
        message: (err as Error).message,
        durationMs: Date.now() - t0,
      };
    }
  }

  private async applyWindowLayout(
    mode: 'pid' | 'hwnd',
    id: number,
    item: WorkspaceItem,
    monitors: MonitorInfo[]
  ): Promise<{ ok: boolean; hwnd?: number }> {
    const layout = item.windowLayout;
    if (!layout) return { ok: false };

    // Resolve target monitor with graceful fallback to primary monitor
    const monitor =
      monitors.find((m) => layout.monitorId && m.id === layout.monitorId) ||
      monitors[layout.monitorIndex] ||
      monitors.find((m) => m.isPrimary) ||
      monitors[0];

    let x = layout.x;
    let y = layout.y;
    let width = layout.width;
    let height = layout.height;

    if (monitor) {
      const wa = monitor.workArea;
      x = Math.round(wa.x + layout.relX * wa.width);
      y = Math.round(wa.y + layout.relY * wa.height);
      width = Math.round(Math.max(240, layout.relWidth * wa.width));
      height = Math.round(Math.max(180, layout.relHeight * wa.height));
    }

    return this.nativeHelper.setWindowPlacement(mode, id, x, y, width, height, layout.state);
  }

  /**
   * Smart Close: gracefully sends WM_CLOSE ONLY to applications launched by WorkspaceX
   * during the active session. Never force-kills apps so unsaved work prompts remain intact.
   */
  async smartCloseActiveSession(selectedPids?: number[]): Promise<{ closed: number; skipped: number }> {
    if (!this.activeSession) return { closed: 0, skipped: 0 };

    const targets = this.activeSession.launchedPids.filter(
      (p) => p.launchedByWorkspaceX && (!selectedPids || selectedPids.includes(p.pid))
    );

    let closed = 0;
    let skipped = 0;
    for (const proc of targets) {
      const ok = await this.nativeHelper.closeProcessGracefully(proc.pid);
      if (ok) closed++;
      else skipped++;
    }

    this.activeSession = null;
    return { closed, skipped };
  }

  /**
   * Workspace Health Check: scans all workspaces for missing paths, invalid URLs,
   * hotkey conflicts, duplicate items, and similar/duplicate voice phrases.
   */
  runHealthCheck(workspaces: Workspace[]): HealthIssue[] {
    const issues: HealthIssue[] = [];
    const hotkeyMap = new Map<string, Workspace[]>();

    for (const ws of workspaces) {
      // Track hotkey conflicts
      const hk = ws.hotkey.trim().toLowerCase();
      if (hk) {
        const list = hotkeyMap.get(hk) ?? [];
        list.push(ws);
        hotkeyMap.set(hk, list);
      }

      // Track duplicate items within workspace
      const seenTargets = new Set<string>();

      for (const item of ws.items) {
        const normTarget = item.target.trim().toLowerCase();
        if (seenTargets.has(normTarget)) {
          issues.push({
            id: `dup-${ws.id}-${item.id}`,
            workspaceId: ws.id,
            workspaceName: ws.name,
            itemId: item.id,
            itemName: item.name,
            severity: 'warning',
            code: 'duplicate_item',
            detail: `Duplicate item target: ${item.name}`,
            suggestedFix: 'Remove the duplicate item from this workspace.',
          });
        }
        seenTargets.add(normTarget);

        if (item.type === 'website') {
          try {
            const u = new URL(item.target);
            if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Invalid scheme');
          } catch {
            issues.push({
              id: `url-${ws.id}-${item.id}`,
              workspaceId: ws.id,
              workspaceName: ws.name,
              itemId: item.id,
              itemName: item.name,
              severity: 'error',
              code: 'invalid_url',
              detail: `Invalid URL: ${item.target}`,
              suggestedFix: 'Update the URL to start with https:// or http://.',
            });
          }
        } else if (item.type === 'app' && item.target.toLowerCase().startsWith('uwp://')) {
          const appId = item.target.slice('uwp://'.length).trim();
          if (!appId || !appId.includes('!')) {
            issues.push({
              id: `uwp-${ws.id}-${item.id}`,
              workspaceId: ws.id,
              workspaceName: ws.name,
              itemId: item.id,
              itemName: item.name,
              severity: 'warning',
              code: 'missing_app',
              detail: `Invalid Store AppID: ${item.target}`,
              suggestedFix: 'Re-select this Microsoft Store app from Installed Apps.',
            });
          }
        } else {
          if (!fs.existsSync(item.target)) {
            const code =
              item.type === 'app' ? 'missing_app' : item.type === 'folder' ? 'missing_folder' : 'missing_file';
            issues.push({
              id: `miss-${ws.id}-${item.id}`,
              workspaceId: ws.id,
              workspaceName: ws.name,
              itemId: item.id,
              itemName: item.name,
              severity: 'error',
              code,
              detail: item.target,
              suggestedFix: 'Relocate the missing application or path.',
            });
          }
        }
      }
    }

    for (const [hk, list] of hotkeyMap.entries()) {
      if (list.length > 1) {
        for (const ws of list) {
          issues.push({
            id: `hk-${hk}-${ws.id}`,
            workspaceId: ws.id,
            workspaceName: ws.name,
            severity: 'warning',
            code: 'hotkey_conflict',
            detail: `Shortcut "${ws.hotkey}" is shared by ${list.map((w) => w.name).join(', ')}`,
            suggestedFix: 'Assign a unique keyboard shortcut.',
          });
        }
      }
    }

    const voiceConflicts = detectPhraseConflicts(workspaces);
    for (const vc of voiceConflicts) {
      const ws = workspaces.find((w) => w.name === vc.workspaceA);
      if (ws) {
        issues.push({
          id: `vc-${ws.id}-${vc.phraseA}-${vc.phraseB}`,
          workspaceId: ws.id,
          workspaceName: ws.name,
          severity: 'warning',
          code: 'duplicate_voice_phrase',
          detail: `"${vc.phraseA}" is very similar to "${vc.phraseB}" (${vc.workspaceB})`,
          suggestedFix: 'Use distinct voice phrases to avoid accidental launches.',
        });
      }
    }

    return issues;
  }

  /**
   * Build a clean, sanitized .wsx export bundle.
   */
  buildWsxExport(workspace: Workspace): WsxExportFile {
    return {
      format: 'workspacex-bundle',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      exportedBy: 'WorkspaceX 2.0.0',
      workspace: {
        name: workspace.name,
        description: workspace.description,
        icon: workspace.icon,
        color: workspace.color,
        category: workspace.category,
        launchDelayMs: workspace.launchDelayMs,
        smartLaunch: workspace.smartLaunch,
        focusConfig: workspace.focusConfig,
        items: workspace.items.map(({ id: _id, workspaceId: _ws, iconDataUrl: _ic, ...rest }) => rest),
        voicePhrases: workspace.voicePhrases.map((v) => ({ phrase: v.phrase, language: v.language })),
      },
    };
  }

  /**
   * Validates a .wsx file before import, flagging executable scripts, missing local paths,
   * or unsafe URL schemes. Never auto-launches imported items.
   */
  inspectWsxFile(filePath: string): WsxImportPreview {
    const warnings: string[] = [];
    const errors: string[] = [];

    if (!fs.existsSync(filePath)) {
      return { valid: false, filePath, warnings, errors: ['File not found'] };
    }

    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as WsxExportFile;

      if (parsed.format !== 'workspacex-bundle' || !parsed.workspace?.name || !Array.isArray(parsed.workspace.items)) {
        errors.push('Invalid WorkspaceX (.wsx) file structure.');
        return { valid: false, filePath, warnings, errors };
      }

      for (const item of parsed.workspace.items) {
        if (item.type === 'website') {
          try {
            const u = new URL(item.target);
            if (!['http:', 'https:'].includes(u.protocol)) {
              errors.push(`Blocked unsafe URL protocol in "${item.name}": ${u.protocol}`);
            }
          } catch {
            warnings.push(`Malformed URL in "${item.name}": ${item.target}`);
          }
        } else if (item.type === 'app' && item.target.toLowerCase().startsWith('uwp://')) {
          // Valid Microsoft Store AppUserModelID target; skip local file check
        } else {
          const ext = path.extname(item.target).toLowerCase();
          if (DANGEROUS_EXTENSIONS.has(ext)) {
            warnings.push(`Executable/script file detected ("${item.name}" -> ${ext}). Verify trust before running.`);
          }
          if (!fs.existsSync(item.target)) {
            warnings.push(`Path does not exist on this PC: "${item.name}" (${item.target})`);
          }
        }
      }

      return {
        valid: errors.length === 0,
        filePath,
        bundle: parsed,
        warnings,
        errors,
      };
    } catch (err) {
      return {
        valid: false,
        filePath,
        warnings,
        errors: [`Unable to parse .wsx file: ${(err as Error).message}`],
      };
    }
  }
}

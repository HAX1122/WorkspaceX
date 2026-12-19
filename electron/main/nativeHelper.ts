import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CapturedWindow, InstalledApp } from '../../shared/types';

export interface HelperResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  found?: boolean;
  pid?: number;
  hwnd?: number;
  iconDataUrl?: string | null;
  closedGracefully?: boolean;
}

export class NativeHelperBridge {
  private helperPath: string;
  private iconCache = new Map<string, string | null>();
  private installedAppsCache: { fetchedAt: number; apps: InstalledApp[] } | null = null;

  constructor(helperPath: string) {
    this.helperPath = helperPath;
  }

  isAvailable(): boolean {
    return fs.existsSync(this.helperPath);
  }

  private run<T = unknown>(args: string[], stdinText?: string, timeoutMs = 15000): Promise<HelperResponse<T>> {
    return new Promise((resolve) => {
      if (!this.isAvailable()) {
        resolve({ ok: false, error: `Native helper missing at ${this.helperPath}` });
        return;
      }

      const child = execFile(
        this.helperPath,
        args,
        {
          windowsHide: true,
          timeout: timeoutMs,
          maxBuffer: 24 * 1024 * 1024,
          encoding: 'utf8',
        },
        (error, stdout) => {
          if (error && !stdout) {
            resolve({ ok: false, error: error.message });
            return;
          }
          try {
            const trimmed = (stdout || '').trim();
            const parsed = JSON.parse(trimmed) as HelperResponse<T>;
            resolve(parsed);
          } catch (parseErr) {
            resolve({ ok: false, error: `Invalid helper response: ${(parseErr as Error).message}` });
          }
        }
      );

      if (stdinText !== undefined && child.stdin) {
        child.stdin.write(stdinText, 'utf8');
        child.stdin.end();
      }
    });
  }

  async listOpenWindows(): Promise<CapturedWindow[]> {
    const res = await this.run<Array<Omit<CapturedWindow, 'monitorIndex'>>>(['list-windows']);
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data.map((w) => ({ ...w, monitorIndex: 0 }));
  }

  async setWindowPlacement(
    mode: 'pid' | 'hwnd',
    id: number,
    x: number,
    y: number,
    width: number,
    height: number,
    state: 'normal' | 'maximized' | 'minimized'
  ): Promise<{ ok: boolean; hwnd?: number; error?: string }> {
    const res = await this.run([
      'set-window',
      mode,
      String(id),
      String(Math.round(x)),
      String(Math.round(y)),
      String(Math.round(width)),
      String(Math.round(height)),
      state,
    ]);
    return { ok: Boolean(res.ok), hwnd: res.hwnd, error: res.error };
  }

  async focusProcessByExe(exePath: string): Promise<{ found: boolean; pid?: number; hwnd?: number }> {
    const res = await this.run(['focus-process', exePath]);
    return { found: Boolean(res.ok && res.found), pid: res.pid, hwnd: res.hwnd };
  }

  async closeProcessGracefully(pid: number): Promise<boolean> {
    const res = await this.run(['close-pid', String(pid)]);
    return Boolean(res.ok && res.closedGracefully);
  }

  async extractIcon(filePath: string): Promise<string | null> {
    const key = filePath.toLowerCase();
    if (this.iconCache.has(key)) return this.iconCache.get(key) ?? null;
    const res = await this.run(['extract-icon', filePath], undefined, 6000);
    const dataUrl = res.ok && res.iconDataUrl ? res.iconDataUrl : null;
    this.iconCache.set(key, dataUrl);
    return dataUrl;
  }

  async listInstalledApps(forceRefresh = false): Promise<InstalledApp[]> {
    if (!forceRefresh && this.installedAppsCache && Date.now() - this.installedAppsCache.fetchedAt < 5 * 60 * 1000) {
      return this.installedAppsCache.apps;
    }
    const res = await this.run<InstalledApp[]>(['installed-apps'], undefined, 25000);
    const apps = res.ok && Array.isArray(res.data) ? res.data : [];
    this.installedAppsCache = { fetchedAt: Date.now(), apps };
    return apps;
  }

  async getWifiSsid(): Promise<string> {
    const res = await this.run<string>(['wifi-ssid'], undefined, 5000);
    return res.ok && typeof res.data === 'string' ? res.data : '';
  }

  async dpapiProtect(plainText: string): Promise<string | null> {
    const res = await this.run<string>(['dpapi-protect'], plainText, 5000);
    return res.ok && typeof res.data === 'string' ? res.data : null;
  }

  async dpapiUnprotect(cipherBase64: string): Promise<string | null> {
    const res = await this.run<string>(['dpapi-unprotect'], cipherBase64, 5000);
    return res.ok && typeof res.data === 'string' ? res.data : null;
  }
}

export function resolveNativeHelperPath(isPackaged: boolean, resourcesPath: string): string {
  if (isPackaged) {
    return path.join(resourcesPath, 'WorkspaceX.NativeHelper.exe');
  }
  return path.join(process.cwd(), 'resources', 'WorkspaceX.NativeHelper.exe');
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { WorkspaceDatabase } from '../electron/main/database';
import { buildDiagnosticReportMarkdown } from '../electron/main/diagnostics';
import { WorkspaceLauncher } from '../electron/main/launcher';
import { AppLogger } from '../electron/main/logger';
import { NativeHelperBridge } from '../electron/main/nativeHelper';
import { compareSemver } from '../electron/main/updater';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx2-launcher-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
});

describe('Health Check, .wsx Sharing Security, Logger Redaction & Semver', () => {
  it('detects missing apps, invalid URLs, duplicate items, and hotkey conflicts', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);
    const logger = new AppLogger(dir, true);
    const launcher = new WorkspaceLauncher(
      db,
      new NativeHelperBridge('nonexistent.exe'),
      { openExternal: async () => {}, openPath: async () => '' },
      () => [],
      logger
    );

    const ws1 = db.saveWorkspace({
      name: 'Broken WS',
      hotkey: 'Ctrl+Alt+1',
      items: [
        {
          id: '',
          workspaceId: '',
          type: 'app',
          name: 'Ghost App',
          target: 'C:\\DoesNotExist\\ghost.exe',
          orderIndex: 0,
          delayMs: 100,
          enabled: true,
        },
        {
          id: '',
          workspaceId: '',
          type: 'website',
          name: 'Bad URL',
          target: 'javascript:alert(1)',
          orderIndex: 1,
          delayMs: 100,
          enabled: true,
        },
        {
          id: '',
          workspaceId: '',
          type: 'website',
          name: 'Bad URL Dup',
          target: 'javascript:alert(1)',
          orderIndex: 2,
          delayMs: 100,
          enabled: true,
        },
      ],
    });

    db.saveWorkspace({
      name: 'Conflicting Hotkey WS',
      hotkey: 'Ctrl+Alt+1',
      items: [],
    });

    const issues = launcher.runHealthCheck(db.listWorkspaces());
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('missing_app');
    expect(codes).toContain('invalid_url');
    expect(codes).toContain('duplicate_item');
    expect(codes).toContain('hotkey_conflict');

    // .wsx export + security inspection
    const bundle = launcher.buildWsxExport(ws1);
    const wsxPath = path.join(dir, 'test.wsx');
    fs.writeFileSync(wsxPath, JSON.stringify(bundle), 'utf8');
    const preview = launcher.inspectWsxFile(wsxPath);
    expect(preview.valid).toBe(false); // Blocked javascript: URL
    expect(preview.errors.some((e) => e.includes('unsafe URL protocol'))).toBe(true);
    expect(preview.warnings.some((w) => w.includes('Path does not exist'))).toBe(true);

    db.close();
  });

  it('redacts personal paths and tokens inside log files', () => {
    const dir = makeTempDir();
    const logger = new AppLogger(dir, true);
    logger.info('SecurityTest', `Opening ${os.homedir()}\\secret.txt with Bearer abc123456 token=mySecret`);
    const content = logger.readRecentLogs(10);
    expect(content).toContain('%USERPROFILE%');
    expect(content).toContain('Bearer [REDACTED]');
    expect(content).toContain('token=[REDACTED]');
    expect(content).not.toContain('mySecret');
  });

  it('validates Microsoft Store UWP/MSIX targets in Health Check and .wsx inspection', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);
    const logger = new AppLogger(dir, true);
    const launcher = new WorkspaceLauncher(
      db,
      new NativeHelperBridge('nonexistent.exe'),
      { openExternal: async () => {}, openPath: async () => '' },
      () => [],
      logger
    );

    const ws = db.saveWorkspace({
      name: 'Store Apps WS',
      items: [
        {
          id: '',
          workspaceId: '',
          type: 'app',
          name: 'Calculator',
          target: 'uwp://Microsoft.WindowsCalculator_8wekyb3d8bbwe!App',
          orderIndex: 0,
          delayMs: 100,
          enabled: true,
        },
        {
          id: '',
          workspaceId: '',
          type: 'app',
          name: 'Malformed UWP',
          target: 'uwp://broken-no-bang',
          orderIndex: 1,
          delayMs: 100,
          enabled: true,
        },
      ],
    });

    const issues = launcher.runHealthCheck(db.listWorkspaces());
    expect(issues.some((i) => i.itemName === 'Calculator')).toBe(false);
    expect(issues.some((i) => i.itemName === 'Malformed UWP')).toBe(true);

    const bundle = launcher.buildWsxExport(ws);
    const wsxPath = path.join(dir, 'store.wsx');
    fs.writeFileSync(wsxPath, JSON.stringify(bundle), 'utf8');
    const preview = launcher.inspectWsxFile(wsxPath);
    expect(preview.valid).toBe(true);
    expect(preview.warnings).toHaveLength(0);

    db.close();
  });

  it('generates privacy-redacted diagnostic report containing topology, health & logs', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);
    const logger = new AppLogger(dir, true);
    const nativeHelper = new NativeHelperBridge('nonexistent.exe');
    const launcher = new WorkspaceLauncher(
      db,
      nativeHelper,
      { openExternal: async () => {}, openPath: async () => '' },
      () => [],
      logger
    );

    logger.error('TestScope', `Crash near ${os.homedir()}\\private.txt token=superSecret123`);
    const report = buildDiagnosticReportMarkdown({
      appVersion: '2.0.0',
      startupMs: 240,
      shortcutConflicts: ['Quick Launcher: Alt+Space'],
      userNote: `Issue on ${os.homedir()}\\Desktop`,
      db,
      launcher,
      logger,
      nativeHelper,
      monitors: [
        {
          index: 0,
          id: '1',
          label: 'Primary',
          isPrimary: true,
          bounds: { x: 0, y: 0, width: 2560, height: 1440 },
          workArea: { x: 0, y: 0, width: 2560, height: 1400 },
          scaleFactor: 1.25,
        },
      ],
      voiceStatus: {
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
      },
    });

    expect(report).toContain('# WorkspaceX Diagnostic Report');
    expect(report).toContain('2560×1440');
    expect(report).toContain('Scale 125%');
    expect(report).toContain('Quick Launcher: Alt+Space');
    expect(report).toContain('%USERPROFILE%');
    expect(report).toContain('token=[REDACTED]');
    expect(report).not.toContain('superSecret123');

    db.close();
  });

  it('compares semantic versions accurately', () => {
    expect(compareSemver('2.0.0', '1.0.0')).toBeGreaterThan(0);
    expect(compareSemver('v2.1.0', '2.0.9')).toBeGreaterThan(0);
    expect(compareSemver('2.0.0', '2.0.0')).toBe(0);
    expect(compareSemver('1.9.5', '2.0.0')).toBeLessThan(0);
  });
});

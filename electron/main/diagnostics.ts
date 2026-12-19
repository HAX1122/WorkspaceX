import fs from 'node:fs';
import os from 'node:os';
import type { MonitorInfo, VoiceStatus } from '../../shared/types';
import type { WorkspaceDatabase } from './database';
import type { WorkspaceLauncher } from './launcher';
import type { AppLogger } from './logger';
import type { NativeHelperBridge } from './nativeHelper';

export interface DiagnosticContext {
  appVersion: string;
  startupMs: number;
  shortcutConflicts: string[];
  userNote?: string;
  db: WorkspaceDatabase;
  launcher: WorkspaceLauncher;
  logger: AppLogger;
  nativeHelper: NativeHelperBridge;
  monitors: MonitorInfo[];
  voiceStatus: VoiceStatus;
}

/**
 * Redacts personal home paths, usernames, and credential patterns from diagnostic output.
 */
export function redactDiagnosticText(input: string): string {
  let out = input;
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  out = out.replace(/(password|token|secret|apikey|api_key)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');
  const home = os.homedir();
  if (home) {
    const escaped = home.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), '%USERPROFILE%');
  }
  const user = os.userInfo().username;
  if (user && user.length >= 2) {
    const escapedUser = user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\\\Users\\\\${escapedUser}`, 'gi'), '\\Users\\%USER%');
  }
  return out;
}

/**
 * Generates a structured, privacy-safe Markdown diagnostic report ready to share with the developer.
 */
export function buildDiagnosticReportMarkdown(ctx: DiagnosticContext): string {
  const settings = ctx.db.getSettings();
  const workspaces = ctx.db.listWorkspaces();
  const automations = ctx.db.listAutomations();
  const backups = ctx.db.listBackups();
  const logs = ctx.db.listLaunchLogs(10);
  const healthIssues = ctx.launcher.runHealthCheck(workspaces);
  const mem = process.memoryUsage();

  let dbSizeKb = 0;
  try {
    if (fs.existsSync(ctx.db.dbPath)) {
      dbSizeKb = Math.round(fs.statSync(ctx.db.dbPath).size / 1024);
    }
  } catch {
    dbSizeKb = -1;
  }

  const itemCounts = { app: 0, uwp: 0, website: 0, file: 0, folder: 0 };
  for (const ws of workspaces) {
    for (const item of ws.items) {
      if (item.type === 'app' && item.target.toLowerCase().startsWith('uwp://')) itemCounts.uwp++;
      else if (item.type in itemCounts) itemCounts[item.type as keyof typeof itemCounts]++;
    }
  }

  const lines: string[] = [
    '# WorkspaceX Diagnostic Report',
    '',
    `- **Generated At:** ${new Date().toISOString()}`,
    `- **App Version:** ${ctx.appVersion}`,
    `- **Runtime:** Electron ${process.versions.electron || 'N/A'} · Chromium ${process.versions.chrome || 'N/A'} · Node ${process.versions.node}`,
    `- **OS:** ${os.platform()} ${os.release()} (${os.arch()})`,
    `- **Native Win32 Helper:** ${ctx.nativeHelper.isAvailable() ? 'Available' : 'MISSING'}`,
    `- **Performance:** Startup ${ctx.startupMs} ms · RSS ${Math.round(mem.rss / (1024 * 1024))} MB · Heap ${Math.round(mem.heapUsed / (1024 * 1024))} MB`,
    '',
  ];

  if (ctx.userNote && ctx.userNote.trim()) {
    lines.push('## User Problem Description', '', redactDiagnosticText(ctx.userNote.trim()), '');
  }

  lines.push(
    '## Displays & DPI Topology',
    '',
    ...ctx.monitors.map(
      (m) =>
        `- **Display #${m.index + 1}**${m.isPrimary ? ' (Primary)' : ''}: ${m.bounds.width}×${m.bounds.height} · WorkArea ${m.workArea.width}×${m.workArea.height} · Scale ${Math.round(m.scaleFactor * 100)}%`
    ),
    '',
    '## Configuration Summary (Sanitized)',
    '',
    `- **Language / Theme / ReducedMotion:** \`${settings.general.language}\` / \`${settings.appearance.theme}\` / \`${settings.appearance.reducedMotion}\``,
    `- **Background Mode:** minimizeToTray=\`${settings.background.minimizeToTrayOnClose}\`, startup=\`${settings.background.launchAtStartup}\`, startMinimized=\`${settings.background.startMinimized}\``,
    `- **Voice Control:** enabled=\`${ctx.voiceStatus.enabled}\`, listening=\`${ctx.voiceStatus.listening}\`, mode=\`${ctx.voiceStatus.mode}\`, engine=\`${ctx.voiceStatus.engine}\`, whisperReady=\`${ctx.voiceStatus.whisperModelReady}\`, lockPaused=\`${ctx.voiceStatus.pausedByLockScreen}\`, error=\`${ctx.voiceStatus.error || 'none'}\``,
    `- **Global Shortcuts:** Quick=\`${settings.shortcuts.quickLauncher}\`, Capture=\`${settings.shortcuts.captureSession}\`, VoiceMute=\`${settings.shortcuts.toggleVoiceMute}\`, PTT=\`${settings.shortcuts.pushToTalk}\`, Mini=\`${settings.shortcuts.toggleMiniMode}\``,
    `- **Shortcut Conflicts:** ${ctx.shortcutConflicts.length ? ctx.shortcutConflicts.join(' | ') : 'None'}`,
    `- **Automation:** enabled=\`${settings.automation.enabled}\`, rules=\`${automations.length}\``,
    '',
    '## Database & Health Summary',
    '',
    `- **SQLite DB:** ${dbSizeKb} KB (WAL mode) · Backups: ${backups.length}`,
    `- **Workspaces:** ${workspaces.length} total · Items: ${itemCounts.app} desktop apps, ${itemCounts.uwp} Store apps, ${itemCounts.website} websites, ${itemCounts.file} files, ${itemCounts.folder} folders`,
    `- **Health Issues (${healthIssues.length}):**`
  );

  if (healthIssues.length === 0) {
    lines.push('  - None (all healthy)');
  } else {
    for (const issue of healthIssues.slice(0, 25)) {
      lines.push(`  - [${issue.severity.toUpperCase()}] \`${issue.code}\`: ${redactDiagnosticText(issue.detail)}`);
    }
  }

  lines.push('', '## Recent Launch Logs (Last 10)', '');
  if (logs.length === 0) {
    lines.push('- No launches recorded yet.');
  } else {
    for (const l of logs) {
      const failedMsgs = l.results
        .filter((r) => r.status === 'failed')
        .map((r) => `${r.type}: ${redactDiagnosticText(r.message || 'failed')}`)
        .join('; ');
      lines.push(
        `- \`${l.launchedAt}\` · source=\`${l.triggerSource}\` · ${l.succeededItems}/${l.totalItems} ok (${l.durationMs}ms)${failedMsgs ? ` · failures: ${failedMsgs}` : ''}`
      );
    }
  }

  const recentLogs = redactDiagnosticText(ctx.logger.readRecentLogs(200) || '(empty)');
  lines.push('', '## Application Log Tail (Redacted)', '', '```text', recentLogs, '```', '');

  return lines.join('\n');
}

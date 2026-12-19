import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type LogLevel = 'info' | 'warn' | 'error';

export class AppLogger {
  private logFilePath: string;
  private redactPaths: boolean;

  constructor(baseDir: string, redactPaths = true) {
    const logsDir = path.join(baseDir, 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    this.logFilePath = path.join(logsDir, 'workspacex.log');
    this.redactPaths = redactPaths;
  }

  setRedactPaths(redact: boolean): void {
    this.redactPaths = redact;
  }

  private sanitize(text: string): string {
    let out = text;
    // Redact obvious secret tokens / auth headers / passwords
    out = out.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
    out = out.replace(/(password|token|secret|apikey|api_key)\s*[:=]\s*\S+/gi, '$1=[REDACTED]');

    if (this.redactPaths) {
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
    }
    return out;
  }

  log(level: LogLevel, scope: string, message: string, meta?: unknown): void {
    const ts = new Date().toISOString();
    const metaStr = meta !== undefined ? ` | ${this.safeStringify(meta)}` : '';
    const line = `[${ts}] [${level.toUpperCase()}] [${scope}] ${this.sanitize(message + metaStr)}\n`;
    try {
      // Rotate if > 4 MB
      if (fs.existsSync(this.logFilePath)) {
        const stat = fs.statSync(this.logFilePath);
        if (stat.size > 4 * 1024 * 1024) {
          const prevPath = this.logFilePath + '.1';
          if (fs.existsSync(prevPath)) fs.unlinkSync(prevPath);
          fs.renameSync(this.logFilePath, prevPath);
        }
      }
      fs.appendFileSync(this.logFilePath, line, 'utf8');
    } catch {
      // Never crash the app due to logging failure
    }
  }

  info(scope: string, message: string, meta?: unknown): void {
    this.log('info', scope, message, meta);
  }

  warn(scope: string, message: string, meta?: unknown): void {
    this.log('warn', scope, message, meta);
  }

  error(scope: string, message: string, meta?: unknown): void {
    this.log('error', scope, message, meta);
  }

  getLogPath(): string {
    return this.logFilePath;
  }

  readRecentLogs(maxLines = 150): string {
    try {
      if (!fs.existsSync(this.logFilePath)) return '';
      const lines = fs.readFileSync(this.logFilePath, 'utf8').split(/\r?\n/).filter(Boolean);
      return lines.slice(-maxLines).join('\n');
    } catch {
      return '';
    }
  }

  private safeStringify(value: unknown): string {
    try {
      if (value instanceof Error) return `${value.name}: ${value.message}`;
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
}

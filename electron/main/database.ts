import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  AppSettings,
  AutomationRule,
  BackupEntry,
  DEFAULT_FOCUS_CONFIG,
  DEFAULT_SETTINGS,
  EXTRA_SLOT_PRICE_SAR,
  FocusSession,
  FREE_WORKSPACE_LIMIT,
  LaunchLog,
  LicenseStatus,
  RedeemedLicenseEntry,
  UsageInsights,
  VoicePhrase,
  Workspace,
  WorkspaceItem,
  WorkspaceVersion,
} from '../../shared/types';
import { DISCORD_PURCHASE_URL, verifyWorkspaceXLicenseCode } from './license';

function deepMergeSettings(base: AppSettings, override: Partial<AppSettings>): AppSettings {
  return {
    general: { ...base.general, ...(override.general ?? {}) },
    appearance: { ...base.appearance, ...(override.appearance ?? {}) },
    workspaces: { ...base.workspaces, ...(override.workspaces ?? {}) },
    voice: { ...base.voice, ...(override.voice ?? {}) },
    background: { ...base.background, ...(override.background ?? {}) },
    shortcuts: { ...base.shortcuts, ...(override.shortcuts ?? {}) },
    automation: { ...base.automation, ...(override.automation ?? {}) },
    notifications: { ...base.notifications, ...(override.notifications ?? {}) },
    privacy: { ...base.privacy, ...(override.privacy ?? {}) },
    backup: { ...base.backup, ...(override.backup ?? {}) },
    updates: { ...base.updates, ...(override.updates ?? {}) },
  };
}

export class WorkspaceDatabase {
  private db: DatabaseSync;
  public readonly dbPath: string;
  public readonly backupsDir: string;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.backupsDir = path.join(dataDir, 'backups');
    fs.mkdirSync(this.backupsDir, { recursive: true });
    this.dbPath = path.join(dataDir, 'workspacex.db');

    // If an existing DB is found without v2 metadata, take a pre-upgrade safety backup first!
    const preExisted = fs.existsSync(this.dbPath);
    this.db = new DatabaseSync(this.dbPath);
    this.configurePragmas();

    if (preExisted && this.needsMigration()) {
      this.createBackup('pre-v2-upgrade', false);
    }

    this.initializeSchema();
    this.migrateLegacyV1DataIfPresent();
  }

  private configurePragmas(): void {
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  private needsMigration(): boolean {
    try {
      const row = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='wx2_meta'")
        .get() as { name?: string } | undefined;
      return !row?.name;
    } catch {
      return false;
    }
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS wx2_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wx2_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wx2_workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT 'Layers',
        color TEXT NOT NULL DEFAULT '#6A63E9',
        category TEXT NOT NULL DEFAULT 'General',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        hotkey TEXT NOT NULL DEFAULT '',
        launch_delay_ms INTEGER NOT NULL DEFAULT 400,
        smart_launch INTEGER NOT NULL DEFAULT 1,
        focus_config_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_launched_at TEXT,
        launch_count INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS wx2_workspace_items (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        target TEXT NOT NULL,
        arguments TEXT DEFAULT '',
        icon_data_url TEXT,
        order_index INTEGER NOT NULL DEFAULT 0,
        delay_ms INTEGER NOT NULL DEFAULT 250,
        enabled INTEGER NOT NULL DEFAULT 1,
        window_layout_json TEXT,
        FOREIGN KEY (workspace_id) REFERENCES wx2_workspaces(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_wx2_items_ws ON wx2_workspace_items(workspace_id, order_index);

      CREATE TABLE IF NOT EXISTS wx2_voice_phrases (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        phrase TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'ar',
        fingerprints_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        FOREIGN KEY (workspace_id) REFERENCES wx2_workspaces(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_wx2_voice_ws ON wx2_voice_phrases(workspace_id);

      CREATE TABLE IF NOT EXISTS wx2_workspace_versions (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        change_summary TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (workspace_id) REFERENCES wx2_workspaces(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_wx2_versions_ws ON wx2_workspace_versions(workspace_id, version_number DESC);

      CREATE TABLE IF NOT EXISTS wx2_automations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        trigger_type TEXT NOT NULL,
        trigger_config_json TEXT NOT NULL,
        conditions_json TEXT NOT NULL DEFAULT '[]',
        action_type TEXT NOT NULL DEFAULT 'launch_workspace',
        workspace_id TEXT NOT NULL,
        last_triggered_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (workspace_id) REFERENCES wx2_workspaces(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS wx2_launch_logs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        workspace_name TEXT NOT NULL,
        trigger_source TEXT NOT NULL,
        total_items INTEGER NOT NULL,
        succeeded_items INTEGER NOT NULL,
        failed_items INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        results_json TEXT NOT NULL,
        launched_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_wx2_logs_time ON wx2_launch_logs(launched_at DESC);

      CREATE TABLE IF NOT EXISTS wx2_focus_sessions (
        id TEXT PRIMARY KEY,
        workspace_id TEXT,
        workspace_name TEXT NOT NULL,
        mode TEXT NOT NULL,
        planned_minutes INTEGER NOT NULL,
        completed_minutes INTEGER NOT NULL DEFAULT 0,
        completed INTEGER NOT NULL DEFAULT 0,
        started_at TEXT NOT NULL,
        ended_at TEXT
      );

      CREATE TABLE IF NOT EXISTS wx2_licenses (
        key_id TEXT PRIMARY KEY,
        code_preview TEXT NOT NULL,
        slots INTEGER NOT NULL,
        raw_code TEXT NOT NULL,
        redeemed_at TEXT NOT NULL
      );
    `);

    this.db
      .prepare("INSERT OR REPLACE INTO wx2_meta (key, value) VALUES ('schema_version', '2.0.0')")
      .run();
  }

  /**
   * Non-destructively imports any workspaces/items from v1 tables (`workspaces`, `workspace_items`)
   * if a user upgrades an existing v1 database.
   */
  private migrateLegacyV1DataIfPresent(): void {
    try {
      const migrated = this.db
        .prepare("SELECT value FROM wx2_meta WHERE key='v1_migrated'")
        .get() as { value?: string } | undefined;
      if (migrated?.value === '1') return;

      const legacyTable = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workspaces'")
        .get() as { name?: string } | undefined;
      if (!legacyTable?.name) {
        this.db.prepare("INSERT OR REPLACE INTO wx2_meta (key, value) VALUES ('v1_migrated', '1')").run();
        return;
      }

      const legacyRows = this.db.prepare('SELECT * FROM workspaces').all() as Array<Record<string, unknown>>;
      const now = new Date().toISOString();

      for (const row of legacyRows) {
        const wsId = String(row.id ?? crypto.randomUUID());
        const existing = this.db.prepare('SELECT id FROM wx2_workspaces WHERE id = ?').get(wsId);
        if (existing) continue;

        this.db
          .prepare(
            `INSERT INTO wx2_workspaces
            (id, name, description, icon, color, category, is_favorite, hotkey, launch_delay_ms, smart_launch, focus_config_json, created_at, updated_at, launch_count, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 0)`
          )
          .run(
            wsId,
            String(row.name ?? 'Migrated Workspace'),
            String(row.description ?? ''),
            'Layers',
            String(row.color ?? '#6A63E9'),
            String(row.category ?? 'General'),
            Number(row.is_favorite ?? 0) ? 1 : 0,
            String(row.hotkey ?? row.shortcut ?? ''),
            400,
            JSON.stringify(DEFAULT_FOCUS_CONFIG),
            String(row.created_at ?? now),
            now,
            Number(row.launch_count ?? 0)
          );

        // Migrate legacy items if table exists
        const legacyItemsTable = this.db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='workspace_items'")
          .get() as { name?: string } | undefined;
        if (legacyItemsTable?.name) {
          const items = this.db
            .prepare('SELECT * FROM workspace_items WHERE workspace_id = ?')
            .all(row.id as string | number) as Array<Record<string, unknown>>;
          items.forEach((it, idx) => {
            const rawType = String(it.item_type ?? it.type ?? 'app').toLowerCase();
            const type = ['app', 'website', 'file', 'folder'].includes(rawType) ? rawType : 'app';
            this.db
              .prepare(
                `INSERT INTO wx2_workspace_items
                (id, workspace_id, type, name, target, arguments, order_index, delay_ms, enabled)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
              )
              .run(
                crypto.randomUUID(),
                wsId,
                type,
                String(it.name ?? it.title ?? 'Item'),
                String(it.path ?? it.target ?? it.url ?? ''),
                String(it.arguments ?? it.args ?? ''),
                Number(it.order_index ?? it.sort_order ?? idx),
                Number(it.delay_ms ?? 250)
              );
          });
        }
      }

      this.db.prepare("INSERT OR REPLACE INTO wx2_meta (key, value) VALUES ('v1_migrated', '1')").run();
    } catch {
      // Never block app startup on unexpected legacy column shapes
    }
  }

  // ── Settings ───────────────────────────────────────────────────────────────

  getSettings(): AppSettings {
    const row = this.db
      .prepare("SELECT value_json FROM wx2_settings WHERE key = 'app_settings'")
      .get() as { value_json?: string } | undefined;
    if (!row?.value_json) return structuredClone(DEFAULT_SETTINGS);
    try {
      const parsed = JSON.parse(row.value_json) as Partial<AppSettings>;
      return deepMergeSettings(DEFAULT_SETTINGS, parsed);
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  }

  saveSettings(partial: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const merged = deepMergeSettings(current, partial);
    this.db
      .prepare('INSERT OR REPLACE INTO wx2_settings (key, value_json, updated_at) VALUES (?, ?, ?)')
      .run('app_settings', JSON.stringify(merged), new Date().toISOString());
    return merged;
  }

  resetSettingsSection<K extends keyof AppSettings>(section: K): AppSettings {
    const current = this.getSettings();
    const next: AppSettings = {
      ...current,
      [section]: structuredClone(DEFAULT_SETTINGS[section]),
    };
    this.db
      .prepare('INSERT OR REPLACE INTO wx2_settings (key, value_json, updated_at) VALUES (?, ?, ?)')
      .run('app_settings', JSON.stringify(next), new Date().toISOString());
    return next;
  }

  // ── Workspaces ─────────────────────────────────────────────────────────────

  listWorkspaces(): Workspace[] {
    const rows = this.db
      .prepare('SELECT * FROM wx2_workspaces ORDER BY is_favorite DESC, sort_order ASC, updated_at DESC')
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => this.hydrateWorkspace(r));
  }

  getWorkspace(id: string): Workspace | null {
    const row = this.db.prepare('SELECT * FROM wx2_workspaces WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.hydrateWorkspace(row) : null;
  }

  private hydrateWorkspace(r: Record<string, unknown>): Workspace {
    const wsId = String(r.id);
    const itemRows = this.db
      .prepare('SELECT * FROM wx2_workspace_items WHERE workspace_id = ? ORDER BY order_index ASC')
      .all(wsId) as Array<Record<string, unknown>>;

    const phraseRows = this.db
      .prepare('SELECT * FROM wx2_voice_phrases WHERE workspace_id = ? ORDER BY created_at ASC')
      .all(wsId) as Array<Record<string, unknown>>;

    const items: WorkspaceItem[] = itemRows.map((it) => ({
      id: String(it.id),
      workspaceId: wsId,
      type: String(it.type) as WorkspaceItem['type'],
      name: String(it.name),
      target: String(it.target),
      arguments: String(it.arguments ?? ''),
      iconDataUrl: it.icon_data_url ? String(it.icon_data_url) : null,
      orderIndex: Number(it.order_index ?? 0),
      delayMs: Number(it.delay_ms ?? 250),
      enabled: Number(it.enabled ?? 1) === 1,
      windowLayout: it.window_layout_json ? JSON.parse(String(it.window_layout_json)) : null,
    }));

    const voicePhrases: VoicePhrase[] = phraseRows.map((vp) => ({
      id: String(vp.id),
      workspaceId: wsId,
      phrase: String(vp.phrase),
      language: String(vp.language ?? 'ar') as VoicePhrase['language'],
      fingerprints: vp.fingerprints_json ? JSON.parse(String(vp.fingerprints_json)) : [],
      createdAt: String(vp.created_at),
    }));

    let focusConfig = structuredClone(DEFAULT_FOCUS_CONFIG);
    try {
      if (r.focus_config_json) focusConfig = { ...focusConfig, ...JSON.parse(String(r.focus_config_json)) };
    } catch {
      // use default
    }

    return {
      id: wsId,
      name: String(r.name),
      description: String(r.description ?? ''),
      icon: String(r.icon ?? 'Layers'),
      color: String(r.color ?? '#6A63E9'),
      category: String(r.category ?? 'General'),
      isFavorite: Number(r.is_favorite ?? 0) === 1,
      hotkey: String(r.hotkey ?? ''),
      launchDelayMs: Number(r.launch_delay_ms ?? 400),
      smartLaunch: Number(r.smart_launch ?? 1) === 1,
      focusConfig,
      items,
      voicePhrases,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      lastLaunchedAt: r.last_launched_at ? String(r.last_launched_at) : null,
      launchCount: Number(r.launch_count ?? 0),
      sortOrder: Number(r.sort_order ?? 0),
    };
  }

  saveWorkspace(input: Partial<Workspace> & { name: string }, changeSummary?: string): Workspace {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id && this.getWorkspace(input.id));
    const existing = isUpdate && input.id ? this.getWorkspace(input.id) : null;

    // Enforce free tier (2 workspaces) + redeemed extra slots ONLY on new workspace creation
    if (!existing) {
      const license = this.getLicenseStatus();
      if (!license.canCreateMore) {
        throw new Error('WORKSPACE_LIMIT_REACHED');
      }
    }

    const id = existing ? existing.id : input.id || crypto.randomUUID();

    // Save previous snapshot into Workspace History before overwriting
    if (existing) {
      this.recordWorkspaceVersion(existing, changeSummary || 'Updated workspace configuration');
    }

    const createdAt = existing?.createdAt ?? now;
    const focusConfig = { ...DEFAULT_FOCUS_CONFIG, ...(input.focusConfig ?? existing?.focusConfig ?? {}) };

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO wx2_workspaces
          (id, name, description, icon, color, category, is_favorite, hotkey, launch_delay_ms, smart_launch, focus_config_json, created_at, updated_at, last_launched_at, launch_count, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            icon = excluded.icon,
            color = excluded.color,
            category = excluded.category,
            is_favorite = excluded.is_favorite,
            hotkey = excluded.hotkey,
            launch_delay_ms = excluded.launch_delay_ms,
            smart_launch = excluded.smart_launch,
            focus_config_json = excluded.focus_config_json,
            updated_at = excluded.updated_at,
            sort_order = excluded.sort_order`
        )
        .run(
          id,
          input.name.trim(),
          (input.description ?? existing?.description ?? '').trim(),
          input.icon ?? existing?.icon ?? 'Layers',
          input.color ?? existing?.color ?? '#6A63E9',
          input.category ?? existing?.category ?? 'General',
          (input.isFavorite ?? existing?.isFavorite ?? false) ? 1 : 0,
          (input.hotkey ?? existing?.hotkey ?? '').trim(),
          Number(input.launchDelayMs ?? existing?.launchDelayMs ?? 400),
          (input.smartLaunch ?? existing?.smartLaunch ?? true) ? 1 : 0,
          JSON.stringify(focusConfig),
          createdAt,
          now,
          existing?.lastLaunchedAt ?? null,
          existing?.launchCount ?? 0,
          Number(input.sortOrder ?? existing?.sortOrder ?? 0)
        );

      if (input.items !== undefined) {
        this.db.prepare('DELETE FROM wx2_workspace_items WHERE workspace_id = ?').run(id);
        const insertItem = this.db.prepare(
          `INSERT INTO wx2_workspace_items
          (id, workspace_id, type, name, target, arguments, icon_data_url, order_index, delay_ms, enabled, window_layout_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        input.items.forEach((item, idx) => {
          insertItem.run(
            item.id || crypto.randomUUID(),
            id,
            item.type,
            item.name.trim(),
            item.target.trim(),
            item.arguments ?? '',
            item.iconDataUrl ?? null,
            idx,
            Number(item.delayMs ?? 250),
            item.enabled === false ? 0 : 1,
            item.windowLayout ? JSON.stringify(item.windowLayout) : null
          );
        });
      }

      if (input.voicePhrases !== undefined) {
        this.db.prepare('DELETE FROM wx2_voice_phrases WHERE workspace_id = ?').run(id);
        const insertPhrase = this.db.prepare(
          `INSERT INTO wx2_voice_phrases
          (id, workspace_id, phrase, language, fingerprints_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const vp of input.voicePhrases) {
          if (!vp.phrase.trim()) continue;
          insertPhrase.run(
            vp.id || crypto.randomUUID(),
            id,
            vp.phrase.trim(),
            vp.language ?? 'ar',
            JSON.stringify(vp.fingerprints ?? []),
            vp.createdAt || now
          );
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return this.getWorkspace(id)!;
  }

  toggleFavorite(id: string): Workspace | null {
    const ws = this.getWorkspace(id);
    if (!ws) return null;
    this.db
      .prepare('UPDATE wx2_workspaces SET is_favorite = ?, updated_at = ? WHERE id = ?')
      .run(ws.isFavorite ? 0 : 1, new Date().toISOString(), id);
    return this.getWorkspace(id);
  }

  deleteWorkspace(id: string): boolean {
    const res = this.db.prepare('DELETE FROM wx2_workspaces WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // ── Workspace History & Rollback ───────────────────────────────────────────

  private recordWorkspaceVersion(snapshot: Workspace, changeSummary: string): void {
    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM wx2_workspace_versions WHERE workspace_id = ?')
      .get(snapshot.id) as { max_ver: number };
    const nextVersion = Number(maxRow?.max_ver ?? 0) + 1;

    this.db
      .prepare(
        `INSERT INTO wx2_workspace_versions (id, workspace_id, version_number, change_summary, snapshot_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(crypto.randomUUID(), snapshot.id, nextVersion, changeSummary, JSON.stringify(snapshot), new Date().toISOString());

    const keepLimit = this.getSettings().workspaces.keepHistoryVersions || 15;
    this.db
      .prepare(
        `DELETE FROM wx2_workspace_versions
         WHERE workspace_id = ? AND id NOT IN (
           SELECT id FROM wx2_workspace_versions WHERE workspace_id = ? ORDER BY version_number DESC LIMIT ?
         )`
      )
      .run(snapshot.id, snapshot.id, keepLimit);
  }

  listWorkspaceVersions(workspaceId: string): WorkspaceVersion[] {
    const rows = this.db
      .prepare('SELECT * FROM wx2_workspace_versions WHERE workspace_id = ? ORDER BY version_number DESC')
      .all(workspaceId) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      versionNumber: Number(r.version_number),
      changeSummary: String(r.change_summary),
      snapshot: JSON.parse(String(r.snapshot_json)) as Workspace,
      createdAt: String(r.created_at),
    }));
  }

  restoreWorkspaceVersion(workspaceId: string, versionId: string): Workspace | null {
    const row = this.db
      .prepare('SELECT * FROM wx2_workspace_versions WHERE id = ? AND workspace_id = ?')
      .get(versionId, workspaceId) as Record<string, unknown> | undefined;
    if (!row) return null;
    const snap = JSON.parse(String(row.snapshot_json)) as Workspace;
    return this.saveWorkspace(snap, `Restored to version #${row.version_number}`);
  }

  // ── Launch Logs & Insights ─────────────────────────────────────────────────

  recordLaunchLog(log: Omit<LaunchLog, 'id'>): LaunchLog {
    const id = crypto.randomUUID();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          `INSERT INTO wx2_launch_logs
          (id, workspace_id, workspace_name, trigger_source, total_items, succeeded_items, failed_items, duration_ms, results_json, launched_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          log.workspaceId,
          log.workspaceName,
          log.triggerSource,
          log.totalItems,
          log.succeededItems,
          log.failedItems,
          log.durationMs,
          JSON.stringify(log.results),
          log.launchedAt
        );

      this.db
        .prepare('UPDATE wx2_workspaces SET launch_count = launch_count + 1, last_launched_at = ? WHERE id = ?')
        .run(log.launchedAt, log.workspaceId);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return { id, ...log };
  }

  listLaunchLogs(limit = 40): LaunchLog[] {
    const rows = this.db
      .prepare('SELECT * FROM wx2_launch_logs ORDER BY launched_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      workspaceName: String(r.workspace_name),
      triggerSource: String(r.trigger_source) as LaunchLog['triggerSource'],
      totalItems: Number(r.total_items),
      succeededItems: Number(r.succeeded_items),
      failedItems: Number(r.failed_items),
      durationMs: Number(r.duration_ms),
      results: JSON.parse(String(r.results_json)),
      launchedAt: String(r.launched_at),
    }));
  }

  // ── Focus Sessions ─────────────────────────────────────────────────────────

  recordFocusSession(session: Omit<FocusSession, 'id'>): FocusSession {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO wx2_focus_sessions
        (id, workspace_id, workspace_name, mode, planned_minutes, completed_minutes, completed, started_at, ended_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        session.workspaceId,
        session.workspaceName,
        session.mode,
        session.plannedMinutes,
        session.completedMinutes,
        session.completed ? 1 : 0,
        session.startedAt,
        session.endedAt
      );
    return { id, ...session };
  }

  listFocusSessions(limit = 50): FocusSession[] {
    const rows = this.db
      .prepare('SELECT * FROM wx2_focus_sessions ORDER BY started_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      workspaceId: r.workspace_id ? String(r.workspace_id) : null,
      workspaceName: String(r.workspace_name),
      mode: String(r.mode) as FocusSession['mode'],
      plannedMinutes: Number(r.planned_minutes),
      completedMinutes: Number(r.completed_minutes),
      completed: Number(r.completed) === 1,
      startedAt: String(r.started_at),
      endedAt: r.ended_at ? String(r.ended_at) : null,
    }));
  }

  // ── Automations ────────────────────────────────────────────────────────────

  listAutomations(): AutomationRule[] {
    const rows = this.db
      .prepare('SELECT * FROM wx2_automations ORDER BY created_at DESC')
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      enabled: Number(r.enabled) === 1,
      triggerType: String(r.trigger_type) as AutomationRule['triggerType'],
      triggerConfig: JSON.parse(String(r.trigger_config_json)),
      conditions: JSON.parse(String(r.conditions_json || '[]')),
      actionType: String(r.action_type) as AutomationRule['actionType'],
      workspaceId: String(r.workspace_id),
      lastTriggeredAt: r.last_triggered_at ? String(r.last_triggered_at) : null,
      createdAt: String(r.created_at),
    }));
  }

  saveAutomation(rule: Partial<AutomationRule> & { name: string; workspaceId: string; triggerType: AutomationRule['triggerType'] }): AutomationRule {
    const id = rule.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const existing = this.listAutomations().find((a) => a.id === id);

    this.db
      .prepare(
        `INSERT OR REPLACE INTO wx2_automations
        (id, name, enabled, trigger_type, trigger_config_json, conditions_json, action_type, workspace_id, last_triggered_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        rule.name.trim(),
        (rule.enabled ?? existing?.enabled ?? true) ? 1 : 0,
        rule.triggerType,
        JSON.stringify(rule.triggerConfig ?? {}),
        JSON.stringify(rule.conditions ?? []),
        rule.actionType ?? existing?.actionType ?? 'launch_workspace',
        rule.workspaceId,
        rule.lastTriggeredAt ?? existing?.lastTriggeredAt ?? null,
        existing?.createdAt ?? now
      );

    return this.listAutomations().find((a) => a.id === id)!;
  }

  markAutomationTriggered(id: string): void {
    this.db
      .prepare('UPDATE wx2_automations SET last_triggered_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id);
  }

  deleteAutomation(id: string): boolean {
    const res = this.db.prepare('DELETE FROM wx2_automations WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  // ── Usage Insights (100% real local data) ──────────────────────────────────

  getUsageInsights(issuesCount: number): UsageInsights {
    const workspaces = this.listWorkspaces();
    const logs = this.listLaunchLogs(200);
    const focusSessions = this.listFocusSessions(200);

    const totalLaunches = logs.length;
    const totalFocusMinutes = focusSessions.reduce((acc, s) => acc + Number(s.completedMinutes || 0), 0);

    const totalItemsAttempted = logs.reduce((acc, l) => acc + l.totalItems, 0);
    const totalItemsSucceeded = logs.reduce((acc, l) => acc + l.succeededItems, 0);
    const itemSuccessRate =
      totalItemsAttempted > 0 ? Math.round((totalItemsSucceeded / totalItemsAttempted) * 100) : null;

    const topWorkspaces = [...workspaces]
      .sort((a, b) => b.launchCount - a.launchCount)
      .slice(0, 6)
      .map((ws) => ({
        workspaceId: ws.id,
        name: ws.name,
        color: ws.color,
        launchCount: ws.launchCount,
        lastLaunchedAt: ws.lastLaunchedAt,
      }));

    const hourCounts = new Array<number>(24).fill(0);
    for (const log of logs) {
      const d = new Date(log.launchedAt);
      if (!Number.isNaN(d.getTime())) hourCounts[d.getHours()] += 1;
    }

    return {
      totalWorkspaces: workspaces.length,
      totalLaunches,
      totalFocusMinutes,
      itemSuccessRate,
      issuesCount,
      topWorkspaces,
      hourlyDistribution: hourCounts.map((count, hour) => ({ hour, count })),
      recentLaunches: logs.slice(0, 15),
    };
  }

  // ── Backups & Data Governance ──────────────────────────────────────────────

  createBackup(reason = 'manual', recordTimestamp = true): BackupEntry {
    // Checkpoint WAL before copying so backup is 100% self-contained
    try {
      this.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // ignore if checkpoint busy
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `workspacex-${stamp}-${safeReason}.db`;
    const destPath = path.join(this.backupsDir, fileName);
    fs.copyFileSync(this.dbPath, destPath);
    const stat = fs.statSync(destPath);

    if (recordTimestamp) {
      this.saveSettings({
        backup: {
          ...this.getSettings().backup,
          lastBackupAt: new Date().toISOString(),
        },
      });
    }

    return {
      fileName,
      fullPath: destPath,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
      reason: safeReason,
    };
  }

  listBackups(): BackupEntry[] {
    if (!fs.existsSync(this.backupsDir)) return [];
    const files = fs
      .readdirSync(this.backupsDir)
      .filter((f) => f.endsWith('.db'))
      .map((fileName) => {
        const fullPath = path.join(this.backupsDir, fileName);
        const stat = fs.statSync(fullPath);
        const parts = fileName.replace(/\.db$/, '').split('-');
        const reason = parts[parts.length - 1] || 'manual';
        return {
          fileName,
          fullPath,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          reason,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return files;
  }

  restoreBackup(backupPath: string): { ok: boolean; error?: string } {
    if (!fs.existsSync(backupPath)) return { ok: false, error: 'Backup file does not exist' };

    // Verify backup is a readable valid SQLite database first
    try {
      const testDb = new DatabaseSync(backupPath);
      const integrity = testDb.prepare('PRAGMA integrity_check;').get() as { integrity_check?: string };
      testDb.close();
      if (integrity?.integrity_check !== 'ok') {
        return { ok: false, error: 'Backup failed SQLite integrity check' };
      }
    } catch (err) {
      return { ok: false, error: `Corrupt backup file: ${(err as Error).message}` };
    }

    // Create a safety backup before restoring
    this.createBackup('pre-restore');

    try {
      this.db.close();
      // Remove WAL/SHM sidecars before replacing main file
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = this.dbPath + suffix;
        if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
      }
      fs.copyFileSync(backupPath, this.dbPath);
      this.db = new DatabaseSync(this.dbPath);
      this.configurePragmas();
      this.initializeSchema();
      return { ok: true };
    } catch (err) {
      this.db = new DatabaseSync(this.dbPath);
      this.configurePragmas();
      return { ok: false, error: (err as Error).message };
    }
  }

  exportAllDataJson(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        schemaVersion: '2.0.0',
        settings: this.getSettings(),
        workspaces: this.listWorkspaces(),
        automations: this.listAutomations(),
        launchLogs: this.listLaunchLogs(500),
        focusSessions: this.listFocusSessions(500),
      },
      null,
      2
    );
  }

  wipeAllUserData(): void {
    this.createBackup('pre-wipe');
    this.db.exec(`
      DELETE FROM wx2_workspace_items;
      DELETE FROM wx2_voice_phrases;
      DELETE FROM wx2_workspace_versions;
      DELETE FROM wx2_automations;
      DELETE FROM wx2_launch_logs;
      DELETE FROM wx2_focus_sessions;
      DELETE FROM wx2_workspaces;
      DELETE FROM wx2_settings;
    `);
  }

  getLicenseStatus(publicKeyOverride?: string): LicenseStatus {
    const countRow = this.db.prepare('SELECT COUNT(*) as c FROM wx2_workspaces').get() as { c?: number } | undefined;
    const usedWorkspaces = Number(countRow?.c ?? 0);

    const rows = this.db
      .prepare('SELECT key_id, code_preview, slots, raw_code, redeemed_at FROM wx2_licenses ORDER BY redeemed_at DESC')
      .all() as Array<Record<string, unknown>>;

    let extraSlots = 0;
    const redeemedKeys: RedeemedLicenseEntry[] = [];
    for (const r of rows) {
      const verified = verifyWorkspaceXLicenseCode(String(r.raw_code || ''), publicKeyOverride);
      if (verified.valid && verified.slots && verified.keyId === String(r.key_id)) {
        extraSlots += verified.slots;
        redeemedKeys.push({
          keyId: verified.keyId,
          codePreview: verified.codePreview || String(r.code_preview),
          slots: verified.slots,
          redeemedAt: String(r.redeemed_at),
        });
      }
    }

    const totalLimit = FREE_WORKSPACE_LIMIT + extraSlots;
    const remainingSlots = Math.max(0, totalLimit - usedWorkspaces);

    return {
      freeLimit: FREE_WORKSPACE_LIMIT,
      extraSlots,
      totalLimit,
      usedWorkspaces,
      remainingSlots,
      canCreateMore: usedWorkspaces < totalLimit,
      pricePerSlotSar: EXTRA_SLOT_PRICE_SAR,
      discordPurchaseUrl: DISCORD_PURCHASE_URL,
      redeemedKeys,
    };
  }

  redeemLicenseCode(
    rawCode: string,
    publicKeyOverride?: string
  ): { ok: boolean; slots?: number; status: LicenseStatus; error?: string } {
    const verified = verifyWorkspaceXLicenseCode(rawCode, publicKeyOverride);
    if (!verified.valid || !verified.keyId || !verified.slots || !verified.normalizedCode) {
      return {
        ok: false,
        status: this.getLicenseStatus(publicKeyOverride),
        error: verified.error || 'INVALID_CODE',
      };
    }

    const already = this.db
      .prepare('SELECT key_id FROM wx2_licenses WHERE key_id = ?')
      .get(verified.keyId) as { key_id?: string } | undefined;
    if (already?.key_id) {
      return {
        ok: false,
        status: this.getLicenseStatus(publicKeyOverride),
        error: 'ALREADY_REDEEMED',
      };
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO wx2_licenses (key_id, code_preview, slots, raw_code, redeemed_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(verified.keyId, verified.codePreview || '', verified.slots, verified.normalizedCode, now);

    return {
      ok: true,
      slots: verified.slots,
      status: this.getLicenseStatus(publicKeyOverride),
    };
  }

  close(): void {
    try {
      this.db.exec('PRAGMA wal_checkpoint(PASSIVE);');
      this.db.close();
    } catch {
      // ignore on shutdown
    }
  }
}

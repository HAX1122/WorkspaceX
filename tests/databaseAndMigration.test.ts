import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { WorkspaceDatabase } from '../electron/main/database';
import { signWorkspaceXLicenseCode, verifyWorkspaceXLicenseCode } from '../electron/main/license';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx2-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length) {
    const dir = tempDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore Windows file handle delay
    }
  }
});

describe('WorkspaceDatabase (SQLite WAL, CRUD, History, Backup & v1 Migration)', () => {
  it('supports full workspace CRUD, favorites, version history & rollback', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);

    const created = db.saveWorkspace({
      name: 'البرمجة',
      description: 'Dev setup',
      color: '#6A63E9',
      items: [
        {
          id: '',
          workspaceId: '',
          type: 'website',
          name: 'GitHub',
          target: 'https://github.com',
          orderIndex: 0,
          delayMs: 200,
          enabled: true,
        },
      ],
    });

    expect(created.name).toBe('البرمجة');
    expect(created.items).toHaveLength(1);

    // Update -> creates version snapshot #1
    const updated = db.saveWorkspace(
      {
        ...created,
        name: 'البرمجة Pro',
        items: [
          ...created.items,
          {
            id: '',
            workspaceId: created.id,
            type: 'website',
            name: 'MDN',
            target: 'https://developer.mozilla.org',
            orderIndex: 1,
            delayMs: 200,
            enabled: true,
          },
        ],
      },
      'Added MDN'
    );
    expect(updated.items).toHaveLength(2);

    const versions = db.listWorkspaceVersions(created.id);
    expect(versions).toHaveLength(1);
    expect(versions[0].snapshot.name).toBe('البرمجة');

    // Rollback to v1
    const restored = db.restoreWorkspaceVersion(created.id, versions[0].id);
    expect(restored?.name).toBe('البرمجة');
    expect(restored?.items).toHaveLength(1);

    // Favorite & delete
    const fav = db.toggleFavorite(created.id);
    expect(fav?.isFavorite).toBe(true);
    expect(db.deleteWorkspace(created.id)).toBe(true);
    expect(db.listWorkspaces()).toHaveLength(0);

    db.close();
  });

  it('automatically backs up and migrates existing v1 SQLite database without losing workspaces', () => {
    const dir = makeTempDir();
    const legacyDbPath = path.join(dir, 'workspacex.db');

    // Simulate a pre-existing v1.0.0 SQLite DB
    const legacy = new DatabaseSync(legacyDbPath);
    legacy.exec(`
      CREATE TABLE workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        category TEXT,
        color TEXT,
        is_favorite INTEGER DEFAULT 0,
        shortcut TEXT
      );
      CREATE TABLE workspace_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workspace_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        name TEXT NOT NULL,
        path TEXT NOT NULL,
        order_index INTEGER DEFAULT 0
      );
      INSERT INTO workspaces VALUES ('v1-ws-1', 'My v1 Workspace', 'Legacy desc', 'Coding', '#2563eb', 1, 'Ctrl+Alt+9');
      INSERT INTO workspace_items (workspace_id, item_type, name, path, order_index)
      VALUES ('v1-ws-1', 'website', 'GitHub', 'https://github.com', 0);
    `);
    legacy.close();

    // Open with WorkspaceX 2.0 DB -> must auto-backup and migrate!
    const db = new WorkspaceDatabase(dir);
    const backups = db.listBackups();
    expect(backups.some((b) => b.fileName.includes('pre-v2-upgrade'))).toBe(true);

    const workspaces = db.listWorkspaces();
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].name).toBe('My v1 Workspace');
    expect(workspaces[0].isFavorite).toBe(true);
    expect(workspaces[0].items).toHaveLength(1);
    expect(workspaces[0].items[0].target).toBe('https://github.com');

    db.close();
  });

  it('creates verifiable backups, rejects corrupt backups, and reports authentic usage insights', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);

    // Empty DB must never fabricate success rate
    const emptyInsights = db.getUsageInsights(0);
    expect(emptyInsights.totalLaunches).toBe(0);
    expect(emptyInsights.itemSuccessRate).toBeNull();

    const ws = db.saveWorkspace({ name: 'Insights WS', items: [] });
    const backup = db.createBackup('unit-test');
    expect(fs.existsSync(backup.fullPath)).toBe(true);

    // Record real launch log + focus session
    db.recordLaunchLog({
      workspaceId: ws.id,
      workspaceName: ws.name,
      triggerSource: 'voice',
      totalItems: 4,
      succeededItems: 3,
      failedItems: 1,
      durationMs: 420,
      results: [],
      launchedAt: new Date().toISOString(),
    });
    db.recordFocusSession({
      workspaceId: ws.id,
      workspaceName: ws.name,
      mode: 'pomodoro',
      plannedMinutes: 25,
      completedMinutes: 25,
      completed: true,
      startedAt: new Date().toISOString(),
      endedAt: new Date().toISOString(),
    });

    const realInsights = db.getUsageInsights(0);
    expect(realInsights.totalLaunches).toBe(1);
    expect(realInsights.itemSuccessRate).toBe(75);
    expect(realInsights.totalFocusMinutes).toBe(25);

    // Reject corrupt backup file
    const corruptPath = path.join(dir, 'corrupt.db');
    fs.writeFileSync(corruptPath, 'NOT_A_SQLITE_DB', 'utf8');
    const badRestore = db.restoreBackup(corruptPath);
    expect(badRestore.ok).toBe(false);

    // Valid restore reverts launch log added after backup
    const goodRestore = db.restoreBackup(backup.fullPath);
    expect(goodRestore.ok).toBe(true);
    expect(db.listLaunchLogs()).toHaveLength(0);

    db.close();
  });

  it('enforces 2-workspace free tier and unlocks extra slots via Ed25519 signed license codes', () => {
    const dir = makeTempDir();
    const db = new WorkspaceDatabase(dir);

    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const pubB64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
    const privB64 = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');

    // Free edition allows 2 workspaces
    const ws1 = db.saveWorkspace({ name: 'WS 1', items: [] });
    db.saveWorkspace({ name: 'WS 2', items: [] });

    // Updating an existing workspace is always allowed even at limit
    const updated = db.saveWorkspace({ ...ws1, name: 'WS 1 Updated' });
    expect(updated.name).toBe('WS 1 Updated');

    // Creating a 3rd workspace is blocked
    expect(() => db.saveWorkspace({ name: 'WS 3', items: [] })).toThrow('WORKSPACE_LIMIT_REACHED');

    // Tampered code is rejected
    const signed = signWorkspaceXLicenseCode(2, privB64);
    expect(verifyWorkspaceXLicenseCode(signed.code, pubB64).valid).toBe(true);
    expect(verifyWorkspaceXLicenseCode(signed.code.replace('WSX2-02-', 'WSX2-99-'), pubB64).valid).toBe(false);

    // Redeem valid +2 slots code
    const redeemed = db.redeemLicenseCode(signed.code, pubB64);
    expect(redeemed.ok).toBe(true);
    expect(redeemed.slots).toBe(2);
    expect(redeemed.status.totalLimit).toBe(4);

    // Re-redeeming the same key is blocked
    const dup = db.redeemLicenseCode(signed.code, pubB64);
    expect(dup.ok).toBe(false);
    expect(dup.error).toBe('ALREADY_REDEEMED');

    // Check license status recalculates accurately using override key
    const st = db.getLicenseStatus(pubB64);
    expect(st.extraSlots).toBe(2);
    expect(st.canCreateMore).toBe(true);

    db.close();
  });
});

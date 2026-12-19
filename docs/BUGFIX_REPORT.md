# WorkspaceX 2.0 — Bug Fix & Architecture Improvements Report

## 1. Issues Identified in v1.0.0 & Resolved in 2.0.0

| Category | v1.0.0 Problem | 2.0.0 Resolution |
| :--- | :--- | :--- |
| **Dark Mode Contrast** | Main content canvas rendered white with white text over white background (`01_dashboard_dark.png`, `03_workspace_editor.png`). | Replaced with centralized CSS semantic Design System (`#080C16` / `#0D1321` / `#F8FAFC`) supporting Dark, Light, and System themes with verified high contrast. |
| **Arabic RTL Overlap** | Badges and labels overlapped in Arabic RTL mode (`09_arabic_rtl_dashboard.png`); English labels leaked into Arabic UI. | Native `dir="rtl"` / `dir="ltr"` logical flexbox/grid layout, bundled offline `Tajawal` font, and automated Vitest 100% key-parity test across `ar.ts` and `en.ts` (150+ keys). |
| **Background Persistence** | Hotkeys and scheduled workspaces stopped working when closing the main window. | Full Windows System Tray background lifecycle, minimize-to-tray, single-instance lock, PowerMonitor sleep/resume handling, and clean full exit. |
| **Duplicate App Launches** | Re-launching a workspace opened duplicate copies of already running apps. | Implemented **Smart Launch** via Win32 process/window lookup to focus & reposition existing app windows instead of duplicating. |
| **DPI & Multi-Monitor Drift** | Absolute pixel coordinates broke when monitors changed resolution, DPI scaling, or arrangement. | Per-Monitor DPI-Aware v2 Win32 helper + normalized relative monitor coordinates (`relX/relY/relW/relH`) with automatic fallback to primary monitor. |
| **Browser History Privacy** | v1 capture read Chromium history files without explicit opt-in disclosure. | Removed automatic browser history reading; Smart Capture displays clear privacy disclosure and lets users explicitly add URLs. |
| **Database Crash Safety** | Standard SQLite journal risked corruption on sudden shutdown; no pre-upgrade backups. | Enabled SQLite `WAL` mode (`PRAGMA journal_mode = WAL`, `synchronous = NORMAL`), automatic pre-upgrade & pre-restore backups, and integrity validation before restore. |
| **Missing Portable Package** | v1 only provided a single installer executable. | Added both bilingual NSIS installer (`WorkspaceX-Setup-2.0.0.exe`) and standalone portable build (`WorkspaceX-Portable-2.0.0.exe`). |

## 2. Bugs Caught & Fixed During 2.0.0 Development & Integration Testing

1. **SQLite `INSERT OR REPLACE` Cascade Bug (`electron/main/database.ts`):**
   - *Symptom:* Updating an existing workspace silently deleted its child rows in `wx2_workspace_versions` (and `wx2_automations`) because SQLite executes `INSERT OR REPLACE` as `DELETE` + `INSERT`, firing `ON DELETE CASCADE`.
   - *Fix:* Replaced with `INSERT INTO wx2_workspaces (...) VALUES (...) ON CONFLICT(id) DO UPDATE SET ...`. Verified by `tests/databaseAndMigration.test.ts`.
2. **Pre-Migration Backup Settings Ordering Bug (`electron/main/database.ts`):**
   - *Symptom:* Taking a `pre-v2-upgrade` backup of an incoming v1 database threw `no such table: wx2_settings` when updating `lastBackupAt` before `initializeSchema()` ran.
   - *Fix:* Added `recordTimestamp` guard to `createBackup()` so pre-upgrade backups run safely before schema initialization. Verified by v1→v2 migration integration test.
3. **Arabic Unicode Word Boundary Regex Bug (`shared/voiceMatcher.ts`):**
   - *Symptom:* JavaScript's `\b` regex token only matches ASCII `[A-Za-z0-9_]`, causing Saudi/Arabic dialect mappings like `/\bيالله\b/` to fail matching.
   - *Fix:* Replaced with Unicode-safe whitespace/start/end lookarounds `(?<=^|\s)...(?=$|\s)` and stripped punctuation prior to dialect normalization. Verified by `tests/voiceMatcher.test.ts`.
4. **TypeScript Callback & Re-export Issues (`voiceService.ts`, `i18n/index.ts`):**
   - *Fix:* Tightened Hugging Face Transformers `progress_callback` typing and exported `TranslationDict` cleanly from `src/i18n/index.ts`. Verified with `tsc --noEmit` (0 errors).

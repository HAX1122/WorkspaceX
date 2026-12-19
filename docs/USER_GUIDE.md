# WorkspaceX 2.0 — User Guide · دليل الاستخدام

> **Your space. Your flow. · مساحتك، بأسلوبك.**

---

## 1. Getting Started (البدء السريع)

1. Run **`WorkspaceX-Setup-2.0.0.exe`** (or launch **`WorkspaceX-Portable-2.0.0.exe`** directly without installation).
2. Choose **Arabic** or **English** in the installer wizard and optionally enable the Desktop shortcut.
3. On first launch, complete the short **Onboarding Wizard**:
   - Choose language (**العربية RTL** / **English LTR**) and theme (**Dark / Light / System**).
   - Enter your name for the dynamic Dashboard greeting.
   - Pick your first starter workspace from 8 templates (or skip to start fresh).
   - Keep Voice Listening off by default (recommended) or grant explicit local microphone consent.

## 2. Managing Workspaces (إدارة مساحات العمل)

- **Create / Edit:** Open **Create Workspace** to add installed Windows apps (auto-discovered with real icons), websites, files, and folders. Drag items to set launch order and configure per-item delays, target monitors, and window states (`Normal`, `Maximized`, `Minimized`).
- **Smart Launch:** Enabled by default — if an app is already open, WorkspaceX focuses and repositions its window instead of opening duplicates.
- **Smart Close:** After launching a workspace, click **Smart Close Session** on the Dashboard (or Mini Mode) to gracefully close (`WM_CLOSE`) **only** apps started by WorkspaceX during that session. Unsaved document prompts remain untouched.
- **Version History:** Every save automatically snapshots the previous configuration. Open **Version History** in the editor to roll back any change in one click.

## 3. Background Mode & System Tray (العمل بالخلفية)

- Closing the main window minimizes WorkspaceX to the **Windows System Tray** (configurable in *Settings → Background Services*).
- Right-click the tray icon to launch favorites, launch any workspace, open Quick Launcher / Mini Mode, capture your current session, toggle or snooze Voice Listening (`15m`, `30m`, `1h`), open Settings, or **Quit WorkspaceX** completely.
- Enable **Launch at Startup** and **Start Minimized** to keep shortcuts, schedules, and voice commands ready every time Windows starts.

## 4. Offline Voice Launch (التحكم الصوتي المحلي)

1. Open **Voice Launch** from the sidebar.
2. Add custom phrases for any workspace (e.g., `يلا نبرمج`, `وقت المذاكرة`, `قيم تايم`, `code mode`).
3. **Instant Zero-Download Mode:** Click **Record Voice Sample** (1–3 samples per phrase). WorkspaceX extracts a compact non-reversible **MFCC acoustic fingerprint** in memory and discards the audio immediately.
4. **Typed Phrases Mode (Optional):** Click **Download Offline Model** once to cache the local Whisper ONNX model inside `%LOCALAPPDATA%\WorkspaceX\models` for 100% offline Arabic & English transcription.
5. Choose your listening mode:
   - **Direct Voice Launch** — triggers immediately when a phrase is heard.
   - **Wake Word Mode** — waits for your custom wake word (e.g., `يا وورك سبيس`) before matching a workspace.
   - **Push to Talk** — listens only when triggered via `Ctrl+Shift+V`.
6. Use the **Live Phrase Tester** (text or microphone) to verify matching confidence before relying on a phrase.

## 5. Power Tools (الأدوات المتقدمة)

- **Quick Launcher (`Alt+Space`):** Instant floating search bar to launch any workspace or quick command.
- **Mini Mode (`Ctrl+Shift+X`):** Always-on-top compact dock for favorite workspaces and voice/session controls.
- **Smart Capture (`Ctrl+Shift+C`):** Scans open Windows and saves their multi-monitor positions into a workspace.
- **Layout Designer:** Visual multi-monitor editor with drag-and-drop placement and `50/50`, `70/30`, and `Grid` presets.
- **Focus Mode:** Pomodoro and custom session timer with local focus history.
- **Smart Automation:** Build `When → Conditions → Actions` rules for schedules, external displays, Wi-Fi networks, and Windows login.
- **`.wsx` Safe Sharing:** Export any workspace to `.wsx`. Importing always displays every item and security warnings first and never auto-launches anything.
- **Health Check & Insights:** Inspect real local launch/focus statistics and fix missing app/file paths with one click.

## 6. Backup & Data Location (النسخ الاحتياطي والخصوصية)

- Database: `%LOCALAPPDATA%\WorkspaceX\workspacex.db` (SQLite WAL mode)
- Backups: `%LOCALAPPDATA%\WorkspaceX\backups\`
- Logs (privacy-redacted): `%LOCALAPPDATA%\WorkspaceX\logs\workspacex.log`
- Use *Settings → Backup & Restore* to create/restore verified SQLite backups, or *Settings → Privacy & Security* to export all data as JSON or wipe local data.

# WorkspaceX 2.0 — Project Context

> **Product:** WorkspaceX 2.0  
> **Tagline:** Your space. Your flow. · مساحتك، بأسلوبك.  
> **Developer:** Hatem Alharbi (`https://www.hatm.site` · `https://github.com/HAX1122`)  
> **Repository:** `https://github.com/HAX1122/WorkspaceX`  
> **Active Branch:** `dev/workspacex-2.0`  
> **Backup Path:** `c:\Users\PC\Desktop\WorkspaceX-v1.0-backup`

---

## 1. Repository Audit Findings (v1.0.0 / v1.0.1)

- Cloned `https://github.com/HAX1122/WorkspaceX.git` (`HEAD` = `6fcbdc4`, tags `v1.0.0`, `v1.0.1`).
- **Source Completeness Check:** As explicitly documented in the v1 `README.md` (lines 64 & 195), the GitHub repository contained **only** `README.md` and three UI screenshots (`docs/screenshots/01_dashboard_dark.png`, `03_workspace_editor.png`, `09_arabic_rtl_dashboard.png`). No Python/application source files existed in the repository or on local drives.
- **Observed v1 Issues (from screenshots & README):**
  - Broken dark-mode palette on content canvas (white text rendered over white background in `01_dashboard_dark.png`, `03_workspace_editor.png`).
  - Arabic RTL layout overlapping badges and text (`09_arabic_rtl_dashboard.png`) with untranslated English labels mixed into Arabic views.
  - No background System Tray persistence (hotkeys & schedules died when closing main window).
  - No offline Voice Launch system.
  - No Quick Launcher, Mini Mode, Focus Mode, Health Check, Workspace History, or `.wsx` safe sharing.
  - Unencrypted Chromium history scraping during capture without explicit opt-in disclosure.
  - No portable build alongside the installer.

## 2. Target Architecture (WorkspaceX 2.0)

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Desktop Shell** | Electron (Windows x64) | Native System Tray, Global Shortcuts, Multi-window (Main, Quick Launcher, Mini Mode, Splash), PowerMonitor (Sleep/Hibernate/Lock), Single Instance Lock, Auto-start, High-DPI support, NSIS Bilingual Installer + Portable `.exe`. |
| **Frontend UI** | React 19 + TypeScript + Vite + Tailwind CSS + Framer Motion + Lucide Icons | Raycast/Linear/Arc-grade minimal luxury UI, full RTL/LTR switching, Tajawal + Inter + JetBrains Mono, central Design System tokens, Dark/Light/System themes, Reduced Motion support. |
| **Native Windows Interop** | Precompiled `WorkspaceX.NativeHelper.exe` (.NET Framework 4.8 C# compiled via built-in `csc.exe`, zero external runtime) | Per-Monitor DPI-Aware v2 Win32 APIs (`EnumWindows`, `SetWindowPos`, `GetWindowPlacement`, `ShowWindow`, `SetForegroundWindow`, `SHGetFileInfo` icon extraction, Start Menu/Registry installed app discovery, Smart Close `WM_CLOSE`, Wi-Fi SSID detection, Windows DPAPI `ProtectedData`). |
| **Database** | SQLite at `%LOCALAPPDATA%\WorkspaceX\workspacex.db` (`WAL` mode + automatic pre-migration backups in `%LOCALAPPDATA%\WorkspaceX\backups`) | Full compatibility with v1 storage directory; crash-safe atomic writes; migration preserves existing v1 workspace records when upgrading; full workspace revision history & local usage analytics. |
| **Offline Voice Engine** | Dual-mode 100% Offline Engine: (1) Local Web Audio VAD + MFCC/DTW Multi-Sample Acoustic Matcher (zero download, works immediately for Arabic/Saudi dialect & English recorded samples), + (2) Offline Multilingual Whisper ONNX (`@huggingface/transformers`, cached locally in `%LOCALAPPDATA%\WorkspaceX\models`) with Arabic/Saudi text normalization & phonetic/fuzzy matcher | 100% local, zero cloud transmission, zero raw audio persistence, supports Direct Voice Launch, Wake Word Mode, and Push-to-Talk. |
| **Packaging** | `electron-builder` (NSIS bilingual Arabic/English installer `WorkspaceX-Setup-2.0.0.exe` + Portable `WorkspaceX-Portable-2.0.0.exe`) | Runs on clean Windows 10/11 x64 without requiring Node.js or Python. |

## 3. Visual Identity & Design Tokens

- **WorkspaceX 2.0 Dark Palette (Default):**
  - Background: `#080C16`
  - Surface: `#0D1321` / Elevated `#131B2E`
  - Border: `#1D283A`
  - Primary: `#6A63E9`
  - Accent: `#9560F0`
  - Primary Text: `#F8FAFC`
  - Secondary Text: `#94A3B8`
- **Light Mode & System Sync:** Clean crisp neutral light palette (`#F8FAFC` background, `#FFFFFF` surface, `#E2E8F0` border, `#5B54D6` primary, `#0F172A` text).
- **Fonts:** `Tajawal` (Arabic), `Inter` (English), `JetBrains Mono` (shortcuts, metrics, paths).
- **Developer Signature:** Hatem Alharbi (`hatm.site`) Obsidian precision minimalism & official Kinetic H-Slash mark featured tastefully on the About page.

## 4. Build & Run Commands (to be updated as scripts are added)

- `npm.cmd run dev` — Run Vite + Electron in development mode
- `npm.cmd run build` — Build native helper, renderer, main, and preload bundles
- `npm.cmd test` — Run unit and integration test suites (Vitest)
- `npm.cmd run dist` — Build `WorkspaceX-Setup-2.0.0.exe` and `WorkspaceX-Portable-2.0.0.exe`

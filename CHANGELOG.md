# Changelog

All notable changes to **WorkspaceX** are documented in this file.

## [2.0.0] — 2026-12-19

### Visual Identity & Logo Redesign
- Complete visual redesign built on a centralized Design System (`#080C16` canvas, `#0D1321` surface, `#1D283A` border, `#6A63E9` primary, `#9560F0` accent).
- Full **Dark**, **Light**, and **Windows System** theme support with **Reduced Motion** accessibility toggle.
- Bundled offline typography: **Tajawal** (Arabic), **Inter** (English), and **JetBrains Mono** (shortcuts, technical values).
- Full **Arabic (RTL)** and **English (LTR)** bilingual UI with 100% key-parity dictionaries and rewritten UX copy (*Your space. Your flow. · مساحتك، بأسلوبك.*).
- Brand-new geometric **Overlapping Windows + Kinetic X** logo across SVG, transparent PNG, multi-resolution Windows `.ico` (16–256px), monochrome variants, tray icons, installer icon, horizontal lockup, and splash animation.
- Redesigned **About** page featuring developer identity (**Hatem Alharbi · hatm.site**) and official Kinetic H-Slash mark.

### Background Mode & System Integration
- Native Windows **System Tray** with state-aware icons (normal vs active voice listening) and full bilingual context menu (Open, Quick Launcher, Mini Mode, Favorites, Workspaces, Capture Session, Toggle Voice, Snooze 15m/30m/1h, Settings, Full Quit).
- **Single Instance Lock**, optional **Launch at Windows Startup**, **Start Minimized**, **Minimize-to-Tray on Close**, and clean full shutdown.
- Windows **PowerMonitor** integration: gracefully handles Sleep/Hibernate/Resume and automatically pauses microphone listening on Lock Screen.

### Offline Voice Launch (Arabic / Saudi Dialect & English)
- 100% offline **Smart Voice Launch Studio** with real-time 24-bar animated waveform, RMS level meter, microphone selector, and live disconnect handling.
- Three listening modes: **Direct Voice Launch**, **Wake Word Mode**, and **Push to Talk**.
- Hybrid offline recognition architecture:
  1. **Zero-Download Local MFCC + DTW Acoustic Matcher** (record 1–3 samples per phrase; works immediately in Arabic/Saudi dialect & English with zero cloud dependency; raw audio is never saved).
  2. **Offline Whisper Multilingual ONNX** (optional local download cached in `%LOCALAPPDATA%\WorkspaceX\models`) paired with Arabic/Saudi dialect normalization and fuzzy matching.
- Duplicate/similar phrase conflict detector, live phrase tester (text & mic), cooldown anti-duplicate guard, optional confirmation chime, and strict command allowlisting.

### Productivity & Power Features
- **Quick Launcher** floating command window (`Alt+Space`).
- **Mini Mode** always-on-top compact dock for favorite workspaces & active session controls.
- **Smart Session Capture** using native DPI-aware Win32 window enumeration (`WorkspaceX.NativeHelper.exe`) with explicit browser privacy notice.
- **Smart Launch** (reuses open app windows instead of duplicating) & **Smart Close** (graceful `WM_CLOSE` for session-launched apps only).
- **Visual Multi-Monitor Layout Designer** with drag-and-drop arrangement, presets (`50/50`, `70/30`, `Grid`), and resolution/DPI-safe relative restoration.
- **Focus Mode** (Pomodoro & Custom Timer, break reminders, notification mute, local focus session logging).
- **Smart Automation** (`When → Conditions → Actions`: Schedule, External Display, Wi-Fi SSID, Windows Login).
- **8 Editable Workspace Templates** (Developer, Student, Designer, Gamer, Business, Content Creator, Meetings, Deep Focus).
- **Safe Workspace Sharing (`.wsx`)** with pre-import inspection, script/path warnings, and zero auto-launch.
- **Workspace Version History** with 1-click rollback.
- **Usage Insights** (100% real local SQLite metrics) & **Workspace Health Check** (missing apps/paths, hotkey conflicts, duplicates, 1-click path relocation).
- **12-Section Settings** with live search and independent per-section reset.

### Architecture, Stability & Packaging
- Crash-safe SQLite storage in WAL mode (`%LOCALAPPDATA%\WorkspaceX\workspacex.db`) with automatic pre-upgrade backup and seamless v1 database migration.
- Centralized privacy-redacting structured logger and **One-Click Privacy-Safe Diagnostic Report** (`.md` export & clipboard copy in Settings → Privacy & Security and About).
- Compiled 64-bit native Windows helper (`WorkspaceX.NativeHelper.exe`, ~28 KB) supporting Per-Monitor DPI-Aware v2 window APIs, icon extraction, Start Menu app discovery, Wi-Fi SSID detection, and Windows DPAPI.
- Bilingual Windows x64 NSIS Installer (`WorkspaceX-Setup-2.0.0.exe`) + Portable build (`WorkspaceX-Portable-2.0.0.exe`).

## [1.0.0] — 2026-10-23
- Initial Windows release with basic workspace launching, window capture, and SQLite storage.

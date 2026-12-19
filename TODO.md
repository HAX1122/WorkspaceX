# WorkspaceX 2.0 — Master TODO Checklist

## P0 — Safety, Audit & Foundation
- [x] Inspect GitHub repository (`HAX1122/WorkspaceX`) and verify source completeness
- [x] Create full v1 backup at `c:\Users\PC\Desktop\WorkspaceX-v1.0-backup`
- [x] Create independent Git branch `dev/workspacex-2.0`
- [x] Initialize `PROJECT_CONTEXT.md`, `PROGRESS.md`, `TODO.md`, `DEVELOPMENT_LOG.md`, `NEXT_STEPS.md`
- [ ] Scaffold Electron + React + TypeScript + Vite + Tailwind + Vitest workspace
- [ ] Build native Win32 C# helper (`WorkspaceX.NativeHelper.exe`) via `csc.exe`
- [ ] Implement crash-safe SQLite database layer (`%LOCALAPPDATA%\WorkspaceX\workspacex.db`, WAL mode, pre-migration backups, v1 migration compatibility)
- [ ] Implement centralized error handling & privacy-redacted structured logging

## P1 — Identity, Logo, Design System, UI & UX Writing
- [ ] Explore 3 logo directions and finalize WorkspaceX 2.0 geometric mark
- [ ] Generate all required logo/icon files (SVG, PNG transparent, multi-res Windows ICO, monochrome, App Icon, Tray Icon, Installer Icon, Horizontal Logo, Splash Logo)
- [ ] Build central Design System tokens (Dark `#080C16`/`#0D1321`/`#6A63E9`/`#9560F0`, Light, System, Reduced Motion, RTL/LTR)
- [ ] Bundle local `Tajawal`, `Inter`, and `JetBrains Mono` fonts for crisp offline rendering
- [ ] Create complete bilingual i18n dictionaries (`ar.json`, `en.json`) with polished UX copy
- [ ] Build Splash animation (non-blocking), Welcome & Onboarding wizard
- [ ] Build Home Dashboard (dynamic greeting, quick search, favorites, recents, upcoming schedules, Grid/List view, voice status pill, quick actions)
- [ ] Build Workspace Editor (drag-and-drop reorder, installed app auto-discovery, native icon extraction, launch order/delay, target monitor, visual layout preview, test launch, voice phrases)
- [ ] Build Settings (12 sections + instant search + per-section reset)
- [ ] Build About page with Hatem Alharbi (`hatm.site`) brand mark, links, changelog, license & privacy

## P2 — Background Mode & Voice Launch
- [ ] Implement Windows System Tray with full right-click menu & state-aware icon
- [ ] Implement Single Instance Lock, Auto-Start on Login, Start Minimized, Minimize-to-Tray, Full Clean Exit
- [ ] Implement PowerMonitor handling (Sleep / Hibernate / Lock-screen auto-mute)
- [ ] Implement offline Voice Engine (VAD + MFCC/DTW recorded sample matcher + Offline Whisper ONNX typed phrase matcher + Arabic/Saudi dialect normalizer)
- [ ] Implement Direct Voice Launch, Wake Word Mode, and Push-to-Talk
- [ ] Build Voice Control Studio UI (live waveform, RMS meter, mic selector, multi-sample recorder, phrase conflict detector, sensitivity slider, test phrase button, cooldown, confirmation chime & toast)
- [ ] Enforce strict Voice Privacy controls (off by default, explicit consent, always-visible status indicator, lock-screen auto-pause, instant global mute shortcut, zero audio saved)

## P3 — Power Features
- [ ] Quick Launcher floating window (`Alt+Space` customizable global shortcut)
- [ ] Smart Session Capture (open windows preview + optional explicit browser tab capture)
- [ ] Smart Launch (reuse running windows when possible) & Smart Close (graceful close of session-launched apps only)
- [ ] Visual Multi-Monitor Workspace Layout Designer (drag-and-drop virtual monitors + DPI-aware restore)
- [ ] Focus Mode (Pomodoro, custom timer, break reminders, app notification mute, focus stats)
- [ ] Smart Automation (`When -> Conditions -> Actions`: Time, External Display, Wi-Fi SSID, Login)
- [ ] 8 Editable Workspace Templates (Developer, Student, Designer, Gamer, Business, Content Creator, Meetings, Deep Focus)
- [ ] Workspace Sharing (`.wsx` export/import with full inspection, security warnings, no auto-launch)
- [ ] Workspace History (version snapshots & 1-click rollback)
- [ ] Usage Insights (100% real local SQLite metrics, zero fake data)
- [ ] Workspace Health Check (missing apps/paths, hotkey conflicts, duplicates, 1-click path relink)
- [ ] Mini Mode (always-on-top compact floating widget)

## P4 — Testing, Installer & Release Package
- [ ] Write & run Unit Tests + Integration Tests (DB, migration, Arabic/Saudi voice matcher, `.wsx` validation, health check, automation evaluator, i18n parity)
- [ ] Measure startup time & resource usage (idle, active, voice off vs on)
- [ ] Build NSIS Bilingual Installer (`WorkspaceX-Setup-2.0.0.exe`) & Portable (`WorkspaceX-Portable-2.0.0.exe`)
- [ ] Capture verified screenshots of all redesigned Arabic & English views
- [ ] Write bilingual `README.md`, `CHANGELOG.md`, `USER_GUIDE.md`, `BUILD_GUIDE.md`, `BUGFIX_REPORT.md`, `TEST_PERFORMANCE_REPORT.md`, `GITHUB_RELEASE_DRAFT.md`, `ROADMAP.md`

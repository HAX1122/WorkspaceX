# WorkspaceX 2.0 — Build & Development Guide

## Prerequisites (Windows 10 / 11 x64)

- **Node.js** 22+ (tested on Node.js `v26.15.0` & npm `11.21.3`)
- **Git**
- **Built-in Windows .NET Framework 4.x x64 compiler** (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`) — preinstalled on Windows 10/11 x64, used to compile `native/WorkspaceX.NativeHelper.cs` into `resources/WorkspaceX.NativeHelper.exe`.
- No Python, Visual Studio C++ Build Tools, or external Inno Setup installation is required.

## Setup

```powershell
git clone https://github.com/HAX1122/WorkspaceX.git
cd WorkspaceX
npm.cmd install
```

> Note: On npm 11+ where `allowScripts` blocks postinstall scripts by default, ensure `esbuild` and `electron` binaries are initialized (`node node_modules/esbuild/install.js` and `node node_modules/electron/install.js`).

## Common Commands

| Command | Description |
| :--- | :--- |
| `npm.cmd run generate:brand` | Render all PNG & multi-resolution Windows `.ico` files from master SVGs in `assets/brand/` |
| `npm.cmd run build:native` | Compile `native/WorkspaceX.NativeHelper.cs` -> `resources/WorkspaceX.NativeHelper.exe` |
| `npm.cmd run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm.cmd test` | Run Vitest unit and integration test suites |
| `npm.cmd run dev` | Run Vite dev server + Electron desktop shell in development mode |
| `npm.cmd run build` | Build brand assets, native helper, Vite renderer bundle, and Electron main/preload bundles |
| `npm.cmd run dist` | Produce `release/WorkspaceX-Setup-2.0.0.exe` (NSIS bilingual installer) and `release/WorkspaceX-Portable-2.0.0.exe` |

## Architecture Summary

- `electron/main/` — Electron main process: SQLite WAL database (`node:sqlite`), launcher & Smart Launch/Close, Win32 native bridge, offline Voice service, Automation engine, System Tray, Global Shortcuts, PowerMonitor, GitHub Updater.
- `electron/preload/` — Context-isolated IPC bridge (`window.workspacex`).
- `native/` — C# Win32 Per-Monitor DPI-Aware v2 helper (`WorkspaceX.NativeHelper.cs`).
- `shared/` — Shared TypeScript contracts, 8 Workspace Templates, Arabic/Saudi/English Voice Phrase Matcher, and pure-TS MFCC+DTW Acoustic Fingerprint Matcher.
- `src/` — React 19 + Tailwind CSS + Framer Motion UI, central Design System (`src/styles/design-system.css`), offline bundled fonts (`Tajawal`, `Inter`, `JetBrains Mono`), and bilingual dictionaries (`src/i18n/ar.ts`, `src/i18n/en.ts`).
- `tests/` — Vitest unit & integration test suites.

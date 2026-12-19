# WorkspaceX 2.0 — Test & Performance Report

**Date:** 2026-12-19  
**Platform:** Windows 11 x64 (OS Build `10.0.26300`) · Node.js `v26.15.0` · Electron `35.7.5` (Node `22.16.0`)

---

## 1. Automated Test Suite Results (Vitest)

All **4 test suites / 15 test cases** executed and passed (`100% pass rate`, duration `~600 ms`):

| Test File | Cases | Status | Coverage |
| :--- | :---: | :---: | :--- |
| `tests/databaseAndMigration.test.ts` | 3 | PASS | SQLite WAL CRUD, Favorites, Version History & 1-click Rollback, Automatic Pre-Upgrade Backup + v1→v2 Migration, Corrupt Backup Rejection, Valid Restore, Authentic Usage Insights |
| `tests/voiceMatcher.test.ts` | 6 | PASS | Arabic diacritics & Saudi dialect normalization (`يلا نبرمج`, `يالله نبرمج`, `وقت المذاكرة`, `قيم تايم` / `جيم تايم`), English commands, Direct Launch vs Wake Word Mode enforcement, Ambient speech rejection, Duplicate/similar phrase conflict detection, MFCC + DTW acoustic fingerprint matching |
| `tests/launcherHealthWsx.test.ts` | 3 | PASS | Health Check (missing apps, invalid URLs, duplicates, hotkey conflicts), `.wsx` Export & Security Inspector (blocks `javascript:` scheme, warns on missing paths), Privacy Logger redaction (`%USERPROFILE%`, `Bearer [REDACTED]`, `token=[REDACTED]`), Semver comparison |
| `tests/automationAndI18n.test.ts` | 3 | PASS | `When → Conditions → Actions` rule evaluator (`wifi_ssid`, `min_displays`, `not_focus_mode`), 100% key parity between `src/i18n/ar.ts` & `src/i18n/en.ts` (150+ keys), 8 editable Workspace Templates integrity |

## 2. Native Windows & Runtime Verification

| Check | Result | Measured Evidence |
| :--- | :---: | :--- |
| **TypeScript Strict Check (`tsc --noEmit`)** | PASS | 0 errors across `src/`, `shared/`, `electron/`, `tests/` |
| **Native Win32 Helper Compilation** | PASS | `WorkspaceX.NativeHelper.exe` compiled cleanly (`27,648 bytes`, x64, zero external runtime) |
| **Windows DPAPI Protect / Unprotect** | PASS | Roundtrip verified (`DPAPI_ROUNDTRIP: WorkspaceX-DPAPI-Secret`) |
| **Live Window Enumeration (`EnumWindows`)** | PASS | Detected 4 live open desktop windows with real icons & bounds |
| **Installed Apps Auto-Discovery** | PASS | Discovered 64 installed Start Menu applications with extracted native icons |
| **Visual UI & RTL/LTR Verification** | PASS | Captured & visually inspected 6 screenshots (Arabic RTL Dark, Voice Studio, About Page, English LTR Dark, Workspace Editor, Light Theme) |
| **NSIS Installer & Portable Build** | PASS | Built `WorkspaceX-Setup-2.0.0.exe` (`177.15 MiB`) and `WorkspaceX-Portable-2.0.0.exe` (`176.91 MiB`) |
| **Full Interactive E2E Suite (`scripts/e2e-qa.cjs`)** | PASS | `33/33` checks passed, `0` renderer console errors, `0` crashes across all 12 routes + Quick Launcher + Mini Mode + AR/EN & Dark/Light live switch |
| **Packaged Binary Single-Instance Lock** | PASS | `release/win-unpacked/WorkspaceX.exe` booted in `366 ms`, blocked 2nd instance immediately (`P2_BLOCKED_EXITED: True`), zero warnings/errors in `workspacex.log` |

## 3. Startup Time & Resource Usage Benchmarks

Measured directly inside the compiled Electron 35.7.5 runtime (`scripts/verify-and-screenshot.cjs`):

| Metric | Cold Start (First Run) | Warm Start |
| :--- | :---: | :---: |
| **Main Window Ready Time** | `300 ms` | `161 ms` |
| **Main Process RSS Memory (Voice Off / Idle)** | `121 MB` | `118 MB` |
| **Vite Production Renderer Bundle** | `574 KB` (`170 KB` gzip) | Built in `2.2 s` |
| **Native Helper Execution Overhead** | `< 25 ms` per Win32 query | Zero background CPU when idle |

### Offline Voice Recognition Engine Comparison (Section 06 Research)

| Engine | Arabic & Saudi Dialect | Custom Phrases | Offline | Resource Footprint | License | Decision |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Local MFCC + DTW (Built-in)** | Excellent (recorded speaker samples) | Unlimited recorded phrases | 100% | Very Low (<1% CPU, 0 MB download) | MIT (in-house) | **Adopted (Tier 1 — Instant Zero-Download)** |
| **Whisper ONNX (`@huggingface/transformers`)** | Excellent (Arabic + Gulf/Saudi + English) | Unlimited typed phrases | 100% (after local cache) | Low-Med (gated by local VAD; ~0.5% idle) | MIT / Apache 2.0 | **Adopted (Tier 2 — Optional Offline Typed Phrases)** |
| **Vosk** | Good MSA, weaker Saudi colloquial | Grammar supported | 100% | Low (~50 MB model) | Apache 2.0 | Evaluated; Whisper ONNX scored higher on Saudi colloquial |
| **Windows Speech (`System.Speech`)** | English only on standard installs | Grammar supported | 100% | Very Low | Built-in OS | Not primary due to missing Arabic `ar-SA` pack |
| **openWakeWord** | Requires per-phrase ONNX training | Fixed trained words | 100% | Very Low | Apache 2.0 | Not suitable for arbitrary user-typed phrases |
| **Porcupine (Picovoice)** | Limited Arabic | Requires paid API key/tier | Partial | Very Low | Commercial | Rejected (violates zero-paid-service requirement) |

## 4. Environment Constraints & Tests Requiring Manual Verification

To stay 100% transparent, the following physical hardware / OS-lifecycle scenarios could not be fully automated inside this headless desktop session and should be spot-checked by the user:

1. **Physical Microphone Live Speech Test (Saudi Dialect & Ambient Noise):** Acoustic MFCC+DTW and Arabic/Saudi text normalization were verified programmatically; real-room microphone testing with ambient fan/keyboard noise requires a physical mic session.
2. **Physical Multi-Monitor Hot-Plug & Sleep/Hibernate Cycle:** `screen.on('display-added')` and `powerMonitor` (`lock-screen`, `unlock-screen`, `suspend`, `resume`) handlers are wired and verified at code/IPC level, but physical monitor hot-plugging and Windows sleep/wake cycles cannot be triggered programmatically in this session.
3. **Clean Windows 10/11 VM Installation & Reboot Auto-Start Check:** Both `WorkspaceX-Setup-2.0.0.exe` and `WorkspaceX-Portable-2.0.0.exe` were built and verified on this Windows 11 x64 host; testing on a separate clean Windows 10 VM with a full OS reboot should be performed prior to public GitHub release.
4. **v1.0.0 End-to-End Binary Upgrade:** v1→v2 SQLite migration and automatic pre-upgrade backup were verified via an integration test using a synthetic v1 SQLite database (`tests/databaseAndMigration.test.ts`), as no live v1.0.0 installation was present on this PC.

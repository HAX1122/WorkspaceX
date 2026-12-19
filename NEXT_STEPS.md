# WorkspaceX 2.0 — Next Steps

## Immediate Next Actions
1. Commit P0 audit & context baseline to `dev/workspacex-2.0`.
2. **P1 — Logo Redesign & Asset Pipeline:**
   - Document 3 distinct geometric logo directions in `docs/BRAND_AND_LOGO.md` (1: Geometric W+X interlock, 2: Overlapping Windows + X, 3: Abstract Kinetic Workspace Prism).
   - Select Direction 2 + 1 fusion ("Overlapping Kinetic Workspace Windows forming an architectural W+X monogram") — crisp at 16×16, monochrome-safe, matches Hatem Alharbi's precision editorial language with `#6A63E9` → `#9560F0` depth.
   - Generate all required brand assets under `assets/brand/`:
     - `logo.svg`, `logo-monochrome.svg`, `logo-horizontal.svg`, `logo-splash.svg`, `tray-icon.svg`, `tray-listening.svg`
     - `logo-transparent.png` (512×512), `app-icon.png` (512×512, 256×256), `tray-icon.png` (32×32, 16×16), `tray-listening.png`, `installer-icon.ico`, `app-icon.ico` (multi-resolution 16/24/32/48/64/128/256)
     - Verify rendered assets visually.
3. **P0/P2 — Core Project Scaffolding & Native Win32 Helper:**
   - Initialize `package.json` with Electron, React 19, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide, Vitest, `electron-builder`, and `@huggingface/transformers` (for optional offline Whisper ONNX).
   - Build & test `native/WorkspaceX.NativeHelper.cs` -> `resources/WorkspaceX.NativeHelper.exe`.
   - Implement SQLite WAL database engine (`electron/database/`) with automatic backup & v1 schema migration compatibility.

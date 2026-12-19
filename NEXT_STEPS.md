# WorkspaceX 2.0 — Next Steps

## Ready for User Review & Release Approval
1. Review the built release artifacts in `release/`:
   - `WorkspaceX-Setup-2.0.0.exe` (Bilingual Arabic/English Windows NSIS Installer)
   - `WorkspaceX-Portable-2.0.0.exe` (Standalone Portable Executable)
2. Spot-check physical hardware tests noted in `docs/TEST_PERFORMANCE_REPORT.md` (physical mic room test, physical multi-monitor hot-plug, clean Windows 10 VM install).
3. When satisfied and approved by Hatem Alharbi:
   - Merge `dev/workspacex-2.0` into `main`
   - Tag `v2.0.0` and push to `https://github.com/HAX1122/WorkspaceX`
   - Publish GitHub Release using the prepared bilingual text in `docs/GITHUB_RELEASE_DRAFT.md` and attach `WorkspaceX-Setup-2.0.0.exe` and `WorkspaceX-Portable-2.0.0.exe`.

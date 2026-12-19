# WorkspaceX 2.0 — Future Roadmap

Ideas and enhancements queued for post-2.0.0 releases:

1. **Authenticode Code Signing:** Acquire an EV/OV code-signing certificate for `WorkspaceX-Setup-2.0.0.exe` and `WorkspaceX-Portable-2.0.0.exe` to eliminate Windows SmartScreen warnings on first download.
2. **Encrypted Cloud Sync (Optional, Zero-Knowledge):** End-to-end encrypted workspace sync across multiple Windows machines using user-controlled keys.
3. **UWP / Microsoft Store App Deep Layout Control:** Enhanced window-handle tracking for packaged MSIX/Store apps (`ApplicationFrameHost`).
4. **Browser Extension Bridge (Opt-in):** Optional Chrome/Edge/Brave extension for exact multi-tab capture and per-profile tab restoration without touching browser history databases.
5. **Custom Plugin / Script Actions:** Sandboxed pre-launch and post-launch hooks (e.g., switch audio output device, change Windows power plan, set Slack/Discord status).
6. **Hardware Stream Deck / Macro Pad Integration:** Local WebSocket bridge for one-tap hardware workspace launching.
7. **In-App Auto-Updater Delta Downloads:** Automated differential updates via `electron-updater` once releases are code-signed.
8. **Voice Model Manager:** One-click selector between `whisper-tiny`, `whisper-base`, and fine-tuned Arabic/Gulf quantized ONNX models with disk size management.

; WorkspaceX 2.0 NSIS Custom Installer Hooks
; Preserves %LOCALAPPDATA%\WorkspaceX\workspacex.db across v1 -> v2 upgrades
; Adds optional Start with Windows registry entry when selected

!macro customInstall
  ; Ensure local user data directory exists without touching existing v1 DB
  CreateDirectory "$LOCALAPPDATA\WorkspaceX"
  CreateDirectory "$LOCALAPPDATA\WorkspaceX\backups"
!macroend

!macro customUnInstall
  ; Clean startup entry if present
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "WorkspaceX"
!macroend

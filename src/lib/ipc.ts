import type { WorkspaceXApi } from '../../electron/preload/index';

declare global {
  interface Window {
    workspacex?: WorkspaceXApi;
  }
}

export function getApi(): WorkspaceXApi {
  if (!window.workspacex) {
    throw new Error('WorkspaceX Electron bridge is not available in this context.');
  }
  return window.workspacex;
}

export function hasElectronBridge(): boolean {
  return typeof window !== 'undefined' && Boolean(window.workspacex);
}

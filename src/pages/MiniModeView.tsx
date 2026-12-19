import React from 'react';
import { Maximize2, Mic, MicOff, Play, Power, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon, WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';

/**
 * Compact Always-on-Top Mini Mode Floating Widget (Obsidian Monochrome Chrome).
 */
export function MiniModeView() {
  const {
    workspaces,
    activeSession,
    voiceStatus,
    toggleVoiceListening,
    launchWorkspace,
    smartCloseSession,
    t,
  } = useApp();

  const pinned = workspaces.filter((w) => w.isFavorite).length
    ? workspaces.filter((w) => w.isFavorite)
    : workspaces.slice(0, 6);

  return (
    <div className="h-screen w-screen p-2 flex flex-col">
      <div className="flex-1 rounded-2xl border border-white/16 bg-[#0A0A0D]/95 backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden text-[#F5F5F3]">
        <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between drag-region">
          <div className="flex items-center gap-2">
            <WorkspaceXMark size={18} />
            <span className="text-xs font-bold">{t.miniMode.title}</span>
          </div>
          <div className="flex items-center gap-1 no-drag">
            <button
              type="button"
              onClick={() => hasElectronBridge() && void getApi().windowControl('open-main')}
              title={t.miniMode.openFull}
              className="p-1 rounded-md hover:bg-white/10 text-[#8A8A93] hover:text-white cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => hasElectronBridge() && void getApi().windowControl('hide')}
              className="p-1 rounded-md hover:bg-white/10 text-[#8A8A93] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between bg-[#060607]/70">
          <span className="text-[11px] text-[#C8C8CE] flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                voiceStatus.listening ? 'bg-[#3DD68C] animate-pulse' : 'bg-[#71717A]'
              }`}
            />
            {voiceStatus.listening ? t.dashboard.voiceListeningOn : t.dashboard.voiceListeningOff}
          </span>
          <button
            type="button"
            onClick={() => void toggleVoiceListening()}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 cursor-pointer"
          >
            {voiceStatus.listening ? (
              <Mic className="w-3.5 h-3.5 text-[#3DD68C]" />
            ) : (
              <MicOff className="w-3.5 h-3.5 text-[#8A8A93]" />
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {pinned.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => void launchWorkspace(ws.id, 'mini_mode')}
              className="w-full p-2.5 rounded-xl bg-[#111114] hover:bg-white/10 border border-white/10 hover:border-white/25 flex items-center justify-between gap-2.5 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-white/8 border border-white/12 flex items-center justify-center shrink-0 text-[#F5F5F3]">
                  <WorkspaceIcon name={ws.icon} className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold truncate">{ws.name}</span>
              </div>
              <Play className="w-3 h-3 text-[#8A8A93] shrink-0" />
            </button>
          ))}
        </div>

        {activeSession && (
          <div className="p-2.5 border-t border-white/10 bg-[#060607]/90">
            <button
              type="button"
              onClick={() => void smartCloseSession()}
              className="w-full py-1.5 rounded-lg bg-[#FF7066]/12 hover:bg-[#FF7066]/22 border border-[#FF7066]/35 text-[#FF7066] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              {t.dashboard.smartCloseBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

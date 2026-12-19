import React from 'react';
import { Maximize2, Mic, MicOff, Play, Power, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon, WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';

/**
 * Compact Always-on-Top Mini Mode Floating Widget.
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
      <div className="flex-1 rounded-2xl border border-[#6A63E9]/40 bg-[#0D1321]/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden text-[#F8FAFC]">
        {/* Draggable Header */}
        <div className="px-3.5 py-2.5 border-b border-[#1D283A] flex items-center justify-between drag-region">
          <div className="flex items-center gap-2">
            <WorkspaceXMark size={18} />
            <span className="text-xs font-bold">{t.miniMode.title}</span>
          </div>
          <div className="flex items-center gap-1 no-drag">
            <button
              type="button"
              onClick={() => hasElectronBridge() && void getApi().windowControl('open-main')}
              title={t.miniMode.openFull}
              className="p-1 rounded-md hover:bg-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => hasElectronBridge() && void getApi().windowControl('hide')}
              className="p-1 rounded-md hover:bg-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Voice Quick Toggle */}
        <div className="px-3 py-2 border-b border-[#1D283A] flex items-center justify-between bg-[#080C16]/60">
          <span className="text-[11px] text-[#94A3B8] flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                voiceStatus.listening ? 'bg-emerald-400 animate-pulse' : 'bg-[#64748B]'
              }`}
            />
            {voiceStatus.listening ? t.dashboard.voiceListeningOn : t.dashboard.voiceListeningOff}
          </span>
          <button
            type="button"
            onClick={() => void toggleVoiceListening()}
            className="p-1.5 rounded-lg bg-[#131B2E] hover:bg-[#6A63E9]/30 cursor-pointer"
          >
            {voiceStatus.listening ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <MicOff className="w-3.5 h-3.5 text-[#94A3B8]" />}
          </button>
        </div>

        {/* Favorite Workspaces List */}
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {pinned.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => void launchWorkspace(ws.id, 'mini_mode')}
              className="w-full p-2.5 rounded-xl bg-[#080C16]/80 hover:bg-[#6A63E9]/20 border border-[#1D283A] hover:border-[#6A63E9]/45 flex items-center justify-between gap-2.5 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${ws.color}22`, color: ws.color }}
                >
                  <WorkspaceIcon name={ws.icon} className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold truncate">{ws.name}</span>
              </div>
              <Play className="w-3 h-3 text-[#94A3B8] shrink-0" />
            </button>
          ))}
        </div>

        {/* Active Session Smart Close */}
        {activeSession && (
          <div className="p-2.5 border-t border-[#1D283A] bg-[#080C16]/90">
            <button
              type="button"
              onClick={() => void smartCloseSession()}
              className="w-full py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-400 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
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

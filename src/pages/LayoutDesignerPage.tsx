import React, { useEffect, useRef, useState } from 'react';
import { Columns2, LayoutGrid, Monitor, PanelLeft, Save } from 'lucide-react';
import type { MonitorInfo, WindowLayoutRect, WorkspaceItem } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader } from '@/components/ui';

export function LayoutDesignerPage() {
  const { workspaces, saveWorkspace, t, isRtl, pushToast } = useApp();
  const [selectedWsId, setSelectedWsId] = useState(workspaces[0]?.id || '');
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [activeMonitorIdx, setActiveMonitorIdx] = useState(0);
  const [items, setItems] = useState<WorkspaceItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const activeWs = workspaces.find((w) => w.id === selectedWsId);

  useEffect(() => {
    if (!selectedWsId && workspaces[0]?.id) setSelectedWsId(workspaces[0].id);
  }, [workspaces, selectedWsId]);

  useEffect(() => {
    if (activeWs) {
      setItems(
        activeWs.items.map((it, idx) => ({
          ...it,
          windowLayout:
            it.type === 'app'
              ? it.windowLayout ?? {
                  monitorIndex: 0,
                  relX: (idx % 2) * 0.5,
                  relY: 0,
                  relWidth: 0.5,
                  relHeight: 1,
                  x: (idx % 2) * 960,
                  y: 0,
                  width: 960,
                  height: 1040,
                  state: 'normal',
                }
              : it.windowLayout,
        }))
      );
      setSelectedItemId(activeWs.items.find((i) => i.type === 'app')?.id ?? null);
    }
  }, [activeWs?.id]);

  useEffect(() => {
    if (!hasElectronBridge()) return;
    void getApi().getMonitors().then(setMonitors);
  }, []);

  const appItems = items.filter((i) => i.type === 'app');
  const activeMonitor = monitors[activeMonitorIdx] || {
    index: 0,
    id: 'primary',
    label: 'Display 1',
    isPrimary: true,
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1040 },
    scaleFactor: 1,
  };

  const updateItemLayout = (itemId: string, patch: Partial<WindowLayoutRect>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId || !it.windowLayout) return it;
        const next: WindowLayoutRect = { ...it.windowLayout, ...patch };
        next.relX = Math.max(0, Math.min(1 - next.relWidth, next.relX));
        next.relY = Math.max(0, Math.min(1 - next.relHeight, next.relY));
        next.x = Math.round(activeMonitor.workArea.x + next.relX * activeMonitor.workArea.width);
        next.y = Math.round(activeMonitor.workArea.y + next.relY * activeMonitor.workArea.height);
        next.width = Math.round(next.relWidth * activeMonitor.workArea.width);
        next.height = Math.round(next.relHeight * activeMonitor.workArea.height);
        return { ...it, windowLayout: next };
      })
    );
  };

  const applyPreset = (preset: 'split' | 'focus' | 'grid') => {
    const onMonitor = appItems.filter((i) => (i.windowLayout?.monitorIndex ?? 0) === activeMonitorIdx);
    if (onMonitor.length === 0) return;

    onMonitor.forEach((it, idx) => {
      if (preset === 'split') {
        const w = 1 / onMonitor.length;
        updateItemLayout(it.id, { relX: idx * w, relY: 0, relWidth: w, relHeight: 1, state: 'normal' });
      } else if (preset === 'focus') {
        if (idx === 0) {
          updateItemLayout(it.id, { relX: 0, relY: 0, relWidth: onMonitor.length > 1 ? 0.7 : 1, relHeight: 1, state: 'normal' });
        } else {
          const stackCount = onMonitor.length - 1;
          const h = 1 / stackCount;
          updateItemLayout(it.id, { relX: 0.7, relY: (idx - 1) * h, relWidth: 0.3, relHeight: h, state: 'normal' });
        }
      } else {
        const cols = Math.ceil(Math.sqrt(onMonitor.length));
        const rows = Math.ceil(onMonitor.length / cols);
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        updateItemLayout(it.id, {
          relX: col / cols,
          relY: row / rows,
          relWidth: 1 / cols,
          relHeight: 1 / rows,
          state: 'normal',
        });
      }
    });
  };

  const handleDragStart = (itemId: string, e: React.MouseEvent) => {
    e.preventDefault();
    setSelectedItemId(itemId);
    const canvas = canvasRef.current;
    const item = items.find((i) => i.id === itemId);
    if (!canvas || !item?.windowLayout) return;

    const rect = canvas.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = item.windowLayout.relX;
    const origY = item.windowLayout.relY;

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      updateItemLayout(itemId, { relX: origX + dx, relY: origY + dy });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleSave = async () => {
    if (!activeWs) return;
    await saveWorkspace({ ...activeWs, items }, 'Updated window layout via Layout Designer');
    pushToast(t.layout.savedToast, activeWs.name, 'success');
  };

  const selectedItem = appItems.find((i) => i.id === selectedItemId);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.layout.title}
        subtitle={t.layout.subtitle}
        action={
          <Button disabled={!activeWs} onClick={() => void handleSave()}>
            <Save className="w-4 h-4" />
            {t.layout.saveLayout}
          </Button>
        }
      />

      {/* Top Controls: Workspace Picker + Monitor Tabs + Presets */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedWsId}
            onChange={(e) => setSelectedWsId(e.target.value)}
            className="wx-input px-3.5 py-2 text-xs font-semibold min-w-[200px]"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            {(monitors.length ? monitors : [activeMonitor]).map((m) => (
              <button
                key={m.index}
                type="button"
                onClick={() => setActiveMonitorIdx(m.index)}
                className={`px-3 py-1.5 rounded-lg text-xs border flex items-center gap-1.5 cursor-pointer ${
                  activeMonitorIdx === m.index
                    ? 'border-[var(--primary)] bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>
                  {t.layout.monitor} {m.index + 1}
                </span>
                <span className="font-mono-tech text-[10px] opacity-75">
                  {m.bounds.width}×{m.bounds.height} ({Math.round(m.scaleFactor * 100)}%)
                </span>
                {m.isPrimary && <Badge tone="primary">{t.layout.primary}</Badge>}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => applyPreset('split')}>
            <Columns2 className="w-3.5 h-3.5" />
            {t.layout.presetSplit}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => applyPreset('focus')}>
            <PanelLeft className="w-3.5 h-3.5" />
            {t.layout.presetFocus}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => applyPreset('grid')}>
            <LayoutGrid className="w-3.5 h-3.5" />
            {t.layout.presetGrid}
          </Button>
        </div>
      </Card>

      {appItems.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--text-secondary)]">{t.layout.noAppItems}</Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Interactive Virtual Monitor Canvas */}
          <Card className="lg:col-span-3 p-5">
            <div
              ref={canvasRef}
              dir="ltr"
              className="relative w-full aspect-[16/9] rounded-xl bg-[var(--bg-inset)] border border-[var(--border-strong)] overflow-hidden select-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
                backgroundSize: '10% 10%',
              }}
            >
              {appItems
                .filter((i) => (i.windowLayout?.monitorIndex ?? 0) === activeMonitorIdx)
                .map((it) => {
                  const lay = it.windowLayout!;
                  const isSel = it.id === selectedItemId;
                  return (
                    <div
                      key={it.id}
                      onMouseDown={(e) => handleDragStart(it.id, e)}
                      style={{
                        left: `${lay.relX * 100}%`,
                        top: `${lay.relY * 100}%`,
                        width: `${lay.relWidth * 100}%`,
                        height: `${lay.relHeight * 100}%`,
                      }}
                      className={`absolute rounded-xl border-2 p-3 flex flex-col justify-between cursor-move transition-shadow ${
                        isSel
                          ? 'border-[#9560F0] bg-[#6A63E9]/25 shadow-lg z-20'
                          : 'border-[#6A63E9]/50 bg-[#6A63E9]/12 z-10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate text-white">{it.name}</span>
                        <Badge tone="primary">{lay.state}</Badge>
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#CBD5E1]">
                        {Math.round(lay.relWidth * 100)}% × {Math.round(lay.relHeight * 100)}%
                      </div>
                    </div>
                  );
                })}
            </div>
          </Card>

          {/* Inspector Panel for Selected Window */}
          <Card className="p-5 space-y-4">
            <div className="text-sm font-bold">{selectedItem?.name || (isRtl ? 'اختر نافذة' : 'Select a Window')}</div>
            {selectedItem?.windowLayout && (
              <>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--text-secondary)]">{isRtl ? 'العرض' : 'Width'}</span>
                    <span className="font-mono-tech">{Math.round(selectedItem.windowLayout.relWidth * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(selectedItem.windowLayout.relWidth * 100)}
                    onChange={(e) =>
                      updateItemLayout(selectedItem.id, { relWidth: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-[#6A63E9]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--text-secondary)]">{isRtl ? 'الارتفاع' : 'Height'}</span>
                    <span className="font-mono-tech">{Math.round(selectedItem.windowLayout.relHeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={Math.round(selectedItem.windowLayout.relHeight * 100)}
                    onChange={(e) =>
                      updateItemLayout(selectedItem.id, { relHeight: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-[#6A63E9]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t.editor.targetMonitor}
                  </label>
                  <select
                    value={selectedItem.windowLayout.monitorIndex}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      updateItemLayout(selectedItem.id, {
                        monitorIndex: idx,
                        monitorId: monitors[idx]?.id,
                      });
                    }}
                    className="wx-input w-full px-3 py-2 text-xs"
                  >
                    {(monitors.length ? monitors : [activeMonitor]).map((m) => (
                      <option key={m.index} value={m.index}>
                        {t.layout.monitor} {m.index + 1}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Quick list of all workspace app windows */}
            <div className="pt-3 border-t border-[var(--border-default)] space-y-1.5">
              {appItems.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    setSelectedItemId(it.id);
                    setActiveMonitorIdx(it.windowLayout?.monitorIndex ?? 0);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-xs text-start truncate cursor-pointer ${
                    selectedItemId === it.id
                      ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {it.name}
                </button>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

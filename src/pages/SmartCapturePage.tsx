import React, { useEffect, useState } from 'react';
import { AppWindow, Camera, Check, Globe, Loader2, Monitor, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import type { CapturedWindow, MonitorInfo } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader } from '@/components/ui';

export function SmartCapturePage() {
  const { saveWorkspace, setRoute, t, isRtl, pushToast } = useApp();
  const [windows, setWindows] = useState<CapturedWindow[]>([]);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [selectedHwnds, setSelectedHwnds] = useState<Set<number>>(new Set());
  const [wsName, setWsName] = useState('');
  const [extraUrl, setExtraUrl] = useState('');
  const [extraUrls, setExtraUrls] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);

  const scanWindows = async () => {
    if (!hasElectronBridge()) return;
    setScanning(true);
    try {
      const [wins, mons] = await Promise.all([getApi().captureOpenWindows(), getApi().getMonitors()]);
      setWindows(wins);
      setMonitors(mons);
      setSelectedHwnds(new Set(wins.map((w) => w.hwnd)));
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    void scanWindows();
  }, []);

  const toggleHwnd = (hwnd: number) => {
    setSelectedHwnds((prev) => {
      const next = new Set(prev);
      if (next.has(hwnd)) next.delete(hwnd);
      else next.add(hwnd);
      return next;
    });
  };

  const handleSaveCaptured = async () => {
    const chosen = windows.filter((w) => selectedHwnds.has(w.hwnd));
    if (chosen.length === 0 && extraUrls.length === 0) return;

    const finalName =
      wsName.trim() || (isRtl ? `جلسة ملتقطة ${new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}` : `Captured Session ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`);

    const appItems = chosen.map((w, idx) => {
      const mon = monitors[w.monitorIndex] || monitors[0];
      const wa = mon?.workArea ?? { x: 0, y: 0, width: 1920, height: 1040 };
      return {
        id: crypto.randomUUID(),
        workspaceId: '',
        type: 'app' as const,
        name: w.processName || w.title,
        target: w.exePath,
        iconDataUrl: w.iconDataUrl,
        orderIndex: idx,
        delayMs: 300,
        enabled: true,
        windowLayout: {
          monitorIndex: w.monitorIndex,
          monitorId: mon?.id,
          relX: Math.max(0, Math.min(0.95, (w.bounds.x - wa.x) / Math.max(1, wa.width))),
          relY: Math.max(0, Math.min(0.95, (w.bounds.y - wa.y) / Math.max(1, wa.height))),
          relWidth: Math.max(0.15, Math.min(1, w.bounds.width / Math.max(1, wa.width))),
          relHeight: Math.max(0.15, Math.min(1, w.bounds.height / Math.max(1, wa.height))),
          x: w.bounds.x,
          y: w.bounds.y,
          width: w.bounds.width,
          height: w.bounds.height,
          state: w.state,
        },
      };
    });

    const urlItems = extraUrls.map((u, idx) => ({
      id: crypto.randomUUID(),
      workspaceId: '',
      type: 'website' as const,
      name: new URL(u).hostname,
      target: u,
      orderIndex: appItems.length + idx,
      delayMs: 200,
      enabled: true,
      windowLayout: null,
    }));

    await saveWorkspace(
      {
        name: finalName,
        description: isRtl ? 'تم إنشاؤها عبر الالتقاط الذكي للجلسة' : 'Created via Smart Session Capture',
        icon: 'Layers',
        color: '#F5F5F3',
        category: 'Captured',
        items: [...appItems, ...urlItems],
      },
      'Smart Session Capture'
    );
    pushToast(isRtl ? 'تم حفظ الجلسة كمساحة عمل' : 'Captured session saved as workspace', finalName, 'success');
    setRoute('dashboard');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.capture.title}
        subtitle={t.capture.subtitle}
        action={
          <Button variant="secondary" disabled={scanning} onClick={() => void scanWindows()}>
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {scanning ? t.capture.scanning : t.capture.scanNow}
          </Button>
        }
      />

      {/* Privacy Notice */}
      <Card className="p-4 border-emerald-500/30 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{t.capture.browserNotice}</p>
      </Card>

      {/* Save Bar */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <input
          value={wsName}
          onChange={(e) => setWsName(e.target.value)}
          placeholder={t.capture.workspaceNamePlaceholder}
          className="wx-input flex-1 min-w-[220px] px-3.5 py-2 text-sm"
        />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSelectedHwnds(new Set(windows.map((w) => w.hwnd)))}
        >
          {t.capture.selectAll}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setSelectedHwnds(new Set())}>
          {t.capture.clearSelection}
        </Button>
        <Button
          disabled={selectedHwnds.size === 0 && extraUrls.length === 0}
          onClick={() => void handleSaveCaptured()}
        >
          <Save className="w-4 h-4" />
          {t.capture.saveAsWorkspace} ({selectedHwnds.size + extraUrls.length})
        </Button>
      </Card>

      {/* Optional explicit URLs */}
      <Card className="p-4 space-y-3">
        <div className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-2">
          <Globe className="w-4 h-4 text-sky-400" />
          {isRtl ? 'إضافة روابط متصفح اختيارية مع هذه الجلسة' : 'Optionally add browser URLs to this session'}
        </div>
        <div className="flex gap-2">
          <input
            value={extraUrl}
            onChange={(e) => setExtraUrl(e.target.value)}
            placeholder="https://github.com"
            className="wx-input font-mono-tech flex-1 px-3 py-1.5 text-xs"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              try {
                const parsed = new URL(extraUrl.startsWith('http') ? extraUrl : `https://${extraUrl}`);
                setExtraUrls((prev) => [...prev, parsed.toString()]);
                setExtraUrl('');
              } catch {
                pushToast(isRtl ? 'رابط غير صالح' : 'Invalid URL', undefined, 'error');
              }
            }}
          >
            {t.common.create}
          </Button>
        </div>
        {extraUrls.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {extraUrls.map((u, idx) => (
              <Badge key={idx} tone="primary">
                {u}
                <button
                  type="button"
                  onClick={() => setExtraUrls((prev) => prev.filter((_, i) => i !== idx))}
                  className="cursor-pointer"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Detected Open Windows */}
      {windows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--text-secondary)]">
          <Camera className="w-8 h-8 mx-auto mb-3 text-[var(--text-muted)]" />
          {t.capture.noWindows}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {windows.map((w) => {
            const checked = selectedHwnds.has(w.hwnd);
            return (
              <Card
                key={w.hwnd}
                interactive
                onClick={() => toggleHwnd(w.hwnd)}
                className={`p-4 flex items-center gap-3.5 ${
                  checked ? 'border-[var(--primary)] bg-[var(--bg-active)]/40' : ''
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    checked
                      ? 'bg-[var(--primary)] border-transparent text-white'
                      : 'border-[var(--border-default)]'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5" />}
                </div>
                <span className="w-9 h-9 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
                  {w.iconDataUrl ? (
                    <img src={w.iconDataUrl} alt="" className="w-5 h-5 object-contain" />
                  ) : (
                    <AppWindow className="w-4 h-4 text-[var(--primary)]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate">{w.processName}</div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{w.title}</div>
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] font-mono-tech text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Monitor className="w-3 h-3" /> #{w.monitorIndex + 1}
                    </span>
                    <span>
                      {w.bounds.width}×{w.bounds.height}
                    </span>
                    <Badge>{w.state}</Badge>
                    {w.isBrowser && <Badge tone="primary">Browser</Badge>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

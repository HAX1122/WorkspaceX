import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  File,
  FolderOpen,
  Globe,
  GripVertical,
  History,
  Loader2,
  Mic,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_FOCUS_CONFIG,
  type InstalledApp,
  type MonitorInfo,
  type VoicePhrase,
  type WindowStateType,
  type WorkspaceItem,
  type WorkspaceVersion,
} from '@shared/types';
import { detectPhraseLanguage } from '@shared/voiceMatcher';
import { useApp } from '@/context/AppContext';
import { WORKSPACE_COLORS, WORKSPACE_ICON_KEYS, WorkspaceIcon } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, Modal, SectionHeader, Toggle } from '@/components/ui';
import { HotkeyRecorder } from '@/components/HotkeyRecorder';

export function WorkspaceEditorPage() {
  const {
    editingWorkspaceId,
    workspaces,
    saveWorkspace,
    launchWorkspace,
    setRoute,
    settings,
    t,
    isRtl,
    pushToast,
  } = useApp();

  const existing = editingWorkspaceId ? workspaces.find((w) => w.id === editingWorkspaceId) : null;

  const [name, setName] = useState(existing?.name || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [category, setCategory] = useState(existing?.category || 'General');
  const [hotkey, setHotkey] = useState(existing?.hotkey || '');
  const [icon, setIcon] = useState(existing?.icon || 'Code2');
  const [color, setColor] = useState(existing?.color || '#F5F5F3');
  const [launchDelayMs, setLaunchDelayMs] = useState(existing?.launchDelayMs ?? settings.workspaces.defaultLaunchDelayMs);
  const [smartLaunch, setSmartLaunch] = useState(existing?.smartLaunch ?? settings.workspaces.smartLaunchDefault);
  const [items, setItems] = useState<WorkspaceItem[]>(existing?.items || []);
  const [voicePhrases, setVoicePhrases] = useState<VoicePhrase[]>(existing?.voicePhrases || []);
  const [newPhrase, setNewPhrase] = useState('');

  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [versions, setVersions] = useState<WorkspaceVersion[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Modals
  const [websiteModal, setWebsiteModal] = useState(false);
  const [webName, setWebName] = useState('');
  const [webUrl, setWebUrl] = useState('https://');
  const [appsModal, setAppsModal] = useState(false);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appQuery, setAppQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hasElectronBridge()) return;
    void getApi().getMonitors().then(setMonitors);
    if (existing?.id) {
      void getApi().listVersions(existing.id).then(setVersions);
    }
  }, [existing?.id]);

  const handlePickNative = async (kind: 'app' | 'file' | 'folder') => {
    if (!hasElectronBridge()) return;
    const picked = await getApi().pickPath(kind);
    if (!picked) return;
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        workspaceId: existing?.id || '',
        type: kind,
        name: picked.name,
        target: picked.path,
        iconDataUrl: picked.iconDataUrl,
        orderIndex: prev.length,
        delayMs: 250,
        enabled: true,
        windowLayout:
          kind === 'app'
            ? {
                monitorIndex: 0,
                relX: 0.05,
                relY: 0.05,
                relWidth: 0.9,
                relHeight: 0.9,
                x: 80,
                y: 60,
                width: 1200,
                height: 800,
                state: 'normal',
              }
            : null,
      },
    ]);
  };

  const openInstalledAppsPicker = async () => {
    setAppsModal(true);
    if (installedApps.length > 0 || !hasElectronBridge()) return;
    setLoadingApps(true);
    try {
      const apps = await getApi().listInstalledApps();
      setInstalledApps(apps);
    } finally {
      setLoadingApps(false);
    }
  };

  const addInstalledApp = (app: InstalledApp) => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        workspaceId: existing?.id || '',
        type: 'app',
        name: app.name,
        target: app.target,
        arguments: app.arguments || '',
        iconDataUrl: app.iconDataUrl,
        orderIndex: prev.length,
        delayMs: 300,
        enabled: true,
        windowLayout: {
          monitorIndex: 0,
          relX: 0.05,
          relY: 0.05,
          relWidth: 0.9,
          relHeight: 0.9,
          x: 80,
          y: 60,
          width: 1200,
          height: 800,
          state: 'normal',
        },
      },
    ]);
    pushToast(isRtl ? `تمت إضافة ${app.name}` : `Added ${app.name}`, undefined, 'success');
  };

  const handleAddWebsite = () => {
    const cleanUrl = webUrl.trim();
    if (!cleanUrl) return;
    try {
      const parsed = new URL(cleanUrl.startsWith('http') ? cleanUrl : `https://${cleanUrl}`);
      setItems((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          workspaceId: existing?.id || '',
          type: 'website',
          name: webName.trim() || parsed.hostname,
          target: parsed.toString(),
          orderIndex: prev.length,
          delayMs: 200,
          enabled: true,
        },
      ]);
      setWebName('');
      setWebUrl('https://');
      setWebsiteModal(false);
    } catch {
      pushToast(isRtl ? 'يرجى إدخال رابط موقع صالح' : 'Please enter a valid website URL', undefined, 'error');
    }
  };

  const handleAddVoicePhrase = () => {
    const trimmed = newPhrase.trim();
    if (!trimmed) return;
    setVoicePhrases((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        workspaceId: existing?.id || '',
        phrase: trimmed,
        language: detectPhraseLanguage(trimmed),
        fingerprints: [],
        createdAt: new Date().toISOString(),
      },
    ]);
    setNewPhrase('');
  };

  const handleDropItem = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((it, idx) => ({ ...it, orderIndex: idx }));
    });
    setDragIndex(null);
  };

  const handleSave = async (andTestLaunch = false) => {
    if (!name.trim()) {
      pushToast(isRtl ? 'يرجى إدخال اسم المساحة' : 'Please enter a workspace name', undefined, 'warning');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveWorkspace(
        {
          id: existing?.id,
          name: name.trim(),
          description,
          category,
          hotkey,
          icon,
          color,
          launchDelayMs,
          smartLaunch,
          isFavorite: existing?.isFavorite ?? false,
          focusConfig: existing?.focusConfig ?? DEFAULT_FOCUS_CONFIG,
          items: items.map((it, idx) => ({ ...it, orderIndex: idx })),
          voicePhrases,
        },
        existing ? 'Edited via Workspace Editor' : 'Initial creation'
      );
      pushToast(isRtl ? 'تم حفظ المساحة بنجاح' : 'Workspace saved successfully', saved.name, 'success');
      if (andTestLaunch) {
        await launchWorkspace(saved.id, 'manual');
      } else {
        setRoute('dashboard');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!existing?.id || !hasElectronBridge()) return;
    const restored = await getApi().restoreVersion(existing.id, versionId);
    if (restored) {
      setName(restored.name);
      setDescription(restored.description);
      setItems(restored.items);
      setVoicePhrases(restored.voicePhrases);
      setShowHistory(false);
      pushToast(isRtl ? 'تمت استعادة الإصدار السابق' : 'Previous version restored', undefined, 'success');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={existing ? t.editor.editTitle : t.editor.createTitle}
        subtitle={t.editor.dragHint}
        action={
          <>
            {existing && (
              <Button variant="secondary" onClick={() => setShowHistory(!showHistory)}>
                <History className="w-4 h-4" />
                {t.editor.historyTab} ({versions.length})
              </Button>
            )}
            <Button variant="secondary" disabled={saving || items.length === 0} onClick={() => void handleSave(true)}>
              <Play className="w-4 h-4" />
              {t.editor.testLaunch}
            </Button>
            <Button disabled={saving} onClick={() => void handleSave(false)}>
              <Save className="w-4 h-4" />
              {t.editor.saveWorkspace}
            </Button>
          </>
        }
      />

      {/* Version History Drawer */}
      {showHistory && existing && (
        <Card className="p-5 space-y-3 border-[var(--border-accent)]">
          <div className="text-sm font-bold flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--primary)]" />
            {t.editor.historyTab}
          </div>
          {versions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{t.editor.noVersions}</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold">
                      v{v.versionNumber} · {v.changeSummary}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">
                      {new Date(v.createdAt).toLocaleString()} · {v.snapshot.items.length} {t.common.items}
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void handleRestoreVersion(v.id)}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t.editor.restoreVersion}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Metadata & Visual Identity */}
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                {t.editor.nameLabel}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.editor.namePlaceholder}
                className="wx-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                {t.editor.descLabel}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.editor.descPlaceholder}
                className="wx-input w-full px-3.5 py-2 text-sm resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t.editor.categoryLabel}
                </label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="wx-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {t.editor.hotkeyLabel}
                </label>
                <HotkeyRecorder
                  value={hotkey}
                  onChange={setHotkey}
                  isRtl={isRtl}
                  placeholder="Ctrl+Alt+1"
                  existingHotkeys={[
                    ...workspaces
                      .filter((w) => w.id !== existing?.id && w.hotkey)
                      .map((w) => ({ hotkey: w.hotkey, owner: w.name })),
                    { hotkey: settings.shortcuts.quickLauncher, owner: t.dashboard.quickLauncher },
                    { hotkey: settings.shortcuts.captureSession, owner: t.dashboard.captureSession },
                    { hotkey: settings.shortcuts.toggleVoiceMute, owner: 'Voice Mute' },
                    { hotkey: settings.shortcuts.pushToTalk, owner: t.voice.modePtt },
                    { hotkey: settings.shortcuts.toggleMiniMode, owner: t.dashboard.miniMode },
                  ]}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                {t.editor.delayLabel}
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                step={50}
                value={launchDelayMs}
                onChange={(e) => setLaunchDelayMs(Number(e.target.value))}
                className="wx-input font-mono-tech w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[var(--text-secondary)] leading-relaxed">{t.editor.smartLaunchLabel}</span>
              <Toggle checked={smartLaunch} onChange={setSmartLaunch} />
            </div>
          </Card>

          {/* Color & Icon Picker */}
          <Card className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                {t.editor.colorLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {WORKSPACE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                      color === c ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                {t.editor.iconLabel}
              </label>
              <div className="grid grid-cols-6 gap-1.5">
                {WORKSPACE_ICON_KEYS.slice(0, 18).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    className={`p-2 rounded-lg flex items-center justify-center border cursor-pointer ${
                      icon === key
                        ? 'border-[var(--primary)] bg-[var(--bg-active)] text-[var(--primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <WorkspaceIcon name={key} className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Voice Phrases Card */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Mic className="w-4 h-4 text-[var(--accent)]" />
              {t.editor.voicePhrasesTitle}
            </div>
            <div className="flex gap-2">
              <input
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddVoicePhrase()}
                placeholder={t.editor.voicePhrasePlaceholder}
                className="wx-input flex-1 px-3 py-2 text-xs"
              />
              <Button size="sm" onClick={handleAddVoicePhrase}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {voicePhrases.map((vp) => (
                <Badge key={vp.id} tone="primary" className="py-1">
                  <span>{vp.phrase}</span>
                  <button
                    type="button"
                    onClick={() => setVoicePhrases((prev) => prev.filter((x) => x.id !== vp.id))}
                    className="hover:text-red-300 cursor-pointer"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </Card>
        </div>

        {/* Right 2 Columns: Workspace Items + Visual Monitor Preview */}
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">
                {t.editor.itemsTitle} ({items.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => void openInstalledAppsPicker()}>
                  <AppWindow className="w-3.5 h-3.5 text-[var(--primary)]" />
                  {t.editor.pickInstalled}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handlePickNative('app')}>
                  <Plus className="w-3.5 h-3.5" />
                  {t.editor.addApp}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setWebsiteModal(true)}>
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  {t.editor.addWebsite}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handlePickNative('file')}>
                  <File className="w-3.5 h-3.5 text-emerald-400" />
                  {t.editor.addFile}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handlePickNative('folder')}>
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  {t.editor.addFolder}
                </Button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-[var(--border-default)] text-sm text-[var(--text-secondary)]">
                {isRtl
                  ? 'أضف التطبيقات والمواقع والملفات والمجلدات التي تريد تشغيلها مع هذه المساحة.'
                  : 'Add apps, websites, files, or folders to launch with this workspace.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropItem(idx)}
                    className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--border-accent)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <GripVertical className="w-4 h-4 text-[var(--text-muted)] cursor-grab shrink-0" />
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)] w-5">
                        #{idx + 1}
                      </span>
                      <span className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
                        {item.iconDataUrl ? (
                          <img src={item.iconDataUrl} alt="" className="w-5 h-5 object-contain" />
                        ) : item.type === 'website' ? (
                          <Globe className="w-4 h-4 text-[var(--text-secondary)]" />
                        ) : item.type === 'folder' ? (
                          <FolderOpen className="w-4 h-4 text-[#F0B24A]" />
                        ) : item.type === 'file' ? (
                          <File className="w-4 h-4 text-[#3DD68C]" />
                        ) : (
                          <AppWindow className="w-4 h-4 text-[var(--text-primary)]" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <input
                          value={item.name}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, name: e.target.value } : x))
                            )
                          }
                          className="bg-transparent font-semibold text-sm text-[var(--text-primary)] outline-none w-full"
                        />
                        <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                          {item.target}
                        </div>
                      </div>
                    </div>

                    {/* Per-Item Delay, Monitor, State & Delete */}
                    <div className="flex items-center gap-2 shrink-0">
                      {item.type === 'app' && (
                        <>
                          <select
                            value={item.windowLayout?.monitorIndex ?? 0}
                            onChange={(e) => {
                              const mIdx = Number(e.target.value);
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? {
                                        ...x,
                                        windowLayout: {
                                          ...(x.windowLayout ?? {
                                            relX: 0.05,
                                            relY: 0.05,
                                            relWidth: 0.9,
                                            relHeight: 0.9,
                                            x: 80,
                                            y: 60,
                                            width: 1200,
                                            height: 800,
                                            state: 'normal',
                                          }),
                                          monitorIndex: mIdx,
                                          monitorId: monitors[mIdx]?.id,
                                        },
                                      }
                                    : x
                                )
                              );
                            }}
                            className="wx-input text-[11px] px-2 py-1"
                            title={t.editor.targetMonitor}
                          >
                            {(monitors.length ? monitors : [{ index: 0, label: 'Display 1' }]).map((m) => (
                              <option key={m.index} value={m.index}>
                                {t.layout.monitor} {m.index + 1}
                              </option>
                            ))}
                          </select>

                          <select
                            value={item.windowLayout?.state ?? 'normal'}
                            onChange={(e) => {
                              const st = e.target.value as WindowStateType;
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? {
                                        ...x,
                                        windowLayout: {
                                          ...(x.windowLayout ?? {
                                            monitorIndex: 0,
                                            relX: 0.05,
                                            relY: 0.05,
                                            relWidth: 0.9,
                                            relHeight: 0.9,
                                            x: 80,
                                            y: 60,
                                            width: 1200,
                                            height: 800,
                                          }),
                                          state: st,
                                        },
                                      }
                                    : x
                                )
                              );
                            }}
                            className="wx-input text-[11px] px-2 py-1"
                            title={t.editor.windowState}
                          >
                            <option value="normal">{t.editor.normal}</option>
                            <option value="maximized">{t.editor.maximized}</option>
                            <option value="minimized">{t.editor.minimized}</option>
                          </select>
                        </>
                      )}

                      <input
                        type="number"
                        min={0}
                        max={5000}
                        step={50}
                        value={item.delayMs}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, delayMs: Number(e.target.value) } : x
                            )
                          )
                        }
                        title={t.editor.delayLabel}
                        className="wx-input font-mono-tech w-16 text-[11px] px-2 py-1 text-center"
                      />

                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Compact Visual Window Layout Preview */}
          {items.some((i) => i.type === 'app') && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
                  <Monitor className="w-4 h-4 text-[var(--primary)]" />
                  {isRtl ? 'معاينة توزيع النوافذ' : 'Window Layout Preview'}
                </div>
                <Button size="sm" variant="ghost" onClick={() => setRoute('layout')}>
                  {t.nav.layout}
                </Button>
              </div>
              <div className="relative h-36 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] overflow-hidden">
                {items
                  .filter((i) => i.type === 'app')
                  .map((it, idx) => {
                    const lay = it.windowLayout ?? {
                      relX: (idx % 2) * 0.48 + 0.02,
                      relY: 0.06,
                      relWidth: 0.46,
                      relHeight: 0.88,
                    };
                    return (
                      <div
                        key={it.id}
                        style={{
                          left: `${lay.relX * 100}%`,
                          top: `${lay.relY * 100}%`,
                          width: `${lay.relWidth * 100}%`,
                          height: `${lay.relHeight * 100}%`,
                          borderColor: `${color}88`,
                          backgroundColor: `${color}1F`,
                        }}
                        className="absolute rounded-lg border p-2 text-[11px] font-medium truncate"
                      >
                        {it.name}
                      </div>
                    );
                  })}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Add Website Modal */}
      <Modal open={websiteModal} onClose={() => setWebsiteModal(false)} title={t.editor.websitePromptTitle}>
        <div className="space-y-4">
          <input
            value={webName}
            onChange={(e) => setWebName(e.target.value)}
            placeholder={t.editor.websiteNamePlaceholder}
            className="wx-input w-full px-3.5 py-2.5 text-sm"
          />
          <input
            value={webUrl}
            onChange={(e) => setWebUrl(e.target.value)}
            placeholder={t.editor.websiteUrlPlaceholder}
            className="wx-input font-mono-tech w-full px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWebsiteModal(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={handleAddWebsite}>{t.common.create}</Button>
          </div>
        </div>
      </Modal>

      {/* Installed Apps Auto-Discovery Modal */}
      <Modal
        open={appsModal}
        onClose={() => setAppsModal(false)}
        title={t.editor.installedAppsModalTitle}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ltr:left-3 rtl:right-3" />
            <input
              value={appQuery}
              onChange={(e) => setAppQuery(e.target.value)}
              placeholder={t.common.search}
              className="wx-input w-full py-2 ltr:pl-9 ltr:pr-3 rtl:pr-9 rtl:pl-3 text-sm"
            />
          </div>

          {loadingApps ? (
            <div className="py-10 flex flex-col items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
              {t.editor.scanningApps}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto">
              {installedApps
                .filter((a) => a.name.toLowerCase().includes(appQuery.toLowerCase()))
                .map((app) => (
                  <button
                    key={app.target}
                    type="button"
                    onClick={() => addInstalledApp(app)}
                    className="p-2.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--primary)] flex items-center gap-3 text-start cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center shrink-0">
                      {app.iconDataUrl ? (
                        <img src={app.iconDataUrl} alt="" className="w-5 h-5 object-contain" />
                      ) : (
                        <AppWindow className="w-4 h-4 text-[var(--primary)]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate">{app.name}</span>
                        {app.source === 'uwp_store' && (
                          <span className="text-[9px] font-mono-tech px-1.5 py-0.5 rounded bg-[var(--bg-active)] border border-[var(--border-default)] text-[var(--text-secondary)] shrink-0">
                            Store
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                        {app.target}
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

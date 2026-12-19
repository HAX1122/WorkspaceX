import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  Download,
  Edit3,
  FolderOpen,
  Globe,
  Grid,
  LayoutGrid,
  List,
  Loader2,
  Mic,
  Play,
  Plus,
  Power,
  Search,
  Star,
  Trash2,
  Upload,
  File,
  AppWindow,
} from 'lucide-react';
import type { Workspace, WsxImportPreview } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, Modal } from '@/components/ui';
import { Reveal } from '@/components/MotionPrimitives';

export function DashboardPage({ showAllOnly = false }: { showAllOnly?: boolean }) {
  const {
    workspaces,
    automations,
    healthIssues,
    activeSession,
    launchingWorkspaceId,
    launchProgress,
    settings,
    updateSettings,
    openWorkspaceEditor,
    setRoute,
    launchWorkspace,
    deleteWorkspace,
    toggleFavorite,
    smartCloseSession,
    voiceStatus,
    toggleVoiceListening,
    t,
    isRtl,
    pushToast,
    refreshAll,
  } = useApp();

  const [query, setQuery] = useState('');
  const [importPreview, setImportPreview] = useState<WsxImportPreview | null>(null);
  const [closeModalOpen, setCloseModalOpen] = useState(false);

  const viewMode = settings.general.defaultViewMode;

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    const base = hr < 12 ? t.greetings.morning : hr < 18 ? t.greetings.afternoon : t.greetings.evening;
    const name = settings.general.userName?.trim();
    if (!name) return t.greetings.welcomeGeneric;
    return isRtl ? `${base}، ${name}` : `${base}, ${name}`;
  }, [settings.general.userName, t, isRtl]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return workspaces;
    return workspaces.filter(
      (ws) =>
        ws.name.toLowerCase().includes(q) ||
        ws.description.toLowerCase().includes(q) ||
        ws.category.toLowerCase().includes(q) ||
        ws.voicePhrases.some((v) => v.phrase.toLowerCase().includes(q)) ||
        ws.items.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [workspaces, query]);

  const favorites = useMemo(() => filtered.filter((w) => w.isFavorite), [filtered]);
  const recents = useMemo(
    () =>
      [...filtered]
        .filter((w) => w.lastLaunchedAt)
        .sort((a, b) => (b.lastLaunchedAt || '').localeCompare(a.lastLaunchedAt || ''))
        .slice(0, 4),
    [filtered]
  );

  const upcomingSchedules = useMemo(
    () => automations.filter((a) => a.enabled && a.triggerType === 'schedule').slice(0, 3),
    [automations]
  );

  const handleExportWsx = async (wsId: string) => {
    if (!hasElectronBridge()) return;
    const res = await getApi().exportWsx(wsId);
    if (res.ok) {
      pushToast(isRtl ? 'تم تصدير ملف المساحة (.wsx)' : 'Exported workspace bundle (.wsx)', res.filePath, 'success');
    }
  };

  const handlePickImport = async () => {
    if (!hasElectronBridge()) return;
    const preview = await getApi().inspectWsxFile();
    if (preview) setImportPreview(preview);
  };

  const handleConfirmImport = async () => {
    if (!importPreview?.filePath || !hasElectronBridge()) return;
    const imported = await getApi().confirmWsxImport(importPreview.filePath);
    setImportPreview(null);
    if (imported) {
      await refreshAll();
      pushToast(
        isRtl ? `تم استيراد "${imported.name}" بأمان` : `Safely imported "${imported.name}"`,
        isRtl ? 'راجع العناصر قبل التشغيل.' : 'Review items before launching.',
        'success'
      );
    }
  };

  const formatLastUsed = (iso: string | null) => {
    if (!iso) return t.common.never;
    try {
      return new Intl.DateTimeFormat(isRtl ? 'ar-SA' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const renderWorkspaceCard = (ws: Workspace, idx: number) => {
    const isLaunching = launchingWorkspaceId === ws.id;
    return (
      <Reveal key={ws.id} delay={Math.min(idx * 0.05, 0.25)} reducedMotion={settings.appearance.reducedMotion}>
        <Card
          interactive
          tilt={!settings.appearance.reducedMotion && viewMode === 'grid'}
          className={
            viewMode === 'list'
              ? 'p-4 flex flex-wrap items-center justify-between gap-4'
              : 'p-5 flex flex-col justify-between gap-4 h-full'
          }
        >
        <div className={viewMode === 'list' ? 'flex items-center gap-4 min-w-0 flex-1' : 'space-y-3.5'}>
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border-strong)] bg-[var(--bg-active)] text-[var(--text-primary)]">
                <WorkspaceIcon name={ws.icon} className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[var(--text-primary)] truncate">{ws.name}</h3>
                {ws.description && (
                  <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">{ws.description}</p>
                )}
              </div>
            </div>

            {viewMode === 'grid' && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleFavorite(ws.id)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                  title={isRtl ? 'مفضلة' : 'Favorite'}
                >
                  <Star
                    className={`w-4 h-4 ${
                      ws.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-[var(--text-muted)]'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspaceEditor(ws.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  title={t.common.edit}
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Embedded Item Icons Strip */}
          <div className="flex items-center flex-wrap gap-1.5">
            {ws.items.slice(0, 6).map((item) => (
              <span
                key={item.id}
                title={item.name}
                className="w-7 h-7 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-center overflow-hidden"
              >
                {item.iconDataUrl ? (
                  <img src={item.iconDataUrl} alt={item.name} className="w-4 h-4 object-contain" />
                ) : item.type === 'website' ? (
                  <Globe className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                ) : item.type === 'folder' ? (
                  <FolderOpen className="w-3.5 h-3.5 text-[#F0B24A]" />
                ) : item.type === 'file' ? (
                  <File className="w-3.5 h-3.5 text-[#3DD68C]" />
                ) : (
                  <AppWindow className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                )}
              </span>
            ))}
            {ws.items.length > 6 && (
              <span className="font-mono-tech text-[11px] px-1.5 text-[var(--text-muted)]">
                +{ws.items.length - 6}
              </span>
            )}
            <span className="text-xs text-[var(--text-muted)] ms-1">
              {ws.items.length} {ws.items.length === 1 ? t.common.item : t.common.items}
            </span>
          </div>

          {/* Metadata Badges: Hotkey + Voice Phrase + Last Used */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            {ws.hotkey && <span className="wx-kbd">{ws.hotkey}</span>}
            {ws.voicePhrases[0] && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-active)] border border-[var(--border-strong)] text-[var(--text-primary)] font-medium">
                <Mic className="w-3 h-3 text-[#3DD68C]" />
                {ws.voicePhrases[0].phrase}
              </span>
            )}
            <span className="text-[var(--text-muted)] flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatLastUsed(ws.lastLaunchedAt)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div
          className={
            viewMode === 'list'
              ? 'flex items-center gap-2 shrink-0'
              : 'flex items-center justify-between pt-3 border-t border-[var(--border-subtle)] gap-2'
          }
        >
          <div className="flex items-center gap-1">
            {viewMode === 'list' && (
              <>
                <button
                  type="button"
                  onClick={() => void toggleFavorite(ws.id)}
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      ws.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-[var(--text-muted)]'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspaceEditor(ws.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void handleExportWsx(ws.id)}
              title={t.wsx.exportWorkspace}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm(isRtl ? `حذف مساحة "${ws.name}"؟` : `Delete workspace "${ws.name}"?`)) {
                  void deleteWorkspace(ws.id);
                }
              }}
              title={t.common.delete}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <Button
            size="sm"
            disabled={isLaunching || ws.items.length === 0}
            onClick={() => void launchWorkspace(ws.id, 'manual')}
          >
            {isLaunching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {launchProgress && launchProgress.workspaceId === ws.id
                  ? `${launchProgress.index}/${launchProgress.total}`
                  : t.common.launching}
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                {t.common.launch}
              </>
            )}
          </Button>
        </div>
      </Card>
      </Reveal>
    );
  };

  return (
    <div className="space-y-7">
      {/* Top Hero Greeting & Actions */}
      <Reveal reducedMotion={settings.appearance.reducedMotion}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tech text-[11px] uppercase tracking-widest text-[var(--text-muted)] mb-1">
              01 · WORKSPACEX
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-gradient-chrome">
              {showAllOnly ? t.nav.workspaces : greeting}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">{t.app.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="md" onClick={() => void handlePickImport()}>
              <Upload className="w-4 h-4" />
              {t.wsx.importWorkspace}
            </Button>
            <Button variant="secondary" size="md" onClick={() => setRoute('capture')}>
              <Camera className="w-4 h-4" />
              {t.dashboard.captureSession}
            </Button>
            <Button size="md" onClick={() => openWorkspaceEditor(null)}>
              <Plus className="w-4 h-4" />
              {t.dashboard.newWorkspace}
            </Button>
          </div>
        </div>
      </Reveal>

      {/* Active Session Smart Close Banner */}
      {activeSession && (
        <Card className="p-4 border-[var(--border-strong)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3DD68C] animate-pulse" />
            <div>
              <div className="text-xs font-semibold text-[#3DD68C]">{t.dashboard.activeSessionTitle}</div>
              <div className="text-sm font-bold">
                {activeSession.workspaceName} ·{' '}
                <span className="font-normal text-[var(--text-secondary)]">
                  {activeSession.launchedPids.length} {t.common.items}
                </span>
              </div>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={() => setCloseModalOpen(true)}>
            <Power className="w-3.5 h-3.5" />
            {t.dashboard.smartCloseBtn}
          </Button>
        </Card>
      )}

      {/* Health Alert Banner */}
      {healthIssues.length > 0 && !showAllOnly && (
        <Card className="p-3.5 border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              {t.dashboard.healthIssuesBanner} ({healthIssues.length})
            </span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRoute('insights')}>
            {t.dashboard.viewHealth}
          </Button>
        </Card>
      )}

      {/* Search Bar & View Toggle */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ltr:left-3.5 rtl:right-3.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
            className="wx-input w-full py-2.5 ltr:pl-10 ltr:pr-4 rtl:pr-10 rtl:pl-4 text-sm"
          />
        </div>
        <div className="flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
          <button
            type="button"
            onClick={() =>
              void updateSettings({ general: { ...settings.general, defaultViewMode: 'grid' } })
            }
            className={`p-2 rounded-lg cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[var(--bg-active)] text-[var(--primary)]'
                : 'text-[var(--text-muted)]'
            }`}
            title={t.dashboard.gridView}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              void updateSettings({ general: { ...settings.general, defaultViewMode: 'list' } })
            }
            className={`p-2 rounded-lg cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[var(--bg-active)] text-[var(--primary)]'
                : 'text-[var(--text-muted)]'
            }`}
            title={t.dashboard.listView}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dashboard Summary Widgets (Home Only) */}
      {!showAllOnly && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Voice Quick Control Card */}
          <Card className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-secondary)]">{t.nav.voice}</div>
              <div className="text-sm font-bold mt-0.5 truncate">
                {voiceStatus.listening ? t.dashboard.voiceListeningOn : t.dashboard.voiceListeningOff}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1">
                {isRtl ? 'قل كلمتك، وابدأ' : 'Say your phrase, launch instantly'}
              </div>
            </div>
            <Button
              variant={voiceStatus.listening ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => (voiceStatus.enabled ? void toggleVoiceListening() : setRoute('voice'))}
            >
              <Mic className="w-3.5 h-3.5" />
              {voiceStatus.listening ? t.common.active : t.common.open}
            </Button>
          </Card>

          {/* Upcoming Schedules */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[var(--text-secondary)]">{t.dashboard.upcomingSchedules}</span>
              <button
                type="button"
                onClick={() => setRoute('automation')}
                className="text-[11px] text-[var(--primary)] hover:underline cursor-pointer"
              >
                {t.nav.automation}
              </button>
            </div>
            {upcomingSchedules.length > 0 ? (
              <div className="space-y-1.5">
                {upcomingSchedules.map((rule) => (
                  <div key={rule.id} className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{rule.name}</span>
                    <span className="wx-kbd">{rule.triggerConfig.time || '--:--'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-[var(--text-muted)]">
                {isRtl ? 'لا توجد مواعيد مجدولة نشطة' : 'No active schedules yet'}
              </div>
            )}
          </Card>

          {/* Quick Templates & Restore Last */}
          <Card className="p-4 flex flex-col justify-between gap-2">
            <div className="text-xs text-[var(--text-secondary)]">{t.dashboard.restoreLast}</div>
            {recents[0] ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold truncate">{recents[0].name}</span>
                <Button size="sm" variant="secondary" onClick={() => void launchWorkspace(recents[0].id)}>
                  <Play className="w-3.5 h-3.5" />
                  {t.common.launch}
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setRoute('templates')}>
                <Grid className="w-3.5 h-3.5" />
                {t.nav.templates}
              </Button>
            )}
          </Card>
        </div>
      )}

      {/* Empty State */}
      {workspaces.length === 0 ? (
        <Card className="p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--bg-active)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-primary)]">
            <Plus className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold">{t.dashboard.emptyTitle}</h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">{t.dashboard.emptyDesc}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button onClick={() => openWorkspaceEditor(null)}>
              <Plus className="w-4 h-4" />
              {t.dashboard.newWorkspace}
            </Button>
            <Button variant="secondary" onClick={() => setRoute('templates')}>
              {t.nav.templates}
            </Button>
            <Button variant="secondary" onClick={() => setRoute('capture')}>
              <Camera className="w-4 h-4" />
              {t.dashboard.captureSession}
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Favorites */}
          {!showAllOnly && favorites.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {t.dashboard.favorites}
                </h2>
              </div>
              <div
                className={
                  viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'space-y-3'
                }
              >
                {favorites.map((w, i) => renderWorkspaceCard(w, i))}
              </div>
            </section>
          )}

          {/* All / Filtered Workspaces */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.dashboard.allWorkspaces} ({filtered.length})
              </h2>
            </div>
            {filtered.length === 0 ? (
              <Card className="p-8 text-center text-sm text-[var(--text-secondary)]">{t.common.noResults}</Card>
            ) : (
              <div
                className={
                  viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4' : 'space-y-3'
                }
              >
                {filtered.map((w, i) => renderWorkspaceCard(w, i))}
              </div>
            )}
          </section>
        </>
      )}

      {/* .wsx Safe Import Preview Modal */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title={t.wsx.previewTitle}
        maxWidth="max-w-xl"
      >
        {importPreview && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-xs text-sky-300">
              {t.wsx.securityNote}
            </div>

            {importPreview.errors.length > 0 && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-300 space-y-1">
                {importPreview.errors.map((e, i) => (
                  <div key={i}>{e}</div>
                ))}
              </div>
            )}

            {importPreview.warnings.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-300 space-y-1">
                <div className="font-bold">{t.wsx.warningsTitle}</div>
                {importPreview.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {importPreview.bundle && (
              <div className="space-y-2">
                <div className="text-sm font-bold">{importPreview.bundle.workspace.name}</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {importPreview.bundle.workspace.description}
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1.5 pt-2">
                  {importPreview.bundle.workspace.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-medium truncate">{it.name}</span>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate max-w-[260px]">
                        {it.target}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-default)]">
              <Button variant="secondary" onClick={() => setImportPreview(null)}>
                {t.common.cancel}
              </Button>
              <Button disabled={!importPreview.valid} onClick={() => void handleConfirmImport()}>
                {t.wsx.confirmImport}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Smart Close Confirmation Modal */}
      <Modal
        open={closeModalOpen && Boolean(activeSession)}
        onClose={() => setCloseModalOpen(false)}
        title={t.dashboard.smartCloseBtn}
      >
        {activeSession && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {isRtl
                ? 'سيتم إرسال إغلاق آمن (WM_CLOSE) للتطبيقات التي شغّلها WorkspaceX فقط خلال هذه الجلسة، دون إغلاق تطبيقاتك السابقة أو فقدان الملفات غير المحفوظة.'
                : 'WorkspaceX will send a graceful close signal (WM_CLOSE) ONLY to apps launched during this session. Previously open apps and unsaved document prompts remain safe.'}
            </p>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {activeSession.launchedPids.map((p) => (
                <div
                  key={p.pid}
                  className="p-2.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between text-xs"
                >
                  <span className="font-medium">{p.name}</span>
                  <Badge>PID {p.pid}</Badge>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCloseModalOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  setCloseModalOpen(false);
                  await smartCloseSession();
                }}
              >
                {t.common.confirm}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

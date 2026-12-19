import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  Keyboard,
  Layers,
  Mic,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  Workflow,
} from 'lucide-react';
import type { AppSettings, BackupEntry, UpdateCheckResult } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader, Toggle } from '@/components/ui';
import { HotkeyRecorder } from '@/components/HotkeyRecorder';

type SectionKey = keyof AppSettings | 'about';

export function SettingsPage() {
  const { settings, workspaces, updateSettings, resetSettingsSection, setRoute, t, isRtl, pushToast, refreshAll } = useApp();
  const [activeSection, setActiveSection] = useState<SectionKey>('general');
  const [search, setSearch] = useState('');
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [shortcutConflicts, setShortcutConflicts] = useState<string[]>([]);
  const [logs, setLogs] = useState('');
  const [diagNote, setDiagNote] = useState('');
  const [savingDiag, setSavingDiag] = useState(false);

  const handleSaveDiagnostic = async () => {
    if (!hasElectronBridge()) return;
    setSavingDiag(true);
    try {
      const res = await getApi().saveDiagnosticReport(diagNote);
      if (res.ok) {
        pushToast(
          isRtl ? 'تم حفظ التقرير التشخيصي بنجاح' : 'Diagnostic report saved',
          res.filePath,
          'success'
        );
      }
    } finally {
      setSavingDiag(false);
    }
  };

  const handleCopyDiagnostic = async () => {
    if (!hasElectronBridge()) return;
    const md = await getApi().generateDiagnosticReport(diagNote);
    await navigator.clipboard.writeText(md);
    pushToast(
      isRtl ? 'تم نسخ التقرير التشخيصي للحافظة' : 'Diagnostic report copied to clipboard',
      isRtl ? 'يمكنك لصقه مباشرة للمطور أو في GitHub Issues.' : 'Ready to paste directly into GitHub Issues.',
      'success'
    );
  };

  const sections: Array<{ id: SectionKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'general', label: t.settings.sections.general, icon: SettingsIcon },
    { id: 'appearance', label: t.settings.sections.appearance, icon: Palette },
    { id: 'workspaces', label: t.settings.sections.workspaces, icon: Layers },
    { id: 'voice', label: t.settings.sections.voice, icon: Mic },
    { id: 'background', label: t.settings.sections.background, icon: Cpu },
    { id: 'shortcuts', label: t.settings.sections.shortcuts, icon: Keyboard },
    { id: 'automation', label: t.settings.sections.automation, icon: Workflow },
    { id: 'notifications', label: t.settings.sections.notifications, icon: Bell },
    { id: 'privacy', label: t.settings.sections.privacy, icon: Shield },
    { id: 'backup', label: t.settings.sections.backup, icon: Archive },
    { id: 'updates', label: t.settings.sections.updates, icon: RefreshCw },
    { id: 'about', label: t.settings.sections.about, icon: Info },
  ];

  const filteredSections = sections.filter((s) =>
    s.label.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (!hasElectronBridge()) return;
    void getApi().listBackups().then(setBackups);
    void getApi().getSystemInfo().then((info) => setShortcutConflicts(info.shortcutConflicts || []));
  }, []);

  const handleCreateBackup = async () => {
    if (!hasElectronBridge()) return;
    await getApi().createBackup('manual');
    const list = await getApi().listBackups();
    setBackups(list);
    pushToast(isRtl ? 'تم إنشاء نسخة احتياطية بنجاح' : 'Backup created successfully', undefined, 'success');
  };

  const handleRestoreBackup = async (fullPath: string) => {
    if (!hasElectronBridge()) return;
    if (!confirm(isRtl ? 'استعادة هذه النسخة الاحتياطية؟ سيتم أخذ نسخة أمان أولًا.' : 'Restore this backup? A safety backup will be saved first.')) {
      return;
    }
    const res = await getApi().restoreBackup(fullPath);
    if (res.ok) {
      await refreshAll();
      pushToast(isRtl ? 'تمت استعادة البيانات بنجاح' : 'Backup restored successfully', undefined, 'success');
    } else {
      pushToast(isRtl ? 'فشلت الاستعادة' : 'Restore failed', res.error, 'error');
    }
  };

  const handleCheckUpdates = async () => {
    if (!hasElectronBridge()) return;
    setCheckingUpdate(true);
    try {
      const res = await getApi().checkForUpdates();
      setUpdateResult(res);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const Row = ({
    label,
    desc,
    control,
  }: {
    label: string;
    desc?: string;
    control: React.ReactNode;
  }) => (
    <div className="py-3.5 border-b border-[var(--border-subtle)] last:border-b-0 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-[var(--text-primary)]">{label}</div>
        {desc && <div className="text-xs text-[var(--text-secondary)] mt-0.5">{desc}</div>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.settings.title}
        action={
          activeSection !== 'about' && (
            <Button variant="secondary" size="sm" onClick={() => void resetSettingsSection(activeSection)}>
              <RotateCcw className="w-3.5 h-3.5" />
              {t.settings.resetSection}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Settings Navigation + Search */}
        <Card className="p-3 space-y-3 h-fit">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 ltr:left-3 rtl:right-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.settings.searchPlaceholder}
              className="wx-input w-full py-2 ltr:pl-8 ltr:pr-2.5 rtl:pr-8 rtl:pl-2.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            {filteredSections.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    if (sec.id === 'about') setRoute('about');
                    else setActiveSection(sec.id);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--bg-active)] text-[var(--text-primary)] border border-[var(--border-accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <span className="truncate">{sec.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right Section Panel */}
        <Card className="lg:col-span-3 p-6">
          {activeSection === 'general' && (
            <div>
              <Row
                label={t.settings.languageLabel}
                control={
                  <select
                    value={settings.general.language}
                    onChange={(e) =>
                      void updateSettings({
                        general: { ...settings.general, language: e.target.value as 'ar' | 'en' },
                      })
                    }
                    className="wx-input px-3 py-2 text-xs"
                  >
                    <option value="ar">العربية (RTL)</option>
                    <option value="en">English (LTR)</option>
                  </select>
                }
              />
              <Row
                label={t.onboarding.yourNameLabel}
                control={
                  <input
                    value={settings.general.userName}
                    onChange={(e) =>
                      void updateSettings({
                        general: { ...settings.general, userName: e.target.value },
                      })
                    }
                    placeholder={t.onboarding.yourNamePlaceholder}
                    className="wx-input px-3 py-2 text-xs w-52"
                  />
                }
              />
              <Row
                label={isRtl ? 'التأكيد قبل الإغلاق الذكي للجلسة' : 'Confirm before Smart Close'}
                control={
                  <Toggle
                    checked={settings.general.confirmBeforeSmartClose}
                    onChange={(v) =>
                      void updateSettings({
                        general: { ...settings.general, confirmBeforeSmartClose: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'appearance' && (
            <div>
              <Row
                label={t.settings.themeLabel}
                control={
                  <select
                    value={settings.appearance.theme}
                    onChange={(e) =>
                      void updateSettings({
                        appearance: {
                          ...settings.appearance,
                          theme: e.target.value as AppSettings['appearance']['theme'],
                        },
                      })
                    }
                    className="wx-input px-3 py-2 text-xs"
                  >
                    <option value="dark">{t.settings.themeDark}</option>
                    <option value="light">{t.settings.themeLight}</option>
                    <option value="system">{t.settings.themeSystem}</option>
                  </select>
                }
              />
              <Row
                label={t.settings.reducedMotion}
                control={
                  <Toggle
                    checked={settings.appearance.reducedMotion}
                    onChange={(v) =>
                      void updateSettings({
                        appearance: { ...settings.appearance, reducedMotion: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'كثافة مضغوطة للقوائم' : 'Compact interface density'}
                control={
                  <Toggle
                    checked={settings.appearance.compactDensity}
                    onChange={(v) =>
                      void updateSettings({
                        appearance: { ...settings.appearance, compactDensity: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'workspaces' && (
            <div>
              <Row
                label={t.editor.delayLabel}
                control={
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={50}
                    value={settings.workspaces.defaultLaunchDelayMs}
                    onChange={(e) =>
                      void updateSettings({
                        workspaces: {
                          ...settings.workspaces,
                          defaultLaunchDelayMs: Number(e.target.value),
                        },
                      })
                    }
                    className="wx-input font-mono-tech w-24 px-3 py-1.5 text-xs"
                  />
                }
              />
              <Row
                label={t.editor.smartLaunchLabel}
                control={
                  <Toggle
                    checked={settings.workspaces.smartLaunchDefault}
                    onChange={(v) =>
                      void updateSettings({
                        workspaces: { ...settings.workspaces, smartLaunchDefault: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'استعادة مواقع النوافذ تلقائيًا عند التشغيل' : 'Restore saved window layouts on launch'}
                control={
                  <Toggle
                    checked={settings.workspaces.restoreWindowLayouts}
                    onChange={(v) =>
                      void updateSettings({
                        workspaces: { ...settings.workspaces, restoreWindowLayouts: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'voice' && (
            <div className="space-y-4">
              <Row
                label={t.voice.lockScreenInfo}
                control={
                  <Toggle
                    checked={settings.voice.pauseOnLockScreen}
                    onChange={(v) =>
                      void updateSettings({ voice: { ...settings.voice, pauseOnLockScreen: v } })
                    }
                  />
                }
              />
              <Row
                label={t.voice.cooldownLabel}
                control={
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={Math.round(settings.voice.cooldownMs / 1000)}
                    onChange={(e) =>
                      void updateSettings({
                        voice: { ...settings.voice, cooldownMs: Number(e.target.value) * 1000 },
                      })
                    }
                    className="wx-input font-mono-tech w-20 px-3 py-1.5 text-xs"
                  />
                }
              />
              <Button variant="secondary" onClick={() => setRoute('voice')}>
                <Mic className="w-4 h-4" />
                {isRtl ? 'فتح استوديو التحكم الصوتي الكامل' : 'Open Full Voice Launch Studio'}
              </Button>
            </div>
          )}

          {activeSection === 'background' && (
            <div>
              <Row
                label={t.settings.minimizeToTray}
                control={
                  <Toggle
                    checked={settings.background.minimizeToTrayOnClose}
                    onChange={(v) =>
                      void updateSettings({
                        background: { ...settings.background, minimizeToTrayOnClose: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={t.settings.launchAtStartup}
                control={
                  <Toggle
                    checked={settings.background.launchAtStartup}
                    onChange={(v) =>
                      void updateSettings({
                        background: { ...settings.background, launchAtStartup: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={t.settings.startMinimized}
                control={
                  <Toggle
                    checked={settings.background.startMinimized}
                    onChange={(v) =>
                      void updateSettings({
                        background: { ...settings.background, startMinimized: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={t.settings.lowPowerIdle}
                control={
                  <Toggle
                    checked={settings.background.lowPowerIdleMode}
                    onChange={(v) =>
                      void updateSettings({
                        background: { ...settings.background, lowPowerIdleMode: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'shortcuts' && (
            <div className="space-y-4">
              {shortcutConflicts.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    {t.settings.shortcutConflicts}
                  </div>
                  {shortcutConflicts.map((c, i) => (
                    <div key={i}>• {c}</div>
                  ))}
                </div>
              )}

              {(
                [
                  ['quickLauncher', t.dashboard.quickLauncher],
                  ['captureSession', t.dashboard.captureSession],
                  ['toggleVoiceMute', isRtl ? 'كتم/تفعيل الميكروفون فورًا' : 'Instant Mic Mute Toggle'],
                  ['pushToTalk', t.voice.modePtt],
                  ['toggleMiniMode', t.dashboard.miniMode],
                ] as Array<[keyof AppSettings['shortcuts'], string]>
              ).map(([key, label]) => (
                <Row
                  key={key}
                  label={label}
                  control={
                    <HotkeyRecorder
                      value={settings.shortcuts[key]}
                      onChange={(next) =>
                        void updateSettings({
                          shortcuts: { ...settings.shortcuts, [key]: next },
                        })
                      }
                      isRtl={isRtl}
                      className="w-60"
                      existingHotkeys={[
                        ...workspaces.filter((w) => w.hotkey).map((w) => ({ hotkey: w.hotkey, owner: w.name })),
                        ...(Object.entries(settings.shortcuts) as Array<[keyof AppSettings['shortcuts'], string]>)
                          .filter(([k, v]) => k !== key && Boolean(v))
                          .map(([k, v]) => ({ hotkey: v, owner: k })),
                      ]}
                    />
                  }
                />
              ))}
            </div>
          )}

          {activeSection === 'automation' && (
            <div>
              <Row
                label={isRtl ? 'تفعيل محرك الأتمتة بالخلفية' : 'Enable Background Automation Engine'}
                control={
                  <Toggle
                    checked={settings.automation.enabled}
                    onChange={(v) =>
                      void updateSettings({ automation: { ...settings.automation, enabled: v } })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'مشغّلات الشاشة الخارجية' : 'External Display Triggers'}
                control={
                  <Toggle
                    checked={settings.automation.enableDisplayTriggers}
                    onChange={(v) =>
                      void updateSettings({
                        automation: { ...settings.automation, enableDisplayTriggers: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'مشغّلات شبكات Wi-Fi' : 'Wi-Fi Network Triggers'}
                control={
                  <Toggle
                    checked={settings.automation.enableWifiTriggers}
                    onChange={(v) =>
                      void updateSettings({
                        automation: { ...settings.automation, enableWifiTriggers: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'notifications' && (
            <div>
              <Row
                label={isRtl ? 'تفعيل إشعارات سطح المكتب' : 'Enable Desktop Notifications'}
                control={
                  <Toggle
                    checked={settings.notifications.enabled}
                    onChange={(v) =>
                      void updateSettings({
                        notifications: { ...settings.notifications, enabled: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'إشعار اكتمال تشغيل المساحة' : 'Workspace launch completion alerts'}
                control={
                  <Toggle
                    checked={settings.notifications.launchComplete}
                    onChange={(v) =>
                      void updateSettings({
                        notifications: { ...settings.notifications, launchComplete: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'إشعار التعرف على الأمر الصوتي' : 'Voice command recognition alerts'}
                control={
                  <Toggle
                    checked={settings.notifications.voiceRecognized}
                    onChange={(v) =>
                      void updateSettings({
                        notifications: { ...settings.notifications, voiceRecognized: v },
                      })
                    }
                  />
                }
              />
            </div>
          )}

          {activeSection === 'privacy' && (
            <div className="space-y-4">
              <Row
                label={isRtl ? 'إخفاء المسارات الشخصية داخل ملفات السجل' : 'Redact personal paths in log files'}
                control={
                  <Toggle
                    checked={settings.privacy.redactPathsInLogs}
                    onChange={(v) =>
                      void updateSettings({
                        privacy: { ...settings.privacy, redactPathsInLogs: v },
                      })
                    }
                  />
                }
              />
              <Row
                label={isRtl ? 'السماح بإحصائيات الاستخدام المحلية' : 'Track local usage insights (on-device only)'}
                control={
                  <Toggle
                    checked={settings.privacy.localAnalyticsEnabled}
                    onChange={(v) =>
                      void updateSettings({
                        privacy: { ...settings.privacy, localAnalyticsEnabled: v },
                      })
                    }
                  />
                }
              />
              {/* One-Click Privacy-Safe Diagnostic Report */}
              <div className="p-4 rounded-2xl bg-[var(--bg-inset)] border border-[var(--border-strong)] space-y-3">
                <div className="flex items-start gap-2.5">
                  <FileWarning className="w-4 h-4 text-[var(--text-primary)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      {isRtl ? 'تقرير تشخيصي تلقائي لحل المشاكل' : 'One-Click Diagnostic Report'}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      {isRtl
                        ? 'يجمع معلومات النظام والشاشات وفحص السلامة وآخر السجلات مع إخفاء المسارات الشخصية وأي بيانات حساسة تلقائيًا لإرساله للمطور.'
                        : 'Collects system specs, monitor DPI topology, health checks, and redacted logs automatically (zero personal paths or secrets) to share with the developer.'}
                    </p>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={diagNote}
                  onChange={(e) => setDiagNote(e.target.value)}
                  placeholder={
                    isRtl
                      ? 'صف المشكلة باختصار (اختياري) — مثال: الشاشة الثانية لم تستعد موضع النافذة...'
                      : 'Briefly describe the issue (optional) — e.g. second monitor window did not reposition...'
                  }
                  className="wx-input w-full px-3 py-2 text-xs resize-none"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={savingDiag} onClick={() => void handleSaveDiagnostic()}>
                    <Download className="w-3.5 h-3.5" />
                    {isRtl ? 'حفظ تقرير تشخيصي (.md)' : 'Save Diagnostic Report (.md)'}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void handleCopyDiagnostic()}>
                    <Copy className="w-3.5 h-3.5" />
                    {isRtl ? 'نسخ التقرير للحافظة' : 'Copy Report'}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const res = await getApi().exportAllData();
                    if (res.ok) pushToast(isRtl ? 'تم تصدير بياناتك بنجاح' : 'Data exported', res.filePath, 'success');
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.settings.exportAllData}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    const text = await getApi().readLogs();
                    setLogs(text || 'No logs yet.');
                  }}
                >
                  {isRtl ? 'عرض السجل المنقّح' : 'View Redacted Logs'}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    if (confirm(isRtl ? 'سيتم حذف جميع المساحات والإعدادات بعد حفظ نسخة احتياطية. متابعة؟' : 'Delete all local workspaces and settings (after creating a backup)?')) {
                      await getApi().wipeAllData();
                      await refreshAll();
                      pushToast(isRtl ? 'تم مسح البيانات المحلية' : 'Local data wiped', undefined, 'warning');
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.settings.wipeAllData}
                </Button>
              </div>
              {logs && (
                <pre className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] text-[11px] font-mono-tech max-h-48 overflow-auto whitespace-pre-wrap">
                  {logs}
                </pre>
              )}
            </div>
          )}

          {activeSection === 'backup' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs text-[var(--text-secondary)]">
                  {isRtl ? 'تُحفظ النسخ محليًا في مجلد AppData بصيغة SQLite كاملة.' : 'Full SQLite backups stored locally in AppData.'}
                </div>
                <Button size="sm" onClick={() => void handleCreateBackup()}>
                  <Archive className="w-3.5 h-3.5" />
                  {t.settings.createBackupNow}
                </Button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {backups.map((b) => (
                  <div
                    key={b.fileName}
                    className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-tech font-medium truncate">{b.fileName}</div>
                      <div className="text-[var(--text-muted)] mt-0.5">
                        {(b.sizeBytes / 1024).toFixed(1)} KB · {new Date(b.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => void handleRestoreBackup(b.fullPath)}>
                      {t.settings.restoreBackup}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'updates' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold">WorkspaceX v2.0.0</div>
                  <div className="text-xs text-[var(--text-secondary)] font-mono-tech">
                    GitHub · {settings.updates.githubRepo}
                  </div>
                </div>
                <Button disabled={checkingUpdate} onClick={() => void handleCheckUpdates()}>
                  <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  {t.settings.checkUpdatesNow}
                </Button>
              </div>

              {updateResult && (
                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {updateResult.hasUpdate ? t.settings.updateAvailable : t.settings.upToDate}
                    </span>
                    <Badge tone={updateResult.hasUpdate ? 'primary' : 'success'}>
                      v{updateResult.latestVersion}
                    </Badge>
                  </div>
                  {updateResult.error && <div className="text-amber-400">{updateResult.error}</div>}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void getApi().openExternal(updateResult.releaseUrl)}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    GitHub Releases
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

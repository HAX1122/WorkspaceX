import React, { useEffect, useState } from 'react';
import { Bug, Download, ExternalLink, FileText, Github, Globe, Lightbulb, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { HatemEmblem, WorkspaceXMark } from '@/lib/icons';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card } from '@/components/ui';

export function AboutPage() {
  const { t, isRtl, pushToast } = useApp();
  const [sysInfo, setSysInfo] = useState<{
    version: string;
    dbPath: string;
    backupsDir: string;
    memoryMB: number;
    startupMs: number;
  } | null>(null);

  useEffect(() => {
    if (!hasElectronBridge()) return;
    void getApi().getSystemInfo().then(setSysInfo);
  }, []);

  const openUrl = (url: string) => {
    if (hasElectronBridge()) void getApi().openExternal(url);
    else window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Product Hero Card */}
      <Card className="p-8 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <WorkspaceXMark size={72} />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-tight text-gradient-chrome" dir="ltr">
                  Workspace<span className="text-[var(--text-muted)]">X</span>
                </h1>
                <Badge tone="primary" className="font-mono-tech">
                  Version {sysInfo?.version || '2.0.0'}
                </Badge>
              </div>
              <p className="text-sm text-[var(--text-secondary)] mt-1.5">
                Your space. Your flow. · مساحتك، بأسلوبك.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={async () => {
                if (!hasElectronBridge()) return;
                const res = await getApi().saveDiagnosticReport('');
                if (res.ok) {
                  pushToast(
                    isRtl ? 'تم حفظ التقرير التشخيصي بنجاح' : 'Diagnostic report saved',
                    res.filePath,
                    'success'
                  );
                }
              }}
            >
              <Download className="w-3.5 h-3.5" />
              {isRtl ? 'حفظ تقرير تشخيصي' : 'Diagnostic Report'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openUrl('https://github.com/HAX1122/WorkspaceX/issues/new?labels=bug')}
            >
              <Bug className="w-3.5 h-3.5" />
              {t.about.reportIssue}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openUrl('https://github.com/HAX1122/WorkspaceX/issues/new?labels=enhancement')}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {t.about.requestFeature}
            </Button>
          </div>
        </div>
      </Card>

      {/* Developer Identity Card — Hatem Alharbi (hatm.site Obsidian Aesthetic) */}
      <div className="rounded-2xl p-6 border border-white/15 bg-gradient-to-b from-[#141418] to-[#08080A] text-[#F5F5F3] shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <HatemEmblem size={58} />
            <div>
              <div
                className={
                  isRtl
                    ? 'text-xs font-medium text-[#8A8A93]'
                    : 'font-mono-tech text-[11px] uppercase tracking-widest text-[#8A8A93]'
                }
              >
                {t.about.designedBy}
              </div>
              <h2 className="text-xl font-bold text-white mt-0.5">Hatem Alharbi</h2>
              <p className="text-xs text-[#A1A1AA] mt-1">
                {isRtl
                  ? 'مهندس برمجيات — منصات إنتاجية وأدوات مكتبية تحترم الخصوصية.'
                  : 'Software Engineer — Precision desktop & web productivity tools built with privacy first.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openUrl('https://www.hatm.site')}
              className="px-4 py-2 rounded-xl bg-[#F5F5F3] text-[#08080A] font-semibold text-xs inline-flex items-center gap-2 hover:bg-white transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="font-mono-tech">hatm.site</span>
              <ExternalLink className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => openUrl('https://github.com/HAX1122')}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-medium text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Github className="w-3.5 h-3.5" />
              <span className="font-mono-tech">github.com/HAX1122</span>
            </button>
          </div>
        </div>
      </div>

      {/* Links: Changelog, License, Privacy, System Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sparkles className="w-4 h-4 text-[var(--primary)]" />
            {t.about.changelog} · v2.0.0
          </div>
          <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
            <li>• {isRtl ? 'إعادة تصميم شاملة للهوية البصرية والشعار والواجهات (RTL/LTR)' : 'Complete visual identity, logo & RTL/LTR UI redesign'}</li>
            <li>• {isRtl ? 'التحكم الصوتي المحلي Offline Voice Launch بالعربية والإنجليزية' : '100% Offline Voice Launch (Arabic/Saudi & English)'}</li>
            <li>• {isRtl ? 'العمل بالخلفية عبر شريط النظام، Quick Launcher، وMini Mode' : 'System Tray Background Mode, Quick Launcher & Mini Mode'}</li>
            <li>• {isRtl ? 'مصمم تخطيط النوافذ، وضع التركيز، الأتمتة، وفحص السلامة' : 'Multi-monitor Layout Designer, Focus Mode, Automation & Health Check'}</li>
          </ul>
          <div className="pt-2 flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openUrl('https://github.com/HAX1122/WorkspaceX/releases')}
            >
              <FileText className="w-3.5 h-3.5" />
              GitHub Releases
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {t.about.privacySummary} & {t.about.license}
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {isRtl
              ? 'جميع مساحات العمل وسجلات التشغيل تُخزن محليًا على جهازك في SQLite بوضع WAL. لا يتم إرسال أي تسجيل صوتي أو بيانات استخدام لخوادم خارجية. مرخّص بموجب رخصة MIT.'
              : 'All workspaces and history stay locally on your device in WAL-mode SQLite. Zero telemetry, zero cloud audio uploads. Released under the MIT License.'}
          </p>
          {sysInfo && (
            <div className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] font-mono-tech text-[11px] text-[var(--text-muted)] space-y-1">
              <div>Startup: {sysInfo.startupMs || '<400'} ms · RAM: {sysInfo.memoryMB} MB</div>
              <div className="truncate">DB: {sysInfo.dbPath}</div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

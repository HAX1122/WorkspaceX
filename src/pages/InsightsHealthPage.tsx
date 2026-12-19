import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderSearch,
  Layers,
  RefreshCw,
  Rocket,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { HealthIssue, UsageInsights } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader } from '@/components/ui';
import { AnimatedCounter } from '@/components/MotionPrimitives';

export function InsightsHealthPage() {
  const { workspaces, saveWorkspace, refreshAll, t, isRtl, pushToast } = useApp();
  const [insights, setInsights] = useState<UsageInsights | null>(null);
  const [issues, setIssues] = useState<HealthIssue[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    if (!hasElectronBridge()) return;
    setLoading(true);
    try {
      const [ins, hIssues] = await Promise.all([getApi().getUsageInsights(), getApi().runHealthCheck()]);
      setInsights(ins);
      setIssues(hIssues);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [workspaces.length]);

  const handleRelocateIssue = async (issue: HealthIssue) => {
    if (!hasElectronBridge() || !issue.itemId) return;
    const kind =
      issue.code === 'missing_folder' ? 'folder' : issue.code === 'missing_app' ? 'app' : 'file';
    const picked = await getApi().pickPath(kind);
    if (!picked) return;

    const ws = workspaces.find((w) => w.id === issue.workspaceId);
    if (!ws) return;

    const nextItems = ws.items.map((it) =>
      it.id === issue.itemId
        ? { ...it, target: picked.path, iconDataUrl: picked.iconDataUrl ?? it.iconDataUrl }
        : it
    );
    await saveWorkspace({ ...ws, items: nextItems }, `Relocated "${issue.itemName}"`);
    await refreshAll();
    await loadData();
    pushToast(isRtl ? 'تم تحديث المسار وإصلاح العنصر' : 'Path relocated and fixed', picked.path, 'success');
  };

  const maxHourCount = Math.max(1, ...(insights?.hourlyDistribution.map((h) => h.count) ?? [1]));

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.insights.title}
        subtitle={t.insights.subtitle}
        action={
          <Button variant="secondary" disabled={loading} onClick={() => void loadData()}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t.insights.runHealth}
          </Button>
        }
      />

      {/* 4 Real Local KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: t.insights.totalWorkspaces,
            num: insights?.totalWorkspaces ?? workspaces.length,
            suffix: '',
            icon: Layers,
            color: 'text-[var(--text-primary)]',
          },
          {
            label: t.insights.totalLaunches,
            num: insights?.totalLaunches ?? 0,
            suffix: '',
            icon: Rocket,
            color: 'text-[var(--text-primary)]',
          },
          {
            label: t.insights.focusMinutes,
            num: insights?.totalFocusMinutes ?? 0,
            suffix: 'm',
            icon: Clock,
            color: 'text-[var(--text-secondary)]',
          },
          {
            label: t.insights.successRate,
            num: insights?.itemSuccessRate ?? null,
            suffix: '%',
            icon: Activity,
            color: 'text-[#3DD68C]',
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <Card key={idx} className="p-5 flex items-start justify-between">
              <div>
                <div className="text-xs text-[var(--text-secondary)]">{kpi.label}</div>
                <div className="font-mono-tech text-3xl font-bold mt-2">
                  {kpi.num === null ? '—' : <AnimatedCounter value={kpi.num} suffix={kpi.suffix} />}
                </div>
              </div>
              <Icon className={`w-5 h-5 ${kpi.color}`} />
            </Card>
          );
        })}
      </div>

      {/* Workspace Health Check */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="w-5 h-5 text-[var(--primary)]" />
            {t.insights.healthTitle}
          </div>
          <Badge tone={issues.length === 0 ? 'success' : 'warning'}>
            {issues.length === 0 ? (isRtl ? 'سليم' : 'Healthy') : `${issues.length}`}
          </Badge>
        </div>

        {issues.length === 0 ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {t.insights.allHealthy}
          </div>
        ) : (
          <div className="space-y-2.5">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {issue.severity === 'error' ? (
                    <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold">
                      {issue.workspaceName}
                      {issue.itemName ? ` · ${issue.itemName}` : ''}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                      {issue.code.startsWith('missing_') ? `${t.insights.relocateError}: ${issue.detail}` : issue.detail}
                    </div>
                  </div>
                </div>

                {issue.itemId && issue.code.startsWith('missing_') && (
                  <Button size="sm" variant="secondary" onClick={() => void handleRelocateIssue(issue)}>
                    <FolderSearch className="w-3.5 h-3.5" />
                    {t.insights.relocateBtn}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Real Usage Charts (Top Workspaces + Hourly Histogram) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <div className="text-sm font-bold">{t.insights.topWorkspaces}</div>
          {!insights?.topWorkspaces.some((w) => w.launchCount > 0) ? (
            <div className="text-xs text-[var(--text-muted)] py-6 text-center">{t.insights.noDataYet}</div>
          ) : (
            <div className="space-y-3">
              {insights.topWorkspaces
                .filter((w) => w.launchCount > 0)
                .map((w) => {
                  const maxCount = Math.max(1, insights.topWorkspaces[0].launchCount);
                  return (
                    <div key={w.workspaceId} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium">{w.name}</span>
                        <span className="font-mono-tech text-[var(--text-secondary)]">{w.launchCount}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                        <div
                          style={{
                            width: `${Math.max(6, (w.launchCount / maxCount) * 100)}%`,
                            backgroundColor: w.color,
                          }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-4">
          <div className="text-sm font-bold">{t.insights.peakHours}</div>
          {!insights || insights.totalLaunches === 0 ? (
            <div className="text-xs text-[var(--text-muted)] py-6 text-center">{t.insights.noDataYet}</div>
          ) : (
            <div dir="ltr" className="h-36 flex items-end gap-1 pt-4">
              {insights.hourlyDistribution.map((h) => (
                <div key={h.hour} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    title={`${h.hour}:00 — ${h.count}`}
                    style={{ height: `${Math.max(4, Math.round((h.count / maxHourCount) * 100))}%` }}
                    className={`w-full rounded-t-sm ${
                      h.count > 0 ? 'bg-gradient-to-t from-white/50 to-white' : 'bg-[var(--border-default)]'
                    }`}
                  />
                  {h.hour % 6 === 0 && (
                    <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">{h.hour}h</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Launch Logs */}
      <Card className="p-5 space-y-3">
        <div className="text-sm font-bold">{t.insights.recentHistory}</div>
        {!insights || insights.recentLaunches.length === 0 ? (
          <div className="text-xs text-[var(--text-muted)] py-4">{t.insights.noDataYet}</div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {insights.recentLaunches.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Badge tone={log.failedItems === 0 ? 'success' : 'warning'}>
                    {log.succeededItems}/{log.totalItems}
                  </Badge>
                  <span className="font-semibold">{log.workspaceName}</span>
                  <Badge>{log.triggerSource}</Badge>
                </div>
                <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                  {log.durationMs}ms · {new Date(log.launchedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

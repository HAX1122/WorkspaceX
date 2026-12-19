import React, { useEffect, useState } from 'react';
import { Clock, LogIn, Monitor, Plus, Trash2, Wifi, Workflow } from 'lucide-react';
import type { AutomationActionType, AutomationRule, AutomationTriggerType } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader, Toggle } from '@/components/ui';

export function AutomationPage() {
  const { workspaces, automations, refreshAll, t, isRtl, pushToast } = useApp();
  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<AutomationTriggerType>('schedule');
  const [time, setTime] = useState('08:00');
  const [wifiSsid, setWifiSsid] = useState('');
  const [minDisplays, setMinDisplays] = useState(2);
  const [notInFocus, setNotInFocus] = useState(true);
  const [actionType, setActionType] = useState<AutomationActionType>('launch_workspace');
  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id || '');
  const [currentWifi, setCurrentWifi] = useState('');

  useEffect(() => {
    if (!workspaceId && workspaces[0]?.id) setWorkspaceId(workspaces[0].id);
    if (hasElectronBridge()) {
      void getApi().getSystemInfo().then((info) => setCurrentWifi(info.wifiSsid || ''));
    }
  }, [workspaces, workspaceId]);

  const handleCreateRule = async () => {
    if (!name.trim() || !workspaceId || !hasElectronBridge()) return;
    await getApi().saveAutomation({
      name: name.trim(),
      enabled: true,
      triggerType,
      triggerConfig: {
        time: triggerType === 'schedule' ? time : undefined,
        wifiSsid: triggerType === 'wifi_connected' ? wifiSsid.trim() : undefined,
        minDisplays: triggerType === 'display_connected' ? minDisplays : undefined,
      },
      conditions: notInFocus ? [{ type: 'not_focus_mode', value: true }] : [],
      actionType,
      workspaceId,
    });
    setName('');
    await refreshAll();
    pushToast(isRtl ? 'تمت إضافة قاعدة الأتمتة بنجاح' : 'Automation rule created', undefined, 'success');
  };

  const handleToggleRule = async (rule: AutomationRule) => {
    if (!hasElectronBridge()) return;
    await getApi().saveAutomation({ ...rule, enabled: !rule.enabled });
    await refreshAll();
  };

  const handleDeleteRule = async (id: string) => {
    if (!hasElectronBridge()) return;
    await getApi().deleteAutomation(id);
    await refreshAll();
  };

  const triggerIcon = (type: AutomationTriggerType) => {
    if (type === 'schedule') return Clock;
    if (type === 'display_connected') return Monitor;
    if (type === 'wifi_connected') return Wifi;
    return LogIn;
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.automation.title}
        subtitle={t.automation.subtitle}
        action={
          currentWifi && (
            <Badge tone="neutral">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              {t.automation.currentWifi}: {currentWifi}
            </Badge>
          )
        }
      />

      {/* Visual When -> Conditions -> Actions Rule Builder */}
      <Card className="p-6 space-y-5">
        <div className="text-sm font-bold flex items-center gap-2">
          <Workflow className="w-4 h-4 text-[var(--primary)]" />
          {t.automation.createRule}
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isRtl ? 'اسم القاعدة (مثال: مساحة الصباح، توصيل الشاشة الخارجية)' : 'Rule name (e.g. Morning Coding, External Monitor Dock)'}
          className="wx-input w-full px-3.5 py-2.5 text-sm"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* WHEN */}
          <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-3">
            <Badge tone="primary">{t.automation.when}</Badge>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as AutomationTriggerType)}
              className="wx-input w-full px-3 py-2 text-xs"
            >
              <option value="schedule">{t.automation.triggerSchedule}</option>
              <option value="display_connected">{t.automation.triggerDisplay}</option>
              <option value="wifi_connected">{t.automation.triggerWifi}</option>
              <option value="login">{t.automation.triggerLogin}</option>
            </select>

            {triggerType === 'schedule' && (
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="wx-input font-mono-tech w-full px-3 py-2 text-xs"
              />
            )}
            {triggerType === 'wifi_connected' && (
              <input
                value={wifiSsid}
                onChange={(e) => setWifiSsid(e.target.value)}
                placeholder={currentWifi || 'Wi-Fi SSID'}
                className="wx-input w-full px-3 py-2 text-xs"
              />
            )}
            {triggerType === 'display_connected' && (
              <input
                type="number"
                min={2}
                max={6}
                value={minDisplays}
                onChange={(e) => setMinDisplays(Number(e.target.value))}
                className="wx-input font-mono-tech w-full px-3 py-2 text-xs"
              />
            )}
          </div>

          {/* CONDITIONS */}
          <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-3">
            <Badge tone="neutral">{t.automation.conditions}</Badge>
            <div className="flex items-center justify-between gap-2 text-xs pt-1">
              <span className="text-[var(--text-secondary)]">
                {isRtl ? 'عدم المقاطعة أثناء وضع التركيز' : 'Do not interrupt active Focus Mode'}
              </span>
              <Toggle checked={notInFocus} onChange={setNotInFocus} />
            </div>
          </div>

          {/* ACTION */}
          <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-3">
            <Badge tone="success">{t.automation.action}</Badge>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as AutomationActionType)}
              className="wx-input w-full px-3 py-2 text-xs"
            >
              <option value="launch_workspace">{t.automation.actionLaunch}</option>
              <option value="suggest_workspace">{t.automation.actionSuggest}</option>
            </select>
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="wx-input w-full px-3 py-2 text-xs"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <Button disabled={!name.trim() || !workspaceId} onClick={() => void handleCreateRule()}>
            <Plus className="w-4 h-4" />
            {t.automation.createRule}
          </Button>
        </div>
      </Card>

      {/* Active Rules List */}
      {automations.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--text-secondary)]">{t.automation.noRules}</Card>
      ) : (
        <div className="space-y-3">
          {automations.map((rule) => {
            const Icon = triggerIcon(rule.triggerType);
            const ws = workspaces.find((w) => w.id === rule.workspaceId);
            return (
              <Card key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[var(--bg-active)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-primary)]">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{rule.name}</div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5 flex flex-wrap items-center gap-2">
                      <span>
                        {rule.triggerType === 'schedule'
                          ? `${rule.triggerConfig.time}`
                          : rule.triggerType === 'wifi_connected'
                            ? `Wi-Fi: ${rule.triggerConfig.wifiSsid}`
                            : rule.triggerType === 'display_connected'
                              ? `≥ ${rule.triggerConfig.minDisplays || 2} Displays`
                              : 'Windows Login'}
                      </span>
                      <span>→</span>
                      <span className="text-[var(--text-primary)] font-medium">{ws?.name || 'Workspace'}</span>
                      <Badge tone={rule.actionType === 'launch_workspace' ? 'primary' : 'neutral'}>
                        {rule.actionType === 'launch_workspace'
                          ? t.automation.actionLaunch
                          : t.automation.actionSuggest}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Toggle checked={rule.enabled} onChange={() => void handleToggleRule(rule)} />
                  <button
                    type="button"
                    onClick={() => void handleDeleteRule(rule.id)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

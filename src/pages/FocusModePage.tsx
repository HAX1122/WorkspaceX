import React, { useEffect, useState } from 'react';
import { BellOff, CheckCircle2, Clock, Pause, Play, Square } from 'lucide-react';
import type { FocusSession } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import { Badge, Button, Card, SectionHeader, Toggle } from '@/components/ui';

export function FocusModePage() {
  const {
    workspaces,
    focusTimer,
    startFocusTimer,
    pauseFocusTimer,
    resumeFocusTimer,
    stopAndSaveFocusTimer,
    t,
    isRtl,
  } = useApp();

  const [selectedWsId, setSelectedWsId] = useState<string>(workspaces[0]?.id || '');
  const [mode, setMode] = useState<'pomodoro' | 'custom'>('pomodoro');
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [muteAlerts, setMuteAlerts] = useState(true);
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  const loadSessions = () => {
    if (hasElectronBridge()) void getApi().listFocusSessions().then(setSessions);
  };

  useEffect(() => {
    loadSessions();
  }, [focusTimer.running]);

  const totalSec = (focusTimer.phase === 'work' ? focusTimer.workMinutes : focusTimer.breakMinutes) * 60;
  const pct = focusTimer.startedAt ? Math.max(0, Math.min(100, ((totalSec - focusTimer.secondsLeft) / Math.max(1, totalSec)) * 100)) : 0;
  const mins = Math.floor(focusTimer.secondsLeft / 60);
  const secs = focusTimer.secondsLeft % 60;
  const totalFocusMins = sessions.reduce((acc, s) => acc + s.completedMinutes, 0);

  const handleStart = () => {
    const ws = workspaces.find((w) => w.id === selectedWsId);
    startFocusTimer({
      workspaceId: ws?.id ?? null,
      workspaceName: ws?.name ?? (isRtl ? 'جلسة تركيز عامة' : 'General Focus'),
      mode,
      workMinutes,
      breakMinutes: mode === 'pomodoro' ? breakMinutes : 0,
      muteAlerts,
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader title={t.focus.title} subtitle={t.focus.subtitle} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timer Centerpiece */}
        <Card className="lg:col-span-2 p-8 flex flex-col items-center justify-center gap-6">
          <Badge tone={focusTimer.phase === 'work' ? 'primary' : 'success'}>
            {focusTimer.phase === 'work' ? t.focus.workPhase : t.focus.breakPhase}
          </Badge>

          {/* Circular Progress Ring */}
          <div className="relative w-56 h-56 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="88" stroke="var(--border-default)" strokeWidth="10" fill="none" />
              <circle
                cx="100"
                cy="100"
                r="88"
                stroke="url(#focusGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={2 * Math.PI * 88}
                strokeDashoffset={2 * Math.PI * 88 * (1 - pct / 100)}
                className="transition-all duration-500"
              />
              <defs>
                <linearGradient id="focusGrad" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#8A8A93" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="font-mono-tech text-5xl font-bold tracking-tight">
                {String(focusTimer.startedAt ? mins : workMinutes).padStart(2, '0')}:
                {String(focusTimer.startedAt ? secs : 0).padStart(2, '0')}
              </div>
              {focusTimer.workspaceName && (
                <div className="text-xs text-[var(--text-secondary)] mt-2">{focusTimer.workspaceName}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!focusTimer.startedAt ? (
              <Button size="lg" onClick={handleStart}>
                <Play className="w-4 h-4 fill-current" />
                {t.focus.start}
              </Button>
            ) : (
              <>
                <Button size="lg" onClick={focusTimer.running ? pauseFocusTimer : resumeFocusTimer}>
                  {focusTimer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {focusTimer.running ? t.focus.pause : t.focus.start}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={async () => {
                    await stopAndSaveFocusTimer();
                    loadSessions();
                  }}
                >
                  <Square className="w-4 h-4" />
                  {t.focus.stopSave}
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Configuration & History */}
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(['pomodoro', 'custom'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    if (m === 'pomodoro') {
                      setWorkMinutes(25);
                      setBreakMinutes(5);
                    }
                  }}
                  className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    mode === m
                      ? 'border-[var(--primary)] bg-[var(--bg-active)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                  }`}
                >
                  {m === 'pomodoro' ? t.focus.pomodoro : t.focus.customTimer}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                {t.layout.selectWorkspace}
              </label>
              <select
                value={selectedWsId}
                onChange={(e) => setSelectedWsId(e.target.value)}
                className="wx-input w-full px-3 py-2 text-xs"
              >
                <option value="">{isRtl ? 'جلسة مستقلة' : 'Standalone Session'}</option>
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t.focus.workPhase} ({t.focus.minutes})
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={workMinutes}
                  onChange={(e) => setWorkMinutes(Number(e.target.value))}
                  className="wx-input font-mono-tech w-full px-3 py-1.5 text-xs"
                />
              </div>
              {mode === 'pomodoro' && (
                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    {t.focus.breakPhase} ({t.focus.minutes})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={45}
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(Number(e.target.value))}
                    className="wx-input font-mono-tech w-full px-3 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <BellOff className="w-3.5 h-3.5" />
                {t.focus.muteAlerts}
              </span>
              <Toggle checked={muteAlerts} onChange={setMuteAlerts} />
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-secondary)]">{t.focus.recentSessions}</span>
              <Badge tone="primary" className="font-mono-tech">
                {totalFocusMins} {t.focus.minutes}
              </Badge>
            </div>
            {sessions.length === 0 ? (
              <div className="text-xs text-[var(--text-muted)] py-3">{t.insights.noDataYet}</div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {sessions.slice(0, 8).map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between text-xs"
                  >
                    <span className="truncate font-medium flex items-center gap-1.5">
                      {s.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      )}
                      {s.workspaceName}
                    </span>
                    <span className="font-mono-tech text-[var(--text-secondary)]">
                      {s.completedMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

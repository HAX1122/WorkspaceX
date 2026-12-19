import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Play,
  Plus,
  Radio,
  ShieldCheck,
  Trash2,
  Volume2,
} from 'lucide-react';
import { detectPhraseConflicts, detectPhraseLanguage } from '@shared/voiceMatcher';
import type { VoiceEngineType, VoiceMode } from '@shared/types';
import { useApp } from '@/context/AppContext';
import { getApi, hasElectronBridge } from '@/lib/ipc';
import {
  listMicrophones,
  playConfirmationChime,
  recordVoiceSampleFingerprint,
  type MicDeviceInfo,
} from '@/lib/voiceCapturer';
import { Badge, Button, Card, SectionHeader, Toggle } from '@/components/ui';

export function VoiceControlPage() {
  const {
    settings,
    updateSettings,
    workspaces,
    saveWorkspace,
    voiceStatus,
    voiceLevel,
    voiceBars,
    voiceMicError,
    toggleVoiceListening,
    snoozeVoice,
    triggerPushToTalk,
    t,
    isRtl,
    pushToast,
  } = useApp();

  const [mics, setMics] = useState<MicDeviceInfo[]>([]);
  const [selectedWsId, setSelectedWsId] = useState<string>(workspaces[0]?.id || '');
  const [newPhrase, setNewPhrase] = useState('');
  const [recordingPhraseId, setRecordingPhraseId] = useState<string | null>(null);
  const [testInput, setTestInput] = useState('');
  const [testResult, setTestResult] = useState<{
    matched: boolean;
    workspaceName: string | null;
    phrase: string | null;
    score: number;
    transcript?: string;
  } | null>(null);
  const [testingMic, setTestingMic] = useState(false);

  const conflicts = useMemo(() => detectPhraseConflicts(workspaces), [workspaces]);

  useEffect(() => {
    if (!selectedWsId && workspaces[0]?.id) setSelectedWsId(workspaces[0].id);
  }, [workspaces, selectedWsId]);

  useEffect(() => {
    const loadMics = () => void listMicrophones().then(setMics);
    loadMics();
    navigator.mediaDevices?.addEventListener?.('devicechange', loadMics);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', loadMics);
  }, []);

  const handleAddPhrase = async () => {
    const ws = workspaces.find((w) => w.id === selectedWsId);
    const phrase = newPhrase.trim();
    if (!ws || !phrase) return;

    await saveWorkspace(
      {
        ...ws,
        voicePhrases: [
          ...ws.voicePhrases,
          {
            id: crypto.randomUUID(),
            workspaceId: ws.id,
            phrase,
            language: detectPhraseLanguage(phrase),
            fingerprints: [],
            createdAt: new Date().toISOString(),
          },
        ],
      },
      `Added voice phrase "${phrase}"`
    );
    setNewPhrase('');
    pushToast(isRtl ? 'تمت إضافة العبارة الصوتية' : 'Voice phrase added', phrase, 'success');
  };

  const handleRecordSample = async (workspaceId: string, phraseId: string) => {
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    setRecordingPhraseId(phraseId);
    try {
      const rec = await recordVoiceSampleFingerprint(settings.voice.micDeviceId, 2400);
      if (!rec) {
        pushToast(
          isRtl ? 'لم يتم التقاط صوت واضح، حاول التحدث بصوت أوضح' : 'No clear speech captured, try speaking louder',
          undefined,
          'warning'
        );
        return;
      }
      const nextPhrases = ws.voicePhrases.map((vp) =>
        vp.id === phraseId ? { ...vp, fingerprints: [...vp.fingerprints.slice(-2), rec.fingerprint] } : vp
      );
      await saveWorkspace({ ...ws, voicePhrases: nextPhrases }, 'Recorded voice acoustic sample');
      if (settings.voice.confirmationSound) playConfirmationChime();
      pushToast(
        isRtl ? 'تم حفظ البصمة الصوتية بنجاح (دون حفظ ملف صوتي)' : 'Voice sample saved (MFCC fingerprint only)',
        undefined,
        'success'
      );
    } finally {
      setRecordingPhraseId(null);
    }
  };

  const handleDeletePhrase = async (workspaceId: string, phraseId: string) => {
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    await saveWorkspace(
      { ...ws, voicePhrases: ws.voicePhrases.filter((v) => v.id !== phraseId) },
      'Removed voice phrase'
    );
  };

  const handleTestText = async () => {
    if (!testInput.trim() || !hasElectronBridge()) return;
    const res = await getApi().testVoiceText(testInput.trim());
    setTestResult(res);
  };

  const handleTestWithMic = async () => {
    if (!hasElectronBridge()) return;
    setTestingMic(true);
    try {
      const rec = await recordVoiceSampleFingerprint(settings.voice.micDeviceId, 2500);
      if (!rec) {
        pushToast(isRtl ? 'تعذر التقاط الصوت من الميكروفون' : 'Could not capture audio from microphone', undefined, 'error');
        return;
      }
      const res = await getApi().processVoiceUtterance({
        pcm16k: rec.pcm16k,
        mfccFrames: rec.fingerprint.frames,
        testOnly: true,
      });
      setTestResult({
        matched: res.matched,
        workspaceName: res.workspaceName,
        phrase: res.phrase,
        score: res.score,
        transcript: res.transcript,
      });
      if (res.matched && settings.voice.confirmationSound) playConfirmationChime();
    } finally {
      setTestingMic(false);
    }
  };

  const handleDownloadWhisper = async () => {
    if (!hasElectronBridge()) return;
    pushToast(
      isRtl ? 'جارٍ تحميل نموذج Whisper المحلي...' : 'Downloading offline Whisper model...',
      isRtl ? 'سيُحفظ محليًا للعمل دون إنترنت.' : 'Cached locally for 100% offline use.',
      'info'
    );
    const res = await getApi().downloadWhisperModel();
    if (res.ok) {
      pushToast(isRtl ? 'نموذج Whisper المحلي جاهز الآن!' : 'Offline Whisper model is ready!', undefined, 'success');
    } else {
      pushToast(isRtl ? 'تعذر تحميل النموذج' : 'Model download failed', res.error, 'error');
    }
  };

  const allPhrases = workspaces.flatMap((ws) =>
    ws.voicePhrases.map((vp) => ({ workspace: ws, phrase: vp }))
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.voice.title}
        subtitle={t.voice.subtitle}
        action={
          <div className="flex items-center gap-2">
            {voiceStatus.listening && settings.voice.mode === 'push_to_talk' && (
              <Button variant="secondary" onClick={triggerPushToTalk}>
                <Radio className="w-4 h-4 text-emerald-400" />
                {t.voice.modePtt}
              </Button>
            )}
            <Button
              variant={voiceStatus.listening ? 'danger' : 'primary'}
              onClick={() => void toggleVoiceListening()}
            >
              {voiceStatus.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {voiceStatus.listening ? t.dashboard.voiceListeningOn : t.voice.masterToggle}
            </Button>
          </div>
        }
      />

      {/* Privacy & Lock Screen Notice */}
      <Card className="p-4 border-emerald-500/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
            <div className="font-semibold text-[var(--text-primary)] mb-0.5">{t.voice.privacyNote}</div>
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Lock className="w-3 h-3" /> {t.voice.lockScreenInfo}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-[var(--text-muted)] me-1">{t.voice.snoozeLabel}:</span>
          {[15, 30, 60].map((m) => (
            <Button key={m} size="sm" variant="secondary" onClick={() => void snoozeVoice(m)}>
              {m}m
            </Button>
          ))}
          {voiceStatus.pausedUntil && (
            <Button size="sm" onClick={() => void snoozeVoice(0)}>
              {t.common.active}
            </Button>
          )}
        </div>
      </Card>

      {/* Live Waveform Studio + Engine Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  voiceStatus.listening ? 'bg-emerald-400 animate-pulse' : 'bg-[var(--text-muted)]'
                }`}
              />
              <span className="text-sm font-bold">{t.voice.levelMeter}</span>
            </div>
            <Badge tone={voiceStatus.listening ? 'success' : 'neutral'}>
              {voiceStatus.listening ? t.common.active : t.common.disabled}
            </Badge>
          </div>

          {/* 24-Bar Animated Waveform */}
          <div className="h-28 rounded-2xl bg-[var(--bg-inset)] border border-[var(--border-default)] px-6 flex items-center justify-center gap-1.5 overflow-hidden">
            {voiceBars.map((val, i) => (
              <div
                key={i}
                style={{ height: `${Math.max(10, Math.round(val * 88))}%` }}
                className={`w-2 rounded-full transition-all duration-75 ${
                  voiceStatus.listening
                    ? 'bg-gradient-to-t from-[#6A63E9] to-[#9560F0]'
                    : 'bg-[var(--border-default)]'
                }`}
              />
            ))}
          </div>

          {/* RMS Level Bar & Mic Error */}
          <div className="space-y-2">
            <div className="h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
              <div
                style={{ width: `${Math.round(voiceLevel * 100)}%` }}
                className="h-full bg-gradient-to-r from-[#6A63E9] via-[#9560F0] to-emerald-400 transition-all duration-75"
              />
            </div>
            {(voiceMicError || voiceStatus.error) && (
              <div className="text-xs text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                {voiceMicError || voiceStatus.error}
              </div>
            )}
            {voiceStatus.lastTranscript && (
              <div className="text-xs text-[var(--text-secondary)]">
                {isRtl ? 'آخر عبارة مسموعة:' : 'Last heard:'}{' '}
                <span className="text-[var(--text-primary)] font-semibold">"{voiceStatus.lastTranscript}"</span>
              </div>
            )}
          </div>

          {/* Live Phrase Tester */}
          <div className="pt-4 border-t border-[var(--border-default)] space-y-3">
            <div className="text-xs font-bold text-[var(--text-secondary)]">{t.voice.testPhraseTitle}</div>
            <div className="flex flex-wrap gap-2">
              <input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleTestText()}
                placeholder={t.voice.testPhraseInput}
                className="wx-input flex-1 min-w-[200px] px-3.5 py-2 text-xs"
              />
              <Button size="sm" variant="secondary" onClick={() => void handleTestText()}>
                <Play className="w-3.5 h-3.5" />
                {t.voice.testByText}
              </Button>
              <Button size="sm" disabled={testingMic} onClick={() => void handleTestWithMic()}>
                {testingMic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                {testingMic ? t.voice.recordingNow : t.voice.testByMic}
              </Button>
            </div>
            {testResult && (
              <div
                className={`p-3 rounded-xl text-xs border flex items-center justify-between ${
                  testResult.matched
                    ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                    : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                }`}
              >
                <span>
                  {testResult.matched
                    ? isRtl
                      ? `تطابق ممتاز مع "${testResult.workspaceName}" (${testResult.phrase})`
                      : `Matched "${testResult.workspaceName}" (${testResult.phrase})`
                    : isRtl
                      ? 'لم تتطابق العبارة مع أي مساحة مسجلة.'
                      : 'No matching workspace phrase found.'}
                  {testResult.transcript ? ` · [${testResult.transcript}]` : ''}
                </span>
                <span className="font-mono-tech font-bold">{Math.round(testResult.score * 100)}%</span>
              </div>
            )}
          </div>
        </Card>

        {/* Right Controls: Mode, Engine, Mic, Sensitivity, Whisper Model */}
        <Card className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {t.voice.modeLabel}
            </label>
            <select
              value={settings.voice.mode}
              onChange={(e) =>
                void updateSettings({
                  voice: { ...settings.voice, mode: e.target.value as VoiceMode },
                })
              }
              className="wx-input w-full px-3 py-2 text-xs"
            >
              <option value="direct">{t.voice.modeDirect}</option>
              <option value="wake_word">{t.voice.modeWake}</option>
              <option value="push_to_talk">{t.voice.modePtt}</option>
            </select>
          </div>

          {settings.voice.mode === 'wake_word' && (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {t.voice.wakeWordLabel}
              </label>
              <input
                value={settings.voice.wakeWord}
                onChange={(e) =>
                  void updateSettings({
                    voice: { ...settings.voice, wakeWord: e.target.value },
                  })
                }
                className="wx-input w-full px-3 py-2 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {t.voice.engineLabel}
            </label>
            <select
              value={settings.voice.engine}
              onChange={(e) =>
                void updateSettings({
                  voice: { ...settings.voice, engine: e.target.value as VoiceEngineType },
                })
              }
              className="wx-input w-full px-3 py-2 text-xs"
            >
              <option value="hybrid">{t.voice.engineHybrid}</option>
              <option value="acoustic_dtw">{t.voice.engineAcoustic}</option>
              <option value="whisper_offline">{t.voice.engineWhisper}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {t.voice.micLabel}
            </label>
            <select
              value={settings.voice.micDeviceId}
              onChange={(e) =>
                void updateSettings({
                  voice: { ...settings.voice, micDeviceId: e.target.value },
                })
              }
              className="wx-input w-full px-3 py-2 text-xs"
            >
              <option value="default">{isRtl ? 'الميكروفون الافتراضي للنظام' : 'System Default Microphone'}</option>
              {mics.map((m) => (
                <option key={m.deviceId} value={m.deviceId}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--text-secondary)]">{t.voice.sensitivityLabel}</span>
              <span className="font-mono-tech text-[var(--primary)]">
                {Math.round(settings.voice.sensitivity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={35}
              max={90}
              value={Math.round(settings.voice.sensitivity * 100)}
              onChange={(e) =>
                void updateSettings({
                  voice: { ...settings.voice, sensitivity: Number(e.target.value) / 100 },
                })
              }
              className="w-full accent-[#6A63E9]"
            />
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Volume2 className="w-3.5 h-3.5" />
              {isRtl ? 'صوت تأكيد عند التعرف' : 'Confirmation chime'}
            </span>
            <Toggle
              checked={settings.voice.confirmationSound}
              onChange={(v) =>
                void updateSettings({ voice: { ...settings.voice, confirmationSound: v } })
              }
            />
          </div>

          {/* Offline Whisper Model Manager */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">{t.voice.whisperStatus}</span>
              {voiceStatus.whisperModelReady ? (
                <Badge tone="success">
                  <CheckCircle2 className="w-3 h-3" /> {t.voice.whisperReady}
                </Badge>
              ) : (
                <Badge tone="neutral">{t.common.disabled}</Badge>
              )}
            </div>
            {!voiceStatus.whisperModelReady && (
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={voiceStatus.whisperModelLoading}
                onClick={() => void handleDownloadWhisper()}
              >
                {voiceStatus.whisperModelLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {t.voice.downloadingWhisper} {voiceStatus.whisperDownloadProgress}%
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    {t.voice.downloadWhisper}
                  </>
                )}
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Phrase Conflict Alerts */}
      {conflicts.length > 0 && (
        <Card className="p-4 border-amber-500/40 bg-amber-500/5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <AlertTriangle className="w-4 h-4" />
            {t.voice.conflictsTitle}
          </div>
          {conflicts.map((c, idx) => (
            <div key={idx} className="text-xs text-[var(--text-secondary)]">
              • "{c.phraseA}" ({c.workspaceA}) ↔ "{c.phraseB}" ({c.workspaceB}) —{' '}
              <span className="font-mono-tech text-amber-400">{Math.round(c.similarity * 100)}%</span>
            </div>
          ))}
        </Card>
      )}

      {/* Registered Voice Phrases Manager */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">{t.editor.voicePhrasesTitle}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedWsId}
              onChange={(e) => setSelectedWsId(e.target.value)}
              className="wx-input px-3 py-2 text-xs"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
            <input
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleAddPhrase()}
              placeholder={t.editor.voicePhrasePlaceholder}
              className="wx-input px-3 py-2 text-xs w-56"
            />
            <Button size="sm" disabled={!selectedWsId || !newPhrase.trim()} onClick={() => void handleAddPhrase()}>
              <Plus className="w-3.5 h-3.5" />
              {t.editor.addPhrase}
            </Button>
          </div>
        </div>

        {allPhrases.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">{t.voice.noPhrases}</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allPhrases.map(({ workspace, phrase }) => (
              <div
                key={phrase.id}
                className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">"{phrase.phrase}"</div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--text-secondary)]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: workspace.color }}
                    />
                    <span className="truncate">{workspace.name}</span>
                    <span>·</span>
                    <span className="font-mono-tech">
                      {phrase.fingerprints.length}/3 {t.voice.samplesCount}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={recordingPhraseId === phrase.id}
                    onClick={() => void handleRecordSample(workspace.id, phrase.id)}
                  >
                    {recordingPhraseId === phrase.id ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-red-400" />
                        {t.voice.recordingNow}
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-[var(--primary)]" />
                        {t.voice.recordSample}
                      </>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={() => void handleDeletePhrase(workspace.id, phrase.id)}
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
    </div>
  );
}

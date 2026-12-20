import fs from 'node:fs';
import path from 'node:path';
import { matchAcousticFingerprint, trimSilence } from '../../shared/acousticMatcher';
import { matchTranscriptToWorkspace } from '../../shared/voiceMatcher';
import { VoiceStatus } from '../../shared/types';
import { WorkspaceDatabase } from './database';
import { AppLogger } from './logger';

type AsrPipeline = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text?: string }>;

export class OfflineVoiceService {
  private modelsDir: string;
  private asrPipeline: AsrPipeline | null = null;
  private loadedModelId: string | null = null;
  private loadingModel = false;
  private downloadProgress = 0;
  private pausedUntil: number | null = null;
  private pausedByLockScreen = false;
  private lastTranscript = '';
  private lastMatchedWorkspace: string | null = null;
  private lastError: string | null = null;
  private lastTriggerMap = new Map<string, number>();
  private snoozeTimer: NodeJS.Timeout | null = null;

  constructor(
    dataDir: string,
    private db: WorkspaceDatabase,
    private logger: AppLogger,
    private onStatusChanged: (status: VoiceStatus) => void,
    private onWorkspaceMatched: (payload: {
      workspaceId: string;
      workspaceName: string;
      phrase: string;
      score: number;
      method: 'whisper_offline' | 'acoustic_dtw';
    }) => void
  ) {
    this.modelsDir = path.join(dataDir, 'models');
    fs.mkdirSync(this.modelsDir, { recursive: true });
  }

  isModelCached(modelId?: string): boolean {
    const target = modelId || this.db.getSettings().voice.whisperModelId;
    const safeDir = path.join(this.modelsDir, ...target.split('/'));
    if (!fs.existsSync(safeDir)) return false;
    try {
      const files = fs.readdirSync(safeDir);
      return files.length > 0;
    } catch {
      return false;
    }
  }

  getStatus(): VoiceStatus {
    const settings = this.db.getSettings().voice;
    const snoozed = Boolean(this.pausedUntil && Date.now() < this.pausedUntil);
    const active = settings.enabled && settings.consentGranted && !snoozed && !this.pausedByLockScreen;
    return {
      enabled: settings.enabled && settings.consentGranted,
      listening: active,
      pausedUntil: snoozed ? this.pausedUntil : null,
      pausedByLockScreen: this.pausedByLockScreen,
      mode: settings.mode,
      engine: settings.engine,
      whisperModelReady: Boolean(this.asrPipeline) || this.isModelCached(settings.whisperModelId),
      whisperModelLoading: this.loadingModel,
      whisperDownloadProgress: this.downloadProgress,
      lastTranscript: this.lastTranscript,
      lastMatchedWorkspace: this.lastMatchedWorkspace,
      micDeviceId: settings.micDeviceId,
      error: this.lastError,
    };
  }

  emitStatus(): void {
    this.onStatusChanged(this.getStatus());
  }

  setLockScreenPaused(locked: boolean): void {
    const settings = this.db.getSettings().voice;
    if (!settings.pauseOnLockScreen) return;
    this.pausedByLockScreen = locked;
    this.logger.info('Voice', locked ? 'Paused listening on lock screen' : 'Resumed after unlock');
    this.emitStatus();
  }

  snooze(minutes: number): void {
    if (this.snoozeTimer) clearTimeout(this.snoozeTimer);
    if (minutes <= 0) {
      this.pausedUntil = null;
      this.emitStatus();
      return;
    }
    this.pausedUntil = Date.now() + minutes * 60 * 1000;
    this.snoozeTimer = setTimeout(() => {
      this.pausedUntil = null;
      this.emitStatus();
    }, minutes * 60 * 1000);
    this.logger.info('Voice', `Snoozed voice listening for ${minutes}m`);
    this.emitStatus();
  }

  toggleEnabled(): VoiceStatus {
    const current = this.db.getSettings().voice;
    const nextEnabled = !current.enabled;
    this.db.saveSettings({
      voice: {
        ...current,
        enabled: nextEnabled,
        consentGranted: nextEnabled ? true : current.consentGranted,
      },
    });
    if (nextEnabled) this.pausedUntil = null;
    this.emitStatus();
    return this.getStatus();
  }

  async ensureWhisperModelLoaded(allowDownload = false): Promise<{ ok: boolean; error?: string }> {
    const modelId = this.db.getSettings().voice.whisperModelId;
    if (this.asrPipeline && this.loadedModelId === modelId) {
      return { ok: true };
    }
    if (this.loadingModel) {
      return { ok: false, error: 'Model is already loading' };
    }
    if (!allowDownload && !this.isModelCached(modelId)) {
      return { ok: false, error: 'Offline Whisper model not downloaded yet' };
    }

    this.loadingModel = true;
    this.downloadProgress = 0;
    this.lastError = null;
    this.emitStatus();

    try {
      // Dynamic import so startup stays fast and memory stays low when voice is off
      const transformers = await import('@huggingface/transformers');
      transformers.env.cacheDir = this.modelsDir;
      transformers.env.allowLocalModels = true;
      transformers.env.allowRemoteModels = allowDownload;

      const pipe = await transformers.pipeline('automatic-speech-recognition', modelId, {
        progress_callback: (info: unknown) => {
          const rec = info as { progress?: number };
          if (typeof rec?.progress === 'number') {
            this.downloadProgress = Math.round(rec.progress);
            this.emitStatus();
          }
        },
      });

      this.asrPipeline = pipe as unknown as AsrPipeline;
      this.loadedModelId = modelId;
      this.downloadProgress = 100;
      this.loadingModel = false;
      this.logger.info('Voice', `Offline Whisper model ready: ${modelId}`);
      this.emitStatus();
      return { ok: true };
    } catch (err) {
      this.loadingModel = false;
      this.lastError = (err as Error).message;
      this.logger.error('Voice', 'Failed loading offline Whisper model', err);
      this.emitStatus();
      return { ok: false, error: this.lastError };
    }
  }

  /**
   * Process a short speech utterance (16kHz mono Float32 PCM + optional pre-extracted MFCC frames).
   * Raw audio is processed strictly in memory and immediately discarded.
   */
  async processUtterance(payload: {
    pcm16k?: number[];
    mfccFrames?: number[][];
    testOnly?: boolean;
  }): Promise<{
    transcript: string;
    matched: boolean;
    workspaceId: string | null;
    workspaceName: string | null;
    phrase: string | null;
    score: number;
    method: 'whisper_offline' | 'acoustic_dtw' | 'none';
    suppressedByCooldown?: boolean;
  }> {
    const settings = this.db.getSettings().voice;
    const status = this.getStatus();

    if (!payload.testOnly && !status.listening) {
      return {
        transcript: '',
        matched: false,
        workspaceId: null,
        workspaceName: null,
        phrase: null,
        score: 0,
        method: 'none',
      };
    }

    const workspaces = this.db.listWorkspaces();
    let bestMatch: {
      workspaceId: string;
      workspaceName: string;
      phrase: string;
      score: number;
      method: 'whisper_offline' | 'acoustic_dtw';
    } | null = null;
    let transcript = '';
    let acousticSummary = '';
    let acousticBestScore = 0;

    // 1. Offline Acoustic MFCC+DTW matching (ONLY in Direct / Push-to-Talk or Test mode;
    //    in Wake Word mode we strictly require the wake word first via Whisper so casual words never misfire!)
    const allowDirectAcoustic = payload.testOnly || settings.mode !== 'wake_word';
    if (
      allowDirectAcoustic &&
      payload.mfccFrames?.length &&
      (settings.engine === 'hybrid' || settings.engine === 'acoustic_dtw')
    ) {
      const acoustic = matchAcousticFingerprint(payload.mfccFrames, workspaces, settings.sensitivity);
      acousticBestScore = acoustic.bestCandidateScore;
      if (acoustic.bestCandidatePhrase) {
        const pct = Math.round(acoustic.bestCandidateScore * 100);
        const reqPct = Math.round(acoustic.threshold * 100);
        acousticSummary = acoustic.matched
          ? `${acoustic.phraseText} (${pct}%)`
          : `${acoustic.bestCandidatePhrase} (${pct}% / ${reqPct}%)`;
      }
      if (acoustic.matched && acoustic.workspaceId && acoustic.workspaceName && acoustic.phraseText) {
        bestMatch = {
          workspaceId: acoustic.workspaceId,
          workspaceName: acoustic.workspaceName,
          phrase: acoustic.phraseText,
          score: acoustic.score,
          method: 'acoustic_dtw',
        };
      }
    }

    // 2. Offline Whisper Multilingual ONNX matching (handles Wake Word "ورك سبيس + <phrase>" & direct speech)
    const shouldUseWhisper =
      payload.pcm16k?.length &&
      (settings.engine === 'hybrid' ||
        settings.engine === 'whisper_offline' ||
        settings.mode === 'wake_word');
    if (shouldUseWhisper && payload.pcm16k?.length) {
      if (!this.asrPipeline && this.isModelCached(settings.whisperModelId)) {
        await this.ensureWhisperModelLoaded(false);
      }

      if (this.asrPipeline) {
        try {
          const rawAudio = Float32Array.from(payload.pcm16k);
          const trimmed = trimSilence(rawAudio, 0.012);
          // Skip Whisper inference if trimmed speech is too short (<150ms)
          if (trimmed.length >= 2400) {
            // Pad with 120ms silence on each side so Whisper's Mel spectrogram frames cleanly
            const pad = 1920;
            const padded = new Float32Array(trimmed.length + pad * 2);
            padded.set(trimmed, pad);

            // Hint Arabic to whisper-tiny when app or any configured phrase/workspace uses Arabic
            const hasArabicTarget =
              this.db.getSettings().general.language === 'ar' ||
              workspaces.some(
                (w) =>
                  /[\u0600-\u06FF]/.test(w.name) ||
                  w.voicePhrases.some((p) => /[\u0600-\u06FF]/.test(p.phrase))
              );

            const result = await this.asrPipeline(padded, {
              ...(hasArabicTarget ? { language: 'arabic' } : {}),
              task: 'transcribe',
              return_timestamps: false,
            });
            const rawText = (result?.text || '').trim();
            // Ignore known Whisper blank/YouTube-outro hallucinations
            const isHallucination =
              !rawText ||
              /^(\[.*\]|\(.*\)|thank you\.?|thanks for watching\.?|اشترك في القناة|شكرا للمشاهدة|ترجمة نانسي قنقر)$/i.test(
                rawText
              );
            transcript = isHallucination ? '' : rawText;

            if (transcript) {
              this.lastTranscript = transcript;
              const textMatch = matchTranscriptToWorkspace(transcript, workspaces, {
                mode: payload.testOnly ? 'direct' : settings.mode,
                wakeWord: settings.wakeWord,
                sensitivity: settings.sensitivity,
              });
              if (
                textMatch.matched &&
                textMatch.workspaceId &&
                textMatch.workspaceName &&
                textMatch.phraseText &&
                (!bestMatch || textMatch.score >= bestMatch.score)
              ) {
                bestMatch = {
                  workspaceId: textMatch.workspaceId,
                  workspaceName: textMatch.workspaceName,
                  phrase: textMatch.phraseText,
                  score: textMatch.score,
                  method: 'whisper_offline',
                };
              } else if (
                !textMatch.matched &&
                bestMatch?.method === 'acoustic_dtw' &&
                bestMatch.score < 0.72 &&
                transcript.length >= 4
              ) {
                // Hybrid Anti-False-Positive Veto: Whisper clearly heard unrelated speech, reject marginal DTW match
                bestMatch = null;
              }
            }
          }
        } catch (err) {
          this.logger.warn('Voice', 'Offline Whisper inference error', err);
        }
      } else if (settings.mode === 'wake_word' && !payload.testOnly) {
        this.lastTranscript =
          this.db.getSettings().general.language === 'ar'
            ? 'يتطلب وضع «ورك سبيس» تحميل نموذج Whisper المحلي (نقرة واحدة)'
            : 'Wake Word mode requires the local offline Whisper model (1-click download)';
      }
    }

    if (!transcript && acousticSummary) {
      this.lastTranscript = acousticSummary;
    }

    this.logger.info('Voice', 'Processed utterance', {
      engine: settings.engine,
      frames: payload.mfccFrames?.length ?? 0,
      matched: Boolean(bestMatch),
      method: bestMatch?.method ?? 'none',
      score: bestMatch ? Number(bestMatch.score.toFixed(2)) : 0,
      acoustic: acousticSummary || undefined,
      hasTranscript: Boolean(transcript),
    });

    if (!bestMatch) {
      this.emitStatus();
      return {
        transcript: transcript || acousticSummary,
        matched: false,
        workspaceId: null,
        workspaceName: null,
        phrase: null,
        score: acousticBestScore,
        method: 'none',
      };
    }

    // Cooldown guard prevents accidental repeated launches
    if (!payload.testOnly) {
      const prevTs = this.lastTriggerMap.get(bestMatch.workspaceId) ?? 0;
      if (Date.now() - prevTs < settings.cooldownMs) {
        return {
          transcript,
          matched: true,
          workspaceId: bestMatch.workspaceId,
          workspaceName: bestMatch.workspaceName,
          phrase: bestMatch.phrase,
          score: bestMatch.score,
          method: bestMatch.method,
          suppressedByCooldown: true,
        };
      }
      this.lastTriggerMap.set(bestMatch.workspaceId, Date.now());
      this.lastMatchedWorkspace = bestMatch.workspaceName;
      this.emitStatus();
      this.onWorkspaceMatched(bestMatch);
    }

    return {
      transcript,
      matched: true,
      workspaceId: bestMatch.workspaceId,
      workspaceName: bestMatch.workspaceName,
      phrase: bestMatch.phrase,
      score: bestMatch.score,
      method: bestMatch.method,
    };
  }

  /**
   * Pure text test helper (allows verifying Arabic/Saudi/English matching rules directly from UI).
   */
  testTextPhrase(spokenSample: string): {
    matched: boolean;
    workspaceId: string | null;
    workspaceName: string | null;
    phrase: string | null;
    score: number;
  } {
    const settings = this.db.getSettings().voice;
    const res = matchTranscriptToWorkspace(spokenSample, this.db.listWorkspaces(), {
      mode: settings.mode,
      wakeWord: settings.wakeWord,
      sensitivity: settings.sensitivity,
    });
    return {
      matched: res.matched,
      workspaceId: res.workspaceId,
      workspaceName: res.workspaceName,
      phrase: res.phraseText,
      score: Number(res.score.toFixed(2)),
    };
  }

  dispose(): void {
    if (this.snoozeTimer) clearTimeout(this.snoozeTimer);
    this.asrPipeline = null;
  }
}

import { extractMfccFingerprint } from '@shared/acousticMatcher';
import type { AcousticFingerprint } from '@shared/types';

export interface MicDeviceInfo {
  deviceId: string;
  label: string;
}

/**
 * Resample Float32 PCM buffer to 16kHz mono for MFCC & Whisper ONNX.
 */
function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === 16000) return input;
  const ratio = inputRate / 16000;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const idx = Math.floor(i * ratio);
    out[i] = input[Math.min(idx, input.length - 1)];
  }
  return out;
}

/**
 * Play a subtle, refined confirmation chime via Web Audio API (no external audio assets).
 */
export function playConfirmationChime(): void {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 calm interval
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.09, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.26);
    });
    setTimeout(() => void ctx.close(), 500);
  } catch {
    // ignore audio output error
  }
}

export async function listMicrophones(): Promise<MicDeviceInfo[]> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${idx + 1}`,
      }));
  } catch {
    return [];
  }
}

/**
 * Local in-memory Web Audio VAD + Visualizer + Utterance Capturer.
 * Guarantees zero audio files written to disk.
 */
export class LiveVoiceCapturer {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;

  private isSpeaking = false;
  private silenceFrames = 0;
  private preRollChunks: Float32Array[] = [];
  private speechChunks: Float32Array[] = [];
  private speechSamplesCount = 0;
  private noiseFloor = 0.004;
  private pttForceCapture = false;

  private active = false;
  private sensitivity = 0.62;
  private mode: 'direct' | 'wake_word' | 'push_to_talk' = 'direct';

  constructor(
    private onLevel: (level: number, bars: number[]) => void,
    private onUtterance: (pcm16k: number[], mfccFrames: number[][]) => void,
    private onError: (msg: string | null) => void
  ) {}

  updateConfig(cfg: { sensitivity: number; mode: 'direct' | 'wake_word' | 'push_to_talk' }): void {
    this.sensitivity = cfg.sensitivity;
    this.mode = cfg.mode;
  }

  triggerPushToTalkWindow(durationMs = 3200): void {
    if (!this.active) return;
    this.pttForceCapture = true;
    this.speechChunks = [];
    this.speechSamplesCount = 0;
    this.isSpeaking = true;
    setTimeout(() => {
      if (this.pttForceCapture) {
        this.pttForceCapture = false;
        this.flushUtterance();
      }
    }, durationMs);
  }

  async start(deviceId = 'default'): Promise<boolean> {
    this.stop();
    try {
      const constraints: MediaStreamConstraints = {
        audio:
          deviceId && deviceId !== 'default'
            ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      };
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.audioCtx = new AudioContext();
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(this.stream);

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      source.connect(this.analyser);

      // ScriptProcessor routed through a 0-gain sink keeps onaudioprocess active without speaker loopback
      this.processor = this.audioCtx.createScriptProcessor(2048, 1, 1);
      this.silentGain = this.audioCtx.createGain();
      this.silentGain.gain.value = 0;
      source.connect(this.processor);
      this.processor.connect(this.silentGain);
      this.silentGain.connect(this.audioCtx.destination);

      this.active = true;
      this.preRollChunks = [];
      this.noiseFloor = 0.004;
      this.onError(null);

      // Handle mic unplug / disconnect cleanly
      for (const track of this.stream.getAudioTracks()) {
        track.onended = () => {
          this.onError('Microphone disconnected');
          this.stop();
        };
      }

      this.processor.onaudioprocess = (ev) => {
        if (!this.active) return;
        const input = ev.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);

        const copy = new Float32Array(input.length);
        copy.set(input);

        // Maintain ~250ms pre-roll ring buffer so the start of short words ("الو", "يلا") is never clipped
        if (!this.isSpeaking) {
          this.preRollChunks.push(copy);
          if (this.preRollChunks.length > 6) this.preRollChunks.shift();
        }

        // In push_to_talk mode, only buffer while PTT window is active
        if (this.mode === 'push_to_talk' && !this.pttForceCapture) {
          return;
        }

        // Adaptive VAD threshold (tracks room noise floor + user sensitivity)
        const minFloor = Math.max(0.005, 0.022 - this.sensitivity * 0.017);
        const noiseMultiplier = Math.max(1.8, 3.1 - this.sensitivity * 1.2);
        const vadThreshold = Math.max(minFloor, Math.min(0.04, this.noiseFloor * noiseMultiplier));

        if (this.pttForceCapture || rms >= vadThreshold) {
          if (!this.isSpeaking && this.preRollChunks.length > 0) {
            for (const pre of this.preRollChunks) {
              this.speechChunks.push(pre);
              this.speechSamplesCount += pre.length;
            }
            this.preRollChunks = [];
          }
          this.isSpeaking = true;
          this.silenceFrames = 0;
          this.speechChunks.push(copy);
          this.speechSamplesCount += copy.length;
          const maxSamples = (this.audioCtx?.sampleRate ?? 48000) * 4.5;
          if (this.speechSamplesCount >= maxSamples) {
            this.flushUtterance();
          }
        } else if (this.isSpeaking) {
          this.speechChunks.push(copy);
          this.speechSamplesCount += copy.length;
          this.silenceFrames += 1;
          // ~450ms trailing silence closes the utterance cleanly
          if (this.silenceFrames >= 10) {
            this.flushUtterance();
          }
        } else {
          // Slowly adapt background noise floor during silence
          this.noiseFloor = Math.min(0.02, this.noiseFloor * 0.96 + rms * 0.04);
        }
      };

      this.startVisualizerLoop();
      return true;
    } catch (err) {
      const msg = (err as Error).message || 'Microphone access denied or unavailable';
      this.onError(msg);
      this.stop();
      return false;
    }
  }

  private flushUtterance(): void {
    const sampleRate = this.audioCtx?.sampleRate ?? 48000;
    const chunks = this.speechChunks;
    const total = this.speechSamplesCount;
    this.speechChunks = [];
    this.speechSamplesCount = 0;
    this.isSpeaking = false;
    this.silenceFrames = 0;

    // Ignore tiny clicks/pops shorter than 200ms (allow short single-word commands like "الو")
    if (total < sampleRate * 0.2) return;

    const merged = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    const pcm16k = downsampleTo16k(merged, sampleRate);
    const mfcc = extractMfccFingerprint(pcm16k, 16000);
    if (mfcc.length >= 4) {
      this.onUtterance(Array.from(pcm16k), mfcc);
    }
  }

  private startVisualizerLoop(): void {
    const freqData = new Uint8Array(this.analyser ? this.analyser.frequencyBinCount : 32);
    const tick = () => {
      if (!this.active || !this.analyser) return;
      this.analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let i = 0; i < freqData.length; i++) sum += freqData[i];
      const level = Math.min(1, sum / (freqData.length * 140));

      const barCount = 24;
      const bars: number[] = [];
      for (let b = 0; b < barCount; b++) {
        const idx = Math.floor((b * freqData.length) / barCount);
        bars.push(Math.max(0.08, Math.min(1, freqData[idx] / 210)));
      }
      this.onLevel(level, bars);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    try {
      this.processor?.disconnect();
      this.silentGain?.disconnect();
      this.analyser?.disconnect();
      this.stream?.getTracks().forEach((t) => t.stop());
      if (this.audioCtx && this.audioCtx.state !== 'closed') {
        void this.audioCtx.close();
      }
    } catch {
      // ignore cleanup errors
    }
    this.processor = null;
    this.silentGain = null;
    this.analyser = null;
    this.stream = null;
    this.audioCtx = null;
    this.preRollChunks = [];
    this.speechChunks = [];
    this.speechSamplesCount = 0;
    this.isSpeaking = false;
    this.onLevel(0, new Array(24).fill(0.08));
  }
}

/**
 * Record one short voice phrase sample (in memory ONLY), extract its compact MFCC fingerprint,
 * and discard the raw audio immediately.
 */
export async function recordVoiceSampleFingerprint(
  deviceId = 'default',
  durationMs = 2400
): Promise<{ fingerprint: AcousticFingerprint; pcm16k: number[] } | null> {
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio:
        deviceId && deviceId !== 'default'
          ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(2048, 1, 1);
    const zeroGain = ctx.createGain();
    zeroGain.gain.value = 0;
    const chunks: Float32Array[] = [];
    let total = 0;

    proc.onaudioprocess = (ev) => {
      const ch = ev.inputBuffer.getChannelData(0);
      const copy = new Float32Array(ch.length);
      copy.set(ch);
      chunks.push(copy);
      total += copy.length;
    };

    src.connect(proc);
    proc.connect(zeroGain);
    zeroGain.connect(ctx.destination);

    await new Promise((r) => setTimeout(r, durationMs));

    proc.disconnect();
    src.disconnect();
    const sampleRate = ctx.sampleRate;
    stream.getTracks().forEach((t) => t.stop());
    await ctx.close();

    const merged = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    const pcm16k = downsampleTo16k(merged, sampleRate);
    const frames = extractMfccFingerprint(pcm16k, 16000);
    if (frames.length < 4) return null;

    return {
      fingerprint: {
        id: crypto.randomUUID(),
        frames,
        durationMs,
        recordedAt: new Date().toISOString(),
      },
      pcm16k: Array.from(pcm16k),
    };
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    if (ctx && ctx.state !== 'closed') void ctx.close();
    return null;
  }
}

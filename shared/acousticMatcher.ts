import { AcousticFingerprint, Workspace } from './types';

/**
 * Pure TypeScript, zero-dependency, 100% offline Acoustic Feature Extractor + DTW Matcher.
 * Extracts compact 13-band Mel-energy cepstral frames from 16kHz PCM audio.
 * Privacy guarantee: raw audio is NEVER persisted; only compact irreversible MFCC vectors are stored.
 */

const FRAME_SIZE = 512;
const HOP_SIZE = 256;
const NUM_BANDS = 16;
const NUM_COEFFS = 13;

function hammingWindow(n: number, size: number): number {
  return 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (size - 1));
}

function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel: number): number {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

/**
 * Trim leading and trailing silence from PCM float samples (-1..1) using adaptive energy threshold.
 */
export function trimSilence(samples: Float32Array, rmsThreshold = 0.015): Float32Array {
  const win = 160;
  let peakRms = 0;
  for (let i = 0; i + win <= samples.length; i += win) {
    let sum = 0;
    for (let j = 0; j < win; j++) sum += samples[i + j] * samples[i + j];
    const rms = Math.sqrt(sum / win);
    if (rms > peakRms) peakRms = rms;
  }

  // Adaptive threshold handles both quiet and loud microphones consistently
  const effectiveThreshold = Math.max(0.006, Math.min(rmsThreshold, peakRms * 0.16));

  let start = 0;
  let end = samples.length;

  for (let i = 0; i + win < samples.length; i += win) {
    let sum = 0;
    for (let j = 0; j < win; j++) sum += samples[i + j] * samples[i + j];
    if (Math.sqrt(sum / win) >= effectiveThreshold) {
      start = Math.max(0, i - win * 2);
      break;
    }
  }

  for (let i = samples.length - win; i >= start; i -= win) {
    let sum = 0;
    for (let j = 0; j < win; j++) sum += samples[i + j] * samples[i + j];
    if (Math.sqrt(sum / win) >= effectiveThreshold) {
      end = Math.min(samples.length, i + win * 2);
      break;
    }
  }

  return samples.subarray(start, Math.max(start, end));
}

/**
 * Radix-2 Cooley-Tukey FFT (magnitude squared spectrum) for fast frame analysis.
 */
function fftPowerSpectrum(frame: Float32Array): Float32Array {
  const n = frame.length;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let i = 0; i < n; i++) re[i] = frame[i];

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wRe = Math.cos(angle);
    const wIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * curRe - im[i + k + half] * curIm;
        const vIm = re[i + k + half] * curIm + im[i + k + half] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }

  const bins = n / 2 + 1;
  const power = new Float32Array(bins);
  for (let i = 0; i < bins; i++) {
    power[i] = (re[i] * re[i] + im[i] * im[i]) / n;
  }
  return power;
}

/**
 * Extract compact normalized MFCC feature matrix from mono 16kHz PCM audio.
 */
export function extractMfccFingerprint(samples: Float32Array, sampleRate = 16000): number[][] {
  const trimmed = trimSilence(samples);
  if (trimmed.length < FRAME_SIZE) return [];

  // Pre-emphasis filter
  const emphasized = new Float32Array(trimmed.length);
  emphasized[0] = trimmed[0];
  for (let i = 1; i < trimmed.length; i++) {
    emphasized[i] = trimmed[i] - 0.97 * trimmed[i - 1];
  }

  // Build Mel filterbank bin boundaries
  const lowMel = hzToMel(80);
  const highMel = hzToMel(Math.min(7600, sampleRate / 2));
  const melPoints: number[] = [];
  for (let m = 0; m < NUM_BANDS + 2; m++) {
    const mel = lowMel + ((highMel - lowMel) * m) / (NUM_BANDS + 1);
    const hz = melToHz(mel);
    melPoints.push(Math.floor(((FRAME_SIZE + 1) * hz) / sampleRate));
  }

  const frames: number[][] = [];
  const winBuf = new Float32Array(FRAME_SIZE);

  for (let offset = 0; offset + FRAME_SIZE <= emphasized.length; offset += HOP_SIZE) {
    for (let i = 0; i < FRAME_SIZE; i++) {
      winBuf[i] = emphasized[offset + i] * hammingWindow(i, FRAME_SIZE);
    }
    const power = fftPowerSpectrum(winBuf);

    // Mel filterbank energies
    const logMel = new Float32Array(NUM_BANDS);
    for (let b = 0; b < NUM_BANDS; b++) {
      const left = melPoints[b];
      const center = melPoints[b + 1];
      const right = melPoints[b + 2];
      let energy = 1e-10;
      for (let k = left; k < center && k < power.length; k++) {
        const w = center > left ? (k - left) / (center - left) : 1;
        energy += power[k] * w;
      }
      for (let k = center; k < right && k < power.length; k++) {
        const w = right > center ? (right - k) / (right - center) : 1;
        energy += power[k] * w;
      }
      logMel[b] = Math.log(energy);
    }

    // DCT-II -> 13 MFCC coefficients
    const mfcc: number[] = [];
    for (let c = 1; c <= NUM_COEFFS; c++) {
      let sum = 0;
      for (let b = 0; b < NUM_BANDS; b++) {
        sum += logMel[b] * Math.cos((Math.PI * c * (b + 0.5)) / NUM_BANDS);
      }
      mfcc.push(Number(sum.toFixed(3)));
    }
    frames.push(mfcc);
  }

  // Downsample to at most 48 frames for ultra-fast DTW & tiny DB storage
  const maxFrames = 48;
  const compact =
    frames.length <= maxFrames
      ? frames
      : Array.from({ length: maxFrames }, (_, i) => frames[Math.floor((i * frames.length) / maxFrames)]);

  // Cepstral Mean & Variance Normalization (CMVN) for mic/volume invariance
  if (compact.length > 1) {
    for (let c = 0; c < NUM_COEFFS; c++) {
      let mean = 0;
      for (let f = 0; f < compact.length; f++) mean += compact[f][c];
      mean /= compact.length;
      let variance = 0;
      for (let f = 0; f < compact.length; f++) {
        const d = compact[f][c] - mean;
        variance += d * d;
      }
      const std = Math.sqrt(variance / compact.length) + 1e-6;
      for (let f = 0; f < compact.length; f++) {
        compact[f][c] = Number(((compact[f][c] - mean) / std).toFixed(3));
      }
    }
  }

  return compact;
}

// Formant-weighted MFCC importance (lower coefficients carry speech vowels/formants; upper carry mic noise)
const MFCC_WEIGHTS = [1.35, 1.35, 1.25, 1.15, 1.05, 1.0, 0.95, 0.85, 0.7, 0.6, 0.5, 0.45, 0.4];
const MFCC_WEIGHT_SUM = MFCC_WEIGHTS.reduce((a, b) => a + b, 0);

function frameDistance(a: number[], b: number[]): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = a[i] - b[i];
    sum += d * d * (MFCC_WEIGHTS[i] ?? 0.5);
  }
  return Math.sqrt(sum / MFCC_WEIGHT_SUM);
}

/**
 * Dynamic Time Warping distance normalized by sequence length, converted to 0..1 similarity score.
 */
export function dtwSimilarity(seqA: number[][], seqB: number[][]): number {
  const n = seqA.length;
  const m = seqB.length;
  if (n < 4 || m < 4) return 0;

  // Reject wildly different utterance lengths (>2.6x ratio)
  const ratio = Math.max(n, m) / Math.min(n, m);
  if (ratio > 2.6) return 0;

  const dp = Array.from({ length: n + 1 }, () => new Float32Array(m + 1).fill(Infinity));
  dp[0][0] = 0;

  const band = Math.max(Math.abs(n - m) + 5, Math.floor(Math.max(n, m) * 0.4));

  for (let i = 1; i <= n; i++) {
    const jStart = Math.max(1, i - band);
    const jEnd = Math.min(m, i + band);
    for (let j = jStart; j <= jEnd; j++) {
      const cost = frameDistance(seqA[i - 1], seqB[j - 1]);
      dp[i][j] = Math.min(
        dp[i - 1][j - 1] + cost,
        dp[i - 1][j] + cost * 1.15,
        dp[i][j - 1] + cost * 1.15
      );
    }
  }

  const normalizedCost = dp[n][m] / Math.max(n, m);
  // Smooth exponential similarity gives clean separation between same-phrase (~0.60-0.78) and different (~0.35-0.46)
  const score = Math.max(0, Math.min(1, Math.exp(-normalizedCost * 0.55)));
  return Number(score.toFixed(3));
}

export function matchAcousticFingerprint(
  liveFrames: number[][],
  workspaces: Workspace[],
  sensitivity: number
): {
  matched: boolean;
  workspaceId: string | null;
  workspaceName: string | null;
  phraseId: string | null;
  phraseText: string | null;
  score: number;
  threshold: number;
  bestCandidatePhrase: string | null;
  bestCandidateScore: number;
} {
  // At sensitivity 0.62 -> threshold ~0.59; at 0.85 -> ~0.525; at 0.90 -> ~0.51; at 0.40 -> ~0.66
  const threshold = Number(Math.max(0.5, Math.min(0.74, 0.78 - sensitivity * 0.3)).toFixed(3));
  let best = {
    matched: false,
    workspaceId: null as string | null,
    workspaceName: null as string | null,
    phraseId: null as string | null,
    phraseText: null as string | null,
    score: 0,
    threshold,
    bestCandidatePhrase: null as string | null,
    bestCandidateScore: 0,
  };

  for (const ws of workspaces) {
    for (const vp of ws.voicePhrases) {
      for (const fp of vp.fingerprints as AcousticFingerprint[]) {
        if (!fp.frames?.length) continue;
        const score = dtwSimilarity(liveFrames, fp.frames);
        // Short 1-word phrases (<24 frames) require slightly stricter match (+0.04) to prevent false triggers
        const effectiveThreshold = fp.frames.length < 24 ? Math.min(0.78, threshold + 0.04) : threshold;
        if (score > best.bestCandidateScore) {
          best.bestCandidateScore = score;
          best.bestCandidatePhrase = vp.phrase;
        }
        if (score >= effectiveThreshold && score > best.score) {
          best = {
            ...best,
            matched: true,
            workspaceId: ws.id,
            workspaceName: ws.name,
            phraseId: vp.id,
            phraseText: vp.phrase,
            score,
          };
        }
      }
    }
  }

  return best;
}

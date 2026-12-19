import { describe, expect, it } from 'vitest';
import { dtwSimilarity, extractMfccFingerprint, matchAcousticFingerprint } from '../shared/acousticMatcher';
import { DEFAULT_FOCUS_CONFIG, type Workspace } from '../shared/types';
import {
  detectPhraseConflicts,
  matchTranscriptToWorkspace,
  normalizeVoiceText,
  phraseSimilarity,
} from '../shared/voiceMatcher';

function makeWorkspace(id: string, name: string, phrases: string[]): Workspace {
  const now = new Date().toISOString();
  return {
    id,
    name,
    description: '',
    icon: 'Code2',
    color: '#6A63E9',
    category: 'General',
    isFavorite: false,
    hotkey: '',
    launchDelayMs: 300,
    smartLaunch: true,
    focusConfig: DEFAULT_FOCUS_CONFIG,
    items: [],
    voicePhrases: phrases.map((p, idx) => ({
      id: `${id}-p-${idx}`,
      workspaceId: id,
      phrase: p,
      language: 'ar',
      fingerprints: [],
      createdAt: now,
    })),
    createdAt: now,
    updatedAt: now,
    lastLaunchedAt: null,
    launchCount: 0,
    sortOrder: 0,
  };
}

describe('Offline Voice Phrase Matcher (Arabic, Saudi Dialect & English)', () => {
  const workspaces = [
    makeWorkspace('ws-code', 'البرمجة', ['يلا نبرمج', 'code mode']),
    makeWorkspace('ws-study', 'الدراسة', ['وقت المذاكرة', 'study time']),
    makeWorkspace('ws-game', 'الألعاب', ['قيم تايم', 'game time']),
  ];

  it('normalizes Arabic diacritics, variants, and Saudi dialect spellings', () => {
    expect(normalizeVoiceText('يَالله نَبَرمِج!')).toBe('يلا نبرمج');
    expect(normalizeVoiceText('جيم تايم')).toBe('قيم تايم');
    expect(normalizeVoiceText('وقت المُذاكَرَة')).toBe('وقت المذاكره');
  });

  it('matches Arabic Saudi dialect and English phrases in Direct Mode', () => {
    const m1 = matchTranscriptToWorkspace('يالله نبرمج', workspaces, {
      mode: 'direct',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(m1.matched).toBe(true);
    expect(m1.workspaceId).toBe('ws-code');

    const m2 = matchTranscriptToWorkspace('جيم تايم', workspaces, {
      mode: 'direct',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(m2.matched).toBe(true);
    expect(m2.workspaceId).toBe('ws-game');

    const m3 = matchTranscriptToWorkspace('study time', workspaces, {
      mode: 'direct',
      wakeWord: 'hey workspacex',
      sensitivity: 0.65,
    });
    expect(m3.matched).toBe(true);
    expect(m3.workspaceId).toBe('ws-study');

    // Also matches workspace name directly (with or without leading "افتح")
    const m4 = matchTranscriptToWorkspace('افتح البرمجة', workspaces, {
      mode: 'direct',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(m4.matched).toBe(true);
    expect(m4.workspaceId).toBe('ws-code');
  });

  it('enforces Wake Word Mode strictly', () => {
    const withoutWake = matchTranscriptToWorkspace('يلا نبرمج', workspaces, {
      mode: 'wake_word',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(withoutWake.matched).toBe(false);

    const withWake = matchTranscriptToWorkspace('يا ورك سبيس يلا نبرمج', workspaces, {
      mode: 'wake_word',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(withWake.matched).toBe(true);
    expect(withWake.workspaceId).toBe('ws-code');
  });

  it('rejects ambient unrelated speech and arbitrary commands', () => {
    const res = matchTranscriptToWorkspace('احذف جميع الملفات من النظام الآن', workspaces, {
      mode: 'direct',
      wakeWord: 'يا وورك سبيس',
      sensitivity: 0.65,
    });
    expect(res.matched).toBe(false);
  });

  it('detects duplicate or overly similar phrases across workspaces', () => {
    const conflicting = [
      makeWorkspace('a', 'Coding', ['يلا نبرمج']),
      makeWorkspace('b', 'Dev', ['يالله نبرمج']),
    ];
    const conflicts = detectPhraseConflicts(conflicting);
    expect(conflicts.length).toBe(1);
    expect(phraseSimilarity('يلا نبرمج', 'يالله نبرمج')).toBeGreaterThanOrEqual(0.95);
  });

  it('extracts MFCC fingerprints and matches identical synthetic acoustic signals via DTW', () => {
    const sampleRate = 16000;
    const len = sampleRate; // 1 second
    const sigA = new Float32Array(len);
    const sigB = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * t);
      sigA[i] = env * (0.4 * Math.sin(2 * Math.PI * (300 + 250 * t) * t) + 0.2 * Math.sin(2 * Math.PI * 900 * t));
      sigB[i] = env * (0.4 * Math.sin(2 * Math.PI * (1400 - 400 * t) * t) + 0.2 * Math.sin(2 * Math.PI * 2600 * t));
    }

    const fpA = extractMfccFingerprint(sigA, sampleRate);
    const fpB = extractMfccFingerprint(sigB, sampleRate);
    expect(fpA.length).toBeGreaterThan(8);
    expect(dtwSimilarity(fpA, fpA)).toBe(1);
    expect(dtwSimilarity(fpA, fpB)).toBeLessThan(0.8);

    const wsWithFp = makeWorkspace('ws-fp', 'Acoustic WS', ['يلا نبرمج']);
    wsWithFp.voicePhrases[0].fingerprints.push({
      id: 'fp-1',
      frames: fpA,
      durationMs: 1000,
      recordedAt: new Date().toISOString(),
    });
    const matched = matchAcousticFingerprint(fpA, [wsWithFp], 0.6);
    expect(matched.matched).toBe(true);
    expect(matched.workspaceId).toBe('ws-fp');
  });
});

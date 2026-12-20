import { VoiceMode, Workspace } from './types';

/**
 * Normalize Arabic (including Saudi/Gulf dialect spellings) and English text
 * for reliable offline voice phrase matching.
 */
export function normalizeVoiceText(input: string): string {
  if (!input) return '';
  let text = input.toLowerCase().trim();

  // Remove Arabic diacritics (tashkeel) and tatweel
  text = text.replace(/[\u064B-\u065F\u0670\u0640]/g, '');

  // Normalize Arabic letter variants common in Saudi/Gulf speech & ASR output
  text = text
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/گ/g, 'ق')
    .replace(/ڤ/g, 'ف');

  // Common Saudi/Gulf spoken equivalences -> canonical tokens (Unicode-safe boundaries, since \b is ASCII-only)
  const dialectMap: Array<[RegExp, string]> = [
    [/(?<=^|\s)يالله(?=$|\s)/g, 'يلا'],
    [/(?<=^|\s)يالا(?=$|\s)/g, 'يلا'],
    [/(?<=^|\s)يا الله(?=$|\s)/g, 'يلا'],
    [/(?<=^|\s)قو(?=$|\s)/g, 'جو'],
    [/(?<=^|\s)جيم تايم(?=$|\s)/g, 'قيم تايم'],
    [/(?<=^|\s)غيم تايم(?=$|\s)/g, 'قيم تايم'],
    [/(?<=^|\s)قين تايم(?=$|\s)/g, 'قيم تايم'],
    [/(?<=^|\s)game time(?=$|\s)/g, 'قيم تايم'],
    [/(?<=^|\s)وورك سبيس(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)ورك سبيس(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)ووركسبيس(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)وارك سبيس(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)work space(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)workspacex(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)workspace(?=$|\s)/g, 'وركسبيس'],
    [/(?<=^|\s)شغل(?=$|\s)/g, 'افتح'],
    [/(?<=^|\s)ابدا(?=$|\s)/g, 'يلا'],
    [/(?<=^|\s)الوو+(?=$|\s)/g, 'الو'],
    [/(?<=^|\s)هلو(?=$|\s)/g, 'الو'],
    [/(?<=^|\s)اهلو(?=$|\s)/g, 'الو'],
  ];

  // Strip punctuation BEFORE dialect mapping so trailing '!' doesn't break boundary matching
  text = text.replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();

  for (const [pattern, replacement] of dialectMap) {
    text = text.replace(pattern, replacement);
  }

  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function phraseSimilarity(rawA: string, rawB: string): number {
  const a = normalizeVoiceText(rawA);
  const b = normalizeVoiceText(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;

  // Substring containment boost for short commands spoken inside a sentence
  if (a.includes(b) || b.includes(a)) {
    const shorter = Math.min(a.length, b.length);
    const longer = Math.max(a.length, b.length);
    if (shorter >= 4) {
      return Math.min(0.96, 0.78 + (shorter / longer) * 0.2);
    }
  }

  // Character-level similarity
  const maxLen = Math.max(a.length, b.length);
  const charSim = 1 - levenshteinDistance(a, b) / maxLen;

  // Token-level similarity (handles slight word order or filler word differences)
  const tokensA = a.split(' ');
  const tokensB = b.split(' ');
  let matchedTokens = 0;
  for (const ta of tokensA) {
    let bestToken = 0;
    for (const tb of tokensB) {
      const tMax = Math.max(ta.length, tb.length);
      const tSim = 1 - levenshteinDistance(ta, tb) / tMax;
      if (tSim > bestToken) bestToken = tSim;
    }
    if (bestToken >= 0.72) matchedTokens += bestToken;
  }
  const tokenSim = matchedTokens / Math.max(tokensA.length, tokensB.length);

  return Math.max(charSim, tokenSim * 0.96);
}

export interface VoiceMatchResult {
  matched: boolean;
  workspaceId: string | null;
  workspaceName: string | null;
  phraseId: string | null;
  phraseText: string | null;
  score: number;
  wakeWordMatched: boolean;
}

/**
 * Matches a spoken transcript strictly against user-configured workspace phrases.
 * Never executes arbitrary commands.
 */
export function matchTranscriptToWorkspace(
  transcript: string,
  workspaces: Workspace[],
  options: {
    mode: VoiceMode;
    wakeWord: string;
    sensitivity: number; // 0.35 (loose) .. 0.90 (strict) -> mapped to threshold
  }
): VoiceMatchResult {
  const empty: VoiceMatchResult = {
    matched: false,
    workspaceId: null,
    workspaceName: null,
    phraseId: null,
    phraseText: null,
    score: 0,
    wakeWordMatched: false,
  };

  let normalized = normalizeVoiceText(transcript);
  if (!normalized || normalized.length < 2) return empty;

  let wakeWordMatched = true;
  if (options.mode === 'wake_word') {
    const normWake = normalizeVoiceText(options.wakeWord);
    if (!normWake) return empty;
    // Allow optional "يا" prefix before wake word (e.g. "يا ورك سبيس" matches "ورك سبيس")
    const strippedWake = normWake.replace(/^يا\s+/, '').trim();
    const wakeCandidates = strippedWake && strippedWake !== normWake ? [normWake, strippedWake] : [normWake];

    let remainder: string | null = null;
    for (const candidate of wakeCandidates) {
      const wakeIdx = normalized.indexOf(candidate);
      if (wakeIdx !== -1) {
        remainder = normalized.slice(wakeIdx + candidate.length).trim();
        break;
      }
      // Check fuzzy wake word on first few words (handles slight Whisper spelling slips like "وركسبس")
      const words = normalized.split(' ');
      const wakeWordsCount = candidate.split(' ').length;
      const startOffset = words[0] === 'يا' && !candidate.startsWith('يا') ? 1 : 0;
      const prefix = words.slice(startOffset, startOffset + wakeWordsCount).join(' ');
      if (prefix && phraseSimilarity(prefix, candidate) >= 0.72) {
        remainder = words.slice(startOffset + wakeWordsCount).join(' ').trim();
        break;
      }
    }

    if (remainder === null) {
      return { ...empty, wakeWordMatched: false };
    }
    normalized = remainder;
    if (!normalized) return { ...empty, wakeWordMatched: true };
  }

  // Higher sensitivity (e.g. 0.85) means easier to trigger (lower required threshold ~0.62)
  // Lower sensitivity (e.g. 0.40) means stricter matching (higher required threshold ~0.82)
  const threshold = Math.max(0.58, Math.min(0.88, 1.0 - options.sensitivity * 0.42));

  // Strip optional leading trigger verb when comparing against workspace names ("افتح البرمجة" -> "البرمجة")
  const strippedNormalized = normalized.replace(/^(افتح|شغل|open|launch|start)\s+/i, '').trim();

  let best: VoiceMatchResult = empty;

  for (const ws of workspaces) {
    // 1. Explicit user-configured voice phrases (highest priority)
    for (const vp of ws.voicePhrases) {
      const score = Math.max(
        phraseSimilarity(normalized, vp.phrase),
        strippedNormalized ? phraseSimilarity(strippedNormalized, vp.phrase) : 0
      );
      if (score >= threshold && score > best.score) {
        best = {
          matched: true,
          workspaceId: ws.id,
          workspaceName: ws.name,
          phraseId: vp.id,
          phraseText: vp.phrase,
          score,
          wakeWordMatched,
        };
      }
    }

    // 2. Direct workspace name match (allows saying the workspace name itself, e.g. "البرمجة" / "افتح الدراسة")
    const nameThreshold = Math.min(0.9, threshold + 0.04);
    const nameScore = Math.max(
      phraseSimilarity(normalized, ws.name),
      strippedNormalized ? phraseSimilarity(strippedNormalized, ws.name) : 0
    );
    if (nameScore >= nameThreshold && nameScore > best.score) {
      best = {
        matched: true,
        workspaceId: ws.id,
        workspaceName: ws.name,
        phraseId: null,
        phraseText: ws.name,
        score: nameScore,
        wakeWordMatched,
      };
    }
  }

  return best;
}

export interface PhraseConflict {
  phraseA: string;
  workspaceA: string;
  phraseB: string;
  workspaceB: string;
  similarity: number;
}

/**
 * Detects duplicate or overly similar voice phrases across workspaces.
 */
export function detectPhraseConflicts(workspaces: Workspace[]): PhraseConflict[] {
  const all: Array<{ phrase: string; workspaceId: string; workspaceName: string }> = [];
  for (const ws of workspaces) {
    for (const vp of ws.voicePhrases) {
      all.push({ phrase: vp.phrase, workspaceId: ws.id, workspaceName: ws.name });
    }
  }

  const conflicts: PhraseConflict[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const sim = phraseSimilarity(all[i].phrase, all[j].phrase);
      if (sim >= 0.8) {
        conflicts.push({
          phraseA: all[i].phrase,
          workspaceA: all[i].workspaceName,
          phraseB: all[j].phrase,
          workspaceB: all[j].workspaceName,
          similarity: Number(sim.toFixed(2)),
        });
      }
    }
  }
  return conflicts;
}

export function detectPhraseLanguage(text: string): 'ar' | 'en' | 'mixed' {
  const hasAr = /[\u0600-\u06FF]/.test(text);
  const hasEn = /[a-zA-Z]/.test(text);
  if (hasAr && hasEn) return 'mixed';
  if (hasAr) return 'ar';
  return 'en';
}

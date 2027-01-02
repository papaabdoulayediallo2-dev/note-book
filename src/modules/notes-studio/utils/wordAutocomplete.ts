import type { Snippet } from '../../../types';
import type { NoteRecord } from '../types.ts';
import { MEDICAL_TERMS_CATALOG } from './medicalDictionary.ts';
import { isValidSnippetPrefixBoundary } from './snippetExpand.ts';

export interface IndexedWordEntry {
  word: string;
  count: number;
}

export interface WordSuggestionItem {
  id: string;
  kind: 'word' | 'snippet' | 'wikilink';
  label: string;
  insertText: string;
  matchedIndices: number[];
  score: number;
  sourceLabel?: string;
  snippet?: Snippet;
  preview?: string;
}

export interface ExtractedToken {
  token: string;
  startIdx: number;
  isSnippetPrefix: boolean;
}

const WORD_SCAN_RE = /[\p{L}\p{N}_-]{2,48}/gu;
const PURE_DIGITS_RE = /^\d+$/;

function isWordBoundaryChar(candidate: string, idx: number): boolean {
  if (idx === 0) return true;
  const prev = candidate[idx - 1];
  if (prev === '_' || prev === '-' || prev === '\\' || prev === ';') return true;
  const cur = candidate[idx];
  // CamelCase boundary: lowercase followed by uppercase
  return cur !== cur.toLowerCase() && cur === cur.toUpperCase() && prev === prev.toLowerCase() && prev !== prev.toUpperCase();
}

/**
 * Computes prefix, substring, or boundary-aware subsequence match between `query` and `candidate`.
 * Returns matched character indices (for highlight rendering) and a numeric ranking score.
 */
export function fuzzyMatchCandidate(
  query: string,
  candidate: string,
  isSnippet = false,
): { score: number; matchedIndices: number[] } | null {
  if (!query) {
    return isSnippet ? { score: 100, matchedIndices: [] } : null;
  }
  if (!candidate || query.length > candidate.length) return null;
  if (!isSnippet && candidate === query) return null;

  const qLower = query.toLowerCase();
  const cLower = candidate.toLowerCase();

  // Tier 1: exact-case prefix (e.g. "ru" -> "run", "runs", "rust")
  if (candidate.startsWith(query)) {
    const matchedIndices = Array.from({ length: query.length }, (_, i) => i);
    return {
      score: 1200 - candidate.length * 0.5,
      matchedIndices,
    };
  }

  // Tier 2: case-insensitive prefix (e.g. "ru" -> "Run", "Rust")
  if (cLower.startsWith(qLower)) {
    const matchedIndices = Array.from({ length: query.length }, (_, i) => i);
    return {
      score: 1000 - candidate.length * 0.5,
      matchedIndices,
    };
  }

  // Tier 3: contiguous substring (e.g. "_req" in "pull_request")
  const subIdx = cLower.indexOf(qLower);
  if (subIdx >= 0) {
    const atBoundary = isWordBoundaryChar(candidate, subIdx);
    const matchedIndices = Array.from({ length: query.length }, (_, i) => subIdx + i);
    return {
      score: (atBoundary ? 820 : 680) - subIdx * 2 - candidate.length * 0.4,
      matchedIndices,
    };
  }

  // Tier 4: boundary-aware fuzzy subsequence (e.g. "ru" -> "Recurse", "pull_request")
  if (query.length < 2 && !isSnippet) return null;

  // Prefer matches anchored on boundaries when scanning forward, falling back to earliest hit
  const qLen = qLower.length;
  const cLen = cLower.length;

  function findBestSubsequence(startQ: number, startC: number): number[] | null {
    if (startQ >= qLen) return [];
    const target = qLower[startQ];
    const candidates: number[] = [];
    for (let i = startC; i <= cLen - (qLen - startQ); i += 1) {
      if (cLower[i] === target) {
        candidates.push(i);
      }
    }
    if (candidates.length === 0) return null;

    // Sort candidate indices so word boundaries & exact case matches are tried first
    const prioritized = [...candidates].sort((a, b) => {
      const aBound = isWordBoundaryChar(candidate, a) ? 1 : 0;
      const bBound = isWordBoundaryChar(candidate, b) ? 1 : 0;
      if (aBound !== bBound) return bBound - aBound;
      const aExact = candidate[a] === query[startQ] ? 1 : 0;
      const bExact = candidate[b] === query[startQ] ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return a - b;
    });

    for (const idx of prioritized.slice(0, 4)) {
      const tail = findBestSubsequence(startQ + 1, idx + 1);
      if (tail !== null) return [idx, ...tail];
    }
    return null;
  }

  const matchedIndices = findBestSubsequence(0, 0);
  if (!matchedIndices) return null;

  let score = 450 - candidate.length * 0.4;
  for (let i = 0; i < matchedIndices.length; i += 1) {
    const pos = matchedIndices[i];
    if (candidate[pos] === query[i]) score += 14;
    if (isWordBoundaryChar(candidate, pos)) score += 32;
    if (i > 0) {
      const gap = pos - matchedIndices[i - 1] - 1;
      if (gap === 0) score += 24;
      else score -= Math.min(18, gap * 3);
    }
  }

  return { score, matchedIndices };
}

/**
 * Extracts the active token immediately preceding the cursor for word or snippet completion.
 */
export function extractWordTokenBeforeCursor(
  textBeforeCursor: string,
  force = false,
): ExtractedToken | null {
  if (!textBeforeCursor) return null;

  // Check snippet shortcut token starting with `\` or `;` (e.g. `\tr`, `;sig`, `\`)
  const snippetSlice = textBeforeCursor.slice(Math.max(0, textBeforeCursor.length - 40));
  const snipMatch = snippetSlice.match(/([\\;][^\s\\;]*)$/);
  if (snipMatch) {
    const tok = snipMatch[1];
    const startIdx = textBeforeCursor.length - tok.length;
    const beforeChar = startIdx > 0 ? textBeforeCursor[startIdx - 1] : undefined;
    if (isValidSnippetPrefixBoundary(tok, beforeChar) && (force || tok.length >= 2)) {
      return { token: tok, startIdx, isSnippetPrefix: true };
    }
  }

  const wordSlice = textBeforeCursor.slice(Math.max(0, textBeforeCursor.length - 56));
  const wordMatch = wordSlice.match(/([\p{L}\p{N}_-]{1,48})$/u);
  if (!wordMatch) return null;

  const token = wordMatch[1];
  const startIdx = textBeforeCursor.length - token.length;
  const charBefore = startIdx > 0 ? textBeforeCursor[startIdx - 1] : '';

  // Never hijack `#tag`, `/slash`, or `[` wiki tokens
  if (charBefore === '#' || charBefore === '/' || charBefore === '[') return null;
  if (PURE_DIGITS_RE.test(token)) return null;
  if (!force && token.length < 2) return null;

  return { token, startIdx, isSnippetPrefix: false };
}

/**
 * Indexes distinct words already typed in `text`, excluding the active partial token span under the cursor.
 */
export function collectWordIndexFromText(
  text: string,
  excludeSpan?: { start: number; end: number },
): Map<string, IndexedWordEntry> {
  const map = new Map<string, IndexedWordEntry>();
  if (!text) return map;

  WORD_SCAN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = WORD_SCAN_RE.exec(text)) !== null) {
    const word = m[0];
    if (PURE_DIGITS_RE.test(word)) continue;
    const start = m.index;
    const end = start + word.length;
    if (excludeSpan && start <= excludeSpan.end && end >= excludeSpan.start) {
      continue;
    }
    const existing = map.get(word);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(word, { word, count: 1 });
    }
    if (map.size >= 4000) break;
  }
  return map;
}

/**
 * Indexes words across other non-trashed, unlocked notes in the vault.
 */
export function collectVaultWordIndex(
  notes: NoteRecord[],
  activeNoteId: string,
): Map<string, IndexedWordEntry> {
  const map = new Map<string, IndexedWordEntry>();
  for (const note of notes) {
    if (note.id === activeNoteId || note.is_trashed || note.is_locked) continue;

    // Note title words weighted slightly higher
    if (note.title) {
      WORD_SCAN_RE.lastIndex = 0;
      let tm: RegExpExecArray | null;
      while ((tm = WORD_SCAN_RE.exec(note.title)) !== null) {
        const w = tm[0];
        if (PURE_DIGITS_RE.test(w)) continue;
        const ex = map.get(w);
        if (ex) ex.count += 3;
        else map.set(w, { word: w, count: 3 });
      }
    }

    if (note.content) {
      WORD_SCAN_RE.lastIndex = 0;
      let cm: RegExpExecArray | null;
      while ((cm = WORD_SCAN_RE.exec(note.content)) !== null) {
        const w = cm[0];
        if (PURE_DIGITS_RE.test(w)) continue;
        const ex = map.get(w);
        if (ex) ex.count += 1;
        else map.set(w, { word: w, count: 1 });
        if (map.size >= 7000) return map;
      }
    }
  }
  return map;
}

export interface WikiLinkSuggestionSource {
  id: string;
  title: string;
  aliases?: string[];
}

export interface BuildWordSuggestionsParams {
  query: string;
  isSnippetPrefix?: boolean;
  noteWords: Map<string, IndexedWordEntry>;
  vaultWords?: Map<string, IndexedWordEntry>;
  noteLinks?: WikiLinkSuggestionSource[];
  snippets?: Snippet[];
  maxResults?: number;
}

/**
 * Ranks snippet triggers + previously typed words from the active note and vault.
 */
export function buildWordAutocompleteSuggestions({
  query,
  isSnippetPrefix = false,
  noteWords,
  vaultWords,
  noteLinks = [],
  snippets = [],
  maxResults = 10,
}: BuildWordSuggestionsParams): WordSuggestionItem[] {
  const results: WordSuggestionItem[] = [];
  const seenLabels = new Set<string>();

  // 1. Snippets (shown both for `\prefix` and word queries)
  for (const s of snippets) {
    if (s.auto_expand === false) continue;
    const kw = (s.keyword || '').trim();
    if (!kw) continue;
    const match = fuzzyMatchCandidate(query, kw, true);
    if (!match) continue;
    const previewOneLine = (s.content || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    results.push({
      id: `snip:${s.id}`,
      kind: 'snippet',
      label: kw,
      insertText: kw,
      matchedIndices: match.matchedIndices,
      score: match.score + (isSnippetPrefix ? 400 : 120),
      sourceLabel: s.name || 'Raccourci',
      snippet: s,
      preview: previewOneLine,
    });
    seenLabels.add(kw);
  }

  // If explicitly typing a `\...` or `;...` shortcut prefix, prioritize snippets cleanly
  if (!isSnippetPrefix) {
    // 2. Current note words (highest priority for natural continuation)
    for (const entry of noteWords.values()) {
      if (seenLabels.has(entry.word)) continue;
      const match = fuzzyMatchCandidate(query, entry.word, false);
      if (!match) continue;
      seenLabels.add(entry.word);
      results.push({
        id: `word:${entry.word}`,
        kind: 'word',
        label: entry.word,
        insertText: entry.word,
        matchedIndices: match.matchedIndices,
        score: match.score + 90 + Math.min(40, entry.count * 4),
        sourceLabel: entry.count > 1 ? `Note ×${entry.count}` : 'Note',
      });
    }

    // 3. Vault words from other notes
    if (vaultWords) {
      for (const entry of vaultWords.values()) {
        if (seenLabels.has(entry.word)) continue;
        const match = fuzzyMatchCandidate(query, entry.word, false);
        if (!match) continue;
        seenLabels.add(entry.word);
        results.push({
          id: `vault:${entry.word}`,
          kind: 'word',
          label: entry.word,
          insertText: entry.word,
          matchedIndices: match.matchedIndices,
          score: match.score + Math.min(25, entry.count * 2),
          sourceLabel: 'Coffre',
        });
      }
    }

    // 4. Automatic [[WikiLink]] suggestions matching existing note titles & aliases
    if (query.trim().length >= 3 && noteLinks.length > 0) {
      for (const link of noteLinks) {
        const title = (link.title || '').trim();
        if (!title) continue;
        const candidates = [title, ...(link.aliases || [])];
        for (const cand of candidates) {
          const match = fuzzyMatchCandidate(query, cand, false);
          if (!match) continue;
          const wikiKey = `[[${title}]]`;
          if (seenLabels.has(wikiKey)) break;
          seenLabels.add(wikiKey);
          const isExactPrefix = cand.toLowerCase().startsWith(query.toLowerCase());
          results.push({
            id: `wiki:${link.id}:${cand}`,
            kind: 'wikilink',
            label: cand === title ? title : `${cand} → ${title}`,
            insertText: wikiKey,
            matchedIndices: match.matchedIndices,
            score: match.score + (isExactPrefix ? 125 : 70),
            sourceLabel: 'Lien [[Wiki]]',
          });
          break;
        }
      }
    }

    // 5. Built-in French medical terminology & clinical abbreviations
    if (query.trim().length >= 2) {
      for (const med of MEDICAL_TERMS_CATALOG) {
        if (seenLabels.has(med.term)) continue;
        const match = fuzzyMatchCandidate(query, med.term, false);
        if (!match) continue;
        seenLabels.add(med.term);
        results.push({
          id: `med:${med.term}`,
          kind: 'word',
          label: med.term,
          insertText: med.term,
          matchedIndices: match.matchedIndices,
          score: match.score + 18,
          sourceLabel: med.meaning ? `Méd · ${med.meaning.slice(0, 32)}` : `Méd · ${med.category}`,
        });
      }
    }
  }

  results.sort((a, b) => b.score - a.score || a.label.length - b.label.length || a.label.localeCompare(b.label));
  return results.slice(0, maxResults);
}

/**
 * Measures the screen/viewport pixel coordinates immediately below the caret in a `<textarea>`.
 */
export function measureTextareaCaretCoords(
  ta: HTMLTextAreaElement | null,
  caretOffset: number,
): { left: number; top: number; lineHeight: number } | null {
  if (!ta || typeof document === 'undefined' || typeof window === 'undefined') return null;

  const rect = ta.getBoundingClientRect();
  const cs = window.getComputedStyle(ta);
  const mirror = document.createElement('div');
  const propsToCopy = [
    'boxSizing',
    'width',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'letterSpacing',
    'textTransform',
    'wordSpacing',
    'textIndent',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'lineHeight',
    'tabSize',
  ] as const;

  mirror.style.position = 'fixed';
  mirror.style.visibility = 'hidden';
  mirror.style.pointerEvents = 'none';
  mirror.style.top = '-9999px';
  mirror.style.left = '-9999px';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordWrap = 'break-word';
  mirror.style.overflowWrap = 'break-word';
  mirror.style.overflow = 'hidden';

  for (const prop of propsToCopy) {
    (mirror.style as unknown as Record<string, string>)[prop] = cs[prop];
  }
  mirror.style.width = `${ta.clientWidth}px`;

  const text = ta.value.slice(0, Math.max(0, Math.min(caretOffset, ta.value.length)));
  mirror.textContent = text;
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirror.appendChild(marker);

  document.body.appendChild(mirror);
  const parsedLineHeight = parseFloat(cs.lineHeight);
  const parsedFontSize = parseFloat(cs.fontSize) || 15;
  const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : parsedFontSize * 1.45;
  const left = rect.left + marker.offsetLeft - ta.scrollLeft;
  const top = rect.top + marker.offsetTop - ta.scrollTop;
  document.body.removeChild(mirror);

  return { left, top, lineHeight };
}

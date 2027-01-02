import type { NoteRecord } from '../types.ts';
import { extractTasks } from './markdownEngine.ts';

export interface FoldableSection {
  headingLine: number;
  level: 1 | 2 | 3;
  title: string;
  endLine: number;
}

export interface FoldableBlock {
  startLine: number;
  endLine: number;
  kind: 'fence' | 'math';
  lang: string;
  summary: string;
}

export type EditorSegment =
  | { kind: 'open'; startIdx: number; lineCount: number; text: string }
  | {
      kind: 'folded';
      headingIdx: number;
      level: 1 | 2 | 3;
      headingText: string;
      hiddenCount: number;
      endIdx: number;
      isBlock?: boolean;
      blockKind?: 'fence' | 'math';
      blockLang?: string;
      blockSummary?: string;
    };

function summarizeFoldableBlock(lang: string, bodyLines: string[]): string {
  const firstNonEmpty = bodyLines.map((l) => l.trim()).find((l) => l.length > 0) ?? '';
  const cleanLang = lang.trim().toLowerCase();
  if (cleanLang === 'algo') {
    try {
      const raw = bodyLines.join('\n').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const kind = typeof parsed.kind === 'string' ? parsed.kind : '';
      const algo = typeof parsed.algo === 'string' ? parsed.algo : '';
      const src = typeof parsed.sourceId === 'string' ? parsed.sourceId : '';
      const tgt = typeof parsed.targetId === 'string' ? parsed.targetId : '';
      const route = src && tgt ? ` (${src} → ${tgt})` : '';
      if (kind || algo) {
        return `${[kind, algo].filter(Boolean).join(' · ')}${route}`;
      }
    } catch {
      // fall back to first line preview
    }
  }
  if (cleanLang === 'math') {
    return firstNonEmpty ? firstNonEmpty.slice(0, 72) : 'Formule LaTeX';
  }
  if (firstNonEmpty) {
    return firstNonEmpty.length > 72 ? `${firstNonEmpty.slice(0, 72)}…` : firstNonEmpty;
  }
  return cleanLang || 'bloc';
}

export interface FenceState {
  inFence: boolean;
  fenceChar: string;
  fenceLen: number;
  fenceLang: string;
}

export function computeFenceStateBeforeLine(
  lines: string[],
  targetLineIdx: number,
): FenceState {
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let fenceLang = '';
  const limit = Math.max(0, Math.min(targetLineIdx, lines.length));
  for (let i = 0; i < limit; i += 1) {
    const trimmed = lines[i].trimStart();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (!fenceMatch) continue;
    if (!inFence) {
      inFence = true;
      fenceChar = fenceMatch[1][0];
      fenceLen = fenceMatch[1].length;
      fenceLang = fenceMatch[2].trim().split(/\s+/)[0]?.toLowerCase() || '';
    } else if (
      fenceMatch[1][0] === fenceChar &&
      fenceMatch[1].length >= fenceLen &&
      trimmed.slice(fenceMatch[1].length).trim() === ''
    ) {
      inFence = false;
      fenceChar = '';
      fenceLen = 0;
      fenceLang = '';
    }
  }
  return { inFence, fenceChar, fenceLen, fenceLang };
}

export function computeFoldableBlocks(lines: string[]): FoldableBlock[] {
  const blocks: FoldableBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const trimmed = lines[i].trimStart();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const lang = fenceMatch[2].trim().split(/\s+/)[0] || 'code';
      let j = i + 1;
      while (j < lines.length) {
        const t = lines[j].trimStart();
        const closeMatch = t.match(/^(`{3,}|~{3,})\s*$/);
        if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
          break;
        }
        j += 1;
      }
      if (j < lines.length && j > i) {
        blocks.push({
          startLine: i,
          endLine: j,
          kind: 'fence',
          lang,
          summary: summarizeFoldableBlock(lang, lines.slice(i + 1, j)),
        });
        i = j + 1;
        continue;
      }
    }
    if (lines[i].trim() === '$$') {
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== '$$') {
        j += 1;
      }
      if (j < lines.length && j > i) {
        blocks.push({
          startLine: i,
          endLine: j,
          kind: 'math',
          lang: 'math',
          summary: summarizeFoldableBlock('math', lines.slice(i + 1, j)),
        });
        i = j + 1;
        continue;
      }
    }
    i += 1;
  }
  return blocks;
}

export function computeFoldableSections(lines: string[]): FoldableSection[] {
  const sections: FoldableSection[] = [];
  let inFence = false;
  let fenceChar = '';
  const headings: Array<{ line: number; level: 1 | 2 | 3; title: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trimStart();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      const ch = trimmed.slice(0, 3);
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (fenceChar === ch) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;
    const m = lines[i].match(/^(#{1,3})\s+(.+)$/);
    if (m) {
      headings.push({
        line: i,
        level: m[1].length as 1 | 2 | 3,
        title: m[2].trim(),
      });
    }
  }

  for (let idx = 0; idx < headings.length; idx += 1) {
    const cur = headings[idx];
    let endLine = lines.length - 1;
    for (let j = idx + 1; j < headings.length; j += 1) {
      if (headings[j].level <= cur.level) {
        endLine = headings[j].line - 1;
        break;
      }
    }
    if (endLine > cur.line) {
      sections.push({
        headingLine: cur.line,
        level: cur.level,
        title: cur.title,
        endLine,
      });
    }
  }
  return sections;
}

export function buildEditorSegmentsForRange(
  lines: string[],
  rangeStartLine: number,
  rangeEndLine: number,
  foldedHeadings: Set<number>,
): EditorSegment[] {
  const clampStart = Math.max(0, Math.min(lines.length, rangeStartLine));
  const clampEnd = Math.max(clampStart - 1, Math.min(lines.length - 1, rangeEndLine));
  if (clampEnd < clampStart) return [];
  if (foldedHeadings.size === 0) {
    return [
      {
        kind: 'open',
        startIdx: clampStart,
        lineCount: clampEnd - clampStart + 1,
        text: lines.slice(clampStart, clampEnd + 1).join('\n'),
      },
    ];
  }

  const foldable = computeFoldableSections(lines);
  const byStart = new Map<number, FoldableSection>();
  for (const s of foldable) byStart.set(s.headingLine, s);

  const blockMap = new Map<number, FoldableBlock>();
  for (const b of computeFoldableBlocks(lines)) blockMap.set(b.startLine, b);

  const segments: EditorSegment[] = [];
  let i = clampStart;
  let openStart = clampStart;

  // Handle any folded section or block that started on an earlier page/slice and overlaps clampStart
  const priorFoldStarts = Array.from(foldedHeadings)
    .filter((idx) => idx < clampStart)
    .sort((a, b) => a - b);
  for (const prevStart of priorFoldStarts) {
    const sec = byStart.get(prevStart);
    const blk = blockMap.get(prevStart);
    const endLine = sec ? sec.endLine : blk ? blk.endLine : -1;
    if (endLine >= clampStart) {
      const visibleEnd = Math.min(endLine, clampEnd);
      segments.push({
        kind: 'folded',
        headingIdx: prevStart,
        level: sec ? sec.level : 3,
        headingText: lines[prevStart],
        hiddenCount: visibleEnd - clampStart + 1,
        endIdx: visibleEnd,
        ...(blk
          ? {
              isBlock: true,
              blockKind: blk.kind,
              blockLang: blk.lang,
              blockSummary: blk.summary,
            }
          : {}),
      });
      i = visibleEnd + 1;
      openStart = i;
      break;
    }
  }

  while (i <= clampEnd) {
    const sec = byStart.get(i);
    if (sec && foldedHeadings.has(i)) {
      if (i > openStart) {
        segments.push({
          kind: 'open',
          startIdx: openStart,
          lineCount: i - openStart,
          text: lines.slice(openStart, i).join('\n'),
        });
      }
      const visibleEnd = Math.min(sec.endLine, clampEnd);
      segments.push({
        kind: 'folded',
        headingIdx: i,
        level: sec.level,
        headingText: lines[i],
        hiddenCount: sec.endLine - i,
        endIdx: visibleEnd,
      });
      i = visibleEnd + 1;
      openStart = i;
      continue;
    }
    const blk = blockMap.get(i);
    if (blk && foldedHeadings.has(i)) {
      if (i > openStart) {
        segments.push({
          kind: 'open',
          startIdx: openStart,
          lineCount: i - openStart,
          text: lines.slice(openStart, i).join('\n'),
        });
      }
      const visibleEnd = Math.min(blk.endLine, clampEnd);
      segments.push({
        kind: 'folded',
        headingIdx: i,
        level: 3,
        headingText: lines[i],
        hiddenCount: blk.endLine - i,
        endIdx: visibleEnd,
        isBlock: true,
        blockKind: blk.kind,
        blockLang: blk.lang,
        blockSummary: blk.summary,
      });
      i = visibleEnd + 1;
      openStart = i;
      continue;
    }
    i += 1;
  }

  if (openStart <= clampEnd) {
    segments.push({
      kind: 'open',
      startIdx: openStart,
      lineCount: clampEnd - openStart + 1,
      text: lines.slice(openStart, clampEnd + 1).join('\n'),
    });
  }
  return segments;
}

export function buildEditorSegments(
  lines: string[],
  foldedHeadings: Set<number>,
): EditorSegment[] {
  return buildEditorSegmentsForRange(lines, 0, lines.length - 1, foldedHeadings);
}

export function spliceOpenSegment(
  fullContent: string,
  startIdx: number,
  prevLineCount: number,
  nextSegmentText: string,
): string {
  const lines = fullContent.split(/\r?\n/);
  const replacement = nextSegmentText.split(/\r?\n/);
  const updated = [
    ...lines.slice(0, startIdx),
    ...replacement,
    ...lines.slice(startIdx + prevLineCount),
  ];
  return updated.join('\n');
}

export interface TextRange {
  start: number;
  end: number;
}

const WORD_CHAR_RE = /[A-Za-z0-9À-ÖØ-öø-ÿ\u0152\u0153\u0178_-]/;

export function findWordAtOffset(text: string, offset: number): TextRange | null {
  if (!text) return null;
  let idx = Math.max(0, Math.min(offset, text.length));
  if (idx === text.length && idx > 0) idx -= 1;
  if (!WORD_CHAR_RE.test(text[idx])) {
    if (idx > 0 && WORD_CHAR_RE.test(text[idx - 1])) idx -= 1;
    else return null;
  }
  let start = idx;
  let end = idx + 1;
  while (start > 0 && WORD_CHAR_RE.test(text[start - 1])) start -= 1;
  while (end < text.length && WORD_CHAR_RE.test(text[end])) end += 1;
  return { start, end };
}

export function findNextOccurrence(
  text: string,
  query: string,
  existingRanges: TextRange[],
): TextRange | null {
  if (!query) return null;
  const lastEnd = existingRanges.length > 0 ? existingRanges[existingRanges.length - 1].end : 0;
  const overlaps = (s: number, e: number) =>
    existingRanges.some((r) => !(e <= r.start || s >= r.end));

  let pos = text.indexOf(query, lastEnd);
  while (pos !== -1) {
    if (!overlaps(pos, pos + query.length)) {
      return { start: pos, end: pos + query.length };
    }
    pos = text.indexOf(query, pos + 1);
  }
  pos = text.indexOf(query, 0);
  while (pos !== -1 && pos < lastEnd) {
    if (!overlaps(pos, pos + query.length)) {
      return { start: pos, end: pos + query.length };
    }
    pos = text.indexOf(query, pos + 1);
  }
  return null;
}

export function applyMultiCursorInput(
  text: string,
  ranges: TextRange[],
  action:
    | { type: 'insert'; value: string }
    | { type: 'backspace' }
    | { type: 'delete' },
): { content: string; ranges: TextRange[] } {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let out = text;
  const deltas: Array<{ origIdx: number; start: number; end: number }> = [];
  let cumulativeDelta = 0;

  for (let idx = 0; idx < sorted.length; idx += 1) {
    const r = sorted[idx];
    const s = r.start + cumulativeDelta;
    const e = r.end + cumulativeDelta;
    let repStart = s;
    let repEnd = e;
    let repStr = '';

    if (action.type === 'insert') {
      repStr = action.value;
    } else if (action.type === 'backspace') {
      if (s === e && s > 0) repStart = s - 1;
    } else if (action.type === 'delete') {
      if (s === e && e < out.length) repEnd = e + 1;
    }

    out = out.slice(0, repStart) + repStr + out.slice(repEnd);
    const removedLen = repEnd - repStart;
    cumulativeDelta += repStr.length - removedLen;
    const caret = repStart + repStr.length;
    deltas.push({ origIdx: idx, start: caret, end: caret });
  }

  return {
    content: out,
    ranges: deltas.map((d) => ({ start: d.start, end: d.end })),
  };
}

const AUTO_PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '"': '"',
  "'": "'",
  '`': '`',
  '$': '$',
};
const CLOSING_PAIR_CHARS = new Set([')', ']', '}', '"', "'", '`', '$']);

export function handleAutoPairKey(
  text: string,
  selStart: number,
  selEnd: number,
  key: string,
): { content: string; nextSelStart: number; nextSelEnd: number } | null {
  if (selStart < selEnd) {
    const wrapEnd = key === '*' ? '*' : AUTO_PAIRS[key];
    if (!wrapEnd) return null;
    const inner = text.slice(selStart, selEnd);
    const nextContent =
      text.slice(0, selStart) + key + inner + wrapEnd + text.slice(selEnd);
    return {
      content: nextContent,
      nextSelStart: selStart + 1,
      nextSelEnd: selEnd + 1,
    };
  }

  // Smart skip over existing closing delimiter
  if (CLOSING_PAIR_CHARS.has(key) && text[selStart] === key) {
    return {
      content: text,
      nextSelStart: selStart + 1,
      nextSelEnd: selStart + 1,
    };
  }

  // Auto-close empty pair only when followed by whitespace / EOF / closing delimiter
  const closeChar = AUTO_PAIRS[key];
  if (!closeChar) return null;
  if (key === "'" && selStart > 0 && /[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(text[selStart - 1])) {
    // Don't auto-pair French/English apostrophes like l', d', qu'
    return null;
  }
  const nextCh = text[selStart];
  if (nextCh && !/[\s)\]}"'`$]/.test(nextCh)) {
    return null;
  }
  const nextContent = text.slice(0, selStart) + key + closeChar + text.slice(selEnd);
  return {
    content: nextContent,
    nextSelStart: selStart + 1,
    nextSelEnd: selStart + 1,
  };
}

export function handleAutoPairBackspace(
  text: string,
  selStart: number,
  selEnd: number,
): { content: string; nextSelStart: number; nextSelEnd: number } | null {
  if (selStart !== selEnd || selStart <= 0 || selStart >= text.length) return null;
  const prev = text[selStart - 1];
  const next = text[selStart];
  if (AUTO_PAIRS[prev] && AUTO_PAIRS[prev] === next) {
    return {
      content: text.slice(0, selStart - 1) + text.slice(selStart + 1),
      nextSelStart: selStart - 1,
      nextSelEnd: selStart - 1,
    };
  }
  return null;
}

export function computeAutoIndentEnter(
  text: string,
  selStart: number,
  selEnd: number,
): { content: string; nextCaret: number } {
  const lineStart = selStart === 0 ? 0 : text.lastIndexOf('\n', selStart - 1) + 1;
  const lineUpToCursor = text.slice(lineStart, selStart);

  // Check if current list/quote item is empty -> exit list cleanly
  const emptyListMatch = lineUpToCursor.match(/^(\s*(?:-\s+\[[ xX]\]\s*|[-*]\s+|\d+\.\s+|>\s+))$/);
  if (emptyListMatch && selStart === selEnd) {
    const restOfLineEnd = text.indexOf('\n', selEnd);
    const tailEmpty =
      restOfLineEnd === -1
        ? text.slice(selEnd).trim() === ''
        : text.slice(selEnd, restOfLineEnd).trim() === '';
    if (tailEmpty) {
      const nextContent = text.slice(0, lineStart) + '\n' + text.slice(selEnd);
      return { content: nextContent, nextCaret: lineStart + 1 };
    }
  }

  let insertPrefix = '';
  const taskM = lineUpToCursor.match(/^(\s*)([-*])\s+\[[ xX]\]\s+/);
  const bulletM = lineUpToCursor.match(/^(\s*)([-*])\s+/);
  const numM = lineUpToCursor.match(/^(\s*)(\d+)\.\s+/);
  const quoteM = lineUpToCursor.match(/^(\s*)>\s+/);
  const indentM = lineUpToCursor.match(/^(\s+)/);

  if (taskM) insertPrefix = `${taskM[1]}${taskM[2]} [ ] `;
  else if (bulletM) insertPrefix = `${bulletM[1]}${bulletM[2]} `;
  else if (numM) insertPrefix = `${numM[1]}${Number(numM[2]) + 1}. `;
  else if (quoteM) insertPrefix = `${quoteM[1]}> `;
  else if (indentM) insertPrefix = indentM[1];

  const inserted = `\n${insertPrefix}`;
  return {
    content: text.slice(0, selStart) + inserted + text.slice(selEnd),
    nextCaret: selStart + inserted.length,
  };
}

export interface UnifiedDiffLine {
  kind: 'same' | 'added' | 'removed';
  oldLineNum: number | null;
  newLineNum: number | null;
  text: string;
}

export interface SideBySideDiffRow {
  kind: 'same' | 'changed' | 'added' | 'removed';
  leftNum: number | null;
  leftText: string | null;
  rightNum: number | null;
  rightText: string | null;
}

export function computeLcsDiff(oldText: string, newText: string): {
  unified: UnifiedDiffLine[];
  sideBySide: SideBySideDiffRow[];
  addedCount: number;
  removedCount: number;
} {
  const a = oldText.split(/\r?\n/);
  const b = newText.split(/\r?\n/);
  const n = a.length;
  const m = b.length;

  // Guard huge files cleanly with capped DP window
  const unified: UnifiedDiffLine[] = [];
  if (n * m <= 250_000) {
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        unified.push({ kind: 'same', oldLineNum: i + 1, newLineNum: j + 1, text: a[i] });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        unified.push({ kind: 'removed', oldLineNum: i + 1, newLineNum: null, text: a[i] });
        i += 1;
      } else {
        unified.push({ kind: 'added', oldLineNum: null, newLineNum: j + 1, text: b[j] });
        j += 1;
      }
    }
    while (i < n) {
      unified.push({ kind: 'removed', oldLineNum: i + 1, newLineNum: null, text: a[i] });
      i += 1;
    }
    while (j < m) {
      unified.push({ kind: 'added', oldLineNum: null, newLineNum: j + 1, text: b[j] });
      j += 1;
    }
  } else {
    const maxL = Math.max(n, m);
    for (let k = 0; k < maxL; k += 1) {
      if (k < n && k < m && a[k] === b[k]) {
        unified.push({ kind: 'same', oldLineNum: k + 1, newLineNum: k + 1, text: a[k] });
      } else {
        if (k < n) unified.push({ kind: 'removed', oldLineNum: k + 1, newLineNum: null, text: a[k] });
        if (k < m) unified.push({ kind: 'added', oldLineNum: null, newLineNum: k + 1, text: b[k] });
      }
    }
  }

  const sideBySide: SideBySideDiffRow[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let idx = 0;
  while (idx < unified.length) {
    const cur = unified[idx];
    if (cur.kind === 'same') {
      sideBySide.push({
        kind: 'same',
        leftNum: cur.oldLineNum,
        leftText: cur.text,
        rightNum: cur.newLineNum,
        rightText: cur.text,
      });
      idx += 1;
      continue;
    }
    const rems: UnifiedDiffLine[] = [];
    const adds: UnifiedDiffLine[] = [];
    while (idx < unified.length && unified[idx].kind !== 'same') {
      if (unified[idx].kind === 'removed') {
        rems.push(unified[idx]);
        removedCount += 1;
      } else {
        adds.push(unified[idx]);
        addedCount += 1;
      }
      idx += 1;
    }
    const pairLen = Math.max(rems.length, adds.length);
    for (let p = 0; p < pairLen; p += 1) {
      const rem = rems[p];
      const add = adds[p];
      sideBySide.push({
        kind: rem && add ? 'changed' : rem ? 'removed' : 'added',
        leftNum: rem?.oldLineNum ?? null,
        leftText: rem?.text ?? null,
        rightNum: add?.newLineNum ?? null,
        rightText: add?.text ?? null,
      });
    }
  }

  return { unified, sideBySide, addedCount, removedCount };
}

export type AgendaBucket = 'overdue' | 'today' | 'this_week' | 'later' | 'unscheduled';

export interface AgendaTaskItem {
  noteId: string;
  noteTitle: string;
  tags: string[];
  readOnly: boolean;
  lineIndex: number;
  checked: boolean;
  text: string;
  indent: number;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null;
  bucket: AgendaBucket;
}

export function extractWeeklyAgenda(
  notes: NoteRecord[],
  now = new Date(),
): AgendaTaskItem[] {
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayDayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const weekLimitMs = todayDayMs + 7 * 86_400_000;

  const out: AgendaTaskItem[] = [];
  for (const n of notes) {
    if (n.is_trashed || n.is_archived || n.is_locked) continue;
    for (const t of extractTasks(n.content)) {
      let dueDate: string | null = null;
      let dueTime: string | null = null;

      const remindM = t.text.match(/@remind\(\s*(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?\s*\)/i);
      const dueM = t.text.match(/(?:@due\(|📅\s*)(\d{4}-\d{2}-\d{2})\)?/i);
      const rawDateM = t.text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
      if (remindM) {
        dueDate = remindM[1];
        dueTime = remindM[2] ?? null;
      } else if (dueM) {
        dueDate = dueM[1];
      } else if (/@today\b/i.test(t.text) || n.tags.some((tg) => tg.toLowerCase() === 'today')) {
        dueDate = todayStr;
      } else if (rawDateM) {
        dueDate = rawDateM[1];
      }

      let bucket: AgendaBucket = 'unscheduled';
      if (dueDate) {
        const dMs = new Date(`${dueDate}T00:00:00`).getTime();
        if (!Number.isNaN(dMs)) {
          if (dMs < todayDayMs) bucket = 'overdue';
          else if (dMs === todayDayMs) bucket = 'today';
          else if (dMs <= weekLimitMs) bucket = 'this_week';
          else bucket = 'later';
        }
      }

      out.push({
        noteId: n.id,
        noteTitle: n.title || 'Sans titre',
        tags: n.tags,
        readOnly: n.is_read_only,
        lineIndex: t.lineIndex,
        checked: t.checked,
        text: t.text,
        indent: t.indent,
        dueDate,
        dueTime,
        bucket,
      });
    }
  }
  return out;
}

type MathToken =
  | { kind: 'num'; val: number; raw: string }
  | { kind: 'id'; val: string; raw: string }
  | { kind: 'op'; val: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' };

const MATH_FUNC_NAMES = new Set([
  'sin', 'cos', 'tan', 'tg', 'cot', 'cotan', 'sec', 'csc', 'cosec',
  'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan', 'arccot',
  'sinh', 'cosh', 'tanh', 'sh', 'ch', 'th', 'coth',
  'asinh', 'acosh', 'atanh', 'argsh', 'argch', 'argth', 'arcsinh', 'arccosh', 'arctanh',
  'sqrt', 'rac', 'cbrt', 'abs', 'ln', 'log', 'lg', 'log10', 'log2', 'exp',
  'floor', 'ent', 'ceil', 'round', 'trunc', 'frac', 'sign', 'sgn', 'step', 'heaviside',
  'min', 'max', 'pow', 'fact',
]);

/**
 * Normalise une expression mathématique naturelle (symboles Unicode, |...|, √, multiplication implicite).
 */
export function normalizeMathExprInput(expr: string, preserveVars = false): string {
  let clean = expr.trim();
  if (!clean) return '';

  if (preserveVars) {
    clean = clean
      .replace(/^[z]\s*=\s*/i, '')
      .replace(/^[frxy]\s*\(\s*[txyθ, ]+\s*\)\s*=\s*/i, '');
  } else {
    const tVarMatch = clean.match(/^[A-Za-z]\s*\(\s*([tzu])\s*\)\s*=\s*/i);
    if (tVarMatch) {
      const altVar = tVarMatch[1];
      clean = clean.slice(tVarMatch[0].length).replace(new RegExp(`\\b${altVar}\\b`, 'g'), 'x');
    } else {
      clean = clean
        .replace(/^y\s*=\s*/i, '')
        .replace(/^[A-Za-z][A-Za-z0-9_']*\s*\(\s*x\s*\)\s*=\s*/i, '');
    }
  }

  clean = clean
    .replace(/[−–]/g, '-')
    .replace(/[×·⋅]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/π/g, 'pi')
    .replace(/θ/g, 'theta')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/⁴/g, '^4')
    .replace(/⁻¹/g, '^(-1)')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([A-Za-z0-9_.]+)/g, 'sqrt($1)')
    .replace(/(\d),(\d)/g, '$1.$2');

  // Convert |expr| into abs(expr) iteratively (handles simple & outer bars)
  for (let i = 0; i < 6 && clean.includes('|'); i += 1) {
    const next = clean.replace(/\|([^|]+)\|/g, 'abs($1)');
    if (next === clean) break;
    clean = next;
  }

  return clean.trim();
}

function tokenizeMathExpr(clean: string): MathToken[] | null {
  const raw: MathToken[] = [];
  let pos = 0;
  while (pos < clean.length) {
    const ch = clean[pos];
    if (/\s/.test(ch)) {
      pos += 1;
      continue;
    }
    if (ch === '(' || ch === '[') {
      raw.push({ kind: 'lparen' });
      pos += 1;
      continue;
    }
    if (ch === ')' || ch === ']') {
      raw.push({ kind: 'rparen' });
      pos += 1;
      continue;
    }
    if (ch === ',') {
      raw.push({ kind: 'comma' });
      pos += 1;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      raw.push({ kind: 'op', val: ch });
      pos += 1;
      continue;
    }
    const numM = clean.slice(pos).match(/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/);
    if (numM) {
      const nVal = parseFloat(numM[0]);
      if (!Number.isFinite(nVal)) return null;
      raw.push({ kind: 'num', val: nVal, raw: numM[0] });
      pos += numM[0].length;
      continue;
    }
    const idM = clean.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (idM) {
      const low = idM[0].toLowerCase();
      // Split compact prefixes like "2x" already tokenized, or "xe" / "pi" vs "sin"
      if (low !== 'pi' && low !== 'e' && low !== 'x' && !MATH_FUNC_NAMES.has(low)) {
        // Handle compact product like "ax", "xy", "sinx" -> try known prefix or variable splits
        let splitHandled = false;
        for (const fn of MATH_FUNC_NAMES) {
          if (low.startsWith(fn) && low.length > fn.length) {
            const rest = low.slice(fn.length);
            if (rest === 'x' || rest === 'pi' || rest === 'e') {
              raw.push({ kind: 'id', val: fn, raw: idM[0].slice(0, fn.length) });
              raw.push({ kind: 'lparen' });
              raw.push({ kind: 'id', val: rest, raw: rest });
              raw.push({ kind: 'rparen' });
              pos += idM[0].length;
              splitHandled = true;
              break;
            }
          }
        }
        if (splitHandled) continue;
        // Allow "ex" -> e * x or "pix" -> pi * x if appropriate, otherwise unknown id
        if (low.startsWith('pi') && low.length > 2) {
          raw.push({ kind: 'id', val: 'pi', raw: 'pi' });
          pos += 2;
          continue;
        }
        if (/^[xyt]{2,3}$/.test(low)) {
          for (const chVar of low) {
            raw.push({ kind: 'id', val: chVar, raw: chVar });
          }
          pos += idM[0].length;
          continue;
        }
      }
      raw.push({ kind: 'id', val: low, raw: idM[0] });
      pos += idM[0].length;
      continue;
    }
    return null;
  }

  // Insert implicit multiplication tokens cleanly
  const out: MathToken[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const cur = raw[i];
    out.push(cur);
    const nxt = raw[i + 1];
    if (!nxt) continue;

    const curIsValueEnd =
      cur.kind === 'num' ||
      cur.kind === 'rparen' ||
      (cur.kind === 'op' && cur.val === '!') ||
      (cur.kind === 'id' && (!MATH_FUNC_NAMES.has(cur.val) || nxt.kind !== 'lparen'));
    const curIsFuncBeforeCall =
      cur.kind === 'id' && MATH_FUNC_NAMES.has(cur.val) && nxt.kind === 'lparen';
    const nxtStartsValue =
      nxt.kind === 'num' || nxt.kind === 'id' || nxt.kind === 'lparen';

    if (curIsValueEnd && !curIsFuncBeforeCall && nxtStartsValue) {
      out.push({ kind: 'op', val: '*' });
    }
  }
  return out;
}

function evalFact(n: number): number {
  if (!Number.isFinite(n) || n < 0 || n > 170 || Math.abs(n - Math.round(n)) > 1e-6) {
    return Number.NaN;
  }
  let res = 1;
  for (let k = 2; k <= Math.round(n); k += 1) res *= k;
  return res;
}

/**
 * Évaluateur mathématique récursif multi-variables sûr (sans eval/Function).
 */
export function evalSafeMathVars(expr: string, vars: Record<string, number>): number | null {
  const clean = normalizeMathExprInput(expr, true);
  if (!clean) return null;
  const tokens = tokenizeMathExpr(clean);
  if (!tokens || tokens.length === 0) return null;

  let idx = 0;
  const peek = (): MathToken | undefined => tokens[idx];

  const callFunc = (name: string, args: number[]): number => {
    const a = args[0] ?? Number.NaN;
    const b = args[1];
    switch (name) {
      case 'sin': return Math.sin(a);
      case 'cos': return Math.cos(a);
      case 'tan':
      case 'tg': {
        const c = Math.cos(a);
        return Math.abs(c) < 1e-12 ? Number.NaN : Math.sin(a) / c;
      }
      case 'cot':
      case 'cotan': {
        const s = Math.sin(a);
        return Math.abs(s) < 1e-12 ? Number.NaN : Math.cos(a) / s;
      }
      case 'sec': {
        const c = Math.cos(a);
        return Math.abs(c) < 1e-12 ? Number.NaN : 1 / c;
      }
      case 'csc':
      case 'cosec': {
        const s = Math.sin(a);
        return Math.abs(s) < 1e-12 ? Number.NaN : 1 / s;
      }
      case 'asin':
      case 'arcsin': return Math.asin(a);
      case 'acos':
      case 'arccos': return Math.acos(a);
      case 'atan':
      case 'arctan': return Math.atan(a);
      case 'arccot': return Math.PI / 2 - Math.atan(a);
      case 'sinh':
      case 'sh': return Math.sinh(a);
      case 'cosh':
      case 'ch': return Math.cosh(a);
      case 'tanh':
      case 'th': return Math.tanh(a);
      case 'coth': {
        const shv = Math.sinh(a);
        return Math.abs(shv) < 1e-12 ? Number.NaN : Math.cosh(a) / shv;
      }
      case 'asinh':
      case 'argsh':
      case 'arcsinh': return Math.asinh(a);
      case 'acosh':
      case 'argch':
      case 'arccosh': return Math.acosh(a);
      case 'atanh':
      case 'argth':
      case 'arctanh': return Math.atanh(a);
      case 'sqrt':
      case 'rac': return a < 0 ? Number.NaN : Math.sqrt(a);
      case 'cbrt': return Math.cbrt(a);
      case 'abs': return Math.abs(a);
      case 'ln': return a <= 0 ? Number.NaN : Math.log(a);
      case 'lg':
      case 'log10': return a <= 0 ? Number.NaN : Math.log10(a);
      case 'log2': return a <= 0 ? Number.NaN : Math.log2(a);
      case 'log':
        if (b !== undefined) {
          return a <= 0 || b <= 0 || Math.abs(b - 1) < 1e-12 ? Number.NaN : Math.log(a) / Math.log(b);
        }
        return a <= 0 ? Number.NaN : Math.log10(a);
      case 'exp': return Math.exp(a);
      case 'floor':
      case 'ent': return Math.floor(a);
      case 'ceil': return Math.ceil(a);
      case 'round': return Math.round(a);
      case 'trunc': return Math.trunc(a);
      case 'frac': return a - Math.floor(a);
      case 'sign':
      case 'sgn': return Math.sign(a);
      case 'step':
      case 'heaviside': return a >= 0 ? 1 : 0;
      case 'min': return args.length > 0 ? Math.min(...args) : Number.NaN;
      case 'max': return args.length > 0 ? Math.max(...args) : Number.NaN;
      case 'pow': return b !== undefined ? Math.pow(a, b) : Number.NaN;
      case 'fact': return evalFact(a);
      default: return Number.NaN;
    }
  };

  const parsePrimary = (): number => {
    const tk = peek();
    if (!tk) return Number.NaN;
    if (tk.kind === 'lparen') {
      idx += 1;
      const v = parseAddSub();
      if (peek()?.kind === 'rparen') idx += 1;
      return v;
    }
    if (tk.kind === 'num') {
      idx += 1;
      return tk.val;
    }
    if (tk.kind === 'id') {
      const id = tk.val;
      idx += 1;
      if (peek()?.kind === 'lparen') {
        idx += 1;
        const args: number[] = [parseAddSub()];
        while (peek()?.kind === 'comma') {
          idx += 1;
          args.push(parseAddSub());
        }
        if (peek()?.kind === 'rparen') idx += 1;
        return callFunc(id, args);
      }
      if (id in vars) return vars[id];
      if (id === 'x' && 'x' in vars) return vars.x;
      if (id === 'pi') return Math.PI;
      if (id === 'e') return Math.E;
      if (id === 'phi') return (1 + Math.sqrt(5)) / 2;
      if (id === 'tau') return 2 * Math.PI;
      return Number.NaN;
    }
    return Number.NaN;
  };

  const parsePostfix = (): number => {
    let v = parsePrimary();
    while (peek()?.kind === 'op' && (peek() as { val: string }).val === '!') {
      idx += 1;
      v = evalFact(v);
    }
    return v;
  };

  // Power binds tighter than unary minus: -x^2 === -(x^2)
  const parsePow = (): number => {
    const base = parsePostfix();
    const tk = peek();
    if (tk?.kind === 'op' && tk.val === '^') {
      idx += 1;
      return Math.pow(base, parseUnary());
    }
    return base;
  };

  const parseUnary = (): number => {
    const tk = peek();
    if (tk?.kind === 'op' && tk.val === '+') {
      idx += 1;
      return parseUnary();
    }
    if (tk?.kind === 'op' && tk.val === '-') {
      idx += 1;
      return -parseUnary();
    }
    return parsePow();
  };

  const parseMulDiv = (): number => {
    let val = parseUnary();
    while (true) {
      const tk = peek();
      if (tk?.kind === 'op' && tk.val === '*') {
        idx += 1;
        val *= parseUnary();
      } else if (tk?.kind === 'op' && tk.val === '/') {
        idx += 1;
        const d = parseUnary();
        val = Math.abs(d) < 1e-14 ? Number.NaN : val / d;
      } else if (tk?.kind === 'op' && tk.val === '%') {
        idx += 1;
        const d = parseUnary();
        val = Math.abs(d) < 1e-14 ? Number.NaN : val % d;
      } else {
        break;
      }
    }
    return val;
  };

  const parseAddSub = (): number => {
    let val = parseMulDiv();
    while (true) {
      const tk = peek();
      if (tk?.kind === 'op' && tk.val === '+') {
        idx += 1;
        val += parseMulDiv();
      } else if (tk?.kind === 'op' && tk.val === '-') {
        idx += 1;
        val -= parseMulDiv();
      } else {
        break;
      }
    }
    return val;
  };

  const res = parseAddSub();
  if (idx < tokens.length || !Number.isFinite(res)) return null;
  return res;
}

/**
 * Évaluateur mathématique mono-variable x sûr (sans eval/Function).
 */
export function evalSafeMathExpression(expr: string, xVal: number): number | null {
  const clean = normalizeMathExprInput(expr, false);
  if (!clean) return null;
  return evalSafeMathVars(clean, { x: xVal });
}

/**
 * Convertit une expression mathématique utilisateur en LaTeX propre pour l'aperçu f(x).
 */
export function mathExprToLatex(expr: string): string {
  const clean = normalizeMathExprInput(expr);
  if (!clean) return 'f(x)';
  const tokens = tokenizeMathExpr(clean);
  if (!tokens || tokens.length === 0) return expr.trim();

  type Node = { prec: number; tex: string };
  let idx = 0;
  const peek = (): MathToken | undefined => tokens[idx];

  const parenIf = (n: Node, minPrec: number): string =>
    n.prec < minPrec ? `\\left(${n.tex}\\right)` : n.tex;

  const latexFunc = (fn: string, args: Node[]): string => {
    const a = args[0]?.tex ?? 'x';
    switch (fn) {
      case 'sqrt':
      case 'rac':
        return `\\sqrt{${a}}`;
      case 'cbrt':
        return `\\sqrt[3]{${a}}`;
      case 'abs':
        return `\\left|${a}\\right|`;
      case 'exp':
        return `e^{${a}}`;
      case 'ln':
        return `\\ln\\left(${a}\\right)`;
      case 'lg':
      case 'log10':
        return `\\log_{10}\\left(${a}\\right)`;
      case 'log2':
        return `\\log_{2}\\left(${a}\\right)`;
      case 'log':
        return args[1]
          ? `\\log_{${args[1].tex}}\\left(${a}\\right)`
          : `\\log\\left(${a}\\right)`;
      case 'sin':
      case 'cos':
      case 'tan':
      case 'cot':
      case 'sec':
      case 'csc':
      case 'arcsin':
      case 'arccos':
      case 'arctan':
      case 'sinh':
      case 'cosh':
      case 'tanh':
      case 'coth':
        return `\\${fn}\\left(${a}\\right)`;
      case 'asin':
        return `\\arcsin\\left(${a}\\right)`;
      case 'acos':
        return `\\arccos\\left(${a}\\right)`;
      case 'atan':
        return `\\arctan\\left(${a}\\right)`;
      case 'tg':
        return `\\tan\\left(${a}\\right)`;
      case 'sh':
        return `\\sinh\\left(${a}\\right)`;
      case 'ch':
        return `\\cosh\\left(${a}\\right)`;
      case 'th':
        return `\\tanh\\left(${a}\\right)`;
      case 'floor':
      case 'ent':
        return `\\lfloor ${a} \\rfloor`;
      case 'ceil':
        return `\\lceil ${a} \\rceil`;
      case 'pow':
        return `{${args[0] ? parenIf(args[0], 4) : 'x'}}^{${args[1]?.tex ?? 'n'}}`;
      default:
        return `\\operatorname{${fn}}\\left(${args.map((x) => x.tex).join(', ')}\\right)`;
    }
  };

  const pPrimary = (): Node => {
    const tk = peek();
    if (!tk) return { prec: 5, tex: '' };
    if (tk.kind === 'lparen') {
      idx += 1;
      const v = pAdd();
      if (peek()?.kind === 'rparen') idx += 1;
      return { prec: v.prec, tex: v.tex, ...(v.prec < 4 ? {} : {}) };
    }
    if (tk.kind === 'num') {
      idx += 1;
      return { prec: 5, tex: tk.raw };
    }
    if (tk.kind === 'id') {
      const id = tk.val;
      const rawName = tk.raw;
      idx += 1;
      if (peek()?.kind === 'lparen') {
        idx += 1;
        const args: Node[] = [pAdd()];
        while (peek()?.kind === 'comma') {
          idx += 1;
          args.push(pAdd());
        }
        if (peek()?.kind === 'rparen') idx += 1;
        return { prec: 5, tex: latexFunc(id, args) };
      }
      if (id === 'pi') return { prec: 5, tex: '\\pi' };
      if (id === 'phi') return { prec: 5, tex: '\\varphi' };
      if (id === 'tau') return { prec: 5, tex: '\\tau' };
      return { prec: 5, tex: rawName };
    }
    return { prec: 5, tex: '' };
  };

  const pPost = (): Node => {
    let cur = pPrimary();
    while (peek()?.kind === 'op' && (peek() as { val: string }).val === '!') {
      idx += 1;
      cur = { prec: 5, tex: `${parenIf(cur, 4)}!` };
    }
    return cur;
  };

  const pPow = (): Node => {
    const base = pPost();
    const tk = peek();
    if (tk?.kind === 'op' && tk.val === '^') {
      idx += 1;
      const exp = pUnary();
      return { prec: 4, tex: `{${parenIf(base, 4)}}^{${exp.tex}}` };
    }
    return base;
  };

  const pUnary = (): Node => {
    const tk = peek();
    if (tk?.kind === 'op' && tk.val === '+') {
      idx += 1;
      return pUnary();
    }
    if (tk?.kind === 'op' && tk.val === '-') {
      idx += 1;
      const inner = pUnary();
      return { prec: 3, tex: `-${parenIf(inner, 3)}` };
    }
    return pPow();
  };

  const pMul = (): Node => {
    let cur = pUnary();
    while (true) {
      const tk = peek();
      if (tk?.kind === 'op' && tk.val === '*') {
        idx += 1;
        const rhs = pUnary();
        const rhsIsNum = /^\d/.test(rhs.tex);
        const sep = rhsIsNum ? ' \\cdot ' : '';
        cur = { prec: 2, tex: `${parenIf(cur, 2)}${sep}${parenIf(rhs, 2)}` };
      } else if (tk?.kind === 'op' && tk.val === '/') {
        idx += 1;
        const rhs = pUnary();
        cur = { prec: 5, tex: `\\frac{${cur.tex}}{${rhs.tex}}` };
      } else if (tk?.kind === 'op' && tk.val === '%') {
        idx += 1;
        const rhs = pUnary();
        cur = { prec: 2, tex: `${parenIf(cur, 2)} \\bmod ${parenIf(rhs, 2)}` };
      } else {
        break;
      }
    }
    return cur;
  };

  const pAdd = (): Node => {
    let cur = pMul();
    while (true) {
      const tk = peek();
      if (tk?.kind === 'op' && tk.val === '+') {
        idx += 1;
        const rhs = pMul();
        cur = { prec: 1, tex: `${cur.tex} + ${rhs.tex}` };
      } else if (tk?.kind === 'op' && tk.val === '-') {
        idx += 1;
        const rhs = pMul();
        cur = { prec: 1, tex: `${cur.tex} - ${parenIf(rhs, 2)}` };
      } else {
        break;
      }
    }
    return cur;
  };

  const root = pAdd();
  if (idx < tokens.length || !root.tex) return expr.trim();
  return root.tex;
}

export interface VariationSummaryPoint {
  xLabel: string;
  yLabel: string;
  kind: 'zero' | 'pole' | 'corner' | 'bound';
  note: string;
}

export interface AutoVariationResult {
  xLine: string;
  signLine: string;
  fxLine: string;
  normalizedExpr: string;
  formulaLatex: string;
  domainLabel: string;
  parityLabel: 'paire' | 'impaire' | null;
  suggestedPlotCode: string;
  summaryPoints: VariationSummaryPoint[];
}

function formatMathNumLabel(v: number): string {
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '-∞';
  const roundedInt = Math.round(v);
  if (Math.abs(v - roundedInt) < 1e-3) return String(roundedInt === 0 ? 0 : roundedInt);
  if (Math.abs(v - Math.E) < 0.018) return 'e';
  if (Math.abs(v + Math.E) < 0.018) return '-e';
  const piRatio = v / Math.PI;
  const piHalf = Math.round(piRatio * 2);
  if (piHalf !== 0 && Math.abs(piRatio * 2 - piHalf) < 0.015) {
    if (piHalf === 2) return 'π';
    if (piHalf === -2) return '-π';
    if (piHalf === 1) return 'π/2';
    if (piHalf === -1) return '-π/2';
    return `${piHalf}π/2`;
  }
  const fixed = Number(v.toFixed(2));
  return String(fixed === 0 ? 0 : fixed);
}

/**
 * Calcule automatiquement les bornes, zéros de dérivée, pôles (||), points anguleux,
 * trous de domaine (///), signes de f'(x), variations (↘ / ↗), domaine Df, parité et aperçu LaTeX.
 */
export function analyzeFunctionVariation(
  expr: string,
  xminRaw = '-∞',
  xmaxRaw = '+∞',
): AutoVariationResult | null {
  const cleanExpr = normalizeMathExprInput(expr);
  if (!cleanExpr) return null;

  const minTrim = xminRaw.trim();
  const maxTrim = xmaxRaw.trim();
  const isInfMin = /^(-?inf|-?∞)$/i.test(minTrim) || minTrim === '';
  const isInfMax = /^(\+?inf|\+?∞)$/i.test(maxTrim) || maxTrim === '';
  const numMin = !isInfMin ? evalSafeMathExpression(minTrim, 0) : null;
  const numMax = !isInfMax ? evalSafeMathExpression(maxTrim, 0) : null;
  if (!isInfMin && numMin === null) return null;
  if (!isInfMax && numMax === null) return null;

  const sampleLo = numMin ?? -8;
  const sampleHi = numMax ?? 8;
  if (sampleHi <= sampleLo) return null;

  const f = (x: number): number | null => evalSafeMathExpression(cleanExpr, x);
  const df = (x: number): number | null => {
    const h = 1e-4;
    const f1 = f(x + h);
    const f0 = f(x - h);
    if (f1 === null || f0 === null) return null;
    const d = (f1 - f0) / (2 * h);
    return Number.isFinite(d) ? d : null;
  };

  const steps = 900;
  const xsSample: number[] = [];
  const ysSample: Array<number | null> = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = sampleLo + (i / steps) * (sampleHi - sampleLo);
    xsSample.push(x);
    ysSample.push(f(x));
  }
  const finiteCount = ysSample.filter((v) => v !== null).length;
  if (finiteCount < 4) return null;

  const firstValidIdx = ysSample.findIndex((v) => v !== null);
  let lastValidIdx = ysSample.length - 1;
  while (lastValidIdx > 0 && ysSample[lastValidIdx] === null) lastValidIdx -= 1;

  const snapCrit = (raw: number): number => {
    const ri = Math.round(raw);
    if (Math.abs(raw - ri) < 0.025) return ri === 0 ? 0 : ri;
    const half = Math.round(raw * 2) / 2;
    if (Math.abs(raw - half) < 0.02) return half === 0 ? 0 : half;
    if (Math.abs(raw - Math.E) < 0.02) return Math.E;
    if (Math.abs(raw + Math.E) < 0.02) return -Math.E;
    const piK = Math.round((raw / Math.PI) * 2) * (Math.PI / 2);
    if (Math.abs(raw - piK) < 0.025) return piK;
    const v = Number(raw.toFixed(2));
    return v === 0 ? 0 : v;
  };

  const refineBoundary = (a: number, b: number, aValid: boolean): number => {
    let lo = a;
    let hi = b;
    for (let it = 0; it < 20; it += 1) {
      const mid = (lo + hi) / 2;
      const midValid = f(mid) !== null;
      if (midValid === aValid) lo = mid;
      else hi = mid;
    }
    return snapCrit((lo + hi) / 2);
  };

  const refinePole = (a: number, b: number): number => {
    let lo = a;
    let hi = b;
    const fa = f(lo);
    for (let it = 0; it < 20; it += 1) {
      const mid = (lo + hi) / 2;
      const fm = f(mid);
      if (fm === null) {
        return snapCrit(mid);
      }
      if (fa !== null && ((fa > 0 && fm > 0) || (fa < 0 && fm < 0))) lo = mid;
      else hi = mid;
    }
    return snapCrit((lo + hi) / 2);
  };

  type CritEvent =
    | { x: number; kind: 'zero' | 'pole' | 'corner' }
    | { x: number; xEnd: number; kind: 'gap' };

  const rawEvents: CritEvent[] = [];
  const stepDx = (sampleHi - sampleLo) / steps;

  let i = firstValidIdx;
  while (i < lastValidIdx) {
    const y0 = ysSample[i];
    const y1 = ysSample[i + 1];
    const x0 = xsSample[i];
    const x1 = xsSample[i + 1];

    // Contiguous domain null run (either an isolated pole or an undefined gap interval)
    if (y0 === null || y1 === null) {
      let runStart = y0 === null ? i : i + 1;
      let runEnd = runStart;
      while (runEnd + 1 <= lastValidIdx && ysSample[runEnd + 1] === null) {
        runEnd += 1;
      }
      const gapWidth = xsSample[Math.min(lastValidIdx, runEnd + 1)] - xsSample[Math.max(firstValidIdx, runStart - 1)];
      if (gapWidth <= stepDx * 3.5) {
        const pole = snapCrit(
          (xsSample[Math.max(firstValidIdx, runStart - 1)] + xsSample[Math.min(lastValidIdx, runEnd + 1)]) / 2,
        );
        if (!rawEvents.some((e) => Math.abs(e.x - pole) < 0.08)) {
          rawEvents.push({ x: pole, kind: 'pole' });
        }
      } else {
        const leftBound = refineBoundary(xsSample[runStart - 1], xsSample[runStart], true);
        const rightBound = refineBoundary(xsSample[runEnd], xsSample[runEnd + 1], false);
        if (rightBound - leftBound > 0.08) {
          rawEvents.push({ x: leftBound, xEnd: rightBound, kind: 'gap' });
        } else {
          const pole = snapCrit((leftBound + rightBound) / 2);
          if (!rawEvents.some((e) => Math.abs(e.x - pole) < 0.08)) {
            rawEvents.push({ x: pole, kind: 'pole' });
          }
        }
      }
      i = runEnd + 1;
      continue;
    }

    // Detect sharp pole where adjacent samples straddle a vertical asymptote
    if (Math.abs(y1 - y0) > 40 && (y0 * y1 < 0 || Math.abs(y0) > 25 || Math.abs(y1) > 25)) {
      const pole = refinePole(x0, x1);
      if (!rawEvents.some((e) => Math.abs(e.x - pole) < 0.08)) {
        rawEvents.push({ x: pole, kind: 'pole' });
      }
      i += 1;
      continue;
    }

    const d0 = df(x0);
    const d1 = df(x1);
    if (d0 !== null && d1 !== null) {
      if (Math.abs(d0) < 1e-3 && i > firstValidIdx) {
        const root = snapCrit(x0);
        if (!rawEvents.some((e) => Math.abs(e.x - root) < 0.08)) {
          rawEvents.push({ x: root, kind: 'zero' });
        }
      } else if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) {
        let a = x0;
        let b = x1;
        let da = d0;
        for (let iter = 0; iter < 18; iter += 1) {
          const mid = (a + b) / 2;
          const dm = df(mid);
          if (dm === null) break;
          if ((da > 0 && dm > 0) || (da < 0 && dm < 0)) {
            a = mid;
            da = dm;
          } else {
            b = mid;
          }
        }
        const cand = snapCrit((a + b) / 2);
        const fLeft = f(cand - 2e-4);
        const fRight = f(cand + 2e-4);
        const fCheck = f(cand);
        const dLeft = df(cand - 1e-3);
        const dRight = df(cand + 1e-3);
        const looksLikePole =
          fCheck === null ||
          fLeft === null ||
          fRight === null ||
          Math.abs(fCheck) > 200 ||
          Math.abs(fRight - fLeft) > 30;
        const looksLikeCorner =
          !looksLikePole &&
          dLeft !== null &&
          dRight !== null &&
          Math.abs(dLeft - dRight) > 0.35 &&
          (Math.abs(dLeft) > 0.15 || Math.abs(dRight) > 0.15);

        if (!rawEvents.some((e) => Math.abs(e.x - cand) < 0.08)) {
          rawEvents.push({
            x: cand,
            kind: looksLikePole ? 'pole' : looksLikeCorner ? 'corner' : 'zero',
          });
        }
      }
    }
    i += 1;
  }

  rawEvents.sort((a, b) => a.x - b.x);

  const effLo = firstValidIdx > 2 ? refineBoundary(xsSample[firstValidIdx - 1], xsSample[firstValidIdx], false) : numMin;
  const effHi = lastValidIdx < steps - 2 ? refineBoundary(xsSample[lastValidIdx], xsSample[lastValidIdx + 1], true) : numMax;
  const loNum = effLo ?? sampleLo;
  const hiNum = effHi ?? sampleHi;

  const filteredEvents = rawEvents
    .filter((ev) => ev.x > loNum + 0.06 && (ev.kind === 'gap' ? ev.xEnd : ev.x) < hiNum - 0.06)
    .slice(0, 6);

  // Build nodes (expanding gap into 2 boundary x-points with an undefined interval between them)
  interface TableNode {
    xCoord: number;
    label: string;
    role: 'leftEnd' | 'rightEnd' | 'zero' | 'pole' | 'corner' | 'gapStart' | 'gapEnd';
  }
  const nodes: TableNode[] = [
    { xCoord: loNum, label: effLo !== null ? formatMathNumLabel(effLo) : '-∞', role: 'leftEnd' },
  ];
  for (const ev of filteredEvents) {
    if (ev.kind === 'gap') {
      nodes.push({ xCoord: ev.x, label: formatMathNumLabel(ev.x), role: 'gapStart' });
      nodes.push({ xCoord: ev.xEnd, label: formatMathNumLabel(ev.xEnd), role: 'gapEnd' });
    } else {
      nodes.push({ xCoord: ev.x, label: formatMathNumLabel(ev.x), role: ev.kind });
    }
  }
  nodes.push({
    xCoord: hiNum,
    label: effHi !== null ? formatMathNumLabel(effHi) : '+∞',
    role: 'rightEnd',
  });

  const signTokens: string[] = [];
  const intervalDirs: Array<'↗' | '↘' | '///'> = [];

  for (let idxNode = 0; idxNode < nodes.length - 1; idxNode += 1) {
    const nCur = nodes[idxNode];
    const nNext = nodes[idxNode + 1];
    if (nCur.role === 'gapStart' && nNext.role === 'gapEnd') {
      signTokens.push('///');
      intervalDirs.push('///');
    } else {
      const mid = (nCur.xCoord + nNext.xCoord) / 2;
      const dMid = df(mid);
      const sign = dMid !== null && dMid < 0 ? '-' : '+';
      signTokens.push(sign);
      intervalDirs.push(sign === '+' ? '↗' : '↘');
    }
    if (idxNode < nodes.length - 2) {
      const nextRole = nNext.role;
      if (nextRole === 'pole' || nextRole === 'corner') signTokens.push('||');
      else if (nextRole === 'zero') signTokens.push('0');
      else signTokens.push('|');
    }
  }

  const estimateAsymptoticEnd = (side: 'left' | 'right', dir: '↗' | '↘'): string => {
    const xNear = side === 'left' ? -120 : 120;
    const xFar = side === 'left' ? -450 : 450;
    const yNear = f(xNear);
    const yFar = f(xFar);
    if (yNear !== null && yFar !== null && Math.abs(yFar - yNear) < 0.04 && Math.abs(yFar) < 50) {
      return Math.abs(yFar) < 0.025 ? '0' : formatMathNumLabel(yFar);
    }
    if (side === 'left') {
      return dir === '↘' ? '+∞' : '-∞';
    }
    return dir === '↗' ? '+∞' : '-∞';
  };

  const estimateOneSidedLimit = (x0: number, side: 'left' | 'right', fallbackDir: '↗' | '↘'): string => {
    const dSign = side === 'left' ? -1 : 1;
    const yA = f(x0 + dSign * 1e-3);
    const yB = f(x0 + dSign * 5e-5);
    if (yA !== null && yB !== null) {
      if (Math.abs(yB) > 40 || Math.abs(yB) > Math.abs(yA) * 3 + 5) {
        return yB >= 0 ? '+∞' : '-∞';
      }
      if (Math.abs(yB - yA) < 0.5 && Math.abs(yB) < 60) {
        return formatMathNumLabel(yB);
      }
    }
    if (side === 'left') return fallbackDir === '↗' ? '+∞' : '-∞';
    return fallbackDir === '↘' ? '+∞' : '-∞';
  };

  const summaryPoints: VariationSummaryPoint[] = [];
  const fxTokens: string[] = [];

  for (let idxNode = 0; idxNode < nodes.length; idxNode += 1) {
    const nd = nodes[idxNode];
    let valLabel = '?';
    if (nd.role === 'leftEnd') {
      const nextDir = intervalDirs[0] === '↘' ? '↘' : '↗';
      if (effLo === null) {
        valLabel = estimateAsymptoticEnd('left', nextDir);
      } else {
        const exactLo = f(effLo);
        if (exactLo !== null && Math.abs(exactLo) < 200) {
          valLabel = formatMathNumLabel(exactLo);
        } else {
          valLabel = estimateOneSidedLimit(effLo, 'right', nextDir);
        }
      }
      summaryPoints.push({ xLabel: nd.label, yLabel: valLabel, kind: 'bound', note: `Borne gauche f(${nd.label})` });
    } else if (nd.role === 'rightEnd') {
      const prevDir = intervalDirs[intervalDirs.length - 1] === '↘' ? '↘' : '↗';
      if (effHi === null) {
        valLabel = estimateAsymptoticEnd('right', prevDir);
      } else {
        const exactHi = f(effHi);
        if (exactHi !== null && Math.abs(exactHi) < 200) {
          valLabel = formatMathNumLabel(exactHi);
        } else {
          valLabel = estimateOneSidedLimit(effHi, 'left', prevDir);
        }
      }
      summaryPoints.push({ xLabel: nd.label, yLabel: valLabel, kind: 'bound', note: `Borne droite f(${nd.label})` });
    } else if (nd.role === 'pole') {
      const leftDir = intervalDirs[idxNode - 1] === '↘' ? '↘' : '↗';
      const rightDir = intervalDirs[idxNode] === '↘' ? '↘' : '↗';
      const lLim = estimateOneSidedLimit(nd.xCoord, 'left', leftDir);
      const rLim = estimateOneSidedLimit(nd.xCoord, 'right', rightDir);
      valLabel = `${lLim}||${rLim}`;
      summaryPoints.push({ xLabel: nd.label, yLabel: valLabel, kind: 'pole', note: `Valeur interdite x = ${nd.label}` });
    } else if (nd.role === 'gapStart') {
      const exact = f(nd.xCoord);
      const prevDir = intervalDirs[idxNode - 1] === '↘' ? '↘' : '↗';
      valLabel = exact !== null && Math.abs(exact) < 200 ? formatMathNumLabel(exact) : estimateOneSidedLimit(nd.xCoord, 'left', prevDir);
    } else if (nd.role === 'gapEnd') {
      const exact = f(nd.xCoord);
      const nextDir = intervalDirs[idxNode] === '↘' ? '↘' : '↗';
      valLabel = exact !== null && Math.abs(exact) < 200 ? formatMathNumLabel(exact) : estimateOneSidedLimit(nd.xCoord, 'right', nextDir);
    } else {
      const yVal = f(nd.xCoord);
      valLabel = yVal !== null ? formatMathNumLabel(yVal) : '?';
      summaryPoints.push({
        xLabel: nd.label,
        yLabel: valLabel,
        kind: nd.role === 'corner' ? 'corner' : 'zero',
        note: nd.role === 'corner' ? `Point anguleux (${nd.label} ; ${valLabel})` : `Extremum f(${nd.label}) = ${valLabel}`,
      });
    }

    fxTokens.push(valLabel);
    if (idxNode < intervalDirs.length) {
      fxTokens.push(intervalDirs[idxNode]);
    }
  }

  // Domain label computation
  const polesOnly = filteredEvents.filter((e) => e.kind === 'pole').map((e) => formatMathNumLabel(e.x));
  const gapsOnly = filteredEvents.filter((e): e is { x: number; xEnd: number; kind: 'gap' } => e.kind === 'gap');
  let domainLabel = '';
  if (gapsOnly.length > 0) {
    const segs: string[] = [];
    let curLoStr = effLo !== null ? `${f(effLo) !== null ? '[' : ']'}${formatMathNumLabel(effLo)}` : ']-∞';
    for (const g of gapsOnly) {
      const gL = formatMathNumLabel(g.x);
      const gR = formatMathNumLabel(g.xEnd);
      segs.push(`${curLoStr}, ${gL}${f(g.x) !== null ? ']' : '['}`);
      curLoStr = `${f(g.xEnd) !== null ? '[' : ']'}${gR}`;
    }
    const endStr = effHi !== null ? `${formatMathNumLabel(effHi)}${f(effHi) !== null ? ']' : '['}` : '+∞[';
    segs.push(`${curLoStr}, ${endStr}`);
    domainLabel = segs.join(' ∪ ');
  } else if (effLo === null && effHi === null) {
    domainLabel = polesOnly.length > 0 ? `ℝ \\ {${polesOnly.join(', ')}}` : 'ℝ';
  } else {
    const lBracket = effLo !== null ? (f(effLo) !== null ? '[' : ']') : ']';
    const rBracket = effHi !== null ? (f(effHi) !== null ? ']' : '[') : '[';
    const baseDom = `${lBracket}${effLo !== null ? formatMathNumLabel(effLo) : '-∞'}, ${effHi !== null ? formatMathNumLabel(effHi) : '+∞'}${rBracket}`;
    domainLabel = polesOnly.length > 0 ? `${baseDom} \\ {${polesOnly.join(', ')}}` : baseDom;
  }

  // Detect parity on symmetric probe points
  let parityLabel: 'paire' | 'impaire' | null = null;
  if (effLo === null && effHi === null) {
    const testXs = [0.43, 1.17, 2.31, 3.79];
    let evenOk = true;
    let oddOk = true;
    let tested = 0;
    for (const tx of testXs) {
      const yp = f(tx);
      const ym = f(-tx);
      if (yp === null && ym === null) continue;
      if (yp === null || ym === null) {
        evenOk = false;
        oddOk = false;
        break;
      }
      tested += 1;
      if (Math.abs(yp - ym) > 1e-4) evenOk = false;
      if (Math.abs(yp + ym) > 1e-4) oddOk = false;
    }
    if (tested >= 2) {
      if (evenOk) parityLabel = 'paire';
      else if (oddOk) parityLabel = 'impaire';
    }
  }

  const plotMin = Math.max(-25, loNum);
  const plotMax = Math.min(25, hiNum);
  const suggestedPlotCode = `xmin=${Number(plotMin.toFixed(2))}\nxmax=${Number(plotMax.toFixed(2))}\n${cleanExpr}`;

  return {
    xLine: nodes.map((n) => n.label).join(', '),
    signLine: signTokens.join(', '),
    fxLine: fxTokens.join(', '),
    normalizedExpr: cleanExpr,
    formulaLatex: mathExprToLatex(cleanExpr),
    domainLabel,
    parityLabel,
    suggestedPlotCode,
    summaryPoints,
  };
}

export function stripMarkdownForSpeech(title: string, md: string): string[] {
  const withoutCode = md
    .replace(/```[\s\S]*?```/g, ' Bloc de code. ')
    .replace(/~~~[\s\S]*?~~~/g, ' Bloc de code. ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/!\[\[[^\]]+\]\]/g, ' ')
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, 'Tâche : ')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*>\s*(?:\[![^\]]+\])?\s*/gm, '')
    .replace(/[*_`~=]{1,3}/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const full = `${title ? `${title}. ` : ''}${withoutCode}`.trim();
  if (!full) return [];
  return full
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export interface MermaidTemplateItem {
  id: string;
  label: string;
  desc: string;
  code: string;
}

export const MERMAID_TEMPLATES: MermaidTemplateItem[] = [
  {
    id: 'flowchart_branch',
    label: 'Flowchart conditionnel',
    desc: 'Branches Oui/Non et sous-étapes',
    code: `flowchart TD
  A([Début]) --> B{Condition valide ?}
  B -->|Oui| C[Exécuter action]
  B -->|Non| D[Journaliser erreur]
  C --> E([Terminé])
  D --> E`,
  },
  {
    id: 'sequence_api',
    label: 'Diagramme de séquence',
    desc: 'Appels Client → API → BDD',
    code: `sequenceDiagram
  participant C as Client
  participant API as Serveur API
  participant DB as Base SQL
  C->>API: POST /login
  API->>DB: SELECT * FROM users
  DB-->>API: Utilisateur valide
  API-->>C: 200 OK (Token)`,
  },
  {
    id: 'er_sql',
    label: 'Diagramme ER (BDD SQL)',
    desc: 'Entités & relations 1..N',
    code: `erDiagram
  CLIENT ||--o{ COMMANDE : passe
  COMMANDE ||--|{ LIGNE : contient
  PRODUIT ||--o{ LIGNE : reference`,
  },
  {
    id: 'state_machine',
    label: 'Machine à états',
    desc: 'États et transitions',
    code: `stateDiagram-v2
  [*] --> Brouillon
  Brouillon --> EnRevision : Soumettre
  EnRevision --> Publie : Valider
  EnRevision --> Brouillon : Corriger
  Publie --> [*]`,
  },
  {
    id: 'gantt_plan',
    label: 'Planning Gantt',
    desc: 'Phases & dates projet',
    code: `gantt
  title Feuille de route
  dateFormat  YYYY-MM-DD
  section Analyse
  Cahier des charges :a1, 2026-01-01, 5d
  section Développement
  Module Core        :a2, after a1, 8d
  Tests & Déploiement:a3, after a2, 4d`,
  },
  {
    id: 'mindmap',
    label: 'Carte mentale (Mindmap)',
    desc: 'Idées hiérarchiques',
    code: `mindmap
  root((Projet))
    Architecture
      Frontend React
      Backend Rust
    Fonctionnalités
      Notes Markdown
      Graphe Wiki`,
  },
  {
    id: 'med_diag_tree',
    label: 'Arbre diagnostique clinique',
    desc: 'Orientation clinique & examens',
    code: `flowchart TD
  S([Symptôme d'appel : Douleur thoracique]) --> ECG[ECG 12 dérivations + Constantes]
  ECG --> SUS{Sus-décalage ST ou Signes de gravité ?}
  SUS -->|Oui| SCA[SCA ST+ / Urgence vitale → Coronarographie]
  SUS -->|Non| T[Troponine HS + D-dimères / Angioscanner selon Wells]
  T --> D1{Troponine + ?}
  D1 -->|Oui| NSTEMI[SCA non ST+ / Myocardite]
  D1 -->|Non| D2[Rechercher EP, Péricardite, Dissection, RGO]`,
  },
  {
    id: 'med_sauv',
    label: "Conduite à tenir d'urgence (SAUV)",
    desc: 'Stabilisation ABCDE & orientation',
    code: `flowchart LR
  A[A : Voies aériennes] --> B[B : Ventilation / SpO2]
  B --> C[C : Hémodynamique / VVP ×2]
  C --> D[D : Neurologie GCS / Dextro]
  D --> E[E : Examen complet / T°]
  E --> F{Détresse vitale ?}
  F -->|Oui| R[Réanimation / Appel senior]
  F -->|Non| O[Bilan ciblé & Surveillance]`,
  },
  {
    id: 'med_therapy',
    label: 'Algorithme thérapeutique',
    desc: 'Paliers & réévaluation clinique',
    code: `flowchart TD
  P1[1re intention : Mesures hygiéno-diététiques + Monothérapie] --> R1{Objectif atteint à S4 ?}
  R1 -->|Oui| M[Poursuivre & Surveillance trimestrielle]
  R1 -->|Non| P2[2e intention : Bithérapie synergique]
  P2 --> R2{Tolérance & Efficacité ?}
  R2 -->|Non| P3[Avis spécialisé / Trithérapie]
  R2 -->|Oui| M`,
  },
];

export const BIC_SHORT_COLOR_TO_HEX: Record<string, string> = {
  r: '#dc2626',
  b: '#2563eb',
  v: '#16a34a',
  p: '#9333ea',
  o: '#ea580c',
};

export const HEX_TO_BIC_SHORT_COLOR: Record<string, string> = {
  '#dc2626': 'r',
  '#2563eb': 'b',
  '#16a34a': 'v',
  '#9333ea': 'p',
  '#ea580c': 'o',
};

export function normalizeBicHex(rawHex: string): string {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawHex.trim())
    ? rawHex.trim().toLowerCase()
    : '#dc2626';
}

export function resolveColorCodeToHex(code: string): string | null {
  const lower = code.trim().toLowerCase();
  if (BIC_SHORT_COLOR_TO_HEX[lower]) return BIC_SHORT_COLOR_TO_HEX[lower];
  if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(lower)) return lower;
  return null;
}

export function formatShortColorOpenTag(rawHex: string): string {
  const hex = normalizeBicHex(rawHex);
  return `{${HEX_TO_BIC_SHORT_COLOR[hex] ?? hex}:`;
}

export function wrapColorMarkdownToken(inner: string, rawHex: string): {
  wrapped: string;
  openLen: number;
  closeLen: number;
} {
  const hex = normalizeBicHex(rawHex);
  if (!inner.includes('{') && !inner.includes('}') && !inner.includes('\n')) {
    const open = formatShortColorOpenTag(hex);
    return { wrapped: `${open}${inner}}`, openLen: open.length, closeLen: 1 };
  }
  const open = `[color:${hex}]`;
  const close = '[/color]';
  return { wrapped: `${open}${inner}${close}`, openLen: open.length, closeLen: close.length };
}

export function hasInlineColorSyntax(text: string): boolean {
  return /\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]|\{(?:[rbvpo]|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):/i.test(
    text,
  );
}

export type ColorBackdropSegment =
  | { kind: 'text'; text: string }
  | { kind: 'marker'; text: string }
  | { kind: 'colored'; text: string; color: string };

/** Splits a single Markdown editor line into segments whose text concatenates identically to `line`. */
export function tokenizeColorBackdropSegments(line: string): ColorBackdropSegment[] {
  if (!line) return [];
  const re =
    /(\[color:(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\])([^\n]*?)(\[\/color\])|(\{(r|b|v|p|o|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):)([^\n{}]*?)(\})/gi;
  const out: ColorBackdropSegment[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > lastIdx) {
      out.push({ kind: 'text', text: line.slice(lastIdx, m.index) });
    }
    if (m[1] !== undefined) {
      out.push({ kind: 'marker', text: m[1] });
      if (m[3]) out.push({ kind: 'colored', text: m[3], color: m[2].toLowerCase() });
      out.push({ kind: 'marker', text: m[4] });
    } else if (m[5] !== undefined) {
      const resolved = resolveColorCodeToHex(m[6]) ?? '#dc2626';
      out.push({ kind: 'marker', text: m[5] });
      if (m[7]) out.push({ kind: 'colored', text: m[7], color: resolved });
      out.push({ kind: 'marker', text: m[8] });
    }
    lastIdx = re.lastIndex;
  }
  if (lastIdx < line.length) {
    out.push({ kind: 'text', text: line.slice(lastIdx) });
  }
  return out;
}

export function findEnclosingColorSpan(
  content: string,
  offset: number,
): {
  kind: 'short' | 'legacy';
  hex: string;
  openStart: number;
  contentStart: number;
  contentEnd: number;
  closeEnd: number;
} | null {
  const shortRe = /\{(r|b|v|p|o|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):([^\n{}]*)\}/gi;
  let sm: RegExpExecArray | null;
  while ((sm = shortRe.exec(content)) !== null) {
    const openStart = sm.index;
    const contentStart = openStart + sm[1].length + 2; // `{` + code + `:`
    const contentEnd = contentStart + sm[2].length;
    const closeEnd = shortRe.lastIndex;
    if (offset >= contentStart && offset <= contentEnd) {
      return {
        kind: 'short',
        hex: resolveColorCodeToHex(sm[1]) ?? '#dc2626',
        openStart,
        contentStart,
        contentEnd,
        closeEnd,
      };
    }
  }
  const openBefore = content.lastIndexOf('[color:', offset);
  const closeBefore = content.lastIndexOf('[/color]', offset);
  if (openBefore !== -1 && openBefore > closeBefore) {
    const closeTagEnd = content.indexOf(']', openBefore);
    const closeAfter = content.indexOf('[/color]', offset);
    if (closeTagEnd !== -1 && closeAfter !== -1) {
      const tagHex = content.slice(openBefore + 7, closeTagEnd).toLowerCase();
      return {
        kind: 'legacy',
        hex: normalizeBicHex(tagHex),
        openStart: openBefore,
        contentStart: closeTagEnd + 1,
        contentEnd: closeAfter,
        closeEnd: closeAfter + '[/color]'.length,
      };
    }
  }
  return null;
}

const INLINE_COLOR_OPEN_AT_END_RE =
  /(?:\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]|\{(?:[rbvpo]|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):)$/i;
const INLINE_COLOR_CLOSE_AT_START_RE = /^(?:\[\/color\]|\})/i;

function stripInlineColorTags(text: string): string {
  return text
    .replace(/\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]([\s\S]*?)\[\/color\]/gi, '$1')
    .replace(/\{(?:[rbvpo]|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):([^\n{}]*)\}/gi, '$1')
    .replace(/\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]/gi, '')
    .replace(/\[\/color\]/gi, '');
}

export function applyColorToMarkdownRange(
  content: string,
  selStart: number,
  selEnd: number,
  rawHex: string,
): {
  content: string;
  nextStart: number;
  nextEnd: number;
  mode: 'wrapped' | 'word' | 'pen_open';
} {
  const hex = normalizeBicHex(rawHex);

  if (selStart < selEnd) {
    let before = content.slice(0, selStart);
    let after = content.slice(selEnd);
    const inner = stripInlineColorTags(content.slice(selStart, selEnd));
    const mOpenBefore = before.match(INLINE_COLOR_OPEN_AT_END_RE);
    const mCloseAfter = after.match(INLINE_COLOR_CLOSE_AT_START_RE);
    if (mOpenBefore && mCloseAfter) {
      before = before.slice(0, before.length - mOpenBefore[0].length);
      after = after.slice(mCloseAfter[0].length);
    } else {
      const enclosed = findEnclosingColorSpan(content, selStart);
      if (enclosed && selEnd <= enclosed.contentEnd) {
        const leftText = content.slice(enclosed.contentStart, selStart);
        const rightText = content.slice(selEnd, enclosed.contentEnd);
        const prefix = leftText ? wrapColorMarkdownToken(leftText, enclosed.hex).wrapped : '';
        const midTok = wrapColorMarkdownToken(inner, hex);
        const suffix = rightText ? wrapColorMarkdownToken(rightText, enclosed.hex).wrapped : '';
        const head = content.slice(0, enclosed.openStart);
        const tail = content.slice(enclosed.closeEnd);
        const next = `${head}${prefix}${midTok.wrapped}${suffix}${tail}`;
        const ns = head.length + prefix.length + midTok.openLen;
        return { content: next, nextStart: ns, nextEnd: ns + inner.length, mode: 'wrapped' };
      }
    }
    const tok = wrapColorMarkdownToken(inner, hex);
    const next = `${before}${tok.wrapped}${after}`;
    const ns = before.length + tok.openLen;
    return { content: next, nextStart: ns, nextEnd: ns + inner.length, mode: 'wrapped' };
  }

  const wordRange = findWordAtOffset(content, selStart);
  if (wordRange && wordRange.start < selStart && selStart < wordRange.end) {
    let before = content.slice(0, wordRange.start);
    const wordText = content.slice(wordRange.start, wordRange.end);
    let after = content.slice(wordRange.end);
    const mOpenBefore = before.match(INLINE_COLOR_OPEN_AT_END_RE);
    const mCloseAfter = after.match(INLINE_COLOR_CLOSE_AT_START_RE);
    if (mOpenBefore && mCloseAfter) {
      before = before.slice(0, before.length - mOpenBefore[0].length);
      after = after.slice(mCloseAfter[0].length);
    }
    const tok = wrapColorMarkdownToken(wordText, hex);
    const next = `${before}${tok.wrapped}${after}`;
    const ns = before.length + tok.openLen;
    return { content: next, nextStart: ns, nextEnd: ns + wordText.length, mode: 'word' };
  }

  const before = content.slice(0, selStart);
  const after = content.slice(selStart);
  const openTag = formatShortColorOpenTag(hex);
  const closeTag = '}';
  const next = `${before}${openTag}${closeTag}${after}`;
  const caret = before.length + openTag.length;
  return { content: next, nextStart: caret, nextEnd: caret, mode: 'pen_open' };
}

export function pruneEmptyColorTags(text: string): string {
  return text.replace(
    /\{(?:[rbvpo]|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):\}|\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]\[\/color\]/gi,
    '',
  );
}

function escapeClipboardHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Extracts colored Markdown, stripped plain text (for external apps), and colored HTML
 * for a selection range `[from, to]`, expanding partial slices of `{r:...}` / `[color:#...]`.
 */
export function extractSelectionColorPayload(
  docText: string,
  from: number,
  to: number,
): { markdown: string; plain: string; html: string } {
  const a = Math.max(0, Math.min(docText.length, from));
  const b = Math.max(a, Math.min(docText.length, to));
  if (a === b) return { markdown: '', plain: '', html: '' };

  let rawSlice = docText.slice(a, b);
  const leftSpan = findEnclosingColorSpan(docText, a);
  if (leftSpan && a >= leftSpan.contentStart && b <= leftSpan.contentEnd) {
    const wrapped = wrapColorMarkdownToken(rawSlice, leftSpan.hex).wrapped;
    return {
      markdown: wrapped,
      plain: rawSlice,
      html: `<span data-bic-color="${leftSpan.hex}" style="color:${leftSpan.hex}">${escapeClipboardHtml(rawSlice)}</span>`,
    };
  }
  const rightSpan = findEnclosingColorSpan(docText, b);
  const hasLeftCut =
    Boolean(leftSpan && a >= leftSpan.contentStart && a < leftSpan.contentEnd && b >= leftSpan.closeEnd);
  const hasRightCut =
    Boolean(rightSpan && b > rightSpan.contentStart && b <= rightSpan.contentEnd && a <= rightSpan.openStart);
  if (hasLeftCut && leftSpan) {
    const headText = docText.slice(a, leftSpan.contentEnd);
    const midEnd = hasRightCut && rightSpan ? rightSpan.openStart : b;
    const mid = docText.slice(leftSpan.closeEnd, midEnd);
    const tail =
      hasRightCut && rightSpan
        ? wrapColorMarkdownToken(docText.slice(rightSpan.contentStart, b), rightSpan.hex).wrapped
        : '';
    rawSlice = `${wrapColorMarkdownToken(headText, leftSpan.hex).wrapped}${mid}${tail}`;
  } else if (hasRightCut && rightSpan) {
    const before = docText.slice(a, rightSpan.openStart);
    const tailText = docText.slice(rightSpan.contentStart, b);
    rawSlice = `${before}${wrapColorMarkdownToken(tailText, rightSpan.hex).wrapped}`;
  }

  // Normalize any trailing/unclosed edges and build plain + html across lines
  const lines = rawSlice.split('\n');
  const mdOutLines: string[] = [];
  const plainOutLines: string[] = [];
  const htmlOutLines: string[] = [];
  for (const ln of lines) {
    const segs = tokenizeColorBackdropSegments(ln);
    let mdLn = '';
    let plLn = '';
    let htLn = '';
    for (const seg of segs) {
      if (seg.kind === 'colored') {
        if (!seg.text) continue;
        mdLn += wrapColorMarkdownToken(seg.text, seg.color).wrapped;
        plLn += seg.text;
        htLn += `<span data-bic-color="${seg.color}" style="color:${seg.color}">${escapeClipboardHtml(seg.text)}</span>`;
      } else if (seg.kind === 'text') {
        mdLn += seg.text;
        plLn += seg.text;
        htLn += escapeClipboardHtml(seg.text);
      }
    }
    mdOutLines.push(mdLn);
    plainOutLines.push(plLn);
    htmlOutLines.push(htLn || '<br>');
  }

  return {
    markdown: mdOutLines.join('\n'),
    plain: plainOutLines.join('\n'),
    html: htmlOutLines.length > 1 ? htmlOutLines.map((h) => `<div>${h}</div>`).join('') : htmlOutLines[0] || '',
  };
}

/**
 * Converts HTML copied from Note-Book's Result / Direct Editor (containing `data-color-hex`
 * or `data-bic-color`) back into short `{r:...}` / `{#hex:...}` Markdown.
 */
export function htmlClipboardToColoredMarkdown(html: string): string | null {
  if (!html || (!html.includes('data-color-hex') && !html.includes('data-bic-color'))) {
    return null;
  }
  if (typeof DOMParser === 'undefined') return null;
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const walk = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') return '\n';
      const inner = Array.from(el.childNodes).map(walk).join('');
      const hexAttr = el.getAttribute('data-color-hex') || el.getAttribute('data-bic-color');
      if (hexAttr && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/i.test(hexAttr.trim())) {
        return inner ? wrapColorMarkdownToken(inner, hexAttr.trim()).wrapped : '';
      }
      if (tag === 'p' || tag === 'div' || tag === 'li') {
        return inner ? `${inner}\n` : '';
      }
      return inner;
    };
    const out = Array.from(doc.body.childNodes).map(walk).join('').replace(/\n+$/, '');
    return out || null;
  } catch {
    return null;
  }
}

export function stripColorInMarkdownRange(
  content: string,
  selStart: number,
  selEnd: number,
): { content: string; nextStart: number; nextEnd: number } {
  if (selStart < selEnd) {
    let before = content.slice(0, selStart);
    let after = content.slice(selEnd);
    const inner = stripInlineColorTags(content.slice(selStart, selEnd));
    const mOpen = before.match(INLINE_COLOR_OPEN_AT_END_RE);
    const mClose = after.match(INLINE_COLOR_CLOSE_AT_START_RE);
    if (mOpen && mClose) {
      before = before.slice(0, before.length - mOpen[0].length);
      after = after.slice(mClose[0].length);
    }
    const next = `${before}${inner}${after}`;
    return { content: next, nextStart: before.length, nextEnd: before.length + inner.length };
  }

  const enclosed = findEnclosingColorSpan(content, selStart);
  if (enclosed) {
    const openLen = enclosed.contentStart - enclosed.openStart;
    const beforeTag = content.slice(0, enclosed.openStart);
    const inner = content.slice(enclosed.contentStart, enclosed.contentEnd);
    const afterTag = content.slice(enclosed.closeEnd);
    const next = `${beforeTag}${inner}${afterTag}`;
    const pos = Math.max(enclosed.openStart, selStart - openLen);
    return { content: next, nextStart: pos, nextEnd: pos };
  }
  return { content, nextStart: selStart, nextEnd: selEnd };
}

export function findEnclosingFontSpan(
  content: string,
  offset: number,
): {
  fontId: string;
  openStart: number;
  contentStart: number;
  contentEnd: number;
  closeEnd: number;
} | null {
  const shortRe = /\{f:([A-Za-z0-9_-]+):([^\n{}]*)\}/gi;
  let sm: RegExpExecArray | null;
  while ((sm = shortRe.exec(content)) !== null) {
    const openStart = sm.index;
    const contentStart = openStart + sm[1].length + 4; // `{f:` + id + `:`
    const contentEnd = contentStart + sm[2].length;
    const closeEnd = shortRe.lastIndex;
    if (offset >= contentStart && offset <= contentEnd) {
      return {
        fontId: sm[1],
        openStart,
        contentStart,
        contentEnd,
        closeEnd,
      };
    }
  }
  const openBefore = content.lastIndexOf('[font:', offset);
  const closeBefore = content.lastIndexOf('[/font]', offset);
  if (openBefore !== -1 && openBefore > closeBefore) {
    const closeTagEnd = content.indexOf(']', openBefore);
    const closeAfter = content.indexOf('[/font]', offset);
    if (closeTagEnd !== -1 && closeAfter !== -1) {
      const fontId = content.slice(openBefore + 6, closeTagEnd).trim();
      return {
        fontId,
        openStart: openBefore,
        contentStart: closeTagEnd + 1,
        contentEnd: closeAfter,
        closeEnd: closeAfter + '[/font]'.length,
      };
    }
  }
  return null;
}

const INLINE_FONT_OPEN_AT_END_RE = /(?:\[font:[A-Za-z0-9_-]+\]|\{f:[A-Za-z0-9_-]+:)$/i;
const INLINE_FONT_CLOSE_AT_START_RE = /^(?:\[\/font\]|\})/i;

function stripInlineFontTags(text: string): string {
  return text
    .replace(/\[font:[A-Za-z0-9_-]+\]([\s\S]*?)\[\/font\]/gi, '$1')
    .replace(/\{f:[A-Za-z0-9_-]+:([^\n{}]*)\}/gi, '$1')
    .replace(/\[font:[A-Za-z0-9_-]+\]/gi, '')
    .replace(/\[\/font\]/gi, '');
}

export function applyFontToMarkdownRange(
  content: string,
  selStart: number,
  selEnd: number,
  fontId: string,
): {
  content: string;
  nextStart: number;
  nextEnd: number;
  mode: 'wrapped' | 'word' | 'open';
} {
  const cleanId = fontId.trim().replace(/[^A-Za-z0-9_-]/g, '');
  if (!cleanId) {
    return { content, nextStart: selStart, nextEnd: selEnd, mode: 'wrapped' };
  }
  const wrapTok = (innerText: string) => {
    const open = `[font:${cleanId}]`;
    const close = '[/font]';
    return { wrapped: `${open}${innerText}${close}`, openLen: open.length };
  };

  if (selStart < selEnd) {
    let before = content.slice(0, selStart);
    let after = content.slice(selEnd);
    const inner = stripInlineFontTags(content.slice(selStart, selEnd));
    const mOpen = before.match(INLINE_FONT_OPEN_AT_END_RE);
    const mClose = after.match(INLINE_FONT_CLOSE_AT_START_RE);
    if (mOpen && mClose) {
      before = before.slice(0, before.length - mOpen[0].length);
      after = after.slice(mClose[0].length);
    } else {
      const enclosed = findEnclosingFontSpan(content, selStart);
      if (enclosed && selEnd <= enclosed.contentEnd) {
        const leftText = content.slice(enclosed.contentStart, selStart);
        const rightText = content.slice(selEnd, enclosed.contentEnd);
        const prefix = leftText ? `[font:${enclosed.fontId}]${leftText}[/font]` : '';
        const midTok = wrapTok(inner);
        const suffix = rightText ? `[font:${enclosed.fontId}]${rightText}[/font]` : '';
        const head = content.slice(0, enclosed.openStart);
        const tail = content.slice(enclosed.closeEnd);
        const next = `${head}${prefix}${midTok.wrapped}${suffix}${tail}`;
        const ns = head.length + prefix.length + midTok.openLen;
        return { content: next, nextStart: ns, nextEnd: ns + inner.length, mode: 'wrapped' };
      }
    }
    const tok = wrapTok(inner);
    const next = `${before}${tok.wrapped}${after}`;
    const ns = before.length + tok.openLen;
    return { content: next, nextStart: ns, nextEnd: ns + inner.length, mode: 'wrapped' };
  }

  const wordRange = findWordAtOffset(content, selStart);
  if (wordRange && wordRange.start < selStart && selStart < wordRange.end) {
    let before = content.slice(0, wordRange.start);
    const wordText = content.slice(wordRange.start, wordRange.end);
    let after = content.slice(wordRange.end);
    const mOpen = before.match(INLINE_FONT_OPEN_AT_END_RE);
    const mClose = after.match(INLINE_FONT_CLOSE_AT_START_RE);
    if (mOpen && mClose) {
      before = before.slice(0, before.length - mOpen[0].length);
      after = after.slice(mClose[0].length);
    }
    const tok = wrapTok(wordText);
    const next = `${before}${tok.wrapped}${after}`;
    const ns = before.length + tok.openLen;
    return { content: next, nextStart: ns, nextEnd: ns + wordText.length, mode: 'word' };
  }

  const openTag = `[font:${cleanId}]`;
  const next = `${content.slice(0, selStart)}${openTag}[/font]${content.slice(selStart)}`;
  const caret = selStart + openTag.length;
  return { content: next, nextStart: caret, nextEnd: caret, mode: 'open' };
}

export function stripFontInMarkdownRange(
  content: string,
  selStart: number,
  selEnd: number,
): { content: string; nextStart: number; nextEnd: number } {
  if (selStart < selEnd) {
    let before = content.slice(0, selStart);
    let after = content.slice(selEnd);
    const inner = stripInlineFontTags(content.slice(selStart, selEnd));
    const mOpen = before.match(INLINE_FONT_OPEN_AT_END_RE);
    const mClose = after.match(INLINE_FONT_CLOSE_AT_START_RE);
    if (mOpen && mClose) {
      before = before.slice(0, before.length - mOpen[0].length);
      after = after.slice(mClose[0].length);
    }
    const next = `${before}${inner}${after}`;
    return { content: next, nextStart: before.length, nextEnd: before.length + inner.length };
  }

  const enclosed = findEnclosingFontSpan(content, selStart);
  if (enclosed) {
    const openLen = enclosed.contentStart - enclosed.openStart;
    const next = `${content.slice(0, enclosed.openStart)}${content.slice(enclosed.contentStart, enclosed.contentEnd)}${content.slice(enclosed.closeEnd)}`;
    const pos = Math.max(enclosed.openStart, selStart - openLen);
    return { content: next, nextStart: pos, nextEnd: pos };
  }
  return { content, nextStart: selStart, nextEnd: selEnd };
}

export function pruneEmptyFontTags(text: string): string {
  return text.replace(/\[font:[A-Za-z0-9_-]+\]\[\/font\]|\{f:[A-Za-z0-9_-]+:\}/gi, '');
}

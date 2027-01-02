import type { NoteRecord, TagMeta } from '../types';
import { resolveBodyFontValue } from './tagIconsCatalog.ts';

export interface TocHeading {
  id: string;
  level: number;
  text: string;
  lineIndex: number;
}

export interface TaskLineItem {
  lineIndex: number;
  indent: number;
  checked: boolean;
  text: string;
}

export type NoteImageAlign = 'left' | 'center' | 'right';
export type NoteImageWrap = 'inline' | 'float-left' | 'float-right' | 'free';
export type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface NoteImageMeta {
  alt: string;
  src: string;
  widthPct: number;
  heightPx?: number | null;
  align: NoteImageAlign;
  wrap: NoteImageWrap;
  x: number;
  y: number;
}

export const WINDOW_RESIZE_HANDLES: { dir: ResizeHandleDir; cursor: string; title: string }[] = [
  { dir: 'nw', cursor: 'nwse-resize', title: 'Redimensionner coin haut-gauche' },
  { dir: 'n', cursor: 'ns-resize', title: 'Redimensionner bord haut' },
  { dir: 'ne', cursor: 'nesw-resize', title: 'Redimensionner coin haut-droit' },
  { dir: 'e', cursor: 'ew-resize', title: 'Redimensionner bord droit' },
  { dir: 'se', cursor: 'nwse-resize', title: 'Redimensionner coin bas-droit' },
  { dir: 's', cursor: 'ns-resize', title: 'Redimensionner bord bas' },
  { dir: 'sw', cursor: 'nesw-resize', title: 'Redimensionner coin bas-gauche' },
  { dir: 'w', cursor: 'ew-resize', title: 'Redimensionner bord gauche' },
];

export function computeWindowResize(params: {
  dir: ResizeHandleDir;
  dx: number;
  dy: number;
  origWidthPct: number;
  origHeightPx: number | null;
  origRenderedW: number;
  origRenderedH: number;
  containerWidth: number;
  origX: number;
  origY: number;
  wrap: NoteImageWrap;
  freeAspect?: boolean;
}): { widthPct: number; heightPx: number | null; x: number; y: number } {
  const {
    dir,
    dx,
    dy,
    origWidthPct,
    origHeightPx,
    origRenderedW,
    origRenderedH,
    containerWidth,
    origX,
    origY,
    wrap,
    freeAspect,
  } = params;

  const hx = dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0;
  const vy = dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0;
  const safeContainerW = Math.max(200, containerWidth);

  let widthPct = origWidthPct;
  let heightPx = origHeightPx ?? null;

  if (hx !== 0 && vy === 0) {
    widthPct = Math.max(15, Math.min(100, Math.round(origWidthPct + ((hx * dx) / safeContainerW) * 100)));
  } else if (hx === 0 && vy !== 0) {
    const baseH = Math.max(36, origHeightPx ?? origRenderedH);
    heightPx = Math.max(36, Math.min(1600, Math.round(baseH + vy * dy)));
  } else if (hx !== 0 && vy !== 0) {
    const ratio = origRenderedW > 20 ? origRenderedH / origRenderedW : 0.75;
    const rawDeltaW = hx * dx;
    const rawDeltaH = vy * dy;
    if (freeAspect) {
      widthPct = Math.max(15, Math.min(100, Math.round(origWidthPct + (rawDeltaW / safeContainerW) * 100)));
      const baseH = Math.max(36, origHeightPx ?? origRenderedH);
      heightPx = Math.max(36, Math.min(1600, Math.round(baseH + rawDeltaH)));
    } else {
      const equivDeltaW =
        Math.abs(rawDeltaW) >= Math.abs(rawDeltaH) ? rawDeltaW : rawDeltaH / Math.max(0.2, ratio);
      widthPct = Math.max(15, Math.min(100, Math.round(origWidthPct + (equivDeltaW / safeContainerW) * 100)));
      if (origHeightPx != null && origWidthPct > 0) {
        heightPx = Math.max(36, Math.min(1600, Math.round(origHeightPx * (widthPct / origWidthPct))));
      }
    }
  }

  let x = origX;
  let y = origY;
  if (wrap === 'free') {
    if (hx === -1) {
      const actualOldPx = (origWidthPct / 100) * safeContainerW;
      const actualNewPx = (widthPct / 100) * safeContainerW;
      x = Math.round(origX - (actualNewPx - actualOldPx));
    }
    if (vy === -1 && heightPx != null) {
      const oldH = origHeightPx ?? origRenderedH;
      y = Math.round(origY - (heightPx - oldH));
    }
  }

  return { widthPct, heightPx, x, y };
}

export function formatNoteImageMarkdown(meta: NoteImageMeta): string {
  const cleanAlt = meta.alt.replace(/[|\]]/g, '').trim() || 'image';
  const w = Math.max(15, Math.min(100, Math.round(meta.widthPct || 60)));
  const hPart =
    meta.heightPx != null && Number.isFinite(meta.heightPx) && meta.heightPx >= 24
      ? `;h=${Math.max(24, Math.min(2400, Math.round(meta.heightPx)))}`
      : '';
  const x = Math.round(meta.x || 0);
  const y = Math.round(meta.y || 0);
  return `![${cleanAlt}|w=${w}${hPart};align=${meta.align};wrap=${meta.wrap};x=${x};y=${y}](${meta.src})`;
}

export function parseMarkdownImageLine(line: string): NoteImageMeta | null {
  const m = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
  if (!m) return null;
  const rawLabel = m[1];
  const src = m[2].trim();
  const [altPart, optPart] = rawLabel.split('|');
  let widthPct = 65;
  let heightPx: number | null = null;
  let align: NoteImageAlign = 'center';
  let wrap: NoteImageWrap = 'inline';
  let x = 0;
  let y = 0;
  if (optPart) {
    for (const kv of optPart.split(';')) {
      const [k, v] = kv.split('=');
      if (!k || !v) continue;
      const key = k.trim().toLowerCase();
      const val = v.trim().toLowerCase();
      if (key === 'w') {
        const n = Number(val);
        if (Number.isFinite(n)) widthPct = Math.max(15, Math.min(100, Math.round(n)));
      } else if (key === 'h') {
        const n = Number(val);
        if (Number.isFinite(n) && n >= 24) heightPx = Math.max(24, Math.min(2400, Math.round(n)));
      } else if (key === 'align' && (val === 'left' || val === 'center' || val === 'right')) {
        align = val;
      } else if (key === 'wrap' && (val === 'inline' || val === 'float-left' || val === 'float-right' || val === 'free')) {
        wrap = val;
      } else if (key === 'x') {
        const n = Number(val);
        if (Number.isFinite(n)) x = Math.round(n);
      } else if (key === 'y') {
        const n = Number(val);
        if (Number.isFinite(n)) y = Math.round(n);
      }
    }
  }
  return {
    alt: (altPart || 'image').trim(),
    src,
    widthPct,
    heightPx,
    align,
    wrap,
    x,
    y,
  };
}

export function updateImageBlockAtLine(
  markdown: string,
  lineIndex: number,
  patch: Partial<NoteImageMeta>,
): string {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const existingLine = lines[lineIndex];
  if (existingLine === undefined) return markdown;
  const parsed = parseMarkdownImageLine(existingLine);
  if (!parsed) return markdown;
  lines[lineIndex] = formatNoteImageMarkdown({ ...parsed, ...patch });
  return lines.join(eol);
}

export interface StickyNoteItem {
  color: string;
  text: string;
}

export interface TimelineEntry {
  date: string;
  title: string;
  detail: string;
}

export interface KpiCardItem {
  value: string;
  label: string;
  delta: string;
}

export type InlineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; children: InlineSegment[] }
  | { kind: 'italic'; children: InlineSegment[] }
  | { kind: 'strike'; children: InlineSegment[] }
  | { kind: 'underline'; children: InlineSegment[] }
  | { kind: 'sup'; children: InlineSegment[] }
  | { kind: 'sub'; children: InlineSegment[] }
  | { kind: 'kbd'; keys: string[] }
  | { kind: 'footnoteRef'; id: string }
  | { kind: 'color'; hex: string; children: InlineSegment[] }
  | { kind: 'font'; fontId: string; fontFamily: string; children: InlineSegment[] }
  | { kind: 'badge'; label: string; tone: string }
  | { kind: 'progress'; percent: number; label: string }
  | { kind: 'actionButton'; label: string; actionType: string; payload: string }
  | { kind: 'reminder'; dateTime: string; raw: string }
  | { kind: 'highlight'; children: InlineSegment[] }
  | { kind: 'code'; text: string }
  | { kind: 'math'; tex: string }
  | { kind: 'link'; label: string; url: string }
  | { kind: 'wikilink'; target: string; section?: string; alias?: string }
  | { kind: 'cloze'; answer: string; children: InlineSegment[] }
  | { kind: 'tag'; tag: string };

export type MarkdownBlock =
  | { type: 'heading'; id: string; level: number; raw: string; segments: InlineSegment[]; lineIndex: number }
  | { type: 'flashcard'; question: InlineSegment[]; answer: InlineSegment[]; lineIndex: number }
  | { type: 'paragraph'; segments: InlineSegment[]; lineIndex: number }
  | { type: 'spacer'; lines: number; lineIndex: number }
  | { type: 'blockquote'; lines: InlineSegment[][]; lineIndex: number }
  | { type: 'callout'; variant: string; title: string; lines: InlineSegment[][]; lineIndex: number }
  | { type: 'toggle'; summary: string; body: string; lineIndex: number }
  | { type: 'sticky'; items: StickyNoteItem[]; lineIndex: number }
  | { type: 'columns'; panes: string[]; lineIndex: number }
  | { type: 'timeline'; items: TimelineEntry[]; lineIndex: number }
  | { type: 'kpi'; items: KpiCardItem[]; lineIndex: number }
  | { type: 'footnoteDef'; id: string; segments: InlineSegment[]; lineIndex: number }
  | { type: 'toc'; lineIndex: number }
  | { type: 'code'; lang: string; code: string; lineIndex: number }
  | { type: 'math'; tex: string; lineIndex: number }
  | { type: 'mermaid'; code: string; lineIndex: number }
  | { type: 'transclusion'; target: string; section?: string; lineIndex: number }
  | { type: 'embed'; url: string; lineIndex: number }
  | { type: 'syncedBlock'; blockId: string; title: string; fallbackBody: string; lineIndex: number }
  | { type: 'linkedDbView'; dbId: string; viewId?: string; lineIndex: number }
  | {
      type: 'image';
      alt: string;
      src: string;
      widthPct: number;
      heightPx?: number | null;
      align: NoteImageAlign;
      wrap: NoteImageWrap;
      x: number;
      y: number;
      lineIndex: number;
    }
  | {
      type: 'table';
      headers: InlineSegment[][];
      rows: InlineSegment[][][];
      alignments?: Array<'left' | 'center' | 'right'>;
      rawRows?: string[][];
      lineIndex: number;
    }
  | {
      type: 'list';
      ordered: boolean;
      isChecklist: boolean;
      items: Array<{
        lineIndex: number;
        indent: number;
        ordered: boolean;
        checked: boolean | null;
        segments: InlineSegment[];
        rawText: string;
      }>;
      lineIndex: number;
    }
  | { type: 'hr'; lineIndex: number };

export interface SectionGroup {
  heading: Extract<MarkdownBlock, { type: 'heading' }> | null;
  blocks: MarkdownBlock[];
}

export interface TagTreeNode {
  fullPath: string;
  segment: string;
  directCount: number;
  totalCount: number;
  children: TagTreeNode[];
  meta?: TagMeta;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function hasRtlCharacters(text: string): boolean {
  return /[\u0590-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export function extractHeadingsToc(markdown: string): TocHeading[] {
  const lines = markdown.split(/\r?\n/);
  const toc: TocHeading[] = [];
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    const fm = trimmed.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        continue;
      }
      if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && trimmed.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) continue;
    const m = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (m) {
      const rawHeading = m[2].trim();
      const text = rawHeading
        .replace(/\[color:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]([\s\S]*?)\[\/color\]/gi, '$1')
        .replace(/\{(?:[rbvpo]|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):([^\n{}]*)\}/gi, '$1')
        .replace(/\[font:[A-Za-z0-9_-]+\]([\s\S]*?)\[\/font\]/gi, '$1')
        .replace(/\{f:[A-Za-z0-9_-]+:([^\n{}]*)\}/gi, '$1')
        .replace(/\[badge:([^\]|\n]+)(?:\|[a-zA-Z]+)?\]/g, '$1')
        .replace(/\[kbd:([^\n\]]+)\]/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/==([^=]+)==/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
        .replace(/\[\[([^\]]+)\]\]/g, '$1')
        .trim();
      toc.push({
        id: slugifyHeading(rawHeading) || slugifyHeading(text) || `sec-${i}`,
        level: m[1].length,
        text,
        lineIndex: i,
      });
    }
  }
  return toc;
}

export function extractTasks(markdown: string): TaskLineItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: TaskLineItem[] = [];
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trimStart();
    const fm = trimmed.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        continue;
      }
      if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && trimmed.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) continue;
    const m = raw.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (m) {
      items.push({
        lineIndex: i,
        indent: Math.floor(m[1].length / 2),
        checked: m[2].toLowerCase() === 'x',
        text: m[3],
      });
    }
  }
  return items;
}

export function toggleTaskAtLine(markdown: string, lineIndex: number): string {
  const lines = markdown.split(/\r?\n/);
  if (lineIndex < 0 || lineIndex >= lines.length) return markdown;
  const line = lines[lineIndex];
  if (/^(\s*[-*]\s+\[) \]/i.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+\[) \]/, '$1x]');
  } else if (/^(\s*[-*]\s+\[)[xX]\]/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+\[)[xX]\]/, '$1 ]');
  }
  return lines.join('\n');
}

export function moveTaskLine(
  markdown: string,
  lineIndex: number,
  direction: 'up' | 'down',
): string {
  const lines = markdown.split(/\r?\n/);
  const target = direction === 'up' ? lineIndex - 1 : lineIndex + 1;
  if (lineIndex < 0 || lineIndex >= lines.length || target < 0 || target >= lines.length) {
    return markdown;
  }
  const tmp = lines[lineIndex];
  lines[lineIndex] = lines[target];
  lines[target] = tmp;
  return lines.join('\n');
}

export type MarkdownTableAction = 'add_row' | 'del_row' | 'add_col' | 'del_col';

const MD_TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/;

function splitMdTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      cur += '\\|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function formatMdTableRow(cells: string[]): string {
  return `| ${cells.map((c) => c.trim()).join(' | ')} |`;
}

function padMdTableCells(cells: string[], targetLen: number, fill = ''): string[] {
  const out = cells.slice(0, targetLen);
  while (out.length < targetLen) out.push(fill);
  return out;
}

function getCursorLineAndCol(markdown: string, cursorPos: number): { line: number; colOffset: number } {
  const clamped = Math.max(0, Math.min(cursorPos, markdown.length));
  const prefix = markdown.slice(0, clamped);
  const parts = prefix.split(/\r?\n/);
  return {
    line: parts.length - 1,
    colOffset: parts[parts.length - 1].length,
  };
}

function countTableColAtOffset(line: string, colOffset: number, maxCols: number): number {
  const slice = line.slice(0, Math.max(0, Math.min(colOffset, line.length)));
  let pipes = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] === '\\' && slice[i + 1] === '|') {
      i += 1;
      continue;
    }
    if (slice[i] === '|') pipes += 1;
  }
  const hasLeadingPipe = /^\s*\|/.test(line);
  const idx = hasLeadingPipe ? pipes - 1 : pipes;
  return Math.max(0, Math.min(idx, Math.max(0, maxCols - 1)));
}

function computeOffsetAtLine(lines: string[], targetLine: number, charInLine: number, eolLen: number): number {
  const safeLine = Math.max(0, Math.min(targetLine, Math.max(0, lines.length - 1)));
  let offset = 0;
  for (let i = 0; i < safeLine; i++) {
    offset += lines[i].length + eolLen;
  }
  const lineText = lines[safeLine] ?? '';
  return offset + Math.max(0, Math.min(charInLine, lineText.length));
}

interface MdTableSpan {
  start: number;
  end: number;
}

function findMarkdownTables(lines: string[]): MdTableSpan[] {
  const tables: MdTableSpan[] = [];
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    const fm = trimmed.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        continue;
      }
      if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && trimmed.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) continue;
    if (
      i + 1 < lines.length &&
      lines[i].includes('|') &&
      MD_TABLE_SEP_RE.test(lines[i + 1])
    ) {
      let end = i + 1;
      while (end + 1 < lines.length) {
        const nextLine = lines[end + 1];
        const nextTrim = nextLine.trim();
        if (!nextTrim || nextTrim.startsWith('```') || nextTrim.startsWith('~~~') || !nextLine.includes('|')) {
          break;
        }
        end += 1;
      }
      tables.push({ start: i, end });
      i = end;
    }
  }
  return tables;
}

export function isCursorInMarkdownTable(markdown: string, cursorPos: number): boolean {
  const lines = markdown.split(/\r?\n/);
  const tables = findMarkdownTables(lines);
  if (tables.length === 0) return false;
  const { line: cursorLine } = getCursorLineAndCol(markdown, cursorPos);
  return tables.some((t) => cursorLine >= t.start && cursorLine <= t.end);
}

export function mutateMarkdownTable(
  markdown: string,
  cursorPos: number,
  action: MarkdownTableAction,
): { content: string; cursor: number } | null {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const tables = findMarkdownTables(lines);
  if (tables.length === 0) return null;

  const { line: cursorLine, colOffset } = getCursorLineAndCol(markdown, cursorPos);
  const active = tables.find((t) => cursorLine >= t.start && cursorLine <= t.end);
  // Target ONLY the table where the cursor is placed; never silently fall back to tables[0].
  if (!active) return null;

  const headerCells = splitMdTableCells(lines[active.start]);
  const sepCells = splitMdTableCells(lines[active.start + 1]);
  const bodyRows = lines.slice(active.start + 2, active.end + 1).map(splitMdTableCells);

  const colCount = Math.max(
    1,
    headerCells.length,
    sepCells.length,
    ...bodyRows.map((r) => r.length),
  );

  const normHeader = padMdTableCells(headerCells, colCount, '');
  const normSep = padMdTableCells(sepCells, colCount, '---').map((s) =>
    /^:?-{2,}:?$/.test(s) ? s : '---',
  );
  const normBody = bodyRows.map((r) => padMdTableCells(r, colCount, ''));

  const targetCol = countTableColAtOffset(lines[cursorLine], colOffset, colCount);
  const isBodyLine = cursorLine >= active.start + 2 && cursorLine <= active.end;
  const targetBodyIdx = isBodyLine ? cursorLine - (active.start + 2) : -1;

  let nextHeader = normHeader;
  let nextSep = normSep;
  let nextBody = normBody;
  let nextCursorLine = cursorLine;
  let nextCursorCol = targetCol;

  if (action === 'add_row') {
    const newRowIdx = normBody.length;
    const newRow = Array.from({ length: colCount }, (_, c) => `Donnée ${newRowIdx * colCount + c + 1}`);
    nextBody = [...normBody, newRow];
    nextCursorLine = active.start + 2 + newRowIdx;
    nextCursorCol = 0;
  } else if (action === 'del_row') {
    // Delete strictly the row where the cursor is located (never header/separator or arbitrary fallback).
    if (!isBodyLine || normBody.length <= 1) {
      return { content: markdown, cursor: cursorPos };
    }
    nextBody = normBody.filter((_, idx) => idx !== targetBodyIdx);
    const clampedIdx = Math.min(targetBodyIdx, nextBody.length - 1);
    nextCursorLine = active.start + 2 + clampedIdx;
  } else if (action === 'add_col') {
    const nextColNum = colCount + 1;
    nextHeader = [...normHeader, `Titre ${nextColNum}`];
    nextSep = [...normSep, '---'];
    nextBody = normBody.map((r, rIdx) => [...r, `Donnée ${(rIdx + 1) * nextColNum}`]);
    nextCursorCol = colCount;
  } else if (action === 'del_col') {
    if (colCount <= 1) {
      return { content: markdown, cursor: cursorPos };
    }
    nextHeader = normHeader.filter((_, idx) => idx !== targetCol);
    nextSep = normSep.filter((_, idx) => idx !== targetCol);
    nextBody = normBody.map((r) => r.filter((_, idx) => idx !== targetCol));
    nextCursorCol = Math.min(targetCol, nextHeader.length - 1);
  }

  const rebuiltTable = [
    formatMdTableRow(nextHeader),
    formatMdTableRow(nextSep),
    ...nextBody.map(formatMdTableRow),
  ];

  const nextLines = [
    ...lines.slice(0, active.start),
    ...rebuiltTable,
    ...lines.slice(active.end + 1),
  ];

  const targetRowLine = nextLines[nextCursorLine] ?? '';
  let pipeCount = 0;
  let nextCursorCellChar = 2;
  for (let i = 0; i < targetRowLine.length; i++) {
    if (targetRowLine[i] === '|') {
      if (pipeCount === nextCursorCol) {
        nextCursorCellChar = Math.min(i + 2, targetRowLine.length);
        break;
      }
      pipeCount += 1;
    }
  }

  const nextContent = nextLines.join(eol);
  const nextCursor = computeOffsetAtLine(nextLines, nextCursorLine, nextCursorCellChar, eol.length);
  return { content: nextContent, cursor: nextCursor };
}

export type MarkdownTableAlign = 'left' | 'center' | 'right';

export function setMarkdownTableColAlignment(
  markdown: string,
  cursorPos: number,
  align: MarkdownTableAlign,
): { content: string; cursor: number } | null {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const tables = findMarkdownTables(lines);
  if (tables.length === 0) return null;
  const { line: cursorLine, colOffset } = getCursorLineAndCol(markdown, cursorPos);
  const active = tables.find((t) => cursorLine >= t.start && cursorLine <= t.end);
  if (!active) return null;
  const sepCells = splitMdTableCells(lines[active.start + 1]);
  const colCount = Math.max(1, sepCells.length);
  const targetCol = countTableColAtOffset(lines[cursorLine], colOffset, colCount);
  const token = align === 'center' ? ':---:' : align === 'right' ? '---:' : ':---';
  const nextSep = sepCells.map((s, idx) => (idx === targetCol ? token : s || '---'));
  lines[active.start + 1] = formatMdTableRow(nextSep);
  return { content: lines.join(eol), cursor: cursorPos };
}

export function sortMarkdownTableByColumn(
  markdown: string,
  tableLineIndex: number,
  colIdx: number,
  dir: 'asc' | 'desc',
): string {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const tables = findMarkdownTables(lines);
  const active = tables.find((t) => tableLineIndex >= t.start && tableLineIndex <= t.end);
  if (!active) return markdown;
  const bodyRows = lines.slice(active.start + 2, active.end + 1).map(splitMdTableCells);
  if (bodyRows.length <= 1) return markdown;

  // Keep bottom formula summary rows (=SUM, =AVG, =MIN, =MAX, =COUNT) pinned at bottom
  const formulaRe = /^=(SUM|AVG|MIN|MAX|COUNT)\s*\(/i;
  const dataRows: string[][] = [];
  const summaryRows: string[][] = [];
  for (const r of bodyRows) {
    if (r.some((c) => formulaRe.test(c.trim()))) summaryRows.push(r);
    else dataRows.push(r);
  }

  dataRows.sort((a, b) => {
    const va = (a[colIdx] ?? '').trim();
    const vb = (b[colIdx] ?? '').trim();
    const na = Number(va.replace(',', '.').replace(/[^\d.-]/g, ''));
    const nb = Number(vb.replace(',', '.').replace(/[^\d.-]/g, ''));
    const bothNum = va !== '' && vb !== '' && !Number.isNaN(na) && !Number.isNaN(nb) && /^[\d\s.,+-€$%]+$/.test(va) && /^[\d\s.,+-€$%]+$/.test(vb);
    const cmp = bothNum ? na - nb : va.localeCompare(vb, 'fr', { numeric: true, sensitivity: 'base' });
    return dir === 'asc' ? cmp : -cmp;
  });

  const nextBody = [...dataRows, ...summaryRows].map(formatMdTableRow);
  const nextLines = [
    ...lines.slice(0, active.start + 2),
    ...nextBody,
    ...lines.slice(active.end + 1),
  ];
  return nextLines.join(eol);
}

export function appendMarkdownTableFormulaRow(
  markdown: string,
  cursorPos: number,
  fn: 'SUM' | 'AVG',
): { content: string; cursor: number } | null {
  const eol = markdown.includes('\r\n') ? '\r\n' : '\n';
  const lines = markdown.split(/\r?\n/);
  const tables = findMarkdownTables(lines);
  if (tables.length === 0) return null;
  const { line: cursorLine, colOffset } = getCursorLineAndCol(markdown, cursorPos);
  const active = tables.find((t) => cursorLine >= t.start && cursorLine <= t.end);
  if (!active) return null;
  const headerCells = splitMdTableCells(lines[active.start]);
  const colCount = Math.max(1, headerCells.length);
  const targetCol = countTableColAtOffset(lines[cursorLine], colOffset, colCount);
  const row = Array.from({ length: colCount }, (_, c) => {
    if (c === targetCol) return `=${fn}()`;
    if (c === 0) return fn === 'SUM' ? '**Total**' : '**Moyenne**';
    return '—';
  });
  const nextLines = [
    ...lines.slice(0, active.end + 1),
    formatMdTableRow(row),
    ...lines.slice(active.end + 1),
  ];
  const nextContent = nextLines.join(eol);
  const nextCursor = computeOffsetAtLine(nextLines, active.end + 1, 2, eol.length);
  return { content: nextContent, cursor: nextCursor };
}

export function evaluateTableCellFormula(
  rawCell: string,
  colIdx: number,
  rawRows: string[][],
  rowIdx: number,
): string | null {
  const m = rawCell.trim().match(/^=(SUM|AVG|MIN|MAX|COUNT)\s*\(\s*\)$/i);
  if (!m) return null;
  const fn = m[1].toUpperCase();
  const nums: number[] = [];
  for (let r = 0; r < rowIdx; r++) {
    const val = (rawRows[r]?.[colIdx] ?? '').trim();
    if (!val || /^=/.test(val)) continue;
    const cleaned = val.replace(/\s/g, '').replace(',', '.').replace(/[€$%]/g, '');
    const n = Number(cleaned);
    if (cleaned !== '' && Number.isFinite(n)) nums.push(n);
  }
  if (fn === 'COUNT') return String(nums.length);
  if (nums.length === 0) return '0';
  const sum = nums.reduce((a, b) => a + b, 0);
  if (fn === 'SUM') return String(Number(sum.toFixed(2)));
  if (fn === 'AVG') return String(Number((sum / nums.length).toFixed(2)));
  if (fn === 'MIN') return String(Math.min(...nums));
  if (fn === 'MAX') return String(Math.max(...nums));
  return null;
}

export function extractNoteBlockMarkdown(content: string, blockId: string): string {
  const cleanId = blockId.replace(/^\^+/, '').trim().toLowerCase();
  if (!cleanId) return '';
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/\s*\^([A-Za-z0-9_-]+)\s*$/);
    if (m && m[1].toLowerCase() === cleanId) {
      return lines[i].replace(/\s*\^[A-Za-z0-9_-]+\s*$/, '').trim();
    }
  }
  return '';
}

export function extractNoteSectionMarkdown(content: string, section?: string): string {
  if (!section || !section.trim()) return content;
  if (section.trim().startsWith('^')) {
    return extractNoteBlockMarkdown(content, section.trim().slice(1));
  }
  const targetSlug = slugifyHeading(section.trim());
  const targetRaw = section.trim().toLowerCase();
  const lines = content.split(/\r?\n/);
  let captureStart = -1;
  let captureLevel = 7;

  for (let i = 0; i < lines.length; i++) {
    const hm = lines[i].trimStart().match(/^(#{1,6})\s+(.+)$/);
    if (!hm) continue;
    const lvl = hm[1].length;
    const txt = hm[2].trim();
    if (captureStart === -1) {
      if (slugifyHeading(txt) === targetSlug || txt.toLowerCase() === targetRaw) {
        captureStart = i;
        captureLevel = lvl;
      }
    } else if (lvl <= captureLevel) {
      return lines.slice(captureStart, i).join('\n');
    }
  }
  return captureStart >= 0 ? lines.slice(captureStart).join('\n') : '';
}

const FLASHCARD_META_PROP_KEYS = new Set([
  'statut',
  'status',
  'etat',
  'état',
  'priorite',
  'priorité',
  'priority',
  'echeance',
  'échéance',
  'due',
  'date',
  'assignee',
  'auteur',
  'author',
  'tag',
  'tags',
]);

const TEMPLATE_PLACEHOLDER_RE = /^(date|heure|time|folder|dossier|title)$/i;

/**
 * Analyse un jeton texte à trous `{{...}}` ou `{{c1::...}}` à l'index `startIdx`,
 * en autorisant les accolades LaTeX imbriquées `{...}` à l'intérieur.
 */
export function matchClozeAt(
  input: string,
  startIdx: number,
): { endIdx: number; answer: string } | null {
  if (!input.startsWith('{{', startIdx)) return null;
  let j = startIdx + 2;
  let braceDepth = 0;
  const maxEnd = Math.min(input.length, startIdx + 260);
  while (j < maxEnd) {
    const ch = input[j];
    if (ch === '\n' || ch === '\r') return null;
    if (ch === '}' && input[j + 1] === '}' && braceDepth === 0) {
      const rawInner = input.slice(startIdx + 2, j);
      const trimmed = rawInner.trim();
      if (!trimmed || TEMPLATE_PLACEHOLDER_RE.test(trimmed)) return null;
      const ankiMatch = trimmed.match(/^c\d+::([\s\S]+)$/i);
      const answer = (ankiMatch ? ankiMatch[1] : trimmed).trim();
      if (!answer) return null;
      return { endIdx: j + 2, answer };
    }
    if (ch === '{') braceDepth += 1;
    else if (ch === '}' && braceDepth > 0) braceDepth -= 1;
    j += 1;
  }
  return null;
}

/**
 * Extrait tous les textes à trous `{{...}}` d'une ligne sans rompre sur `{...}` LaTeX.
 */
export function extractClozeMatchesInLine(
  line: string,
): Array<{ start: number; end: number; answer: string }> {
  const res: Array<{ start: number; end: number; answer: string }> = [];
  let idx = 0;
  while (idx < line.length) {
    if (line.startsWith('{{', idx)) {
      const m = matchClozeAt(line, idx);
      if (m) {
        res.push({ start: idx, end: m.endIdx, answer: m.answer });
        idx = m.endIdx;
        continue;
      }
    }
    idx += 1;
  }
  return res;
}

/**
 * Sépare une ligne `Question :: Réponse` en ignorant `::` à l'intérieur de `$...$`,
 * `` `...` ``, `{{...}}`, `[[...]]` et des propriétés système (`statut::`, etc.).
 */
function matchQaPairAt(
  lines: string[],
  idx: number,
): { question: string; answer: string } | null {
  if (idx + 1 >= lines.length) return null;
  const qMatch = lines[idx].trim().match(/^(?:Q|Question)\s*:\s*(.+)$/i);
  if (!qMatch) return null;
  const aMatch = lines[idx + 1].trim().match(/^(?:R|A|Réponse|Reponse|Answer)\s*:\s*(.+)$/i);
  if (!aMatch) return null;
  return { question: qMatch[1].trim(), answer: aMatch[1].trim() };
}

export function splitFlashcardLine(
  rawLine: string,
): { question: string; answer: string } | null {
  const raw = rawLine.trim();
  if (!raw || raw.includes('http://') || raw.includes('https://')) return null;

  let inMath = false;
  let inCode = false;
  let inCloze = 0;
  let inWiki = 0;
  let sepIdx = -1;

  for (let i = 0; i < raw.length - 1; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      i += 1;
      continue;
    }
    if (!inMath && !inCloze && !inWiki && ch === '`') {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (!inCloze && !inWiki && ch === '$' && raw[i + 1] !== '$') {
      inMath = !inMath;
      continue;
    }
    if (raw[i] === '{' && raw[i + 1] === '{') {
      inCloze += 1;
      i += 1;
      continue;
    }
    if (inCloze > 0 && raw[i] === '}' && raw[i + 1] === '}') {
      inCloze -= 1;
      i += 1;
      continue;
    }
    if (raw[i] === '[' && raw[i + 1] === '[') {
      inWiki += 1;
      i += 1;
      continue;
    }
    if (inWiki > 0 && raw[i] === ']' && raw[i + 1] === ']') {
      inWiki -= 1;
      i += 1;
      continue;
    }
    if (!inMath && inCloze === 0 && inWiki === 0 && ch === ':' && raw[i + 1] === ':') {
      sepIdx = i;
      break;
    }
  }

  if (sepIdx <= 0) return null;
  const left = raw.slice(0, sepIdx).trim();
  const right = raw.slice(sepIdx + 2).trim();
  if (!left || !right || FLASHCARD_META_PROP_KEYS.has(left.toLowerCase())) return null;
  return { question: left, answer: right };
}

export interface QcmOption {
  text: string;
  isCorrect: boolean;
  rationale?: string;
}

export interface QcmQuestion {
  question: string;
  options: QcmOption[];
  multiple: boolean;
  explanation?: string;
}

/**
 * Analyse le contenu d'un bloc ```qcm ... ``` en liste de questions à choix multiples.
 * Syntaxe attendue :
 * Q: Intitulé de la question
 * - [ ] Mauvaise réponse
 * - [x] Bonne réponse
 * Explication: Détail optionnel
 */
export function parseQcmBlock(body: string): QcmQuestion[] {
  const lines = body.split(/\r?\n/);
  const out: QcmQuestion[] = [];
  let currentQ = '';
  let currentOpts: QcmOption[] = [];
  let currentExp: string | undefined;

  const flush = () => {
    const cleanQ = currentQ.trim();
    if (cleanQ && currentOpts.length >= 2) {
      const correctCount = currentOpts.filter((o) => o.isCorrect).length;
      out.push({
        question: cleanQ,
        options: currentOpts,
        multiple: correctCount > 1,
        explanation: currentExp?.trim() || undefined,
      });
    }
    currentQ = '';
    currentOpts = [];
    currentExp = undefined;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^-{3,}$/.test(trimmed)) {
      flush();
      continue;
    }
    const qMatch = trimmed.match(/^(?:Q|Question)\s*:\s*(.+)$/i);
    if (qMatch) {
      if (currentQ || currentOpts.length > 0) flush();
      currentQ = qMatch[1].trim();
      continue;
    }
    const optMatch = trimmed.match(/^(?:[-*+]|\d+[.)]|[A-Fa-f][.)])?\s*\[([ xX*✓✔])\]\s*(.+)$/);
    if (optMatch) {
      const mark = optMatch[1];
      const rawOpt = optMatch[2].trim();
      const splitIdx = rawOpt.indexOf(' :: ');
      const text = (splitIdx >= 0 ? rawOpt.slice(0, splitIdx) : rawOpt).trim();
      const rationale = splitIdx >= 0 ? rawOpt.slice(splitIdx + 4).trim() : undefined;
      if (text) {
        currentOpts.push({
          text,
          isCorrect: mark !== ' ',
          ...(rationale ? { rationale } : {}),
        });
      }
      continue;
    }
    const expMatch = trimmed.match(/^(?:Explication|Explanation|Exp|Note)\s*:\s*(.+)$/i);
    if (expMatch) {
      currentExp = expMatch[1].trim();
      continue;
    }
    if (!currentQ && currentOpts.length === 0) {
      currentQ = trimmed;
    }
  }
  flush();
  return out;
}

/**
 * Sérialise une ou plusieurs questions QCM vers un bloc Markdown ```qcm ... ```.
 */
export function serializeQcmBlock(questions: QcmQuestion[]): string {
  const parts = questions
    .filter((q) => q.question.trim() && q.options.filter((o) => o.text.trim()).length >= 2)
    .map((q) => {
      const lines = [`Q: ${q.question.trim()}`];
      for (const opt of q.options) {
        const text = opt.text.trim();
        if (!text) continue;
        const rat = opt.rationale?.trim();
        lines.push(`- [${opt.isCorrect ? 'x' : ' '}] ${text}${rat ? ` :: ${rat}` : ''}`);
      }
      if (q.explanation?.trim()) {
        lines.push(`Explication: ${q.explanation.trim()}`);
      }
      return lines.join('\n');
    });
  if (parts.length === 0) return '';
  return `\`\`\`qcm\n${parts.join('\n\n---\n\n')}\n\`\`\``;
}

export function parseInlineMarkdown(input: string, depth = 0): InlineSegment[] {
  if (!input || depth > 5) return input ? [{ kind: 'text', text: input }] : [];
  const out: InlineSegment[] = [];
  let i = 0;

  const pushText = (t: string) => {
    if (!t) return;
    const prev = out[out.length - 1];
    if (prev && prev.kind === 'text') prev.text += t;
    else out.push({ kind: 'text', text: t });
  };

  while (i < input.length) {
    // 1. WikiLinks [[Target#Section|Alias]]
    if (input.startsWith('[[', i)) {
      const end = input.indexOf(']]', i + 2);
      if (end > i + 2 && !input.slice(i + 2, end).includes('\n')) {
        const inner = input.slice(i + 2, end).trim();
        const pipeIdx = inner.indexOf('|');
        const left = pipeIdx >= 0 ? inner.slice(0, pipeIdx).trim() : inner;
        const alias = pipeIdx >= 0 ? inner.slice(pipeIdx + 1).trim() || undefined : undefined;
        const hashIdx = left.indexOf('#');
        const target = hashIdx >= 0 ? left.slice(0, hashIdx).trim() : left;
        const section = hashIdx >= 0 ? left.slice(hashIdx + 1).trim() || undefined : undefined;
        if (target) {
          out.push({ kind: 'wikilink', target, section, alias });
          i = end + 2;
          continue;
        }
      }
    }

    // 2. Inline code `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end > i + 1) {
        out.push({ kind: 'code', text: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 3. Inline Math $...$ (not $$)
    if (input[i] === '$' && input[i + 1] !== '$') {
      const end = input.indexOf('$', i + 1);
      if (end > i + 1 && !input.slice(i + 1, end).includes('\n')) {
        const candidate = input.slice(i + 1, end);
        if (candidate.trim().length > 0 && !candidate.startsWith(' ')) {
          out.push({ kind: 'math', tex: candidate });
          i = end + 1;
          continue;
        }
      }
    }

    // 3a. Inline Cloze deletion {{answer}} or {{c1::answer}}
    if (input.startsWith('{{', i)) {
      const cloze = matchClozeAt(input, i);
      if (cloze) {
        out.push({
          kind: 'cloze',
          answer: cloze.answer,
          children: parseInlineMarkdown(cloze.answer, depth + 1),
        });
        i = cloze.endIdx;
        continue;
      }
    }

    // 3b. [color:#hex]...[/color], [badge:Label|tone], [progress:65|Label], [kbd:Ctrl+S], [^1]
    if (input.startsWith('[^', i)) {
      const fnMatch = input.slice(i).match(/^\[\^([A-Za-z0-9_-]+)\]/);
      if (fnMatch && input[i + fnMatch[0].length] !== ':') {
        out.push({ kind: 'footnoteRef', id: fnMatch[1] });
        i += fnMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('[kbd:', i)) {
      const kbdMatch = input.slice(i).match(/^\[kbd:([^\n\]]+)\]/);
      if (kbdMatch) {
        const keys = kbdMatch[1].split('+').map((k) => k.trim()).filter(Boolean);
        if (keys.length > 0) {
          out.push({ kind: 'kbd', keys });
          i += kbdMatch[0].length;
          continue;
        }
      }
    }
    if (input.startsWith('<kbd>', i)) {
      const end = input.indexOf('</kbd>', i + 5);
      if (end > i + 5) {
        const rawKeys = input.slice(i + 5, end).trim();
        if (rawKeys) {
          out.push({ kind: 'kbd', keys: rawKeys.split('+').map((k) => k.trim()).filter(Boolean) });
          i = end + 6;
          continue;
        }
      }
    }
    if (input.startsWith('[color:', i)) {
      const colorMatch = input
        .slice(i)
        .match(/^\[color:(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]([\s\S]*?)\[\/color\]/);
      if (colorMatch) {
        if (colorMatch[2].length > 0) {
          out.push({
            kind: 'color',
            hex: colorMatch[1],
            children: parseInlineMarkdown(colorMatch[2], depth + 1),
          });
        }
        i += colorMatch[0].length;
        continue;
      }
    }
    if (input[i] === '{') {
      const shortColorMatch = input
        .slice(i)
        .match(/^\{(r|b|v|p|o|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):([^\n{}]*)\}/i);
      if (shortColorMatch) {
        if (shortColorMatch[2].length > 0) {
          const shortHexMap: Record<string, string> = {
            r: '#dc2626',
            b: '#2563eb',
            v: '#16a34a',
            p: '#9333ea',
            o: '#ea580c',
          };
          const rawCode = shortColorMatch[1].toLowerCase();
          out.push({
            kind: 'color',
            hex: shortHexMap[rawCode] ?? rawCode,
            children: parseInlineMarkdown(shortColorMatch[2], depth + 1),
          });
        }
        i += shortColorMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('[font:', i)) {
      const fontMatch = input
        .slice(i)
        .match(/^\[font:([A-Za-z0-9_-]+)\]([\s\S]*?)\[\/font\]/i);
      if (fontMatch) {
        if (fontMatch[2].length > 0) {
          out.push({
            kind: 'font',
            fontId: fontMatch[1],
            fontFamily: resolveBodyFontValue(fontMatch[1]),
            children: parseInlineMarkdown(fontMatch[2], depth + 1),
          });
        }
        i += fontMatch[0].length;
        continue;
      }
    }
    if (input[i] === '{') {
      const shortFontMatch = input
        .slice(i)
        .match(/^\{f:([A-Za-z0-9_-]+):([^\n{}]*)\}/i);
      if (shortFontMatch) {
        if (shortFontMatch[2].length > 0) {
          out.push({
            kind: 'font',
            fontId: shortFontMatch[1],
            fontFamily: resolveBodyFontValue(shortFontMatch[1]),
            children: parseInlineMarkdown(shortFontMatch[2], depth + 1),
          });
        }
        i += shortFontMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('[badge:', i)) {
      const badgeMatch = input.slice(i).match(/^\[badge:([^\]|\n]+)(?:\|([a-zA-Z]+))?\]/);
      if (badgeMatch) {
        out.push({
          kind: 'badge',
          label: badgeMatch[1].trim(),
          tone: (badgeMatch[2] || 'slate').toLowerCase(),
        });
        i += badgeMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('[progress:', i)) {
      const progMatch = input.slice(i).match(/^\[progress:(\d{1,3})%?(?:\|([^\n\]]*))?\]/);
      if (progMatch) {
        const pct = Math.max(0, Math.min(100, Number(progMatch[1]) || 0));
        out.push({
          kind: 'progress',
          percent: pct,
          label: (progMatch[2] || '').trim(),
        });
        i += progMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('[action-btn:', i)) {
      const btnMatch = input.slice(i).match(/^\[action-btn:([^|\n\]]+)\|([^|\n\]]+)(?:\|([^\n\]]*))?\]/);
      if (btnMatch) {
        out.push({
          kind: 'actionButton',
          label: btnMatch[1].trim(),
          actionType: btnMatch[2].trim(),
          payload: (btnMatch[3] || '').trim(),
        });
        i += btnMatch[0].length;
        continue;
      }
    }
    if (input.startsWith('@remind(', i)) {
      const remMatch = input.slice(i).match(/^@remind\(([^)\n]{4,32})\)/i);
      if (remMatch) {
        out.push({
          kind: 'reminder',
          dateTime: remMatch[1].trim(),
          raw: remMatch[0],
        });
        i += remMatch[0].length;
        continue;
      }
    }

    // 4. Markdown Link [label](url)
    if (input[i] === '[') {
      const mid = input.indexOf('](', i + 1);
      if (mid > i + 1) {
        const end = input.indexOf(')', mid + 2);
        if (end > mid + 2) {
          out.push({
            kind: 'link',
            label: input.slice(i + 1, mid),
            url: input.slice(mid + 2, end).trim(),
          });
          i = end + 1;
          continue;
        }
      }
    }

    // 5. Bare URL https://...
    if (input.startsWith('https://', i) || input.startsWith('http://', i)) {
      const m = input.slice(i).match(/^(https?:\/\/[^\s)<>]+)/);
      if (m) {
        out.push({ kind: 'link', label: m[1], url: m[1] });
        i += m[1].length;
        continue;
      }
    }

    // 6. <u>underline</u>, <sup>sup</sup>, <sub>sub</sub>
    if (input.startsWith('<u>', i)) {
      const end = input.indexOf('</u>', i + 3);
      if (end > i + 3) {
        out.push({ kind: 'underline', children: parseInlineMarkdown(input.slice(i + 3, end), depth + 1) });
        i = end + 4;
        continue;
      }
    }
    if (input.startsWith('<sup>', i)) {
      const end = input.indexOf('</sup>', i + 5);
      if (end > i + 5) {
        out.push({ kind: 'sup', children: parseInlineMarkdown(input.slice(i + 5, end), depth + 1) });
        i = end + 6;
        continue;
      }
    }
    if (input.startsWith('<sub>', i)) {
      const end = input.indexOf('</sub>', i + 5);
      if (end > i + 5) {
        out.push({ kind: 'sub', children: parseInlineMarkdown(input.slice(i + 5, end), depth + 1) });
        i = end + 6;
        continue;
      }
    }

    // 7. Delimiters **bold**, ~~strike~~, ==highlight==, *italic*
    if (input.startsWith('**', i)) {
      const end = input.indexOf('**', i + 2);
      if (end > i + 2) {
        out.push({ kind: 'bold', children: parseInlineMarkdown(input.slice(i + 2, end), depth + 1) });
        i = end + 2;
        continue;
      }
    }
    if (input.startsWith('~~', i)) {
      const end = input.indexOf('~~', i + 2);
      if (end > i + 2) {
        out.push({ kind: 'strike', children: parseInlineMarkdown(input.slice(i + 2, end), depth + 1) });
        i = end + 2;
        continue;
      }
    }
    if (input.startsWith('==', i)) {
      const end = input.indexOf('==', i + 2);
      if (end > i + 2) {
        out.push({ kind: 'highlight', children: parseInlineMarkdown(input.slice(i + 2, end), depth + 1) });
        i = end + 2;
        continue;
      }
    }
    if (input[i] === '*' && input[i + 1] !== '*') {
      const end = input.indexOf('*', i + 1);
      if (end > i + 1) {
        out.push({ kind: 'italic', children: parseInlineMarkdown(input.slice(i + 1, end), depth + 1) });
        i = end + 1;
        continue;
      }
    }

    // 8. Bear Hashtags (#multi word# or #nested/tag)
    if (input[i] === '#' && (i === 0 || /[\s(\[>,;]/.test(input[i - 1])) && i + 1 < input.length && !/\s/.test(input[i + 1])) {
      const multi = input.slice(i).match(/^#([^\r\n\s#](?:[^\r\n#]{0,62}[^\r\n\s#])?)#(?=$|[\s.,;:!?()[\]{}<>])/);
      if (multi && multi[1].trim().length > 0) {
        out.push({ kind: 'tag', tag: multi[1].trim().toLowerCase() });
        i += multi[0].length;
        continue;
      }
      const single = input.slice(i).match(/^#([\p{L}\p{N}_\-/]{1,64})/u);
      if (single && !/^[0-9]+$/.test(single[1])) {
        const clean = single[1].replace(/\/+$/, '').toLowerCase();
        if (clean) {
          out.push({ kind: 'tag', tag: clean });
          i += 1 + single[1].length;
          continue;
        }
      }
    }

    pushText(input[i]);
    i += 1;
  }

  return out;
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      const startBlankLine = i;
      let blankCount = 0;
      while (i < lines.length && !lines[i].trim()) {
        blankCount += 1;
        i += 1;
      }
      // Preserve intentional extra blank lines (>= 2 consecutive empty lines)
      if (blocks.length > 0 && blankCount >= 2) {
        blocks.push({ type: 'spacer', lines: blankCount - 1, lineIndex: startBlankLine });
      }
      continue;
    }

    // Fenced code / Mermaid / Sticky Post-it block
    const fenceOpenMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceOpenMatch) {
      const fence = fenceOpenMatch[1];
      const fenceChar = fence[0];
      const fenceLen = fence.length;
      const rawInfo = fenceOpenMatch[2].trim();
      const [firstToken, ...restTokens] = rawInfo.split(/\s+/);
      const lang = (firstToken || '').toLowerCase();
      const startLine = i;
      i += 1;
      const bodyLines: string[] = [];
      while (i < lines.length) {
        const ct = lines[i].trim();
        let isClose = ct.length >= fenceLen;
        if (isClose) {
          for (let ci = 0; ci < ct.length; ci += 1) {
            if (ct[ci] !== fenceChar) {
              isClose = false;
              break;
            }
          }
        }
        if (isClose) break;
        bodyLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const code = bodyLines.join('\n');
      if (lang === 'mermaid') {
        blocks.push({ type: 'mermaid', code, lineIndex: startLine });
      } else if (['sticky', 'postit', 'post-it', 'note-postit'].includes(lang)) {
        const headerColors = restTokens
          .join(',')
          .split(',')
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean);
        const rawCards = code.split(/^\s*===\s*$/m);
        const items: StickyNoteItem[] = rawCards.map((rawCard, idx) => {
          const cleaned = rawCard.replace(/^\n+|\n+$/g, '');
          const colorOverride = cleaned.match(/^\[([a-zA-Z]+)\]\s*/);
          const color =
            (colorOverride?.[1]?.toLowerCase()) ||
            headerColors[idx] ||
            headerColors[0] ||
            'yellow';
          const text = colorOverride ? cleaned.slice(colorOverride[0].length) : cleaned;
          return { color, text };
        });
        blocks.push({ type: 'sticky', items, lineIndex: startLine });
      } else if (['columns', 'colonnes', 'cols'].includes(lang)) {
        const panes = code
          .split(/^\s*(?:===|\|\|\|)\s*$/m)
          .map((p) => p.replace(/^\n+|\n+$/g, ''));
        blocks.push({ type: 'columns', panes, lineIndex: startLine });
      } else if (lang === 'timeline') {
        const items: TimelineEntry[] = code
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => {
            const [date, title, ...rest] = l.split('|').map((s) => s.trim());
            return {
              date: date || 'Étape',
              title: title || date || 'Jalon',
              detail: rest.join(' | '),
            };
          });
        blocks.push({ type: 'timeline', items, lineIndex: startLine });
      } else if (lang === 'kpi') {
        const items: KpiCardItem[] = code
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => {
            const [value, label, delta] = l.split('|').map((s) => s.trim());
            return {
              value: value || '0',
              label: label || 'Indicateur',
              delta: delta || '',
            };
          });
        blocks.push({ type: 'kpi', items, lineIndex: startLine });
      } else {
        blocks.push({ type: 'code', lang, code, lineIndex: startLine });
      }
      continue;
    }

    // Footnote definition [^id]: explanation
    const fnDefMatch = trimmed.match(/^\[\^([A-Za-z0-9_-]+)\]:\s*(.+)$/);
    if (fnDefMatch) {
      blocks.push({
        type: 'footnoteDef',
        id: fnDefMatch[1],
        segments: parseInlineMarkdown(fnDefMatch[2].trim()),
        lineIndex: i,
      });
      i += 1;
      continue;
    }

    // Automatic Table of Contents ([TOC] or [[TOC]])
    if (/^\[{1,2}\s*TOC\s*\]{1,2}$/i.test(trimmed)) {
      blocks.push({ type: 'toc', lineIndex: i });
      i += 1;
      continue;
    }

    // Collapsible Toggle Block: +++ Summary ... +++
    if (trimmed.startsWith('+++')) {
      const startLine = i;
      const summary = trimmed.slice(3).trim() || 'Détails';
      i += 1;
      const toggleLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== '+++') {
        toggleLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'toggle', summary, body: toggleLines.join('\n'), lineIndex: startLine });
      continue;
    }

    // Collapsible HTML <details><summary>...</summary>...</details>
    if (trimmed.toLowerCase().startsWith('<details')) {
      const startLine = i;
      const rawHtmlLines: string[] = [raw];
      if (!trimmed.toLowerCase().includes('</details>')) {
        i += 1;
        while (i < lines.length && !lines[i].toLowerCase().includes('</details>')) {
          rawHtmlLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) rawHtmlLines.push(lines[i]);
      }
      i += 1;
      const joined = rawHtmlLines.join('\n');
      const sumMatch = joined.match(/<summary>([\s\S]*?)<\/summary>/i);
      const summary = sumMatch ? sumMatch[1].trim() : 'Détails';
      const body = joined
        .replace(/<details[^>]*>/i, '')
        .replace(/<\/details>/i, '')
        .replace(/<summary>[\s\S]*?<\/summary>/i, '')
        .trim();
      blocks.push({ type: 'toggle', summary, body, lineIndex: startLine });
      continue;
    }

    // Display Math block $$ ... $$
    if (trimmed.startsWith('$$')) {
      const startLine = i;
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        blocks.push({ type: 'math', tex: trimmed.slice(2, -2).trim(), lineIndex: startLine });
        i += 1;
        continue;
      }
      i += 1;
      const texLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('$$')) {
        texLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'math', tex: texLines.join('\n').trim(), lineIndex: startLine });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr', lineIndex: i });
      i += 1;
      continue;
    }

    // Synced Block :::synced <id> [Title] ... :::
    if (/^:::synced\s+/i.test(trimmed)) {
      const startLine = i;
      const headRest = trimmed.replace(/^:::synced\s+/i, '').trim();
      const spIdx = headRest.indexOf(' ');
      const blockId = (spIdx >= 0 ? headRest.slice(0, spIdx) : headRest).trim();
      const title = (spIdx >= 0 ? headRest.slice(spIdx + 1) : blockId).trim();
      i += 1;
      const bodyLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== ':::') {
        bodyLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({
        type: 'syncedBlock',
        blockId,
        title,
        fallbackBody: bodyLines.join('\n'),
        lineIndex: startLine,
      });
      continue;
    }

    // Dynamic Embed [embed:https://...]
    const embedMatch = trimmed.match(/^\[embed:(https?:\/\/[^\s\]]+)\]$/i);
    if (embedMatch) {
      blocks.push({ type: 'embed', url: embedMatch[1].trim(), lineIndex: i });
      i += 1;
      continue;
    }

    // Linked Database View [db-view:dbId|viewId]
    const dbViewMatch = trimmed.match(/^\[db-view:([^|\]]+)(?:\|([^\]]*))?\]$/i);
    if (dbViewMatch) {
      blocks.push({
        type: 'linkedDbView',
        dbId: dbViewMatch[1].trim(),
        viewId: dbViewMatch[2]?.trim() || undefined,
        lineIndex: i,
      });
      i += 1;
      continue;
    }

    // Transclusion: ![[Note]], ![[Note#Section]], ![[Note#^blockId]], ![[doc.pdf#page=3]]
    const transMatch = trimmed.match(/^!\[\[([^\[\]\r\n|]+?)(?:#([^\]\r\n|]+))?(?:\|[^\]\r\n]*)?\]\]$/);
    if (transMatch) {
      blocks.push({
        type: 'transclusion',
        target: transMatch[1].trim(),
        section: transMatch[2]?.trim() || undefined,
        lineIndex: i,
      });
      i += 1;
      continue;
    }

    // Inline/Positioned Image: ![alt|w=60;align=center;wrap=inline;x=0;y=0](src)
    const imgParsed = parseMarkdownImageLine(trimmed);
    if (imgParsed) {
      blocks.push({ type: 'image', ...imgParsed, lineIndex: i });
      i += 1;
      continue;
    }

    // Heading
    const hm = raw.trimStart().match(/^(#{1,6})\s+(.+)$/);
    if (hm) {
      const text = hm[2].trim();
      blocks.push({
        type: 'heading',
        id: slugifyHeading(text) || `sec-${i}`,
        level: hm[1].length,
        raw: text,
        segments: parseInlineMarkdown(text),
        lineIndex: i,
      });
      i += 1;
      continue;
    }

    // GFM Table (header + separator row `| --- |`)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(lines[i + 1])
    ) {
      const splitRaw = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const alignments = splitRaw(lines[i + 1]).map((s): 'left' | 'center' | 'right' => {
        if (s.startsWith(':') && s.endsWith(':')) return 'center';
        if (s.endsWith(':')) return 'right';
        return 'left';
      });
      const headers = splitRaw(raw).map((c) => parseInlineMarkdown(c));
      const startLine = i;
      i += 2;
      const rawRows: string[][] = [];
      const rows: InlineSegment[][][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        const rawCells = splitRaw(lines[i]);
        rawRows.push(rawCells);
        rows.push(rawCells.map((c) => parseInlineMarkdown(c)));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows, alignments, rawRows, lineIndex: startLine });
      continue;
    }

    // Blockquote & Callouts (> [!INFO] Title ...)
    if (raw.trimStart().startsWith('>')) {
      const startLine = i;
      const rawQuoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        rawQuoteLines.push(lines[i].trimStart().replace(/^>\s?/, ''));
        i += 1;
      }
      const firstLine = (rawQuoteLines[0] || '').trim();
      const calloutMatch = firstLine.match(
        /^\[!(NOTE|INFO|TIP|WARNING|DANGER|CAUTION|SUCCESS|IMPORTANT|QUESTION)\](?:\s+(.*))?$/i,
      );
      if (calloutMatch) {
        const variant = calloutMatch[1].toUpperCase();
        const title = (calloutMatch[2] || variant).trim();
        const bodyLines = rawQuoteLines.slice(1).map((l) => parseInlineMarkdown(l));
        blocks.push({ type: 'callout', variant, title, lines: bodyLines, lineIndex: startLine });
      } else {
        blocks.push({
          type: 'blockquote',
          lines: rawQuoteLines.map((l) => parseInlineMarkdown(l)),
          lineIndex: startLine,
        });
      }
      continue;
    }

    // Lists & Checklists
    const listMatch = raw.match(/^(\s*)(?:([-*])\s+(?:\[([ xX])\]\s+)?|(\d+)\.\s+)(.*)$/);
    if (listMatch) {
      const startLine = i;
      const isOrdered = Boolean(listMatch[4]);
      let hasChecklist = Boolean(listMatch[3] !== undefined);
      const items: Extract<MarkdownBlock, { type: 'list' }>['items'] = [];

      while (i < lines.length) {
        const lm = lines[i].match(/^(\s*)(?:([-*])\s+(?:\[([ xX])\]\s+)?|(\d+)\.\s+)(.*)$/);
        if (!lm) break;
        const checkedVal = lm[3] !== undefined ? lm[3].toLowerCase() === 'x' : null;
        if (checkedVal !== null) hasChecklist = true;
        items.push({
          lineIndex: i,
          indent: Math.floor(lm[1].length / 2),
          ordered: Boolean(lm[4]),
          checked: checkedVal,
          segments: parseInlineMarkdown(lm[5]),
          rawText: lm[5],
        });
        i += 1;
      }

      blocks.push({
        type: 'list',
        ordered: isOrdered,
        isChecklist: hasChecklist,
        items,
        lineIndex: startLine,
      });
      continue;
    }

    // Flashcards (`Question :: Réponse` or `Q: ...` / `R: ...`)
    const fcSplit = splitFlashcardLine(raw);
    if (fcSplit) {
      blocks.push({
        type: 'flashcard',
        question: parseInlineMarkdown(fcSplit.question),
        answer: parseInlineMarkdown(fcSplit.answer),
        lineIndex: i,
      });
      i += 1;
      continue;
    }
    const qaPair = matchQaPairAt(lines, i);
    if (qaPair) {
      blocks.push({
        type: 'flashcard',
        question: parseInlineMarkdown(qaPair.question),
        answer: parseInlineMarkdown(qaPair.answer),
        lineIndex: i,
      });
      i += 2;
      continue;
    }

    // Paragraph (join consecutive plain lines until blank or structural marker)
    const startLine = i;
    const paraLines: string[] = [raw];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s|```|~~~|\$\$|>|\+\+\+|<details|\[{1,2}\s*TOC\s*\]{1,2}$|\[\^[A-Za-z0-9_-]+\]:|[-*]\s|\d+\.\s|-{3,}$|\*{3,}$)/i.test(lines[i].trimStart()) &&
      !splitFlashcardLine(lines[i]) &&
      !matchQaPairAt(lines, i)
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      segments: parseInlineMarkdown(paraLines.join('\n')),
      lineIndex: startLine,
    });
  }

  return blocks;
}

export function groupBlocksIntoSections(blocks: MarkdownBlock[]): SectionGroup[] {
  const groups: SectionGroup[] = [];
  let current: SectionGroup = { heading: null, blocks: [] };

  for (const b of blocks) {
    if (b.type === 'heading') {
      if (current.heading || current.blocks.length > 0) {
        groups.push(current);
      }
      current = { heading: b, blocks: [] };
    } else {
      current.blocks.push(b);
    }
  }
  if (current.heading || current.blocks.length > 0) {
    groups.push(current);
  }
  return groups;
}

export function buildHierarchicalTagTree(
  notes: NoteRecord[],
  tagMetas: Record<string, TagMeta>,
): TagTreeNode[] {
  const activeNotes = notes.filter((n) => !n.is_trashed && !n.is_archived);
  const counts = new Map<string, number>();

  for (const note of activeNotes) {
    const seenForNote = new Set<string>();
    for (const rawTag of note.tags) {
      const clean = rawTag.trim().toLowerCase();
      if (!clean || seenForNote.has(clean)) continue;
      seenForNote.add(clean);
      counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }
  }

  // Also ensure pinned tags from tagMetas remain visible even at 0 count
  for (const meta of Object.values(tagMetas)) {
    if (meta.pinned && !counts.has(meta.tag)) {
      counts.set(meta.tag, 0);
    }
  }

  interface MutableNode {
    fullPath: string;
    segment: string;
    directCount: number;
    totalCount: number;
    children: Map<string, MutableNode>;
  }

  const roots = new Map<string, MutableNode>();

  for (const [tagPath, cnt] of counts.entries()) {
    const segs = tagPath.split('/').filter(Boolean);
    let levelMap = roots;
    let built = '';
    for (let idx = 0; idx < segs.length; idx++) {
      const seg = segs[idx];
      built = built ? `${built}/${seg}` : seg;
      let node = levelMap.get(seg);
      if (!node) {
        node = {
          fullPath: built,
          segment: seg,
          directCount: 0,
          totalCount: 0,
          children: new Map(),
        };
        levelMap.set(seg, node);
      }
      if (idx === segs.length - 1) {
        node.directCount += cnt;
      }
      node.totalCount += cnt;
      levelMap = node.children;
    }
  }

  const freeze = (map: Map<string, MutableNode>): TagTreeNode[] =>
    Array.from(map.values())
      .map((n) => ({
        fullPath: n.fullPath,
        segment: n.segment,
        directCount: n.directCount,
        totalCount: n.totalCount,
        children: freeze(n.children),
        meta: tagMetas[n.fullPath],
      }))
      .sort((a, b) => a.segment.localeCompare(b.segment, 'fr'));

  return freeze(roots);
}

const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'join', 'inner', 'left', 'right', 'outer', 'full', 'cross', 'on',
  'group', 'by', 'order', 'having', 'limit', 'offset', 'insert', 'into', 'values', 'update',
  'set', 'delete', 'create', 'alter', 'drop', 'table', 'view', 'index', 'as', 'and', 'or',
  'not', 'null', 'is', 'in', 'distinct', 'with', 'recursive', 'union', 'all', 'case', 'when',
  'then', 'else', 'end', 'between', 'like', 'ilike', 'exists', 'over', 'partition', 'returning',
  'match', 'return', 'primary', 'key', 'references',
  'declare', 'begin', 'exception', 'others', 'loop', 'while', 'for', 'elsif', 'cursor', 'fetch',
  'open', 'close', 'pragma', 'package', 'body', 'trigger', 'procedure', 'function', 'raise',
  'commit', 'rollback', 'savepoint', 'dual', 'rownum', 'rowid', 'sysdate', 'systimestamp',
  'nvl', 'nvl2', 'decode', 'coalesce', 'connect', 'start', 'prior', 'level', 'merge', 'matched',
  'spool', 'prompt', 'serveroutput', 'linesize', 'pagesize', 'define', 'accept', 'whenever',
  'sqlerror', 'exec', 'execute', 'show', 'errors', 'off', 'exit', 'varchar2', 'number',
  'pls_integer', 'boolean', 'dbms_output', 'put_line', 'replace', 'type', 'rowtype',
]);

const CODE_KEYWORDS = new Set([
  'fn', 'pub', 'let', 'mut', 'const', 'static', 'struct', 'enum', 'impl', 'trait', 'match', 'if',
  'elif', 'else', 'for', 'while', 'loop', 'do', 'return', 'yield', 'async', 'await', 'use', 'mod',
  'function', 'func', 'def', 'sub', 'proc', 'export', 'import', 'from', 'require', 'include',
  'type', 'interface', 'class', 'extends', 'implements', 'protocol', 'data', 'val', 'var', 'final',
  'public', 'private', 'protected', 'void', 'int', 'float', 'double', 'string', 'bool', 'boolean',
  'lambda', 'try', 'catch', 'except', 'finally', 'raise', 'throw', 'switch', 'case', 'default',
  'break', 'continue', 'true', 'false', 'True', 'False', 'None', 'null', 'nil', 'undefined',
  'Some', 'Ok', 'Err', 'self', 'Self', 'this', 'super', 'package', 'namespace', 'using',
  'resource', 'module', 'entity', 'contract', 'pragma', 'local', 'then', 'end', 'begin',
]);

export interface CodeToken {
  type: 'plain' | 'keyword' | 'string' | 'number' | 'comment';
  value: string;
}

export function tokenizeCodeLine(line: string, lang: string): CodeToken[] {
  const l = lang.toLowerCase();
  const isSql = ['sql', 'oracle', 'oracle-sql', 'plsql', 'sqlplus', 'postgres', 'mysql', 'sqlite', 'tsql', 'db2', 'snowflake', 'bigquery', 'hive', 'cypher'].includes(l);
  const isHashComment = ['python', 'ruby', 'bash', 'sh', 'zsh', 'powershell', 'yaml', 'yml', 'toml', 'makefile', 'cmake', 'dockerfile', 'r', 'perl', 'julia', 'elixir', 'nginx', 'terraform', 'hcl'].includes(l);
  const isPercentComment = ['latex', 'tex', 'matlab', 'octave'].includes(l);
  const isSemiComment = ['assembly', 'asm', 'ini', 'env'].includes(l);
  const isDoubleDashComment = isSql || ['lua', 'haskell', 'vhdl', 'ada'].includes(l);

  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < line.length) {
    if (
      line.startsWith('//', i) ||
      line.startsWith('<!--', i) ||
      (isHashComment && line[i] === '#') ||
      (isDoubleDashComment && line.startsWith('--', i)) ||
      (isPercentComment && line[i] === '%') ||
      (isSemiComment && line[i] === ';')
    ) {
      tokens.push({ type: 'comment', value: line.slice(i) });
      break;
    }
    if (line[i] === '"' || line[i] === "'" || line[i] === '`') {
      const q = line[i];
      let j = i + 1;
      while (j < line.length && line[j] !== q) {
        if (line[j] === '\\' && j + 1 < line.length) j += 2;
        else j += 1;
      }
      const end = Math.min(line.length, j + 1);
      tokens.push({ type: 'string', value: line.slice(i, end) });
      i = end;
      continue;
    }
    const numMatch = line.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b/);
    if (numMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
      tokens.push({ type: 'number', value: numMatch[0] });
      i += numMatch[0].length;
      continue;
    }
    const wordMatch = line.slice(i).match(/^[$@]?[A-Za-z_][A-Za-z0-9_-]*/);
    if (wordMatch) {
      const w = wordMatch[0];
      const isVarPrefix = w.startsWith('$') || w.startsWith('@');
      const isKw = !isVarPrefix && (isSql ? SQL_KEYWORDS.has(w.toLowerCase()) : CODE_KEYWORDS.has(w));
      tokens.push({
        type: isVarPrefix ? 'string' : isKw ? 'keyword' : 'plain',
        value: w,
      });
      i += w.length;
      continue;
    }
    tokens.push({ type: 'plain', value: line[i] });
    i += 1;
  }

  return tokens;
}

/**
 * Duplique la ligne courante ou les lignes couvertes par la sélection [selStart, selEnd]
 * vers le haut ('up') ou vers le bas ('down') en conservant les bornes de sélection ajustées.
 */
export function duplicateMarkdownLines(
  text: string,
  selStart: number,
  selEnd: number,
  direction: 'up' | 'down',
): { content: string; nextSelStart: number; nextSelEnd: number } {
  const s0 = Math.max(0, Math.min(selStart, text.length));
  const e0 = Math.max(s0, Math.min(selEnd, text.length));
  const lineStart = s0 === 0 ? 0 : text.lastIndexOf('\n', s0 - 1) + 1;
  const effectiveEnd = e0 > s0 && text[e0 - 1] === '\n' ? e0 - 1 : e0;
  const rawLineEnd = text.indexOf('\n', effectiveEnd);
  const lineEnd = rawLineEnd === -1 ? text.length : rawLineEnd;
  const block = text.slice(lineStart, lineEnd);
  const nextContent = text.slice(0, lineStart) + block + '\n' + block + text.slice(lineEnd);
  const shift = direction === 'down' ? block.length + 1 : 0;
  return {
    content: nextContent,
    nextSelStart: s0 + shift,
    nextSelEnd: e0 + shift,
  };
}

/**
 * Déplace la ligne courante ou les lignes couvertes par [selStart, selEnd]
 * d'une ligne vers le haut ('up') ou vers le bas ('down').
 */
export function moveMarkdownLines(
  text: string,
  selStart: number,
  selEnd: number,
  direction: 'up' | 'down',
): { content: string; nextSelStart: number; nextSelEnd: number; moved: boolean } {
  const s0 = Math.max(0, Math.min(selStart, text.length));
  const e0 = Math.max(s0, Math.min(selEnd, text.length));
  const lineStart = s0 === 0 ? 0 : text.lastIndexOf('\n', s0 - 1) + 1;
  const effectiveEnd = e0 > s0 && text[e0 - 1] === '\n' ? e0 - 1 : e0;
  const rawLineEnd = text.indexOf('\n', effectiveEnd);
  const lineEnd = rawLineEnd === -1 ? text.length : rawLineEnd;
  const block = text.slice(lineStart, lineEnd);

  if (direction === 'up') {
    if (lineStart === 0) {
      return { content: text, nextSelStart: s0, nextSelEnd: e0, moved: false };
    }
    const prevLineEnd = lineStart - 1;
    const prevLineStart = prevLineEnd === 0 ? 0 : text.lastIndexOf('\n', prevLineEnd - 1) + 1;
    const prevLine = text.slice(prevLineStart, prevLineEnd);
    const nextContent =
      text.slice(0, prevLineStart) + block + '\n' + prevLine + text.slice(lineEnd);
    const shift = -(prevLine.length + 1);
    return {
      content: nextContent,
      nextSelStart: Math.max(0, Math.min(nextContent.length, s0 + shift)),
      nextSelEnd: Math.max(0, Math.min(nextContent.length, e0 + shift)),
      moved: true,
    };
  }

  if (lineEnd >= text.length) {
    return { content: text, nextSelStart: s0, nextSelEnd: e0, moved: false };
  }
  const nextLineStart = lineEnd + 1;
  const rawNextEnd = text.indexOf('\n', nextLineStart);
  const nextLineEnd = rawNextEnd === -1 ? text.length : rawNextEnd;
  const nextLine = text.slice(nextLineStart, nextLineEnd);
  const nextContent =
    text.slice(0, lineStart) + nextLine + '\n' + block + text.slice(nextLineEnd);
  const shift = nextLine.length + 1;
  return {
    content: nextContent,
    nextSelStart: Math.max(0, Math.min(nextContent.length, s0 + shift)),
    nextSelEnd: Math.max(0, Math.min(nextContent.length, e0 + shift)),
    moved: true,
  };
}

/**
 * Replaces the inner body of a fenced code block starting at `fenceLineIndex`
 * (e.g. ```algo ... ```) while preserving the opening/closing fence lines.
 */
export function updateFencedCodeBlockAtLine(
  content: string,
  fenceLineIndex: number,
  nextCode: string,
  nextLang?: string,
): string {
  const lines = content.split(/\r?\n/);
  const openLine = lines[fenceLineIndex];
  if (openLine === undefined) return content;
  const fenceMatch = openLine.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
  if (!fenceMatch) return content;
  const indent = fenceMatch[1];
  const fence = fenceMatch[2];
  const fenceChar = fence[0];
  let closeIdx = lines.length - 1;
  for (let i = fenceLineIndex + 1; i < lines.length; i += 1) {
    const tr = lines[i].trim();
    if (tr.startsWith(fenceChar.repeat(fence.length)) && tr.replace(new RegExp(`\\${fenceChar}`, 'g'), '') === '') {
      closeIdx = i;
      break;
    }
  }
  const nextOpenLine =
    nextLang !== undefined
      ? `${indent}${fence}${nextLang.trim()}`
      : openLine;
  const cleanBody = nextCode.replace(/\r\n/g, '\n').replace(/\n$/, '');
  const bodyLines = cleanBody ? cleanBody.split('\n') : [];
  return [...lines.slice(0, fenceLineIndex), nextOpenLine, ...bodyLines, ...lines.slice(closeIdx)].join('\n');
}

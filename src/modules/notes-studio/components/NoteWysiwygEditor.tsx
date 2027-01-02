import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Brush,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Code,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Lock,
  Network,
  Paperclip,
  Quote,
  Redo2,
  ScanLine,
  Sigma,
  SlidersHorizontal,
  Strikethrough,
  Table,
  Underline,
  Undo2,
  Workflow,
  Zap,
} from 'lucide-react';
import type { Snippet } from '../../../types';
import type { NoteAttachment, NoteRecord, NotesStudioConfig } from '../types';
import {
  useNotesTextExpander,
  type PendingEditorSnippetForm,
} from '../hooks/useNotesTextExpander';
import { useEditorToolbarExpanded } from '../hooks/useNotesEditorToolbar';
import {
  computeWindowResize,
  formatNoteImageMarkdown,
  hasRtlCharacters,
  type NoteImageAlign,
  type NoteImageWrap,
  type ResizeHandleDir,
} from '../utils/markdownEngine';
import {
  filterSlashCommands,
  type SlashCommandItem,
} from '../utils/wikiFeatures';
import {
  buildWordAutocompleteSuggestions,
  collectVaultWordIndex,
  collectWordIndexFromText,
  extractWordTokenBeforeCursor,
  type WordSuggestionItem,
} from '../utils/wordAutocomplete';
import type { SnippetMatchResult } from '../utils/snippetExpand';
import { resolveBodyFontValue, type NotesThemePreset } from '../utils/tagIconsCatalog';
import { NotebookCoverCard } from './NotebookCoverCard';
import { escapeHtml, markdownToWysiwygHtml } from '../utils/wysiwygConvert';
import {
  getPageFormatSpec,
  getPaperSurfaceCss,
  getPaperTemplateSpec,
  NOTE_PAGE_STYLE_EVENT,
  resolveEffectiveNotePageDirective,
  saveNotePageStyle,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import { AutocompletePopup, type CaretPopupAnchor } from './AutocompletePopup';
import { CodeBlockPickerModal } from './CodeBlockPickerModal';
const MathFormulaBuilderModal = React.lazy(() =>
  import('./MathFormulaBuilderModal').then((m) => ({ default: m.MathFormulaBuilderModal })),
);
const MermaidBuilderModal = React.lazy(() =>
  import('./MermaidBuilderModal').then((m) => ({ default: m.MermaidBuilderModal })),
);
const CodeBlockEditorModal = React.lazy(() =>
  import('./CodeBlockEditorModal').then((m) => ({ default: m.CodeBlockEditorModal })),
);
import {
  NoteSnippetFormPromptModal,
  NoteSnippetQuickModal,
} from './NoteSnippetQuickModal';
import { StickyNoteModal } from './StickyNoteModal';
import { BicPenToolbar } from './BicPenToolbar';
import { WordFontToolbar } from './WordFontToolbar';
import { ToolbarRichPopovers } from './ToolbarRichPopovers';

function normalizeCssColorHex(raw?: string | null): string | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(s)) return s;
  const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) {
    const h = (n: string) => Math.max(0, Math.min(255, Number(n) || 0)).toString(16).padStart(2, '0');
    return `#${h(rgb[1])}${h(rgb[2])}${h(rgb[3])}`;
  }
  return null;
}

function nodeInlineToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (el.dataset.mathInline !== undefined) return `$${el.dataset.mathInline}$`;
  if (el.dataset.wikilink !== undefined) return `[[${el.dataset.wikilink}]]`;
  if (el.dataset.kbdRaw !== undefined) return `[kbd:${el.dataset.kbdRaw}]`;
  if (el.dataset.fnRef !== undefined) return `[^${el.dataset.fnRef}]`;
  if (el.dataset.badgeLabel !== undefined) {
    const tone = el.dataset.badgeTone || 'slate';
    return `[badge:${el.dataset.badgeLabel}|${tone}]`;
  }
  if (el.dataset.progressPct !== undefined) {
    const lbl = el.dataset.progressLabel || '';
    return lbl ? `[progress:${el.dataset.progressPct}|${lbl}]` : `[progress:${el.dataset.progressPct}]`;
  }
  if (el.dataset.actionLabel !== undefined) {
    const t = el.dataset.actionType || 'add_task';
    const pl = el.dataset.actionPayload || '';
    return pl ? `[action-btn:${el.dataset.actionLabel}|${t}|${pl}]` : `[action-btn:${el.dataset.actionLabel}|${t}]`;
  }
  if (el.dataset.remindRaw !== undefined) {
    return el.dataset.remindRaw;
  }
  if (el.dataset.tag !== undefined) {
    const t = el.dataset.tag;
    return t.includes(' ') ? `#${t}#` : `#${t}`;
  }
  if (tag === 'br') return '\n';

  const inner = Array.from(el.childNodes).map(nodeInlineToMarkdown).join('');
  const explicitColorHex =
    (el.dataset.colorHex && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(el.dataset.colorHex)
      ? el.dataset.colorHex
      : null) ||
    (tag === 'font' ? normalizeCssColorHex(el.getAttribute('color')) : null) ||
    (tag === 'span' && el.style.color ? normalizeCssColorHex(el.style.color) : null);
  if (explicitColorHex) {
    if (!inner) return '';
    if (!inner.trim()) return inner;
    const shortMap: Record<string, string> = {
      '#dc2626': 'r',
      '#2563eb': 'b',
      '#16a34a': 'v',
      '#9333ea': 'p',
      '#ea580c': 'o',
    };
    const hexLower = explicitColorHex.toLowerCase();
    if (!inner.includes('{') && !inner.includes('}') && !inner.includes('\n')) {
      return `{${shortMap[hexLower] ?? hexLower}:${inner}}`;
    }
    return `[color:${hexLower}]${inner}[/color]`;
  }
  const explicitFontId = el.dataset.fontId?.trim();
  if (explicitFontId) {
    if (!inner) return '';
    return inner.trim() ? `[font:${explicitFontId}]${inner}[/font]` : inner;
  }
  if (tag === 'sup') return inner.trim() ? `<sup>${inner}</sup>` : '';
  if (tag === 'sub') return inner.trim() ? `<sub>${inner}</sub>` : '';
  if (tag === 'strong' || tag === 'b') return inner.trim() ? `**${inner}**` : '';
  if (tag === 'em' || tag === 'i') return inner.trim() ? `*${inner}*` : '';
  if (tag === 'u') return inner.trim() ? `<u>${inner}</u>` : '';
  if (tag === 's' || tag === 'strike' || tag === 'del') return inner.trim() ? `~~${inner}~~` : '';
  if (tag === 'mark') return inner.trim() ? `==${inner}==` : '';
  if (tag === 'code') return inner ? `\`${inner}\`` : '';
  if (tag === 'a') {
    const href = el.getAttribute('href') ?? '';
    return href ? `[${inner || href}](${href})` : inner;
  }
  return inner;
}

export function wysiwygDomToMarkdown(root: HTMLElement): string {
  const chunks: string[] = [];

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const txt = (child.textContent ?? '').trim();
      if (txt) chunks.push(txt);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (el.dataset.mathBlock !== undefined) {
      chunks.push(`$$\n${el.dataset.mathBlock}\n$$`);
      continue;
    }
    if (el.dataset.mermaidBlock !== undefined) {
      chunks.push(`\`\`\`mermaid\n${el.dataset.mermaidBlock}\n\`\`\``);
      continue;
    }
    if (el.dataset.tocBlock !== undefined) {
      chunks.push('[TOC]');
      continue;
    }
    if (el.dataset.columnsBlock !== undefined) {
      chunks.push(`\`\`\`columns\n${el.dataset.columnsRaw || ''}\n\`\`\``);
      continue;
    }
    if (el.dataset.timelineBlock !== undefined) {
      chunks.push(`\`\`\`timeline\n${el.dataset.timelineRaw || ''}\n\`\`\``);
      continue;
    }
    if (el.dataset.kpiBlock !== undefined) {
      chunks.push(`\`\`\`kpi\n${el.dataset.kpiRaw || ''}\n\`\`\``);
      continue;
    }
    if (el.dataset.transclusionRaw !== undefined) {
      chunks.push(el.dataset.transclusionRaw);
      continue;
    }
    if (el.dataset.embedUrl !== undefined) {
      chunks.push(`[embed:${el.dataset.embedUrl}]`);
      continue;
    }
    if (el.dataset.dbviewRaw !== undefined) {
      chunks.push(el.dataset.dbviewRaw);
      continue;
    }
    if (el.dataset.syncedId !== undefined) {
      const bodyEl = el.querySelector('[data-synced-editable="1"]') as HTMLElement | null;
      const bodyTxt = (bodyEl?.innerText ?? bodyEl?.textContent ?? el.dataset.syncedBody ?? '').trim();
      const sTitle = el.dataset.syncedTitle || el.dataset.syncedId;
      chunks.push(`:::synced ${el.dataset.syncedId} ${sTitle}\n${bodyTxt}\n:::`);
      continue;
    }
    if (el.dataset.noteImage !== undefined) {
      const src = el.dataset.imgSrc || '';
      if (src) {
        const rawH = el.dataset.imgH ? Number(el.dataset.imgH) : NaN;
        chunks.push(
          formatNoteImageMarkdown({
            alt: el.dataset.imgAlt || 'image',
            src,
            widthPct: Number(el.dataset.imgW || '65'),
            heightPx: Number.isFinite(rawH) && rawH >= 24 ? Math.round(rawH) : null,
            align: (el.dataset.imgAlign as NoteImageAlign) || 'center',
            wrap: (el.dataset.imgWrap as NoteImageWrap) || 'inline',
            x: Number(el.dataset.imgX || '0'),
            y: Number(el.dataset.imgY || '0'),
          }),
        );
      }
      continue;
    }
    if (el.dataset.fnDef !== undefined) {
      const txt = nodeInlineToMarkdown(el).replace(/^\[\^[^\]]+\]:\s*/, '').trim();
      chunks.push(`[^${el.dataset.fnDef}]: ${txt}`);
      continue;
    }
    if (el.dataset.stickyGroup !== undefined) {
      const cardEls = Array.from(el.querySelectorAll('[data-sticky-card="1"]')) as HTMLElement[];
      if (cardEls.length > 0) {
        const colors = cardEls.map((c) => c.dataset.stickyColor || 'yellow').join(',');
        const bodies = cardEls.map((c) => {
          const body = c.querySelector('[data-sticky-body="1"]') as HTMLElement | null;
          return (body?.innerText ?? body?.textContent ?? '').replace(/\r?\n$/, '').trim();
        });
        chunks.push(`\`\`\`sticky ${colors}\n${bodies.join('\n===\n')}\n\`\`\``);
      }
      continue;
    }
    if (el.dataset.calloutBlock !== undefined) {
      const variant = el.dataset.calloutVariant || 'INFO';
      const title = el.dataset.calloutTitle || variant;
      const bodyParas = Array.from(el.querySelectorAll('p')).map((p) =>
        `> ${nodeInlineToMarkdown(p).replace(/\n+/g, ' ').trim()}`,
      );
      chunks.push([`> [!${variant}] ${title}`, ...bodyParas].join('\n'));
      continue;
    }
    if (el.dataset.toggleBlock !== undefined || tag === 'details') {
      const sumEl = el.querySelector('summary');
      const bodyEl = el.querySelector('[data-toggle-body="1"]') as HTMLElement | null;
      const summaryText = (sumEl?.textContent ?? 'Détails').trim();
      const bodyText = (bodyEl?.innerText ?? bodyEl?.textContent ?? '').trim();
      chunks.push(`+++ ${summaryText}\n${bodyText}\n+++`);
      continue;
    }
    if (el.dataset.taskItem !== undefined) {
      const cb = el.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
      const span = el.querySelector('span');
      const indent = Number(el.dataset.indent || '0');
      const pad = '  '.repeat(Math.max(0, indent));
      const text = span ? nodeInlineToMarkdown(span).replace(/\n+/g, ' ').trim() : '';
      chunks.push(`${pad}- [${cb?.checked ? 'x' : ' '}] ${text}`);
      continue;
    }
    if (/^h[1-6]$/.test(tag)) {
      const lvl = Number(tag[1]);
      chunks.push(`${'#'.repeat(lvl)} ${nodeInlineToMarkdown(el).replace(/\n+/g, ' ').trim()}`);
      continue;
    }
    if (tag === 'pre') {
      const lang = el.dataset.codeLang ?? '';
      const codeText = (el.textContent ?? '').replace(/\n+$/, '');
      chunks.push(`\`\`\`${lang}\n${codeText}\n\`\`\``);
      continue;
    }
    if (tag === 'blockquote') {
      const inner = (el.innerText || '').split(/\r?\n/).map((l) => `> ${l}`).join('\n');
      chunks.push(inner);
      continue;
    }
    if (tag === 'hr') {
      chunks.push('---');
      continue;
    }
    if (tag === 'ul' || tag === 'ol') {
      const isOrdered = tag === 'ol';
      const items = Array.from(el.children)
        .map((li, idx) => `${isOrdered ? `${idx + 1}. ` : '- '}${nodeInlineToMarkdown(li).replace(/\n+/g, ' ').trim()}`)
        .join('\n');
      chunks.push(items);
      continue;
    }
    if (tag === 'table') {
      const headCells = Array.from(el.querySelectorAll('thead th')).map((th) =>
        nodeInlineToMarkdown(th).replace(/\|/g, '\\|').trim() || ' ',
      );
      if (headCells.length > 0) {
        const hdr = `| ${headCells.join(' | ')} |`;
        const sep = `| ${headCells.map(() => '---').join(' | ')} |`;
        const rows = Array.from(el.querySelectorAll('tbody tr')).map((tr) => {
          const cells = Array.from(tr.querySelectorAll('td')).map(
            (td) => nodeInlineToMarkdown(td).replace(/\|/g, '\\|').trim() || ' ',
          );
          return `| ${cells.join(' | ')} |`;
        });
        chunks.push([hdr, sep, ...rows].join('\n'));
      }
      continue;
    }

    const pText = nodeInlineToMarkdown(el).replace(/\n+$/, '');
    if (pText.trim() || chunks.length > 0) {
      chunks.push(pText);
    }
  }

  // Collapse task consecutive lines tightly and blocks with blank lines
  const finalLines: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    const prev = chunks[i - 1];
    const bothTasks =
      prev !== undefined &&
      /^\s*- \[[ xX]\] /.test(prev) &&
      /^\s*- \[[ xX]\] /.test(cur);
    if (i > 0) finalLines.push(bothTasks ? cur : `\n${cur}`);
    else finalLines.push(cur);
  }
  return finalLines.join('\n').replace(/\n{3,}/g, '\n\n');
}

interface NoteWysiwygEditorProps {
  note: NoteRecord;
  title: string;
  content: string;
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  attachments: NoteAttachment[];
  attachmentUrls?: Record<string, string>;
  hideAttachmentStrip?: boolean;
  allNotes?: NoteRecord[];
  onDropFiles?: (files: FileList) => void;
  onChangeTitle: (val: string) => void;
  onChangeContent: (val: string) => void;
  onFlushSave?: () => void;
  onAttachFile: () => void;
  onOpenSketchPad: () => void;
  onOpenWebcam: () => void;
  onScanWia: () => void;
  onOpenTableModal: () => void;
  onPasteImageDataUrl?: (dataUrl: string) => void;
  onLoadAttachmentPreview?: (att: NoteAttachment) => void;
  onEditSketch?: (att: NoteAttachment) => void;
  onCropAttachment?: (att: NoteAttachment) => void;
  onRunOcr?: (att: NoteAttachment) => void;
  onOpenAttachmentOs?: (att: NoteAttachment) => void;
  onRemoveAttachment?: (att: NoteAttachment) => void;
  onRequestUnlock: () => void;
}

export const NoteWysiwygEditor: React.FC<NoteWysiwygEditorProps> = ({
  note,
  title,
  content,
  theme,
  config,
  attachments,
  attachmentUrls = {},
  hideAttachmentStrip: _hideAttachmentStrip = false,
  allNotes = [],
  onDropFiles,
  onChangeTitle,
  onChangeContent,
  onFlushSave,
  onAttachFile,
  onOpenSketchPad,
  onOpenWebcam,
  onScanWia,
  onOpenTableModal,
  onPasteImageDataUrl,
  onLoadAttachmentPreview: _onLoadAttachmentPreview,
  onEditSketch,
  onCropAttachment,
  onRunOcr: _onRunOcr,
  onOpenAttachmentOs: _onOpenAttachmentOs,
  onRemoveAttachment: _onRemoveAttachment,
  onRequestUnlock,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const activeCellRef = useRef<HTMLTableCellElement | null>(null);
  const lastEmittedMdRef = useRef<string>('');
  const [inTable, setInTable] = useState(false);
  const [showMathBuilder, setShowMathBuilder] = useState(false);
  const [showCodePicker, setShowCodePicker] = useState(false);
  const [showStickyModal, setShowStickyModal] = useState(false);
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [showMermaidBuilder, setShowMermaidBuilder] = useState(false);
  const [codeIdeInit, setCodeIdeInit] = useState<{ lang: string; code: string } | null>(null);
  const [dragFilesOver, setDragFilesOver] = useState(false);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const slashRangeRef = useRef<Range | null>(null);
  const [wordItems, setWordItems] = useState<WordSuggestionItem[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [acAnchor, setAcAnchor] = useState<CaretPopupAnchor | null>(null);
  const wordRangeRef = useRef<Range | null>(null);
  const wordAutocompleteEnabled = config.word_autocomplete ?? true;
  const vaultWordsIndex = useMemo(
    () => collectVaultWordIndex(allNotes, note.id),
    [allNotes, note.id],
  );
  const [pendingSnippetForm, setPendingSnippetForm] = useState<PendingEditorSnippetForm | null>(null);
  const [selectedImgEl, setSelectedImgEl] = useState<HTMLElement | null>(null);
  const savedWysiwygRangeRef = useRef<Range | null>(null);
  const [toolbarExpanded, toggleToolbarExpanded] = useEditorToolbarExpanded();

  const {
    snippets,
    config: expanderConfig,
    saveSnippet,
    deleteSnippet,
    matchBeforeCursor,
    resolveSnippet,
  } = useNotesTextExpander();

  const getCellFromSelection = (root: HTMLDivElement): HTMLTableCellElement | null => {
    const sel = window.getSelection();
    const anchor = sel?.anchorNode;
    if (!anchor) return null;
    const anchorEl =
      anchor.nodeType === Node.ELEMENT_NODE ? (anchor as HTMLElement) : anchor.parentElement;
    if (!anchorEl || !root.contains(anchorEl)) return null;
    const cell = anchorEl.closest('td, th') as HTMLTableCellElement | null;
    return cell && root.contains(cell) ? cell : null;
  };

  const refreshActiveTableCell = () => {
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    const anchor = sel?.anchorNode;
    const anchorEl = anchor
      ? anchor.nodeType === Node.ELEMENT_NODE ? (anchor as HTMLElement) : anchor.parentElement
      : null;

    if (anchorEl && root.contains(anchorEl)) {
      const cell = anchorEl.closest('td, th') as HTMLTableCellElement | null;
      if (cell && root.contains(cell)) {
        activeCellRef.current = cell;
        setInTable(true);
      } else {
        // Cursor is explicitly inside the editor outside any table: clear stale reference.
        activeCellRef.current = null;
        setInTable(false);
      }
      return;
    }

    if (activeCellRef.current && root.contains(activeCellRef.current)) {
      setInTable(true);
    } else {
      activeCellRef.current = null;
      setInTable(false);
    }
  };

  const focusTableCell = (cell: HTMLTableCellElement | null) => {
    activeCellRef.current = cell;
    setInTable(Boolean(cell));
    if (!cell) return;
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  };

  const mutateActiveTable = (action: 'add_row' | 'del_row' | 'add_col' | 'del_col') => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return;
    // Target ONLY the table where the cursor is actually placed; never fall back to the first table.
    const cell =
      getCellFromSelection(root) ??
      (activeCellRef.current && root.contains(activeCellRef.current) ? activeCellRef.current : null);
    const table = cell?.closest('table') as HTMLTableElement | null;
    if (!table || !cell) return;

    const currentRow = cell.closest('tr') as HTMLTableRowElement | null;
    const colIndex = Math.max(0, cell.cellIndex);
    const headRow = table.querySelector('thead tr') as HTMLTableRowElement | null;
    const tbody = table.querySelector('tbody') as HTMLTableSectionElement | null;
    const bodyRows = Array.from(tbody?.querySelectorAll('tr') ?? []);
    const colCount = Math.max(
      1,
      headRow?.children.length ?? bodyRows[0]?.children.length ?? 1,
    );

    if (action === 'add_row') {
      const tr = document.createElement('tr');
      const baseIndex = bodyRows.length * colCount;
      for (let i = 0; i < colCount; i++) {
        const td = document.createElement('td');
        td.textContent = `Donnée ${baseIndex + i + 1}`;
        tr.appendChild(td);
      }
      // Always append new rows at the bottom of the active table.
      if (tbody) {
        tbody.appendChild(tr);
      } else {
        table.appendChild(tr);
      }
      const nextCell = (tr.cells[Math.min(colIndex, tr.cells.length - 1)] as HTMLTableCellElement | undefined) ?? null;
      focusTableCell(nextCell);
    } else if (action === 'del_row') {
      // Delete strictly the body row where the cursor is currently located.
      if (!currentRow || currentRow.parentElement !== tbody || bodyRows.length <= 1) return;
      const rowIdx = bodyRows.indexOf(currentRow);
      currentRow.remove();
      const remainingRows = Array.from(tbody?.querySelectorAll('tr') ?? []);
      const nextRow = remainingRows[Math.min(rowIdx, remainingRows.length - 1)];
      const nextCell =
        (nextRow?.cells[Math.min(colIndex, (nextRow?.cells.length ?? 1) - 1)] as HTMLTableCellElement | undefined) ??
        null;
      focusTableCell(nextCell);
    } else if (action === 'add_col') {
      const nextColNum = colCount + 1;
      // Always append new columns at the far right of the active table.
      if (headRow) {
        const th = document.createElement('th');
        th.textContent = `Titre ${nextColNum}`;
        headRow.appendChild(th);
      }
      for (const [rIdx, br] of bodyRows.entries()) {
        const td = document.createElement('td');
        td.textContent = `Donnée ${(rIdx + 1) * nextColNum}`;
        br.appendChild(td);
      }
      const targetRow = currentRow ?? headRow;
      const nextCell =
        (targetRow?.cells[targetRow.cells.length - 1] as HTMLTableCellElement | undefined) ?? null;
      focusTableCell(nextCell);
    } else if (action === 'del_col') {
      if (colCount <= 1) return;
      const rowIsHeader = currentRow === headRow;
      if (headRow && headRow.children[colIndex]) {
        headRow.children[colIndex].remove();
      }
      for (const br of bodyRows) {
        if (br.children[colIndex]) {
          br.children[colIndex].remove();
        }
      }
      const nextCol = Math.min(colIndex, colCount - 2);
      const targetRow = rowIsHeader ? headRow : currentRow;
      const nextCell =
        (targetRow?.cells[nextCol] as HTMLTableCellElement | undefined) ?? null;
      focusTableCell(nextCell);
    }

    if (!table.nextElementSibling) {
      const trailingP = document.createElement('p');
      trailingP.appendChild(document.createElement('br'));
      table.after(trailingP);
    }

    syncFromDom();
  };

  /** Escapes the current table/code/blockquote onto a real paragraph below so you never get trapped. */
  const exitCurrentBlock = (explicitBlock?: HTMLElement | null) => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return;
    const sel = window.getSelection();
    const anchorEl = sel?.anchorNode
      ? sel.anchorNode.nodeType === Node.ELEMENT_NODE
        ? (sel.anchorNode as HTMLElement)
        : sel.anchorNode.parentElement
      : null;
    const block =
      explicitBlock ??
      (anchorEl?.closest('table, pre, blockquote, [data-callout-block="1"]') as HTMLElement | null) ??
      (activeCellRef.current?.closest('table') as HTMLElement | null);
    if (!block || !root.contains(block)) return;

    let targetP = block.nextElementSibling as HTMLElement | null;
    if (!targetP || (targetP.tagName.toLowerCase() !== 'p' && targetP.tagName.toLowerCase() !== 'div') || targetP.dataset.noteImage !== undefined) {
      targetP = document.createElement('p');
      targetP.appendChild(document.createElement('br'));
      block.after(targetP);
    }
    const r = document.createRange();
    r.setStart(targetP, 0);
    r.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(r);
    activeCellRef.current = null;
    setInTable(false);
    targetP.scrollIntoView({ block: 'nearest' });
    syncFromDom();
  };

  const applySelectedImgPatch = (
    patch: Partial<{ widthPct: number; heightPx: number | null; align: NoteImageAlign; wrap: NoteImageWrap; x: number; y: number }>,
  ) => {
    const fig = selectedImgEl;
    if (!fig || !editorRef.current?.contains(fig) || note.is_read_only) return;
    const w = patch.widthPct !== undefined ? Math.max(15, Math.min(100, Math.round(patch.widthPct))) : Number(fig.dataset.imgW || '65');
    const curRawH = fig.dataset.imgH ? Number(fig.dataset.imgH) : NaN;
    const curH = Number.isFinite(curRawH) && curRawH >= 24 ? Math.round(curRawH) : null;
    const h =
      patch.heightPx !== undefined
        ? patch.heightPx != null && patch.heightPx >= 24
          ? Math.max(36, Math.min(1600, Math.round(patch.heightPx)))
          : null
        : curH;
    const align = patch.align ?? ((fig.dataset.imgAlign as NoteImageAlign) || 'center');
    const wrap = patch.wrap ?? ((fig.dataset.imgWrap as NoteImageWrap) || 'inline');
    const x = patch.x !== undefined ? Math.round(patch.x) : Number(fig.dataset.imgX || '0');
    const y = patch.y !== undefined ? Math.round(patch.y) : Number(fig.dataset.imgY || '0');
    fig.dataset.imgW = String(w);
    if (h != null) {
      fig.dataset.imgH = String(h);
    } else {
      delete fig.dataset.imgH;
    }
    fig.dataset.imgAlign = align;
    fig.dataset.imgWrap = wrap;
    fig.dataset.imgX = String(x);
    fig.dataset.imgY = String(y);
    fig.style.width = `${w}%`;
    fig.style.float = wrap === 'float-left' ? 'left' : wrap === 'float-right' ? 'right' : 'none';
    fig.style.transform = wrap === 'free' ? `translate(${x}px, ${y}px)` : 'none';
    fig.style.zIndex = wrap === 'free' ? '15' : '1';
    fig.style.margin =
      wrap === 'float-left'
        ? '4px 16px 10px 0'
        : wrap === 'float-right'
        ? '4px 0 10px 16px'
        : wrap === 'free'
        ? '8px 0'
        : align === 'left'
        ? '8px auto 8px 0'
        : align === 'right'
        ? '8px 0 8px auto'
        : '8px auto';
    const imgEl = fig.querySelector('img') as HTMLImageElement | null;
    if (imgEl) {
      imgEl.style.height = h != null ? `${h}px` : 'auto';
      imgEl.style.objectFit = h != null ? 'fill' : 'contain';
    }
    const cap = fig.querySelector('figcaption');
    if (cap) cap.textContent = `${fig.dataset.imgAlt || 'image'} (${w}%${h != null ? ` × ${h}px` : ''} · ${wrap})`;
    syncFromDom();
  };

  useEffect(() => {
    const root = editorRef.current;
    if (!root) return;
    root.querySelectorAll('figure[data-note-image="1"]').forEach((node) => {
      const fig = node as HTMLElement;
      if (selectedImgEl === fig) {
        fig.dataset.imgSelected = '1';
      } else {
        delete fig.dataset.imgSelected;
      }
    });
  }, [selectedImgEl]);

  const isRtl =
    note.direction === 'rtl' || (note.direction === 'auto' && hasRtlCharacters(content));

  const initializedNoteIdRef = useRef<string>('');

  const contentRef = useRef<string>(content);
  contentRef.current = content;

  const [pageStyleRev, setPageStyleRev] = useState(0);
  const [bicPenColor, setBicPenColor] = useState<string | null>(null);
  useEffect(() => {
    const handler = () => setPageStyleRev((r) => r + 1);
    window.addEventListener(NOTE_PAGE_STYLE_EVENT, handler);
    return () => window.removeEventListener(NOTE_PAGE_STYLE_EVENT, handler);
  }, []);

  const pageDir = useMemo(() => resolveEffectiveNotePageDirective(note.id, content), [note.id, content, pageStyleRev]);
  const effectiveLayoutMode: PageLayoutMode = pageDir.mode ?? config.page_layout_mode ?? 'continuous';
  const effectivePageFormat: PageFormatId = (pageDir.format ?? config.page_format ?? 'a4_portrait') as PageFormatId;
  const effectivePaperTpl: PaperTemplateId = (pageDir.template ?? config.paper_template ?? 'blank') as PaperTemplateId;
  const effectivePaperTint: PaperTintId = (pageDir.tint ?? config.paper_tint ?? 'theme') as PaperTintId;
  const effectiveFontFamily = resolveBodyFontValue(pageDir.font, config.font_body);
  const effectiveFontSizePx = pageDir.size ?? config.font_size_px;
  const effectiveCover = pageDir.cover ?? 'none';
  const formatSpec = useMemo(() => getPageFormatSpec(effectivePageFormat), [effectivePageFormat]);
  const templateSpec = useMemo(() => getPaperTemplateSpec(effectivePaperTpl), [effectivePaperTpl]);
  const exactLineHeightPx = Math.max(16, Math.round(effectiveFontSizePx * config.line_height));
  const paperCss = useMemo(
    () => getPaperSurfaceCss(effectivePaperTpl, effectivePaperTint, theme, exactLineHeightPx),
    [effectivePaperTpl, effectivePaperTint, theme, exactLineHeightPx],
  );
  const hasStyledPaper = effectivePaperTpl !== 'blank' || effectivePaperTint !== 'theme';
  const leftPaperPadPx =
    effectivePaperTpl === 'cornell' || effectivePaperTpl === 'cornell_grid'
      ? 196
      : effectivePaperTpl === 'seyes' ||
          effectivePaperTpl === 'exam_sheet' ||
          effectivePaperTpl === 'ecn_item' ||
          effectivePaperTpl === 'medical_soap' ||
          effectivePaperTpl === 'prescription'
        ? 84
        : undefined;

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (initializedNoteIdRef.current !== note.id || content !== lastEmittedMdRef.current) {
      const cleanHtmlSrc = content.replace(/<!--\s*page-style:[^>]+-->\s*/gi, '');
      el.innerHTML = markdownToWysiwygHtml(cleanHtmlSrc, attachmentUrls);
      lastEmittedMdRef.current = content;
      initializedNoteIdRef.current = note.id;
      setSelectedImgEl(null);
    }
  }, [content, note.id]);

  // Hydrate newly loaded attachmentUrls into inline images without blowing away cursor
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const figures = el.querySelectorAll('figure[data-img-att-id]');
    figures.forEach((fig) => {
      const attId = (fig as HTMLElement).dataset.imgAttId || '';
      const url = attId ? attachmentUrls[attId] : '';
      const img = fig.querySelector('img');
      if (url && img && img.getAttribute('src') !== url) {
        img.setAttribute('src', url);
      }
    });
  }, [attachmentUrls]);

  const syncFromDom = () => {
    const el = editorRef.current;
    if (!el || note.is_read_only || note.is_locked) return;
    const bodyMd = wysiwygDomToMarkdown(el);
    const dirMatch = contentRef.current.match(/^\s*(<!--\s*page-style:[^>]+-->)\s*/i);
    const nextMd = dirMatch ? `${dirMatch[1]}\n\n${bodyMd}` : bodyMd;
    lastEmittedMdRef.current = nextMd;
    onChangeContent(nextMd);
  };

  const restoreOrGetWysiwygRange = (): { root: HTMLElement; sel: Selection; range: Range } | null => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return null;
    const saved =
      savedWysiwygRangeRef.current && root.contains(savedWysiwygRangeRef.current.commonAncestorContainer)
        ? savedWysiwygRangeRef.current
        : null;
    root.focus();
    const sel = window.getSelection();
    if (!sel) return null;
    if (saved) {
      sel.removeAllRanges();
      sel.addRange(saved);
      savedWysiwygRangeRef.current = null;
    }
    if (sel.rangeCount === 0 || !root.contains(sel.anchorNode)) {
      const r = document.createRange();
      r.selectNodeContents(root);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    return { root, sel, range: sel.getRangeAt(0) };
  };

  const applyWysiwygPenColor = (rawHex: string) => {
    const hex = normalizeCssColorHex(rawHex) ?? '#dc2626';
    const ctx = restoreOrGetWysiwygRange();
    if (!ctx) return;
    const { root, sel, range } = ctx;
    if (!root.contains(range.commonAncestorContainer)) return;

    if (!range.collapsed) {
      const span = document.createElement('span');
      span.dataset.colorHex = hex;
      span.style.color = hex;
      const frag = range.extractContents();
      frag.querySelectorAll('span[data-color-hex], font[color]').forEach((child) => {
        while (child.firstChild) child.parentNode?.insertBefore(child.firstChild, child);
        child.parentNode?.removeChild(child);
      });
      span.appendChild(frag);
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(span);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      syncFromDom();
      return;
    }

    // If caret is inside a single word in a text node, color that word in 1 click
    if (range.startContainer.nodeType === Node.TEXT_NODE) {
      const txt = range.startContainer.textContent ?? '';
      const pos = range.startOffset;
      if (pos > 0 && pos < txt.length && !/\s/.test(txt[pos - 1]) && !/\s/.test(txt[pos])) {
        let s = pos;
        let e = pos;
        while (s > 0 && !/\s/.test(txt[s - 1])) s -= 1;
        while (e < txt.length && !/\s/.test(txt[e])) e += 1;
        if (e > s) {
          const wordRange = document.createRange();
          wordRange.setStart(range.startContainer, s);
          wordRange.setEnd(range.startContainer, e);
          const span = document.createElement('span');
          span.dataset.colorHex = hex;
          span.style.color = hex;
          span.appendChild(wordRange.extractContents());
          wordRange.insertNode(span);
          const afterR = document.createRange();
          afterR.selectNodeContents(span);
          afterR.collapse(false);
          sel.removeAllRanges();
          sel.addRange(afterR);
          syncFromDom();
          return;
        }
      }
    }

    setBicPenColor(hex);
  };

  const exitWysiwygColorSpan = (sel: Selection, colorEl: HTMLElement) => {
    const spacer = document.createTextNode('\u200B');
    colorEl.after(spacer);
    const r = document.createRange();
    r.setStart(spacer, 1);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
  };

  const clearWysiwygPenColor = () => {
    setBicPenColor(null);
    const ctx = restoreOrGetWysiwygRange();
    if (!ctx) return;
    const { sel, range } = ctx;
    if (!range.collapsed) {
      const ancestor =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;
      const enclosing = ancestor?.closest('span[data-color-hex], font[color]') as HTMLElement | null;
      if (enclosing && enclosing.textContent === range.toString()) {
        const parent = enclosing.parentNode;
        while (enclosing.firstChild) parent?.insertBefore(enclosing.firstChild, enclosing);
        parent?.removeChild(enclosing);
        syncFromDom();
        return;
      }
      const frag = range.extractContents();
      frag.querySelectorAll('span[data-color-hex], font[color]').forEach((child) => {
        while (child.firstChild) child.parentNode?.insertBefore(child.firstChild, child);
        child.parentNode?.removeChild(child);
      });
      range.insertNode(frag);
      syncFromDom();
      return;
    }
    const anchorEl =
      sel.anchorNode?.nodeType === Node.ELEMENT_NODE
        ? (sel.anchorNode as HTMLElement)
        : sel.anchorNode?.parentElement ?? null;
    const enclosing = anchorEl?.closest('span[data-color-hex], font[color]') as HTMLElement | null;
    if (enclosing) exitWysiwygColorSpan(sel, enclosing);
  };

  const applyWysiwygWordFont = (fontId: string) => {
    const ctx = restoreOrGetWysiwygRange();
    if (!ctx) return;
    const { sel, range } = ctx;
    const family = resolveBodyFontValue(fontId);

    const wrapRange = (targetRange: Range, collapseToEnd: boolean) => {
      const span = document.createElement('span');
      span.dataset.fontId = fontId;
      span.style.fontFamily = family;
      const frag = targetRange.extractContents();
      frag.querySelectorAll('span[data-font-id]').forEach((child) => {
        while (child.firstChild) child.parentNode?.insertBefore(child.firstChild, child);
        child.parentNode?.removeChild(child);
      });
      span.appendChild(frag);
      targetRange.insertNode(span);
      const nextR = document.createRange();
      nextR.selectNodeContents(span);
      if (collapseToEnd) nextR.collapse(false);
      sel.removeAllRanges();
      sel.addRange(nextR);
      syncFromDom();
    };

    if (!range.collapsed) {
      wrapRange(range, false);
      return;
    }

    if (range.startContainer.nodeType === Node.TEXT_NODE) {
      const txt = range.startContainer.textContent ?? '';
      const pos = range.startOffset;
      if (pos > 0 && pos < txt.length && !/\s/.test(txt[pos - 1]) && !/\s/.test(txt[pos])) {
        let s = pos;
        let e = pos;
        while (s > 0 && !/\s/.test(txt[s - 1])) s -= 1;
        while (e < txt.length && !/\s/.test(txt[e])) e += 1;
        if (e > s) {
          const wordRange = document.createRange();
          wordRange.setStart(range.startContainer, s);
          wordRange.setEnd(range.startContainer, e);
          wrapRange(wordRange, true);
        }
      }
    }
  };

  const clearWysiwygWordFont = () => {
    const ctx = restoreOrGetWysiwygRange();
    if (!ctx) return;
    const { sel, range } = ctx;
    if (!range.collapsed) {
      const ancestor =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? (range.commonAncestorContainer as HTMLElement)
          : range.commonAncestorContainer.parentElement;
      const enclosing = ancestor?.closest('span[data-font-id]') as HTMLElement | null;
      if (enclosing && enclosing.textContent === range.toString()) {
        const parent = enclosing.parentNode;
        while (enclosing.firstChild) parent?.insertBefore(enclosing.firstChild, enclosing);
        parent?.removeChild(enclosing);
        syncFromDom();
        return;
      }
      const frag = range.extractContents();
      frag.querySelectorAll('span[data-font-id]').forEach((child) => {
        while (child.firstChild) child.parentNode?.insertBefore(child.firstChild, child);
        child.parentNode?.removeChild(child);
      });
      range.insertNode(frag);
      syncFromDom();
      return;
    }
    const anchorEl =
      sel.anchorNode?.nodeType === Node.ELEMENT_NODE
        ? (sel.anchorNode as HTMLElement)
        : sel.anchorNode?.parentElement ?? null;
    const enclosing = anchorEl?.closest('span[data-font-id]') as HTMLElement | null;
    if (enclosing) {
      const parent = enclosing.parentNode;
      while (enclosing.firstChild) parent?.insertBefore(enclosing.firstChild, enclosing);
      parent?.removeChild(enclosing);
      syncFromDom();
    }
  };

  const exec = (cmd: string, val?: string) => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return;
    root.focus();
    const sel = window.getSelection();
    if (sel && savedWysiwygRangeRef.current && root.contains(savedWysiwygRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedWysiwygRangeRef.current);
      savedWysiwygRangeRef.current = null;
    }
    document.execCommand(cmd, false, val);
    syncFromDom();
  };

  const insertSnippetViaMarkdown = (snippet: string) => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return;
    const trimSnip = snippet.trim();
    const isSingleLineInline =
      !trimSnip.includes('\n') &&
      !/^(#{1,6}\s|```|~~~|\$\$|>|\+\+\+|-\s|\*\s|\d+\.\s|\|\s|---|!\[\[|\[db-view:|\[embed:|:::synced)/.test(trimSnip);

    root.focus();
    const sel = window.getSelection();
    if (sel) {
      if (savedWysiwygRangeRef.current && root.contains(savedWysiwygRangeRef.current.commonAncestorContainer)) {
        sel.removeAllRanges();
        sel.addRange(savedWysiwygRangeRef.current);
      } else if (!sel.rangeCount || !root.contains(sel.anchorNode)) {
        const endRange = document.createRange();
        endRange.selectNodeContents(root);
        endRange.collapse(false);
        sel.removeAllRanges();
        sel.addRange(endRange);
      }
      if (isSingleLineInline) {
        const temp = document.createElement('div');
        temp.innerHTML = markdownToWysiwygHtml(trimSnip);
        const firstP = temp.firstElementChild;
        const innerHtml = firstP && (firstP.tagName === 'P' || firstP.tagName === 'DIV') ? firstP.innerHTML : temp.innerHTML;
        document.execCommand('insertHTML', false, `${innerHtml}&nbsp;`);
        savedWysiwygRangeRef.current = null;
        syncFromDom();
        return;
      }
      // Block-level snippet: insert rendered HTML at current block or append cleanly
      const blockHtml = markdownToWysiwygHtml(trimSnip, attachmentUrls);
      document.execCommand('insertHTML', false, blockHtml);
      savedWysiwygRangeRef.current = null;
      syncFromDom();
      return;
    }

    const nextMd = `${content.replace(/\n+$/, '')}\n${snippet}`;
    lastEmittedMdRef.current = '';
    onChangeContent(nextMd);
  };

  /** Converts live Markdown shortcuts (`# `, `## `, `### `, `- `, `1. `, `- [ ] `, `> `, `--- `) when typed in Direct mode. */
  const tryAutoFormatDirectMarkdownLine = (): boolean => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || !sel.isCollapsed || !sel.anchorNode || !root.contains(sel.anchorNode)) return false;
    if (sel.anchorNode.nodeType !== Node.TEXT_NODE) return false;
    const textNode = sel.anchorNode as Text;
    let blockEl = textNode.parentElement?.closest('p, div') as HTMLElement | null;
    if (blockEl === root || !blockEl) {
      // Bare text node directly inside contentEditable root: wrap in <p> first
      if (textNode.parentElement !== root) return false;
      const wrapper = document.createElement('p');
      textNode.replaceWith(wrapper);
      wrapper.appendChild(textNode);
      blockEl = wrapper;
    }
    if (!root.contains(blockEl) || blockEl === root) return false;
    if (blockEl.closest('pre, table, details, [data-task-item], [data-callout-block]')) return false;

    const beforeCaret = (textNode.textContent ?? '').slice(0, sel.anchorOffset).replace(/\u00a0/g, ' ');
    const fullText = (blockEl.textContent ?? '').replace(/\u00a0/g, ' ');
    if (beforeCaret !== fullText) return false;

    const replaceBlockWithElement = (el: HTMLElement, focusEl: Node, focusOffset = 0) => {
      blockEl.replaceWith(el);
      const r = document.createRange();
      r.setStart(focusEl, focusOffset);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      syncFromDom();
    };

    const hMatch = beforeCaret.match(/^(#{1,3})\s$/);
    if (hMatch) {
      const h = document.createElement(`h${hMatch[1].length}`);
      h.appendChild(document.createElement('br'));
      replaceBlockWithElement(h, h, 0);
      return true;
    }
    if (beforeCaret === '- [ ] ' || beforeCaret === '[] ') {
      const div = document.createElement('div');
      div.dataset.taskItem = '1';
      div.dataset.indent = '0';
      div.style.cssText = 'display:flex;align-items:flex-start;gap:8px;margin:4px 0;';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.style.cssText = 'margin-top:4px;cursor:pointer;';
      const span = document.createElement('span');
      span.style.flex = '1';
      span.appendChild(document.createTextNode(' '));
      div.append(cb, span);
      replaceBlockWithElement(div, span.firstChild!, 0);
      return true;
    }
    if (beforeCaret === '- ' || beforeCaret === '* ') {
      textNode.textContent = '';
      document.execCommand('insertUnorderedList', false);
      syncFromDom();
      return true;
    }
    if (/^1\.\s$/.test(beforeCaret)) {
      textNode.textContent = '';
      document.execCommand('insertOrderedList', false);
      syncFromDom();
      return true;
    }
    if (beforeCaret === '> ') {
      textNode.textContent = '';
      document.execCommand('formatBlock', false, 'blockquote');
      syncFromDom();
      return true;
    }
    if (/^-{3,}\s?$/.test(beforeCaret)) {
      const hr = document.createElement('hr');
      const p = document.createElement('p');
      p.appendChild(document.createElement('br'));
      blockEl.replaceWith(hr, p);
      const r = document.createRange();
      r.setStart(p, 0);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      syncFromDom();
      return true;
    }
    return false;
  };

  const insertPlainTextAtRange = (range: Range | null, text: string) => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return;
    root.focus();
    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      if (range && root.contains(range.commonAncestorContainer)) {
        sel.addRange(range);
      } else {
        const endRange = document.createRange();
        endRange.selectNodeContents(root);
        endRange.collapse(false);
        sel.addRange(endRange);
      }
      document.execCommand('insertText', false, text);
    }
    syncFromDom();
  };

  const tryExpandWysiwygSnippet = async (delimiterTriggered: boolean): Promise<boolean> => {
    const root = editorRef.current;
    if (!root || note.is_read_only || note.is_locked) return false;
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || !sel.anchorNode) return false;
    if (!root.contains(sel.anchorNode) || sel.anchorNode.nodeType !== Node.TEXT_NODE) return false;

    const textNode = sel.anchorNode as Text;
    const endOffset = sel.anchorOffset;
    const rawText = textNode.textContent ?? '';
    const before = rawText.slice(0, endOffset);
    const match: SnippetMatchResult | null = matchBeforeCursor(before, delimiterTriggered);
    if (!match) return false;

    const startOffset = Math.max(0, endOffset - match.replaceLen);
    const range = document.createRange();
    range.setStart(textNode, startOffset);
    range.setEnd(textNode, endOffset);

    try {
      const res = await resolveSnippet(match.snippet.id);
      if (res.pending_fields.length > 0) {
        savedWysiwygRangeRef.current = range;
        setPendingSnippetForm({
          snippet: match.snippet,
          fields: res.pending_fields,
        });
        return true;
      }
      if (res.expanded) {
        insertPlainTextAtRange(range, res.expanded);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  };

  const insertChosenSnippet = async (snippet: Snippet) => {
    const sel = window.getSelection();
    const curRange = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    const res = await resolveSnippet(snippet.id);
    if (res.pending_fields.length > 0) {
      savedWysiwygRangeRef.current = curRange;
      setPendingSnippetForm({
        snippet,
        fields: res.pending_fields,
      });
      return;
    }
    insertPlainTextAtRange(savedWysiwygRangeRef.current ?? curRange, res.expanded);
    savedWysiwygRangeRef.current = null;
  };

  const slashItems = slashQuery !== null ? filterSlashCommands(slashQuery).slice(0, 9) : [];

  const measureCaretAnchor = (): CaretPopupAnchor | null => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const r = sel.getRangeAt(0).cloneRange();
    r.collapse(true);
    const rect = r.getBoundingClientRect();
    if (rect && (rect.height > 0 || rect.top > 0 || rect.left > 0)) {
      return { left: rect.left, top: rect.top, lineHeight: rect.height || 20 };
    }
    return null;
  };

  const detectWysiwygWord = (force = false) => {
    if (!force && !wordAutocompleteEnabled) {
      setWordItems([]);
      wordRangeRef.current = null;
      return;
    }
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || !sel.isCollapsed || !sel.anchorNode || !root.contains(sel.anchorNode)) {
      setWordItems([]);
      wordRangeRef.current = null;
      return;
    }
    if (sel.anchorNode.nodeType !== Node.TEXT_NODE) {
      setWordItems([]);
      wordRangeRef.current = null;
      return;
    }
    const textNode = sel.anchorNode as Text;
    const endOffset = sel.anchorOffset;
    const before = (textNode.textContent ?? '').slice(0, endOffset);
    const tok = extractWordTokenBeforeCursor(before, force);
    if (!tok && !force) {
      setWordItems([]);
      wordRangeRef.current = null;
      return;
    }

    const query = tok ? tok.token : '';
    const startOffset = tok ? Math.max(0, endOffset - query.length) : endOffset;
    const range = document.createRange();
    range.setStart(textNode, startOffset);
    range.setEnd(textNode, endOffset);

    const noteWords = collectWordIndexFromText(root.innerText || content);
    if (query) {
      const own = noteWords.get(query);
      if (own) {
        if (own.count <= 1) noteWords.delete(query);
        else own.count -= 1;
      }
    }

    const items = buildWordAutocompleteSuggestions({
      query,
      isSnippetPrefix: tok?.isSnippetPrefix ?? false,
      noteWords,
      vaultWords: vaultWordsIndex,
      snippets,
      maxResults: force ? 12 : 10,
    });

    if (items.length === 0) {
      setWordItems([]);
      wordRangeRef.current = null;
      return;
    }

    wordRangeRef.current = range;
    setWordItems(items);
    setWordIndex(0);
    setAcAnchor(measureCaretAnchor());
  };

  const applyWysiwygWordSuggestion = async (item: WordSuggestionItem) => {
    const root = editorRef.current;
    const range = wordRangeRef.current;
    setWordItems([]);
    wordRangeRef.current = null;
    if (!root || !range || !root.contains(range.commonAncestorContainer)) return;

    if (item.kind === 'snippet' && item.snippet) {
      try {
        const res = await resolveSnippet(item.snippet.id);
        if (res.pending_fields.length > 0) {
          savedWysiwygRangeRef.current = range;
          setPendingSnippetForm({
            snippet: item.snippet,
            fields: res.pending_fields,
          });
          return;
        }
        insertPlainTextAtRange(range, res.expanded);
        return;
      } catch {
        // fall back to literal insert
      }
    }
    insertPlainTextAtRange(range, item.insertText);
  };

  const detectWysiwygSlash = (): boolean => {
    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || !sel.isCollapsed || !sel.anchorNode || !root.contains(sel.anchorNode)) {
      setSlashQuery(null);
      slashRangeRef.current = null;
      return false;
    }
    if (sel.anchorNode.nodeType !== Node.TEXT_NODE) {
      setSlashQuery(null);
      slashRangeRef.current = null;
      return false;
    }
    const textNode = sel.anchorNode as Text;
    const endOffset = sel.anchorOffset;
    const before = (textNode.textContent ?? '').slice(0, endOffset);
    const m = before.match(/(?:^|\s)\/([^\s/\n]{0,20})$/);
    if (!m) {
      setSlashQuery(null);
      slashRangeRef.current = null;
      return false;
    }
    const range = document.createRange();
    range.setStart(textNode, Math.max(0, endOffset - m[1].length - 1));
    range.setEnd(textNode, endOffset);
    slashRangeRef.current = range;
    setSlashQuery(m[1]);
    setSlashIndex(0);
    setAcAnchor(measureCaretAnchor());
    setWordItems([]);
    wordRangeRef.current = null;
    return true;
  };

  const applyWysiwygSlash = (item: SlashCommandItem) => {
    const root = editorRef.current;
    const range = slashRangeRef.current;
    setSlashQuery(null);
    slashRangeRef.current = null;
    if (root && range && root.contains(range.commonAncestorContainer)) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('delete', false);
        syncFromDom();
      }
    }
    if (item.action === 'modal_math') setShowMathBuilder(true);
    else if (item.action === 'modal_code') setShowCodePicker(true);
    else if (item.action === 'modal_table') onOpenTableModal();
    else if (item.action === 'modal_sticky') setShowStickyModal(true);
    else if (item.snippet) {
      insertSnippetViaMarkdown(item.snippet.trimEnd());
    }
  };

  useEffect(() => {
    const onCtx = (ev: Event) => {
      const detail = (ev as CustomEvent<{ editor?: string; action?: string }>).detail;
      if (!detail || detail.editor !== 'wysiwyg' || note.is_read_only || note.is_locked) return;
      switch (detail.action) {
        case 'bold':
          exec('bold');
          break;
        case 'italic':
          exec('italic');
          break;
        case 'underline':
          exec('underline');
          break;
        case 'highlight': {
          const sel = window.getSelection()?.toString() || 'surligné';
          exec('insertHTML', `<mark style="padding:1px 4px;border-radius:4px;">${escapeHtml(sel)}</mark>`);
          break;
        }
        case 'task':
          insertSnippetViaMarkdown('- [ ] Nouvelle tâche');
          break;
        case 'math':
          setShowMathBuilder(true);
          break;
        case 'code':
          setShowCodePicker(true);
          break;
      }
    };
    window.addEventListener('notebook:notes-ctx-action', onCtx);
    return () => window.removeEventListener('notebook:notes-ctx-action', onCtx);
  });

  if (note.is_locked && !content) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <Lock className="w-8 h-8 mb-3" style={{ color: theme.accent }} />
        <p className="text-sm mb-3" style={{ color: theme.muted }}>
          Note chiffrée — déverrouillez-la pour modifier le document.
        </p>
        <button
          type="button"
          onClick={onRequestUnlock}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
          style={{ background: theme.accent }}
        >
          Saisir le mot de passe
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden" style={{ background: theme.editorBg }}>
      {/* Direct WYSIWYG Toolbar (0px when collapsed; floats cleanly in corner) */}
      {toolbarExpanded && (
      <div
        onMouseDown={() => {
          const root = editorRef.current;
          const s = window.getSelection();
          if (root && s && s.rangeCount > 0 && root.contains(s.anchorNode)) {
            savedWysiwygRangeRef.current = s.getRangeAt(0).cloneRange();
          }
        }}
        className="flex flex-wrap items-center gap-0.5 px-2 py-1 border-b shrink-0 min-w-0 max-w-full"
        style={{ borderColor: theme.border, background: theme.cardBg }}
      >
        <button type="button" onClick={() => exec('undo')} title="Annuler (Ctrl+Z)" className="p-1 rounded-md hover:opacity-80 cursor-pointer">
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('redo')} title="Rétablir (Ctrl+Y)" className="p-1 rounded-md hover:opacity-80 cursor-pointer">
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

        <button type="button" onClick={() => exec('formatBlock', 'h1')} title="Titre H1" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Heading1 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('formatBlock', 'h2')} title="Titre H2" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Heading2 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('formatBlock', 'h3')} title="Titre H3" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Heading3 className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('bold')} title="Gras (Ctrl+B)" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Bold className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('italic')} title="Italique (Ctrl+I)" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Italic className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('underline')} title="Souligné (Ctrl+U)" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Underline className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('strikeThrough')} title="Barré" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Strikethrough className="w-3.5 h-3.5" /></button>
        <button
          type="button"
          onClick={() => {
            const sel = window.getSelection()?.toString() || 'surligné';
            exec('insertHTML', `<mark style="padding:1px 4px;border-radius:4px;">${escapeHtml(sel)}</mark>`);
          }}
          title="Surligner"
          className="p-1 rounded-md hover:opacity-80 cursor-pointer"
        >
          <Highlighter className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('formatBlock', 'blockquote')} title="Citation" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Quote className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('insertUnorderedList')} title="Liste à puces" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><List className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => exec('insertOrderedList')} title="Liste numérotée" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><ListOrdered className="w-3.5 h-3.5" /></button>
        <button
          type="button"
          onClick={() => insertSnippetViaMarkdown('- [ ] Nouvelle tâche')}
          title="Ajouter une tâche [ ]"
          className="p-1 rounded-md hover:opacity-80 cursor-pointer"
        >
          <CheckSquare className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            const root = editorRef.current;
            const anchorEl = window.getSelection()?.anchorNode;
            if (root && anchorEl && (anchorEl.nodeType === 1 ? (anchorEl as HTMLElement) : anchorEl.parentElement)?.closest('pre')) {
              return;
            }
            const sel = window.getSelection()?.toString() || 'code';
            exec('insertHTML', `<code data-inline-code="1" style="padding:1px 5px;border-radius:4px;background:rgba(128,128,128,0.16);font-family:Consolas,monospace;font-size:0.9em;">${escapeHtml(sel)}</code>`);
          }}
          title="Code inline"
          className="p-1 rounded-md hover:opacity-80 cursor-pointer"
        >
          <Code className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={onOpenTableModal} title="Insérer tableau" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Table className="w-3.5 h-3.5" /></button>
        {(inTable || content.includes('| --- |') || (editorRef.current?.querySelector('table') !== null)) && !note.is_read_only && (
          <div
            className="inline-flex flex-wrap items-center gap-0.5 px-1 py-0.5 rounded-lg border text-[10px] font-semibold max-w-full"
            style={{
              borderColor: theme.border,
              background: theme.appBg,
              opacity: inTable ? 1 : 0.55,
            }}
            title={
              inTable
                ? 'Modifier lignes & colonnes du tableau actif'
                : 'Placez le curseur dans un tableau pour le modifier'
            }
          >
            <button
              type="button"
              disabled={!inTable}
              onMouseDown={(e) => {
                e.preventDefault();
                mutateActiveTable('add_row');
              }}
              className="px-1 py-0.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              style={{ color: theme.accent }}
              title="Ajouter une ligne en bas du tableau actif"
            >
              +Ligne
            </button>
            <button
              type="button"
              disabled={!inTable}
              onMouseDown={(e) => {
                e.preventDefault();
                mutateActiveTable('del_row');
              }}
              className="px-1 py-0.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Supprimer la ligne où se trouve le curseur"
            >
              −L
            </button>
            <span style={{ color: theme.border }}>|</span>
            <button
              type="button"
              disabled={!inTable}
              onMouseDown={(e) => {
                e.preventDefault();
                mutateActiveTable('add_col');
              }}
              className="px-1 py-0.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              style={{ color: theme.accent }}
              title="Ajouter une colonne tout à droite du tableau actif"
            >
              +Col
            </button>
            <button
              type="button"
              disabled={!inTable}
              onMouseDown={(e) => {
                e.preventDefault();
                mutateActiveTable('del_col');
              }}
              className="px-1 py-0.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="Supprimer la colonne où se trouve le curseur"
            >
              −C
            </button>
            <span style={{ color: theme.border }}>|</span>
            <button
              type="button"
              disabled={!inTable}
              onMouseDown={(e) => {
                e.preventDefault();
                exitCurrentBlock();
              }}
              className="px-1 py-0.5 rounded hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
              style={{ color: theme.accent }}
              title="Sortir sous le tableau (Ctrl+Entrée ou ↓ sur la dernière ligne)"
            >
              ↵ Sortir
            </button>
          </div>
        )}
        <button type="button" onMouseDown={() => { const s = window.getSelection(); savedWysiwygRangeRef.current = s && s.rangeCount > 0 ? s.getRangeAt(0).cloneRange() : null; }} onClick={() => setShowCodePicker(true)} title="Bloc de code (Oracle SQL, PL/SQL, SQL*Plus, Python...)" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Code2 className="w-3.5 h-3.5" /></button>
        <button type="button" onMouseDown={() => { const s = window.getSelection(); savedWysiwygRangeRef.current = s && s.rangeCount > 0 ? s.getRangeAt(0).cloneRange() : null; }} onClick={() => setShowMathBuilder(true)} title="Insérer une formule mathématique" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Sigma className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('notebook:open-algo-studio'))} title="Labo Algorithmes (Graphes, Tris, Arbres, IA, Archi)" className="p-1 rounded-md hover:opacity-80 cursor-pointer"><Network className="w-3.5 h-3.5" /></button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            const s = window.getSelection();
            savedWysiwygRangeRef.current = s && s.rangeCount > 0 ? s.getRangeAt(0).cloneRange() : null;
          }}
          onClick={() => setShowMermaidBuilder(true)}
          title="Éditeur visuel Mermaid (Flowchart, Séquence, ER, Gantt, Mindmap...)"
          className="p-1 rounded-md hover:opacity-80 cursor-pointer"
        >
          <Workflow className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

        <ToolbarRichPopovers
          theme={theme}
          disabled={note.is_read_only}
          onOpenStickyModal={() => setShowStickyModal(true)}
          onInsertSnippet={insertSnippetViaMarkdown}
          onWrapInline={(before, after, placeholder) => {
            const colorM = before.match(
              /^(?:\[color:(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]|\{(r|b|v|p|o|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):)$/i,
            );
            if (colorM) {
              const shortMap: Record<string, string> = {
                r: '#dc2626',
                b: '#2563eb',
                v: '#16a34a',
                p: '#9333ea',
                o: '#ea580c',
              };
              const rawToken = (colorM[1] || colorM[2] || '#dc2626').toLowerCase();
              applyWysiwygPenColor(shortMap[rawToken] ?? rawToken);
              return;
            }
            const sel = window.getSelection()?.toString() || placeholder;
            insertSnippetViaMarkdown(`${before}${sel}${after}`);
          }}
        />

        <BicPenToolbar
          theme={theme}
          disabled={note.is_read_only}
          activePenColor={bicPenColor}
          onMouseDownPreserve={() => {
            const sel = window.getSelection();
            savedWysiwygRangeRef.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
          }}
          onApplyColor={applyWysiwygPenColor}
          onTogglePenMode={(hex) => {
            if (bicPenColor) {
              clearWysiwygPenColor();
            } else {
              const ctx = restoreOrGetWysiwygRange();
              if (ctx && !ctx.range.collapsed) {
                applyWysiwygPenColor(hex);
              } else {
                setBicPenColor(hex.toLowerCase());
              }
            }
          }}
          onClearColor={clearWysiwygPenColor}
        />
        {bicPenColor && (
          <span
            data-bic-active-badge="1"
            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border"
            style={{ borderColor: bicPenColor, color: bicPenColor, background: `${bicPenColor}14` }}
          >
            Bic actif · Échap = normal
          </span>
        )}

        <WordFontToolbar
          theme={theme}
          disabled={note.is_read_only}
          onMouseDownPreserve={() => {
            const sel = window.getSelection();
            savedWysiwygRangeRef.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
          }}
          onApplyWordFont={applyWysiwygWordFont}
          onClearWordFont={clearWysiwygWordFont}
          onApplyPageFont={(fontId) => {
            saveNotePageStyle(note.id, { font: fontId });
            window.dispatchEvent(new Event(NOTE_PAGE_STYLE_EVENT));
          }}
        />

        <button
          type="button"
          onMouseDown={() => {
            const sel = window.getSelection();
            savedWysiwygRangeRef.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
          }}
          onClick={() => setShowSnippetModal(true)}
          title="Raccourcis Texte Suite Pro (\email) — Insérer ou créer un raccourci ici"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
          style={{
            borderColor: theme.border,
            background: theme.appBg,
            color: theme.accent,
          }}
        >
          <Zap className="w-3 h-3" />
          <span>Raccourcis</span>
        </button>

        <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

        <button type="button" onClick={onAttachFile} title="Joindre fichier / image / PDF" className="p-1 rounded-md cursor-pointer" style={{ color: theme.accent }}><Paperclip className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={onOpenSketchPad} title="Dessiner un croquis" className="p-1 rounded-md cursor-pointer" style={{ color: theme.accent }}><Brush className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={onOpenWebcam} title="Webcam" className="p-1 rounded-md cursor-pointer"><Camera className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={onScanWia} title="Scanner WIA + OCR" className="p-1 rounded-md cursor-pointer"><ScanLine className="w-3.5 h-3.5" /></button>

        <div className="ml-auto flex items-center gap-1.5 shrink-0 max-w-full">
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-semibold whitespace-nowrap truncate max-w-full"
            style={{ background: theme.accentSoft, color: theme.accent }}
          >
            Édition directe ({attachments.length} PJ)
          </span>
          <button
            type="button"
            onClick={toggleToolbarExpanded}
            data-editor-toolbar-toggle="wysiwyg"
            title="Replier la barre de mise en forme"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            style={{
              borderColor: theme.border,
              background: theme.appBg,
              color: theme.muted,
            }}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Replier</span>
            <ChevronUp className="w-3 h-3" />
          </button>
        </div>
      </div>
      )}

      {/* Centered Direct Reading/Editing Canvas + Pinned Slash Menu */}
      <div
        className="relative flex-1 min-h-0 flex flex-col"
        onDragOver={(e) => {
          if (!note.is_read_only && !note.is_locked && onDropFiles && e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            if (!dragFilesOver) setDragFilesOver(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
            setDragFilesOver(false);
          }
        }}
        onDrop={(e) => {
          setDragFilesOver(false);
          if (!note.is_read_only && !note.is_locked && onDropFiles && e.dataTransfer?.files?.length) {
            e.preventDefault();
            onDropFiles(e.dataTransfer.files);
          }
        }}
      >
      {dragFilesOver && (
        <div
          data-wysiwyg-drop-overlay="1"
          className="absolute inset-2 z-40 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center pointer-events-none backdrop-blur-xs"
          style={{
            borderColor: theme.accent,
            background: theme.accentSoft,
            color: theme.heading,
          }}
        >
          <Paperclip className="w-7 h-7 mb-2" style={{ color: theme.accent }} />
          <span className="text-xs font-bold">Déposez pour joindre &amp; insérer (Image, PDF, Office, Audio…)</span>
        </div>
      )}
      {!toolbarExpanded && (
        <div
          className="absolute top-2 right-3 z-10 flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border shadow-sm backdrop-blur-sm opacity-80 hover:opacity-100 transition-opacity"
          style={{ background: theme.cardBg, borderColor: theme.border }}
        >
          <button type="button" onClick={() => exec('undo')} title="Annuler (Ctrl+Z)" className="p-1 rounded-md hover:opacity-80 cursor-pointer">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => exec('redo')} title="Rétablir (Ctrl+Y)" className="p-1 rounded-md hover:opacity-80 cursor-pointer">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-3.5 mx-0.5" style={{ background: theme.border }} />
          <button
            type="button"
            onClick={toggleToolbarExpanded}
            data-editor-toolbar-toggle="wysiwyg"
            title="Déplier tous les outils de mise en forme"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium hover:opacity-85 cursor-pointer whitespace-nowrap"
            style={{ color: theme.accent }}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Outils</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
      )}
      <div className={`flex-1 min-h-0 overflow-y-auto ${effectiveLayoutMode === 'paged' ? 'px-1.5 sm:px-2 py-2.5' : 'px-4 sm:px-5 py-4'}`}>
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className={`mx-auto w-full space-y-3 ${effectiveLayoutMode === 'paged' ? 'rounded-xl border shadow-xl py-5 px-5 transition-all' : ''}`}
          style={{
            maxWidth:
              effectiveLayoutMode === 'paged'
                ? effectivePageFormat === 'a5_notebook' || effectivePageFormat === 'bristol_a5'
                  ? `${formatSpec.widthPx}px`
                  : '100%'
                : '100%',
            minHeight: effectiveLayoutMode === 'paged' ? `${Math.round(formatSpec.heightPx * 0.88)}px` : undefined,
            borderColor: effectiveLayoutMode === 'paged' ? (hasStyledPaper ? paperCss.ruleHex : theme.border) : undefined,
            ...(hasStyledPaper || effectiveLayoutMode === 'paged'
              ? {
                  backgroundColor: paperCss.backgroundColor,
                  color: paperCss.color,
                  paddingLeft: leftPaperPadPx ? `${leftPaperPadPx}px` : undefined,
                  paddingRight: hasStyledPaper ? '28px' : undefined,
                  paddingTop: hasStyledPaper && effectiveLayoutMode !== 'paged' ? '22px' : undefined,
                  paddingBottom: hasStyledPaper && effectiveLayoutMode !== 'paged' ? '22px' : undefined,
                  borderRadius: '14px',
                }
              : {}),
          }}
        >
          {effectiveCover !== 'none' && (
            <div className="mb-4">
              <NotebookCoverCard
                coverId={effectiveCover}
                title={title}
                subtitle={pageDir.coverSub}
                fontFamily={effectiveFontFamily}
                maxWidthPx={
                  effectiveLayoutMode === 'paged'
                    ? effectivePageFormat === 'a5_notebook' || effectivePageFormat === 'bristol_a5'
                      ? formatSpec.widthPx
                      : 2400
                    : 2400
                }
              />
            </div>
          )}
          {(effectiveLayoutMode === 'paged' || hasStyledPaper) && (
            <div
              className="flex items-center justify-between text-[10.5px] pb-1.5 mb-1 border-b opacity-75"
              style={{ borderColor: paperCss.ruleHex, color: paperCss.color }}
            >
              <span>Mode {effectiveLayoutMode === 'paged' ? 'Pages' : 'Continu'} · {formatSpec.shortLabel}</span>
              <span className="font-semibold">{templateSpec.label}</span>
            </div>
          )}
          <input
            type="text"
            value={title}
            readOnly={note.is_read_only}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="Titre de la note..."
            className={`notes-title-input w-full text-2xl font-bold bg-transparent outline-none focus:outline-none focus-visible:outline-none border-b pb-2 ${!toolbarExpanded ? 'pr-36' : ''}`}
            style={{
              color: hasStyledPaper ? paperCss.color : theme.heading,
              borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
              fontFamily: config.font_heading,
            }}
          />

          <style>{`
            .cry-note-img [data-resize-dir] { opacity: 0; transition: opacity 0.14s ease; }
            .cry-note-img:hover [data-resize-dir],
            .cry-note-img[data-img-selected="1"] [data-resize-dir] { opacity: 1; }
            .cry-note-img[data-img-selected="1"] { border-color: ${theme.accent} !important; box-shadow: 0 0 0 2px ${theme.accent}44; }
          `}</style>
          <div
            ref={editorRef}
            data-notes-editor="wysiwyg"
            contentEditable={!note.is_read_only}
            suppressContentEditableWarning
            onInput={(ev) => {
              const root = editorRef.current;
              if (root && root.childNodes.length === 0) {
                root.innerHTML = '<p><br/></p>';
              }
              refreshActiveTableCell();
              if (tryAutoFormatDirectMarkdownLine()) {
                setSlashQuery(null);
                return;
              }
              syncFromDom();
              const inputType = (ev.nativeEvent as InputEvent | undefined)?.inputType || '';
              if (!inputType || inputType.startsWith('insert')) {
                void tryExpandWysiwygSnippet(false);
              }
              if (!detectWysiwygSlash()) {
                detectWysiwygWord(false);
              }
            }}
            onBlur={() => {
              setSlashQuery(null);
              setWordItems([]);
            }}
            onKeyUp={refreshActiveTableCell}
            onMouseUp={refreshActiveTableCell}
            onClick={(e) => {
              refreshActiveTableCell();
              setSlashQuery(null);
              setWordItems([]);
              const target = e.target as HTMLElement | null;
              const imgFig = target?.closest('figure[data-note-image="1"]') as HTMLElement | null;
              setSelectedImgEl(imgFig ?? null);
              if (target?.closest('[data-math-block]') || target?.closest('[data-math-inline]')) {
                if (!note.is_read_only && !note.is_locked) {
                  setShowMathBuilder(true);
                }
              }
            }}
            onMouseDown={(e) => {
              const target = e.target as HTMLElement | null;
              const imgFig = target?.closest('figure[data-note-image="1"]') as HTMLElement | null;
              if (!imgFig || note.is_read_only || note.is_locked) return;
              e.preventDefault();
              setSelectedImgEl(imgFig);
              const handleEl = target?.closest('[data-resize-dir]') as HTMLElement | null;
              if (handleEl) {
                const dir = handleEl.dataset.resizeDir as ResizeHandleDir;
                const startX = e.clientX;
                const startY = e.clientY;
                const origWPct = Number(imgFig.dataset.imgW || '65');
                const curRawH = imgFig.dataset.imgH ? Number(imgFig.dataset.imgH) : NaN;
                const origHPx = Number.isFinite(curRawH) && curRawH >= 24 ? Math.round(curRawH) : null;
                const imgEl = imgFig.querySelector('img') as HTMLImageElement | null;
                const origRenderedW = imgEl?.clientWidth || imgFig.clientWidth || 320;
                const origRenderedH = imgEl?.clientHeight || imgFig.clientHeight || 220;
                const containerWidth = editorRef.current?.clientWidth || 720;
                const origX = Number(imgFig.dataset.imgX || '0');
                const origY = Number(imgFig.dataset.imgY || '0');
                const wrap = ((imgFig.dataset.imgWrap as NoteImageWrap) || 'inline');
                let resized = false;

                const onResizeMove = (ev: MouseEvent) => {
                  const dx = ev.clientX - startX;
                  const dy = ev.clientY - startY;
                  if (!resized && Math.abs(dx) + Math.abs(dy) < 2) return;
                  resized = true;
                  const next = computeWindowResize({
                    dir,
                    dx,
                    dy,
                    origWidthPct: origWPct,
                    origHeightPx: origHPx,
                    origRenderedW,
                    origRenderedH,
                    containerWidth,
                    origX,
                    origY,
                    wrap,
                    freeAspect: ev.shiftKey,
                  });
                  imgFig.dataset.imgW = String(next.widthPct);
                  imgFig.style.width = `${next.widthPct}%`;
                  if (next.heightPx != null) {
                    imgFig.dataset.imgH = String(next.heightPx);
                  } else {
                    delete imgFig.dataset.imgH;
                  }
                  if (imgEl) {
                    imgEl.style.height = next.heightPx != null ? `${next.heightPx}px` : 'auto';
                    imgEl.style.objectFit = next.heightPx != null ? 'fill' : 'contain';
                  }
                  if (wrap === 'free') {
                    imgFig.dataset.imgX = String(next.x);
                    imgFig.dataset.imgY = String(next.y);
                    imgFig.style.transform = `translate(${next.x}px, ${next.y}px)`;
                  }
                  const cap = imgFig.querySelector('figcaption');
                  if (cap) {
                    cap.textContent = `${imgFig.dataset.imgAlt || 'image'} (${next.widthPct}%${next.heightPx != null ? ` × ${next.heightPx}px` : ''} · ${wrap})`;
                  }
                };
                const onResizeUp = () => {
                  window.removeEventListener('mousemove', onResizeMove);
                  window.removeEventListener('mouseup', onResizeUp);
                  if (resized) syncFromDom();
                };
                window.addEventListener('mousemove', onResizeMove);
                window.addEventListener('mouseup', onResizeUp);
                return;
              }
              const startX = e.clientX;
              const startY = e.clientY;
              const origX = Number(imgFig.dataset.imgX || '0');
              const origY = Number(imgFig.dataset.imgY || '0');
              let moved = false;
              const onMove = (ev: MouseEvent) => {
                const dx = ev.clientX - startX;
                const dy = ev.clientY - startY;
                if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
                moved = true;
                const nx = Math.round(origX + dx);
                const ny = Math.round(origY + dy);
                imgFig.dataset.imgWrap = 'free';
                imgFig.dataset.imgX = String(nx);
                imgFig.dataset.imgY = String(ny);
                imgFig.style.float = 'none';
                imgFig.style.position = 'relative';
                imgFig.style.zIndex = '15';
                imgFig.style.transform = `translate(${nx}px, ${ny}px)`;
              };
              const onUp = () => {
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
                if (moved) {
                  const curH = imgFig.dataset.imgH ? ` × ${imgFig.dataset.imgH}px` : '';
                  const cap = imgFig.querySelector('figcaption');
                  if (cap) cap.textContent = `${imgFig.dataset.imgAlt || 'image'} (${imgFig.dataset.imgW || '65'}%${curH} · free)`;
                  syncFromDom();
                }
              };
              window.addEventListener('mousemove', onMove);
              window.addEventListener('mouseup', onUp);
            }}
            onChange={(e) => {
              if ((e.target as HTMLInputElement).type === 'checkbox') {
                syncFromDom();
              }
            }}
            onPaste={(e) => {
              if (!onPasteImageDataUrl || note.is_read_only || note.is_locked) return;
              const items = e.clipboardData?.items;
              if (!items) return;
              for (const item of Array.from(items)) {
                if (item.type.startsWith('image/')) {
                  const file = item.getAsFile();
                  if (file) {
                    e.preventDefault();
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onPasteImageDataUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                    return;
                  }
                }
              }
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'Space' || e.key === ' ')) {
                e.preventDefault();
                setSlashQuery(null);
                detectWysiwygWord(true);
                return;
              }
              if (slashQuery !== null && slashItems.length > 0) {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setSlashQuery(null);
                  return;
                }
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSlashIndex((p) => (p + 1) % slashItems.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSlashIndex((p) => (p - 1 + slashItems.length) % slashItems.length);
                  return;
                }
                if (
                  (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey) ||
                  (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey)
                ) {
                  e.preventDefault();
                  applyWysiwygSlash(slashItems[Math.min(slashIndex, slashItems.length - 1)]);
                  return;
                }
              }
              if (wordItems.length > 0) {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setWordItems([]);
                  wordRangeRef.current = null;
                  return;
                }
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setWordIndex((p) => (p + 1) % wordItems.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setWordIndex((p) => (p - 1 + wordItems.length) % wordItems.length);
                  return;
                }
                if (
                  (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey) ||
                  (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey)
                ) {
                  e.preventDefault();
                  void applyWysiwygWordSuggestion(wordItems[Math.min(wordIndex, wordItems.length - 1)]);
                  return;
                }
              }
              if (e.key === 'Escape' && bicPenColor) {
                e.preventDefault();
                clearWysiwygPenColor();
                return;
              }
              const ctrl = e.ctrlKey || e.metaKey;
              if (
                bicPenColor &&
                !ctrl &&
                !e.altKey &&
                !e.metaKey &&
                !note.is_read_only &&
                !note.is_locked &&
                e.key.length === 1
              ) {
                const root = editorRef.current;
                const sel = window.getSelection();
                if (root && sel && sel.isCollapsed && sel.anchorNode && root.contains(sel.anchorNode)) {
                  const anchorEl =
                    sel.anchorNode.nodeType === Node.ELEMENT_NODE
                      ? (sel.anchorNode as HTMLElement)
                      : sel.anchorNode.parentElement;
                  const curSpan = anchorEl?.closest('span[data-color-hex]') as HTMLElement | null;
                  if (curSpan && curSpan.dataset.colorHex?.toLowerCase() === bicPenColor.toLowerCase()) {
                    // Let browser type natively inside matching color span
                  } else {
                    e.preventDefault();
                    const range = sel.getRangeAt(0);
                    const span = document.createElement('span');
                    span.dataset.colorHex = bicPenColor;
                    span.style.color = bicPenColor;
                    const txtNode = document.createTextNode(e.key);
                    span.appendChild(txtNode);
                    if (curSpan && sel.isCollapsed) {
                      const tailRange = document.createRange();
                      tailRange.setStart(range.startContainer, range.startOffset);
                      tailRange.setEndAfter(curSpan.lastChild ?? curSpan);
                      const tailFrag = tailRange.extractContents();
                      if (tailFrag.textContent && tailFrag.textContent.length > 0) {
                        const afterSpan = document.createElement('span');
                        afterSpan.dataset.colorHex = curSpan.dataset.colorHex || '';
                        if (curSpan.style.color) afterSpan.style.color = curSpan.style.color;
                        afterSpan.appendChild(tailFrag);
                        curSpan.after(span, afterSpan);
                      } else {
                        curSpan.after(span);
                      }
                      if (!curSpan.textContent) curSpan.remove();
                    } else {
                      range.deleteContents();
                      if (range.startContainer === root) {
                        const p = document.createElement('p');
                        p.appendChild(span);
                        root.appendChild(p);
                      } else {
                        const hostP = anchorEl?.closest('p, div, li, td, th, blockquote, h1, h2, h3, h4, h5, h6');
                        range.insertNode(span);
                        if (hostP && hostP !== root) {
                          const loneBr = Array.from(hostP.childNodes).find(
                            (n) => n.nodeType === Node.ELEMENT_NODE && (n as HTMLElement).tagName.toLowerCase() === 'br',
                          );
                          if (loneBr && loneBr === hostP.lastChild) loneBr.remove();
                        }
                      }
                    }
                    const nextR = document.createRange();
                    nextR.setStart(txtNode, txtNode.length);
                    nextR.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(nextR);
                    syncFromDom();
                    return;
                  }
                }
              }
              const k = e.key.toLowerCase();
              if (
                e.altKey &&
                e.shiftKey &&
                !ctrl &&
                !e.metaKey &&
                (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
                !note.is_read_only &&
                !note.is_locked
              ) {
                const root = editorRef.current;
                const sel = window.getSelection();
                if (root && sel && sel.anchorNode && root.contains(sel.anchorNode)) {
                  e.preventDefault();
                  const anchorEl =
                    sel.anchorNode.nodeType === Node.ELEMENT_NODE
                      ? (sel.anchorNode as HTMLElement)
                      : sel.anchorNode.parentElement;
                  let targetBlock = anchorEl?.closest(
                    '[data-task-item="1"], li, tr, p, h1, h2, h3, h4, h5, h6, blockquote, pre, div',
                  ) as HTMLElement | null;
                  if (targetBlock === root || (targetBlock && !root.contains(targetBlock))) {
                    targetBlock = null;
                  }
                  if (!targetBlock && sel.anchorNode.nodeType === Node.TEXT_NODE && sel.anchorNode.parentElement === root) {
                    const p = document.createElement('p');
                    sel.anchorNode.parentNode?.insertBefore(p, sel.anchorNode);
                    p.appendChild(sel.anchorNode);
                    targetBlock = p;
                  }
                  if (targetBlock && targetBlock !== root) {
                    const clone = targetBlock.cloneNode(true) as HTMLElement;
                    if (e.key === 'ArrowDown') {
                      targetBlock.after(clone);
                    } else {
                      targetBlock.before(clone);
                    }
                    const range = document.createRange();
                    range.selectNodeContents(clone);
                    range.collapse(false);
                    sel.removeAllRanges();
                    sel.addRange(range);
                    syncFromDom();
                  }
                  return;
                }
              }
              if (
                e.altKey &&
                !e.shiftKey &&
                !ctrl &&
                !e.metaKey &&
                (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
                !note.is_read_only &&
                !note.is_locked
              ) {
                const root = editorRef.current;
                const sel = window.getSelection();
                if (root && sel && sel.anchorNode && root.contains(sel.anchorNode)) {
                  e.preventDefault();
                  const savedRange = sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
                  const anchorEl =
                    sel.anchorNode.nodeType === Node.ELEMENT_NODE
                      ? (sel.anchorNode as HTMLElement)
                      : sel.anchorNode.parentElement;
                  let targetBlock = anchorEl?.closest(
                    '[data-task-item="1"], li, tr, p, h1, h2, h3, h4, h5, h6, blockquote, pre, div',
                  ) as HTMLElement | null;
                  if (targetBlock === root || (targetBlock && !root.contains(targetBlock))) {
                    targetBlock = null;
                  }
                  if (targetBlock && targetBlock !== root) {
                    let moved = false;
                    if (e.key === 'ArrowUp' && targetBlock.previousElementSibling) {
                      targetBlock.previousElementSibling.before(targetBlock);
                      moved = true;
                    } else if (e.key === 'ArrowDown' && targetBlock.nextElementSibling) {
                      targetBlock.nextElementSibling.after(targetBlock);
                      moved = true;
                    }
                    if (moved) {
                      try {
                        if (savedRange && targetBlock.contains(savedRange.startContainer)) {
                          sel.removeAllRanges();
                          sel.addRange(savedRange);
                        } else {
                          const r = document.createRange();
                          r.selectNodeContents(targetBlock);
                          r.collapse(false);
                          sel.removeAllRanges();
                          sel.addRange(r);
                        }
                      } catch {
                        const r = document.createRange();
                        r.selectNodeContents(targetBlock);
                        r.collapse(false);
                        sel.removeAllRanges();
                        sel.addRange(r);
                      }
                      targetBlock.scrollIntoView({ block: 'nearest' });
                      syncFromDom();
                    }
                  }
                  return;
                }
              }
              if (ctrl && e.key === 'Enter') {
                const root = editorRef.current;
                const sel = window.getSelection();
                const aEl = sel?.anchorNode
                  ? sel.anchorNode.nodeType === Node.ELEMENT_NODE
                    ? (sel.anchorNode as HTMLElement)
                    : sel.anchorNode.parentElement
                  : null;
                if (root && aEl?.closest('table, pre, blockquote, [data-callout-block="1"]')) {
                  e.preventDefault();
                  exitCurrentBlock();
                  return;
                }
              }
              if (e.key === 'ArrowDown' && !e.shiftKey && !ctrl) {
                const cell = editorRef.current ? getCellFromSelection(editorRef.current) : null;
                const tr = cell?.closest('tr') as HTMLTableRowElement | null;
                const table = cell?.closest('table') as HTMLTableElement | null;
                if (cell && tr && table) {
                  const allRows = Array.from(table.querySelectorAll('tr'));
                  if (allRows[allRows.length - 1] === tr && !table.nextElementSibling) {
                    e.preventDefault();
                    exitCurrentBlock(table);
                    return;
                  }
                }
              }
              if (ctrl && k === 's') {
                e.preventDefault();
                onFlushSave?.();
              } else if (ctrl && k === 'm') {
                e.preventDefault();
                setShowMathBuilder(true);
              } else if (ctrl && k === '1') {
                e.preventDefault();
                exec('formatBlock', 'h1');
              } else if (ctrl && k === '2') {
                e.preventDefault();
                exec('formatBlock', 'h2');
              } else if (ctrl && k === '3') {
                e.preventDefault();
                exec('formatBlock', 'h3');
              } else if (ctrl && k === 'l') {
                e.preventDefault();
                insertSnippetViaMarkdown('- [ ] Nouvelle tâche');
              } else if (ctrl && e.shiftKey && k === 'h') {
                e.preventDefault();
                const selTxt = window.getSelection()?.toString() || 'surligné';
                exec('insertHTML', `<mark style="padding:1px 4px;border-radius:4px;">${escapeHtml(selTxt)}</mark>`);
              } else if (e.key === 'Enter' && !e.shiftKey && !ctrl) {
                const root = editorRef.current;
                const sel = window.getSelection();
                const anchorEl = sel?.anchorNode
                  ? sel.anchorNode.nodeType === Node.ELEMENT_NODE
                    ? (sel.anchorNode as HTMLElement)
                    : sel.anchorNode.parentElement
                  : null;
                const taskItem = anchorEl?.closest('[data-task-item="1"]') as HTMLElement | null;
                if (root && sel && taskItem && root.contains(taskItem)) {
                  e.preventDefault();
                  const spanText = (taskItem.querySelector('span')?.textContent ?? '').trim();
                  if (!spanText) {
                    const p = document.createElement('p');
                    p.appendChild(document.createElement('br'));
                    taskItem.replaceWith(p);
                    const r = document.createRange();
                    r.setStart(p, 0);
                    r.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(r);
                  } else {
                    const nextTask = document.createElement('div');
                    nextTask.dataset.taskItem = '1';
                    nextTask.dataset.indent = taskItem.dataset.indent || '0';
                    nextTask.style.cssText = taskItem.style.cssText;
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.style.cssText = 'margin-top:4px;cursor:pointer;';
                    const sp = document.createElement('span');
                    sp.style.flex = '1';
                    sp.appendChild(document.createTextNode(' '));
                    nextTask.append(cb, sp);
                    taskItem.after(nextTask);
                    const r = document.createRange();
                    r.setStart(sp.firstChild!, 0);
                    r.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(r);
                  }
                  syncFromDom();
                  return;
                }
              } else if (
                !ctrl &&
                !e.altKey &&
                !e.metaKey &&
                !note.is_read_only &&
                !note.is_locked &&
                ((e.key === ' ') || (e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && !e.shiftKey))
              ) {
                const root = editorRef.current;
                const sel = window.getSelection();
                if (root && sel && sel.isCollapsed && sel.anchorNode && root.contains(sel.anchorNode) && sel.anchorNode.nodeType === Node.TEXT_NODE) {
                  const before = (sel.anchorNode.textContent ?? '').slice(0, sel.anchorOffset);
                  if (matchBeforeCursor(before, true)) {
                    e.preventDefault();
                    void tryExpandWysiwygSnippet(true);
                  }
                }
              }
            }}
            className="min-h-[380px] outline-none prose prose-sm max-w-none [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:my-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:my-2.5 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:my-2 [&_blockquote]:border-l-4 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:my-2 [&_pre]:p-3 [&_pre]:rounded-xl [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:overflow-x-auto [&_pre]:my-2 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:p-2 [&_td]:border [&_td]:p-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
            style={{
              color: hasStyledPaper ? paperCss.color : theme.text,
              fontFamily: effectiveFontFamily,
              fontSize: `${effectiveFontSizePx}px`,
              lineHeight: hasStyledPaper ? `${exactLineHeightPx}px` : config.line_height,
              ...(hasStyledPaper
                ? {
                    backgroundImage: paperCss.backgroundImage,
                    backgroundSize: paperCss.backgroundSize,
                    backgroundPosition: '0 0',
                  }
                : {}),
            }}
          />
        </div>
      </div>

        {selectedImgEl && editorRef.current?.contains(selectedImgEl) && !note.is_read_only && (
          <div
            className="absolute bottom-3 right-6 z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-xl border shadow-2xl text-[11px]"
            style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.text }}
          >
            <span className="font-semibold mr-1" style={{ color: theme.accent }}>Image Word :</span>
            <button type="button" onClick={() => applySelectedImgPatch({ wrap: 'inline', align: 'left', x: 0, y: 0 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>Gauche</button>
            <button type="button" onClick={() => applySelectedImgPatch({ wrap: 'inline', align: 'center', x: 0, y: 0 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>Centré</button>
            <button type="button" onClick={() => applySelectedImgPatch({ wrap: 'inline', align: 'right', x: 0, y: 0 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>Droite</button>
            <button type="button" onClick={() => applySelectedImgPatch({ wrap: 'float-left', x: 0, y: 0 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }} title="Texte à droite">Habillage G</button>
            <button type="button" onClick={() => applySelectedImgPatch({ wrap: 'float-right', x: 0, y: 0 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }} title="Texte à gauche">Habillage D</button>
            <button type="button" onClick={() => applySelectedImgPatch({ widthPct: Number(selectedImgEl.dataset.imgW || '65') - 10 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>−</button>
            <span className="font-mono text-[10px]">
              {selectedImgEl.dataset.imgW || '65'}%{selectedImgEl.dataset.imgH ? ` × ${selectedImgEl.dataset.imgH}px` : ''}
            </span>
            <button type="button" onClick={() => applySelectedImgPatch({ widthPct: Number(selectedImgEl.dataset.imgW || '65') + 10 })} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>+</button>
            {selectedImgEl.dataset.imgH && (
              <button
                type="button"
                onClick={() => applySelectedImgPatch({ heightPx: null })}
                className="px-1.5 py-0.5 rounded border cursor-pointer font-semibold"
                style={{ borderColor: theme.border, color: theme.accent }}
                title="Rétablir le ratio d'origine"
              >
                Ratio
              </button>
            )}
            {(() => {
              const attId = selectedImgEl.dataset.imgAttId;
              const att = attId ? attachments.find((a) => a.id === attId) : undefined;
              if (!att) return null;
              return (
                <>
                  {att.kind === 'sketch' && onEditSketch && (
                    <button type="button" onClick={() => onEditSketch(att)} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border, color: theme.accent }} title="Modifier le croquis">Éditer</button>
                  )}
                  {onCropAttachment && (
                    <button type="button" onClick={() => onCropAttachment(att)} className="px-1.5 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }} title="Recadrer">Recadrer</button>
                  )}
                </>
              );
            })()}
            <button
              type="button"
              onClick={() => {
                selectedImgEl.remove();
                setSelectedImgEl(null);
                syncFromDom();
              }}
              className="px-1.5 py-0.5 rounded text-rose-400 cursor-pointer"
              title="Retirer l'image de la page"
            >
              ✕
            </button>
          </div>
        )}

        {slashQuery !== null && slashItems.length > 0 && (
          <AutocompletePopup
            kind="slash"
            theme={theme}
            anchor={acAnchor}
            activeIndex={slashIndex}
            onHoverIndex={setSlashIndex}
            slashSuggestions={slashItems}
            onSelectSlash={applyWysiwygSlash}
          />
        )}

        {slashQuery === null && wordItems.length > 0 && (
          <AutocompletePopup
            kind="word"
            theme={theme}
            anchor={acAnchor}
            activeIndex={wordIndex}
            onHoverIndex={setWordIndex}
            wordSuggestions={wordItems}
            onSelectWord={(item) => void applyWysiwygWordSuggestion(item)}
          />
        )}
      </div>

      {showMathBuilder && (
        <React.Suspense fallback={null}>
          <MathFormulaBuilderModal
            theme={theme}
            onInsert={insertSnippetViaMarkdown}
            onClose={() => setShowMathBuilder(false)}
          />
        </React.Suspense>
      )}

      {showMermaidBuilder && (
        <React.Suspense fallback={null}>
          <MermaidBuilderModal
            theme={theme}
            onInsert={insertSnippetViaMarkdown}
            onClose={() => setShowMermaidBuilder(false)}
          />
        </React.Suspense>
      )}

      {showCodePicker && (
        <CodeBlockPickerModal
          theme={theme}
          onInsert={insertSnippetViaMarkdown}
          onOpenInCodeMirror={(langId, snippet) => setCodeIdeInit({ lang: langId, code: snippet })}
          onClose={() => setShowCodePicker(false)}
        />
      )}

      {codeIdeInit && (
        <React.Suspense fallback={null}>
          <CodeBlockEditorModal
            theme={theme}
            initialLang={codeIdeInit.lang}
            initialCode={codeIdeInit.code}
            mode="insert"
            onSave={(nextCode, nextLang) =>
              insertSnippetViaMarkdown(`\n\`\`\`${nextLang}\n${nextCode}\n\`\`\`\n`)
            }
            onClose={() => setCodeIdeInit(null)}
          />
        </React.Suspense>
      )}

      {showStickyModal && (
        <StickyNoteModal
          theme={theme}
          initialText={window.getSelection()?.toString() || ''}
          onInsert={insertSnippetViaMarkdown}
          onClose={() => setShowStickyModal(false)}
        />
      )}

      {showSnippetModal && (
        <NoteSnippetQuickModal
          theme={theme}
          snippets={snippets}
          config={expanderConfig}
          initialContent={window.getSelection()?.toString() || ''}
          onSaveSnippet={saveSnippet}
          onDeleteSnippet={deleteSnippet}
          onInsertSnippet={insertChosenSnippet}
          onClose={() => setShowSnippetModal(false)}
        />
      )}

      {pendingSnippetForm && (
        <NoteSnippetFormPromptModal
          theme={theme}
          snippetName={pendingSnippetForm.snippet.name}
          snippetKeyword={pendingSnippetForm.snippet.keyword}
          rawContent={pendingSnippetForm.snippet.content}
          fields={pendingSnippetForm.fields}
          onSubmit={async (values) => {
            const res = await resolveSnippet(pendingSnippetForm.snippet.id, values);
            insertPlainTextAtRange(savedWysiwygRangeRef.current, res.expanded);
            savedWysiwygRangeRef.current = null;
          }}
          onClose={() => setPendingSnippetForm(null)}
        />
      )}
    </div>
  );
};

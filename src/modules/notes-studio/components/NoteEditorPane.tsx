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
  EyeOff,
  Globe,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Languages,
  Link2,
  List,
  ListOrdered,
  Lock,
  Paperclip,
  Quote,
  Redo2,
  Replace,
  ScanLine,
  Search,
  Sigma,
  SlidersHorizontal,
  Strikethrough,
  Table,
  Underline,
  Undo2,
  Workflow,
  X,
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
  appendMarkdownTableFormulaRow,
  duplicateMarkdownLines,
  extractHeadingsToc,
  hasRtlCharacters,
  isCursorInMarkdownTable,
  moveMarkdownLines,
  mutateMarkdownTable,
  setMarkdownTableColAlignment,
  type MarkdownTableAction,
  type MarkdownTableAlign,
} from '../utils/markdownEngine';
import {
  filterSlashCommands,
  type SlashCommandItem,
} from '../utils/wikiFeatures';
import type { SnippetMatchResult } from '../utils/snippetExpand';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { CodeBlockPickerModal } from './CodeBlockPickerModal';
import { MathFormulaBuilderModal } from './MathFormulaBuilderModal';
import {
  NoteSnippetFormPromptModal,
  NoteSnippetQuickModal,
} from './NoteSnippetQuickModal';
import { StickyNoteModal } from './StickyNoteModal';
import { ToolbarRichPopovers, type TextTransformKind } from './ToolbarRichPopovers';

interface NoteEditorPaneProps {
  note: NoteRecord;
  title: string;
  content: string;
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  allNotes: NoteRecord[];
  allTags: string[];
  attachmentUrls?: Record<string, string>;
  onChangeTitle: (val: string) => void;
  onChangeContent: (val: string) => void;
  onChangeDirection: (dir: 'auto' | 'ltr' | 'rtl') => void;
  onFlushSave?: () => void;
  onAttachFile: () => void;
  onOpenSketchPad: () => void;
  onOpenWebcam: () => void;
  onScanWia: () => void;
  onOpenTableModal: () => void;
  onOpenLinkPreviewModal: () => void;
  onPasteImageDataUrl: (dataUrl: string) => void;
  onLoadAttachmentPreview?: (att: NoteAttachment) => void;
  onEditSketch?: (att: NoteAttachment) => void;
  onCropAttachment?: (att: NoteAttachment) => void;
  onRunOcr?: (att: NoteAttachment) => void;
  onOpenAttachmentOs?: (att: NoteAttachment) => void;
  onRemoveAttachment?: (att: NoteAttachment) => void;
  onRequestUnlock: () => void;
}

export const NoteEditorPane: React.FC<NoteEditorPaneProps> = ({
  note,
  title,
  content,
  theme,
  config,
  allNotes,
  allTags,
  attachmentUrls: _attachmentUrls = {},
  onChangeTitle,
  onChangeContent,
  onChangeDirection,
  onFlushSave,
  onAttachFile,
  onOpenSketchPad,
  onOpenWebcam,
  onScanWia,
  onOpenTableModal,
  onOpenLinkPreviewModal,
  onPasteImageDataUrl,
  onLoadAttachmentPreview: _onLoadAttachmentPreview,
  onEditSketch: _onEditSketch,
  onCropAttachment: _onCropAttachment,
  onRunOcr: _onRunOcr,
  onOpenAttachmentOs: _onOpenAttachmentOs,
  onRemoveAttachment: _onRemoveAttachment,
  onRequestUnlock,
}) => {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const [acKind, setAcKind] = useState<'wiki' | 'tag' | 'slash' | null>(null);
  const [acIsTransclusion, setAcIsTransclusion] = useState(false);
  const [acQuery, setAcQuery] = useState('');
  const [acStartIdx, setAcStartIdx] = useState(0);
  const [acIndex, setAcIndex] = useState(0);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [showMathBuilder, setShowMathBuilder] = useState(false);
  const [showCodePicker, setShowCodePicker] = useState(false);
  const [showStickyModal, setShowStickyModal] = useState(false);
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [pendingSnippetForm, setPendingSnippetForm] = useState<PendingEditorSnippetForm | null>(null);
  const [cursorOffset, setCursorOffset] = useState(0);
  const [bearHideLocal, setBearHideLocal] = useState<boolean | null>(null);
  const [activeBearLine, setActiveBearLine] = useState<number>(0);
  const [toolbarExpanded, toggleToolbarExpanded] = useEditorToolbarExpanded();
  const bearSmartHide = bearHideLocal ?? Boolean(config.bear_smart_hide);
  const contentRef = useRef(content);
  contentRef.current = content;

  const {
    snippets,
    config: expanderConfig,
    saveSnippet,
    deleteSnippet,
    matchBeforeCursor,
    resolveSnippet,
  } = useNotesTextExpander();

  const syncCursorPos = () => {
    const el = taRef.current;
    if (!el) return;
    setCursorOffset(el.selectionStart ?? 0);
  };

  // Bulletproof Undo / Redo stack per note so Ctrl+Z / Ctrl+Y ALWAYS work
  // (even across programmatic toolbar formatting, autocomplete, formulas, etc.)
  const undoRef = useRef<{ noteId: string; stack: string[]; idx: number; lastTypeAt: number }>({
    noteId: note.id,
    stack: [content],
    idx: 0,
    lastTypeAt: 0,
  });
  const [undoMeta, setUndoMeta] = useState({ canUndo: false, canRedo: false });

  const syncUndoFlags = () => {
    const u = undoRef.current;
    setUndoMeta({
      canUndo: u.idx > 0,
      canRedo: u.idx < u.stack.length - 1,
    });
  };

  useEffect(() => {
    undoRef.current = {
      noteId: note.id,
      stack: [content],
      idx: 0,
      lastTypeAt: 0,
    };
    syncUndoFlags();
  }, [note.id]);

  // Sync external updates (e.g. checkbox clicked in reading pane or template inserted)
  useEffect(() => {
    const u = undoRef.current;
    if (u.noteId !== note.id) return;
    if (u.stack[u.idx] !== content) {
      const nextStack = u.stack.slice(0, u.idx + 1);
      nextStack.push(content);
      if (nextStack.length > 150) nextStack.shift();
      u.stack = nextStack;
      u.idx = nextStack.length - 1;
      syncUndoFlags();
    }
  }, [content, note.id]);

  const commitContent = (next: string, immediateHistory = false) => {
    const u = undoRef.current;
    const now = Date.now();
    const currentVal = u.stack[u.idx];
    if (next !== currentVal) {
      const shouldCoalesce =
        !immediateHistory &&
        u.idx > 0 &&
        now - u.lastTypeAt < 450 &&
        Math.abs(next.length - currentVal.length) <= 4;

      if (shouldCoalesce) {
        u.stack[u.idx] = next;
      } else {
        const sliced = u.stack.slice(0, u.idx + 1);
        sliced.push(next);
        if (sliced.length > 150) sliced.shift();
        u.stack = sliced;
        u.idx = sliced.length - 1;
      }
      u.lastTypeAt = now;
      syncUndoFlags();
    }
    onChangeContent(next);
  };

  useEffect(() => {
    const onCtx = (ev: Event) => {
      const detail = (ev as CustomEvent<{ editor?: string; action?: string }>).detail;
      if (!detail || detail.editor !== 'markdown') return;
      if (note.is_read_only && !['undo', 'redo', 'find'].includes(detail.action || '')) return;
      switch (detail.action) {
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
        case 'bold':
          wrapSelection('**');
          break;
        case 'italic':
          wrapSelection('*');
          break;
        case 'underline':
          wrapSelection('<u>', '</u>');
          break;
        case 'highlight':
          wrapSelection('==');
          break;
        case 'task':
          insertAtLineStart('- [ ] ');
          break;
        case 'math':
          setShowMathBuilder(true);
          break;
        case 'code':
          setShowCodePicker(true);
          break;
        case 'find':
          setShowFindReplace(true);
          break;
      }
    };
    window.addEventListener('notebook:notes-ctx-action', onCtx);
    return () => window.removeEventListener('notebook:notes-ctx-action', onCtx);
  });

  const handleUndo = () => {
    const u = undoRef.current;
    if (note.is_read_only || u.idx <= 0) return;
    u.idx -= 1;
    const prev = u.stack[u.idx];
    syncUndoFlags();
    onChangeContent(prev);
  };

  const handleRedo = () => {
    const u = undoRef.current;
    if (note.is_read_only || u.idx >= u.stack.length - 1) return;
    u.idx += 1;
    const next = u.stack[u.idx];
    syncUndoFlags();
    onChangeContent(next);
  };

  const isRtl =
    note.direction === 'rtl' || (note.direction === 'auto' && hasRtlCharacters(content));

  const liveWords = useMemo(
    () => (content.trim() ? content.trim().split(/\s+/).length : 0),
    [content],
  );

  const findCount = useMemo(() => {
    if (!findText) return 0;
    const hay = matchCase ? content : content.toLowerCase();
    const needle = matchCase ? findText : findText.toLowerCase();
    let count = 0;
    let pos = 0;
    while ((pos = hay.indexOf(needle, pos)) !== -1) {
      count += 1;
      pos += Math.max(1, needle.length);
    }
    return count;
  }, [content, findText, matchCase]);

  const jumpToNextMatch = () => {
    const el = taRef.current;
    if (!el || !findText) return;
    const hay = matchCase ? content : content.toLowerCase();
    const needle = matchCase ? findText : findText.toLowerCase();
    const from = el.selectionEnd || 0;
    let idx = hay.indexOf(needle, from);
    if (idx === -1) idx = hay.indexOf(needle, 0);
    if (idx !== -1) {
      el.focus();
      el.setSelectionRange(idx, idx + findText.length);
    }
  };

  const replaceOne = () => {
    if (note.is_read_only || !findText) return;
    const el = taRef.current;
    const hay = matchCase ? content : content.toLowerCase();
    const needle = matchCase ? findText : findText.toLowerCase();
    const startFrom = el ? el.selectionStart : 0;
    let idx = hay.indexOf(needle, startFrom);
    if (idx === -1) idx = hay.indexOf(needle, 0);
    if (idx === -1) return;
    const next = content.slice(0, idx) + replaceText + content.slice(idx + findText.length);
    commitContent(next, true);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(idx + replaceText.length, idx + replaceText.length);
      }
    });
  };

  const replaceAll = () => {
    if (note.is_read_only || !findText) return;
    const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, matchCase ? 'g' : 'gi');
    commitContent(content.replace(re, replaceText), true);
  };

  const insertAtCursor = (snippet: string) => {
    const el = taRef.current;
    if (note.is_read_only || note.is_locked) return;
    if (!el) {
      commitContent(content + snippet, true);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? start;
    const next = content.slice(0, start) + snippet + content.slice(end);
    commitContent(next, true);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const replaceRangeWithExpandedSnippet = (start: number, end: number, expectedKeyword: string, expanded: string) => {
    const latest = contentRef.current;
    if (latest.slice(start, end).toLowerCase() !== expectedKeyword.toLowerCase()) return;
    const next = latest.slice(0, start) + expanded + latest.slice(end);
    commitContent(next, true);
    const nextPos = start + expanded.length;
    setCursorOffset(nextPos);
    requestAnimationFrame(() => {
      const el = taRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const triggerMatchedSnippet = async (match: SnippetMatchResult, endPos: number) => {
    const startPos = Math.max(0, endPos - match.replaceLen);
    const expectedKw = contentRef.current.slice(startPos, endPos);
    try {
      const res = await resolveSnippet(match.snippet.id);
      if (res.pending_fields.length > 0) {
        setPendingSnippetForm({
          snippet: match.snippet,
          fields: res.pending_fields,
          replaceRangeStart: startPos,
          replaceRangeEnd: endPos,
        });
        return;
      }
      if (res.expanded) {
        replaceRangeWithExpandedSnippet(startPos, endPos, expectedKw, res.expanded);
      }
    } catch {
      // ignore failed snippet lookup
    }
  };

  const insertChosenSnippet = async (snippet: Snippet) => {
    const el = taRef.current;
    const start = el?.selectionStart ?? contentRef.current.length;
    const end = el?.selectionEnd ?? start;
    const res = await resolveSnippet(snippet.id);
    if (res.pending_fields.length > 0) {
      setPendingSnippetForm({
        snippet,
        fields: res.pending_fields,
        replaceRangeStart: start,
        replaceRangeEnd: end,
      });
      return;
    }
    const latest = contentRef.current;
    const next = latest.slice(0, start) + res.expanded + latest.slice(end);
    commitContent(next, true);
    const nextPos = start + res.expanded.length;
    setCursorOffset(nextPos);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const hasMarkdownTable = useMemo(
    () => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/m.test(content),
    [content],
  );

  const cursorInTable = useMemo(
    () => isCursorInMarkdownTable(content, cursorOffset),
    [content, cursorOffset],
  );

  const applyTableMutation = (action: MarkdownTableAction) => {
    if (note.is_read_only || note.is_locked) return;
    const el = taRef.current;
    const cursorPos = el?.selectionStart ?? cursorOffset;
    const res = mutateMarkdownTable(content, cursorPos, action);
    if (!res || res.content === content) return;
    commitContent(res.content, true);
    setCursorOffset(res.cursor);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(res.cursor, res.cursor);
    });
  };

  const applyTableAlign = (align: MarkdownTableAlign) => {
    if (note.is_read_only || note.is_locked) return;
    const el = taRef.current;
    const cursorPos = el?.selectionStart ?? cursorOffset;
    const res = setMarkdownTableColAlignment(content, cursorPos, align);
    if (!res) return;
    commitContent(res.content, true);
  };

  const applyTableFormulaSum = () => {
    if (note.is_read_only || note.is_locked) return;
    const el = taRef.current;
    const cursorPos = el?.selectionStart ?? cursorOffset;
    const res = appendMarkdownTableFormulaRow(content, cursorPos, 'SUM');
    if (!res) return;
    commitContent(res.content, true);
    setCursorOffset(res.cursor);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(res.cursor, res.cursor);
    });
  };

  const wrapSelection = (before: string, after = before, placeholder = 'texte') => {
    const el = taRef.current;
    if (!el || note.is_read_only || note.is_locked) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    commitContent(next, true);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertAtLineStart = (prefix: string) => {
    const el = taRef.current;
    if (!el || note.is_read_only || note.is_locked) return;
    const start = el.selectionStart;
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const next = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    commitContent(next, true);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  const indentLines = (unindent: boolean) => {
    const el = taRef.current;
    if (!el || note.is_read_only || note.is_locked) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndRaw = content.indexOf('\n', end);
    const lineEnd = lineEndRaw === -1 ? content.length : lineEndRaw;
    const slice = content.slice(lineStart, lineEnd);
    const updatedSlice = slice
      .split('\n')
      .map((l) => (unindent ? l.replace(/^ {1,2}/, '') : `  ${l}`))
      .join('\n');
    const next = content.slice(0, lineStart) + updatedSlice + content.slice(lineEnd);
    commitContent(next, true);
    requestAnimationFrame(() => {
      el.focus();
      const delta = updatedSlice.length - slice.length;
      el.setSelectionRange(
        Math.max(lineStart, start + (unindent ? 0 : 2)),
        Math.max(lineStart, end + delta),
      );
    });
  };

  const applyTextTransform = (kind: TextTransformKind) => {
    const el = taRef.current;
    if (!el || note.is_read_only || note.is_locked) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const hasSel = end > start;
    const slice = hasSel ? content.slice(start, end) : content;
    let transformed = slice;
    if (kind === 'upper') {
      transformed = slice.toUpperCase();
    } else if (kind === 'lower') {
      transformed = slice.toLowerCase();
    } else if (kind === 'sort') {
      transformed = slice.split('\n').sort((a, b) => a.localeCompare(b, 'fr')).join('\n');
    } else if (kind === 'tasks') {
      transformed = slice
        .split('\n')
        .map((l) => (l.trim() && !/^\s*[-*]\s+\[[ xX]\]/.test(l) ? `- [ ] ${l.replace(/^\s*[-*]\s+/, '')}` : l))
        .join('\n');
    } else if (kind === 'number') {
      let n = 1;
      transformed = slice
        .split('\n')
        .map((l) => (l.trim() ? `${n++}. ${l.replace(/^\s*\d+\.\s+/, '')}` : l))
        .join('\n');
    }
    const next = hasSel ? content.slice(0, start) + transformed + content.slice(end) : transformed;
    commitContent(next, true);
    requestAnimationFrame(() => {
      el.focus();
      if (hasSel) el.setSelectionRange(start, start + transformed.length);
    });
  };

  const handleTextChange = (val: string) => {
    const prevLen = contentRef.current.length;
    commitContent(val, false);
    contentRef.current = val;
    const el = taRef.current;
    if (!el) return;
    const pos = el.selectionStart;

    // Auto-expand Suite Pro text shortcuts (`\email`, `;sig`, `\date`...) when typing forward
    if (val.length > prevLen && !note.is_read_only && !note.is_locked) {
      const match = matchBeforeCursor(val.slice(0, pos), false);
      if (match) {
        void triggerMatchedSnippet(match, pos);
        setAcKind(null);
        return;
      }
    }

    const slice = val.slice(Math.max(0, pos - 60), pos);
    const wikiMatch = slice.match(/(!?)\[\[([^\[\]\n]*)$/);
    if (wikiMatch) {
      setAcKind('wiki');
      setAcIsTransclusion(wikiMatch[1] === '!');
      setAcQuery(wikiMatch[2]);
      setAcStartIdx(pos - wikiMatch[2].length);
      setAcIndex(0);
      return;
    }
    const tagMatch = slice.match(/(?:^|\s)#([\w\p{L}/-]*)$/u);
    if (tagMatch) {
      setAcKind('tag');
      setAcIsTransclusion(false);
      setAcQuery(tagMatch[1]);
      setAcStartIdx(pos - tagMatch[1].length);
      setAcIndex(0);
      return;
    }
    const slashMatch = slice.match(/(?:^|\s)\/([^\s/\n]{0,24})$/);
    if (slashMatch) {
      setAcKind('slash');
      setAcIsTransclusion(false);
      setAcQuery(slashMatch[1]);
      setAcStartIdx(pos - slashMatch[1].length - 1);
      setAcIndex(0);
      return;
    }
    setAcKind(null);
  };

  const wikiSuggestions = useMemo(() => {
    if (acKind !== 'wiki') return [];
    const q = acQuery.toLowerCase();
    const hashPos = q.indexOf('#');
    if (hashPos >= 0) {
      const targetName = q.slice(0, hashPos).trim();
      const secQ = q.slice(hashPos + 1).trim();
      if (targetName.endsWith('.pdf')) {
        return ['page=1', 'page=2', 'page=3'].map((pg) => ({
          label: `${targetName}#${pg} (Transclusion PDF)`,
          insert: `${targetName}#${pg}]]`,
        }));
      }
      const matchNote = allNotes.find(
        (n) =>
          n.title.toLowerCase() === targetName ||
          (n.aliases ?? []).some((a) => a.toLowerCase() === targetName),
      );
      if (!matchNote) return [];
      const headingOpts = extractHeadingsToc(matchNote.content)
        .filter((h) => !secQ || h.text.toLowerCase().includes(secQ))
        .slice(0, 6)
        .map((h) => ({
          label: `${matchNote.title}#${h.text}`,
          insert: `${matchNote.title}#${h.text}]]`,
        }));
      const blockOpts = Array.from(matchNote.content.matchAll(/^(.{1,60}?)\s*\^([A-Za-z0-9_-]+)\s*$/gm))
        .filter((m) => !secQ || m[2].toLowerCase().includes(secQ) || `^${m[2]}`.toLowerCase().includes(secQ))
        .slice(0, 4)
        .map((m) => ({
          label: `${matchNote.title}#^${m[2]} (${m[1].trim()})`,
          insert: `${matchNote.title}#^${m[2]}]]`,
        }));
      return [...headingOpts, ...blockOpts];
    }
    const items: Array<{ label: string; insert: string }> = [];
    for (const n of allNotes) {
      if (n.is_trashed || n.id === note.id) continue;
      if (!q || n.title.toLowerCase().includes(q)) {
        items.push({ label: n.title, insert: `${n.title}]]` });
      }
      for (const alias of n.aliases ?? []) {
        if (!q || alias.toLowerCase().includes(q)) {
          items.push({ label: `${alias} ↪ ${n.title}`, insert: `${n.title}|${alias}]]` });
        }
      }
      if (acIsTransclusion) {
        for (const att of n.attachments) {
          if (att.kind === 'pdf' && (!q || att.name.toLowerCase().includes(q))) {
            items.push({ label: `📄 ${att.name}#page=1`, insert: `${att.name}#page=1]]` });
          }
        }
      }
    }
    return items.slice(0, 10);
  }, [acKind, acQuery, acIsTransclusion, allNotes, note.id]);

  const tagSuggestions = useMemo(() => {
    if (acKind !== 'tag') return [];
    const q = acQuery.toLowerCase();
    return allTags
      .filter((t) => !q || t.includes(q))
      .slice(0, 10)
      .map((t) => ({ label: `#${t}`, insert: `${t} ` }));
  }, [acKind, acQuery, allTags]);

  const slashSuggestions = useMemo(() => {
    if (acKind !== 'slash') return [];
    return filterSlashCommands(acQuery).slice(0, 10);
  }, [acKind, acQuery]);

  const applySlashCommand = (item: SlashCommandItem) => {
    const el = taRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const insertion = item.action === 'insert' && item.snippet ? item.snippet : '';
    const next = content.slice(0, acStartIdx) + insertion + content.slice(pos);
    commitContent(next, true);
    setAcKind(null);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = acStartIdx + insertion.length;
      el.setSelectionRange(cursor, cursor);
      if (item.action === 'modal_math') setShowMathBuilder(true);
      else if (item.action === 'modal_code') setShowCodePicker(true);
      else if (item.action === 'modal_table') onOpenTableModal();
      else if (item.action === 'modal_sticky') setShowStickyModal(true);
    });
  };

  const applyAutocomplete = (insertion: string) => {
    const el = taRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const next = content.slice(0, acStartIdx) + insertion + content.slice(pos);
    commitContent(next, true);
    setAcKind(null);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = acStartIdx + insertion.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  if (note.is_locked && !content) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <Lock className="w-8 h-8 mb-3" style={{ color: theme.accent }} />
        <p className="text-sm mb-3" style={{ color: theme.muted }}>
          Note chiffrée — déverrouillez-la pour afficher ou modifier l’éditeur.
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

  const tools: Array<{ label: string; icon: React.ReactNode; onClick: () => void }> = [
    { label: 'Titre H1 (Ctrl+1)', icon: <Heading1 className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('# ') },
    { label: 'Titre H2 (Ctrl+2)', icon: <Heading2 className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('## ') },
    { label: 'Titre H3 (Ctrl+3)', icon: <Heading3 className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('### ') },
    { label: 'Gras (Ctrl+B)', icon: <Bold className="w-3.5 h-3.5" />, onClick: () => wrapSelection('**') },
    { label: 'Italique (Ctrl+I)', icon: <Italic className="w-3.5 h-3.5" />, onClick: () => wrapSelection('*') },
    { label: 'Souligné (Ctrl+U)', icon: <Underline className="w-3.5 h-3.5" />, onClick: () => wrapSelection('<u>', '</u>') },
    { label: 'Barré (Ctrl+Shift+S)', icon: <Strikethrough className="w-3.5 h-3.5" />, onClick: () => wrapSelection('~~') },
    { label: 'Surligné (Ctrl+Shift+H)', icon: <Highlighter className="w-3.5 h-3.5" />, onClick: () => wrapSelection('==') },
    { label: 'Citation (Ctrl+/)', icon: <Quote className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('> ') },
    { label: 'Liste puces', icon: <List className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('- ') },
    { label: 'Liste numérotée', icon: <ListOrdered className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('1. ') },
    { label: 'Tâche [ ] (Ctrl+L)', icon: <CheckSquare className="w-3.5 h-3.5" />, onClick: () => insertAtLineStart('- [ ] ') },
    { label: 'Tableau', icon: <Table className="w-3.5 h-3.5" />, onClick: onOpenTableModal },
    { label: 'Code inline (Ctrl+E)', icon: <Code className="w-3.5 h-3.5" />, onClick: () => wrapSelection('`') },
    { label: 'Bloc code 58+ langages (Ctrl+Shift+C)', icon: <Code2 className="w-3.5 h-3.5" />, onClick: () => setShowCodePicker(true) },
    { label: 'Formule Math visuelle (Ctrl+M)', icon: <Sigma className="w-3.5 h-3.5" />, onClick: () => setShowMathBuilder(true) },
    { label: 'Diagramme Mermaid', icon: <Workflow className="w-3.5 h-3.5" />, onClick: () => wrapSelection('\n```mermaid\n', '\n```\n', 'flowchart LR\n  A[Début] --> B[Action]') },
    { label: 'Lien Wiki [[...]]', icon: <Link2 className="w-3.5 h-3.5" />, onClick: () => wrapSelection('[[', ']]', 'Titre note') },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden" style={{ background: theme.editorBg }}>
      {/* Formatting & Rich Media Toolbar (0px when collapsed; floats cleanly in corner) */}
      {toolbarExpanded && (
        <div
          className="flex flex-wrap items-center gap-0.5 px-2 py-1 border-b shrink-0 min-w-0 max-w-full"
          style={{ borderColor: theme.border, background: theme.cardBg }}
        >
          <button
            type="button"
            disabled={note.is_read_only || !undoMeta.canUndo}
            onClick={handleUndo}
            title="Annuler (Ctrl+Z)"
            className="p-1 rounded-md hover:opacity-80 disabled:opacity-30 cursor-pointer"
            style={{ color: theme.text }}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={note.is_read_only || !undoMeta.canRedo}
            onClick={handleRedo}
            title="Rétablir (Ctrl+Y / Ctrl+Shift+Z)"
            className="p-1 rounded-md hover:opacity-80 disabled:opacity-30 cursor-pointer"
            style={{ color: theme.text }}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

          {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            disabled={note.is_read_only}
            onClick={t.onClick}
            title={t.label}
            className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
            style={{ color: theme.text }}
          >
            {t.icon}
          </button>
        ))}

        {!note.is_read_only && hasMarkdownTable && (
          <div
            className="inline-flex flex-wrap items-center gap-0.5 px-1 py-0.5 rounded-lg border text-[10px] font-medium max-w-full"
            style={{
              borderColor: theme.border,
              background: theme.cardBg,
              color: theme.text,
              opacity: cursorInTable ? 1 : 0.55,
            }}
            title={
              cursorInTable
                ? 'Modifier le tableau Markdown actif (où se trouve le curseur)'
                : 'Placez le curseur dans un tableau pour le modifier'
            }
          >
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableMutation('add_row');
              }}
              title="Ajouter une ligne en bas du tableau actif"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              style={{ color: theme.accent }}
            >
              +Ligne
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableMutation('del_row');
              }}
              title="Supprimer la ligne où se trouve le curseur"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed opacity-80"
            >
              −L
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableMutation('add_col');
              }}
              title="Ajouter une colonne tout à droite du tableau actif"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              style={{ color: theme.accent }}
            >
              +Col
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableMutation('del_col');
              }}
              title="Supprimer la colonne où se trouve le curseur"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed opacity-80"
            >
              −C
            </button>
            <span style={{ color: theme.border }}>|</span>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableAlign('left');
              }}
              title="Aligner la colonne à gauche"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer"
            >
              ◧
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableAlign('center');
              }}
              title="Centrer la colonne"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer"
            >
              ◫
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableAlign('right');
              }}
              title="Aligner la colonne à droite"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer"
            >
              ◨
            </button>
            <button
              type="button"
              disabled={!cursorInTable}
              onMouseDown={(e) => {
                e.preventDefault();
                applyTableFormulaSum();
              }}
              title="Ajouter ligne =SUM() sur cette colonne"
              className="px-1 py-0.5 rounded hover:opacity-80 disabled:opacity-40 cursor-pointer font-bold"
              style={{ color: theme.accent }}
            >
              Σ
            </button>
          </div>
        )}

        <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

        <button
          type="button"
          onClick={() => setBearHideLocal((v) => !(v ?? Boolean(config.bear_smart_hide)))}
          title="Masquage intelligent Bear : masque la syntaxe Markdown sauf sur la ligne active"
          className="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          style={{
            borderColor: bearSmartHide ? theme.accent : theme.border,
            background: bearSmartHide ? theme.accentSoft : 'transparent',
            color: bearSmartHide ? theme.accent : theme.muted,
          }}
        >
          <EyeOff className="w-3 h-3" /> Bear Hide
        </button>

        <button
          type="button"
          disabled={note.is_read_only}
          onClick={onAttachFile}
          title="Joindre image, GIF, vidéo, PDF ou fichier"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{ color: theme.accent }}
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={note.is_read_only}
          onClick={onOpenSketchPad}
          title="Dessiner à la main (croquis éditable)"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{ color: theme.accent }}
        >
          <Brush className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={note.is_read_only}
          onClick={onOpenWebcam}
          title="Prendre une photo / document (Webcam)"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{ color: theme.text }}
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={note.is_read_only}
          onClick={onScanWia}
          title="Numériser depuis scanner Windows (WIA) + OCR"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{ color: theme.text }}
        >
          <ScanLine className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={note.is_read_only}
          onClick={onOpenLinkPreviewModal}
          title="Ajouter un lien Web avec aperçu visuel"
          className="p-1 rounded-md hover:opacity-80 disabled:opacity-35 cursor-pointer"
          style={{ color: theme.text }}
        >
          <Globe className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowFindReplace((s) => !s)}
          title="Rechercher & Remplacer dans la note (Ctrl+F / Ctrl+H)"
          className="p-1 rounded-md hover:opacity-80 cursor-pointer"
          style={{
            color: showFindReplace ? theme.accent : theme.text,
            background: showFindReplace ? theme.accentSoft : 'transparent',
          }}
        >
          <Replace className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 mx-0.5" style={{ background: theme.border }} />

        <ToolbarRichPopovers
          theme={theme}
          disabled={note.is_read_only}
          onOpenStickyModal={() => setShowStickyModal(true)}
          onInsertSnippet={insertAtCursor}
          onWrapInline={(before, after, placeholder) => wrapSelection(before, after, placeholder)}
          onTransformSelection={applyTextTransform}
        />

        <button
          type="button"
          disabled={note.is_read_only}
          onClick={() => setShowSnippetModal(true)}
          title="Raccourcis Texte Suite Pro (\email) — Insérer ou créer un raccourci ici"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-medium hover:opacity-85 disabled:opacity-35 cursor-pointer whitespace-nowrap"
          style={{
            borderColor: theme.border,
            background: theme.appBg,
            color: theme.accent,
          }}
        >
          <Zap className="w-3 h-3" />
          <span>Raccourcis</span>
        </button>

        <div className="ml-auto flex items-center gap-1 shrink-0">
          <Languages className="w-3.5 h-3.5" style={{ color: theme.muted }} />
          <select
            value={note.direction}
            onChange={(e) => onChangeDirection(e.target.value as 'auto' | 'ltr' | 'rtl')}
            className="text-[10px] px-1.5 py-0.5 rounded border outline-none cursor-pointer"
            style={{
              background: theme.appBg,
              borderColor: theme.border,
              color: theme.text,
            }}
            title="Sens d’écriture (LTR / RTL Arabe-Hébreu-Persan)"
          >
            <option value="auto">Auto</option>
            <option value="ltr">LTR →</option>
            <option value="rtl">RTL ←</option>
          </select>
          <button
            type="button"
            onClick={toggleToolbarExpanded}
            data-editor-toolbar-toggle="markdown"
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

      {/* Optional Find & Replace Bar */}
      {showFindReplace && (
        <div
          className="px-3 py-2 border-b flex flex-wrap items-center gap-2 text-xs shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-1.5 px-2 py-1 rounded border" style={{ background: theme.appBg, borderColor: theme.border }}>
            <Search className="w-3 h-3 opacity-60" />
            <input
              type="text"
              autoFocus
              value={findText}
              onChange={(e) => setFindText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  jumpToNextMatch();
                } else if (e.key === 'Escape') {
                  setShowFindReplace(false);
                  taRef.current?.focus();
                }
              }}
              placeholder="Rechercher..."
              className="bg-transparent outline-none w-32"
            />
            <span className="text-[10px] opacity-65">{findCount}</span>
          </div>
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Remplacer par..."
            className="px-2 py-1 rounded border bg-transparent outline-none w-32"
            style={{ borderColor: theme.border }}
          />
          <label className="inline-flex items-center gap-1 cursor-pointer opacity-80">
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => setMatchCase(e.target.checked)}
              className="accent-rose-500"
            />
            Aa
          </label>
          <button
            type="button"
            onClick={jumpToNextMatch}
            className="px-2 py-1 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Suivant
          </button>
          <button
            type="button"
            disabled={note.is_read_only || !findText}
            onClick={replaceOne}
            className="px-2 py-1 rounded border cursor-pointer disabled:opacity-40"
            style={{ borderColor: theme.border }}
          >
            Remplacer
          </button>
          <button
            type="button"
            disabled={note.is_read_only || !findText}
            onClick={replaceAll}
            className="px-2 py-1 rounded text-white font-semibold cursor-pointer disabled:opacity-40"
            style={{ background: theme.accent }}
          >
            Tout
          </button>
          <button
            type="button"
            onClick={() => setShowFindReplace(false)}
            className="ml-auto p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Word Goal Progress Bar */}
      {note.word_goal && note.word_goal > 0 && (
        <div
          className="px-5 py-1.5 border-b flex items-center gap-3 text-[11px] shrink-0"
          style={{ borderColor: theme.border, background: theme.appBg }}
        >
          <span style={{ color: theme.muted }}>
            Objectif : <strong style={{ color: theme.heading }}>{liveWords}</strong> / {note.word_goal} mots
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-black/25 overflow-hidden">
            <div
              className="h-full transition-all"
              style={{
                width: `${Math.min(100, Math.round((liveWords / note.word_goal) * 100))}%`,
                background: liveWords >= note.word_goal ? '#10b981' : theme.accent,
              }}
            />
          </div>
          <span className="font-semibold" style={{ color: liveWords >= note.word_goal ? '#10b981' : theme.accent }}>
            {Math.min(100, Math.round((liveWords / note.word_goal) * 100))}%
          </span>
        </div>
      )}

      {/* Scrollable Note Sheet (Title + Body scroll together seamlessly) + Pinned Autocomplete Popover */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        {!toolbarExpanded && (
          <div
            className="absolute top-2 right-3 z-10 flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border shadow-sm backdrop-blur-sm opacity-80 hover:opacity-100 transition-opacity"
            style={{ background: theme.cardBg, borderColor: theme.border }}
          >
            <button
              type="button"
              disabled={note.is_read_only || !undoMeta.canUndo}
              onClick={handleUndo}
              title="Annuler (Ctrl+Z)"
              className="p-1 rounded-md hover:opacity-80 disabled:opacity-30 cursor-pointer"
              style={{ color: theme.text }}
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={note.is_read_only || !undoMeta.canRedo}
              onClick={handleRedo}
              title="Rétablir (Ctrl+Y / Ctrl+Shift+Z)"
              className="p-1 rounded-md hover:opacity-80 disabled:opacity-30 cursor-pointer"
              style={{ color: theme.text }}
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowFindReplace((s) => !s)}
              title="Rechercher & Remplacer (Ctrl+F / Ctrl+H)"
              className="p-1 rounded-md hover:opacity-85 cursor-pointer"
              style={{
                color: showFindReplace ? theme.accent : theme.text,
                background: showFindReplace ? theme.accentSoft : 'transparent',
              }}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-3.5 mx-0.5" style={{ background: theme.border }} />
            <button
              type="button"
              onClick={toggleToolbarExpanded}
              data-editor-toolbar-toggle="markdown"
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
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {/* Title Input */}
          <div className={`px-6 pt-4 pb-1 shrink-0 ${!toolbarExpanded ? 'pr-44' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
            <input
              type="text"
              value={title}
              readOnly={note.is_read_only}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Titre de la note..."
              className="notes-title-input w-full text-xl font-bold bg-transparent outline-none focus:outline-none focus-visible:outline-none border-b pb-2"
              style={{
                color: theme.heading,
                borderColor: theme.border,
                fontFamily: config.font_heading,
              }}
            />
          </div>

          {bearSmartHide ? (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="w-full flex-1 px-6 py-3 pb-10 space-y-1"
              style={{
                color: theme.text,
                fontFamily: config.font_body,
                fontSize: `${config.font_size_px}px`,
                lineHeight: config.line_height,
              }}
            >
            {content.split(/\r?\n/).map((line, lIdx, allLines) => {
              const isActive = lIdx === activeBearLine;
              if (isActive) {
                return (
                  <input
                    key={lIdx}
                    type="text"
                    autoFocus
                    readOnly={note.is_read_only}
                    value={line}
                    onChange={(e) => {
                      const nextLines = [...allLines];
                      nextLines[lIdx] = e.target.value;
                      commitContent(nextLines.join('\n'), false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp' && lIdx > 0) {
                        e.preventDefault();
                        setActiveBearLine(lIdx - 1);
                      } else if (e.key === 'ArrowDown' && lIdx < allLines.length - 1) {
                        e.preventDefault();
                        setActiveBearLine(lIdx + 1);
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        const nextLines = [...allLines];
                        nextLines.splice(lIdx + 1, 0, '');
                        commitContent(nextLines.join('\n'), true);
                        setActiveBearLine(lIdx + 1);
                      }
                    }}
                    className="w-full px-2 py-0.5 rounded outline-none font-mono text-[0.95em]"
                    style={{ background: theme.accentSoft, color: theme.heading }}
                  />
                );
              }
              const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
              const todoMatch = line.match(/^(\s*[-*]\s+\[([ xX])\]\s+)(.*)$/);
              const cleaned = (hMatch ? hMatch[2] : todoMatch ? todoMatch[3] : line)
                .replace(/\*\*([^*]+)\*\*/g, '$1')
                .replace(/\*([^*]+)\*/g, '$1')
                .replace(/~~([^~]+)~~/g, '$1')
                .replace(/==([^=]+)==/g, '$1')
                .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
                .replace(/\[\[([^\]]+)\]\]/g, '$1');
              return (
                <div
                  key={lIdx}
                  onClick={() => setActiveBearLine(lIdx)}
                  className="min-h-[1.5em] px-2 py-0.5 rounded hover:bg-white/[0.03] cursor-text"
                  style={{
                    fontWeight: hMatch ? 700 : 400,
                    fontSize: hMatch ? `${1.35 - hMatch[1].length * 0.12}em` : '1em',
                    color: hMatch ? theme.heading : theme.text,
                    textDecoration: todoMatch && todoMatch[2].toLowerCase() === 'x' ? 'line-through' : 'none',
                    opacity: todoMatch && todoMatch[2].toLowerCase() === 'x' ? 0.55 : 1,
                  }}
                >
                  {todoMatch ? `${todoMatch[2].toLowerCase() === 'x' ? '☑' : '☐'} ` : ''}
                  {cleaned || '\u00A0'}
                </div>
              );
            })}
          </div>
        ) : (
        <div
          className="grid flex-1 min-h-[260px] min-w-0 cursor-text"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              taRef.current?.focus();
            }
          }}
        >
          <div
            aria-hidden="true"
            dir={isRtl ? 'rtl' : 'ltr'}
            className="invisible whitespace-pre-wrap break-words px-6 py-3 pb-10 pointer-events-none select-none min-w-0"
            style={{
              gridArea: '1 / 1',
              fontFamily: config.font_body,
              fontSize: `${config.font_size_px}px`,
              lineHeight: config.line_height,
            }}
          >
            {`${content || ' '}\n\u200b`}
          </div>
          <textarea
            ref={taRef}
            dir={isRtl ? 'rtl' : 'ltr'}
            readOnly={note.is_read_only}
            value={content}
          onChange={(e) => {
            handleTextChange(e.target.value);
            setCursorOffset(e.target.selectionStart ?? 0);
          }}
          onClick={syncCursorPos}
          onKeyUp={syncCursorPos}
          onSelect={syncCursorPos}
          onPaste={(e) => {
            const items = e.clipboardData?.items;
            if (!items || note.is_read_only) return;
            for (const item of Array.from(items)) {
              if (item.type.startsWith('image/')) {
                const file = item.getAsFile();
                if (!file) continue;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    onPasteImageDataUrl(reader.result);
                  }
                };
                reader.readAsDataURL(file);
                e.preventDefault();
                break;
              }
            }
          }}
          onKeyDown={(e) => {
            if (acKind) {
              const activeLen =
                acKind === 'slash'
                  ? slashSuggestions.length
                  : acKind === 'wiki'
                  ? wikiSuggestions.length
                  : tagSuggestions.length;
              if (e.key === 'Escape') {
                e.preventDefault();
                setAcKind(null);
                return;
              }
              if (activeLen > 0 && e.key === 'ArrowDown') {
                e.preventDefault();
                setAcIndex((prev) => (prev + 1) % activeLen);
                return;
              }
              if (activeLen > 0 && e.key === 'ArrowUp') {
                e.preventDefault();
                setAcIndex((prev) => (prev - 1 + activeLen) % activeLen);
                return;
              }
              if (activeLen > 0 && e.key === 'Enter' && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault();
                const idx = Math.min(acIndex, activeLen - 1);
                if (acKind === 'slash') applySlashCommand(slashSuggestions[idx]);
                else if (acKind === 'wiki') applyAutocomplete(wikiSuggestions[idx].insert);
                else applyAutocomplete(tagSuggestions[idx].insert);
                return;
              }
            }
            const ctrl = e.ctrlKey || e.metaKey;
            const k = e.key.toLowerCase();
            if (ctrl && !e.shiftKey && k === 'z') {
              e.preventDefault();
              handleUndo();
            } else if ((ctrl && k === 'y') || (ctrl && e.shiftKey && k === 'z')) {
              e.preventDefault();
              handleRedo();
            } else if (ctrl && k === 'b') {
              e.preventDefault();
              wrapSelection('**');
            } else if (ctrl && k === 'i') {
              e.preventDefault();
              wrapSelection('*');
            } else if (ctrl && k === 'u') {
              e.preventDefault();
              wrapSelection('<u>', '</u>');
            } else if (ctrl && e.shiftKey && k === 's') {
              e.preventDefault();
              wrapSelection('~~');
            } else if (ctrl && e.shiftKey && k === 'h') {
              e.preventDefault();
              wrapSelection('==');
            } else if (ctrl && k === 'e') {
              e.preventDefault();
              wrapSelection('`');
            } else if (ctrl && e.shiftKey && k === 'c') {
              e.preventDefault();
              setShowCodePicker(true);
            } else if (ctrl && k === 'm') {
              e.preventDefault();
              setShowMathBuilder(true);
            } else if (ctrl && k === 'l') {
              e.preventDefault();
              insertAtLineStart('- [ ] ');
            } else if (ctrl && k === '/') {
              e.preventDefault();
              insertAtLineStart('> ');
            } else if (ctrl && k === '1') {
              e.preventDefault();
              insertAtLineStart('# ');
            } else if (ctrl && k === '2') {
              e.preventDefault();
              insertAtLineStart('## ');
            } else if (ctrl && k === '3') {
              e.preventDefault();
              insertAtLineStart('### ');
            } else if (ctrl && (k === 'h' || k === 'f')) {
              e.preventDefault();
              setShowFindReplace(true);
            } else if (ctrl && !e.shiftKey && k === 's') {
              e.preventDefault();
              onFlushSave?.();
            } else if (
              e.altKey &&
              e.shiftKey &&
              !ctrl &&
              !e.metaKey &&
              (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
              !note.is_read_only &&
              !note.is_locked
            ) {
              const el = taRef.current;
              if (!el) return;
              e.preventDefault();
              const dir = e.key === 'ArrowDown' ? 'down' : 'up';
              const res = duplicateMarkdownLines(content, el.selectionStart, el.selectionEnd, dir);
              commitContent(res.content, true);
              setCursorOffset(res.nextSelStart);
              requestAnimationFrame(() => {
                el.focus();
                el.setSelectionRange(res.nextSelStart, res.nextSelEnd);
              });
              return;
            } else if (
              e.altKey &&
              !e.shiftKey &&
              !ctrl &&
              !e.metaKey &&
              (e.key === 'ArrowDown' || e.key === 'ArrowUp') &&
              !note.is_read_only &&
              !note.is_locked
            ) {
              const el = taRef.current;
              if (!el) return;
              e.preventDefault();
              const dir = e.key === 'ArrowDown' ? 'down' : 'up';
              const res = moveMarkdownLines(content, el.selectionStart, el.selectionEnd, dir);
              if (!res.moved) return;
              commitContent(res.content, true);
              setCursorOffset(res.nextSelStart);
              requestAnimationFrame(() => {
                el.focus();
                el.setSelectionRange(res.nextSelStart, res.nextSelEnd);
              });
              return;
            } else if (
              !ctrl &&
              !e.altKey &&
              !e.metaKey &&
              !note.is_read_only &&
              !note.is_locked &&
              ((e.key === ' ') || (e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && !e.shiftKey))
            ) {
              const el = taRef.current;
              if (el && el.selectionStart === el.selectionEnd) {
                const pos = el.selectionStart;
                const match = matchBeforeCursor(contentRef.current.slice(0, pos), true);
                if (match) {
                  e.preventDefault();
                  void triggerMatchedSnippet(match, pos);
                  return;
                }
              }
              if (e.key === 'Tab') {
                e.preventDefault();
                indentLines(e.shiftKey);
              }
            } else if (e.key === 'Tab' && !note.is_read_only) {
              e.preventDefault();
              indentLines(e.shiftKey);
            }
          }}
          placeholder="Écrivez en Markdown, #tags, [[WikiLinks]], formule visuelle (Σ / Ctrl+M), bloc de code (Ctrl+Shift+C) ou collez une image (Ctrl+V)..."
          data-notes-editor="markdown"
          className="w-full h-full resize-none px-6 py-3 pb-10 bg-transparent outline-none focus:outline-none focus-visible:outline-none overflow-hidden"
          style={{
            gridArea: '1 / 1',
            color: theme.text,
            fontFamily: config.font_body,
            fontSize: `${config.font_size_px}px`,
            lineHeight: config.line_height,
          }}
        />
        </div>
        )}
        </div>

        {acKind && (wikiSuggestions.length > 0 || tagSuggestions.length > 0 || slashSuggestions.length > 0) && (
          <div
            className="absolute left-6 bottom-4 w-80 max-h-60 overflow-y-auto rounded-xl border shadow-2xl z-20 p-1.5 space-y-0.5"
            style={{ background: theme.cardBg, borderColor: theme.border }}
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase" style={{ color: theme.muted }}>
              {acKind === 'slash'
                ? 'Menu / Commandes rapides (↑/↓/Entrée)'
                : acKind === 'wiki'
                ? acIsTransclusion
                  ? 'Transclusion ![[Note#Section]]'
                  : 'Lien Wiki [[Note#Section]]'
                : 'Tags #hiérarchie'}
            </div>
            {acKind === 'slash'
              ? slashSuggestions.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applySlashCommand(item)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:opacity-90 cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      color: theme.text,
                      background: idx === acIndex ? theme.accentSoft : theme.appBg,
                      outline: idx === acIndex ? `1px solid ${theme.accent}` : 'none',
                    }}
                  >
                    <span className="font-medium truncate">{item.label}</span>
                    <span className="text-[10px] shrink-0" style={{ color: theme.muted }}>
                      {item.hint}
                    </span>
                  </button>
                ))
              : (acKind === 'wiki' ? wikiSuggestions : tagSuggestions).map((item, idx) => (
                  <button
                    key={item.insert}
                    type="button"
                    onClick={() => applyAutocomplete(item.insert)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:opacity-85 cursor-pointer truncate block"
                    style={{
                      color: theme.text,
                      background: idx === acIndex ? theme.accentSoft : theme.appBg,
                      outline: idx === acIndex ? `1px solid ${theme.accent}` : 'none',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
          </div>
        )}
      </div>

      {showMathBuilder && (
        <MathFormulaBuilderModal
          theme={theme}
          onInsert={insertAtCursor}
          onClose={() => setShowMathBuilder(false)}
        />
      )}

      {showCodePicker && (
        <CodeBlockPickerModal
          theme={theme}
          onInsert={insertAtCursor}
          onClose={() => setShowCodePicker(false)}
        />
      )}

      {showStickyModal && (
        <StickyNoteModal
          theme={theme}
          initialText={
            taRef.current
              ? content.slice(taRef.current.selectionStart, taRef.current.selectionEnd)
              : ''
          }
          onInsert={insertAtCursor}
          onClose={() => setShowStickyModal(false)}
        />
      )}

      {showSnippetModal && (
        <NoteSnippetQuickModal
          theme={theme}
          snippets={snippets}
          config={expanderConfig}
          initialContent={
            taRef.current
              ? content.slice(taRef.current.selectionStart, taRef.current.selectionEnd)
              : ''
          }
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
          fields={pendingSnippetForm.fields}
          onSubmit={async (values) => {
            const res = await resolveSnippet(pendingSnippetForm.snippet.id, values);
            const latest = contentRef.current;
            const start = pendingSnippetForm.replaceRangeStart ?? latest.length;
            const end = pendingSnippetForm.replaceRangeEnd ?? start;
            const next = latest.slice(0, start) + res.expanded + latest.slice(end);
            commitContent(next, true);
            const nextPos = start + res.expanded.length;
            setCursorOffset(nextPos);
            requestAnimationFrame(() => {
              const el = taRef.current;
              if (!el) return;
              el.focus();
              el.setSelectionRange(nextPos, nextPos);
            });
          }}
          onClose={() => setPendingSnippetForm(null)}
        />
      )}
    </div>
  );
};

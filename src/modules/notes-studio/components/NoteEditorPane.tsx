import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bold,
  Brush,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronRight,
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
  Network,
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
  applyMultiCursorInput,
  buildEditorSegments,
  computeAutoIndentEnter,
  computeFoldableSections,
  findNextOccurrence,
  findWordAtOffset,
  handleAutoPairBackspace,
  handleAutoPairKey,
  MERMAID_TEMPLATES,
  spliceOpenSegment,
  type TextRange,
} from '../utils/editorHelpers';
import {
  filterSlashCommands,
  type SlashCommandItem,
} from '../utils/wikiFeatures';
import {
  buildWordAutocompleteSuggestions,
  collectVaultWordIndex,
  collectWordIndexFromText,
  extractWordTokenBeforeCursor,
  measureTextareaCaretCoords,
  type WordSuggestionItem,
} from '../utils/wordAutocomplete';
import type { SnippetMatchResult } from '../utils/snippetExpand';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { AutocompletePopup, type CaretPopupAnchor } from './AutocompletePopup';
import { CodeBlockPickerModal } from './CodeBlockPickerModal';
const MathFormulaBuilderModal = React.lazy(() =>
  import('./MathFormulaBuilderModal').then((m) => ({ default: m.MathFormulaBuilderModal })),
);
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
  onToggleLineNumbers?: (next: boolean) => void;
  autoPairsEnabled?: boolean;
  showColumnGuide?: boolean;
  highlightActiveLine?: boolean;
  typewriterMode?: boolean;
  goToLineTrigger?: number;
  foldAllSignal?: number;
  splitScrollSync?: boolean;
  externalScrollRatio?: number | null;
  onEditorScrollRatio?: (ratio: number) => void;
  onDropFiles?: (files: FileList) => void;
  onEditorMetaChange?: (meta: {
    line: number;
    col: number;
    foldableCount: number;
    foldedCount: number;
  }) => void;
  onFlushSave?: () => void;
  onAttachFile: () => void;
  onOpenSketchPad: () => void;
  onOpenWebcam: () => void;
  onScanWia: () => void;
  onOpenTableModal: () => void;
  onOpenLinkPreviewModal: () => void;
  onOpenMedicalModal?: () => void;
  onOpenOcclusionModal?: () => void;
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
  onToggleLineNumbers,
  autoPairsEnabled: controlledAutoPairs,
  showColumnGuide: controlledColumnGuide,
  highlightActiveLine: controlledHighlightActiveLine,
  typewriterMode: controlledTypewriterMode,
  goToLineTrigger,
  foldAllSignal,
  splitScrollSync = true,
  externalScrollRatio,
  onEditorScrollRatio,
  onDropFiles,
  onEditorMetaChange,
  onFlushSave,
  onAttachFile,
  onOpenSketchPad,
  onOpenWebcam,
  onScanWia,
  onOpenTableModal,
  onOpenLinkPreviewModal,
  onOpenMedicalModal,
  onOpenOcclusionModal,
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
  const activeFoldSegRef = useRef<{ el: HTMLTextAreaElement; segOffset: number } | null>(null);
  const scrollSheetRef = useRef<HTMLDivElement | null>(null);
  const isApplyingExternalScrollRef = useRef(false);
  const [dragFilesOver, setDragFilesOver] = useState(false);
  const [acKind, setAcKind] = useState<'wiki' | 'tag' | 'slash' | 'word' | null>(null);
  const [acIsTransclusion, setAcIsTransclusion] = useState(false);
  const [acQuery, setAcQuery] = useState('');
  const [acStartIdx, setAcStartIdx] = useState(0);
  const [acIndex, setAcIndex] = useState(0);
  const [acAnchor, setAcAnchor] = useState<CaretPopupAnchor | null>(null);
  const [acWordItems, setAcWordItems] = useState<WordSuggestionItem[]>([]);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [showGoToLine, setShowGoToLine] = useState(false);
  const [goToLineInput, setGoToLineInput] = useState('');
  const [foldedHeadings, setFoldedHeadings] = useState<Set<number>>(() => new Set());
  const [autoPairsLocal] = useState(true);
  const [showColumnGuideLocal] = useState(false);
  const [highlightActiveLineLocal] = useState(false);
  const [typewriterLocal] = useState(false);
  const autoPairsEnabled = controlledAutoPairs ?? autoPairsLocal;
  const showColumnGuide = controlledColumnGuide ?? showColumnGuideLocal;
  const highlightActiveLine = controlledHighlightActiveLine ?? highlightActiveLineLocal;
  const typewriterMode = controlledTypewriterMode ?? typewriterLocal;
  const [multiCarets, setMultiCarets] = useState<TextRange[]>([]);
  const [showMermaidTemplates, setShowMermaidTemplates] = useState(false);
  const [mermaidPos, setMermaidPos] = useState<{ top: number; left: number }>({ top: 80, left: 16 });
  const mermaidPortalRef = useRef<HTMLDivElement | null>(null);
  const mermaidBtnRef = useRef<HTMLButtonElement | null>(null);
  const [showMathBuilder, setShowMathBuilder] = useState(false);
  const [showCodePicker, setShowCodePicker] = useState(false);
  const [showStickyModal, setShowStickyModal] = useState(false);
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [pendingSnippetForm, setPendingSnippetForm] = useState<PendingEditorSnippetForm | null>(null);
  const [cursorOffset, setCursorOffset] = useState(0);
  const [bearHideLocal, setBearHideLocal] = useState<boolean | null>(null);
  const [lineNumbersLocal, setLineNumbersLocal] = useState<boolean | null>(null);
  const [activeBearLine, setActiveBearLine] = useState<number>(0);
  const [toolbarExpanded, toggleToolbarExpanded] = useEditorToolbarExpanded();
  const bearSmartHide = bearHideLocal ?? Boolean(config.bear_smart_hide);
  const showLineNumbers = lineNumbersLocal ?? (config.show_line_numbers ?? true);
  const activeCursorLine = useMemo(
    () => Math.max(0, content.slice(0, cursorOffset).split(/\r?\n/).length - 1),
    [content, cursorOffset],
  );
  const activeColNum = useMemo(() => {
    const seg = content.slice(0, cursorOffset).split(/\r?\n/);
    return (seg[seg.length - 1]?.length ?? 0) + 1;
  }, [content, cursorOffset]);
  const editorLines = useMemo(() => content.split(/\r?\n/), [content]);
  const lineCharOffsets = useMemo(() => {
    const offs: number[] = new Array(editorLines.length);
    let acc = 0;
    for (let i = 0; i < editorLines.length; i += 1) {
      offs[i] = acc;
      acc += editorLines[i].length + 1;
    }
    return offs;
  }, [editorLines]);
  useEffect(() => {
    if (!splitScrollSync || externalScrollRatio == null) return;
    const sc = scrollSheetRef.current;
    if (!sc) return;
    const maxScroll = sc.scrollHeight - sc.clientHeight;
    if (maxScroll <= 8) return;
    isApplyingExternalScrollRef.current = true;
    sc.scrollTop = Math.max(0, Math.min(maxScroll, externalScrollRatio * maxScroll));
    requestAnimationFrame(() => {
      isApplyingExternalScrollRef.current = false;
    });
  }, [externalScrollRatio, splitScrollSync]);
  const foldableMap = useMemo(() => {
    const m = new Map<number, { level: 1 | 2 | 3; endLine: number }>();
    for (const s of computeFoldableSections(editorLines)) {
      m.set(s.headingLine, { level: s.level, endLine: s.endLine });
    }
    return m;
  }, [editorLines]);
  const editorSegments = useMemo(
    () => buildEditorSegments(editorLines, foldedHeadings),
    [editorLines, foldedHeadings],
  );
  useEffect(() => {
    setFoldedHeadings(new Set());
    setMultiCarets([]);
  }, [note.id]);
  useEffect(() => {
    setLineNumbersLocal(null);
  }, [config.show_line_numbers]);
  useEffect(() => {
    if (!goToLineTrigger) return;
    setGoToLineInput(String(activeCursorLine + 1));
    setShowGoToLine((v) => !v);
  }, [goToLineTrigger]);
  useEffect(() => {
    if (!foldAllSignal) return;
    setFoldedHeadings((prev) =>
      prev.size > 0 ? new Set() : new Set(foldableMap.keys()),
    );
  }, [foldAllSignal]);
  useEffect(() => {
    onEditorMetaChange?.({
      line: activeCursorLine + 1,
      col: activeColNum,
      foldableCount: foldableMap.size,
      foldedCount: foldedHeadings.size,
    });
  }, [activeCursorLine, activeColNum, foldableMap.size, foldedHeadings.size, onEditorMetaChange]);
  useEffect(() => {
    if (!typewriterMode) return;
    const sc = scrollSheetRef.current;
    if (!sc) return;
    const approxLineH = config.font_size_px * config.line_height;
    const targetTop = Math.max(0, 72 + activeCursorLine * approxLineH - sc.clientHeight * 0.42);
    sc.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [activeCursorLine, typewriterMode, config.font_size_px, config.line_height]);

  const toggleFoldHeading = (lineIdx: number) => {
    setFoldedHeadings((prev) => {
      const next = new Set(prev);
      if (next.has(lineIdx)) next.delete(lineIdx);
      else next.add(lineIdx);
      return next;
    });
  };

  const jumpToLine = (targetOneBased: number) => {
    const total = editorLines.length;
    const targetIdx = Math.max(0, Math.min(total - 1, targetOneBased - 1));
    setFoldedHeadings((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set(prev);
      for (const hLine of Array.from(prev)) {
        const sec = foldableMap.get(hLine);
        if (sec && targetIdx > hLine && targetIdx <= sec.endLine) next.delete(hLine);
      }
      return next;
    });
    let offset = 0;
    for (let i = 0; i < targetIdx; i += 1) {
      offset += editorLines[i].length + 1;
    }
    const lineEnd = offset + (editorLines[targetIdx]?.length ?? 0);
    setCursorOffset(offset);
    setShowGoToLine(false);
    requestAnimationFrame(() => {
      const el = taRef.current;
      const sc = scrollSheetRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(offset, lineEnd);
      }
      if (sc) {
        const approxLineH = config.font_size_px * config.line_height;
        sc.scrollTo({
          top: Math.max(0, 72 + targetIdx * approxLineH - sc.clientHeight * 0.35),
          behavior: 'smooth',
        });
      }
    });
  };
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

  const getActiveTarget = (): { el: HTMLTextAreaElement | null; segOffset: number } => {
    if (foldedHeadings.size > 0 && activeFoldSegRef.current?.el?.isConnected) {
      return activeFoldSegRef.current;
    }
    return { el: taRef.current, segOffset: 0 };
  };

  const syncCursorPos = (targetEl?: HTMLTextAreaElement | null, segOffset = 0) => {
    const el = targetEl ?? getActiveTarget().el;
    if (!el) return;
    setCursorOffset(segOffset + (el.selectionStart ?? 0));
  };

  const wordAutocompleteEnabled = config.word_autocomplete ?? true;
  const deferredContentForWords = useDeferredValue(content);
  const deferredNoteWordsIndex = useMemo(
    () => collectWordIndexFromText(deferredContentForWords),
    [deferredContentForWords],
  );
  const vaultWordsIndex = useMemo(
    () => collectVaultWordIndex(allNotes, note.id),
    [allNotes, note.id],
  );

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

  useEffect(() => {
    if (!showMermaidTemplates) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (mermaidBtnRef.current?.contains(target) || mermaidPortalRef.current?.contains(target)) return;
      setShowMermaidTemplates(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMermaidTemplates(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showMermaidTemplates]);

  const wrapSelection = (before: string, after = before, placeholder = 'texte') => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset } = getActiveTarget();
    if (!el) {
      const ins = before + placeholder + after;
      const pos = Math.max(0, Math.min(content.length, cursorOffset));
      const next = content.slice(0, pos) + ins + content.slice(pos);
      commitContent(next, true);
      setCursorOffset(pos + before.length + placeholder.length);
      return;
    }
    const start = segOffset + el.selectionStart;
    const end = segOffset + el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    commitContent(next, true);
    setCursorOffset(start + before.length);
    requestAnimationFrame(() => {
      el.focus();
      const ls = Math.max(0, start + before.length - segOffset);
      const le = Math.max(0, start + before.length + selected.length - segOffset);
      el.setSelectionRange(ls, le);
    });
  };

  const insertAtLineStart = (prefix: string) => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset } = getActiveTarget();
    const start = el ? segOffset + el.selectionStart : Math.max(0, Math.min(content.length, cursorOffset));
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const next = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    commitContent(next, true);
    setCursorOffset(start + prefix.length);
    if (el) {
      requestAnimationFrame(() => {
        el.focus();
        const lp = Math.max(0, start + prefix.length - segOffset);
        el.setSelectionRange(lp, lp);
      });
    }
  };

  const indentLines = (unindent: boolean) => {
    const { el, segOffset } = getActiveTarget();
    if (!el || note.is_read_only || note.is_locked) return;
    const start = segOffset + el.selectionStart;
    const end = segOffset + el.selectionEnd;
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
      const gStart = Math.max(lineStart, start + (unindent ? 0 : 2));
      const gEnd = Math.max(lineStart, end + delta);
      el.setSelectionRange(Math.max(0, gStart - segOffset), Math.max(0, gEnd - segOffset));
    });
  };

  const applyTextTransform = (kind: TextTransformKind) => {
    if (note.is_read_only || note.is_locked) return;
    const el = taRef.current;
    const start = el ? el.selectionStart : 0;
    const end = el ? el.selectionEnd : 0;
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
    if (el) {
      requestAnimationFrame(() => {
        el.focus();
        if (hasSel) el.setSelectionRange(start, start + transformed.length);
      });
    }
  };

  const handleTextChange = (
    val: string,
    targetEl?: HTMLTextAreaElement | null,
    segOffset = 0,
  ) => {
    const prevLen = contentRef.current.length;
    commitContent(val, false);
    contentRef.current = val;
    const el = targetEl ?? getActiveTarget().el;
    if (!el) return;
    const localPos = el.selectionStart ?? 0;
    const pos = segOffset + localPos;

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
    const anchor = measureTextareaCaretCoords(el, localPos);
    const wikiMatch = slice.match(/(!?)\[\[([^\[\]\n]*)$/);
    if (wikiMatch) {
      setAcKind('wiki');
      setAcIsTransclusion(wikiMatch[1] === '!');
      setAcQuery(wikiMatch[2]);
      setAcStartIdx(pos - wikiMatch[2].length);
      setAcIndex(0);
      setAcAnchor(anchor);
      setAcWordItems([]);
      return;
    }
    const tagMatch = slice.match(/(?:^|\s)#([\w\p{L}/-]*)$/u);
    if (tagMatch) {
      setAcKind('tag');
      setAcIsTransclusion(false);
      setAcQuery(tagMatch[1]);
      setAcStartIdx(pos - tagMatch[1].length);
      setAcIndex(0);
      setAcAnchor(anchor);
      setAcWordItems([]);
      return;
    }
    const slashMatch = slice.match(/(?:^|\s)\/([^\s/\n]{0,24})$/);
    if (slashMatch) {
      setAcKind('slash');
      setAcIsTransclusion(false);
      setAcQuery(slashMatch[1]);
      setAcStartIdx(pos - slashMatch[1].length - 1);
      setAcIndex(0);
      setAcAnchor(anchor);
      setAcWordItems([]);
      return;
    }
    if (wordAutocompleteEnabled && !note.is_read_only && !note.is_locked) {
      const tok = extractWordTokenBeforeCursor(val.slice(0, pos), false);
      if (tok) {
        let noteWords =
          val.length <= 2500
            ? collectWordIndexFromText(val, { start: tok.startIdx, end: pos })
            : new Map(deferredNoteWordsIndex);
        if (val.length > 2500) {
          const own = noteWords.get(tok.token);
          if (own) {
            if (own.count <= 1) noteWords.delete(tok.token);
            else noteWords.set(tok.token, { ...own, count: own.count - 1 });
          }
        }
        const items = buildWordAutocompleteSuggestions({
          query: tok.token,
          isSnippetPrefix: tok.isSnippetPrefix,
          noteWords,
          vaultWords: vaultWordsIndex,
          snippets,
          maxResults: 10,
        });
        if (items.length > 0) {
          setAcKind('word');
          setAcIsTransclusion(false);
          setAcQuery(tok.token);
          setAcStartIdx(tok.startIdx);
          setAcIndex(0);
          setAcAnchor(anchor);
          setAcWordItems(items);
          return;
        }
      }
    }
    setAcWordItems([]);
    setAcKind(null);
  };

  const triggerManualWordAutocomplete = () => {
    const { el, segOffset } = getActiveTarget();
    if (!el || note.is_read_only || note.is_locked) return;
    const val = contentRef.current;
    const localPos = el.selectionStart ?? el.value.length;
    const pos = segOffset + localPos;
    const tok = extractWordTokenBeforeCursor(val.slice(0, pos), true);
    const query = tok ? tok.token : '';
    const startIdx = tok ? tok.startIdx : pos;
    let noteWords =
      val.length <= 2500
        ? collectWordIndexFromText(val, tok ? { start: tok.startIdx, end: pos } : undefined)
        : new Map(deferredNoteWordsIndex);
    if (val.length > 2500 && query) {
      const own = noteWords.get(query);
      if (own) {
        if (own.count <= 1) noteWords.delete(query);
        else noteWords.set(query, { ...own, count: own.count - 1 });
      }
    }
    const items = buildWordAutocompleteSuggestions({
      query,
      isSnippetPrefix: tok?.isSnippetPrefix ?? false,
      noteWords,
      vaultWords: vaultWordsIndex,
      snippets,
      maxResults: 12,
    });
    if (items.length === 0) {
      setAcWordItems([]);
      setAcKind(null);
      return;
    }
    setAcKind('word');
    setAcIsTransclusion(false);
    setAcQuery(query);
    setAcStartIdx(startIdx);
    setAcIndex(0);
    setAcAnchor(measureTextareaCaretCoords(el, localPos));
    setAcWordItems(items);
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
    const { el, segOffset } = getActiveTarget();
    if (!el) return;
    const pos = segOffset + el.selectionStart;
    const insertion = item.action === 'insert' && item.snippet ? item.snippet : '';
    const next = content.slice(0, acStartIdx) + insertion + content.slice(pos);
    commitContent(next, true);
    setAcKind(null);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = Math.max(0, acStartIdx + insertion.length - segOffset);
      el.setSelectionRange(cursor, cursor);
      if (item.action === 'modal_math') setShowMathBuilder(true);
      else if (item.action === 'modal_code') setShowCodePicker(true);
      else if (item.action === 'modal_table') onOpenTableModal();
      else if (item.action === 'modal_sticky') setShowStickyModal(true);
      else if (item.action === 'modal_medical') onOpenMedicalModal?.();
      else if (item.action === 'modal_occlusion') onOpenOcclusionModal?.();
    });
  };

  const applyAutocomplete = (insertion: string) => {
    const { el, segOffset } = getActiveTarget();
    if (!el) return;
    const pos = segOffset + el.selectionStart;
    const next = content.slice(0, acStartIdx) + insertion + content.slice(pos);
    commitContent(next, true);
    setAcKind(null);
    setAcWordItems([]);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = Math.max(0, acStartIdx + insertion.length - segOffset);
      el.setSelectionRange(cursor, cursor);
    });
  };

  const applyWordSuggestion = async (item: WordSuggestionItem) => {
    const { el, segOffset } = getActiveTarget();
    if (!el) return;
    const pos = segOffset + el.selectionStart;
    setAcKind(null);
    setAcWordItems([]);

    if (item.kind === 'snippet' && item.snippet) {
      try {
        const res = await resolveSnippet(item.snippet.id);
        if (res.pending_fields.length > 0) {
          const withKw =
            contentRef.current.slice(0, acStartIdx) +
            item.insertText +
            contentRef.current.slice(pos);
          commitContent(withKw, true);
          contentRef.current = withKw;
          setPendingSnippetForm({
            snippet: item.snippet,
            fields: res.pending_fields,
            replaceRangeStart: acStartIdx,
            replaceRangeEnd: acStartIdx + item.insertText.length,
          });
          return;
        }
        const next =
          contentRef.current.slice(0, acStartIdx) +
          res.expanded +
          contentRef.current.slice(pos);
        commitContent(next, true);
        contentRef.current = next;
        const globalCursor = acStartIdx + res.expanded.length;
        setCursorOffset(globalCursor);
        requestAnimationFrame(() => {
          el.focus();
          const localCursor = Math.max(0, globalCursor - segOffset);
          el.setSelectionRange(localCursor, localCursor);
        });
        return;
      } catch {
        // fallback to literal insertion if snippet resolution fails
      }
    }

    const next = contentRef.current.slice(0, acStartIdx) + item.insertText + contentRef.current.slice(pos);
    commitContent(next, true);
    contentRef.current = next;
    const globalCursor = acStartIdx + item.insertText.length;
    setCursorOffset(globalCursor);
    requestAnimationFrame(() => {
      el.focus();
      const localCursor = Math.max(0, globalCursor - segOffset);
      el.setSelectionRange(localCursor, localCursor);
    });
  };

  const handleSharedPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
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
  };

  const handleSharedKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    el: HTMLTextAreaElement,
    segOffset: number,
  ) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'Space' || e.key === ' ')) {
      e.preventDefault();
      triggerManualWordAutocomplete();
      return;
    }
    if (acKind) {
      const activeLen =
        acKind === 'word'
          ? acWordItems.length
          : acKind === 'slash'
          ? slashSuggestions.length
          : acKind === 'wiki'
          ? wikiSuggestions.length
          : tagSuggestions.length;
      if (e.key === 'Escape') {
        e.preventDefault();
        setAcKind(null);
        setAcWordItems([]);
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
      if (
        activeLen > 0 &&
        ((e.key === 'Enter' && !e.ctrlKey && !e.shiftKey) ||
          (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey))
      ) {
        e.preventDefault();
        const idx = Math.min(acIndex, activeLen - 1);
        if (acKind === 'word') void applyWordSuggestion(acWordItems[idx]);
        else if (acKind === 'slash') applySlashCommand(slashSuggestions[idx]);
        else if (acKind === 'wiki') applyAutocomplete(wikiSuggestions[idx].insert);
        else applyAutocomplete(tagSuggestions[idx].insert);
        return;
      }
    }

    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const gStart = segOffset + el.selectionStart;
    const gEnd = segOffset + el.selectionEnd;
    const setGlobalSel = (ns: number, ne: number) => {
      setCursorOffset(ns);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(Math.max(0, ns - segOffset), Math.max(0, ne - segOffset));
      });
    };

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
    } else if (ctrl && !e.shiftKey && k === 'g') {
      e.preventDefault();
      setGoToLineInput(String(activeCursorLine + 1));
      setShowGoToLine(true);
    } else if (ctrl && !e.shiftKey && k === 'd' && !note.is_read_only) {
      e.preventDefault();
      if (multiCarets.length === 0) {
        const initRange =
          gStart < gEnd
            ? { start: gStart, end: gEnd }
            : findWordAtOffset(content, gStart);
        if (initRange) {
          setMultiCarets([initRange]);
          setGlobalSel(initRange.start, initRange.end);
        }
      } else {
        const word = content.slice(multiCarets[0].start, multiCarets[0].end);
        const nextOcc = findNextOccurrence(content, word, multiCarets);
        if (nextOcc) {
          const nextList = [...multiCarets, nextOcc];
          setMultiCarets(nextList);
          setGlobalSel(nextOcc.start, nextOcc.end);
        }
      }
    } else if (multiCarets.length > 1 && !note.is_read_only) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMultiCarets([]);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const res = applyMultiCursorInput(
          content,
          multiCarets,
          { type: e.key === 'Backspace' ? 'backspace' : 'delete' },
        );
        commitContent(res.content, true);
        setMultiCarets(res.ranges);
        return;
      }
      if (!ctrl && !e.altKey && !e.metaKey && e.key.length === 1) {
        e.preventDefault();
        const res = applyMultiCursorInput(content, multiCarets, {
          type: 'insert',
          value: e.key,
        });
        commitContent(res.content, false);
        setMultiCarets(res.ranges);
        return;
      }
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
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 'down' : 'up';
      const res = duplicateMarkdownLines(content, gStart, gEnd, dir);
      commitContent(res.content, true);
      setGlobalSel(res.nextSelStart, res.nextSelEnd);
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
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 'down' : 'up';
      const res = moveMarkdownLines(content, gStart, gEnd, dir);
      if (!res.moved) return;
      commitContent(res.content, true);
      setGlobalSel(res.nextSelStart, res.nextSelEnd);
      return;
    } else if (
      !ctrl &&
      !e.altKey &&
      !e.metaKey &&
      !note.is_read_only &&
      !note.is_locked &&
      autoPairsEnabled &&
      e.key === 'Backspace'
    ) {
      const bp = handleAutoPairBackspace(content, gStart, gEnd);
      if (bp) {
        e.preventDefault();
        commitContent(bp.content, false);
        setGlobalSel(bp.nextSelStart, bp.nextSelEnd);
        return;
      }
    } else if (
      !ctrl &&
      !e.altKey &&
      !e.metaKey &&
      !note.is_read_only &&
      !note.is_locked &&
      autoPairsEnabled &&
      ['(', '[', '{', '"', "'", '`', '$', '*', ')', ']', '}'].includes(e.key)
    ) {
      const ap = handleAutoPairKey(content, gStart, gEnd, e.key);
      if (ap) {
        e.preventDefault();
        commitContent(ap.content, false);
        setGlobalSel(ap.nextSelStart, ap.nextSelEnd);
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
      if (gStart === gEnd) {
        const match = matchBeforeCursor(contentRef.current.slice(0, gStart), true);
        if (match) {
          e.preventDefault();
          void triggerMatchedSnippet(match, gStart);
          return;
        }
      }
      if (e.key === 'Enter' && !acKind) {
        e.preventDefault();
        const ind = computeAutoIndentEnter(content, gStart, gEnd);
        commitContent(ind.content, false);
        setGlobalSel(ind.nextCaret, ind.nextCaret);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        indentLines(e.shiftKey);
      }
    } else if (e.key === 'Tab' && !note.is_read_only) {
      e.preventDefault();
      indentLines(e.shiftKey);
    }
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

  const openMermaidPopover = (btn?: HTMLButtonElement | null) => {
    if (showMermaidTemplates) {
      setShowMermaidTemplates(false);
      return;
    }
    const rect = (btn ?? mermaidBtnRef.current)?.getBoundingClientRect();
    if (rect) {
      const estW = Math.min(540, window.innerWidth - 16);
      const left = Math.max(8, Math.min(window.innerWidth - estW - 8, rect.left));
      const top = Math.min(window.innerHeight - 200, rect.bottom + 6);
      setMermaidPos({ top: Math.max(8, top), left });
    }
    setShowMermaidTemplates(true);
  };

  const tools: Array<{ label: string; icon: React.ReactNode; onClick: (e?: React.MouseEvent<HTMLButtonElement>) => void; ref?: React.RefObject<HTMLButtonElement | null> }> = [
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
    { label: 'Labo Algorithmes (Graphes, Tris, Arbres, IA, Archi)', icon: <Network className="w-3.5 h-3.5" />, onClick: () => window.dispatchEvent(new CustomEvent('notebook:open-algo-studio')) },
    { label: 'Modèles Mermaid (Flowchart, SQL ER, Gantt...)', icon: <Workflow className="w-3.5 h-3.5" />, onClick: (e) => openMermaidPopover(e?.currentTarget), ref: mermaidBtnRef },
    { label: 'Lien Wiki [[...]]', icon: <Link2 className="w-3.5 h-3.5" />, onClick: () => wrapSelection('[[', ']]', 'Titre note') },
  ];

  return (
    <div
      className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden relative"
      style={{ background: theme.editorBg }}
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
          data-editor-drop-overlay="1"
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
            ref={t.ref}
            type="button"
            disabled={note.is_read_only}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => t.onClick(e)}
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
          title="Masquage intelligent : masque la syntaxe Markdown sauf sur la ligne active"
          className="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          style={{
            borderColor: bearSmartHide ? theme.accent : theme.border,
            background: bearSmartHide ? theme.accentSoft : 'transparent',
            color: bearSmartHide ? theme.accent : theme.muted,
          }}
        >
          <EyeOff className="w-3 h-3" /> Focus Brut
        </button>

        <button
          type="button"
          data-line-numbers-toggle="1"
          onClick={() => {
            const nextVal = !showLineNumbers;
            setLineNumbersLocal(nextVal);
            onToggleLineNumbers?.(nextVal);
          }}
          title="Afficher ou masquer les numéros de ligne dans l’éditeur"
          className="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          style={{
            borderColor: showLineNumbers ? theme.accent : theme.border,
            background: showLineNumbers ? theme.accentSoft : 'transparent',
            color: showLineNumbers ? theme.accent : theme.muted,
          }}
        >
          <span className="font-mono text-[9.5px] leading-none">123</span> N° lignes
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
        <div
          ref={scrollSheetRef}
          className="flex-1 min-h-0 overflow-y-auto flex flex-col relative"
          onScroll={(e) => {
            if (!splitScrollSync || isApplyingExternalScrollRef.current) return;
            const sc = e.currentTarget;
            const maxScroll = sc.scrollHeight - sc.clientHeight;
            if (maxScroll > 12) {
              onEditorScrollRatio?.(Math.max(0, Math.min(1, sc.scrollTop / maxScroll)));
            }
          }}
        >
          {showGoToLine && (
            <form
              data-goto-line-bar="1"
              onSubmit={(e) => {
                e.preventDefault();
                const n = parseInt(goToLineInput, 10);
                if (!Number.isNaN(n) && n >= 1) jumpToLine(n);
              }}
              className="sticky top-2 z-20 mx-6 mt-2 px-3 py-1.5 rounded-xl border shadow-lg flex items-center gap-2 text-xs"
              style={{ background: theme.cardBg, borderColor: theme.accent }}
            >
              <span className="font-semibold" style={{ color: theme.heading }}>
                Aller à la ligne (1–{editorLines.length}) :
              </span>
              <input
                type="number"
                autoFocus
                min={1}
                max={editorLines.length}
                value={goToLineInput}
                onChange={(e) => setGoToLineInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowGoToLine(false);
                }}
                placeholder={`${activeCursorLine + 1}`}
                className="w-24 px-2 py-0.5 rounded border outline-none font-mono"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              />
              <button
                type="submit"
                className="px-2.5 py-0.5 rounded text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                Aller
              </button>
              <button
                type="button"
                onClick={() => setShowGoToLine(false)}
                className="ml-auto p-0.5 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
          {multiCarets.length > 1 && (
            <div
              data-multi-caret-banner="1"
              className="sticky top-2 z-20 mx-6 mt-2 px-3 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-2 shadow"
              style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.heading }}
            >
              <span>
                <strong>Multi-curseurs ({multiCarets.length} occurrences)</strong> — Tapez pour remplacer simultanément · <kbd>Esc</kbd> pour quitter
              </span>
              <button
                type="button"
                onClick={() => setMultiCarets([])}
                className="px-2 py-0.5 rounded border text-[10px] cursor-pointer"
                style={{ borderColor: theme.accent }}
              >
                Quitter
              </button>
            </div>
          )}
          {showMermaidTemplates && typeof document !== 'undefined' && createPortal(
            <div
              ref={mermaidPortalRef}
              data-mermaid-templates-popover="1"
              style={{
                position: 'fixed',
                top: mermaidPos.top,
                left: mermaidPos.left,
                zIndex: 9999,
                width: 'min(540px, calc(100vw - 16px))',
                maxHeight: '70vh',
                overflowY: 'auto',
                background: theme.cardBg,
                borderColor: theme.border,
                color: theme.text,
              }}
              className="p-3 rounded-xl border shadow-2xl space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: theme.heading }}>
                <span>Modèles Mermaid en 1 clic</span>
                <button type="button" onClick={() => setShowMermaidTemplates(false)} className="p-0.5 rounded hover:bg-white/10 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {MERMAID_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      insertAtCursor(`\n\`\`\`mermaid\n${tpl.code}\n\`\`\`\n`);
                      setShowMermaidTemplates(false);
                    }}
                    className="text-left p-2 rounded-lg border hover:opacity-85 cursor-pointer"
                    style={{ background: theme.appBg, borderColor: theme.border }}
                  >
                    <div className="text-[11px] font-semibold" style={{ color: theme.accent }}>{tpl.label}</div>
                    <div className="text-[10px] opacity-70 truncate">{tpl.desc}</div>
                  </button>
                ))}
              </div>
            </div>,
            document.body,
          )}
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
            {editorLines.map((line, lIdx, allLines) => {
              const isActive = lIdx === activeBearLine;
              const gutterNum = showLineNumbers ? (
                <span
                  className="inline-block w-9 shrink-0 pr-2 text-right font-mono select-none"
                  style={{
                    fontSize: '0.78em',
                    color: isActive ? theme.accent : theme.muted,
                    opacity: isActive ? 0.95 : 0.52,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {lIdx + 1}
                </span>
              ) : null;
              if (isActive) {
                return (
                  <div key={lIdx} className="flex items-baseline">
                    {gutterNum}
                    <input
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
                      className="w-full min-w-0 flex-1 px-2 py-0.5 rounded outline-none font-mono text-[0.95em]"
                      style={{ background: theme.accentSoft, color: theme.heading }}
                    />
                  </div>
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
                  className="flex items-baseline min-h-[1.5em] px-2 py-0.5 rounded hover:bg-white/[0.03] cursor-text"
                  style={{
                    fontWeight: hMatch ? 700 : 400,
                    fontSize: hMatch ? `${1.35 - hMatch[1].length * 0.12}em` : '1em',
                    color: hMatch ? theme.heading : theme.text,
                    textDecoration: todoMatch && todoMatch[2].toLowerCase() === 'x' ? 'line-through' : 'none',
                    opacity: todoMatch && todoMatch[2].toLowerCase() === 'x' ? 0.55 : 1,
                  }}
                >
                  {gutterNum}
                  <span className="flex-1 min-w-0">{todoMatch ? `${todoMatch[2].toLowerCase() === 'x' ? '☑' : '☐'} ` : ''}{cleaned || '\u00A0'}</span>
                </div>
              );
            })}
          </div>
        ) : foldedHeadings.size > 0 ? (
        <div className="flex-1 min-h-[260px] min-w-0 py-3 pb-10 space-y-1">
          {editorSegments.map((seg) => {
            if (seg.kind === 'folded') {
              return (
                <div
                  key={`fold-${seg.headingIdx}`}
                  onClick={() => toggleFoldHeading(seg.headingIdx)}
                  className="flex items-center gap-2 px-3 py-1.5 mx-2 rounded-lg border cursor-pointer hover:opacity-90 text-xs"
                  style={{
                    background: theme.accentSoft,
                    borderColor: theme.accent,
                    color: theme.heading,
                  }}
                >
                  {showLineNumbers && (
                    <span className="w-10 text-right font-mono text-[11px] opacity-75 select-none">
                      {seg.headingIdx + 1}
                    </span>
                  )}
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  <span className="font-bold truncate">{seg.headingText}</span>
                  <span
                    className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                    style={{ background: theme.cardBg, color: theme.accent }}
                  >
                    +{seg.hiddenCount} ligne(s) masquée(s) — Cliquer pour déplier
                  </span>
                </div>
              );
            }
            const segLines = seg.text.split(/\r?\n/);
            return (
              <div key={`open-${seg.startIdx}`} className="grid min-w-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none min-w-0"
                  style={{
                    gridArea: '1 / 1',
                    fontFamily: config.font_body,
                    fontSize: `${config.font_size_px}px`,
                    lineHeight: config.line_height,
                  }}
                >
                  {segLines.map((ln, li) => {
                    const globalLineIdx = seg.startIdx + li;
                    const isHeading = foldableMap.has(globalLineIdx);
                    const isActiveLine = globalLineIdx === activeCursorLine;
                    return (
                      <div
                        key={li}
                        className="flex items-start min-w-0"
                        style={{ background: highlightActiveLine && isActiveLine ? theme.accentSoft : undefined }}
                      >
                        {showLineNumbers && (
                          <div
                            className="w-14 shrink-0 pr-2 text-right select-none font-mono border-r flex items-center justify-end gap-0.5"
                            style={{
                              fontSize: `${Math.max(11, Math.round(config.font_size_px * 0.78))}px`,
                              lineHeight: `${Math.round(config.font_size_px * config.line_height * 10) / 10}px`,
                              borderColor: theme.border,
                              color: highlightActiveLine && isActiveLine ? theme.accent : isActiveLine ? theme.heading : theme.muted,
                              opacity: isActiveLine ? 0.9 : 0.55,
                            }}
                          >
                            {isHeading && (
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  toggleFoldHeading(globalLineIdx);
                                }}
                                className="pointer-events-auto p-0.5 hover:opacity-100 cursor-pointer"
                                title="Replier cette section"
                              >
                                <ChevronDown className="w-3 h-3" />
                              </button>
                            )}
                            <span>{globalLineIdx + 1}</span>
                          </div>
                        )}
                        <div dir={isRtl ? 'rtl' : 'ltr'} className="invisible flex-1 min-w-0 whitespace-pre-wrap break-words px-5">
                          {ln || ' '}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <textarea
                  readOnly={note.is_read_only}
                  value={seg.text}
                  onFocus={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    activeFoldSegRef.current = { el: e.currentTarget, segOffset };
                    syncCursorPos(e.currentTarget, segOffset);
                  }}
                  onChange={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    activeFoldSegRef.current = { el: e.currentTarget, segOffset };
                    const nextFull = spliceOpenSegment(content, seg.startIdx, seg.lineCount, e.target.value);
                    handleTextChange(nextFull, e.currentTarget, segOffset);
                    setCursorOffset(segOffset + (e.target.selectionStart ?? 0));
                  }}
                  onClick={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    activeFoldSegRef.current = { el: e.currentTarget, segOffset };
                    syncCursorPos(e.currentTarget, segOffset);
                    setAcKind(null);
                  }}
                  onKeyUp={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    syncCursorPos(e.currentTarget, segOffset);
                  }}
                  onSelect={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    syncCursorPos(e.currentTarget, segOffset);
                  }}
                  onBlur={() => setAcKind(null)}
                  onPaste={handleSharedPaste}
                  onKeyDown={(e) => {
                    const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                    activeFoldSegRef.current = { el: e.currentTarget, segOffset };
                    handleSharedKeyDown(e, e.currentTarget, segOffset);
                  }}
                  data-notes-editor="markdown"
                  className={`w-full h-full resize-none ${showLineNumbers ? 'pr-5' : 'px-6'} bg-transparent outline-none overflow-hidden`}
                  style={{
                    gridArea: '1 / 1',
                    paddingLeft: showLineNumbers ? '76px' : undefined,
                    color: theme.text,
                    fontFamily: config.font_body,
                    fontSize: `${config.font_size_px}px`,
                    lineHeight: config.line_height,
                  }}
                />
              </div>
            );
          })}
        </div>
        ) : (
        <div
          className="grid flex-1 min-h-[260px] min-w-0 cursor-text relative"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              e.preventDefault();
              taRef.current?.focus();
            }
          }}
        >
          {showColumnGuide && (
            <div
              aria-hidden="true"
              data-column-guide="80"
              className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed opacity-35"
              style={{
                left: `calc(${showLineNumbers ? '76px' : '24px'} + 80ch)`,
                borderColor: theme.accent,
              }}
            />
          )}
          <div
            aria-hidden="true"
            data-line-number-gutter={showLineNumbers ? '1' : undefined}
            className="py-3 pb-10 pointer-events-none select-none min-w-0"
            style={{
              gridArea: '1 / 1',
              fontFamily: config.font_body,
              fontSize: `${config.font_size_px}px`,
              lineHeight: config.line_height,
            }}
          >
            {editorLines.map((ln, idx) => {
              const isActiveLine = idx === activeCursorLine;
              const isHeading = foldableMap.has(idx);
              const lineBg = highlightActiveLine && isActiveLine ? theme.accentSoft : undefined;
              const dimmedByTypewriter =
                typewriterMode && Math.abs(idx - activeCursorLine) > 2;
              return (
                <div
                  key={idx}
                  className="flex items-start min-w-0 transition-opacity duration-150"
                  style={{
                    background: lineBg,
                    opacity: dimmedByTypewriter ? 0.42 : 1,
                  }}
                >
                  {showLineNumbers && (
                    <div
                      className="w-14 shrink-0 pr-2 text-right select-none font-mono border-r flex items-center justify-end gap-0.5"
                      style={{
                        fontSize: `${Math.max(11, Math.round(config.font_size_px * 0.78))}px`,
                        lineHeight: `${Math.round(config.font_size_px * config.line_height * 10) / 10}px`,
                        borderColor: theme.border,
                        color: highlightActiveLine && isActiveLine ? theme.accent : isActiveLine ? theme.heading : theme.muted,
                        opacity: isActiveLine ? 0.9 : 0.52,
                        fontWeight: isActiveLine ? 700 : 400,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {isHeading && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleFoldHeading(idx);
                          }}
                          className="pointer-events-auto p-0.5 hover:opacity-100 cursor-pointer"
                          title="Replier cette section H1–H3"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      )}
                      <span>{idx + 1}</span>
                    </div>
                  )}
                  <div
                    dir={isRtl ? 'rtl' : 'ltr'}
                    className={`invisible flex-1 min-w-0 whitespace-pre-wrap break-words ${showLineNumbers ? 'px-5' : 'px-6'}`}
                  >
                    {`${ln || ' '}`}
                  </div>
                </div>
              );
            })}
            <div className="flex items-start min-w-0">
              {showLineNumbers && <div className="w-14 shrink-0" />}
              <div className={`invisible flex-1 min-w-0 whitespace-pre-wrap break-words ${showLineNumbers ? 'px-5' : 'px-6'}`}>{'\u200b'}</div>
            </div>
          </div>
          <textarea
            ref={taRef}
            dir={isRtl ? 'rtl' : 'ltr'}
            readOnly={note.is_read_only}
            value={content}
          onFocus={() => {
            activeFoldSegRef.current = null;
          }}
          onChange={(e) => {
            handleTextChange(e.target.value, e.currentTarget, 0);
            setCursorOffset(e.target.selectionStart ?? 0);
          }}
          onClick={(e) => {
            syncCursorPos(e.currentTarget, 0);
            setAcKind(null);
          }}
          onKeyUp={(e) => syncCursorPos(e.currentTarget, 0)}
          onSelect={(e) => syncCursorPos(e.currentTarget, 0)}
          onBlur={() => {
            setAcKind(null);
          }}
          onPaste={handleSharedPaste}
          onKeyDown={(e) => handleSharedKeyDown(e, e.currentTarget, 0)}
          placeholder="Écrivez en Markdown, #tags, [[WikiLinks]], formule visuelle (Σ / Ctrl+M), bloc de code (Ctrl+Shift+C) ou collez une image (Ctrl+V)..."
          data-notes-editor="markdown"
          className={`w-full h-full resize-none ${showLineNumbers ? 'pr-5' : 'px-6'} py-3 pb-10 bg-transparent outline-none focus:outline-none focus-visible:outline-none overflow-hidden`}
          style={{
            gridArea: '1 / 1',
            paddingLeft: showLineNumbers ? '76px' : undefined,
            color: theme.text,
            fontFamily: config.font_body,
            fontSize: `${config.font_size_px}px`,
            lineHeight: config.line_height,
          }}
        />
        </div>
        )}
        </div>

        {acKind && (
          <AutocompletePopup
            kind={acKind}
            theme={theme}
            anchor={acAnchor}
            activeIndex={acIndex}
            onHoverIndex={setAcIndex}
            isTransclusion={acIsTransclusion}
            wordSuggestions={acWordItems}
            simpleSuggestions={acKind === 'wiki' ? wikiSuggestions : tagSuggestions}
            slashSuggestions={slashSuggestions}
            onSelectWord={(item) => void applyWordSuggestion(item)}
            onSelectSimple={applyAutocomplete}
            onSelectSlash={applySlashCommand}
          />
        )}
      </div>

      {showMathBuilder && (
        <React.Suspense fallback={null}>
          <MathFormulaBuilderModal
            theme={theme}
            onInsert={insertAtCursor}
            onClose={() => setShowMathBuilder(false)}
          />
        </React.Suspense>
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
          snippetKeyword={pendingSnippetForm.snippet.keyword}
          rawContent={pendingSnippetForm.snippet.content}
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

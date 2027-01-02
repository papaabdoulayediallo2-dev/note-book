import React, { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  updateFencedCodeBlockAtLine,
  type MarkdownTableAction,
  type MarkdownTableAlign,
} from '../utils/markdownEngine';
import {
  computeCodeBlockAutoIndentEnter,
  detectFencedCodeContextAtOffset,
  extractCodeTokenBeforeCursor,
  getCodeAutocompleteSuggestions,
  toggleCodeBlockComments,
  type CodeCompletionCandidate,
} from '../utils/codeMirrorLanguages';
import {
  applyColorToMarkdownRange,
  applyFontToMarkdownRange,
  applyMultiCursorInput,
  buildEditorSegments,
  buildEditorSegmentsForRange,
  computeAutoIndentEnter,
  computeFenceStateBeforeLine,
  computeFoldableBlocks,
  computeFoldableSections,
  findEnclosingColorSpan,
  findEnclosingFontSpan,
  findNextOccurrence,
  findWordAtOffset,
  formatShortColorOpenTag,
  handleAutoPairBackspace,
  handleAutoPairKey,
  pruneEmptyColorTags,
  pruneEmptyFontTags,
  spliceOpenSegment,
  stripColorInMarkdownRange,
  stripFontInMarkdownRange,
  tokenizeColorBackdropSegments,
  wrapColorMarkdownToken,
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
  type WordSuggestionItem,
} from '../utils/wordAutocomplete';
import {
  computeLinesPerPage,
  EXPLICIT_PAGEBREAK_RE,
  getPageFormatSpec,
  getPaperSurfaceCss,
  getPaperTemplateSpec,
  NOTE_PAGE_STYLE_EVENT,
  resolveEffectiveNotePageDirective,
  saveNotePageStyle,
  splitEditorLinesIntoWordPages,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import type { SnippetMatchResult } from '../utils/snippetExpand';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { resolveBodyFontValue } from '../utils/tagIconsCatalog';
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
import { ToolbarRichPopovers, type TextTransformKind } from './ToolbarRichPopovers';
import {
  CodeMirrorSurface,
  type CodeMirrorFoldInfo,
  type MarkdownEditorHandle,
} from './CodeMirrorSurface';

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
  const taRef = useRef<MarkdownEditorHandle | null>(null);
  const pageTaRefs = useRef<Record<number, MarkdownEditorHandle | null>>({});
  const pendingCaretGlobalRef = useRef<number | null>(null);
  const pendingCaretEndRef = useRef<number | null>(null);
  const activeFoldSegRef = useRef<{ el: MarkdownEditorHandle; segOffset: number } | null>(null);
  const scrollSheetRef = useRef<HTMLDivElement | null>(null);
  const isApplyingExternalScrollRef = useRef(false);
  const [dragFilesOver, setDragFilesOver] = useState(false);
  const [acKind, setAcKind] = useState<'wiki' | 'tag' | 'slash' | 'word' | 'code' | null>(null);
  const [acIsTransclusion, setAcIsTransclusion] = useState(false);
  const [acQuery, setAcQuery] = useState('');
  const [acStartIdx, setAcStartIdx] = useState(0);
  const [acIndex, setAcIndex] = useState(0);
  const [acAnchor, setAcAnchor] = useState<CaretPopupAnchor | null>(null);
  const [acWordItems, setAcWordItems] = useState<WordSuggestionItem[]>([]);
  const [acCodeItems, setAcCodeItems] = useState<CodeCompletionCandidate[]>([]);
  const [acCodeLangLabel, setAcCodeLangLabel] = useState<string>('Code');
  const [codeIdeSession, setCodeIdeSession] = useState<{
    mode: 'edit' | 'insert';
    lineIndex?: number;
    lang: string;
    code: string;
  } | null>(null);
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
  const [showMermaidBuilder, setShowMermaidBuilder] = useState(false);
  const [showMathBuilder, setShowMathBuilder] = useState(false);
  const [showCodePicker, setShowCodePicker] = useState(false);
  const [showStickyModal, setShowStickyModal] = useState(false);
  const [showSnippetModal, setShowSnippetModal] = useState(false);
  const [pendingSnippetForm, setPendingSnippetForm] = useState<PendingEditorSnippetForm | null>(null);
  const [bicPenColor, setBicPenColor] = useState<string | null>(null);
  const preservedBicSelRef = useRef<{
    el: MarkdownEditorHandle;
    segOffset: number;
    start: number;
    end: number;
  } | null>(null);
  const [cursorOffset, setCursorOffset] = useState(0);
  const editorGridRef = useRef<HTMLDivElement | null>(null);
  const [measuredGridHeight, setMeasuredGridHeight] = useState(600);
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
  const [pageStyleRev, setPageStyleRev] = useState(0);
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
  const formatSpec = useMemo(() => getPageFormatSpec(effectivePageFormat), [effectivePageFormat]);
  const templateSpec = useMemo(() => getPaperTemplateSpec(effectivePaperTpl), [effectivePaperTpl]);
  const exactLineHeightPx = Math.max(16, Math.round(effectiveFontSizePx * config.line_height));
  const paperCss = useMemo(
    () => getPaperSurfaceCss(effectivePaperTpl, effectivePaperTint, theme, exactLineHeightPx),
    [effectivePaperTpl, effectivePaperTint, theme, exactLineHeightPx],
  );
  const hasStyledPaper = effectivePaperTpl !== 'blank' || effectivePaperTint !== 'theme';
  const paperActiveColor = hasStyledPaper ? paperCss.color : theme.text;
  const hasMarginRule =
    effectivePaperTpl === 'seyes' ||
    effectivePaperTpl === 'exam_sheet' ||
    effectivePaperTpl === 'ecn_item' ||
    effectivePaperTpl === 'medical_soap' ||
    effectivePaperTpl === 'prescription';
  const editorLeftPadPx =
    effectivePaperTpl === 'cornell' || effectivePaperTpl === 'cornell_grid'
      ? 196
      : showLineNumbers
        ? hasMarginRule
          ? 84
          : 76
        : hasMarginRule
          ? 80
          : undefined;
  const cmContentPadLeftPx =
    effectivePaperTpl === 'cornell' || effectivePaperTpl === 'cornell_grid'
      ? showLineNumbers
        ? 140
        : 196
      : hasMarginRule
        ? showLineNumbers
          ? 36
          : 80
        : showLineNumbers
          ? 16
          : 24;
  const pageBodyHeightPx = Math.max(
    exactLineHeightPx * 10,
    Math.floor((formatSpec.heightPx - 140) / exactLineHeightPx) * exactLineHeightPx,
  );
  const [scrollPaneWidthPx, setScrollPaneWidthPx] = useState<number | undefined>(undefined);
  useEffect(() => {
    const sc = scrollSheetRef.current;
    if (!sc) return;
    const syncW = () => {
      const cw = sc.clientWidth;
      if (cw > 200) {
        setScrollPaneWidthPx((prev) => (prev !== undefined && Math.abs(prev - cw) < 12 ? prev : cw));
      }
    };
    syncW();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncW);
    ro.observe(sc);
    return () => ro.disconnect();
  }, [effectiveLayoutMode]);
  const effectiveSheetWidthPx =
    effectivePageFormat === 'a5_notebook' || effectivePageFormat === 'bristol_a5'
      ? formatSpec.widthPx
      : scrollPaneWidthPx
        ? Math.max(360, scrollPaneWidthPx - 16)
        : formatSpec.widthPx;
  const wordLinesPerPage = useMemo(
    () => computeLinesPerPage(effectivePageFormat, exactLineHeightPx, 82),
    [effectivePageFormat, exactLineHeightPx],
  );
  const wordPages = useMemo(
    () =>
      effectiveLayoutMode === 'paged' && !bearSmartHide
        ? splitEditorLinesIntoWordPages({
            content,
            formatId: effectivePageFormat,
            exactLineHeightPx,
            fontSizePx: effectiveFontSizePx,
            leftPadPx: editorLeftPadPx ?? 24,
            containerWidthPx: effectiveSheetWidthPx,
          })
        : [],
    [
      effectiveLayoutMode,
      bearSmartHide,
      content,
      effectivePageFormat,
      exactLineHeightPx,
      effectiveFontSizePx,
      editorLeftPadPx,
      effectiveSheetWidthPx,
    ],
  );

  const wordPagesRef = useRef(wordPages);
  wordPagesRef.current = wordPages;

  const applyPendingWordCaret = () => {
    const target = pendingCaretGlobalRef.current;
    const targetEnd = pendingCaretEndRef.current;
    if (target === null || effectiveLayoutMode !== 'paged') return;
    const curPages = wordPagesRef.current;
    if (curPages.length === 0) return;
    pendingCaretGlobalRef.current = null;
    pendingCaretEndRef.current = null;
    const match =
      curPages.find((p) => target >= p.globalStartOffset && target <= p.globalEndOffset) ??
      curPages[curPages.length - 1];
    if (!match) return;
    const el = pageTaRefs.current[match.pageNum];
    if (!el) return;
    const localPos = Math.max(0, Math.min(match.text.length, target - match.globalStartOffset));
    const localEnd = Math.max(
      localPos,
      Math.min(match.text.length, (targetEnd ?? target) - match.globalStartOffset),
    );
    const switchedPage = !el.view?.hasFocus;
    el.setSelectionRange(localPos, localEnd);
    if (switchedPage) {
      el.focus({ preventScroll: false });
    }
    activeFoldSegRef.current = { el, segOffset: match.globalStartOffset };
    const nextGlobal = match.globalStartOffset + localPos;
    setCursorOffset((prev) => (prev === nextGlobal ? prev : nextGlobal));
  };

  const scheduleGlobalSelection = (
    ns: number,
    ne: number,
    fallbackEl?: MarkdownEditorHandle | null,
    fallbackSegOffset = 0,
  ) => {
    setCursorOffset(ns);
    if (effectiveLayoutMode === 'paged' && !bearSmartHide) {
      pendingCaretGlobalRef.current = ns;
      pendingCaretEndRef.current = ne;
      requestAnimationFrame(() => {
        if (pendingCaretGlobalRef.current !== null) {
          applyPendingWordCaret();
        }
      });
      return;
    }
    if (fallbackEl) {
      requestAnimationFrame(() => {
        fallbackEl.focus();
        fallbackEl.setSelectionRange(
          Math.max(0, ns - fallbackSegOffset),
          Math.max(0, ne - fallbackSegOffset),
        );
      });
    }
  };

  useLayoutEffect(() => {
    if (effectiveLayoutMode !== 'paged' || wordPages.length === 0) return;
    applyPendingWordCaret();
  }, [content, effectiveLayoutMode, wordPages]);
  const manualPageBreaksCount = useMemo(
    () => editorLines.filter((ln) => EXPLICIT_PAGEBREAK_RE.test(ln.trim())).length,
    [editorLines],
  );
  const totalManualPages = 1 + manualPageBreaksCount;
  const exceedsSinglePageHeight =
    effectiveLayoutMode === 'paged' && measuredGridHeight > pageBodyHeightPx + 12;

  useEffect(() => {
    const grid = editorGridRef.current;
    if (!grid || effectiveLayoutMode !== 'paged') return;
    const measure = () => setMeasuredGridHeight(grid.scrollHeight || grid.clientHeight || 300);
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(grid);
      return () => ro.disconnect();
    }
  }, [effectiveLayoutMode, content, formatSpec.widthPx, exactLineHeightPx]);

  const insertPageBreakAtPixelY = (targetY: number) => {
    if (note.is_read_only || note.is_locked) return;
    const targetLineIdx = Math.max(0, Math.min(editorLines.length - 1, Math.floor((targetY - 12) / exactLineHeightPx)));
    const insertCharIdx =
      lineCharOffsets[targetLineIdx] !== undefined
        ? lineCharOffsets[targetLineIdx] + editorLines[targetLineIdx].length
        : content.length;
    const before = content.slice(0, insertCharIdx).replace(/\n+$/, '');
    const after = content.slice(insertCharIdx).replace(/^\n+/, '');
    const next = `${before}\n\n<!-- pagebreak -->\n\n${after}`;
    commitContent(next, true);
  };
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
  const foldableBlockMap = useMemo(() => {
    const m = new Map<number, { endLine: number; kind: 'fence' | 'math'; lang: string; summary: string }>();
    for (const b of computeFoldableBlocks(editorLines)) {
      m.set(b.startLine, { endLine: b.endLine, kind: b.kind, lang: b.lang, summary: b.summary });
    }
    return m;
  }, [editorLines]);
  const cmFoldableLineSet = useMemo(() => {
    const m = new Map<number, CodeMirrorFoldInfo>();
    for (const lineIdx of foldableMap.keys()) {
      m.set(lineIdx, { isBlock: false, label: 'Replier cette section H1–H3' });
    }
    for (const [lineIdx, blk] of foldableBlockMap.entries()) {
      m.set(lineIdx, {
        isBlock: true,
        label: `Replier ce bloc ${blk.lang} (${blk.endLine - lineIdx} lignes)`,
      });
    }
    return m;
  }, [foldableMap, foldableBlockMap]);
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
      prev.size > 0
        ? new Set()
        : new Set([...foldableMap.keys(), ...foldableBlockMap.keys()]),
    );
  }, [foldAllSignal]);
  const allBlocksFolded =
    foldableBlockMap.size > 0 && Array.from(foldableBlockMap.keys()).every((idx) => foldedHeadings.has(idx));
  const toggleAllFoldableBlocks = () => {
    if (foldableBlockMap.size === 0) return;
    setFoldedHeadings((prev) => {
      const next = new Set(prev);
      if (allBlocksFolded) {
        for (const k of foldableBlockMap.keys()) next.delete(k);
      } else {
        for (const k of foldableBlockMap.keys()) next.add(k);
      }
      return next;
    });
  };
  useEffect(() => {
    onEditorMetaChange?.({
      line: activeCursorLine + 1,
      col: activeColNum,
      foldableCount: foldableMap.size + foldableBlockMap.size,
      foldedCount: foldedHeadings.size,
    });
  }, [activeCursorLine, activeColNum, foldableMap.size, foldableBlockMap.size, foldedHeadings.size, onEditorMetaChange]);
  useEffect(() => {
    if (!typewriterMode) return;
    const sc = scrollSheetRef.current;
    if (!sc) return;
    const approxLineH = effectiveFontSizePx * config.line_height;
    const targetTop = Math.max(0, 72 + activeCursorLine * approxLineH - sc.clientHeight * 0.42);
    sc.scrollTo({ top: targetTop, behavior: 'smooth' });
  }, [activeCursorLine, typewriterMode, effectiveFontSizePx, config.line_height]);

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
        const blk = foldableBlockMap.get(hLine);
        const endLine = sec?.endLine ?? blk?.endLine;
        if (endLine !== undefined && targetIdx > hLine && targetIdx <= endLine) next.delete(hLine);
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
        const approxLineH = effectiveFontSizePx * config.line_height;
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

  const getActiveTarget = (): { el: MarkdownEditorHandle | null; segOffset: number } => {
    if (activeFoldSegRef.current?.el?.isConnected) {
      return activeFoldSegRef.current;
    }
    return { el: taRef.current, segOffset: 0 };
  };

  const capturePreservedBicSelection = () => {
    const { el, segOffset } = getActiveTarget();
    if (el) {
      preservedBicSelRef.current = {
        el,
        segOffset,
        start: el.selectionStart ?? 0,
        end: el.selectionEnd ?? 0,
      };
    }
  };

  const resolveBicSelectionTarget = () => {
    const snap = preservedBicSelRef.current;
    preservedBicSelRef.current = null;
    if (snap && snap.el.isConnected) {
      return {
        el: snap.el,
        segOffset: snap.segOffset,
        gStart: snap.segOffset + snap.start,
        gEnd: snap.segOffset + snap.end,
      };
    }
    const { el, segOffset } = getActiveTarget();
    const gStart = el ? segOffset + el.selectionStart : Math.max(0, Math.min(content.length, cursorOffset));
    const gEnd = el ? segOffset + el.selectionEnd : gStart;
    return { el, segOffset, gStart, gEnd };
  };

  const syncCursorPos = (targetEl?: MarkdownEditorHandle | null, segOffset = 0) => {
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
    const { el, segOffset } = getActiveTarget();
    if (note.is_read_only || note.is_locked) return;
    if (!el) {
      commitContent(content + snippet, true);
      return;
    }
    const start = segOffset + (el.selectionStart ?? el.value.length);
    const end = segOffset + (el.selectionEnd ?? (el.selectionStart ?? el.value.length));
    const next = content.slice(0, start) + snippet + content.slice(end);
    commitContent(next, true);
    const pos = start + snippet.length;
    scheduleGlobalSelection(pos, pos, el, segOffset);
  };

  const replaceRangeWithExpandedSnippet = (start: number, end: number, expectedKeyword: string, expanded: string) => {
    const latest = contentRef.current;
    if (latest.slice(start, end).toLowerCase() !== expectedKeyword.toLowerCase()) return;
    const next = latest.slice(0, start) + expanded + latest.slice(end);
    commitContent(next, true);
    const nextPos = start + expanded.length;
    const { el, segOffset } = getActiveTarget();
    scheduleGlobalSelection(nextPos, nextPos, el, segOffset);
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

  const renderFoldedBarPill = (
    seg: Extract<ReturnType<typeof buildEditorSegments>[number], { kind: 'folded' }>,
    pillKey: string,
  ) => {
    const isLightSurface = hasStyledPaper ? paperCss.isLightPaper : !theme.isDark;
    const neutralBg = isLightSurface ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.05)';
    const neutralChipBg = isLightSurface ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';
    const neutralPillBg = hasStyledPaper
      ? paperCss.isLightPaper
        ? 'rgba(255, 255, 255, 0.65)'
        : 'rgba(0, 0, 0, 0.22)'
      : theme.appBg;
    const neutralBorder = hasStyledPaper ? paperCss.ruleHex : theme.border;
    const neutralSubColor = hasStyledPaper
      ? paperCss.isLightPaper
        ? 'rgba(15, 23, 42, 0.62)'
        : 'rgba(255, 255, 255, 0.62)'
      : theme.muted;
    return (
      <div
        key={pillKey}
        data-folded-segment={seg.isBlock ? 'block' : 'heading'}
        onClick={() => toggleFoldHeading(seg.headingIdx)}
        className="flex items-center gap-2 px-2.5 mx-1 rounded-md border cursor-pointer hover:opacity-90 text-xs transition-opacity overflow-hidden shrink-0"
        style={{
          height: `${exactLineHeightPx}px`,
          minHeight: `${exactLineHeightPx}px`,
          boxSizing: 'border-box',
          background: neutralBg,
          borderColor: neutralBorder,
          color: hasStyledPaper ? paperCss.color : theme.heading,
        }}
      >
        {showLineNumbers && (
          <span className="w-8 text-right font-mono text-[11px] opacity-75 select-none shrink-0">
            {seg.headingIdx + 1}
          </span>
        )}
        <ChevronRight className="w-3.5 h-3.5 shrink-0" style={{ color: neutralSubColor }} />
        {seg.isBlock ? (
          <>
            <span
              className="px-1.5 py-0 rounded font-mono text-[9.5px] font-bold uppercase tracking-wider shrink-0 leading-tight"
              style={{ background: neutralChipBg, color: neutralSubColor }}
            >
              {seg.blockLang || 'code'}
            </span>
            <span className="font-mono text-[11px] truncate opacity-85 min-w-0">
              {seg.blockSummary || seg.headingText} {'{ … }'}
            </span>
          </>
        ) : (
          <span className="font-bold truncate min-w-0">{seg.headingText}</span>
        )}
        <span
          className="ml-auto px-2 py-0 rounded-full text-[9.5px] font-medium shrink-0 border whitespace-nowrap leading-tight"
          style={{
            background: neutralPillBg,
            borderColor: neutralBorder,
            color: neutralSubColor,
          }}
        >
          {seg.hiddenCount + (seg.isBlock ? 1 : 0)} lign. · Ouvrir
        </span>
      </div>
    );
  };

  const applyBicColorAction = (hex: string) => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset, gStart, gEnd } = resolveBicSelectionTarget();
    const res = applyColorToMarkdownRange(contentRef.current, gStart, gEnd, hex);
    if (res.mode === 'pen_open') {
      // Zero-tag mode: keep pure Bic ink active; delimiter only wraps once text is typed
      setBicPenColor(hex.toLowerCase());
      requestAnimationFrame(() => el?.focus());
      return;
    }
    commitContent(res.content, true);
    scheduleGlobalSelection(res.nextStart, res.nextEnd, el, segOffset);
  };

  const exitBicPenAtOffset = (gStart: number, el?: MarkdownEditorHandle | null, segOffset = 0) => {
    setBicPenColor(null);
    const cur = contentRef.current;
    const enclosed = findEnclosingColorSpan(cur, gStart);
    if (enclosed) {
      const inner = cur.slice(enclosed.contentStart, enclosed.contentEnd);
      if (!inner) {
        const next = cur.slice(0, enclosed.openStart) + cur.slice(enclosed.closeEnd);
        commitContent(next, false);
        scheduleGlobalSelection(enclosed.openStart, enclosed.openStart, el, segOffset);
      } else {
        scheduleGlobalSelection(enclosed.closeEnd, enclosed.closeEnd, el, segOffset);
      }
    } else {
      requestAnimationFrame(() => el?.focus());
    }
  };

  const toggleBicPenMode = (hex: string) => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset, gStart, gEnd } = resolveBicSelectionTarget();
    if (bicPenColor) {
      exitBicPenAtOffset(gStart, el, segOffset);
      return;
    }
    if (gStart < gEnd) {
      const res = applyColorToMarkdownRange(contentRef.current, gStart, gEnd, hex);
      commitContent(res.content, true);
      scheduleGlobalSelection(res.nextStart, res.nextEnd, el, segOffset);
      return;
    }
    setBicPenColor(hex.toLowerCase());
    requestAnimationFrame(() => el?.focus());
  };

  const clearBicColorAction = () => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset, gStart, gEnd } = resolveBicSelectionTarget();
    if (bicPenColor && gStart === gEnd) {
      exitBicPenAtOffset(gStart, el, segOffset);
      return;
    }
    setBicPenColor(null);
    const res = stripColorInMarkdownRange(contentRef.current, gStart, gEnd);
    if (res.content !== contentRef.current) {
      commitContent(res.content, true);
      scheduleGlobalSelection(res.nextStart, res.nextEnd, el, segOffset);
    }
  };

  const activeWordFontId = useMemo(
    () => findEnclosingFontSpan(content, cursorOffset)?.fontId ?? null,
    [content, cursorOffset],
  );

  const applyWordFontAction = (fontId: string) => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset, gStart, gEnd } = resolveBicSelectionTarget();
    const res = applyFontToMarkdownRange(contentRef.current, gStart, gEnd, fontId);
    commitContent(res.content, true);
    scheduleGlobalSelection(res.nextStart, res.nextEnd, el, segOffset);
  };

  const clearWordFontAction = () => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset, gStart, gEnd } = resolveBicSelectionTarget();
    const res = stripFontInMarkdownRange(contentRef.current, gStart, gEnd);
    if (res.content !== contentRef.current) {
      commitContent(res.content, true);
      scheduleGlobalSelection(res.nextStart, res.nextEnd, el, segOffset);
    }
  };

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
    scheduleGlobalSelection(
      start + before.length,
      start + before.length + selected.length,
      el,
      segOffset,
    );
  };

  const insertAtLineStart = (prefix: string) => {
    if (note.is_read_only || note.is_locked) return;
    const { el, segOffset } = getActiveTarget();
    const start = el ? segOffset + el.selectionStart : Math.max(0, Math.min(content.length, cursorOffset));
    const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const next = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    commitContent(next, true);
    scheduleGlobalSelection(start + prefix.length, start + prefix.length, el, segOffset);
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
    const delta = updatedSlice.length - slice.length;
    const gStart = Math.max(lineStart, start + (unindent ? 0 : 2));
    const gEnd = Math.max(lineStart, end + delta);
    scheduleGlobalSelection(gStart, gEnd, el, segOffset);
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
    rawVal: string,
    targetEl?: MarkdownEditorHandle | null,
    segOffset = 0,
  ) => {
    const val = pruneEmptyFontTags(pruneEmptyColorTags(rawVal));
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
    const anchor = el.getCaretCoords(localPos);

    // CodeMirror code-block context: offer language-aware completions & suppress prose/Markdown popups
    const codeCtx = detectFencedCodeContextAtOffset(val, pos);
    if (codeCtx) {
      if (!note.is_read_only && !note.is_locked) {
        const beforeCode = val.slice(codeCtx.bodyStartOffset, pos);
        const tok = extractCodeTokenBeforeCursor(beforeCode);
        if (tok && tok.token.length >= 2) {
          const codeItems = getCodeAutocompleteSuggestions(
            codeCtx.canonicalLang,
            tok.token,
            codeCtx.blockCode,
            12,
          );
          if (codeItems.length > 0) {
            setAcKind('code');
            setAcCodeLangLabel(codeCtx.label);
            setAcIsTransclusion(false);
            setAcQuery(tok.token);
            setAcStartIdx(codeCtx.bodyStartOffset + tok.startIdx);
            setAcIndex(0);
            setAcAnchor(anchor);
            setAcWordItems([]);
            setAcCodeItems(codeItems);
            return;
          }
        }
      }
      setAcCodeItems([]);
      setAcWordItems([]);
      setAcKind(null);
      return;
    }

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
          noteLinks: allNotes
            .filter((n) => !n.is_trashed && n.id !== note.id && Boolean(n.title?.trim()))
            .map((n) => ({ id: n.id, title: n.title, aliases: n.aliases })),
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

    const codeCtx = detectFencedCodeContextAtOffset(val, pos);
    if (codeCtx) {
      const beforeCode = val.slice(codeCtx.bodyStartOffset, pos);
      const tok = extractCodeTokenBeforeCursor(beforeCode);
      const query = tok ? tok.token : '';
      const startIdx = codeCtx.bodyStartOffset + (tok ? tok.startIdx : beforeCode.length);
      const codeItems = getCodeAutocompleteSuggestions(
        codeCtx.canonicalLang,
        query,
        codeCtx.blockCode,
        12,
      );
      if (codeItems.length === 0) {
        setAcCodeItems([]);
        setAcKind(null);
        return;
      }
      setAcKind('code');
      setAcCodeLangLabel(codeCtx.label);
      setAcIsTransclusion(false);
      setAcQuery(query);
      setAcStartIdx(startIdx);
      setAcIndex(0);
      setAcAnchor(el.getCaretCoords(localPos));
      setAcWordItems([]);
      setAcCodeItems(codeItems);
      return;
    }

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
      noteLinks: allNotes
        .filter((n) => !n.is_trashed && n.id !== note.id && Boolean(n.title?.trim()))
        .map((n) => ({ id: n.id, title: n.title, aliases: n.aliases })),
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
    setAcAnchor(el.getCaretCoords(localPos));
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
    const nextCaret = acStartIdx + insertion.length;
    scheduleGlobalSelection(nextCaret, nextCaret, el, segOffset);
    requestAnimationFrame(() => {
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
    setAcCodeItems([]);
    const nextCaret = acStartIdx + insertion.length;
    scheduleGlobalSelection(nextCaret, nextCaret, el, segOffset);
  };

  const applyCodeSuggestion = (item: CodeCompletionCandidate) => {
    const { el, segOffset } = getActiveTarget();
    if (!el) return;
    const pos = segOffset + el.selectionStart;
    setAcKind(null);
    setAcCodeItems([]);
    const next =
      contentRef.current.slice(0, acStartIdx) +
      item.insertText +
      contentRef.current.slice(pos);
    commitContent(next, true);
    contentRef.current = next;
    const nextCaret = acStartIdx + item.insertText.length;
    scheduleGlobalSelection(nextCaret, nextCaret, el, segOffset);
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

    let replaceStart = acStartIdx;
    if (item.kind === 'wikilink') {
      const targetTitle = item.insertText.replace(/^\[\[|\]\]$/g, '').toLowerCase();
      const lineStart = contentRef.current.lastIndexOf('\n', Math.max(0, acStartIdx - 1)) + 1;
      const beforeOnLine = contentRef.current.slice(lineStart, pos);
      const beforeWords = beforeOnLine.trimStart();
      if (beforeWords.length >= 3 && targetTitle.startsWith(beforeWords.toLowerCase())) {
        const leadingSpaces = beforeOnLine.length - beforeWords.length;
        replaceStart = lineStart + leadingSpaces;
      }
    }

    const next = contentRef.current.slice(0, replaceStart) + item.insertText + contentRef.current.slice(pos);
    commitContent(next, true);
    contentRef.current = next;
    const globalCursor = replaceStart + item.insertText.length;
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
    el: MarkdownEditorHandle,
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
          : acKind === 'code'
            ? acCodeItems.length
            : acKind === 'slash'
              ? slashSuggestions.length
              : acKind === 'wiki'
                ? wikiSuggestions.length
                : tagSuggestions.length;
      if (e.key === 'Escape') {
        e.preventDefault();
        setAcKind(null);
        setAcWordItems([]);
        setAcCodeItems([]);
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
        else if (acKind === 'code') applyCodeSuggestion(acCodeItems[idx]);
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
      scheduleGlobalSelection(ns, ne, el, segOffset);
    };

    if (e.key === 'Escape' && bicPenColor) {
      e.preventDefault();
      exitBicPenAtOffset(gStart, el, segOffset);
      return;
    }
    if (
      e.key === 'Enter' &&
      !ctrl &&
      !e.shiftKey &&
      !e.altKey &&
      !note.is_read_only &&
      !note.is_locked &&
      !acKind &&
      gStart === gEnd
    ) {
      const enclosed = findEnclosingColorSpan(content, gStart);
      if (enclosed && gStart >= enclosed.contentStart && gStart <= enclosed.contentEnd) {
        e.preventDefault();
        if (gStart === enclosed.contentEnd) {
          const next = `${content.slice(0, enclosed.closeEnd)}\n${content.slice(enclosed.closeEnd)}`;
          commitContent(next, false);
          setBicPenColor(enclosed.hex.toLowerCase());
          setGlobalSel(enclosed.closeEnd + 1, enclosed.closeEnd + 1);
        } else {
          const leftText = content.slice(enclosed.contentStart, gStart);
          const rightText = content.slice(gStart, enclosed.contentEnd);
          const prefix = leftText ? wrapColorMarkdownToken(leftText, enclosed.hex).wrapped : '';
          const rightTok = rightText ? wrapColorMarkdownToken(rightText, enclosed.hex) : null;
          const replacement = `${prefix}\n${rightTok?.wrapped ?? ''}`;
          const next = `${content.slice(0, enclosed.openStart)}${replacement}${content.slice(enclosed.closeEnd)}`;
          const nextCaret = enclosed.openStart + prefix.length + 1 + (rightTok?.openLen ?? 0);
          commitContent(next, false);
          setGlobalSel(nextCaret, nextCaret);
        }
        return;
      }
    }
    if (
      e.key === 'Backspace' &&
      !ctrl &&
      !e.altKey &&
      !e.metaKey &&
      !note.is_read_only &&
      !note.is_locked &&
      gStart === gEnd
    ) {
      const enclosed = findEnclosingColorSpan(content, gStart);
      if (enclosed && gStart === enclosed.contentStart && enclosed.openStart > 0) {
        e.preventDefault();
        const next = content.slice(0, enclosed.openStart - 1) + content.slice(enclosed.openStart);
        commitContent(next, false);
        setGlobalSel(enclosed.contentStart - 1, enclosed.contentStart - 1);
        return;
      }
      if (
        enclosed &&
        enclosed.contentEnd === enclosed.contentStart + 1 &&
        gStart === enclosed.contentEnd
      ) {
        e.preventDefault();
        const next = content.slice(0, enclosed.openStart) + content.slice(enclosed.closeEnd);
        commitContent(next, false);
        setGlobalSel(enclosed.openStart, enclosed.openStart);
        return;
      }
    }
    if (
      bicPenColor &&
      !ctrl &&
      !e.altKey &&
      !e.metaKey &&
      !note.is_read_only &&
      !note.is_locked &&
      e.key.length === 1 &&
      !acKind
    ) {
      const enclosed = findEnclosingColorSpan(content, gStart);
      const insideSamePen = Boolean(enclosed && enclosed.hex.toLowerCase() === bicPenColor.toLowerCase());
      if (!insideSamePen) {
        e.preventDefault();
        const useLegacy = e.key === '{' || e.key === '}';
        const openTag = useLegacy ? `[color:${bicPenColor}]` : formatShortColorOpenTag(bicPenColor);
        const closeTag = useLegacy ? '[/color]' : '}';
        const next = `${content.slice(0, gStart)}${openTag}${e.key}${closeTag}${content.slice(gEnd)}`;
        commitContent(next, false);
        const caret = gStart + openTag.length + 1;
        setGlobalSel(caret, caret);
        return;
      }
    }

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
      const codeCtx = detectFencedCodeContextAtOffset(content, gStart);
      if (codeCtx && !note.is_read_only && !note.is_locked) {
        const res = toggleCodeBlockComments(content, gStart, gEnd, codeCtx.canonicalLang);
        commitContent(res.content, true);
        setGlobalSel(res.nextSelStart, res.nextSelEnd);
      } else {
        insertAtLineStart('> ');
      }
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
        const codeCtx = detectFencedCodeContextAtOffset(content, gStart);
        if (codeCtx) {
          const codeInd = computeCodeBlockAutoIndentEnter(
            content,
            gStart,
            gEnd,
            codeCtx.canonicalLang,
          );
          commitContent(codeInd.content, false);
          setGlobalSel(codeInd.nextCaret, codeInd.nextCaret);
          return;
        }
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
    { label: 'Éditeur visuel Mermaid (Flowchart, Séquence, ER, Gantt, Mindmap...)', icon: <Workflow className="w-3.5 h-3.5" />, onClick: () => setShowMermaidBuilder(true) },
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

          {foldableBlockMap.size > 0 && (
            <button
              type="button"
              data-fold-blocks-btn="1"
              onClick={toggleAllFoldableBlocks}
              title="Replier ou déplier d’un clic tous les blocs (Mermaid, Algo, Plot, Code, LaTeX)"
              className="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              style={{
                borderColor: allBlocksFolded ? theme.accent : theme.border,
                background: allBlocksFolded ? theme.accentSoft : 'transparent',
                color: allBlocksFolded ? theme.accent : theme.muted,
              }}
            >
              <ChevronRight className={`w-3 h-3 transition-transform ${allBlocksFolded ? 'rotate-90' : ''}`} />
              <span>{allBlocksFolded ? 'Ouvrir blocs' : `Masquer blocs (${foldableBlockMap.size})`}</span>
            </button>
          )}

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

          <BicPenToolbar
            theme={theme}
            disabled={note.is_read_only}
            activePenColor={bicPenColor}
            onMouseDownPreserve={capturePreservedBicSelection}
            onApplyColor={applyBicColorAction}
            onTogglePenMode={toggleBicPenMode}
            onClearColor={clearBicColorAction}
          />
          {bicPenColor && (
            <span
              data-bic-active-badge="1"
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border"
              style={{ borderColor: bicPenColor, color: bicPenColor, background: `${bicPenColor}14` }}
            >
              Encre active · Échap = normal
            </span>
          )}

          <WordFontToolbar
            theme={theme}
            disabled={note.is_read_only}
            activeWordFontId={activeWordFontId}
            onMouseDownPreserve={capturePreservedBicSelection}
            onApplyWordFont={applyWordFontAction}
            onClearWordFont={clearWordFontAction}
            onApplyPageFont={(fontId) => {
              saveNotePageStyle(note.id, { font: fontId });
              window.dispatchEvent(new Event(NOTE_PAGE_STYLE_EVENT));
            }}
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
          className={`flex-1 min-h-0 overflow-y-auto flex flex-col relative ${effectiveLayoutMode === 'paged' ? 'p-1.5 sm:p-2' : ''}`}
          style={{
            background: effectiveLayoutMode === 'paged' ? theme.appBg : undefined,
          }}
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
          {/* Sheet Wrapper (Paged / Paper Style Surface — Word discrete fixed-height pages when Paged, continuous sheet otherwise) */}
          {effectiveLayoutMode === 'paged' && !bearSmartHide ? (
            <div data-notes-editor-paged="1" className="flex flex-col items-center gap-6 w-full pb-8">
              {wordPages.map((pg, pIdx) => {
                const pgSegments =
                  foldedHeadings.size > 0
                    ? buildEditorSegmentsForRange(editorLines, pg.startLine, pg.endLine, foldedHeadings)
                    : null;
                const pgHasFolded = Boolean(pgSegments && pgSegments.some((s) => s.kind === 'folded'));
                const firstOpenStartIdx = pgSegments?.find((s) => s.kind === 'open')?.startIdx;
                return (
                  <div
                    key={`ed-pg-${pg.pageNum}`}
                    data-editor-page-sheet={pg.pageNum === 1 ? '1' : undefined}
                    data-editor-page-card={pg.pageNum}
                    className="w-full shrink-0 flex flex-col relative mx-auto rounded-xl border shadow-xl"
                    style={{
                      maxWidth:
                        effectivePageFormat === 'a5_notebook' || effectivePageFormat === 'bristol_a5'
                          ? `${formatSpec.widthPx}px`
                          : '100%',
                      minHeight: `${formatSpec.heightPx}px`,
                      borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
                      backgroundColor: paperCss.backgroundColor,
                      color: paperCss.color,
                    }}
                  >
                    <div
                      className="px-6 py-2 border-b flex items-center justify-between gap-2 text-[10.5px] shrink-0"
                      style={{
                        borderColor: paperCss.ruleHex,
                        color: paperCss.isLightPaper ? 'rgba(30,41,59,0.7)' : theme.muted,
                        paddingLeft: editorLeftPadPx && !showLineNumbers ? `${editorLeftPadPx}px` : undefined,
                      }}
                    >
                      <span>
                        Mode Pages · {formatSpec.shortLabel} · <strong>{templateSpec.label}</strong> · Page{' '}
                        {pg.pageNum}/{wordPages.length} ({wordLinesPerPage} lign./page)
                      </span>
                      {!note.is_read_only && (
                        <button
                          type="button"
                          onClick={() => insertAtCursor('\n<!-- pagebreak -->\n\n')}
                          className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer hover:opacity-85"
                          style={{ borderColor: paperCss.ruleHex, color: theme.accent }}
                          title="Ajouter manuellement un saut de page à l'endroit du curseur"
                        >
                          + Saut de page
                        </button>
                      )}
                    </div>

                    {pg.pageNum === 1 && (
                      <div
                        className={`px-6 pt-2 pb-0 shrink-0 ${!toolbarExpanded ? 'pr-44' : ''}`}
                        style={{ paddingLeft: editorLeftPadPx && !showLineNumbers ? `${editorLeftPadPx}px` : undefined }}
                        dir={isRtl ? 'rtl' : 'ltr'}
                      >
                        <input
                          type="text"
                          value={title}
                          readOnly={note.is_read_only}
                          onFocus={() => {
                            pendingCaretGlobalRef.current = null;
                          }}
                          onChange={(e) => onChangeTitle(e.target.value)}
                          placeholder="Titre de la note..."
                          className="notes-title-input w-full text-xl font-bold bg-transparent outline-none focus:outline-none focus-visible:outline-none border-b pb-1"
                          style={{
                            color: hasStyledPaper ? paperCss.color : theme.heading,
                            borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
                            fontFamily: config.font_heading,
                          }}
                        />
                      </div>
                    )}

                    <div
                      ref={pIdx === 0 ? editorGridRef : undefined}
                      className="grid flex-1 min-w-0 cursor-text relative"
                      style={
                        hasStyledPaper
                          ? {
                              backgroundImage: paperCss.backgroundImage,
                              backgroundSize: paperCss.backgroundSize,
                              backgroundPosition: '0 12px',
                            }
                          : undefined
                      }
                      onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                          e.preventDefault();
                          pageTaRefs.current[pg.pageNum]?.focus();
                        }
                      }}
                    >
                      {showColumnGuide && (
                        <div
                          aria-hidden="true"
                          data-column-guide="80"
                          className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed opacity-35"
                          style={{
                            left: `calc(${showLineNumbers ? '64px' : '24px'} + 80ch)`,
                            borderColor: theme.accent,
                          }}
                        />
                      )}
                      {pgHasFolded && pgSegments ? (
                        <div className="flex-1 min-w-0 flex flex-col" style={{ paddingTop: '12px', paddingBottom: '4px' }}>
                          {pgSegments.map((seg, sIdx) => {
                            if (seg.kind === 'folded') {
                              return renderFoldedBarPill(seg, `pg-fold-${pg.pageNum}-${seg.headingIdx}-${sIdx}`);
                            }
                            const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                            const isPrimaryOnPage = firstOpenStartIdx === seg.startIdx;
                            return (
                              <div key={`pg-open-${pg.pageNum}-${seg.startIdx}`} className="min-w-0">
                                <CodeMirrorSurface
                                  ref={(el) => {
                                    if (isPrimaryOnPage) {
                                      pageTaRefs.current[pg.pageNum] = el;
                                      if (pIdx === 0) taRef.current = el;
                                    }
                                  }}
                                  value={seg.text}
                                  readOnly={note.is_read_only}
                                  dir={isRtl ? 'rtl' : 'ltr'}
                                  startLineOneBased={seg.startIdx + 1}
                                  showLineNumbers={showLineNumbers}
                                  highlightActiveLineEnabled={highlightActiveLine}
                                  activeGlobalLine={activeCursorLine}
                                  typewriterMode={typewriterMode}
                                  initialFenceState={computeFenceStateBeforeLine(editorLines, seg.startIdx)}
                                  isDarkTheme={theme.isDark}
                                  isLightSurface={hasStyledPaper ? paperCss.isLightPaper : !theme.isDark}
                                  textColor={paperActiveColor}
                                  mutedColor={paperCss.isLightPaper ? 'rgba(30,41,59,0.55)' : theme.muted}
                                  accentColor={theme.accent}
                                  accentSoftColor={theme.accentSoft}
                                  borderColor={hasStyledPaper ? paperCss.ruleHex : theme.border}
                                  caretColor={bicPenColor || paperActiveColor}
                                  fontFamily={effectiveFontFamily}
                                  fontSizePx={effectiveFontSizePx}
                                  lineHeightPx={exactLineHeightPx}
                                  paddingLeftPx={cmContentPadLeftPx}
                                  paddingRightPx={showLineNumbers ? 20 : 24}
                                  paddingTopPx={0}
                                  paddingBottomPx={0}
                                  foldableLineSet={cmFoldableLineSet}
                                  onToggleFoldAtLine={toggleFoldHeading}
                                  onFocus={(handle) => {
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    syncCursorPos(handle, segOffset);
                                  }}
                                  onChangeValue={(nextSegText, handle) => {
                                    pendingCaretGlobalRef.current = segOffset + (handle.selectionStart ?? 0);
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    const nextFull = spliceOpenSegment(content, seg.startIdx, seg.lineCount, nextSegText);
                                    handleTextChange(nextFull, handle, segOffset);
                                    setCursorOffset(pendingCaretGlobalRef.current);
                                  }}
                                  onClick={(handle) => {
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    syncCursorPos(handle, segOffset);
                                    setAcKind(null);
                                  }}
                                  onKeyUp={(handle) => {
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    syncCursorPos(handle, segOffset);
                                  }}
                                  onSelectChange={(handle) => {
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    syncCursorPos(handle, segOffset);
                                  }}
                                  onBlur={() => setAcKind(null)}
                                  onPaste={handleSharedPaste}
                                  onKeyDown={(e, handle) => {
                                    activeFoldSegRef.current = { el: handle, segOffset };
                                    handleSharedKeyDown(e, handle, segOffset);
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <CodeMirrorSurface
                          ref={(el) => {
                            pageTaRefs.current[pg.pageNum] = el;
                            if (pIdx === 0) taRef.current = el;
                          }}
                          value={pg.text}
                          readOnly={note.is_read_only}
                          dir={isRtl ? 'rtl' : 'ltr'}
                          placeholder={
                            pIdx === 0
                              ? 'Écrivez en Markdown, #tags, [[WikiLinks]], formule visuelle (Σ / Ctrl+M), bloc de code (Ctrl+Shift+C) ou collez une image (Ctrl+V)...'
                              : `Suite Page ${pg.pageNum}...`
                          }
                          startLineOneBased={pg.startLine + 1}
                          showLineNumbers={showLineNumbers}
                          highlightActiveLineEnabled={highlightActiveLine}
                          activeGlobalLine={activeCursorLine}
                          typewriterMode={typewriterMode}
                          initialFenceState={computeFenceStateBeforeLine(editorLines, pg.startLine)}
                          isDarkTheme={theme.isDark}
                          isLightSurface={hasStyledPaper ? paperCss.isLightPaper : !theme.isDark}
                          textColor={paperActiveColor}
                          mutedColor={paperCss.isLightPaper ? 'rgba(30,41,59,0.55)' : theme.muted}
                          accentColor={theme.accent}
                          accentSoftColor={theme.accentSoft}
                          borderColor={hasStyledPaper ? paperCss.ruleHex : theme.border}
                          caretColor={bicPenColor || paperActiveColor}
                          fontFamily={effectiveFontFamily}
                          fontSizePx={effectiveFontSizePx}
                          lineHeightPx={exactLineHeightPx}
                          paddingLeftPx={cmContentPadLeftPx}
                          paddingRightPx={showLineNumbers ? 20 : 24}
                          paddingTopPx={12}
                          paddingBottomPx={4}
                          foldableLineSet={cmFoldableLineSet}
                          onToggleFoldAtLine={toggleFoldHeading}
                          onFocus={(handle) => {
                            activeFoldSegRef.current = { el: handle, segOffset: pg.globalStartOffset };
                            syncCursorPos(handle, pg.globalStartOffset);
                          }}
                          onChangeValue={(nextPageVal, handle) => {
                            const segOffset = pg.globalStartOffset;
                            pendingCaretGlobalRef.current = segOffset + (handle.selectionStart ?? 0);
                            activeFoldSegRef.current = { el: handle, segOffset };
                            const nextFull = spliceOpenSegment(
                              content,
                              pg.startLine,
                              pg.endLine - pg.startLine + 1,
                              nextPageVal,
                            );
                            handleTextChange(nextFull, handle, segOffset);
                            setCursorOffset(pendingCaretGlobalRef.current);
                          }}
                          onClick={(handle) => {
                            activeFoldSegRef.current = { el: handle, segOffset: pg.globalStartOffset };
                            syncCursorPos(handle, pg.globalStartOffset);
                            setAcKind(null);
                          }}
                          onKeyUp={(handle) => {
                            activeFoldSegRef.current = { el: handle, segOffset: pg.globalStartOffset };
                            syncCursorPos(handle, pg.globalStartOffset);
                          }}
                          onSelectChange={(handle) => {
                            activeFoldSegRef.current = { el: handle, segOffset: pg.globalStartOffset };
                            syncCursorPos(handle, pg.globalStartOffset);
                          }}
                          onBlur={() => setAcKind(null)}
                          onPaste={handleSharedPaste}
                          onKeyDown={(e, handle) => {
                            const selStart = handle.selectionStart ?? 0;
                            const selEnd = handle.selectionEnd ?? 0;
                            if (
                              e.key === 'Backspace' &&
                              !note.is_read_only &&
                              selStart === 0 &&
                              selEnd === 0 &&
                              pIdx > 0 &&
                              pg.globalStartOffset > 0
                            ) {
                              e.preventDefault();
                              const next =
                                content.slice(0, pg.globalStartOffset - 1) + content.slice(pg.globalStartOffset);
                              pendingCaretGlobalRef.current = pg.globalStartOffset - 1;
                              commitContent(next, true);
                              return;
                            }
                            if (e.key === 'ArrowUp' && pIdx > 0 && pg.text.slice(0, selStart).indexOf('\n') === -1) {
                              e.preventDefault();
                              const prevPg = wordPages[pIdx - 1];
                              const prevEl = pageTaRefs.current[prevPg.pageNum];
                              if (prevEl) {
                                prevEl.focus();
                                prevEl.setSelectionRange(prevPg.text.length, prevPg.text.length);
                                activeFoldSegRef.current = { el: prevEl, segOffset: prevPg.globalStartOffset };
                                syncCursorPos(prevEl, prevPg.globalStartOffset);
                              }
                              return;
                            }
                            if (
                              e.key === 'ArrowDown' &&
                              pIdx < wordPages.length - 1 &&
                              pg.text.slice(selStart).indexOf('\n') === -1
                            ) {
                              e.preventDefault();
                              const nextPg = wordPages[pIdx + 1];
                              const nextEl = pageTaRefs.current[nextPg.pageNum];
                              if (nextEl) {
                                nextEl.focus();
                                nextEl.setSelectionRange(0, 0);
                                activeFoldSegRef.current = { el: nextEl, segOffset: nextPg.globalStartOffset };
                                syncCursorPos(nextEl, nextPg.globalStartOffset);
                              }
                              return;
                            }
                            activeFoldSegRef.current = { el: handle, segOffset: pg.globalStartOffset };
                            handleSharedKeyDown(e, handle, pg.globalStartOffset);
                          }}
                        />
                      )}
                    </div>

                    <div
                      className="px-6 py-2 border-t flex items-center justify-between text-[10.5px] shrink-0"
                      style={{
                        borderColor: paperCss.ruleHex,
                        color: paperCss.isLightPaper ? 'rgba(30,41,59,0.65)' : theme.muted,
                      }}
                    >
                      <span>Note-Book · Format {formatSpec.shortLabel}</span>
                      <span className="font-mono font-semibold">
                        Page {pg.pageNum} / {wordPages.length}
                      </span>
                    </div>
                  </div>
                );
              })}
              {!note.is_read_only && (
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = content.replace(/\n+$/, '');
                    const next = `${trimmed}\n\n<!-- pagebreak -->\n\n`;
                    pendingCaretGlobalRef.current = next.length;
                    commitContent(next, true);
                  }}
                  className="px-4 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer hover:opacity-85 shadow-sm"
                  style={{ borderColor: paperCss.ruleHex, color: theme.accent, background: theme.cardBg }}
                >
                  + Ajouter Page {wordPages.length + 1} en bas
                </button>
              )}
            </div>
          ) : (
            <div
              data-editor-page-sheet={effectiveLayoutMode === 'paged' ? '1' : undefined}
            className={`w-full shrink-0 flex flex-col relative ${effectiveLayoutMode === 'paged'
              ? 'mx-auto rounded-xl border shadow-xl'
              : hasStyledPaper
                ? 'mx-auto rounded-xl border shadow-sm'
                : 'min-h-full'
              }`}
            style={{
              maxWidth:
                effectiveLayoutMode === 'paged'
                  ? effectivePageFormat === 'a5_notebook' || effectivePageFormat === 'bristol_a5'
                    ? `${formatSpec.widthPx}px`
                    : '100%'
                  : undefined,
              minHeight: effectiveLayoutMode === 'paged' ? `${Math.round(formatSpec.heightPx * 0.88)}px` : '100%',
              borderColor:
                effectiveLayoutMode === 'paged' || hasStyledPaper
                  ? paperCss.ruleHex
                  : undefined,
              ...(hasStyledPaper || effectiveLayoutMode === 'paged'
                ? {
                  backgroundColor: paperCss.backgroundColor,
                  color: paperCss.color,
                }
                : {}),
            }}
          >
            {(effectiveLayoutMode === 'paged' || hasStyledPaper) && (
              <div
                className="px-6 py-2 border-b flex items-center justify-between gap-2 text-[10.5px] shrink-0"
                style={{
                  borderColor: paperCss.ruleHex,
                  color: paperCss.isLightPaper ? 'rgba(30,41,59,0.7)' : theme.muted,
                  paddingLeft: editorLeftPadPx && !showLineNumbers ? `${editorLeftPadPx}px` : undefined,
                }}
              >
                <span>
                  {effectiveLayoutMode === 'paged' ? `Mode Pages · ${formatSpec.shortLabel}` : 'Feuille'} ·{' '}
                  <strong>{templateSpec.label}</strong>
                  {effectiveLayoutMode === 'paged' && ` · ${totalManualPages} page(s)`}
                </span>
                {!note.is_read_only && (
                  <button
                    type="button"
                    onClick={() => insertAtCursor('\n<!-- pagebreak -->\n\n')}
                    className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer hover:opacity-85"
                    style={{ borderColor: paperCss.ruleHex, color: theme.accent }}
                    title="Ajouter manuellement une page à l'endroit du curseur"
                  >
                    + Ajouter une page
                  </button>
                )}
              </div>
            )}

            {/* Title Input */}
            <div
              className={`px-6 pt-4 pb-1 shrink-0 ${!toolbarExpanded ? 'pr-44' : ''}`}
              style={{ paddingLeft: editorLeftPadPx && !showLineNumbers ? `${editorLeftPadPx}px` : undefined }}
              dir={isRtl ? 'rtl' : 'ltr'}
            >
              <input
                type="text"
                value={title}
                readOnly={note.is_read_only}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder="Titre de la note..."
                className="notes-title-input w-full text-xl font-bold bg-transparent outline-none focus:outline-none focus-visible:outline-none border-b pb-2"
                style={{
                  color: hasStyledPaper ? paperCss.color : theme.heading,
                  borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
                  fontFamily: config.font_heading,
                }}
              />
            </div>

            {bearSmartHide ? (
              <div
                dir={isRtl ? 'rtl' : 'ltr'}
                className="w-full flex-1 px-6 py-3 pb-10 space-y-1"
                style={{
                  color: paperActiveColor,
                  fontFamily: effectiveFontFamily,
                  fontSize: `${effectiveFontSizePx}px`,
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
                  const rawBodyLine = hMatch ? hMatch[2] : todoMatch ? todoMatch[3] : line;
                  const cleanChunk = (s: string) =>
                    s
                      .replace(/\*\*([^*]+)\*\*/g, '$1')
                      .replace(/\*([^*]+)\*/g, '$1')
                      .replace(/~~([^~]+)~~/g, '$1')
                      .replace(/==([^=]+)==/g, '$1')
                      .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '$2')
                      .replace(/\[\[([^\]]+)\]\]/g, '$1');
                  const smartColorSegs = tokenizeColorBackdropSegments(rawBodyLine);
                  const hasVisibleSmartContent = smartColorSegs.some(
                    (segItem) => segItem.kind !== 'marker' && cleanChunk(segItem.text).length > 0,
                  );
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
                      <span className="flex-1 min-w-0">
                        {todoMatch ? `${todoMatch[2].toLowerCase() === 'x' ? '☑' : '☐'} ` : ''}
                        {hasVisibleSmartContent
                          ? smartColorSegs.map((segItem, sIdx) => {
                              if (segItem.kind === 'marker') return null;
                              const txt = cleanChunk(segItem.text);
                              if (!txt) return null;
                              return segItem.kind === 'colored' ? (
                                <span key={sIdx} style={{ color: segItem.color }}>
                                  {txt}
                                </span>
                              ) : (
                                <React.Fragment key={sIdx}>{txt}</React.Fragment>
                              );
                            })
                          : '\u00A0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : foldedHeadings.size > 0 ? (
              <div
                className="flex-1 min-h-[260px] min-w-0 flex flex-col"
                style={{
                  paddingTop: '12px',
                  paddingBottom: '40px',
                  ...(hasStyledPaper
                    ? {
                        backgroundColor: paperCss.backgroundColor,
                        backgroundImage: paperCss.backgroundImage,
                        backgroundSize: paperCss.backgroundSize,
                        backgroundPosition: '0 12px',
                        color: paperCss.color,
                        borderColor: paperCss.ruleHex,
                      }
                    : {}),
                }}
              >
                {editorSegments.map((seg, sIdx) => {
                  if (seg.kind === 'folded') {
                    return renderFoldedBarPill(seg, `fold-${seg.headingIdx}-${sIdx}`);
                  }
                  return (
                    <div key={`open-${seg.startIdx}`} className="min-w-0">
                      <CodeMirrorSurface
                        value={seg.text}
                        readOnly={note.is_read_only}
                        dir={isRtl ? 'rtl' : 'ltr'}
                        startLineOneBased={seg.startIdx + 1}
                        showLineNumbers={showLineNumbers}
                        highlightActiveLineEnabled={highlightActiveLine}
                        activeGlobalLine={activeCursorLine}
                        typewriterMode={typewriterMode}
                        initialFenceState={computeFenceStateBeforeLine(editorLines, seg.startIdx)}
                        isDarkTheme={theme.isDark}
                        isLightSurface={hasStyledPaper ? paperCss.isLightPaper : !theme.isDark}
                        textColor={paperActiveColor}
                        mutedColor={paperCss.isLightPaper ? 'rgba(30,41,59,0.55)' : theme.muted}
                        accentColor={theme.accent}
                        accentSoftColor={theme.accentSoft}
                        borderColor={hasStyledPaper ? paperCss.ruleHex : theme.border}
                        caretColor={bicPenColor || paperActiveColor}
                        fontFamily={effectiveFontFamily}
                        fontSizePx={effectiveFontSizePx}
                        lineHeightPx={exactLineHeightPx}
                        paddingLeftPx={cmContentPadLeftPx}
                        paddingRightPx={showLineNumbers ? 20 : 24}
                        paddingTopPx={0}
                        paddingBottomPx={0}
                        foldableLineSet={cmFoldableLineSet}
                        onToggleFoldAtLine={toggleFoldHeading}
                        onFocus={(handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          syncCursorPos(handle, segOffset);
                        }}
                        onChangeValue={(nextSegText, handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          const nextFull = spliceOpenSegment(content, seg.startIdx, seg.lineCount, nextSegText);
                          handleTextChange(nextFull, handle, segOffset);
                          setCursorOffset(segOffset + (handle.selectionStart ?? 0));
                        }}
                        onClick={(handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          syncCursorPos(handle, segOffset);
                          setAcKind(null);
                        }}
                        onKeyUp={(handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          syncCursorPos(handle, segOffset);
                        }}
                        onSelectChange={(handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          syncCursorPos(handle, segOffset);
                        }}
                        onBlur={() => setAcKind(null)}
                        onPaste={handleSharedPaste}
                        onKeyDown={(e, handle) => {
                          const segOffset = lineCharOffsets[seg.startIdx] ?? 0;
                          activeFoldSegRef.current = { el: handle, segOffset };
                          handleSharedKeyDown(e, handle, segOffset);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                ref={editorGridRef}
                className="grid flex-1 min-h-[260px] min-w-0 cursor-text relative"
                style={
                  hasStyledPaper
                    ? {
                      backgroundImage: paperCss.backgroundImage,
                      backgroundSize: paperCss.backgroundSize,
                      backgroundPosition: '0 12px',
                    }
                    : undefined
                }
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget) {
                    e.preventDefault();
                    taRef.current?.focus();
                  }
                }}
              >
                {exceedsSinglePageHeight && (
                  <div
                    key="pg-end-overflow"
                    data-editor-page-end={1}
                    className="pointer-events-none absolute left-0 right-0 z-20 flex items-center justify-between px-3 border-y border-dashed"
                    style={{
                      top: `${12 + pageBodyHeightPx}px`,
                      height: '22px',
                      transform: 'translateY(-11px)',
                      background: theme.isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(226, 232, 240, 0.94)',
                      borderColor: theme.accent,
                    }}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                      Fin physique Page 1 ({formatSpec.shortLabel})
                    </span>
                    {!note.is_read_only && (
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          insertPageBreakAtPixelY(12 + pageBodyHeightPx);
                        }}
                        className="pointer-events-auto px-2 py-0.2 rounded text-[10px] font-semibold cursor-pointer hover:opacity-85"
                        style={{ background: theme.accent, color: '#fff' }}
                      >
                        ✂ Couper / Ajouter Page {totalManualPages + 1} ici
                      </button>
                    )}
                  </div>
                )}
                {showColumnGuide && (
                  <div
                    aria-hidden="true"
                    data-column-guide="80"
                    className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-dashed opacity-35"
                    style={{
                      left: `calc(${showLineNumbers ? '64px' : '24px'} + 80ch)`,
                      borderColor: theme.accent,
                    }}
                  />
                )}
                <CodeMirrorSurface
                  ref={taRef}
                  value={content}
                  readOnly={note.is_read_only}
                  dir={isRtl ? 'rtl' : 'ltr'}
                  placeholder="Écrivez en Markdown, #tags, [[WikiLinks]], formule visuelle (Σ / Ctrl+M), bloc de code (Ctrl+Shift+C) ou collez une image (Ctrl+V)..."
                  startLineOneBased={1}
                  showLineNumbers={showLineNumbers}
                  highlightActiveLineEnabled={highlightActiveLine}
                  activeGlobalLine={activeCursorLine}
                  typewriterMode={typewriterMode}
                  isDarkTheme={theme.isDark}
                  isLightSurface={hasStyledPaper ? paperCss.isLightPaper : !theme.isDark}
                  textColor={paperActiveColor}
                  mutedColor={paperCss.isLightPaper ? 'rgba(30,41,59,0.55)' : theme.muted}
                  accentColor={theme.accent}
                  accentSoftColor={theme.accentSoft}
                  borderColor={hasStyledPaper ? paperCss.ruleHex : theme.border}
                  caretColor={bicPenColor || paperActiveColor}
                  fontFamily={effectiveFontFamily}
                  fontSizePx={effectiveFontSizePx}
                  lineHeightPx={exactLineHeightPx}
                  paddingLeftPx={cmContentPadLeftPx}
                  paddingRightPx={showLineNumbers ? 20 : 24}
                  paddingTopPx={12}
                  paddingBottomPx={40}
                  foldableLineSet={cmFoldableLineSet}
                  onToggleFoldAtLine={toggleFoldHeading}
                  onFocus={() => {
                    activeFoldSegRef.current = null;
                  }}
                  onChangeValue={(nextVal, handle) => {
                    handleTextChange(nextVal, handle, 0);
                    setCursorOffset(handle.selectionStart ?? 0);
                  }}
                  onClick={(handle) => {
                    syncCursorPos(handle, 0);
                    setAcKind(null);
                  }}
                  onKeyUp={(handle) => syncCursorPos(handle, 0)}
                  onSelectChange={(handle) => syncCursorPos(handle, 0)}
                  onBlur={() => setAcKind(null)}
                  onPaste={handleSharedPaste}
                  onKeyDown={(e, handle) => handleSharedKeyDown(e, handle, 0)}
                />
              </div>
            )}
            {effectiveLayoutMode === 'paged' && !note.is_read_only && (
              <div className="px-6 py-2.5 border-t flex items-center justify-between text-[11px] shrink-0" style={{ borderColor: paperCss.ruleHex }}>
                <span style={{ color: paperCss.isLightPaper ? 'rgba(30,41,59,0.7)' : theme.muted }}>
                  Pages manuelles actives : <strong>{totalManualPages}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = content.replace(/\n+$/, '');
                    commitContent(`${trimmed}\n\n<!-- pagebreak -->\n\n`, true);
                  }}
                  className="px-3 py-1 rounded-full border font-semibold cursor-pointer hover:opacity-85"
                  style={{ borderColor: paperCss.ruleHex, color: theme.accent, background: theme.cardBg }}
                >
                  + Ajouter Page {totalManualPages + 1} en bas
                </button>
              </div>
            )}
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
            codeSuggestions={acCodeItems}
            codeLangLabel={acCodeLangLabel}
            simpleSuggestions={acKind === 'wiki' ? wikiSuggestions : tagSuggestions}
            slashSuggestions={slashSuggestions}
            onSelectWord={(item) => void applyWordSuggestion(item)}
            onSelectCode={applyCodeSuggestion}
            onSelectSimple={applyAutocomplete}
            onSelectSlash={applySlashCommand}
          />
        )}

        {(() => {
          const activeCodeCtx = detectFencedCodeContextAtOffset(content, cursorOffset);
          if (!activeCodeCtx || note.is_read_only || note.is_locked) return null;
          return (
            <button
              type="button"
              data-editor-codemirror-pill="1"
              onClick={() =>
                setCodeIdeSession({
                  mode: 'edit',
                  lineIndex: activeCodeCtx.openFenceLineIdx,
                  lang: activeCodeCtx.rawLang,
                  code: activeCodeCtx.blockCode,
                })
              }
              className="fixed bottom-11 right-5 z-30 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border shadow-lg text-[11px] font-semibold cursor-pointer hover:opacity-90"
              style={{
                background: theme.cardBg,
                borderColor: theme.accent,
                color: theme.heading,
              }}
              title="Bloc de code actif — Cliquer pour ouvrir CodeMirror IDE complet (Ctrl+Espace complétion, Ctrl+/ commenter)"
            >
              <Code2 className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              <span>CodeMirror · {activeCodeCtx.label}</span>
            </button>
          );
        })()}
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

      {showMermaidBuilder && (
        <React.Suspense fallback={null}>
          <MermaidBuilderModal
            theme={theme}
            onInsert={insertAtCursor}
            onClose={() => setShowMermaidBuilder(false)}
          />
        </React.Suspense>
      )}

      {showCodePicker && (
        <CodeBlockPickerModal
          theme={theme}
          onInsert={insertAtCursor}
          onOpenInCodeMirror={(langId, snippet) =>
            setCodeIdeSession({ mode: 'insert', lang: langId, code: snippet })
          }
          onClose={() => setShowCodePicker(false)}
        />
      )}

      {codeIdeSession && (
        <React.Suspense fallback={null}>
          <CodeBlockEditorModal
            theme={theme}
            initialLang={codeIdeSession.lang}
            initialCode={codeIdeSession.code}
            mode={codeIdeSession.mode}
            onSave={(nextCode, nextLang) => {
              if (codeIdeSession.mode === 'edit' && codeIdeSession.lineIndex !== undefined) {
                const updated = updateFencedCodeBlockAtLine(
                  contentRef.current,
                  codeIdeSession.lineIndex,
                  nextCode,
                  nextLang,
                );
                commitContent(updated, true);
              } else {
                insertAtCursor(`\n\`\`\`${nextLang}\n${nextCode}\n\`\`\`\n`);
              }
            }}
            onClose={() => setCodeIdeSession(null)}
          />
        </React.Suspense>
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

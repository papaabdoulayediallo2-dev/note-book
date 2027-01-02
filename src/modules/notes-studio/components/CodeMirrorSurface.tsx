import React, { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Compartment,
  EditorSelection,
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
} from '@codemirror/state';
import {
  Decoration,
  EditorView,
  GutterMarker,
  ViewPlugin,
  gutter,
  highlightActiveLine,
  lineNumbers,
  placeholder as cmPlaceholder,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { markdown } from '@codemirror/lang-markdown';
import { bracketMatching } from '@codemirror/language';
import { tokenizeCodeBlockLines } from '../utils/codeMirrorLanguages';
import {
  extractSelectionColorPayload,
  findEnclosingColorSpan,
  htmlClipboardToColoredMarkdown,
  normalizeBicHex,
  pruneEmptyColorTags,
  pruneEmptyFontTags,
  resolveColorCodeToHex,
  wrapColorMarkdownToken,
  type FenceState,
} from '../utils/editorHelpers';
import { resolveBodyFontCssProps } from '../utils/tagIconsCatalog';

export interface MarkdownEditorHandle {
  readonly value: string;
  readonly selectionStart: number;
  readonly selectionEnd: number;
  readonly isConnected: boolean;
  setSelectionRange(start: number, end: number): void;
  focus(options?: FocusOptions): void;
  getBoundingClientRect(): DOMRect;
  getCaretCoords(pos?: number): { top: number; left: number; lineHeight: number } | null;
  view: EditorView | null;
}

export interface CodeMirrorFoldInfo {
  isBlock: boolean;
  label: string;
}

export interface CodeMirrorSurfaceProps {
  value: string;
  readOnly?: boolean;
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  startLineOneBased?: number;
  showLineNumbers?: boolean;
  highlightActiveLineEnabled?: boolean;
  activeGlobalLine?: number;
  typewriterMode?: boolean;
  initialFenceState?: FenceState;
  isDarkTheme: boolean;
  isLightSurface: boolean;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  accentSoftColor: string;
  borderColor: string;
  caretColor?: string;
  fontFamily: string;
  fontSizePx: number;
  lineHeightPx: number;
  paddingLeftPx?: number;
  paddingRightPx?: number;
  paddingTopPx?: number;
  paddingBottomPx?: number;
  foldableLineSet?: Map<number, CodeMirrorFoldInfo>;
  onToggleFoldAtLine?: (zeroBasedGlobalLine: number) => void;
  onChangeValue: (nextVal: string, handle: MarkdownEditorHandle) => void;
  onFocus?: (handle: MarkdownEditorHandle) => void;
  onBlur?: () => void;
  onClick?: (handle: MarkdownEditorHandle) => void;
  onKeyUp?: (handle: MarkdownEditorHandle) => void;
  onSelectChange?: (handle: MarkdownEditorHandle) => void;
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    handle: MarkdownEditorHandle,
  ) => void;
}

const SHORT_COLOR_RE =
  /\{(r|b|v|p|o|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}):([^\n{}]*)\}/gi;
const LEGACY_COLOR_RE =
  /\[color:(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]([^\n]*?)\[\/color\]/gi;

interface ColorTagMatch {
  openStart: number;
  contentStart: number;
  contentEnd: number;
  closeEnd: number;
  hex: string;
}

function collectLineColorMatches(lineText: string, lineFrom: number): ColorTagMatch[] {
  const matches: ColorTagMatch[] = [];
  if (lineText.includes('{')) {
    SHORT_COLOR_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = SHORT_COLOR_RE.exec(lineText)) !== null) {
      const hex = resolveColorCodeToHex(m[1]) ?? '#dc2626';
      const openStart = lineFrom + m.index;
      const contentStart = openStart + m[1].length + 2;
      const contentEnd = contentStart + m[2].length;
      const closeEnd = lineFrom + SHORT_COLOR_RE.lastIndex;
      matches.push({ openStart, contentStart, contentEnd, closeEnd, hex });
    }
  }
  if (lineText.includes('[color:')) {
    LEGACY_COLOR_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = LEGACY_COLOR_RE.exec(lineText)) !== null) {
      const openStart = lineFrom + m.index;
      const openLen = 7 + m[1].length + 1;
      const contentStart = openStart + openLen;
      const contentEnd = contentStart + m[2].length;
      const closeEnd = lineFrom + LEGACY_COLOR_RE.lastIndex;
      matches.push({
        openStart,
        contentStart,
        contentEnd,
        closeEnd,
        hex: normalizeBicHex(m[1]),
      });
    }
  }
  matches.sort((a, b) => a.openStart - b.openStart);
  // Filter overlapping matches cleanly
  const out: ColorTagMatch[] = [];
  let cursor = 0;
  for (const item of matches) {
    if (item.openStart >= cursor) {
      out.push(item);
      cursor = item.closeEnd;
    }
  }
  return out;
}

const FONT_TAG_RE = /\[font:([A-Za-z0-9_-]+)\]([^\n]*?)\[\/font\]/gi;
const SHORT_FONT_RE = /\{f:([A-Za-z0-9_-]+):([^\n{}]*)\}/gi;

interface FontTagMatch {
  openStart: number;
  contentStart: number;
  contentEnd: number;
  closeEnd: number;
  styleCss: string;
}

function buildInlineFontCss(fontId: string): string {
  const props = resolveBodyFontCssProps(fontId);
  const parts = [`font-family: ${props.fontFamily}`];
  if (props.letterSpacing) parts.push(`letter-spacing: ${props.letterSpacing}`);
  if (props.fontSize) parts.push(`font-size: ${props.fontSize}`);
  if (props.fontWeight !== undefined) parts.push(`font-weight: ${props.fontWeight}`);
  return `${parts.join('; ')}; line-height: inherit;`;
}

function collectLineFontMatches(lineText: string, lineFrom: number): FontTagMatch[] {
  const matches: FontTagMatch[] = [];
  if (lineText.includes('[font:')) {
    FONT_TAG_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = FONT_TAG_RE.exec(lineText)) !== null) {
      const openStart = lineFrom + m.index;
      const openLen = 6 + m[1].length + 1;
      const contentStart = openStart + openLen;
      const contentEnd = contentStart + m[2].length;
      const closeEnd = lineFrom + FONT_TAG_RE.lastIndex;
      matches.push({
        openStart,
        contentStart,
        contentEnd,
        closeEnd,
        styleCss: buildInlineFontCss(m[1]),
      });
    }
  }
  if (lineText.includes('{f:')) {
    SHORT_FONT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = SHORT_FONT_RE.exec(lineText)) !== null) {
      const openStart = lineFrom + m.index;
      const contentStart = openStart + 3 + m[1].length + 1;
      const contentEnd = contentStart + m[2].length;
      const closeEnd = lineFrom + SHORT_FONT_RE.lastIndex;
      matches.push({
        openStart,
        contentStart,
        contentEnd,
        closeEnd,
        styleCss: buildInlineFontCss(m[1]),
      });
    }
  }
  matches.sort((a, b) => a.openStart - b.openStart);
  const out: FontTagMatch[] = [];
  let cursor = 0;
  for (const item of matches) {
    if (item.openStart >= cursor) {
      out.push(item);
      cursor = item.closeEnd;
    }
  }
  return out;
}

interface DynamicDecorConfig {
  isDarkTheme: boolean;
  isLightSurface: boolean;
  accentColor: string;
  accentSoftColor: string;
  mutedColor: string;
  typewriterMode: boolean;
  activeLocalLine: number;
  initialFenceState: FenceState;
}

const DEFAULT_FENCE_STATE: FenceState = {
  inFence: false,
  fenceChar: '',
  fenceLen: 0,
  fenceLang: '',
};

const setDynamicDecorConfig = StateEffect.define<DynamicDecorConfig>();

const dynamicDecorConfigField = StateField.define<DynamicDecorConfig>({
  create: () => ({
    isDarkTheme: true,
    isLightSurface: false,
    accentColor: '#ef4444',
    accentSoftColor: 'rgba(239,68,68,0.14)',
    mutedColor: '#94a3b8',
    typewriterMode: false,
    activeLocalLine: 0,
    initialFenceState: DEFAULT_FENCE_STATE,
  }),
  update(val, tr) {
    for (const eff of tr.effects) {
      if (eff.is(setDynamicDecorConfig)) return eff.value;
    }
    return val;
  },
});

function buildLiveDecorations(
  view: EditorView,
  cfg: DynamicDecorConfig,
): { decorations: DecorationSet; atomics: DecorationSet } {
  const decoBuilder = new RangeSetBuilder<Decoration>();
  const atomicBuilder = new RangeSetBuilder<Decoration>();
  const items: Array<{ from: number; to: number; deco: Decoration }> = [];
  const atomicItems: Array<{ from: number; to: number; deco: Decoration }> = [];

  const doc = view.state.doc;
  const totalLines = doc.lines;
  const skipRichCode = new Set([
    'mermaid',
    'algo',
    'plot',
    'variation',
    'circuit',
    'chart',
    'qcm',
    'dp',
    'occlusion',
  ]);

  let inFence = cfg.initialFenceState?.inFence ?? false;
  let fenceChar = cfg.initialFenceState?.fenceChar ?? '';
  let fenceLen = cfg.initialFenceState?.fenceLen ?? 0;
  let fenceLang = cfg.initialFenceState?.fenceLang ?? '';

  const palette = cfg.isLightSurface
    ? {
        keyword: '#af00db',
        type: '#0e7490',
        builtin: '#b45309',
        string: '#b91c1c',
        number: '#047857',
        comment: '#4d7c0f',
        meta: '#4338ca',
        tag: '#0369a1',
        operator: '#334155',
      }
    : {
        keyword: '#c586c0',
        type: '#4ec9b0',
        builtin: '#dcdcaa',
        string: '#ce9178',
        number: '#b5cea8',
        comment: '#6a9955',
        meta: '#9cdcfe',
        tag: '#569cd6',
        operator: '#cbd5e1',
      };

  const tokenRanges = (
    from: number,
    to: number,
    deco: Decoration,
  ) => {
    items.push({ from, to, deco });
  };

  let pendingCodeLines: Array<{ lineFrom: number; text: string }> = [];
  let pendingCodeLang = fenceLang || 'text';

  const flushCodeBlock = () => {
    if (pendingCodeLines.length === 0) return;
    const tokenized = tokenizeCodeBlockLines(
      pendingCodeLines.map((l) => l.text),
      pendingCodeLang || 'text',
    );
    for (let li = 0; li < pendingCodeLines.length; li += 1) {
      const { lineFrom } = pendingCodeLines[li];
      const toks = tokenized[li] ?? [];
      let pos = lineFrom;
      for (const tok of toks) {
        const endPos = pos + tok.value.length;
        if (tok.type === 'keyword') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.keyword}; font-weight: 600;` } }),
          );
        } else if (tok.type === 'type') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.type};` } }),
          );
        } else if (tok.type === 'builtin') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.builtin};` } }),
          );
        } else if (tok.type === 'string') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.string};` } }),
          );
        } else if (tok.type === 'number') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.number};` } }),
          );
        } else if (tok.type === 'comment') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({
              attributes: { style: `color: ${palette.comment}; font-style: italic;` },
            }),
          );
        } else if (tok.type === 'meta') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.meta};` } }),
          );
        } else if (tok.type === 'tag') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.tag}; font-weight: 600;` } }),
          );
        } else if (tok.type === 'operator') {
          tokenRanges(
            pos,
            endPos,
            Decoration.mark({ attributes: { style: `color: ${palette.operator};` } }),
          );
        }
        pos = endPos;
      }
    }
    pendingCodeLines = [];
  };

  for (let lineNo = 1; lineNo <= totalLines; lineNo += 1) {
    const lineObj = doc.line(lineNo);
    const lineText = lineObj.text;
    const lineFrom = lineObj.from;
    const trimmed = lineText.trimStart();

    if (cfg.typewriterMode && Math.abs(lineNo - 1 - cfg.activeLocalLine) > 2) {
      tokenRanges(lineFrom, lineFrom, Decoration.line({ attributes: { style: 'opacity: 0.42' } }));
    }

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceChar = fenceMatch[1][0];
        fenceLen = fenceMatch[1].length;
        fenceLang = fenceMatch[2].trim().split(/\s+/)[0]?.toLowerCase() || '';
        pendingCodeLang = fenceLang;
        pendingCodeLines = [];
        tokenRanges(
          lineFrom,
          lineObj.to,
          Decoration.mark({
            attributes: { style: `color: ${cfg.mutedColor}; font-style: italic;` },
          }),
        );
        continue;
      } else if (
        fenceMatch[1][0] === fenceChar &&
        fenceMatch[1].length >= fenceLen &&
        trimmed.slice(fenceMatch[1].length).trim() === ''
      ) {
        flushCodeBlock();
        inFence = false;
        fenceLang = '';
        tokenRanges(
          lineFrom,
          lineObj.to,
          Decoration.mark({
            attributes: { style: `color: ${cfg.mutedColor}; font-style: italic;` },
          }),
        );
        continue;
      }
    }

    if (inFence) {
      if (!skipRichCode.has(fenceLang)) {
        pendingCodeLines.push({ lineFrom, text: lineText });
      }
      continue;
    }

    // 1. Hide Bic color delimiters {r:...}, {#hex:...}, [color:#...]...[/color] with 0px replace
    const colorMatches = collectLineColorMatches(lineText, lineFrom);
    for (const cm of colorMatches) {
      if (cm.openStart < cm.contentStart) {
        const openDeco = Decoration.replace({});
        items.push({ from: cm.openStart, to: cm.contentStart, deco: openDeco });
        atomicItems.push({ from: cm.openStart, to: cm.contentStart, deco: openDeco });
      }
      if (cm.contentStart < cm.contentEnd) {
        items.push({
          from: cm.contentStart,
          to: cm.contentEnd,
          deco: Decoration.mark({ attributes: { style: `color: ${cm.hex};` } }),
        });
      }
      if (cm.contentEnd < cm.closeEnd) {
        const closeDeco = Decoration.replace({});
        items.push({ from: cm.contentEnd, to: cm.closeEnd, deco: closeDeco });
        atomicItems.push({ from: cm.contentEnd, to: cm.closeEnd, deco: closeDeco });
      }
    }

    // 1b. Hide inline per-word font delimiters [font:id]...[/font] and {f:id:...}
    const fontMatches = collectLineFontMatches(lineText, lineFrom);
    for (const fm of fontMatches) {
      if (fm.openStart < fm.contentStart) {
        const openDeco = Decoration.replace({});
        items.push({ from: fm.openStart, to: fm.contentStart, deco: openDeco });
        atomicItems.push({ from: fm.openStart, to: fm.contentStart, deco: openDeco });
      }
      if (fm.contentStart < fm.contentEnd) {
        items.push({
          from: fm.contentStart,
          to: fm.contentEnd,
          deco: Decoration.mark({ attributes: { style: fm.styleCss } }),
        });
      }
      if (fm.contentEnd < fm.closeEnd) {
        const closeDeco = Decoration.replace({});
        items.push({ from: fm.contentEnd, to: fm.closeEnd, deco: closeDeco });
        atomicItems.push({ from: fm.contentEnd, to: fm.closeEnd, deco: closeDeco });
      }
    }

    // 2. Subtle prose syntax accents (Headings, [[WikiLinks]], #tags, inline `code`, ==highlight==)
    const headingM = lineText.match(/^(#{1,6})\s+(.*)$/);
    if (headingM) {
      tokenRanges(
        lineFrom,
        lineFrom + headingM[1].length,
        Decoration.mark({ attributes: { style: `color: ${cfg.accentColor}; opacity: 0.72;` } }),
      );
      if (headingM[2]) {
        tokenRanges(
          lineFrom + headingM[1].length + 1,
          lineObj.to,
          Decoration.mark({ attributes: { style: 'font-weight: 700;' } }),
        );
      }
    }

    const wikiRe = /\[\[([^\]\n]+)\]\]/g;
    let wm: RegExpExecArray | null;
    while ((wm = wikiRe.exec(lineText)) !== null) {
      tokenRanges(
        lineFrom + wm.index,
        lineFrom + wm.index + wm[0].length,
        Decoration.mark({ attributes: { style: `color: ${cfg.accentColor};` } }),
      );
    }

    const codeSpanRe = /`([^`\n]+)`/g;
    let cs: RegExpExecArray | null;
    while ((cs = codeSpanRe.exec(lineText)) !== null) {
      tokenRanges(
        lineFrom + cs.index,
        lineFrom + cs.index + cs[0].length,
        Decoration.mark({
          attributes: {
            style: `background: ${cfg.isLightSurface ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}; border-radius: 3px;`,
          },
        }),
      );
    }
  }
  flushCodeBlock();

  items.sort((a, b) => a.from - b.from || a.deco.startSide - b.deco.startSide || a.to - b.to);
  for (const it of items) {
    decoBuilder.add(it.from, it.to, it.deco);
  }
  atomicItems.sort((a, b) => a.from - b.from || a.deco.startSide - b.deco.startSide || a.to - b.to);
  for (const it of atomicItems) {
    atomicBuilder.add(it.from, it.to, it.deco);
  }
  return {
    decorations: decoBuilder.finish(),
    atomics: atomicBuilder.finish(),
  };
}

const liveMarkdownPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    atomics: DecorationSet;
    constructor(view: EditorView) {
      const res = buildLiveDecorations(view, view.state.field(dynamicDecorConfigField));
      this.decorations = res.decorations;
      this.atomics = res.atomics;
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        update.transactions.some((tr) => tr.effects.some((e) => e.is(setDynamicDecorConfig)))
      ) {
        const res = buildLiveDecorations(update.view, update.view.state.field(dynamicDecorConfigField));
        this.decorations = res.decorations;
        this.atomics = res.atomics;
      }
    }
  },
  {
    decorations: (v) => v.decorations,
    provide: (plugin) => [
      EditorView.atomicRanges.of((view) => view.plugin(plugin)?.atomics ?? Decoration.none),
    ],
  },
);

class FoldChevronMarker extends GutterMarker {
  readonly lineIdxZeroBased: number;
  readonly title: string;
  readonly color: string;
  readonly onToggle: (lineIdx: number) => void;

  constructor(
    lineIdxZeroBased: number,
    title: string,
    color: string,
    onToggle: (lineIdx: number) => void,
  ) {
    super();
    this.lineIdxZeroBased = lineIdxZeroBased;
    this.title = title;
    this.color = color;
    this.onToggle = onToggle;
  }

  eq(other: GutterMarker): boolean {
    return (
      other instanceof FoldChevronMarker &&
      other.lineIdxZeroBased === this.lineIdxZeroBased &&
      other.title === this.title &&
      other.color === this.color
    );
  }

  toDOM(): HTMLElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-fold-gutter-btn', String(this.lineIdxZeroBased + 1));
    btn.title = this.title;
    btn.style.cssText = `display:flex;align-items:center;justify-content:center;width:16px;height:100%;cursor:pointer;opacity:0.78;color:${this.color};background:transparent;border:none;padding:0;`;
    btn.innerHTML =
      '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
    btn.onmousedown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onToggle(this.lineIdxZeroBased);
    };
    return btn;
  }
}

export const CodeMirrorSurface = React.forwardRef<MarkdownEditorHandle, CodeMirrorSurfaceProps>(
  function CodeMirrorSurface(props, ref) {
    const {
      value,
      readOnly = false,
      dir = 'ltr',
      placeholder = '',
      startLineOneBased = 1,
      showLineNumbers = true,
      highlightActiveLineEnabled = false,
      activeGlobalLine = 0,
      typewriterMode = false,
      initialFenceState,
      isDarkTheme,
      isLightSurface,
      textColor,
      mutedColor,
      accentColor,
      accentSoftColor,
      borderColor,
      caretColor,
      fontFamily,
      fontSizePx,
      lineHeightPx,
      paddingLeftPx,
      paddingRightPx = 20,
      paddingTopPx = 12,
      paddingBottomPx = 12,
      foldableLineSet,
      onToggleFoldAtLine,
      onChangeValue,
      onFocus,
      onBlur,
      onClick,
      onKeyUp,
      onSelectChange,
      onPaste,
      onKeyDown,
    } = props;

    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const syncingExternalRef = useRef(false);

    const readOnlyCompartment = useRef(new Compartment()).current;
    const themeCompartment = useRef(new Compartment()).current;
    const gutterCompartment = useRef(new Compartment()).current;
    const activeLineCompartment = useRef(new Compartment()).current;
    const placeholderCompartment = useRef(new Compartment()).current;

    const callbacksRef = useRef({
      onChangeValue,
      onFocus,
      onBlur,
      onClick,
      onKeyUp,
      onSelectChange,
      onPaste,
      onKeyDown,
      onToggleFoldAtLine,
      foldableLineSet,
      startLineOneBased,
      showLineNumbers,
      mutedColor,
      accentColor,
    });
    callbacksRef.current = {
      onChangeValue,
      onFocus,
      onBlur,
      onClick,
      onKeyUp,
      onSelectChange,
      onPaste,
      onKeyDown,
      onToggleFoldAtLine,
      foldableLineSet,
      startLineOneBased,
      showLineNumbers,
      mutedColor,
      accentColor,
    };

    const handleObj = useMemo<MarkdownEditorHandle>(() => {
      const h: MarkdownEditorHandle = {
        get value() {
          return viewRef.current ? viewRef.current.state.doc.toString() : value;
        },
        get selectionStart() {
          const v = viewRef.current;
          if (!v) return 0;
          const main = v.state.selection.main;
          return Math.min(main.anchor, main.head);
        },
        get selectionEnd() {
          const v = viewRef.current;
          if (!v) return 0;
          const main = v.state.selection.main;
          return Math.max(main.anchor, main.head);
        },
        get isConnected() {
          return Boolean(hostRef.current?.isConnected && viewRef.current);
        },
        setSelectionRange(start: number, end: number) {
          const v = viewRef.current;
          if (!v) return;
          const len = v.state.doc.length;
          const a = Math.max(0, Math.min(len, start));
          const b = Math.max(0, Math.min(len, end));
          v.dispatch({
            selection: EditorSelection.range(a, b),
            scrollIntoView: true,
          });
        },
        focus() {
          viewRef.current?.focus();
        },
        getBoundingClientRect() {
          return (
            hostRef.current?.getBoundingClientRect() ??
            new DOMRect(0, 0, 0, 0)
          );
        },
        getCaretCoords(pos?: number) {
          const v = viewRef.current;
          if (!v) return null;
          const len = v.state.doc.length;
          const target = Math.max(0, Math.min(len, pos ?? v.state.selection.main.head));
          const rect = v.coordsAtPos(target);
          if (!rect) return null;
          return {
            top: rect.top,
            left: rect.left,
            lineHeight: Math.max(16, rect.bottom - rect.top),
          };
        },
        get view() {
          return viewRef.current;
        },
      };
      return h;
    }, []);

    useImperativeHandle(ref, () => handleObj, [handleObj]);

    const buildThemeExtension = (): Extension =>
      EditorView.theme({
        '&': {
          backgroundColor: 'transparent',
          color: textColor,
          fontFamily,
          fontSize: `${fontSizePx}px`,
          lineHeight: `${lineHeightPx}px`,
          height: '100%',
        },
        '&.cm-focused': {
          outline: 'none',
        },
        '.cm-scroller': {
          fontFamily,
          fontSize: `${fontSizePx}px`,
          lineHeight: `${lineHeightPx}px`,
          overflow: 'visible',
        },
        '.cm-content': {
          paddingTop: `${paddingTopPx}px`,
          paddingBottom: `${paddingBottomPx}px`,
          paddingLeft: `${paddingLeftPx ?? (showLineNumbers ? 16 : 24)}px`,
          paddingRight: `${paddingRightPx}px`,
          caretColor: caretColor || textColor,
          minHeight: '100%',
        },
        '.cm-line': {
          padding: 0,
          lineHeight: `${lineHeightPx}px`,
        },
        '.cm-gutters': {
          backgroundColor: 'transparent',
          borderRight: showLineNumbers ? `1px solid ${borderColor}` : 'none',
          color: mutedColor,
          userSelect: 'none',
        },
        '.cm-lineNumbers .cm-gutterElement': {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: `${Math.max(11, Math.round(fontSizePx * 0.78))}px`,
          lineHeight: `${lineHeightPx}px`,
          padding: '0 4px 0 6px',
          minWidth: '30px',
          opacity: '0.62',
        },
        '.cm-notes-fold-gutter .cm-gutterElement': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 2px',
          lineHeight: `${lineHeightPx}px`,
        },
        '.cm-activeLineGutter': {
          backgroundColor: highlightActiveLineEnabled ? accentSoftColor : 'transparent',
          color: highlightActiveLineEnabled ? accentColor : textColor,
          fontWeight: '700',
          opacity: '1',
        },
        '.cm-activeLine': {
          backgroundColor: highlightActiveLineEnabled ? accentSoftColor : 'transparent',
        },
        '.cm-selectionBackground': {
          backgroundColor: isLightSurface
            ? 'rgba(100, 116, 139, 0.22) !important'
            : 'rgba(148, 163, 184, 0.30) !important',
        },
        '&.cm-focused .cm-selectionBackground': {
          backgroundColor: isLightSurface
            ? 'rgba(100, 116, 139, 0.24) !important'
            : 'rgba(148, 163, 184, 0.32) !important',
        },
        '.cm-cursor, .cm-dropCursor': {
          borderLeftColor: `${caretColor || textColor} !important`,
          borderLeftWidth: '2px',
        },
        '.cm-placeholder': {
          color: mutedColor,
          opacity: '0.6',
        },
        '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
          backgroundColor: accentSoftColor,
          color: accentColor,
          outline: `1px solid ${accentColor}`,
          borderRadius: '2px',
          fontWeight: '700',
        },
      });

    const buildGutterExtension = (): Extension => {
      const exts: Extension[] = [];
      if (showLineNumbers) {
        exts.push(
          lineNumbers({
            formatNumber: (lineNo) => String(callbacksRef.current.startLineOneBased + lineNo - 1),
          }),
        );
      }
      exts.push(
        gutter({
          class: 'cm-notes-fold-gutter',
          lineMarker(v, line) {
            const localIdx = v.state.doc.lineAt(line.from).number - 1;
            const globalIdx = callbacksRef.current.startLineOneBased - 1 + localIdx;
            const foldInfo = callbacksRef.current.foldableLineSet?.get(globalIdx);
            if (!foldInfo) return null;
            return new FoldChevronMarker(
              globalIdx,
              foldInfo.label,
              foldInfo.isBlock
                ? callbacksRef.current.mutedColor
                : callbacksRef.current.accentColor,
              (gIdx) => callbacksRef.current.onToggleFoldAtLine?.(gIdx),
            );
          },
        }),
      );
      return exts;
    };

    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;

      const wrapKeyEvent = (ev: KeyboardEvent): React.KeyboardEvent<HTMLTextAreaElement> => {
        const synthetic = {
          key: ev.key,
          code: ev.code,
          ctrlKey: ev.ctrlKey,
          metaKey: ev.metaKey,
          shiftKey: ev.shiftKey,
          altKey: ev.altKey,
          nativeEvent: ev,
          currentTarget: handleObj as unknown as HTMLTextAreaElement,
          target: handleObj as unknown as HTMLTextAreaElement,
          preventDefault: () => ev.preventDefault(),
          stopPropagation: () => ev.stopPropagation(),
          isDefaultPrevented: () => ev.defaultPrevented,
        };
        return synthetic as unknown as React.KeyboardEvent<HTMLTextAreaElement>;
      };

      const startState = EditorState.create({
        doc: value,
        extensions: [
          EditorView.lineWrapping,
          markdown(),
          bracketMatching(),
          dynamicDecorConfigField.init(() => ({
            isDarkTheme,
            isLightSurface,
            accentColor,
            accentSoftColor,
            mutedColor,
            typewriterMode,
            activeLocalLine: Math.max(0, activeGlobalLine - (startLineOneBased - 1)),
            initialFenceState: initialFenceState ?? DEFAULT_FENCE_STATE,
          })),
          liveMarkdownPlugin,
          readOnlyCompartment.of(EditorState.readOnly.of(readOnly)),
          themeCompartment.of(buildThemeExtension()),
          gutterCompartment.of(buildGutterExtension()),
          activeLineCompartment.of(highlightActiveLineEnabled ? highlightActiveLine() : []),
          placeholderCompartment.of(placeholder ? cmPlaceholder(placeholder) : []),
          EditorView.contentAttributes.of({
            dir,
            spellcheck: 'true',
            'data-notes-editor': 'markdown',
          }),
          EditorView.domEventHandlers({
            keydown(ev) {
              const fn = callbacksRef.current.onKeyDown;
              if (!fn) return false;
              fn(wrapKeyEvent(ev), handleObj);
              return ev.defaultPrevented;
            },
            copy(ev, view) {
              const sel = view.state.selection.main;
              if (sel.from >= sel.to || !ev.clipboardData) return false;
              const payload = extractSelectionColorPayload(
                view.state.doc.toString(),
                sel.from,
                sel.to,
              );
              ev.clipboardData.setData('application/x-notebook-md', payload.markdown);
              ev.clipboardData.setData('text/plain', payload.plain);
              if (payload.html) ev.clipboardData.setData('text/html', payload.html);
              ev.preventDefault();
              return true;
            },
            cut(ev, view) {
              const sel = view.state.selection.main;
              if (sel.from >= sel.to || !ev.clipboardData) return false;
              const docStr = view.state.doc.toString();
              const payload = extractSelectionColorPayload(docStr, sel.from, sel.to);
              ev.clipboardData.setData('application/x-notebook-md', payload.markdown);
              ev.clipboardData.setData('text/plain', payload.plain);
              if (payload.html) ev.clipboardData.setData('text/html', payload.html);
              ev.preventDefault();
              if (!view.state.readOnly) {
                const rawAfter = docStr.slice(0, sel.from) + docStr.slice(sel.to);
                const cleanAfter = pruneEmptyFontTags(pruneEmptyColorTags(rawAfter));
                if (cleanAfter !== rawAfter) {
                  view.dispatch({
                    changes: { from: 0, to: docStr.length, insert: cleanAfter },
                    selection: EditorSelection.cursor(Math.min(sel.from, cleanAfter.length)),
                  });
                } else {
                  view.dispatch({
                    changes: { from: sel.from, to: sel.to, insert: '' },
                    selection: EditorSelection.cursor(sel.from),
                  });
                }
              }
              return true;
            },
            paste(ev, view) {
              const fn = callbacksRef.current.onPaste;
              if (fn) {
                const wrapped = {
                  clipboardData: ev.clipboardData,
                  nativeEvent: ev,
                  currentTarget: handleObj as unknown as HTMLTextAreaElement,
                  preventDefault: () => ev.preventDefault(),
                  stopPropagation: () => ev.stopPropagation(),
                } as unknown as React.ClipboardEvent<HTMLTextAreaElement>;
                fn(wrapped);
                if (ev.defaultPrevented) return true;
              }
              if (view.state.readOnly || !ev.clipboardData) return false;
              const nbMd = ev.clipboardData.getData('application/x-notebook-md');
              const htmlData = !nbMd ? ev.clipboardData.getData('text/html') : '';
              const htmlMd = !nbMd && htmlData ? htmlClipboardToColoredMarkdown(htmlData) : null;
              const richInsert = nbMd || htmlMd;
              const docStr = view.state.doc.toString();
              const sel = view.state.selection.main;
              const enclosed = sel.from === sel.to ? findEnclosingColorSpan(docStr, sel.from) : null;

              if (richInsert) {
                ev.preventDefault();
                if (enclosed) {
                  const leftTxt = docStr.slice(enclosed.contentStart, sel.from);
                  const rightTxt = docStr.slice(sel.from, enclosed.contentEnd);
                  const prefix = leftTxt ? wrapColorMarkdownToken(leftTxt, enclosed.hex).wrapped : '';
                  const suffix = rightTxt ? wrapColorMarkdownToken(rightTxt, enclosed.hex).wrapped : '';
                  const replacement = `${prefix}${richInsert}${suffix}`;
                  view.dispatch({
                    changes: { from: enclosed.openStart, to: enclosed.closeEnd, insert: replacement },
                    selection: EditorSelection.cursor(enclosed.openStart + prefix.length + richInsert.length),
                  });
                } else {
                  view.dispatch({
                    changes: { from: sel.from, to: sel.to, insert: richInsert },
                    selection: EditorSelection.cursor(sel.from + richInsert.length),
                  });
                }
                return true;
              }

              const plainText = ev.clipboardData.getData('text/plain');
              if (enclosed && plainText && plainText.includes('\n')) {
                ev.preventDefault();
                const multiWrapped = plainText
                  .split(/\r?\n/)
                  .map((part) => (part ? wrapColorMarkdownToken(part, enclosed.hex).wrapped : ''))
                  .join('\n');
                const leftTxt = docStr.slice(enclosed.contentStart, sel.from);
                const rightTxt = docStr.slice(sel.from, enclosed.contentEnd);
                const prefix = leftTxt ? wrapColorMarkdownToken(leftTxt, enclosed.hex).wrapped : '';
                const suffix = rightTxt ? wrapColorMarkdownToken(rightTxt, enclosed.hex).wrapped : '';
                const replacement = `${prefix}${multiWrapped}${suffix}`;
                view.dispatch({
                  changes: { from: enclosed.openStart, to: enclosed.closeEnd, insert: replacement },
                  selection: EditorSelection.cursor(enclosed.openStart + prefix.length + multiWrapped.length),
                });
                return true;
              }
              return false;
            },
            focus() {
              callbacksRef.current.onFocus?.(handleObj);
              return false;
            },
            blur() {
              callbacksRef.current.onBlur?.();
              return false;
            },
            click() {
              callbacksRef.current.onClick?.(handleObj);
              return false;
            },
            keyup() {
              callbacksRef.current.onKeyUp?.(handleObj);
              return false;
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !syncingExternalRef.current) {
              const rawDoc = update.state.doc.toString();
              const cleanDoc = pruneEmptyFontTags(pruneEmptyColorTags(rawDoc));
              callbacksRef.current.onChangeValue(cleanDoc, handleObj);
            } else if (update.selectionSet && !syncingExternalRef.current) {
              callbacksRef.current.onSelectChange?.(handleObj);
            }
          }),
        ],
      });

      const view = new EditorView({
        state: startState,
        parent: host,
      });
      viewRef.current = view;

      return () => {
        view.destroy();
        if (viewRef.current === view) viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync external document changes synchronously before paint/rAF selection calls
    useLayoutEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const curDoc = view.state.doc.toString();
      if (value !== curDoc) {
        const curSel = view.state.selection.main;
        const maxPos = value.length;
        syncingExternalRef.current = true;
        try {
          view.dispatch({
            changes: { from: 0, to: curDoc.length, insert: value },
            selection: EditorSelection.range(
              Math.min(curSel.anchor, maxPos),
              Math.min(curSel.head, maxPos),
            ),
          });
        } finally {
          syncingExternalRef.current = false;
        }
      }
    }, [value]);

    // Sync dynamic compartments & visual options
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const activeLocalLine = Math.max(0, activeGlobalLine - (startLineOneBased - 1));
      view.dispatch({
        effects: [
          readOnlyCompartment.reconfigure(EditorState.readOnly.of(readOnly)),
          themeCompartment.reconfigure(buildThemeExtension()),
          gutterCompartment.reconfigure(buildGutterExtension()),
          activeLineCompartment.reconfigure(
            highlightActiveLineEnabled ? highlightActiveLine() : [],
          ),
          placeholderCompartment.reconfigure(
            placeholder ? cmPlaceholder(placeholder) : [],
          ),
          setDynamicDecorConfig.of({
            isDarkTheme,
            isLightSurface,
            accentColor,
            accentSoftColor,
            mutedColor,
            typewriterMode,
            activeLocalLine,
            initialFenceState: initialFenceState ?? DEFAULT_FENCE_STATE,
          }),
        ],
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      readOnly,
      dir,
      placeholder,
      startLineOneBased,
      showLineNumbers,
      highlightActiveLineEnabled,
      activeGlobalLine,
      typewriterMode,
      initialFenceState?.inFence,
      initialFenceState?.fenceChar,
      initialFenceState?.fenceLen,
      initialFenceState?.fenceLang,
      isDarkTheme,
      isLightSurface,
      textColor,
      mutedColor,
      accentColor,
      accentSoftColor,
      borderColor,
      caretColor,
      fontFamily,
      fontSizePx,
      lineHeightPx,
      paddingLeftPx,
      paddingRightPx,
      paddingTopPx,
      paddingBottomPx,
      foldableLineSet,
    ]);

    return (
      <div
        ref={hostRef}
        data-line-number-gutter={showLineNumbers ? '1' : undefined}
        className="w-full h-full min-w-0 cursor-text"
        dir={dir}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            viewRef.current?.focus();
          }
        }}
      />
    );
  },
);

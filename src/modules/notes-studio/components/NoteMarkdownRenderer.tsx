import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Crop,
  ExternalLink,
  Eye,
  FileText,
  Film,
  HelpCircle,
  Info,
  Lightbulb,
  ListCollapse,
  ListTree,
  Lock,
  Paperclip,
  Pencil,
  Play,
  RefreshCw,
  ScanText,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { openExternalUrl } from '@api/client';
import type { NoteAttachment, NoteLinkPreview, NoteRecord, NotesStudioConfig, SyncedBlockRecord } from '../types';
import {
  evaluateTableCellFormula,
  extractHeadingsToc,
  extractNoteSectionMarkdown,
  groupBlocksIntoSections,
  hasRtlCharacters,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  type InlineSegment,
  type MarkdownBlock,
  type NoteImageMeta,
  type StickyNoteItem,
} from '../utils/markdownEngine';
import { resolveBodyFontCssProps, resolveBodyFontValue, type NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  getCodeLanguageLabel,
  tokenizeCodeBlockLines,
} from '../utils/codeMirrorLanguages';
import { NotebookCoverCard } from './NotebookCoverCard';
const CodeBlockEditorModal = React.lazy(() =>
  import('./CodeBlockEditorModal').then((m) => ({ default: m.CodeBlockEditorModal })),
);
import {
  applyDbAutomationsOnRowChange,
  queryDbRows,
  syncBidirectionalRelation,
  type NotionDatabase,
} from '../utils/relationalDbEngine';
import { resolveDynamicEmbed, resolveNoteByTitleOrAlias } from '../utils/wikiFeatures';
import {
  computeCharsPerLine,
  computeLinesPerPage,
  getPageFormatSpec,
  getPaperSurfaceCss,
  getPaperTemplateSpec,
  NOTE_PAGE_STYLE_EVENT,
  resolveEffectiveNotePageDirective,
  splitMarkdownIntoPages,
  type NotebookCoverId,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import { InlineMathSpan, MathBlockView, MermaidBlockView } from './MathMermaidRenderer';
const DbViewsRenderer = React.lazy(() =>
  import('./DbViewsRenderer').then((m) => ({ default: m.DbViewsRenderer })),
);
const CircuitDiagramBlockView = React.lazy(() =>
  import('./ScienceRenderers').then((m) => ({ default: m.CircuitDiagramBlockView })),
);
const DataChartBlockView = React.lazy(() =>
  import('./ScienceRenderers').then((m) => ({ default: m.DataChartBlockView })),
);
const MathPlotBlockView = React.lazy(() =>
  import('./ScienceRenderers').then((m) => ({ default: m.MathPlotBlockView })),
);
const Plot3DBlockView = React.lazy(() =>
  import('./ScienceRenderers').then((m) => ({ default: m.Plot3DBlockView })),
);
const VariationTableBlockView = React.lazy(() =>
  import('./ScienceRenderers').then((m) => ({ default: m.VariationTableBlockView })),
);
const DossierProgressifBlockView = React.lazy(() =>
  import('./DossierProgressifBlockView').then((m) => ({ default: m.DossierProgressifBlockView })),
);
const OcclusionBlockView = React.lazy(() =>
  import('./OcclusionBlockView').then((m) => ({ default: m.OcclusionBlockView })),
);
const ImageCompareBlockView = React.lazy(() =>
  import('./ImageCompareBlockView').then((m) => ({ default: m.ImageCompareBlockView })),
);
import { NoteWordImage } from './NoteWordImage';
import { QcmBlockView } from './QcmBlockView';
import { StickyNoteCard } from './StickyNoteModal';

const AlgoBlockView = React.lazy(() =>
  import('./AlgoBlockView').then((m) => ({ default: m.AlgoBlockView })),
);

export const RuledGridSnapBlock: React.FC<{
  stepPx: number;
  enabled: boolean;
  opaqueBg?: string;
  children: React.ReactNode;
}> = ({ stepPx, enabled, opaqueBg, children }) => {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [padBottom, setPadBottom] = useState(0);

  useLayoutEffect(() => {
    if (!enabled || stepPx <= 0) {
      setPadBottom(0);
      return;
    }
    const el = innerRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h <= 0) {
        setPadBottom(0);
        return;
      }
      const rem = h % stepPx;
      const nextPad = rem === 0 ? 0 : stepPx - rem;
      setPadBottom((prev) => (prev === nextPad ? prev : nextPad));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [enabled, stepPx, children]);

  if (!enabled) return <>{children}</>;

  return (
    <div style={{ paddingBottom: padBottom > 0 ? `${padBottom}px` : undefined }}>
      <div
        ref={innerRef}
        className="flow-root"
        style={opaqueBg ? { backgroundColor: opaqueBg, borderRadius: '10px' } : undefined}
      >
        {children}
      </div>
    </div>
  );
};

interface NoteMarkdownRendererProps {
  note: NoteRecord;
  content: string;
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  attachmentUrls: Record<string, string>;
  onToggleTask: (lineIndex: number) => void;
  onClickWikiLink: (target: string, section?: string) => void;
  onClickTag: (tag: string) => void;
  onCopyCode: (code: string) => void;
  onLoadAttachmentPreview: (att: NoteAttachment) => void;
  onOpenAttachmentOs: (att: NoteAttachment) => void;
  onRunOcr: (att: NoteAttachment) => void;
  onRemoveAttachment: (att: NoteAttachment) => void;
  onCropAttachment: (att: NoteAttachment) => void;
  onEditSketch: (att: NoteAttachment) => void;
  onRequestUnlock: () => void;
  allNotes?: NoteRecord[];
  onSortTableColumn?: (tableLineIndex: number, colIdx: number, dir: 'asc' | 'desc') => void;
  onUpdateImageLayout?: (lineIndex: number, patch: Partial<NoteImageMeta>) => void;
  onUpdateCodeBlock?: (lineIndex: number, nextCode: string, nextLang?: string) => void;
  onEditOcclusion?: (code: string, lineIndex: number, resolvedSrc: string) => void;
  onPlayAudioTimestamp?: (attachmentId: string, seconds: number, label: string) => void;
  transclusionDepth?: number;
  syncedBlocks?: Record<string, SyncedBlockRecord>;
  notionDatabases?: NotionDatabase[];
  onRunActionButton?: (actionType: string, payload: string, label: string) => void;
  onSaveDatabases?: (next: NotionDatabase[]) => Promise<void>;
  onInsertPageBreak?: () => void;
}

export const NoteMarkdownRenderer: React.FC<NoteMarkdownRendererProps> = React.memo(({
  note,
  content,
  theme,
  config,
  attachmentUrls,
  onToggleTask,
  onClickWikiLink,
  onClickTag,
  onCopyCode,
  onLoadAttachmentPreview,
  onOpenAttachmentOs,
  onRunOcr,
  onRemoveAttachment,
  onCropAttachment,
  onEditSketch,
  onRequestUnlock,
  allNotes = [],
  onSortTableColumn,
  onUpdateImageLayout,
  onUpdateCodeBlock,
  onEditOcclusion,
  onPlayAudioTimestamp,
  transclusionDepth = 0,
  syncedBlocks = {},
  notionDatabases = [],
  onRunActionButton,
  onSaveDatabases,
  onInsertPageBreak,
}) => {
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});
  const [collapsedLists, setCollapsedLists] = useState<Record<number, boolean>>({});
  const [copiedLine, setCopiedLine] = useState<number | null>(null);
  const [editingCodeBlock, setEditingCodeBlock] = useState<{
    lineIndex: number;
    lang: string;
    code: string;
  } | null>(null);
  const [revealedClozes, setRevealedClozes] = useState<Record<string, boolean>>({});
  const [revealedFlashcards, setRevealedFlashcards] = useState<Record<number, boolean>>({});
  const [tableSortState, setTableSortState] = useState<Record<number, { col: number; dir: 'asc' | 'desc' }>>({});

  const [pageStyleRev, setPageStyleRev] = useState(0);
  useEffect(() => {
    const handler = () => setPageStyleRev((r) => r + 1);
    window.addEventListener(NOTE_PAGE_STYLE_EVENT, handler);
    return () => window.removeEventListener(NOTE_PAGE_STYLE_EVENT, handler);
  }, []);

  const pageDir = useMemo(() => resolveEffectiveNotePageDirective(note.id, content), [note.id, content, pageStyleRev]);
  const layoutMode: PageLayoutMode = pageDir.mode ?? config.page_layout_mode ?? 'continuous';
  const pageFormat: PageFormatId = (pageDir.format ?? config.page_format ?? 'a4_portrait') as PageFormatId;
  const paperTemplate: PaperTemplateId = (pageDir.template ?? config.paper_template ?? 'blank') as PaperTemplateId;
  const paperTint: PaperTintId = (pageDir.tint ?? config.paper_tint ?? 'theme') as PaperTintId;
  const effectiveFontFamily = resolveBodyFontValue(pageDir.font, config.font_body);
  const effectiveFontSizePx = pageDir.size ?? config.font_size_px;
  const effectiveCover: NotebookCoverId = pageDir.cover ?? 'none';
  const formatSpec = useMemo(() => getPageFormatSpec(pageFormat), [pageFormat]);
  const templateSpec = useMemo(() => getPaperTemplateSpec(paperTemplate), [paperTemplate]);
  const exactLineHeightPx = Math.max(16, Math.round(effectiveFontSizePx * config.line_height));
  const paperCss = useMemo(
    () => getPaperSurfaceCss(paperTemplate, paperTint, theme, exactLineHeightPx),
    [paperTemplate, paperTint, theme, exactLineHeightPx],
  );
  const hasStyledPaper = paperTemplate !== 'blank' || paperTint !== 'theme';
  const isRuledPaper =
    hasStyledPaper &&
    [
      'lined_narrow',
      'lined_wide',
      'seyes',
      'cornell',
      'cornell_grid',
      'exam_sheet',
      'two_columns',
      'checklist_tracker',
      'ecn_item',
      'bristol',
      'medical_soap',
      'prescription',
    ].includes(paperTemplate);
  const displayContent = useMemo(
    () => content.replace(/<!--\s*page-style:[^>]+-->\s*/gi, ''),
    [content],
  );

  const leftPaperPadPx =
    paperTemplate === 'cornell' || paperTemplate === 'cornell_grid'
      ? 196
      : paperTemplate === 'seyes' ||
          paperTemplate === 'exam_sheet' ||
          paperTemplate === 'ecn_item' ||
          paperTemplate === 'medical_soap' ||
          paperTemplate === 'prescription'
        ? 84
        : 24;
  const wordLinesPerPage = useMemo(
    () => computeLinesPerPage(pageFormat, exactLineHeightPx, 115),
    [pageFormat, exactLineHeightPx],
  );
  const wordCharsPerLine = useMemo(
    () => computeCharsPerLine(pageFormat, effectiveFontSizePx, leftPaperPadPx),
    [pageFormat, effectiveFontSizePx, leftPaperPadPx],
  );

  const blocks = useMemo(() => parseMarkdownBlocks(displayContent), [displayContent]);
  const sections = useMemo(() => groupBlocksIntoSections(blocks), [blocks]);
  const pagedContentList = useMemo(
    () =>
      layoutMode === 'paged'
        ? splitMarkdownIntoPages(content, pageFormat, true, wordLinesPerPage, wordCharsPerLine)
        : [],
    [layoutMode, content, pageFormat, wordLinesPerPage, wordCharsPerLine],
  );
  const pagedSectionsList = useMemo(
    () => pagedContentList.map((pgMd) => groupBlocksIntoSections(parseMarkdownBlocks(pgMd))),
    [pagedContentList],
  );
  const tocHeadings = useMemo(() => extractHeadingsToc(displayContent), [displayContent]);

  const isRtl =
    note.direction === 'rtl' || (note.direction === 'auto' && hasRtlCharacters(content));

  if (note.is_locked && !content) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[280px] p-8 text-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 border"
          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
        >
          <Lock className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold mb-1" style={{ color: theme.heading }}>
          Note chiffrée AES-256-GCM
        </h3>
        <p className="text-sm max-w-md mb-4" style={{ color: theme.muted }}>
          Le contenu de « {note.title} » est protégé par mot de passe sur votre disque.
        </p>
        <button
          type="button"
          onClick={onRequestUnlock}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
          style={{ background: theme.accent }}
        >
          Déverrouiller la note
        </button>
      </div>
    );
  }

  const renderInline = (segs: InlineSegment[], keyPrefix = 'in'): React.ReactNode =>
    segs.map((seg, idx) => {
      const k = `${keyPrefix}-${idx}`;
      switch (seg.kind) {
        case 'text':
          return <React.Fragment key={k}>{seg.text}</React.Fragment>;
        case 'bold':
          return (
            <strong key={k} style={{ color: theme.heading }}>
              {!config.hide_markdown_in_reading && <span style={{ color: theme.muted }}>**</span>}
              {renderInline(seg.children, k)}
              {!config.hide_markdown_in_reading && <span style={{ color: theme.muted }}>**</span>}
            </strong>
          );
        case 'italic':
          return (
            <em key={k}>
              {!config.hide_markdown_in_reading && <span style={{ color: theme.muted }}>*</span>}
              {renderInline(seg.children, k)}
              {!config.hide_markdown_in_reading && <span style={{ color: theme.muted }}>*</span>}
            </em>
          );
        case 'strike':
          return (
            <s key={k} style={{ color: theme.muted }}>
              {renderInline(seg.children, k)}
            </s>
          );
        case 'underline':
          return (
            <u key={k} className="underline decoration-2 underline-offset-2">
              {renderInline(seg.children, k)}
            </u>
          );
        case 'sup':
          return (
            <sup key={k} className="text-[0.75em] align-super">
              {renderInline(seg.children, k)}
            </sup>
          );
        case 'sub':
          return (
            <sub key={k} className="text-[0.75em] align-sub">
              {renderInline(seg.children, k)}
            </sub>
          );
        case 'kbd':
          return (
            <span key={k} className="inline-flex items-center gap-0.5 mx-0.5 align-middle">
              {seg.keys.map((keyLabel, ki) => (
                <React.Fragment key={ki}>
                  {ki > 0 && <span className="text-[10px] opacity-60">+</span>}
                  <kbd
                    className="px-1.5 py-0.5 rounded border text-[0.78em] font-mono font-semibold shadow-sm"
                    style={{
                      background: theme.cardBg,
                      borderColor: theme.border,
                      color: theme.heading,
                    }}
                  >
                    {keyLabel}
                  </kbd>
                </React.Fragment>
              ))}
            </span>
          );
        case 'footnoteRef':
          return (
            <sup key={k} className="mx-0.5">
              <button
                id={`fnref-${seg.id}`}
                type="button"
                onClick={() => {
                  document.getElementById(`fndef-${seg.id}`)?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-1 rounded font-bold cursor-pointer hover:underline"
                style={{ color: theme.accent, background: theme.accentSoft }}
                title={`Aller à la note [^${seg.id}]`}
              >
                [{seg.id}]
              </button>
            </sup>
          );
        case 'color':
          return (
            <span key={k} style={{ color: seg.hex }}>
              {renderInline(seg.children, k)}
            </span>
          );
        case 'font':
          return (
            <span key={k} data-font-id={seg.fontId} style={resolveBodyFontCssProps(seg.fontId)}>
              {renderInline(seg.children, k)}
            </span>
          );
        case 'badge': {
          const toneColors: Record<string, { bg: string; fg: string }> = {
            green: { bg: 'rgba(16,185,129,0.18)', fg: '#10b981' },
            amber: { bg: 'rgba(245,158,11,0.18)', fg: '#f59e0b' },
            red: { bg: 'rgba(239,68,68,0.18)', fg: '#ef4444' },
            blue: { bg: 'rgba(59,130,246,0.18)', fg: '#3b82f6' },
            purple: { bg: 'rgba(168,85,247,0.18)', fg: '#a855f7' },
            slate: { bg: theme.cardBg, fg: theme.heading },
          };
          const palette = toneColors[seg.tone] ?? toneColors.slate;
          return (
            <span
              key={k}
              className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full text-[0.78em] font-bold uppercase tracking-wide align-middle"
              style={{ background: palette.bg, color: palette.fg, border: `1px solid ${palette.fg}44` }}
            >
              {seg.label}
            </span>
          );
        }
        case 'progress':
          return (
            <span
              key={k}
              className="inline-flex items-center gap-2 px-2.5 py-1 my-0.5 rounded-lg border text-xs align-middle max-w-full"
              style={{ background: theme.cardBg, borderColor: theme.border, minWidth: '210px' }}
            >
              {seg.label && <span className="font-medium truncate">{seg.label}</span>}
              <span className="flex-1 h-2 rounded-full overflow-hidden bg-black/25 min-w-[70px]">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${seg.percent}%`,
                    background: seg.percent >= 100 ? '#10b981' : theme.accent,
                  }}
                />
              </span>
              <span className="font-mono font-bold text-[11px]" style={{ color: theme.accent }}>
                {seg.percent}%
              </span>
            </span>
          );
        case 'actionButton':
          return (
            <button
              key={k}
              type="button"
              onClick={() => onRunActionButton?.(seg.actionType, seg.payload, seg.label)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 mx-0.5 rounded-lg text-xs font-semibold text-white cursor-pointer hover:opacity-90 align-middle"
              style={{ background: theme.accent }}
              title={`Action : ${seg.actionType}`}
            >
              <Play className="w-3 h-3" />
              {seg.label}
            </button>
          );
        case 'reminder':
          return (
            <span
              key={k}
              className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-semibold border align-middle"
              style={{ background: theme.accentSoft, borderColor: theme.accent, color: theme.accent }}
              title={`Rappel programmé : ${seg.dateTime}`}
            >
              <AlarmClock className="w-3 h-3" />
              {seg.dateTime}
            </span>
          );
        case 'highlight':
          return (
            <mark
              key={k}
              className="px-1 py-0.5 rounded"
              style={{ background: theme.highlightBg, color: theme.highlightText }}
            >
              {renderInline(seg.children, k)}
            </mark>
          );
        case 'code':
          return (
            <code
              key={k}
              className={`px-1.5 ${isRuledPaper ? 'py-0 leading-tight' : 'py-0.5'} rounded text-[0.88em]`}
              style={{
                background: theme.codeBg,
                color: theme.accent,
                fontFamily: config.font_code,
              }}
            >
              {seg.text}
            </code>
          );
        case 'math':
          return <InlineMathSpan key={k} tex={seg.tex} theme={theme} />;
        case 'link': {
          if (seg.url.startsWith('#audio-ts=')) {
            const raw = seg.url.slice('#audio-ts='.length);
            const [attId, secStr] = raw.split(':');
            const sec = Math.max(0, parseFloat(secStr || '0') || 0);
            return (
              <button
                key={k}
                type="button"
                data-audio-timestamp-btn="1"
                onClick={() => onPlayAudioTimestamp?.(attId, sec, seg.label)}
                className="inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-md border text-[11.5px] font-mono font-semibold cursor-pointer hover:opacity-85"
                style={{
                  borderColor: theme.accent,
                  background: theme.accentSoft,
                  color: theme.accent,
                }}
                title={`Écouter l'audio à ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`}
              >
                {seg.label}
              </button>
            );
          }
          return (
            <a
              key={k}
              href={seg.url}
              onClick={(e) => {
                e.preventDefault();
                openExternalUrl(seg.url).catch(() => {});
              }}
              className="underline decoration-1 underline-offset-2 hover:opacity-80 inline-flex items-center gap-0.5"
              style={{ color: theme.accent }}
            >
              {seg.label}
              <ExternalLink className="w-3 h-3 inline" />
            </a>
          );
        }
        case 'wikilink': {
          const text = seg.alias ?? (seg.section ? `${seg.target} › ${seg.section}` : seg.target);
          return (
            <button
              key={k}
              type="button"
              onClick={() => onClickWikiLink(seg.target, seg.section)}
              className={`inline-flex items-center gap-1 px-1.5 ${isRuledPaper ? 'py-0 leading-tight' : 'py-0.5'} rounded text-[0.94em] font-medium cursor-pointer hover:opacity-85`}
              style={{ background: theme.accentSoft, color: theme.accent }}
              title={`Ouvrir la note : ${seg.target}${seg.section ? ` (#${seg.section})` : ''}`}
            >
              {!config.hide_markdown_in_reading && '[['}
              {text}
              {!config.hide_markdown_in_reading && ']]'}
            </button>
          );
        }
        case 'cloze': {
          const clozeKey = `${keyPrefix}-${idx}`;
          const isOpen = Boolean(revealedClozes[clozeKey]);
          return (
            <button
              key={`${keyPrefix}-${idx}`}
              type="button"
              onClick={() =>
                setRevealedClozes((prev) => ({ ...prev, [clozeKey]: !prev[clozeKey] }))
              }
              title={isOpen ? 'Cliquer pour masquer' : 'Cliquer pour révéler la réponse'}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 mx-0.5 text-[12.5px] font-medium align-baseline border transition-all cursor-pointer hover:opacity-90"
              style={
                isOpen
                  ? {
                      borderColor: '#10b981',
                      background: 'rgba(16,185,129,0.14)',
                      color: theme.heading,
                    }
                  : {
                      borderColor: 'rgba(217,119,6,0.65)',
                      borderStyle: 'dashed',
                      background: 'rgba(245,158,11,0.14)',
                      color: '#d97706',
                    }
              }
            >
              {isOpen ? (
                <span>{renderInline(seg.children, `${clozeKey}-ans`)}</span>
              ) : (
                <>
                  <Eye className="w-3 h-3 shrink-0 opacity-80" />
                  <span className="tracking-wider">[ ••• ]</span>
                </>
              )}
            </button>
          );
        }
        case 'tag':
          return (
            <button
              key={k}
              type="button"
              onClick={() => onClickTag(seg.tag)}
              className={`inline-flex items-center px-2 ${isRuledPaper ? 'py-0 leading-tight align-baseline' : 'py-0.5'} rounded-full text-[0.84em] font-semibold mx-0.5 cursor-pointer hover:opacity-85`}
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              #{seg.tag}
            </button>
          );
      }
    });

  const renderBlock = (block: MarkdownBlock, keyPrefix: string) => {
    const spacingStyle: React.CSSProperties = isRuledPaper
      ? { marginTop: 0, marginBottom: `${exactLineHeightPx}px`, lineHeight: `${exactLineHeightPx}px` }
      : { marginBottom: `${config.paragraph_spacing_px}px` };

    switch (block.type) {
      case 'heading':
        return null;
      case 'hr':
        return (
          <hr
            key={keyPrefix}
            className="my-5 border-t"
            style={{ borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border }}
          />
        );
      case 'math':
        return <MathBlockView key={keyPrefix} tex={block.tex} theme={theme} />;
      case 'mermaid':
        return <MermaidBlockView key={keyPrefix} code={block.code} theme={theme} />;
      case 'code': {
        const langLc = (block.lang || '').toLowerCase();
        if (langLc === 'plot' || langLc === 'graph') {
          return (
            <React.Suspense key={keyPrefix} fallback={null}>
              <MathPlotBlockView code={block.code} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'plot3d' || langLc === 'surface3d') {
          return (
            <React.Suspense key={keyPrefix} fallback={null}>
              <Plot3DBlockView code={block.code} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'chart' || langLc === 'graphique') {
          return (
            <React.Suspense key={keyPrefix} fallback={null}>
              <DataChartBlockView code={block.code} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'variation' || langLc === 'variations') {
          return (
            <React.Suspense key={keyPrefix} fallback={null}>
              <VariationTableBlockView code={block.code} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'circuit') {
          return (
            <React.Suspense key={keyPrefix} fallback={null}>
              <CircuitDiagramBlockView code={block.code} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'qcm' || langLc === 'quiz') {
          return <QcmBlockView key={keyPrefix} code={block.code} blockKey={keyPrefix} theme={theme} />;
        }
        if (langLc === 'dp' || langLc === 'dossier') {
          return (
            <React.Suspense
              key={keyPrefix}
              fallback={
                <div className="p-3 rounded-xl border text-xs my-2" style={{ borderColor: theme.border, color: theme.muted }}>
                  Chargement du dossier progressif…
                </div>
              }
            >
              <DossierProgressifBlockView code={block.code} blockKey={keyPrefix} theme={theme} />
            </React.Suspense>
          );
        }
        if (langLc === 'occlusion') {
          return (
            <React.Suspense
              key={keyPrefix}
              fallback={
                <div className="p-3 rounded-xl border text-xs my-2" style={{ borderColor: theme.border, color: theme.muted }}>
                  Chargement du schéma Image Occlusion…
                </div>
              }
            >
              <OcclusionBlockView
                code={block.code}
                blockKey={keyPrefix}
                lineIndex={block.lineIndex}
                note={note}
                attachmentUrls={attachmentUrls}
                onLoadAttachmentPreview={onLoadAttachmentPreview}
                onEditOcclusion={onEditOcclusion}
                theme={theme}
              />
            </React.Suspense>
          );
        }
        if (langLc === 'compare' || langLc === 'comparer') {
          return (
            <React.Suspense
              key={keyPrefix}
              fallback={
                <div className="p-3 rounded-xl border text-xs my-2" style={{ borderColor: theme.border, color: theme.muted }}>
                  Chargement du comparateur d&apos;imagerie…
                </div>
              }
            >
              <ImageCompareBlockView
                code={block.code}
                note={note}
                attachmentUrls={attachmentUrls}
                onLoadAttachmentPreview={onLoadAttachmentPreview}
                theme={theme}
              />
            </React.Suspense>
          );
        }
        if (langLc === 'algo' || langLc === 'algorithme') {
          return (
            <React.Suspense
              key={keyPrefix}
              fallback={
                <div className="p-3 rounded-xl border text-xs my-2" style={{ borderColor: theme.border, color: theme.muted }}>
                  Chargement du bloc algorithmique interactif…
                </div>
              }
            >
              <AlgoBlockView
                code={block.code}
                blockKey={keyPrefix}
                theme={theme}
                onChangeCode={
                  !note.is_read_only && !note.is_locked && onUpdateCodeBlock
                    ? (nextCode) => onUpdateCodeBlock(block.lineIndex, nextCode)
                    : undefined
                }
              />
            </React.Suspense>
          );
        }
        const codeLines = block.code.split(/\r?\n/);
        const tokenizedLines = tokenizeCodeBlockLines(codeLines, block.lang);
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border overflow-hidden"
            style={{ ...spacingStyle, background: theme.codeBg, borderColor: theme.border }}
            dir="ltr"
          >
            <div
              className="flex items-center justify-between px-3 py-1.5 text-[11px] border-b"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              <span className="font-mono font-semibold uppercase" style={{ color: theme.heading }}>
                {getCodeLanguageLabel(block.lang)}
              </span>
              <div className="flex items-center gap-2.5">
                {!note.is_read_only && !note.is_locked && onUpdateCodeBlock && (
                  <button
                    type="button"
                    data-open-codemirror-btn="1"
                    onClick={() =>
                      setEditingCodeBlock({
                        lineIndex: block.lineIndex,
                        lang: block.lang || 'text',
                        code: block.code,
                      })
                    }
                    className="inline-flex items-center gap-1 hover:opacity-85 cursor-pointer font-semibold"
                    style={{ color: theme.accent }}
                    title="Éditer ce bloc dans CodeMirror IDE (autocomplétion, parenthèses, commentaires)"
                  >
                    <Code2 className="w-3 h-3" />
                    CodeMirror
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onCopyCode(block.code);
                    setCopiedLine(block.lineIndex);
                    setTimeout(() => setCopiedLine(null), 1400);
                  }}
                  className="inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  <Copy className="w-3 h-3" />
                  {copiedLine === block.lineIndex ? 'Copié' : 'Copier'}
                </button>
              </div>
            </div>
            <pre
              className="p-3 overflow-x-auto text-[13px] leading-relaxed"
              style={{ fontFamily: config.font_code }}
            >
              {codeLines.map((line, li) => (
                <div key={li}>
                  {line.length === 0
                    ? ' '
                    : (tokenizedLines[li] ?? []).map((tok, ti) => {
                        const color =
                          tok.type === 'keyword'
                            ? '#f472b6'
                            : tok.type === 'type'
                              ? '#38bdf8'
                              : tok.type === 'builtin'
                                ? '#facc15'
                                : tok.type === 'meta'
                                  ? '#a78bfa'
                                  : tok.type === 'tag'
                                    ? '#60a5fa'
                                    : tok.type === 'string'
                                      ? '#34d399'
                                      : tok.type === 'number'
                                        ? '#fbbf24'
                                        : tok.type === 'comment'
                                          ? '#64748b'
                                          : theme.text;
                        return (
                          <span
                            key={ti}
                            style={{
                              color,
                              fontStyle: tok.type === 'comment' ? 'italic' : 'normal',
                              fontWeight: tok.type === 'keyword' || tok.type === 'tag' ? 600 : 400,
                            }}
                          >
                            {tok.value}
                          </span>
                        );
                      })}
                </div>
              ))}
            </pre>
          </div>
        );
      }
      case 'blockquote':
        return (
          <blockquote
            key={keyPrefix}
            className="pl-4 pr-3 py-2 border-l-4 rounded-r-lg italic"
            style={{
              ...spacingStyle,
              borderColor: theme.accent,
              background: theme.cardBg,
              color: theme.muted,
            }}
          >
            {block.lines.map((l, idx) => (
              <div key={idx}>{renderInline(l, `${keyPrefix}-q${idx}`)}</div>
            ))}
          </blockquote>
        );
      case 'callout': {
        const calloutMeta: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
          INFO: { color: '#38bdf8', bg: 'rgba(56,189,248,0.10)', icon: <Info className="w-4 h-4 shrink-0" /> },
          NOTE: { color: '#38bdf8', bg: 'rgba(56,189,248,0.10)', icon: <Info className="w-4 h-4 shrink-0" /> },
          TIP: { color: '#10b981', bg: 'rgba(16,185,129,0.10)', icon: <Lightbulb className="w-4 h-4 shrink-0" /> },
          SUCCESS: { color: '#22c55e', bg: 'rgba(34,197,94,0.10)', icon: <CheckCircle2 className="w-4 h-4 shrink-0" /> },
          WARNING: { color: '#f59e0b', bg: 'rgba(245,158,11,0.10)', icon: <AlertTriangle className="w-4 h-4 shrink-0" /> },
          IMPORTANT: { color: '#f59e0b', bg: 'rgba(245,158,11,0.10)', icon: <AlertTriangle className="w-4 h-4 shrink-0" /> },
          DANGER: { color: '#ef4444', bg: 'rgba(239,68,68,0.10)', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
          CAUTION: { color: '#ef4444', bg: 'rgba(239,68,68,0.10)', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
          QUESTION: { color: '#a855f7', bg: 'rgba(168,85,247,0.10)', icon: <HelpCircle className="w-4 h-4 shrink-0" /> },
        };
        const meta = calloutMeta[block.variant] ?? calloutMeta.INFO;
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border border-l-4 p-3.5 space-y-1.5"
            style={{
              ...spacingStyle,
              background: meta.bg,
              borderColor: `${meta.color}40`,
              borderLeftColor: meta.color,
            }}
          >
            <div className="flex items-center gap-2 font-bold text-sm" style={{ color: meta.color }}>
              {meta.icon}
              <span>{block.title}</span>
            </div>
            {block.lines.length > 0 && (
              <div className="text-sm space-y-1" style={{ color: theme.text }}>
                {block.lines.map((l, idx) => (
                  <div key={idx}>{renderInline(l, `${keyPrefix}-co${idx}`)}</div>
                ))}
              </div>
            )}
          </div>
        );
      }
      case 'toggle': {
        const innerBlocks = parseMarkdownBlocks(block.body);
        return (
          <details
            key={keyPrefix}
            className="rounded-xl border px-3.5 py-2.5 group"
            style={{ ...spacingStyle, background: theme.cardBg, borderColor: theme.border }}
          >
            <summary
              className="cursor-pointer font-semibold text-sm flex items-center gap-2 select-none"
              style={{ color: theme.heading }}
            >
              <span style={{ color: theme.accent }}>▸</span>
              <span>{block.summary}</span>
            </summary>
            <div className="mt-2.5 pt-2 border-t text-sm space-y-1" style={{ borderColor: theme.border }}>
              {innerBlocks.length > 0
                ? innerBlocks.map((ib, ibIdx) => renderBlock(ib, `${keyPrefix}-tg-${ibIdx}`))
                : <p className="opacity-70">(Section vide)</p>}
            </div>
          </details>
        );
      }
      case 'toc':
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border p-3.5 space-y-2"
            style={{ ...spacingStyle, background: theme.cardBg, borderColor: theme.border }}
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
              <ListTree className="w-3.5 h-3.5" />
              Sommaire de la note ({tocHeadings.length})
            </div>
            {tocHeadings.length === 0 ? (
              <div className="text-xs opacity-65">Aucun titre (#, ##, ###) dans cette note.</div>
            ) : (
              <ul className="space-y-1 text-xs">
                {tocHeadings.map((th) => (
                  <li key={`${th.id}-${th.lineIndex}`} style={{ paddingLeft: `${(th.level - 1) * 14}px` }}>
                    <button
                      type="button"
                      onClick={() => {
                        document.getElementById(`note-heading-${th.id}`)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:underline cursor-pointer text-left"
                      style={{ color: theme.heading }}
                    >
                      {th.text}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      case 'sticky':
        return (
          <div key={keyPrefix} className="flex flex-wrap gap-4 items-stretch" style={spacingStyle}>
            {block.items.map((item, idx) => (
              <StickyNoteCard
                key={idx}
                color={item.color}
                onCopy={() => onCopyCode(item.text)}
              >
                {item.text
                  ? item.text.split('\n').map((line, li) => (
                      <div key={li}>{renderInline(parseInlineMarkdown(line), `${keyPrefix}-st${idx}-${li}`)}</div>
                    ))
                  : 'Nouvelle note...'}
              </StickyNoteCard>
            ))}
          </div>
        );
      case 'columns':
        return (
          <div
            key={keyPrefix}
            className="grid grid-cols-1 md:grid-cols-2 gap-3"
            style={spacingStyle}
          >
            {block.panes.map((paneMd, pIdx) => {
              const innerBlocks = parseMarkdownBlocks(paneMd);
              return (
                <div
                  key={pIdx}
                  className="rounded-xl border p-3.5 space-y-1.5"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  {innerBlocks.map((ib, ibIdx) =>
                    ib.type === 'heading' ? (
                      <div key={ibIdx} className="font-bold text-sm" style={{ color: theme.heading }}>
                        {renderInline(ib.segments, `${keyPrefix}-c${pIdx}-h${ibIdx}`)}
                      </div>
                    ) : (
                      renderBlock(ib, `${keyPrefix}-c${pIdx}-b${ibIdx}`)
                    ),
                  )}
                </div>
              );
            })}
          </div>
        );
      case 'timeline':
        return (
          <div
            key={keyPrefix}
            className="relative pl-5 space-y-3 border-l-2 ml-2"
            style={{ ...spacingStyle, borderColor: theme.accent }}
          >
            {block.items.map((it, idx) => (
              <div key={idx} className="relative">
                <span
                  className="absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full border-2"
                  style={{ background: theme.editorBg, borderColor: theme.accent }}
                />
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
                  {it.date}
                </div>
                <div className="text-sm font-semibold" style={{ color: theme.heading }}>
                  {it.title}
                </div>
                {it.detail && (
                  <div className="text-xs mt-0.5" style={{ color: theme.muted }}>
                    {it.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      case 'kpi':
        return (
          <div
            key={keyPrefix}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            style={spacingStyle}
          >
            {block.items.map((it, idx) => (
              <div
                key={idx}
                className="rounded-xl border p-3"
                style={{ background: theme.cardBg, borderColor: theme.border }}
              >
                <div className="text-[11px] font-medium truncate" style={{ color: theme.muted }}>
                  {it.label}
                </div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-xl font-extrabold" style={{ color: theme.heading }}>
                    {it.value}
                  </span>
                  {it.delta && (
                    <span
                      className="text-[11px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ background: theme.accentSoft, color: theme.accent }}
                    >
                      {it.delta}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      case 'footnoteDef':
        return (
          <div
            id={`fndef-${block.id}`}
            key={keyPrefix}
            className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg border"
            style={{ marginBottom: '6px', background: theme.cardBg, borderColor: theme.border }}
          >
            <span className="font-mono font-bold shrink-0" style={{ color: theme.accent }}>
              [^{block.id}]
            </span>
            <div className="flex-1">{renderInline(block.segments, `${keyPrefix}-fn`)}</div>
            <button
              type="button"
              onClick={() => document.getElementById(`fnref-${block.id}`)?.scrollIntoView({ behavior: 'smooth' })}
              className="text-[11px] font-bold hover:underline cursor-pointer shrink-0"
              style={{ color: theme.accent }}
              title="Revenir au texte"
            >
              ↩
            </button>
          </div>
        );
      case 'embed': {
        const info = resolveDynamicEmbed(block.url);
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border overflow-hidden"
            style={{ ...spacingStyle, borderColor: theme.border, background: theme.cardBg }}
          >
            <div className="px-3 py-1.5 border-b flex items-center justify-between text-[11px]" style={{ borderColor: theme.border }}>
              <span className="font-semibold" style={{ color: theme.accent }}>🌐 {info.provider}</span>
              <button type="button" onClick={() => openExternalUrl(info.originalUrl).catch(() => {})} className="hover:underline inline-flex items-center gap-1 cursor-pointer opacity-75">
                Ouvrir <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            {info.embedUrl && (
              <iframe
                src={info.embedUrl}
                title={info.provider}
                className="w-full h-64 bg-black/15"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        );
      }
      case 'syncedBlock': {
        const liveText = syncedBlocks[block.blockId]?.content ?? block.fallbackBody;
        const innerBlocks = parseMarkdownBlocks(liveText);
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border-2 p-3 space-y-1.5"
            style={{ ...spacingStyle, borderColor: theme.accent, background: theme.cardBg }}
          >
            <div className="flex items-center justify-between text-[10px] font-bold" style={{ color: theme.accent }}>
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> Bloc synchronisé · {syncedBlocks[block.blockId]?.title || block.title}
              </span>
              <span className="opacity-70 font-mono">#{block.blockId}</span>
            </div>
            {innerBlocks.map((ib, idx) => renderBlock(ib, `${keyPrefix}-sb${idx}`))}
          </div>
        );
      }
      case 'linkedDbView': {
        const db = notionDatabases.find((d) => d.id === block.dbId);
        if (!db) {
          return (
            <div key={keyPrefix} className="p-3 rounded-xl border text-xs opacity-70" style={{ ...spacingStyle, borderColor: theme.border }}>
              Vue liée introuvable (`{block.dbId}`) — ouvrez « Base » pour la créer.
            </div>
          );
        }
        const view = (block.viewId ? db.views.find((v) => v.id === block.viewId) : db.views[0]) ?? db.views[0];
        const rows = queryDbRows(db, view, notionDatabases);
        return (
          <div key={keyPrefix} className="rounded-xl border p-3 space-y-2" style={{ ...spacingStyle, borderColor: theme.border, background: theme.cardBg }}>
            <div className="flex items-center justify-between text-xs font-bold" style={{ color: theme.heading }}>
              <span>{db.icon} {db.name} — {view?.name ?? 'Tableau'}</span>
              <span className="text-[10px] opacity-65">Vue liée Base ({rows.length})</span>
            </div>
            {view && (
              <React.Suspense fallback={null}>
              <DbViewsRenderer
                db={db}
                view={view}
                rows={rows}
                allDbs={notionDatabases}
                theme={theme}
                compact
                onUpdateCell={(rowId, propId, val) => {
                  if (!onSaveDatabases) return;
                  const prop = db.properties.find((p) => p.id === propId);
                  const prevRow = db.rows.find((r) => r.id === rowId);
                  const nextRow = prevRow ? { ...prevRow, cells: { ...prevRow.cells, [propId]: val }, updatedAt: new Date().toISOString().slice(0, 19) } : null;
                  if (!nextRow) return;
                  const { row: autoRow } = applyDbAutomationsOnRowChange(db, prevRow, nextRow);
                  let nextDbs = notionDatabases.map((d) =>
                    d.id === db.id ? { ...d, rows: d.rows.map((r) => (r.id === rowId ? autoRow : r)) } : d,
                  );
                  if (prop?.type === 'relation' && Array.isArray(val)) {
                    nextDbs = syncBidirectionalRelation(nextDbs, db.id, rowId, prop, val.map(String));
                  }
                  void onSaveDatabases(nextDbs);
                }}
                onAddRow={(initialCells) => {
                  if (!onSaveDatabases) return;
                  const firstId = db.properties[0]?.id ?? 'name';
                  const now = new Date().toISOString().slice(0, 19);
                  const newRow = { id: `row_${Date.now().toString(36)}`, cells: { [firstId]: 'Nouvel élément', ...initialCells }, createdAt: now, updatedAt: now };
                  void onSaveDatabases(notionDatabases.map((d) => (d.id === db.id ? { ...d, rows: [...d.rows, newRow] } : d)));
                }}
              />
              </React.Suspense>
            )}
          </div>
        );
      }
      case 'transclusion': {
        const targetLow = block.target.toLowerCase();
        // PDF page transclusion: ![[Document.pdf#page=3]]
        if (targetLow.endsWith('.pdf')) {
          const allPdfAtts = [
            ...note.attachments.map((att) => ({ owner: note, att })),
            ...allNotes.flatMap((n) => n.attachments.map((att) => ({ owner: n, att }))),
          ];
          const hit = allPdfAtts.find(({ att }) => att.kind === 'pdf' && att.name.toLowerCase() === targetLow);
          const pageMatch = block.section?.match(/page=(\d+)/i);
          const pageNum = pageMatch ? Number(pageMatch[1]) : 1;
          const url = hit ? attachmentUrls[hit.att.id] : undefined;
          return (
            <div
              key={keyPrefix}
              className="rounded-xl border-l-4 border p-3 space-y-2"
              style={{ ...spacingStyle, background: theme.cardBg, borderColor: theme.border, borderLeftColor: theme.accent }}
            >
              <div className="flex items-center justify-between text-xs font-bold" style={{ color: theme.accent }}>
                <span>📄 Transclusion PDF : {block.target} (Page {pageNum})</span>
                {hit && !url && (
                  <button type="button" onClick={() => onLoadAttachmentPreview(hit.att)} className="underline cursor-pointer">
                    Charger PDF
                  </button>
                )}
              </div>
              {url ? (
                <iframe src={`${url}#page=${pageNum}`} title={`${block.target}#page=${pageNum}`} className="w-full h-64 rounded border bg-white" style={{ borderColor: theme.border }} />
              ) : (
                <div className="text-[11px] opacity-75">
                  {hit ? 'Cliquez « Charger PDF » pour afficher directement la page intégrée.' : `PDF « ${block.target} » non joint à ce coffre.`}
                </div>
              )}
            </div>
          );
        }

        const resolved = resolveNoteByTitleOrAlias(allNotes, block.target);
        if (!resolved || transclusionDepth >= 3) {
          return (
            <div
              key={keyPrefix}
              className="px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2"
              style={{ ...spacingStyle, background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
            >
              <span>
                Transclusion <code className="font-mono">![[{block.target}{block.section ? `#${block.section}` : ''}]]</code> — {transclusionDepth >= 3 ? 'profondeur max atteinte' : 'cible introuvable'}
              </span>
              <button
                type="button"
                onClick={() => onClickWikiLink(block.target, block.section)}
                className="underline font-semibold cursor-pointer"
                style={{ color: theme.accent }}
              >
                Créer / Ouvrir
              </button>
            </div>
          );
        }
        const slice = resolved.is_locked
          ? '*Note chiffrée AES-256 — déverrouillez la note source pour afficher la transclusion.*'
          : extractNoteSectionMarkdown(resolved.content, block.section) || '*Section introuvable dans la note cible.*';
        return (
          <div
            key={keyPrefix}
            className="rounded-xl border-l-4 border p-3 space-y-2"
            style={{
              ...spacingStyle,
              background: theme.cardBg,
              borderColor: theme.border,
              borderLeftColor: theme.accent,
            }}
          >
            <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: theme.accent }}>
              <span>
                📎 Transclusion : {resolved.title}
                {block.section ? ` # ${block.section}` : ''}
              </span>
              <button
                type="button"
                onClick={() => onClickWikiLink(block.target, block.section)}
                className="hover:underline cursor-pointer"
              >
                Ouvrir source →
              </button>
            </div>
            <NoteMarkdownRenderer
              note={resolved}
              content={slice}
              allNotes={allNotes}
              syncedBlocks={syncedBlocks}
              notionDatabases={notionDatabases}
              theme={theme}
              config={{ ...config, font_size_px: Math.max(12, config.font_size_px - 1) }}
              attachmentUrls={attachmentUrls}
              onToggleTask={onToggleTask}
              onClickWikiLink={onClickWikiLink}
              onClickTag={onClickTag}
              onCopyCode={onCopyCode}
              onLoadAttachmentPreview={onLoadAttachmentPreview}
              onOpenAttachmentOs={onOpenAttachmentOs}
              onRunOcr={onRunOcr}
              onRemoveAttachment={onRemoveAttachment}
              onCropAttachment={onCropAttachment}
              onEditSketch={onEditSketch}
              onRequestUnlock={onRequestUnlock}
              transclusionDepth={transclusionDepth + 1}
            />
          </div>
        );
      }
      case 'image': {
        const attId = block.src.startsWith('attachment:') ? block.src.slice('attachment:'.length) : '';
        const resolvedSrc = attId ? attachmentUrls[attId] || '' : block.src;
        const attObj = attId ? note.attachments.find((a) => a.id === attId) : undefined;
        return (
          <NoteWordImage
            key={keyPrefix}
            meta={block}
            resolvedSrc={resolvedSrc}
            readOnly={note.is_read_only || note.is_locked}
            theme={theme}
            onUpdateLayout={onUpdateImageLayout ? (patch) => onUpdateImageLayout(block.lineIndex, patch) : undefined}
            onRequestLoad={attObj ? () => onLoadAttachmentPreview(attObj) : undefined}
          />
        );
      }
      case 'table': {
        const curSort = tableSortState[block.lineIndex];
        const rawRows = block.rawRows ?? [];
        return (
          <div key={keyPrefix} className="overflow-x-auto rounded-xl border" style={{ ...spacingStyle, borderColor: theme.border }}>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr style={{ background: theme.cardBg }}>
                  {block.headers.map((h, ci) => {
                    const align = block.alignments?.[ci] ?? 'left';
                    const isSorted = curSort?.col === ci;
                    return (
                      <th
                        key={ci}
                        onClick={() => {
                          if (!onSortTableColumn) return;
                          const nextDir = isSorted && curSort.dir === 'asc' ? 'desc' : 'asc';
                          setTableSortState((s) => ({ ...s, [block.lineIndex]: { col: ci, dir: nextDir } }));
                          onSortTableColumn(block.lineIndex, ci, nextDir);
                        }}
                        className={`px-3 py-2 font-semibold border-b ${onSortTableColumn ? 'cursor-pointer hover:opacity-80 select-none' : ''}`}
                        style={{ borderColor: theme.border, color: theme.heading, textAlign: align }}
                        title={onSortTableColumn ? 'Cliquer pour trier cette colonne' : undefined}
                      >
                        <span className="inline-flex items-center gap-1">
                          {renderInline(h, `${keyPrefix}-th${ci}`)}
                          {isSorted && <span className="text-[10px] opacity-75">{curSort.dir === 'asc' ? '↑' : '↓'}</span>}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr key={ri} className="border-t" style={{ borderColor: theme.border }}>
                    {row.map((cell, ci) => {
                      const align = block.alignments?.[ci] ?? 'left';
                      const rawCell = rawRows[ri]?.[ci] ?? '';
                      const evalResult = rawCell ? evaluateTableCellFormula(rawCell, ci, rawRows, ri) : null;
                      return (
                        <td key={ci} className="px-3 py-2" style={{ textAlign: align }}>
                          {evalResult !== null ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-xs"
                              style={{ background: theme.accentSoft, color: theme.accent }}
                              title={`Formule : ${rawCell}`}
                            >
                              {evalResult}
                            </span>
                          ) : (
                            renderInline(cell, `${keyPrefix}-td${ri}-${ci}`)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case 'list': {
        const isLong = block.items.length > 6;
        const isCollapsed = Boolean(collapsedLists[block.lineIndex]);
        const visibleItems = isCollapsed ? block.items.slice(0, 4) : block.items;
        return (
          <div key={keyPrefix} style={spacingStyle}>
            <ul className={isRuledPaper ? '' : 'space-y-1.5'}>
              {visibleItems.map((it, idx) => (
                <li
                  key={it.lineIndex}
                  className="flex items-start gap-2.5"
                  style={{
                    paddingLeft: `${it.indent * 20}px`,
                    ...(isRuledPaper
                      ? { minHeight: `${exactLineHeightPx}px`, lineHeight: `${exactLineHeightPx}px` }
                      : {}),
                  }}
                >
                  {it.checked !== null ? (
                    <span
                      className="inline-flex items-center shrink-0"
                      style={{ height: isRuledPaper ? `${exactLineHeightPx}px` : '1.45em' }}
                    >
                      <input
                        type="checkbox"
                        checked={it.checked}
                        disabled={note.is_read_only}
                        onChange={() => onToggleTask(it.lineIndex)}
                        className="w-4 h-4 m-0 rounded accent-rose-500 cursor-pointer shrink-0"
                      />
                    </span>
                  ) : it.ordered ? (
                    <span
                      className="text-xs font-mono w-5 text-right shrink-0 inline-flex items-center justify-end"
                      style={{
                        color: theme.accent,
                        height: isRuledPaper ? `${exactLineHeightPx}px` : '1.45em',
                      }}
                    >
                      {idx + 1}.
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center shrink-0"
                      style={{ height: isRuledPaper ? `${exactLineHeightPx}px` : '1.45em' }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: theme.accent }} />
                    </span>
                  )}
                  <span className={`min-w-0 flex-1 ${it.checked ? 'line-through opacity-55' : ''}`}>
                    {renderInline(it.segments, `${keyPrefix}-li${idx}`)}
                  </span>
                </li>
              ))}
            </ul>
            {isLong && (
              <button
                type="button"
                onClick={() =>
                  setCollapsedLists((prev) => ({
                    ...prev,
                    [block.lineIndex]: !prev[block.lineIndex],
                  }))
                }
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:opacity-80"
                style={{ color: theme.accent }}
              >
                <ListCollapse className="w-3.5 h-3.5" />
                {isCollapsed
                  ? `Afficher toute la liste (${block.items.length} éléments)`
                  : 'Replier la liste longue'}
              </button>
            )}
          </div>
        );
      }
      case 'flashcard': {
        const isShown = Boolean(revealedFlashcards[block.lineIndex]);
        return (
          <div
            key={keyPrefix}
            className="rounded-lg border px-3.5 py-2.5 my-2 shadow-xs"
            style={{
              ...spacingStyle,
              background: theme.cardBg,
              borderColor: theme.border,
              color: theme.text,
            }}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <span
                  className="inline-flex items-center gap-1 shrink-0 mt-0.5 px-1.5 py-0.5 rounded border text-[9.5px] font-semibold uppercase tracking-wide"
                  style={{
                    background: theme.accentSoft,
                    borderColor: `${theme.accent}44`,
                    color: theme.accent,
                  }}
                >
                  <Brain className="w-2.5 h-2.5" />
                  Flashcard
                </span>
                <div
                  className="text-[13.5px] font-medium leading-relaxed min-w-0"
                  style={{ color: theme.heading }}
                >
                  {renderInline(block.question, `${keyPrefix}-fc-q`)}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRevealedFlashcards((prev) => ({
                    ...prev,
                    [block.lineIndex]: !prev[block.lineIndex],
                  }))
                }
                className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer hover:opacity-90"
                style={
                  isShown
                    ? {
                        borderColor: '#10b981',
                        background: 'rgba(16,185,129,0.14)',
                        color: '#10b981',
                      }
                    : {
                        borderColor: theme.border,
                        background: theme.appBg,
                        color: theme.heading,
                      }
                }
              >
                <Eye className="w-3 h-3" />
                {isShown ? 'Masquer' : 'Voir la réponse'}
              </button>
            </div>
            {isShown && (
              <div
                className="mt-2 pt-2 border-t flex items-baseline gap-2 text-[13.5px]"
                style={{ borderColor: theme.border }}
              >
                <span
                  className="text-[10.5px] font-semibold uppercase tracking-wider shrink-0"
                  style={{ color: '#10b981' }}
                >
                  Réponse :
                </span>
                <div className="leading-relaxed" style={{ color: theme.heading }}>
                  {renderInline(block.answer, `${keyPrefix}-fc-a`)}
                </div>
              </div>
            )}
          </div>
        );
      }
      case 'paragraph':
        return (
          <p key={keyPrefix} className="whitespace-pre-wrap" style={spacingStyle}>
            {renderInline(block.segments, `${keyPrefix}-p`)}
          </p>
        );
      case 'spacer':
        return (
          <div
            key={keyPrefix}
            aria-hidden="true"
            style={{ height: `${Math.max(1, block.lines) * exactLineHeightPx}px` }}
          />
        );
    }
  };

  const renderSectionsBlockList = (secList: typeof sections, keyScope: string) =>
    secList.map((sec, sIdx) => {
      const h = sec.heading;
      const isCollapsed = h ? Boolean(collapsedSections[h.lineIndex]) : false;
      const headingSize =
        h?.level === 1
          ? 'text-[1.75em] border-b pb-2'
          : h?.level === 2
            ? 'text-[1.38em]'
            : h?.level === 3
              ? 'text-[1.16em]'
              : 'text-[1.03em]';

      return (
        <div key={`${keyScope}-${sIdx}`} className={isRuledPaper ? '' : 'mb-2'}>
          {h &&
            (() => {
              const headingNode = (
                <div
                  id={`note-heading-${h.id}`}
                  className={`group flex items-center gap-1.5 font-bold ${isRuledPaper ? 'pt-2 pb-1' : 'mt-4 mb-2'} ${headingSize}`}
                  style={{
                    fontFamily: config.font_heading,
                    color: hasStyledPaper ? paperCss.color : theme.heading,
                    borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSections((p) => ({
                        ...p,
                        [h.lineIndex]: !p[h.lineIndex],
                      }))
                    }
                    className="opacity-45 group-hover:opacity-100 cursor-pointer shrink-0"
                    title={isCollapsed ? 'Déplier la section' : 'Plier la section'}
                    style={{ color: theme.accent }}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {!config.hide_markdown_in_reading && (
                    <span className="font-mono text-xs" style={{ color: theme.muted }}>
                      {'#'.repeat(h.level)}
                    </span>
                  )}
                  <span>{renderInline(h.segments, `${keyScope}-h-${sIdx}`)}</span>
                  {isCollapsed && sec.blocks.length > 0 && (
                    <span
                      className="ml-2 text-xs px-2 py-0.5 rounded-full font-normal"
                      style={{ background: theme.cardBg, color: theme.muted }}
                    >
                      {sec.blocks.length} bloc(s) masqué(s)
                    </span>
                  )}
                </div>
              );
              return isRuledPaper ? (
                <RuledGridSnapBlock stepPx={exactLineHeightPx} enabled={isRuledPaper}>
                  {headingNode}
                </RuledGridSnapBlock>
              ) : (
                headingNode
              );
            })()}
          {!isCollapsed &&
            (() => {
              const rendered: React.ReactNode[] = [];
              for (let bIdx = 0; bIdx < sec.blocks.length; bIdx++) {
                const cur = sec.blocks[bIdx];
                if (cur.type === 'sticky') {
                  const mergedItems: StickyNoteItem[] = [...cur.items];
                  while (
                    bIdx + 1 < sec.blocks.length &&
                    sec.blocks[bIdx + 1].type === 'sticky'
                  ) {
                    bIdx += 1;
                    const nxt = sec.blocks[bIdx] as Extract<MarkdownBlock, { type: 'sticky' }>;
                    mergedItems.push(...nxt.items);
                  }
                  const node = renderBlock(
                    { type: 'sticky', items: mergedItems, lineIndex: cur.lineIndex },
                    `${keyScope}-sec-${sIdx}-blk-${bIdx}`,
                  );
                  rendered.push(
                    isRuledPaper ? (
                      <RuledGridSnapBlock
                        key={`${keyScope}-snap-st-${bIdx}`}
                        stepPx={exactLineHeightPx}
                        enabled={isRuledPaper}
                        opaqueBg={paperCss.backgroundColor}
                      >
                        {node}
                      </RuledGridSnapBlock>
                    ) : (
                      node
                    ),
                  );
                } else {
                  const node = renderBlock(cur, `${keyScope}-sec-${sIdx}-blk-${bIdx}`);
                  rendered.push(
                    isRuledPaper ? (
                      <RuledGridSnapBlock
                        key={`${keyScope}-snap-${bIdx}`}
                        stepPx={exactLineHeightPx}
                        enabled={isRuledPaper}
                        opaqueBg={
                          cur.type !== 'paragraph' && cur.type !== 'list'
                            ? paperCss.backgroundColor
                            : undefined
                        }
                      >
                        {node}
                      </RuledGridSnapBlock>
                    ) : (
                      node
                    ),
                  );
                }
              }
              return rendered;
            })()}
        </div>
      );
    });

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={layoutMode === 'paged' ? 'w-full px-1.5 sm:px-2 py-2.5 space-y-4' : 'w-full px-5 py-5'}
      style={{
        maxWidth: '100%',
        fontFamily: effectiveFontFamily,
        fontSize: `${effectiveFontSizePx}px`,
        lineHeight: isRuledPaper ? `${exactLineHeightPx}px` : config.line_height,
        color: hasStyledPaper ? paperCss.color : theme.text,
        ...(layoutMode !== 'paged' && hasStyledPaper
          ? {
              backgroundColor: paperCss.backgroundColor,
              backgroundImage: paperCss.backgroundImage,
              backgroundSize: paperCss.backgroundSize,
              backgroundPosition: `0 ${exactLineHeightPx}px`,
              paddingTop: `${exactLineHeightPx}px`,
              paddingLeft: `${leftPaperPadPx}px`,
              borderRadius: '14px',
              boxShadow: 'inset 0 0 0 1px rgba(148,163,184,0.16)',
            }
          : {}),
      }}
    >
      {effectiveCover !== 'none' && (
        <NotebookCoverCard
          coverId={effectiveCover}
          title={note.title}
          subtitle={pageDir.coverSub}
          fontFamily={effectiveFontFamily}
          maxWidthPx={
            layoutMode === 'paged'
              ? pageFormat === 'a5_notebook' || pageFormat === 'bristol_a5'
                ? formatSpec.widthPx
                : 2400
              : 2400
          }
        />
      )}
      {layoutMode === 'paged' ? (
        <div data-notes-paged-container="1" className="flex flex-col items-center gap-5 w-full">
          {pagedSectionsList.map((pgSections, pIdx) => (
            <React.Fragment key={`page-${pIdx}`}>
              <article
                data-note-page-sheet={pIdx + 1}
                className="w-full rounded-xl border shadow-xl flex flex-col relative overflow-hidden"
                style={{
                  maxWidth:
                    pageFormat === 'a5_notebook' || pageFormat === 'bristol_a5'
                      ? `${formatSpec.widthPx}px`
                      : '100%',
                  minHeight: `${formatSpec.heightPx}px`,
                  backgroundColor: paperCss.backgroundColor,
                  borderColor: hasStyledPaper ? paperCss.ruleHex : theme.border,
                  color: paperCss.color,
                }}
              >
                {/* Page Header Strip */}
                <div
                  className="px-5 py-2 border-b flex items-center justify-between text-[10.5px] shrink-0"
                  style={{ borderColor: paperCss.ruleHex, color: paperCss.isLightPaper ? 'rgba(30,41,59,0.65)' : theme.muted }}
                >
                  <span className="font-semibold truncate">{note.title || 'Sans titre'}</span>
                  <span>
                    {formatSpec.shortLabel} · {templateSpec.label}
                  </span>
                </div>

                {paperTemplate === 'medical_soap' && (
                  <div className="px-5 py-1.5 border-b text-[10px] font-bold tracking-wide" style={{ borderColor: paperCss.marginHex, paddingLeft: `${leftPaperPadPx}px`, color: paperCss.color }}>
                    OBSERVATION CLINIQUE — S (Subjectif) · O (Objectif) · A (Analyse) · P (Plan)
                  </div>
                )}

                <div
                  className="flex-1 pr-5"
                  style={{
                    paddingLeft: `${leftPaperPadPx}px`,
                    paddingTop: `${exactLineHeightPx}px`,
                    paddingBottom: `${exactLineHeightPx}px`,
                    lineHeight: isRuledPaper ? `${exactLineHeightPx}px` : config.line_height,
                    backgroundImage: paperCss.backgroundImage,
                    backgroundSize: paperCss.backgroundSize,
                    backgroundPosition: `0 ${exactLineHeightPx}px`,
                  }}
                >
                  {renderSectionsBlockList(pgSections, `pg-${pIdx}`)}
                </div>

                {/* Page Footer Number */}
                <div
                  className="px-6 py-2 border-t flex items-center justify-between text-[10.5px] shrink-0"
                  style={{ borderColor: paperCss.ruleHex, color: paperCss.isLightPaper ? 'rgba(30,41,59,0.65)' : theme.muted }}
                >
                  <span>Note-Book</span>
                  <span className="font-mono font-semibold">
                    Page {pIdx + 1} / {pagedSectionsList.length}
                  </span>
                </div>
              </article>

              {onInsertPageBreak && !note.is_read_only && pIdx === pagedSectionsList.length - 1 && (
                <button
                  type="button"
                  onClick={onInsertPageBreak}
                  className="px-3.5 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer hover:opacity-90"
                  style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
                >
                  + Ajouter Page {pagedSectionsList.length + 1}
                </button>
              )}
            </React.Fragment>
          ))}
        </div>
      ) : (
        renderSectionsBlockList(sections, 'cont')
      )}

      {/* Rich Web Link Previews */}
      {note.link_previews.length > 0 && (
        <div className="mt-6 pt-4 border-t space-y-2.5" style={{ borderColor: theme.border }}>
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: theme.muted }}>
            Aperçus Web
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {note.link_previews.map((lp: NoteLinkPreview) => (
              <button
                key={lp.url}
                type="button"
                onClick={() => openExternalUrl(lp.url).catch(() => {})}
                className="flex items-start gap-3 p-3 rounded-xl border text-left hover:opacity-90 cursor-pointer"
                style={{ background: theme.cardBg, borderColor: theme.border }}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-medium truncate" style={{ color: theme.accent }}>
                    {lp.domain}
                  </div>
                  <div className="text-sm font-semibold truncate" style={{ color: theme.heading }}>
                    {lp.title}
                  </div>
                  {lp.description && (
                    <div className="text-xs line-clamp-2 mt-0.5" style={{ color: theme.muted }}>
                      {lp.description}
                    </div>
                  )}
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 mt-1" style={{ color: theme.muted }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Non-inline Attachments (PDF / Videos / Files not already embedded in page) */}
      {(() => {
        const externalAtts = note.attachments.filter((att) => !content.includes(`attachment:${att.id}`));
        if (externalAtts.length === 0) return null;
        return (
        <div className="mt-6 pt-4 border-t space-y-3" style={{ borderColor: theme.border }}>
          <div className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: theme.muted }}>
            <Paperclip className="w-3.5 h-3.5" />
            Pièces jointes & médias ({externalAtts.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {externalAtts.map((att) => {
              const dataUrl = attachmentUrls[att.id];
              const isVisual = att.kind === 'image' || att.kind === 'sketch';
              return (
                <div
                  key={att.id}
                  className="rounded-xl border p-3 flex flex-col gap-2"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {att.kind === 'video' ? (
                        <Film className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                      ) : (
                        <FileText className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                      )}
                      <span className="text-xs font-semibold truncate" style={{ color: theme.heading }}>
                        {att.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {att.kind === 'sketch' && (
                        <button
                          type="button"
                          onClick={() => onEditSketch(att)}
                          className="p-1 rounded hover:opacity-80 cursor-pointer"
                          title="Modifier le croquis"
                          style={{ color: theme.accent }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isVisual && (
                        <button
                          type="button"
                          onClick={() => onCropAttachment(att)}
                          className="p-1 rounded hover:opacity-80 cursor-pointer"
                          title="Recadrer / Redimensionner"
                          style={{ color: theme.muted }}
                        >
                          <Crop className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(isVisual || att.kind === 'pdf') && (
                        <button
                          type="button"
                          onClick={() => onRunOcr(att)}
                          className="p-1 rounded hover:opacity-80 cursor-pointer"
                          title="Extraire le texte OCR (indexation recherche)"
                          style={{ color: theme.muted }}
                        >
                          <ScanText className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenAttachmentOs(att)}
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        title="Ouvrir dans l'application système"
                        style={{ color: theme.muted }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      {!note.is_read_only && (
                        <button
                          type="button"
                          onClick={() => onRemoveAttachment(att)}
                          className="p-1 rounded hover:text-rose-400 cursor-pointer"
                          title="Supprimer"
                          style={{ color: theme.muted }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isVisual && dataUrl && (
                    <img
                      src={dataUrl}
                      alt={att.name}
                      className="max-h-60 w-full object-contain rounded-lg border"
                      style={{ borderColor: theme.border, background: theme.editorBg }}
                    />
                  )}
                  {att.kind === 'video' && dataUrl && (
                    <video src={dataUrl} controls className="max-h-56 w-full rounded-lg bg-black" />
                  )}
                  {att.kind === 'pdf' && dataUrl && (
                    <iframe
                      src={dataUrl}
                      title={att.name}
                      className="w-full h-56 rounded-lg border bg-white"
                      style={{ borderColor: theme.border }}
                    />
                  )}
                  {!dataUrl && (att.kind === 'image' || att.kind === 'sketch' || att.kind === 'video' || att.kind === 'pdf') && (
                    <button
                      type="button"
                      onClick={() => onLoadAttachmentPreview(att)}
                      className="text-xs px-3 py-1.5 rounded-lg border cursor-pointer hover:opacity-85"
                      style={{ borderColor: theme.border, color: theme.accent }}
                    >
                      Charger l’aperçu intégré ({Math.max(1, Math.round(att.size_bytes / 1024))} Ko)
                    </button>
                  )}

                  {att.ocr_text && (
                    <details className="text-[11px]" style={{ color: theme.muted }}>
                      <summary className="cursor-pointer font-medium" style={{ color: theme.accent }}>
                        Texte OCR indexé ({att.ocr_text.length} car.)
                      </summary>
                      <pre className="mt-1 whitespace-pre-wrap p-2 rounded max-h-28 overflow-y-auto" style={{ background: theme.editorBg, color: theme.text }}>
                        {att.ocr_text}
                      </pre>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        );
      })()}
      {editingCodeBlock && onUpdateCodeBlock && (
        <React.Suspense fallback={null}>
          <CodeBlockEditorModal
            theme={theme}
            initialLang={editingCodeBlock.lang}
            initialCode={editingCodeBlock.code}
            mode="edit"
            onSave={(nextCode, nextLang) =>
              onUpdateCodeBlock(editingCodeBlock.lineIndex, nextCode, nextLang)
            }
            onClose={() => setEditingCodeBlock(null)}
          />
        </React.Suspense>
      )}
    </div>
  );
});

import React, { useEffect, useState } from 'react';
import {
  CopyPlus,
  Download,
  Eraser,
  FilePlus2,
  Highlighter,
  LassoSelect,
  Layers,
  Minus,
  Pen,
  Plus,
  Redo2,
  Save,
  Shapes,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { drawInkElementOnCanvas, INK_ELEMENTS_LIBRARY } from '../utils/elementsLibraryEngine';
import { drawPaperTemplateOnCanvas } from '../utils/handwritingEngine';
import { renderInkStrokeOnCanvas } from '../utils/inkEngine';
import {
  createBlankInkPage,
  createDefaultInkNotebook,
  getPageFormatSpec,
  getPaperSurfaceCss,
  PAGE_FORMATS_CATALOG,
  PAPER_TEMPLATES_CATALOG,
  PAPER_TINTS_CATALOG,
  type InkNotebookDocument,
  type InkNotebookPage,
  type InkToolKind,
  type PageFormatId,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import { buildMultiPagePdfFromJpegs } from '../utils/pdfExportBuilder';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { InkCanvasSurface } from './InkCanvasSurface';

const INK_NOTEBOOKS_STORAGE_KEY = 'notebook_ink_documents_v1';

interface InkNotebookModalProps {
  theme: NotesThemePreset;
  activeNoteWritable: boolean;
  initialFormat?: PageFormatId;
  initialTemplate?: PaperTemplateId;
  initialTint?: PaperTintId;
  onSavePagesToNote: (pages: Array<{ name: string; dataUrl: string }>) => Promise<void>;
  onClose: () => void;
}

const INK_COLORS = ['#111827', '#ef4444', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#06b6d4', '#f8fafc'];

function loadSavedNotebook(
  defaultFormat: PageFormatId,
  defaultTemplate: PaperTemplateId,
  defaultTint: PaperTintId,
): InkNotebookDocument {
  try {
    const raw = localStorage.getItem(INK_NOTEBOOKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as InkNotebookDocument;
      if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const doc = createDefaultInkNotebook('Cahier Manuscrit Note-Book');
  doc.formatId = defaultFormat;
  doc.pages[0] = createBlankInkPage(defaultTemplate === 'blank' ? 'seyes' : defaultTemplate, defaultTint, 'Page 1');
  return doc;
}

async function renderInkPageToCanvasBlob(
  pg: InkNotebookPage,
  formatId: PageFormatId,
  theme: NotesThemePreset,
  mime: 'image/jpeg' | 'image/png',
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  const fmt = getPageFormatSpec(formatId);
  const cvs = document.createElement('canvas');
  cvs.width = fmt.widthPx;
  cvs.height = fmt.heightPx;
  const ctx = cvs.getContext('2d')!;
  const bg = drawPaperTemplateOnCanvas(ctx, fmt.widthPx, fmt.heightPx, pg.templateId, pg.tintId, theme);
  for (const el of pg.elements) drawInkElementOnCanvas(ctx, el);
  for (const st of pg.strokes) renderInkStrokeOnCanvas(ctx, st, bg);
  for (const t of pg.texts) {
    ctx.save();
    ctx.fillStyle = t.color;
    ctx.font = `600 ${t.fontSize}px sans-serif`;
    t.text.split('\n').forEach((ln, li) => ctx.fillText(ln, t.x, t.y + li * (t.fontSize + 4)));
    ctx.restore();
  }
  const dataUrl = cvs.toDataURL(mime, 0.92);
  const blob = await new Promise<Blob>((resolve, reject) => {
    cvs.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export error'))), mime, 0.92);
  });
  return { blob, dataUrl, width: fmt.widthPx, height: fmt.heightPx };
}

export const InkNotebookModal: React.FC<InkNotebookModalProps> = ({
  theme,
  activeNoteWritable,
  initialFormat = 'a4_portrait',
  initialTemplate = 'seyes',
  initialTint = 'cream',
  onSavePagesToNote,
  onClose,
}) => {
  const [doc, setDoc] = useState<InkNotebookDocument>(() =>
    loadSavedNotebook(initialFormat, initialTemplate, initialTint),
  );
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [tool, setTool] = useState<InkToolKind>('pen');
  const [color, setColor] = useState('#2563eb');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [straightLineMode, setStraightLineMode] = useState(false);
  const [activeElementId, setActiveElementId] = useState(INK_ELEMENTS_LIBRARY[0].id);
  const [zoom, setZoom] = useState(0.85);
  const [undoStack, setUndoStack] = useState<InkNotebookDocument[]>([]);
  const [redoStack, setRedoStack] = useState<InkNotebookDocument[]>([]);
  const [showTemplateBar, setShowTemplateBar] = useState(false);
  const [showElementsBar, setShowElementsBar] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(INK_NOTEBOOKS_STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // ignore storage quota
    }
  }, [doc]);

  const safeIdx = Math.min(activePageIdx, Math.max(0, doc.pages.length - 1));
  const currentPage = doc.pages[safeIdx];
  const formatSpec = getPageFormatSpec(doc.formatId);

  const commitDocMutation = (updater: (prev: InkNotebookDocument) => InkNotebookDocument) => {
    setDoc((prev) => {
      setUndoStack((u) => [...u.slice(-24), prev]);
      setRedoStack([]);
      const next = updater(prev);
      return { ...next, updatedAt: new Date().toISOString() };
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevDoc = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, doc]);
    setUndoStack((u) => u.slice(0, -1));
    setDoc(prevDoc);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nxt = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, doc]);
    setRedoStack((r) => r.slice(0, -1));
    setDoc(nxt);
  };

  const addNewPage = (tplId?: PaperTemplateId) => {
    const newPg = createBlankInkPage(
      tplId ?? currentPage.templateId,
      currentPage.tintId,
      `Page ${doc.pages.length + 1}`,
    );
    commitDocMutation((prev) => ({
      ...prev,
      pages: [...prev.pages.slice(0, safeIdx + 1), newPg, ...prev.pages.slice(safeIdx + 1)],
    }));
    setActivePageIdx(safeIdx + 1);
  };

  const duplicateCurrentPage = () => {
    const cloned: InkNotebookPage = {
      ...currentPage,
      id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${currentPage.title || `Page ${safeIdx + 1}`} (copie)`,
      strokes: currentPage.strokes.map((s) => ({ ...s, id: `${s.id}_c` })),
      texts: currentPage.texts.map((t) => ({ ...t, id: `${t.id}_c` })),
      elements: currentPage.elements.map((e) => ({ ...e, id: `${e.id}_c` })),
    };
    commitDocMutation((prev) => ({
      ...prev,
      pages: [...prev.pages.slice(0, safeIdx + 1), cloned, ...prev.pages.slice(safeIdx + 1)],
    }));
    setActivePageIdx(safeIdx + 1);
  };

  const deletePageAt = (idx: number) => {
    if (doc.pages.length <= 1) return;
    commitDocMutation((prev) => ({
      ...prev,
      pages: prev.pages.filter((_, i) => i !== idx),
    }));
    setActivePageIdx((cur) => Math.max(0, cur >= idx ? cur - 1 : cur));
  };

  const handleExportPdf = async () => {
    setBusyMsg('Génération du PDF multi-pages...');
    try {
      const renderedPages = [];
      for (const pg of doc.pages) {
        const res = await renderInkPageToCanvasBlob(pg, doc.formatId, theme, 'image/jpeg');
        const arrBuf = await res.blob.arrayBuffer();
        renderedPages.push({
          jpegBytes: new Uint8Array(arrBuf),
          widthPt: (formatSpec.widthMm / 25.4) * 72,
          heightPt: (formatSpec.heightMm / 25.4) * 72,
          pixelWidth: res.width,
          pixelHeight: res.height,
        });
      }
      const pdfBytes = buildMultiPagePdfFromJpegs(renderedPages);
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(doc.title || 'cahier').replace(/[^a-z0-9_-]+/gi, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setBusyMsg(`PDF exporté (${doc.pages.length} page(s)) ✓`);
      window.setTimeout(() => setBusyMsg(null), 2400);
    } catch (e) {
      setBusyMsg(String(e));
    }
  };

  const handleSaveIntoActiveNote = async () => {
    if (!activeNoteWritable) return;
    setBusyMsg('Insertion des pages dans la note...');
    try {
      const imgs: Array<{ name: string; dataUrl: string }> = [];
      for (let i = 0; i < doc.pages.length; i += 1) {
        const res = await renderInkPageToCanvasBlob(doc.pages[i], doc.formatId, theme, 'image/png');
        imgs.push({ name: `cahier_page_${i + 1}.png`, dataUrl: res.dataUrl });
      }
      await onSavePagesToNote(imgs);
      onClose();
    } catch (e) {
      setBusyMsg(String(e));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5">
      <div
        data-ink-notebook-modal="1"
        className="w-full max-w-[97vw] h-[94vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Top Toolbar */}
        <div
          className="px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2">
            <Pen className="w-4 h-4" style={{ color: theme.accent }} />
            <input
              type="text"
              value={doc.title}
              onChange={(e) => commitDocMutation((prev) => ({ ...prev, title: e.target.value }))}
              className="font-bold text-sm bg-transparent border-b border-transparent focus:border-current outline-none w-44"
              style={{ color: theme.heading }}
            />
            <span className="text-[11px] opacity-70 font-mono">
              {safeIdx + 1} / {doc.pages.length}
            </span>
          </div>

          {/* Drawing Tools */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl border p-1" style={{ background: theme.appBg, borderColor: theme.border }}>
            {(
              [
                { id: 'pen' as InkToolKind, icon: Pen, label: 'Stylo' },
                { id: 'highlighter' as InkToolKind, icon: Highlighter, label: 'Surligneur' },
                { id: 'eraser' as InkToolKind, icon: Eraser, label: 'Gomme' },
                { id: 'lasso' as InkToolKind, icon: LassoSelect, label: 'Lasso' },
                { id: 'text' as InkToolKind, icon: Type, label: 'Texte' },
                { id: 'element' as InkToolKind, icon: Shapes, label: 'Éléments' },
              ]
            ).map((t) => {
              const Icon = t.icon;
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={() => {
                    setTool(t.id);
                    if (t.id === 'element') setShowElementsBar((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  style={{
                    background: active ? theme.accentSoft : 'transparent',
                    color: active ? theme.accent : theme.text,
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{t.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setStraightLineMode((v) => !v)}
              title="Tracer des traits droits précis"
              className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
              style={{
                borderColor: straightLineMode ? theme.accent : theme.border,
                background: straightLineMode ? theme.accentSoft : 'transparent',
                color: straightLineMode ? theme.accent : theme.muted,
              }}
            >
              <Minus className="w-3 h-3 inline mr-0.5" /> Règle
            </button>
          </div>

          {/* Colors & Width */}
          <div className="flex items-center gap-1.5">
            {INK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="w-4 h-4 rounded-full border cursor-pointer"
                style={{
                  background: c,
                  borderColor: color === c ? '#fff' : theme.border,
                  transform: color === c ? 'scale(1.25)' : undefined,
                }}
              />
            ))}
            <select
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="px-1.5 py-0.5 rounded border text-[11px] bg-transparent outline-none"
              style={{ borderColor: theme.border }}
              title="Épaisseur"
            >
              {[1, 2, 3, 5, 8, 12].map((w) => (
                <option key={w} value={w}>{w}px</option>
              ))}
            </select>
          </div>

          {/* Page Style, Actions & Export */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowTemplateBar((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
              style={{ borderColor: showTemplateBar ? theme.accent : theme.border, background: showTemplateBar ? theme.accentSoft : theme.appBg, color: theme.accent }}
            >
              <Layers className="w-3.5 h-3.5" /> Type de page
            </button>
            <button type="button" onClick={handleUndo} disabled={undoStack.length === 0} className="p-1.5 rounded border disabled:opacity-40 cursor-pointer" style={{ borderColor: theme.border }} title="Annuler"><Undo2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={handleRedo} disabled={redoStack.length === 0} className="p-1.5 rounded border disabled:opacity-40 cursor-pointer" style={{ borderColor: theme.border }} title="Rétablir"><Redo2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))} className="p-1 rounded border cursor-pointer" style={{ borderColor: theme.border }}><ZoomOut className="w-3.5 h-3.5" /></button>
            <span className="font-mono text-[11px] w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(1.8, Math.round((z + 0.1) * 100) / 100))} className="p-1 rounded border cursor-pointer" style={{ borderColor: theme.border }}><ZoomIn className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer" style={{ borderColor: theme.border, background: theme.appBg }}>
              <Download className="w-3.5 h-3.5" style={{ color: theme.accent }} /> PDF
            </button>
            {activeNoteWritable && (
              <button
                type="button"
                onClick={() => void handleSaveIntoActiveNote()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                <Save className="w-3.5 h-3.5" /> Insérer dans la note
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        </div>

        {/* Collapsible Template & Format Bar */}
        {showTemplateBar && (
          <div className="px-4 py-2.5 border-b flex flex-wrap items-center gap-3 shrink-0" style={{ background: theme.appBg, borderColor: theme.border }}>
            <label className="flex items-center gap-1.5">
              <span className="font-semibold" style={{ color: theme.muted }}>Format :</span>
              <select
                value={doc.formatId}
                onChange={(e) => commitDocMutation((prev) => ({ ...prev, formatId: e.target.value as PageFormatId }))}
                className="px-2 py-1 rounded border outline-none"
                style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
              >
                {PAGE_FORMATS_CATALOG.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5">
              <span className="font-semibold" style={{ color: theme.muted }}>Papier (cette page) :</span>
              <select
                value={currentPage.templateId}
                onChange={(e) =>
                  commitDocMutation((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p, i) => (i === safeIdx ? { ...p, templateId: e.target.value as PaperTemplateId } : p)),
                  }))
                }
                className="px-2 py-1 rounded border outline-none"
                style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
              >
                {PAPER_TEMPLATES_CATALOG.map((t) => (
                  <option key={t.id} value={t.id}>{t.category} — {t.label}</option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold" style={{ color: theme.muted }}>Teinte :</span>
              {PAPER_TINTS_CATALOG.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  title={pt.label}
                  onClick={() =>
                    commitDocMutation((prev) => ({
                      ...prev,
                      pages: prev.pages.map((p, i) => (i === safeIdx ? { ...p, tintId: pt.id } : p)),
                    }))
                  }
                  className="w-5 h-5 rounded-full border-2 cursor-pointer"
                  style={{
                    background: pt.bgHex ?? theme.editorBg,
                    borderColor: currentPage.tintId === pt.id ? theme.accent : theme.border,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {showElementsBar && (
          <div className="px-4 py-2 border-b flex flex-wrap items-center gap-1.5 shrink-0" style={{ background: theme.appBg, borderColor: theme.border }}>
            <span className="text-[11px] font-bold mr-1" style={{ color: theme.heading }}>Tampon actif (cliquer sur la feuille) :</span>
            {INK_ELEMENTS_LIBRARY.map((el) => (
              <button
                key={el.id}
                type="button"
                onClick={() => {
                  setTool('element');
                  setActiveElementId(el.id);
                }}
                className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: activeElementId === el.id ? theme.accent : theme.border,
                  background: activeElementId === el.id ? theme.accentSoft : theme.cardBg,
                  color: activeElementId === el.id ? theme.accent : theme.text,
                }}
              >
                {el.label}
              </button>
            ))}
          </div>
        )}

        {busyMsg && (
          <div className="px-4 py-1 text-[11px] font-semibold" style={{ background: theme.accentSoft, color: theme.accent }}>
            {busyMsg}
          </div>
        )}

        {/* Main Split: Page Thumbnails Rail + Interactive Page Sheet */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="w-44 border-r p-2.5 overflow-y-auto space-y-2 shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
            <button
              type="button"
              onClick={() => addNewPage()}
              className="w-full py-1.5 rounded-xl text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              style={{ background: theme.accent }}
            >
              <Plus className="w-3.5 h-3.5" /> Nouvelle page
            </button>

            {doc.pages.map((pg, idx) => {
              const active = idx === safeIdx;
              const surf = getPaperSurfaceCss(pg.templateId, pg.tintId, theme);
              return (
                <div
                  key={pg.id}
                  className="rounded-xl border p-1.5 space-y-1 cursor-pointer transition-colors"
                  style={{
                    borderColor: active ? theme.accent : theme.border,
                    background: active ? theme.accentSoft : theme.appBg,
                  }}
                  onClick={() => setActivePageIdx(idx)}
                >
                  <div
                    className="w-full h-24 rounded-lg border relative overflow-hidden"
                    style={{
                      borderColor: theme.border,
                      backgroundColor: surf.backgroundColor,
                      backgroundImage: surf.backgroundImage,
                      backgroundSize: surf.backgroundSize,
                    }}
                  >
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/55 text-white text-[9.5px] font-mono">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="truncate font-semibold">{PAPER_TEMPLATES_CATALOG.find((t) => t.id === pg.templateId)?.label}</span>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={duplicateCurrentPage} title="Dupliquer" className="p-0.5 hover:opacity-75 cursor-pointer">
                        <CopyPlus className="w-3 h-3" />
                      </button>
                      {doc.pages.length > 1 && (
                        <button type="button" onClick={() => deletePageAt(idx)} title="Supprimer page" className="p-0.5 text-rose-400 hover:opacity-75 cursor-pointer">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>

          <main className="flex-1 min-w-0 overflow-auto p-6 flex items-start justify-center" style={{ background: theme.appBg }}>
            <div className="space-y-2 flex flex-col items-center">
              <InkCanvasSurface
                page={currentPage}
                format={formatSpec}
                zoom={zoom}
                tool={tool}
                color={color}
                strokeWidth={strokeWidth}
                straightLineMode={straightLineMode}
                activeElementId={activeElementId}
                theme={theme}
                onChangePage={(pageUpdater) =>
                  commitDocMutation((prev) => ({
                    ...prev,
                    pages: prev.pages.map((p, i) => (i === safeIdx ? pageUpdater(p) : p)),
                  }))
                }
              />
              <button
                type="button"
                onClick={() => addNewPage()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer hover:opacity-90"
                style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Ajouter une page à la suite
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

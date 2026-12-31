import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Highlighter,
  Layers,
  Send,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export interface PdfBoxAnnotation {
  id: string;
  page: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  color: string;
  label?: string;
}

const HIGHLIGHT_COLORS = [
  { name: 'Jaune', hex: '#fde047' },
  { name: 'Vert', hex: '#86efac' },
  { name: 'Rose', hex: '#f9a8d4' },
  { name: 'Bleu', hex: '#93c5fd' },
];

function loadPdfBoxes(docKey: string): PdfBoxAnnotation[] {
  try {
    const raw = localStorage.getItem(`notebook_pdf_ann_v1::${docKey}`);
    return raw ? (JSON.parse(raw) as PdfBoxAnnotation[]) : [];
  } catch {
    return [];
  }
}

function savePdfBoxes(docKey: string, boxes: PdfBoxAnnotation[]) {
  try {
    localStorage.setItem(`notebook_pdf_ann_v1::${docKey}`, JSON.stringify(boxes));
  } catch {
    // ignore storage quota errors
  }
}

interface PdfAnnotatorCanvasProps {
  docKey: string;
  docName: string;
  pdfDataUrl: string;
  currentPage: number;
  onChangePage: (page: number) => void;
  hasActiveNote: boolean;
  onSendCaptureToNote?: (name: string, dataUrl: string, captionMarkdown: string) => Promise<void>;
  onSendCaptureToOcclusion?: (name: string, dataUrl: string) => void;
  onInsertMarkdownIntoNote?: (md: string) => void;
  onNotify: (msg: string) => void;
  theme: NotesThemePreset;
}

export const PdfAnnotatorCanvas: React.FC<PdfAnnotatorCanvasProps> = ({
  docKey,
  docName,
  pdfDataUrl,
  currentPage,
  onChangePage,
  hasActiveNote,
  onSendCaptureToNote,
  onSendCaptureToOcclusion,
  onInsertMarkdownIntoNote,
  onNotify,
  theme,
}) => {
  const [tool, setTool] = useState<'capture' | 'highlight'>('capture');
  const [hlColor, setHlColor] = useState(HIGHLIGHT_COLORS[0].hex);
  const [zoom, setZoom] = useState(1.25);
  const [numPages, setNumPages] = useState(1);
  const [loadingPage, setLoadingPage] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<PdfBoxAnnotation[]>(() => loadPdfBoxes(docKey));
  const [dragRect, setDragRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [pendingCapture, setPendingCapture] = useState<{ dataUrl: string; page: number } | null>(null);
  const [captureComment, setCaptureComment] = useState('');
  const [sendingCapture, setSendingCapture] = useState(false);

  const pdfDocRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBoxes(loadPdfBoxes(docKey));
  }, [docKey]);

  const updateBoxes = (updater: (prev: PdfBoxAnnotation[]) => PdfBoxAnnotation[]) => {
    setBoxes((prev) => {
      const next = updater(prev);
      savePdfBoxes(docKey, next);
      return next;
    });
  };

  // Load PDF document lazily using pdfjs-dist
  useEffect(() => {
    let cancelled = false;
    setLoadingPage(true);
    setRenderError(null);

    let loadingTask: { promise: Promise<any>; destroy?: () => Promise<void> } | null = null;

    (async () => {
      try {
        const [pdfjs, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
        const b64 = pdfDataUrl.split(',')[1] || '';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        const task = pdfjs.getDocument({ data: bytes });
        loadingTask = task;
        const loadedDoc = await task.promise;
        if (cancelled) {
          try {
            if (typeof (loadedDoc as any)?.cleanup === 'function') await (loadedDoc as any).cleanup();
            if (typeof (loadedDoc as any)?.destroy === 'function') await (loadedDoc as any).destroy();
          } catch {
            // ignore cleanup errors
          }
          return;
        }
        pdfDocRef.current = loadedDoc;
        setNumPages(loadedDoc.numPages || 1);
      } catch (e) {
        if (!cancelled) {
          setRenderError(`Impossible de charger le moteur d'annotation PDF : ${String(e)}`);
          setLoadingPage(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        if (loadingTask && typeof loadingTask.destroy === 'function') {
          Promise.resolve(loadingTask.destroy()).catch(() => {});
        }
      } catch {
        // ignore task cleanup errors
      }
      const curDoc = pdfDocRef.current;
      pdfDocRef.current = null;
      if (curDoc) {
        try {
          if (typeof curDoc.cleanup === 'function') {
            Promise.resolve(curDoc.cleanup()).catch(() => {});
          }
          if (typeof curDoc.destroy === 'function') {
            Promise.resolve(curDoc.destroy()).catch(() => {});
          }
        } catch {
          // ignore document cleanup errors
        }
      }
    };
  }, [pdfDataUrl]);

  // Render active page
  useEffect(() => {
    const doc = pdfDocRef.current;
    const cv = canvasRef.current;
    if (!doc || !cv) return;
    let cancelled = false;
    let renderTask: any = null;
    setLoadingPage(true);

    (async () => {
      try {
        const safePage = Math.max(1, Math.min(doc.numPages || 1, currentPage));
        const page = await doc.getPage(safePage);
        if (cancelled) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1.5);
        const viewport = page.getViewport({ scale: zoom * dpr });
        cv.width = Math.round(viewport.width);
        cv.height = Math.round(viewport.height);
        cv.style.width = `${Math.round(viewport.width / dpr)}px`;
        cv.style.height = `${Math.round(viewport.height / dpr)}px`;
        const ctx = cv.getContext('2d');
        if (!ctx) return;
        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (!cancelled) setLoadingPage(false);
      } catch (e: any) {
        if (!cancelled && e?.name !== 'RenderingCancelledException') {
          setRenderError(String(e));
          setLoadingPage(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancel error
      }
    };
  }, [currentPage, zoom, numPages]);

  const pageBoxes = useMemo(
    () => boxes.filter((b) => b.page === currentPage),
    [boxes, currentPage],
  );

  const finalizeDrag = () => {
    if (!dragRect || !stageRef.current || !canvasRef.current) {
      setDragRect(null);
      return;
    }
    const wBox = stageRef.current.clientWidth || 1;
    const hBox = stageRef.current.clientHeight || 1;
    const left = Math.min(dragRect.x0, dragRect.x1);
    const top = Math.min(dragRect.y0, dragRect.y1);
    const width = Math.abs(dragRect.x1 - dragRect.x0);
    const height = Math.abs(dragRect.y1 - dragRect.y0);
    setDragRect(null);

    if (width < 10 || height < 10) return;

    if (tool === 'highlight') {
      const lbl = window.prompt('Annotation / remarque associée (optionnel) :', '') ?? '';
      updateBoxes((prev) => [
        ...prev,
        {
          id: `hl_${Date.now().toString(36)}`,
          page: currentPage,
          xPct: (left / wBox) * 100,
          yPct: (top / hBox) * 100,
          wPct: (width / wBox) * 100,
          hPct: (height / hBox) * 100,
          color: hlColor,
          label: lbl.trim() || undefined,
        },
      ]);
      onNotify(`Zone surlignée sur la page ${currentPage} (enregistrée localement) ✓`);
      return;
    }

    // Crop rectangular region from full-resolution PDF canvas
    const srcCanvas = canvasRef.current;
    const scaleX = srcCanvas.width / wBox;
    const scaleY = srcCanvas.height / hBox;
    const sx = Math.max(0, Math.round(left * scaleX));
    const sy = Math.max(0, Math.round(top * scaleY));
    const sw = Math.max(10, Math.round(width * scaleX));
    const sh = Math.max(10, Math.round(height * scaleY));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const outCtx = outCanvas.getContext('2d');
    if (outCtx) {
      outCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      setPendingCapture({ dataUrl: outCanvas.toDataURL('image/png'), page: currentPage });
      setCaptureComment('');
    }
  };

  const handleSendPendingCapture = async () => {
    if (!pendingCapture || !onSendCaptureToNote) return;
    setSendingCapture(true);
    try {
      const safeStem = docName.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_');
      const filename = `extrait_${safeStem}_p${pendingCapture.page}_${Date.now().toString().slice(-4)}.png`;
      const quote = captureComment.trim()
        ? `> 📄 **Extrait** de [[${docName}#page=${pendingCapture.page}]] — *${captureComment.trim()}*`
        : `> 📄 **Extrait** de [[${docName}#page=${pendingCapture.page}]]`;
      await onSendCaptureToNote(filename, pendingCapture.dataUrl, quote);
      setPendingCapture(null);
      setCaptureComment('');
    } catch (e) {
      onNotify(String(e));
    } finally {
      setSendingCapture(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
      {/* Toolbar */}
      <div
        className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool('capture')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
            style={{
              borderColor: tool === 'capture' ? theme.accent : theme.border,
              background: tool === 'capture' ? theme.accentSoft : 'transparent',
              color: tool === 'capture' ? theme.accent : theme.text,
            }}
            title="Encadrer une figure, un graphe ou une formule pour l'envoyer dans la note"
          >
            <Camera className="w-3.5 h-3.5" /> Encadrer &amp; Capturer
          </button>

          <button
            type="button"
            onClick={() => setTool('highlight')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer"
            style={{
              borderColor: tool === 'highlight' ? '#eab308' : theme.border,
              background: tool === 'highlight' ? 'rgba(234,179,8,0.16)' : 'transparent',
              color: tool === 'highlight' ? '#eab308' : theme.text,
            }}
            title="Surligner une zone sur le PDF (stocké en local sans altérer le fichier)"
          >
            <Highlighter className="w-3.5 h-3.5" /> Surligner
          </button>

          {tool === 'highlight' && (
            <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border" style={{ borderColor: theme.border }}>
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setHlColor(c.hex)}
                  title={c.name}
                  className="w-3.5 h-3.5 rounded-full cursor-pointer"
                  style={{
                    background: c.hex,
                    outline: hlColor === c.hex ? '2px solid #fff' : 'none',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onChangePage(Math.max(1, currentPage - 1))}
            className="p-1 rounded border disabled:opacity-40 cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px]">
            Page {Math.min(currentPage, numPages)} / {numPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => onChangePage(Math.min(numPages, currentPage + 1))}
            className="p-1 rounded border disabled:opacity-40 cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Dézoomer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.15).toFixed(2))))}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Zoomer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Captured preview bar */}
      {pendingCapture && (
        <div
          className="px-3 py-2 border-b flex flex-wrap items-center gap-3 shrink-0"
          style={{ background: theme.cardBg, borderColor: theme.accent }}
        >
          <img
            src={pendingCapture.dataUrl}
            alt="Capture"
            className="h-14 rounded border object-contain bg-white"
            style={{ borderColor: theme.border }}
          />
          <input
            type="text"
            value={captureComment}
            onChange={(e) => setCaptureComment(e.target.value)}
            placeholder="Légende / commentaire optionnel pour la note..."
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
            style={{ borderColor: theme.border }}
          />
          {hasActiveNote && onSendCaptureToNote && (
            <button
              type="button"
              disabled={sendingCapture}
              onClick={() => { void handleSendPendingCapture(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
              style={{ background: theme.accent }}
            >
              <Send className="w-3.5 h-3.5" /> Envoyer vers la note
            </button>
          )}
          {onSendCaptureToOcclusion && (
            <button
              type="button"
              onClick={() => {
                const safeStem = docName.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_');
                const filename = `occlusion_${safeStem}_p${pendingCapture.page}_${Date.now().toString().slice(-4)}.png`;
                onSendCaptureToOcclusion(filename, pendingCapture.dataUrl);
                setPendingCapture(null);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              title="Masquer des zones sur cette capture pour créer des cartes SM-2 d'anatomie/histologie"
            >
              <Layers className="w-3.5 h-3.5" /> → Image Occlusion
            </button>
          )}
          <a
            href={pendingCapture.dataUrl}
            download={`extrait_p${pendingCapture.page}.png`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </a>
          <button
            type="button"
            onClick={() => setPendingCapture(null)}
            className="px-2 py-1 rounded border opacity-75 cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Annuler
          </button>
        </div>
      )}

      {/* Interactive PDF Canvas Stage */}
      <div className="flex-1 min-h-0 overflow-auto p-4 flex flex-col items-center bg-zinc-900/70">
        {renderError ? (
          <div className="p-6 text-rose-400">{renderError}</div>
        ) : (
          <div
            ref={stageRef}
            className="relative shadow-2xl select-none cursor-crosshair"
            onMouseDown={(e) => {
              if (!stageRef.current) return;
              const r = stageRef.current.getBoundingClientRect();
              const x = e.clientX - r.left;
              const y = e.clientY - r.top;
              setDragRect({ x0: x, y0: y, x1: x, y1: y });
            }}
            onMouseMove={(e) => {
              if (!dragRect || !stageRef.current) return;
              const r = stageRef.current.getBoundingClientRect();
              setDragRect((prev) =>
                prev ? { ...prev, x1: e.clientX - r.left, y1: e.clientY - r.top } : null,
              );
            }}
            onMouseUp={finalizeDrag}
          >
            <canvas ref={canvasRef} className="block bg-white rounded" />

            {loadingPage && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white text-xs">
                Rendu de la page {currentPage}...
              </div>
            )}

            {/* Saved Highlight Rectangles */}
            {pageBoxes.map((b) => (
              <div
                key={b.id}
                title={b.label || `Surlignage page ${b.page}`}
                style={{
                  left: `${b.xPct}%`,
                  top: `${b.yPct}%`,
                  width: `${b.wPct}%`,
                  height: `${b.hPct}%`,
                  background: b.color,
                  opacity: 0.34,
                  border: `1.5px solid ${b.color}`,
                }}
                className="absolute rounded-sm group"
              >
                <div className="hidden group-hover:flex items-center gap-1 absolute -top-6 right-0 bg-slate-900/95 text-white px-1.5 py-0.5 rounded text-[10px] shadow z-20 whitespace-nowrap">
                  {b.label && <span>{b.label.slice(0, 28)}</span>}
                  {hasActiveNote && onInsertMarkdownIntoNote && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        const snip = b.label
                          ? `\n> 💡 [[${docName}#page=${b.page}]] : ${b.label}\n`
                          : `\n> 💡 [[${docName}#page=${b.page}]]\n`;
                        onInsertMarkdownIntoNote(snip);
                        onNotify('Annotation envoyée vers la note ✓');
                      }}
                      className="text-sky-300 hover:underline cursor-pointer"
                    >
                      Citer
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      updateBoxes((prev) => prev.filter((x) => x.id !== b.id));
                    }}
                    className="text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}

            {/* Active Drag Selection Box */}
            {dragRect && (
              <div
                className="absolute pointer-events-none z-20"
                style={{
                  left: Math.min(dragRect.x0, dragRect.x1),
                  top: Math.min(dragRect.y0, dragRect.y1),
                  width: Math.abs(dragRect.x1 - dragRect.x0),
                  height: Math.abs(dragRect.y1 - dragRect.y0),
                  border: `2px dashed ${tool === 'capture' ? theme.accent : hlColor}`,
                  background: tool === 'capture' ? 'rgba(56,189,248,0.16)' : `${hlColor}44`,
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Saved highlights list for this PDF */}
      {boxes.length > 0 && (
        <div
          className="px-3 py-1.5 border-t flex items-center gap-2 overflow-x-auto shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <span className="text-[10.5px] font-semibold shrink-0" style={{ color: theme.muted }}>
            Surlignages ({boxes.length}) :
          </span>
          {boxes.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onChangePage(b.page)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] shrink-0 cursor-pointer"
              style={{ borderColor: b.page === currentPage ? theme.accent : theme.border, background: theme.appBg }}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: b.color }} />
              <span>p.{b.page}{b.label ? ` · ${b.label.slice(0, 18)}` : ''}</span>
              {hasActiveNote && onInsertMarkdownIntoNote && (
                <Check
                  className="w-3 h-3 ml-0.5 text-emerald-400"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onInsertMarkdownIntoNote(`\n> 💡 [[${docName}#page=${b.page}]]${b.label ? ` — ${b.label}` : ''}\n`);
                    onNotify('Extrait cité dans la note ✓');
                  }}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

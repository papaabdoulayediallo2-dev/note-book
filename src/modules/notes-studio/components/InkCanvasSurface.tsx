import React, { useEffect, useRef, useState } from 'react';
import { drawInkElementOnCanvas } from '../utils/elementsLibraryEngine';
import { drawPaperTemplateOnCanvas } from '../utils/handwritingEngine';
import {
  findStrokeIdsInsideLasso,
  renderInkStrokeOnCanvas,
  snapStrokeToStraightLine,
  translateInkStrokes,
} from '../utils/inkEngine';
import type {
  InkElementInstance,
  InkNotebookPage,
  InkStroke,
  InkStrokePoint,
  InkTextItem,
  InkToolKind,
  PageFormatSpec,
} from '../utils/inkNotebookEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface InkCanvasSurfaceProps {
  page: InkNotebookPage;
  format: PageFormatSpec;
  zoom: number;
  tool: InkToolKind;
  color: string;
  strokeWidth: number;
  straightLineMode: boolean;
  activeElementId: string;
  theme: NotesThemePreset;
  onChangePage: (updater: (prev: InkNotebookPage) => InkNotebookPage) => void;
}

export const InkCanvasSurface: React.FC<InkCanvasSurfaceProps> = ({
  page,
  format,
  zoom,
  tool,
  color,
  strokeWidth,
  straightLineMode,
  activeElementId,
  theme,
  onChangePage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [liveStroke, setLiveStroke] = useState<InkStroke | null>(null);
  const [lassoPolygon, setLassoPolygon] = useState<InkStrokePoint[]>([]);
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<string[]>([]);
  const [dragMoveOrigin, setDragMoveOrigin] = useState<InkStrokePoint | null>(null);
  const [pendingTextPt, setPendingTextPt] = useState<{ x: number; y: number; value: string } | null>(null);

  const redrawAll = (previewStroke: InkStroke | null, previewLasso: InkStrokePoint[]) => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const bgHex = drawPaperTemplateOnCanvas(
      ctx,
      format.widthPx,
      format.heightPx,
      page.templateId,
      page.tintId,
      theme,
    );

    for (const el of page.elements) {
      drawInkElementOnCanvas(ctx, el);
    }

    for (const st of page.strokes) {
      renderInkStrokeOnCanvas(ctx, st, bgHex);
      if (selectedStrokeIds.includes(st.id) && st.points.length > 0) {
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const p of st.points) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
        ctx.strokeRect(minX - 6, minY - 6, maxX - minX + 12, maxY - minY + 12);
        ctx.restore();
      }
    }

    if (previewStroke) {
      renderInkStrokeOnCanvas(ctx, previewStroke, bgHex);
    }

    for (const t of page.texts) {
      ctx.save();
      ctx.fillStyle = t.color;
      ctx.font = `600 ${t.fontSize}px sans-serif`;
      const lines = t.text.split('\n');
      lines.forEach((ln, li) => {
        ctx.fillText(ln, t.x, t.y + li * (t.fontSize + 4));
      });
      ctx.restore();
    }

    if (previewLasso.length > 1) {
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(previewLasso[0].x, previewLasso[0].y);
      for (let i = 1; i < previewLasso.length; i += 1) {
        ctx.lineTo(previewLasso[i].x, previewLasso[i].y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    redrawAll(liveStroke, lassoPolygon);
  }, [page, format, theme, liveStroke, lassoPolygon, selectedStrokeIds]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): InkStrokePoint => {
    const cvs = canvasRef.current!;
    const rect = cvs.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * format.widthPx,
      y: ((e.clientY - rect.top) / rect.height) * format.heightPx,
      p: e.pressure || 0.5,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);

    if (tool === 'text') {
      setPendingTextPt({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    if (tool === 'element') {
      const nextEl: InkElementInstance = {
        id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        elementId: activeElementId,
        x: Math.max(12, Math.min(format.widthPx - 180, pt.x - 80)),
        y: Math.max(12, Math.min(format.heightPx - 100, pt.y - 45)),
        w: 170,
        h: 90,
        color,
      };
      onChangePage((prev) => ({
        ...prev,
        elements: [...prev.elements, nextEl],
      }));
      return;
    }

    if (tool === 'lasso') {
      if (selectedStrokeIds.length > 0) {
        setDragMoveOrigin(pt);
      } else {
        setLassoPolygon([pt]);
      }
      return;
    }

    const st: InkStroke = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tool: tool === 'highlighter' ? 'highlighter' : tool === 'eraser' ? 'eraser' : 'pen',
      color,
      width: strokeWidth,
      points: [pt],
    };
    setLiveStroke(st);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(e);
    if (tool === 'lasso') {
      if (dragMoveOrigin && selectedStrokeIds.length > 0) {
        const dx = pt.x - dragMoveOrigin.x;
        const dy = pt.y - dragMoveOrigin.y;
        const idSet = new Set(selectedStrokeIds);
        onChangePage((prev) => ({
          ...prev,
          strokes: translateInkStrokes(prev.strokes, idSet, dx, dy),
        }));
        setDragMoveOrigin(pt);
      } else if (lassoPolygon.length > 0) {
        setLassoPolygon((prev) => [...prev, pt]);
      }
      return;
    }

    if (!liveStroke) return;
    setLiveStroke((prev) => {
      if (!prev) return null;
      const pts =
        straightLineMode && prev.tool === 'pen'
          ? snapStrokeToStraightLine([prev.points[0], pt])
          : [...prev.points, pt];
      return { ...prev, points: pts };
    });
  };

  const handlePointerUp = () => {
    if (tool === 'lasso') {
      if (dragMoveOrigin) {
        setDragMoveOrigin(null);
        return;
      }
      if (lassoPolygon.length > 2) {
        const hits = findStrokeIdsInsideLasso(page.strokes, lassoPolygon);
        setSelectedStrokeIds(hits);
      }
      setLassoPolygon([]);
      return;
    }

    if (liveStroke) {
      const committed = liveStroke;
      setLiveStroke(null);
      onChangePage((prev) => ({
        ...prev,
        strokes: [...prev.strokes, committed],
      }));
    }
  };

  const commitTextBox = () => {
    if (!pendingTextPt) return;
    const txt = pendingTextPt.value.trim();
    if (txt) {
      const item: InkTextItem = {
        id: `tx_${Date.now()}`,
        x: pendingTextPt.x,
        y: pendingTextPt.y,
        text: txt,
        color,
        fontSize: Math.max(13, strokeWidth * 4 + 8),
      };
      onChangePage((prev) => ({
        ...prev,
        texts: [...prev.texts, item],
      }));
    }
    setPendingTextPt(null);
  };

  return (
    <div className="relative inline-block shadow-2xl rounded-lg overflow-hidden border" style={{ borderColor: theme.border }}>
      <canvas
        ref={canvasRef}
        data-ink-canvas="1"
        width={format.widthPx}
        height={format.heightPx}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          width: `${Math.round(format.widthPx * zoom)}px`,
          height: `${Math.round(format.heightPx * zoom)}px`,
          touchAction: 'none',
          cursor:
            tool === 'text'
              ? 'text'
              : tool === 'lasso'
                ? 'move'
                : tool === 'eraser'
                  ? 'cell'
                  : 'crosshair',
          display: 'block',
        }}
      />

      {selectedStrokeIds.length > 0 && (
        <div
          className="absolute top-2 left-2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] shadow-lg"
          style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.heading }}
        >
          <span>{selectedStrokeIds.length} trait(s) sélectionné(s) (glisser pour déplacer)</span>
          <button
            type="button"
            onClick={() => {
              const delSet = new Set(selectedStrokeIds);
              onChangePage((prev) => ({
                ...prev,
                strokes: prev.strokes.filter((s) => !delSet.has(s.id)),
              }));
              setSelectedStrokeIds([]);
            }}
            className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-semibold cursor-pointer"
          >
            Supprimer
          </button>
          <button
            type="button"
            onClick={() => setSelectedStrokeIds([])}
            className="px-1.5 py-0.5 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            OK
          </button>
        </div>
      )}

      {pendingTextPt && (
        <div
          className="absolute z-20 p-2 rounded-lg border shadow-xl flex items-center gap-1.5"
          style={{
            left: `${Math.min(72, Math.max(2, (pendingTextPt.x / format.widthPx) * 100))}%`,
            top: `${Math.min(84, Math.max(2, (pendingTextPt.y / format.heightPx) * 100))}%`,
            background: theme.cardBg,
            borderColor: theme.accent,
          }}
        >
          <input
            type="text"
            autoFocus
            value={pendingTextPt.value}
            onChange={(e) => setPendingTextPt((p) => (p ? { ...p, value: e.target.value } : null))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitTextBox();
              } else if (e.key === 'Escape') {
                setPendingTextPt(null);
              }
            }}
            placeholder="Texte sur la page..."
            className="px-2 py-1 rounded border text-xs bg-transparent outline-none"
            style={{ borderColor: theme.border, color: theme.heading }}
          />
          <button
            type="button"
            onClick={commitTextBox}
            className="px-2 py-1 rounded text-white text-xs font-semibold cursor-pointer"
            style={{ background: theme.accent }}
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Pen, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { SketchStroke } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface SketchPadModalProps {
  initialStrokes?: SketchStroke[];
  initialName?: string;
  theme: NotesThemePreset;
  onSave: (name: string, dataUrl: string, strokesJson: string) => Promise<void>;
  onClose: () => void;
}

const PEN_COLORS = ['#111827', '#ef4444', '#2563eb', '#16a34a', '#d97706', '#9333ea', '#ffffff'];

export const SketchPadModal: React.FC<SketchPadModalProps> = ({
  initialStrokes = [],
  initialName = 'croquis.png',
  theme,
  onSave,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<SketchStroke | null>(null);
  const [strokes, setStrokes] = useState<SketchStroke[]>(initialStrokes);
  const [activeStroke, setActiveStroke] = useState<SketchStroke | null>(null);
  const [color, setColor] = useState('#ef4444');
  const [width, setWidth] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const redraw = (list: SketchStroke[], current: SketchStroke | null) => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cvs.width, cvs.height);

    // Subtle dot grid
    ctx.fillStyle = '#e2e8f0';
    for (let x = 20; x < cvs.width; x += 24) {
      for (let y = 20; y < cvs.height; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    const drawOne = (st: SketchStroke) => {
      if (st.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = st.eraser ? '#ffffff' : st.color;
      ctx.fillStyle = st.eraser ? '#ffffff' : st.color;
      ctx.lineWidth = st.eraser ? st.width * 3.5 : st.width;
      if (st.points.length === 1) {
        ctx.beginPath();
        ctx.arc(st.points[0].x, st.points[0].y, (st.eraser ? st.width * 3.5 : st.width) / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(st.points[0].x, st.points[0].y);
        for (let i = 1; i < st.points.length; i++) {
          ctx.lineTo(st.points[i].x, st.points[i].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    for (const st of list) drawOne(st);
    if (current) drawOne(current);
  };

  useEffect(() => {
    redraw(strokes, activeStroke);
  }, [strokes, activeStroke]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cvs = canvasRef.current!;
    const rect = cvs.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * cvs.width,
      y: ((e.clientY - rect.top) / rect.height) * cvs.height,
    };
  };

  const handleSave = async () => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    setSaving(true);
    setSaveError(null);
    try {
      const dataUrl = cvs.toDataURL('image/png');
      await onSave(name.trim() || 'croquis.png', dataUrl, JSON.stringify(strokes));
      onClose();
    } catch (e) {
      setSaveError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="font-bold text-sm" style={{ color: theme.heading }}>
            Croquis à main levée (vecteurs rééditables)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b flex flex-wrap items-center gap-2" style={{ borderColor: theme.border }}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="text-xs px-2.5 py-1 rounded-lg border bg-transparent outline-none w-40"
            style={{ borderColor: theme.border }}
          />
          <button
            type="button"
            onClick={() => setEraser(false)}
            className="px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1 border cursor-pointer"
            style={{
              background: !eraser ? theme.accentSoft : 'transparent',
              borderColor: !eraser ? theme.accent : theme.border,
              color: !eraser ? theme.accent : theme.text,
            }}
          >
            <Pen className="w-3.5 h-3.5" /> Stylo
          </button>
          <button
            type="button"
            onClick={() => setEraser(true)}
            className="px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1 border cursor-pointer"
            style={{
              background: eraser ? theme.accentSoft : 'transparent',
              borderColor: eraser ? theme.accent : theme.border,
              color: eraser ? theme.accent : theme.text,
            }}
          >
            <Eraser className="w-3.5 h-3.5" /> Gomme
          </button>

          <div className="flex items-center gap-1 mx-1">
            {PEN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  setEraser(false);
                }}
                className="w-5 h-5 rounded-full border-2 cursor-pointer"
                style={{
                  background: c,
                  borderColor: color === c && !eraser ? theme.accent : 'rgba(128,128,128,0.4)',
                }}
              />
            ))}
          </div>

          <input
            type="range"
            min={2}
            max={14}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-20 accent-rose-500"
            title="Épaisseur trait"
          />

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setStrokes((s) => s.slice(0, -1))}
              className="px-2 py-1 rounded-lg text-xs border inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Annuler
            </button>
            <button
              type="button"
              onClick={() => setStrokes([])}
              className="px-2 py-1 rounded-lg text-xs border inline-flex items-center gap-1 cursor-pointer text-rose-400"
              style={{ borderColor: theme.border }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Effacer
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 min-h-0 overflow-auto flex items-center justify-center bg-black/20">
          <canvas
            ref={canvasRef}
            width={820}
            height={480}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const pt = getPoint(e);
              const st: SketchStroke = { color, width, eraser, points: [pt] };
              drawingRef.current = st;
              setActiveStroke(st);
            }}
            onPointerMove={(e) => {
              const cur = drawingRef.current;
              if (!cur) return;
              const pt = getPoint(e);
              const updated: SketchStroke = { ...cur, points: [...cur.points, pt] };
              drawingRef.current = updated;
              setActiveStroke(updated);
            }}
            onPointerUp={() => {
              const cur = drawingRef.current;
              if (cur && cur.points.length > 0) {
                setStrokes((prev) => [...prev, cur]);
              }
              drawingRef.current = null;
              setActiveStroke(null);
            }}
            onPointerCancel={() => {
              const cur = drawingRef.current;
              if (cur && cur.points.length > 0) {
                setStrokes((prev) => [...prev, cur]);
              }
              drawingRef.current = null;
              setActiveStroke(null);
            }}
            className="rounded-xl border shadow-lg bg-white max-w-full cursor-crosshair touch-none"
            style={{ borderColor: theme.border }}
          />
        </div>

        {saveError && (
          <div className="px-4 py-2 text-xs text-rose-400 border-t bg-rose-500/10" style={{ borderColor: theme.border }}>
            {saveError}
          </div>
        )}

        <div className="px-4 py-3 border-t flex justify-end gap-2" style={{ borderColor: theme.border }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            style={{ background: theme.accent }}
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Enregistrement...' : 'Insérer le croquis dans la note'}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Grid,
  MessageSquareText,
  Pause,
  PenTool,
  Play,
  Pointer,
  Presentation,
  RotateCcw,
  X,
} from 'lucide-react';
import type { NoteRecord, NotesStudioConfig } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { splitNoteIntoSlides } from '../utils/wikiFeatures';
import { NoteMarkdownRenderer } from './NoteMarkdownRenderer';

interface NoteSlideshowModalProps {
  note: NoteRecord;
  content: string;
  allNotes: NoteRecord[];
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  attachmentUrls: Record<string, string>;
  onClose: () => void;
}

const PEN_COLORS = ['#ef4444', '#38bdf8', '#facc15', '#22c55e'];

function formatElapsed(sec: number): string {
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const NoteSlideshowModal: React.FC<NoteSlideshowModalProps> = ({
  note,
  content,
  allNotes,
  theme,
  config,
  attachmentUrls,
  onClose,
}) => {
  const slides = useMemo(
    () => splitNoteIntoSlides(content, note.title || 'Présentation'),
    [content, note.title],
  );
  const [slideIdx, setSlideIdx] = useState(0);
  const [showOverview, setShowOverview] = useState(false);

  // Presenter Tools: Laser, Freehand Annotation Pen, Speaker Timer, Speaker Notes Drawer
  const [toolMode, setToolMode] = useState<'none' | 'laser' | 'pen'>('none');
  const [penColor, setPenColor] = useState('#ef4444');
  const [showNotes, setShowNotes] = useState(true);
  const [timerRunning, setTimerRunning] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const cur = slides[Math.min(slideIdx, Math.max(0, slides.length - 1))] ?? slides[0];

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const clearInk = () => {
    const cv = drawCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx?.clearRect(0, 0, cv.width, cv.height);
  };

  useEffect(() => {
    clearInk();
  }, [slideIdx]);

  useEffect(() => {
    const resizeCanvas = () => {
      const cv = drawCanvasRef.current;
      const box = stageRef.current;
      if (!cv || !box) return;
      if (cv.width !== box.clientWidth || cv.height !== box.clientHeight) {
        cv.width = box.clientWidth;
        cv.height = box.clientHeight;
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [showOverview, showNotes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        setSlideIdx(0);
      } else if (e.key === 'End') {
        setSlideIdx(slides.length - 1);
      } else if (e.key.toLowerCase() === 'l') {
        setToolMode((m) => (m === 'laser' ? 'none' : 'laser'));
      } else if (e.key.toLowerCase() === 'p') {
        setToolMode((m) => (m === 'pen' ? 'none' : 'pen'));
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((s) => !s);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, onClose]);

  const noop = () => {};

  const getLocalCoords = (e: React.MouseEvent) => {
    const box = stageRef.current;
    if (!box) return { x: 0, y: 0 };
    const r = box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: theme.editorBg, color: theme.text }}
    >
      {/* Top Presenter Bar */}
      <div
        className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 font-bold" style={{ color: theme.heading }}>
          <Presentation className="w-4 h-4" style={{ color: theme.accent }} />
          <span className="truncate max-w-[220px]">{note.title}</span>
          <span className="font-mono text-[11px] opacity-70">
            Slide {slideIdx + 1} / {slides.length}
          </span>
        </div>

        {/* Speaker Chrono + Pointer + Pen + Notes */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-mono text-[11px]" style={{ borderColor: theme.border, background: theme.appBg }}>
            <Clock className="w-3.5 h-3.5" style={{ color: theme.accent }} />
            <span>{formatElapsed(elapsedSec)}</span>
            <button type="button" onClick={() => setTimerRunning((r) => !r)} className="p-0.5 hover:opacity-80 cursor-pointer" title={timerRunning ? 'Pause' : 'Reprendre'}>
              {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button type="button" onClick={() => setElapsedSec(0)} className="p-0.5 hover:opacity-80 cursor-pointer" title="Remettre à zéro">
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setToolMode((m) => (m === 'laser' ? 'none' : 'laser'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: toolMode === 'laser' ? '#ef4444' : theme.border,
              background: toolMode === 'laser' ? 'rgba(239,68,68,0.16)' : 'transparent',
              color: toolMode === 'laser' ? '#ef4444' : theme.text,
            }}
            title="Pointeur laser (L)"
          >
            <Pointer className="w-3.5 h-3.5" /> Laser
          </button>

          <button
            type="button"
            onClick={() => setToolMode((m) => (m === 'pen' ? 'none' : 'pen'))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: toolMode === 'pen' ? theme.accent : theme.border,
              background: toolMode === 'pen' ? theme.accentSoft : 'transparent',
              color: toolMode === 'pen' ? theme.accent : theme.text,
            }}
            title="Crayon d'annotation sur la slide (P)"
          >
            <PenTool className="w-3.5 h-3.5" /> Crayon
          </button>

          {toolMode === 'pen' && (
            <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg border" style={{ borderColor: theme.border }}>
              {PEN_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  className="w-3.5 h-3.5 rounded-full cursor-pointer"
                  style={{
                    background: c,
                    outline: penColor === c ? '2px solid #fff' : 'none',
                  }}
                />
              ))}
              <button type="button" onClick={clearInk} className="p-0.5 ml-1 hover:opacity-80 cursor-pointer" title="Effacer le dessin">
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowNotes((s) => !s)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: showNotes ? theme.accent : theme.border,
              color: showNotes ? theme.accent : theme.text,
            }}
            title="Afficher/Masquer les notes orateur (N)"
          >
            <MessageSquareText className="w-3.5 h-3.5" /> Notes{cur?.speakerNotes ? ' •' : ''}
          </button>

          <button
            type="button"
            onClick={() => setShowOverview((o) => !o)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: showOverview ? theme.accent : theme.border,
              color: showOverview ? theme.accent : theme.text,
            }}
          >
            <Grid className="w-3.5 h-3.5" /> Grille
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <X className="w-3.5 h-3.5" /> Quitter (Échap)
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="h-1 w-full" style={{ background: theme.border }}>
        <div
          className="h-full transition-all"
          style={{
            width: `${Math.round(((slideIdx + 1) / Math.max(1, slides.length)) * 100)}%`,
            background: theme.accent,
          }}
        />
      </div>

      {/* Slide Content or Grid Overview + Optional Speaker Notes Side Panel */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div
          ref={stageRef}
          className="relative flex-1 min-h-0 overflow-y-auto px-8 py-8 flex items-center justify-center"
          style={{ cursor: toolMode === 'laser' ? 'none' : toolMode === 'pen' ? 'crosshair' : 'default' }}
          onMouseMove={(e) => {
            const pt = getLocalCoords(e);
            if (toolMode === 'laser') {
              setLaserPos(pt);
            }
            if (toolMode === 'pen' && isDrawingRef.current) {
              const cv = drawCanvasRef.current;
              const ctx = cv?.getContext('2d');
              if (ctx) {
                ctx.lineTo(pt.x, pt.y);
                ctx.stroke();
              }
            }
          }}
          onMouseDown={(e) => {
            if (toolMode !== 'pen') return;
            const cv = drawCanvasRef.current;
            const box = stageRef.current;
            if (!cv || !box) return;
            if (cv.width !== box.clientWidth || cv.height !== box.clientHeight) {
              cv.width = box.clientWidth;
              cv.height = box.clientHeight;
            }
            const ctx = cv.getContext('2d');
            if (!ctx) return;
            const pt = getLocalCoords(e);
            isDrawingRef.current = true;
            ctx.strokeStyle = penColor;
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
          }}
          onMouseUp={() => { isDrawingRef.current = false; }}
          onMouseLeave={() => {
            isDrawingRef.current = false;
            setLaserPos(null);
          }}
        >
          {showOverview ? (
            <div className="w-full max-w-5xl grid grid-cols-2 md:grid-cols-3 gap-4 self-start">
              {slides.map((s) => (
                <button
                  key={s.index}
                  type="button"
                  onClick={() => {
                    setSlideIdx(s.index);
                    setShowOverview(false);
                  }}
                  className="p-4 rounded-xl border text-left space-y-2 hover:opacity-90 cursor-pointer"
                  style={{
                    background: s.index === slideIdx ? theme.accentSoft : theme.cardBg,
                    borderColor: s.index === slideIdx ? theme.accent : theme.border,
                  }}
                >
                  <div className="text-[11px] font-mono opacity-65">Slide {s.index + 1}</div>
                  <div className="font-bold text-sm truncate" style={{ color: theme.heading }}>{s.title}</div>
                  <div className="text-xs opacity-70 line-clamp-3">{s.markdown}</div>
                </button>
              ))}
            </div>
          ) : (
            <div
              className="w-full max-w-4xl rounded-2xl border p-8 shadow-2xl select-none"
              style={{ background: theme.cardBg, borderColor: theme.border }}
            >
              <NoteMarkdownRenderer
                note={note}
                content={cur.markdown}
                allNotes={allNotes}
                theme={theme}
                config={{ ...config, font_size_px: Math.max(18, config.font_size_px + 3) }}
                attachmentUrls={attachmentUrls}
                onToggleTask={noop}
                onClickWikiLink={noop}
                onClickTag={noop}
                onCopyCode={noop}
                onLoadAttachmentPreview={noop}
                onOpenAttachmentOs={noop}
                onRunOcr={noop}
                onRemoveAttachment={noop}
                onCropAttachment={noop}
                onEditSketch={noop}
                onRequestUnlock={noop}
              />
            </div>
          )}

          {/* Annotation Ink Layer */}
          <canvas
            ref={drawCanvasRef}
            className="absolute inset-0 pointer-events-none z-20"
          />

          {/* Glowing Red Laser Dot */}
          {toolMode === 'laser' && laserPos && (
            <div
              className="absolute pointer-events-none z-30 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: laserPos.x,
                top: laserPos.y,
                width: 14,
                height: 14,
                background: '#ef4444',
                boxShadow: '0 0 0 4px rgba(239,68,68,0.35), 0 0 18px 6px rgba(239,68,68,0.7)',
              }}
            />
          )}
        </div>

        {/* Speaker Private Notes Panel */}
        {showNotes && !showOverview && (
          <aside
            className="w-72 shrink-0 border-l p-4 flex flex-col gap-3 text-xs overflow-y-auto"
            style={{ background: theme.sidebarBg, borderColor: theme.border }}
          >
            <div className="font-bold flex items-center gap-1.5" style={{ color: theme.heading }}>
              <MessageSquareText className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              Notes privées de l&apos;orateur
            </div>
            {cur.speakerNotes ? (
              <div
                className="p-3 rounded-xl border whitespace-pre-wrap leading-relaxed"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                {cur.speakerNotes}
              </div>
            ) : (
              <div className="p-3 rounded-xl border opacity-75 space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div>Aucune note privée sur cette slide.</div>
                <div className="text-[11px] opacity-75">
                  Astuce : ajoutez <code className="font-mono">&lt;!-- note: Votre pense-bête --&gt;</code> dans la note pour l&apos;afficher ici sans le montrer au public.
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Controls */}
      <div
        className="px-6 py-3 border-t flex items-center justify-between text-xs shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <button
          type="button"
          disabled={slideIdx <= 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border disabled:opacity-35 cursor-pointer"
          style={{ borderColor: theme.border }}
        >
          <ChevronLeft className="w-4 h-4" /> Précédente (←)
        </button>

        <span className="text-[11px] opacity-65">
          Raccourcis : <code className="font-mono">L</code> Laser · <code className="font-mono">P</code> Crayon · <code className="font-mono">N</code> Notes · <code className="font-mono">---</code> / <code className="font-mono">##</code>
        </span>

        <button
          type="button"
          disabled={slideIdx >= slides.length - 1}
          onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold disabled:opacity-35 cursor-pointer"
          style={{ background: theme.accent }}
        >
          Suivante (→) <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid, Presentation, X } from 'lucide-react';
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

  const cur = slides[Math.min(slideIdx, Math.max(0, slides.length - 1))] ?? slides[0];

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
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, onClose]);

  const noop = () => {};

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: theme.editorBg, color: theme.text }}
    >
      {/* Top Bar */}
      <div
        className="px-5 py-2.5 border-b flex items-center justify-between text-xs shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 font-bold" style={{ color: theme.heading }}>
          <Presentation className="w-4 h-4" style={{ color: theme.accent }} />
          <span>{note.title}</span>
          <span className="font-mono text-[11px] opacity-70">
            Slide {slideIdx + 1} / {slides.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOverview((o) => !o)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer"
            style={{
              borderColor: showOverview ? theme.accent : theme.border,
              color: showOverview ? theme.accent : theme.text,
            }}
          >
            <Grid className="w-3.5 h-3.5" /> Vue grille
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

      {/* Slide Content or Grid Overview */}
      <div className="flex-1 min-h-0 overflow-y-auto px-8 py-8 flex items-center justify-center">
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
            className="w-full max-w-4xl rounded-2xl border p-8 shadow-2xl"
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
          Découpage automatique par <code className="font-mono">---</code> ou titres <code className="font-mono">##</code>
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

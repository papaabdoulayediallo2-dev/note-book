import React, { useState } from 'react';
import { BookOpen, Check, FilePlus2, Layers, ScrollText, Sparkles, Type, X } from 'lucide-react';
import {
  getPaperSurfaceCss,
  NOTEBOOK_COVERS_CATALOG,
  PAGE_FORMATS_CATALOG,
  PAPER_TEMPLATES_CATALOG,
  PAPER_TINTS_CATALOG,
  type NotebookCoverId,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import { BODY_FONT_OPTIONS, resolveBodyFontValue, type NotesThemePreset } from '../utils/tagIconsCatalog';

interface PageStylePickerModalProps {
  theme: NotesThemePreset;
  currentMode: PageLayoutMode;
  currentFormat: PageFormatId;
  currentTemplate: PaperTemplateId;
  currentTint: PaperTintId;
  currentFont?: string;
  currentSize?: number;
  currentCover?: NotebookCoverId;
  currentCoverSub?: string;
  hasActiveNote: boolean;
  onApplyToActiveNote: (next: {
    mode: PageLayoutMode;
    format: PageFormatId;
    template: PaperTemplateId;
    tint: PaperTintId;
    font?: string;
    size?: number;
    cover?: NotebookCoverId;
    coverSub?: string;
  }) => void;
  onSaveAsDefault: (next: {
    mode: PageLayoutMode;
    format: PageFormatId;
    template: PaperTemplateId;
    tint: PaperTintId;
    font?: string;
    size?: number;
  }) => Promise<void>;
  onInsertPageBreak?: () => void;
  onOpenInkNotebook?: () => void;
  onClose: () => void;
}

export const PageStylePickerModal: React.FC<PageStylePickerModalProps> = ({
  theme,
  currentMode,
  currentFormat,
  currentTemplate,
  currentTint,
  currentFont,
  currentSize = 15,
  currentCover = 'none',
  currentCoverSub = '',
  hasActiveNote,
  onApplyToActiveNote,
  onSaveAsDefault,
  onInsertPageBreak,
  onOpenInkNotebook,
  onClose,
}) => {
  const [mode, setMode] = useState<PageLayoutMode>(currentMode);
  const [format, setFormat] = useState<PageFormatId>(currentFormat);
  const [template, setTemplate] = useState<PaperTemplateId>(currentTemplate);
  const [tint, setTint] = useState<PaperTintId>(currentTint);
  const [fontId, setFontId] = useState<string>(() => {
    const match = BODY_FONT_OPTIONS.find((f) => f.id === currentFont || f.value === currentFont);
    return match ? match.id : BODY_FONT_OPTIONS[0].id;
  });
  const [fontSize, setFontSize] = useState<number>(currentSize);
  const [cover, setCover] = useState<NotebookCoverId>(currentCover);
  const [coverSub, setCoverSub] = useState<string>(currentCoverSub);
  const [catFilter, setCatFilter] = useState<'Toutes' | 'Écriture' | 'Études & Sciences' | 'Médecine & Organisation'>('Toutes');
  const [savingDefault, setSavingDefault] = useState(false);

  const filteredTemplates = PAPER_TEMPLATES_CATALOG.filter(
    (t) => catFilter === 'Toutes' || t.category === catFilter,
  );

  const previewFontCss = resolveBodyFontValue(fontId);

  const payload = {
    mode,
    format,
    template,
    tint,
    font: fontId,
    size: fontSize,
    cover,
    coverSub: coverSub.trim() || undefined,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-page-style-modal="1"
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Layers className="w-4 h-4" style={{ color: theme.accent }} />
            <span>Pages, Polices Manuscrites, Couverture &amp; Panoplie ({PAPER_TEMPLATES_CATALOG.length} types)</span>
          </div>
          <div className="flex items-center gap-2">
            {onOpenInkNotebook && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInkNotebook();
                }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
              >
                Ouvrir Cahier Stylet (Ink)
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* 1. Mode d'affichage & Format */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="font-bold text-[11.5px]" style={{ color: theme.heading }}>
                Mode d&apos;affichage du document
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('paged')}
                  className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer"
                  style={{
                    borderColor: mode === 'paged' ? theme.accent : theme.border,
                    background: mode === 'paged' ? theme.accentSoft : theme.cardBg,
                    color: mode === 'paged' ? theme.accent : theme.text,
                  }}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="font-bold">Mode Pages</div>
                    <div className="text-[10px] opacity-75">Ajout manuel de pages</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('continuous')}
                  className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer"
                  style={{
                    borderColor: mode === 'continuous' ? theme.accent : theme.border,
                    background: mode === 'continuous' ? theme.accentSoft : theme.cardBg,
                    color: mode === 'continuous' ? theme.accent : theme.text,
                  }}
                >
                  <ScrollText className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="font-bold">Défilement continu</div>
                    <div className="text-[10px] opacity-75">Flux fluide sans coupure</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="font-bold text-[11.5px]" style={{ color: theme.heading }}>
                Format &amp; Teinte du papier
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as PageFormatId)}
                  className="px-2.5 py-2 rounded-lg border outline-none"
                  style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
                >
                  {PAGE_FORMATS_CATALOG.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 justify-end">
                  {PAPER_TINTS_CATALOG.map((pt) => {
                    const active = tint === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        title={pt.label}
                        onClick={() => setTint(pt.id)}
                        className="w-7 h-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-110"
                        style={{
                          background: pt.bgHex ?? theme.editorBg,
                          borderColor: active ? theme.accent : theme.border,
                          boxShadow: active ? `0 0 0 2px ${theme.accentSoft}` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="text-[10.5px] opacity-75">
                Teinte : <strong>{PAPER_TINTS_CATALOG.find((t) => t.id === tint)?.label}</strong>
              </div>
            </div>
          </div>

          {/* 2. Polices d'écriture (Manuscrites & Éditoriales) directement réglables ici */}
          <div className="p-3.5 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[12px]" style={{ color: theme.heading }}>
                <Type className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                <span>Polices Manuscrites &amp; Taille d&apos;écriture ({BODY_FONT_OPTIONS.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] opacity-75">Taille :</span>
                <input
                  type="range"
                  min={12}
                  max={24}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-24 cursor-pointer accent-rose-500"
                />
                <span className="font-mono font-bold text-[11px]" style={{ color: theme.accent }}>
                  {fontSize} px
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {BODY_FONT_OPTIONS.map((f) => {
                const active = fontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFontId(f.id)}
                    className="text-left p-2 rounded-xl border cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      borderColor: active ? theme.accent : theme.border,
                      background: active ? theme.accentSoft : theme.cardBg,
                    }}
                  >
                    <div
                      className="text-[13px] truncate"
                      style={{
                        fontFamily: f.value,
                        color: active ? theme.accent : theme.heading,
                      }}
                    >
                      Cahier &amp; Notes 123
                    </div>
                    <div className="text-[10px] opacity-75 truncate mt-0.5">{f.label}</div>
                  </button>
                );
              })}
            </div>

            <div
              className="px-3 py-2 rounded-lg border text-sm truncate"
              style={{
                background: theme.cardBg,
                borderColor: theme.border,
                fontFamily: previewFontCss,
                fontSize: `${fontSize}px`,
                color: theme.heading,
              }}
            >
              Aperçu écriture : f(x) = ln(x) + C — Le cahier réaliste au stylo plume.
            </div>
          </div>

          {/* 3. Couverture Réaliste */}
          <div className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[12px]" style={{ color: theme.heading }}>
                <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                <span>Couverture Réaliste du Cahier</span>
              </div>
              {cover !== 'none' && (
                <input
                  type="text"
                  value={coverSub}
                  onChange={(e) => setCoverSub(e.target.value)}
                  placeholder="Sous-titre / Matière (ex: Cardiologie · Semestre 2)"
                  className="px-2.5 py-1 rounded-lg border text-[11px] bg-transparent outline-none w-72 max-w-full"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                />
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
              {NOTEBOOK_COVERS_CATALOG.map((cv) => {
                const active = cover === cv.id;
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => setCover(cv.id)}
                    className="rounded-xl border p-1.5 text-left space-y-1 cursor-pointer transition-all hover:opacity-95"
                    style={{
                      borderColor: active ? theme.accent : theme.border,
                      background: active ? theme.accentSoft : theme.cardBg,
                    }}
                  >
                    <div
                      className="w-full h-12 rounded-lg border relative overflow-hidden flex items-center justify-center text-[9.5px] font-bold"
                      style={{
                        background: cv.id === 'none' ? theme.appBg : cv.bgCss,
                        color: cv.id === 'none' ? theme.muted : cv.textHex,
                        borderColor: cv.accentHex,
                      }}
                    >
                      {cv.id === 'none' ? 'Aucune' : 'Aa'}
                      {cv.bindingKind === 'strap' && cv.id !== 'none' && (
                        <span className="absolute right-1.5 top-0 bottom-0 w-1" style={{ background: cv.accentHex }} />
                      )}
                    </div>
                    <div className="text-[10px] font-semibold truncate">{cv.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Panoplie des Types de Pages */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-[12px]" style={{ color: theme.heading }}>
                Panoplie de Types de Pages ({filteredTemplates.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {(['Toutes', 'Écriture', 'Études & Sciences', 'Médecine & Organisation'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                    style={{
                      borderColor: catFilter === cat ? theme.accent : theme.border,
                      background: catFilter === cat ? theme.accentSoft : theme.appBg,
                      color: catFilter === cat ? theme.accent : theme.muted,
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredTemplates.map((tpl) => {
                const active = template === tpl.id;
                const surf = getPaperSurfaceCss(tpl.id, tint, theme);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    className="text-left rounded-xl border p-2 space-y-1.5 cursor-pointer transition-all hover:opacity-95"
                    style={{
                      borderColor: active ? theme.accent : theme.border,
                      background: active ? theme.accentSoft : theme.appBg,
                      boxShadow: active ? `0 0 0 1px ${theme.accent}` : undefined,
                    }}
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
                      {active && (
                        <span
                          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white"
                          style={{ background: theme.accent }}
                        >
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      {(tpl.id === 'cornell' || tpl.id === 'cornell_grid') && (
                        <div className="absolute inset-x-0 bottom-0 h-5 border-t" style={{ borderColor: surf.marginHex }} />
                      )}
                    </div>
                    <div className="font-bold text-[11px] truncate" style={{ color: active ? theme.accent : theme.heading }}>
                      {tpl.label}
                    </div>
                    <div className="text-[10px] opacity-70 line-clamp-2 leading-tight">{tpl.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2">
            {hasActiveNote && onInsertPageBreak && (
              <button
                type="button"
                onClick={() => {
                  onInsertPageBreak();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg }}
              >
                <FilePlus2 className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                Ajouter une page (`&lt;!-- pagebreak --&gt;`)
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingDefault}
              onClick={async () => {
                setSavingDefault(true);
                try {
                  await onSaveAsDefault(payload);
                  onClose();
                } finally {
                  setSavingDefault(false);
                }
              }}
              className="px-3 py-1.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-50"
              style={{ borderColor: theme.border, background: theme.cardBg }}
            >
              Définir par défaut
            </button>
            {hasActiveNote && (
              <button
                type="button"
                onClick={() => {
                  onApplyToActiveNote(payload);
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                Appliquer à cette note
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

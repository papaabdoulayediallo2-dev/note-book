import React, { useMemo, useState } from 'react';
import { Brain, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import { parseInlineMarkdown } from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import {
  extractFlashcards,
  scheduleFlashcardReview,
  type FlashcardProgress,
} from '../utils/wikiFeatures';
import { InlineMathSpan } from './MathMermaidRenderer';

const SM2_STORAGE_KEY = 'cryptinel_notes_flashcards_sm2_v1';

function loadProgressMap(): Record<string, FlashcardProgress> {
  try {
    const raw = localStorage.getItem(SM2_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, FlashcardProgress>) : {};
  } catch {
    return {};
  }
}

interface NoteFlashcardsModalProps {
  notes: NoteRecord[];
  activeNoteId: string | null;
  theme: NotesThemePreset;
  onInsertSampleCard: (md: string) => void;
  onClose: () => void;
}

export const NoteFlashcardsModal: React.FC<NoteFlashcardsModalProps> = ({
  notes,
  activeNoteId,
  theme,
  onInsertSampleCard,
  onClose,
}) => {
  const [scope, setScope] = useState<'active' | 'all'>(activeNoteId ? 'active' : 'all');
  const [dueOnly, setDueOnly] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, FlashcardProgress>>(() => loadProgressMap());
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const cards = useMemo(() => {
    const all = extractFlashcards(notes, scope === 'active' ? activeNoteId : null);
    if (!dueOnly) return all;
    const now = Date.now();
    return all.filter((c) => (progressMap[c.id]?.dueAt ?? 0) <= now);
  }, [notes, scope, activeNoteId, dueOnly, progressMap]);

  const current = cards[Math.min(cardIdx, Math.max(0, cards.length - 1))] ?? null;

  const gradeCard = (quality: 0 | 1 | 2 | 3) => {
    if (!current) return;
    const nextEntry = scheduleFlashcardReview(progressMap[current.id], quality);
    const nextMap = { ...progressMap, [current.id]: nextEntry };
    setProgressMap(nextMap);
    try {
      localStorage.setItem(SM2_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore
    }
    setRevealed(false);
    setCardIdx((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
  };

  const renderRichText = (text: string) =>
    parseInlineMarkdown(text).map((seg, i) => {
      if (seg.kind === 'math') return <InlineMathSpan key={i} tex={seg.tex} theme={theme} />;
      if (seg.kind === 'code') return <code key={i} className="px-1 rounded font-mono" style={{ background: theme.appBg }}>{seg.text}</code>;
      if (seg.kind === 'text') return <React.Fragment key={i}>{seg.text}</React.Fragment>;
      if ('children' in seg) return <span key={i}>{seg.children.map((c) => ('text' in c ? c.text : '')).join('')}</span>;
      return null;
    });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Brain className="w-4 h-4" style={{ color: theme.accent }} />
            Répétition Espacée & Flashcards ({cards.length})
          </div>

          <div className="flex items-center gap-2">
            {activeNoteId && (
              <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                <button
                  type="button"
                  onClick={() => { setScope('active'); setCardIdx(0); setRevealed(false); }}
                  className="px-2 py-0.5 rounded font-semibold cursor-pointer"
                  style={{ background: scope === 'active' ? theme.accent : 'transparent', color: scope === 'active' ? '#fff' : theme.muted }}
                >
                  Note active
                </button>
                <button
                  type="button"
                  onClick={() => { setScope('all'); setCardIdx(0); setRevealed(false); }}
                  className="px-2 py-0.5 rounded font-semibold cursor-pointer"
                  style={{ background: scope === 'all' ? theme.accent : 'transparent', color: scope === 'all' ? '#fff' : theme.muted }}
                >
                  Tout le Wiki
                </button>
              </div>
            )}

            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={dueOnly} onChange={(e) => { setDueOnly(e.target.checked); setCardIdx(0); }} />
              <span>À réviser</span>
            </label>

            <button type="button" onClick={onClose} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {!current ? (
            <div className="p-6 rounded-xl border text-center space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <Sparkles className="w-7 h-7 mx-auto" style={{ color: theme.accent }} />
              <div className="font-bold text-sm" style={{ color: theme.heading }}>
                Aucune flashcard trouvée
              </div>
              <p className="opacity-75 max-w-md mx-auto">
                Ajoutez des lignes au format <code className="font-mono px-1 rounded" style={{ background: theme.cardBg }}>Question :: Réponse</code> (ou <code className="font-mono">Q: ...</code> / <code className="font-mono">R: ...</code>) dans vos notes, avec ou sans formules LaTeX.
              </p>
              <button
                type="button"
                onClick={() => {
                  onInsertSampleCard('\nQuelle est la dérivée de $x^2$ ? :: $2x$\n');
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                Insérer un exemple de flashcard
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] opacity-70">
                <span>Source : <strong>{current.noteTitle}</strong></span>
                <span>Carte {Math.min(cardIdx + 1, cards.length)} / {cards.length}</span>
              </div>

              <div
                className="min-h-[170px] rounded-2xl border p-6 flex flex-col items-center justify-center text-center space-y-4"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <div className="text-base font-bold" style={{ color: theme.heading }}>
                  {renderRichText(current.question)}
                </div>

                {revealed ? (
                  <div className="pt-4 border-t w-full text-sm" style={{ borderColor: theme.border }}>
                    {renderRichText(current.answer)}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="px-4 py-2 rounded-xl text-white font-semibold cursor-pointer"
                    style={{ background: theme.accent }}
                  >
                    Afficher la réponse
                  </button>
                )}
              </div>

              {revealed && (
                <div className="grid grid-cols-4 gap-2">
                  <button type="button" onClick={() => gradeCard(0)} className="py-2 rounded-xl border border-rose-500/40 text-rose-400 font-semibold cursor-pointer inline-flex items-center justify-center gap-1">
                    <RotateCcw className="w-3 h-3" /> À revoir
                  </button>
                  <button type="button" onClick={() => gradeCard(1)} className="py-2 rounded-xl border border-amber-500/40 text-amber-300 font-semibold cursor-pointer">
                    Difficile
                  </button>
                  <button type="button" onClick={() => gradeCard(2)} className="py-2 rounded-xl border border-sky-500/40 text-sky-300 font-semibold cursor-pointer">
                    Bien
                  </button>
                  <button type="button" onClick={() => gradeCard(3)} className="py-2 rounded-xl border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer inline-flex items-center justify-center gap-1">
                    <Check className="w-3 h-3" /> Facile
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

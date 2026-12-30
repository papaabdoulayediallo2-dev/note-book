import React, { useState } from 'react';
import { Copy, Plus, StickyNote, Trash2, X } from 'lucide-react';
import {
  resolveStickyPreset,
  STICKY_COLOR_PRESETS,
  type StickyColorPreset,
} from '../utils/notePlainHelper';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export { resolveStickyPreset, STICKY_COLOR_PRESETS, type StickyColorPreset };

export const StickyNoteCard: React.FC<{
  color: string;
  children: React.ReactNode;
  onCopy?: () => void;
  minWidth?: number;
  minHeight?: number;
}> = ({ color, children, onCopy, minWidth = 210, minHeight = 148 }) => {
  const preset = resolveStickyPreset(color);
  return (
    <div
      className="group relative flex flex-col justify-between p-3.5 pb-6 pr-5 shadow-md transition-transform hover:-translate-y-0.5 select-text"
      style={{
        minWidth: `${minWidth}px`,
        maxWidth: '280px',
        flex: '1 1 210px',
        minHeight: `${minHeight}px`,
        background: `linear-gradient(-45deg, transparent 13px, ${preset.stroke} 13px, ${preset.stroke} 14.5px, ${preset.fill} 14.5px)`,
        boxShadow: '0 8px 20px rgba(0, 0, 0, 0.25)',
        color: '#0f172a',
      }}
    >
      {/* Top, left, right & bottom crisp borders stopping neatly at the 18px folded corner */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-[1.5px]"
        style={{ background: preset.stroke }}
      />
      <div
        className="pointer-events-none absolute top-0 left-0 bottom-0 w-[1.5px]"
        style={{ background: preset.stroke }}
      />
      <div
        className="pointer-events-none absolute top-0 right-0 w-[1.5px]"
        style={{ bottom: '18px', background: preset.stroke }}
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 h-[1.5px]"
        style={{ right: '18px', background: preset.stroke }}
      />

      {/* Folded bottom-right corner matching Whiteboard SVG sticky note */}
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        className="pointer-events-none absolute bottom-0 right-0"
        aria-hidden="true"
      >
        <polygon points="0,18 0,0 18,0" fill="rgba(0, 0, 0, 0.16)" />
        <polyline
          points="0,18 0,0 18,0"
          fill="none"
          stroke={preset.stroke}
          strokeWidth="1.5"
        />
        <line x1="0" y1="18" x2="18" y2="0" stroke={preset.stroke} strokeWidth="1.5" />
      </svg>

      {onCopy && (
        <button
          type="button"
          onClick={onCopy}
          title="Copier le texte du Post-it"
          className="absolute top-1.5 right-1.5 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          style={{ background: 'rgba(15, 23, 42, 0.1)', color: '#0f172a' }}
        >
          <Copy className="w-3 h-3" />
        </button>
      )}

      <div className="text-[14px] leading-snug font-medium whitespace-pre-wrap break-words pr-3">
        {children}
      </div>
    </div>
  );
};

interface DraftStickyCard {
  color: StickyColorPreset['id'];
  text: string;
}

export const StickyNoteModal: React.FC<{
  theme: NotesThemePreset;
  initialText?: string;
  onInsert: (mdBlock: string) => void;
  onClose: () => void;
}> = ({ theme, initialText = '', onInsert, onClose }) => {
  const [cards, setCards] = useState<DraftStickyCard[]>([
    { color: 'green', text: initialText.trim() || 'Nouvelle note...' },
    ...(initialText.trim() ? [] : [{ color: 'yellow' as const, text: 'Nouvelle note...' }]),
  ]);

  const updateCard = (idx: number, patch: Partial<DraftStickyCard>) => {
    setCards((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const handleInsert = () => {
    const valid = cards.filter((c) => c.text.trim().length > 0);
    if (valid.length === 0) return;
    const headerColors = valid.map((c) => c.color).join(',');
    const body = valid.map((c) => c.text.trim()).join('\n===\n');
    onInsert(`\n\`\`\`sticky ${headerColors}\n${body}\n\`\`\`\n`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <StickyNote className="w-4 h-4" style={{ color: theme.accent }} />
            Insérer des Post-its colorés (coin plié)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {/* Live Folded Sticky Notes Preview */}
          <div
            className="p-4 rounded-xl border flex flex-wrap gap-4 items-stretch justify-center"
            style={{ background: theme.editorBg, borderColor: theme.border }}
          >
            {cards.map((c, idx) => (
              <StickyNoteCard key={idx} color={c.color} minWidth={185} minHeight={130}>
                {c.text || 'Nouvelle note...'}
              </StickyNoteCard>
            ))}
          </div>

          {/* Cards Editor */}
          <div className="space-y-3">
            {cards.map((card, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl border space-y-2"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold" style={{ color: theme.heading }}>
                    Post-it #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {STICKY_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateCard(idx, { color: preset.id })}
                        title={preset.label}
                        className="w-5 h-5 rounded-full cursor-pointer transition-transform hover:scale-110"
                        style={{
                          background: preset.fill,
                          border: `2px solid ${card.color === preset.id ? '#fff' : preset.stroke}`,
                          boxShadow: card.color === preset.id ? `0 0 0 2px ${preset.stroke}` : 'none',
                        }}
                      />
                    ))}
                    {cards.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCards((prev) => prev.filter((_, i) => i !== idx))}
                        title="Supprimer ce Post-it"
                        className="ml-2 p-1 rounded text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={card.text}
                  onChange={(e) => updateCard(idx, { text: e.target.value })}
                  placeholder="Texte du Post-it (supporte **gras**, *italique*, #tags...)..."
                  className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none resize-y"
                  style={{ borderColor: theme.border, color: theme.text }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={cards.length >= 6}
            onClick={() =>
              setCards((prev) => [
                ...prev,
                {
                  color: STICKY_COLOR_PRESETS[prev.length % STICKY_COLOR_PRESETS.length].id,
                  text: 'Nouvelle note...',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium cursor-pointer disabled:opacity-40"
            style={{ borderColor: theme.border, color: theme.accent }}
          >
            <Plus className="w-3.5 h-3.5" /> Ajouter un Post-it côte à côte
          </button>
        </div>

        <div className="px-4 py-3 border-t flex justify-end gap-2" style={{ borderColor: theme.border }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
            style={{ background: theme.accent }}
          >
            Insérer ({cards.length})
          </button>
        </div>
      </div>
    </div>
  );
};

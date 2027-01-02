import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Eraser, Search, Type } from 'lucide-react';
import {
  BODY_FONT_CATEGORIES,
  BODY_FONT_OPTIONS,
  findBodyFontPreset,
  type BodyFontCategory,
  type NotesThemePreset,
} from '../utils/tagIconsCatalog';

export interface WordFontToolbarProps {
  theme: NotesThemePreset;
  disabled?: boolean;
  activeWordFontId?: string | null;
  onMouseDownPreserve?: () => void;
  onApplyWordFont: (fontId: string) => void;
  onClearWordFont: () => void;
  onApplyPageFont?: (fontId: string) => void;
}

export const WordFontToolbar: React.FC<WordFontToolbarProps> = ({
  theme,
  disabled = false,
  activeWordFontId = null,
  onMouseDownPreserve,
  onApplyWordFont,
  onClearWordFont,
  onApplyPageFont,
}) => {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<'all' | BodyFontCategory>('all');
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 90, left: 24 });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const activePreset = useMemo(
    () => (activeWordFontId ? findBodyFontPreset(activeWordFontId) : null),
    [activeWordFontId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BODY_FONT_OPTIONS.filter((f) => {
      if (cat !== 'all' && f.category !== cat) return false;
      if (!q) return true;
      return f.label.toLowerCase().includes(q) || f.id.toLowerCase().includes(q);
    });
  }, [cat, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect && typeof window !== 'undefined') {
      const estW = Math.min(360, window.innerWidth - 16);
      setPos({
        top: Math.max(8, Math.min(window.innerHeight - 360, rect.bottom + 6)),
        left: Math.max(8, Math.min(window.innerWidth - estW - 8, rect.left)),
      });
    }
    setOpen(true);
  };

  return (
    <>
      <div
        data-word-font-toolbar="1"
        className="inline-flex items-center gap-0.5 rounded-lg border px-1 py-0.5"
        style={{
          borderColor: activePreset ? theme.accent : theme.border,
          background: activePreset ? theme.accentSoft : theme.appBg,
        }}
      >
        <button
          ref={btnRef}
          type="button"
          disabled={disabled}
          data-word-font-btn="1"
          onMouseDown={(e) => {
            e.preventDefault();
            onMouseDownPreserve?.();
          }}
          onClick={toggleOpen}
          title="Appliquer une police uniquement au mot / texte sélectionné (sans changer toute la page)"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer disabled:opacity-40"
          style={{ color: activePreset ? theme.accent : theme.text }}
        >
          <Type className="w-3 h-3" style={{ color: theme.accent }} />
          <span className="max-w-[96px] truncate">
            {activePreset ? activePreset.label.replace(/^✍️\s*/, '') : 'Police mot'}
          </span>
          <ChevronDown className="w-2.5 h-2.5 opacity-70" />
        </button>

        {activePreset && (
          <button
            type="button"
            disabled={disabled}
            onMouseDown={(e) => {
              e.preventDefault();
              onMouseDownPreserve?.();
            }}
            onClick={onClearWordFont}
            title="Retirer la police locale sur le mot / la sélection"
            className="p-0.5 rounded hover:bg-white/10 cursor-pointer disabled:opacity-40"
            style={{ color: theme.muted }}
          >
            <Eraser className="w-3 h-3" />
          </button>
        )}
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popRef}
            data-word-font-popover="1"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).tagName !== 'INPUT') {
                e.preventDefault();
              }
            }}
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              zIndex: 99995,
              width: 'min(360px, calc(100vw - 16px))',
              maxHeight: '72vh',
              background: theme.cardBg,
              borderColor: theme.border,
              color: theme.text,
            }}
            className="rounded-xl border shadow-2xl flex flex-col overflow-hidden text-xs"
          >
            <div className="p-2.5 border-b space-y-2" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold" style={{ color: theme.heading }}>
                  Police du mot sélectionné ({BODY_FONT_OPTIONS.length})
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onClearWordFont();
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, color: theme.muted, background: theme.cardBg }}
                >
                  <Eraser className="w-3 h-3" /> Par défaut
                </button>
              </div>

              <div
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg border"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <Search className="w-3 h-3 opacity-60" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher une police..."
                  className="w-full bg-transparent outline-none text-[11px]"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {BODY_FONT_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setCat(c.id)}
                    className="px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer"
                    style={{
                      borderColor: cat === c.id ? theme.accent : theme.border,
                      background: cat === c.id ? theme.accentSoft : theme.cardBg,
                      color: cat === c.id ? theme.accent : theme.muted,
                    }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-1">
              {filtered.map((f) => {
                const isSelected = activePreset?.id === f.id;
                return (
                  <div
                    key={f.id}
                    className="flex items-center gap-1 rounded-lg border px-2 py-1.5 transition-colors"
                    style={{
                      borderColor: isSelected ? theme.accent : theme.border,
                      background: isSelected ? theme.accentSoft : theme.appBg,
                    }}
                  >
                    <button
                      type="button"
                      data-word-font-option={f.id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onApplyWordFont(f.id);
                        setOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer hover:opacity-90"
                    >
                      <div className="text-[13px] truncate" style={{ fontFamily: f.value, color: theme.heading }}>
                        {f.label}
                      </div>
                      <div className="text-[10px] opacity-65 truncate" style={{ fontFamily: f.value }}>
                        Aa Bb Cc · Note-Book 123
                      </div>
                    </button>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />}
                    {onApplyPageFont && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onApplyPageFont(f.id);
                          setOpen(false);
                        }}
                        title="Appliquer aussi cette police à toute la page"
                        className="px-1.5 py-0.5 rounded border text-[9.5px] font-semibold cursor-pointer hover:opacity-85 shrink-0"
                        style={{ borderColor: theme.border, color: theme.muted, background: theme.cardBg }}
                      >
                        Page
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

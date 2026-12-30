import React, { useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Copy, Grid3X3, Search, Sparkles, Undo2, Redo2 } from 'lucide-react';
import {
  LATEX_SYMBOLS_CATALOG,
  LATEX_SYMBOL_CATEGORIES,
  type LatexSymbolCategory,
  type LatexSymbolItem,
} from '../utils/latexSymbolsCatalog';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { MathBlockView } from './MathMermaidRenderer';

interface LatexFreeFormulaEditorProps {
  theme: NotesThemePreset;
  value: string;
  onChange: (nextTex: string) => void;
  onSaveCustomFormula?: (name: string, tex: string) => void;
}

export const LatexFreeFormulaEditor: React.FC<LatexFreeFormulaEditorProps> = ({
  theme,
  value,
  onChange,
  onSaveCustomFormula,
}) => {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const [symCategory, setSymCategory] = useState<LatexSymbolCategory | 'all'>('all');
  const [symSearch, setSymSearch] = useState('');
  const [matRows, setMatRows] = useState(2);
  const [matCols, setMatCols] = useState(2);
  const [matEnv, setMatEnv] = useState<'pmatrix' | 'bmatrix' | 'vmatrix'>('pmatrix');
  const [customName, setCustomName] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const [history, setHistory] = useState<string[]>([value]);
  const [histIdx, setHistIdx] = useState(0);

  const commitTex = (next: string) => {
    if (next === value) return;
    const sliced = history.slice(0, histIdx + 1);
    sliced.push(next);
    if (sliced.length > 80) sliced.shift();
    setHistory(sliced);
    setHistIdx(sliced.length - 1);
    onChange(next);
  };

  const undo = () => {
    if (histIdx <= 0) return;
    const nextIdx = histIdx - 1;
    setHistIdx(nextIdx);
    onChange(history[nextIdx]);
  };

  const redo = () => {
    if (histIdx >= history.length - 1) return;
    const nextIdx = histIdx + 1;
    setHistIdx(nextIdx);
    onChange(history[nextIdx]);
  };

  const insertSnippet = (snippet: string, wrapTemplate?: string) => {
    const el = taRef.current;
    if (!el) {
      commitTex(value ? `${value} ${snippet}` : snippet);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    const selected = value.slice(start, end);
    const toInsert = selected && wrapTemplate
      ? wrapTemplate.replace('{SEL}', selected)
      : snippet;
    const needsLeadingSpace =
      start > 0 &&
      /[A-Za-z0-9]$/.test(value.slice(0, start)) &&
      toInsert.startsWith('\\') &&
      !selected;
    const finalInsert = needsLeadingSpace ? ` ${toInsert}` : toInsert;
    const next = value.slice(0, start) + finalInsert + value.slice(end);
    commitTex(next);

    requestAnimationFrame(() => {
      el.focus();
      // Place caret inside first `{...}` placeholder when present and nothing was wrapped
      const braceIdx = !selected ? finalInsert.indexOf('{') : -1;
      const pos = braceIdx >= 0 ? start + braceIdx + 1 : start + finalInsert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const insertMatrix = () => {
    const rowLines: string[] = [];
    for (let r = 0; r < matRows; r++) {
      const cells: string[] = [];
      for (let c = 0; c < matCols; c++) {
        cells.push(`a_{${r + 1}${c + 1}}`);
      }
      rowLines.push(cells.join(' & '));
    }
    insertSnippet(`\\begin{${matEnv}} ${rowLines.join(' \\\\ ')} \\end{${matEnv}}`);
  };

  const filteredSymbols = useMemo(() => {
    const q = symSearch.trim().toLowerCase();
    return LATEX_SYMBOLS_CATALOG.filter((s) => {
      if (symCategory !== 'all' && s.category !== symCategory) return false;
      if (!q) return true;
      return (
        s.label.toLowerCase().includes(q) ||
        s.tex.toLowerCase().includes(q) ||
        s.display.toLowerCase().includes(q)
      );
    });
  }, [symCategory, symSearch]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  const handleSaveCustom = () => {
    const trimmed = value.trim();
    if (!trimmed || !onSaveCustomFormula) return;
    onSaveCustomFormula(customName.trim() || `Ma formule (${trimmed.slice(0, 22)})`, trimmed);
    setCustomName('');
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1600);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ background: theme.editorBg }}>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* Live Math Rendering Canvas */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]" style={{ color: theme.muted }}>
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              Rendu visuel en direct
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={histIdx <= 0}
                onClick={undo}
                className="p-1 rounded border disabled:opacity-35 cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg }}
                title="Annuler"
              >
                <Undo2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={histIdx >= history.length - 1}
                onClick={redo}
                className="p-1 rounded border disabled:opacity-35 cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg }}
                title="Rétablir"
              >
                <Redo2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg }}
              >
                <Copy className="w-3 h-3" />
                {copied ? 'Copié ✓' : 'Copier LaTeX'}
              </button>
              <button
                type="button"
                onClick={() => commitTex('')}
                className="px-2 py-0.5 rounded border text-rose-400 cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg }}
              >
                Effacer
              </button>
            </div>
          </div>

          <MathBlockView tex={value || '\\text{Cliquez sur des symboles ci-dessous pour composer votre formule}'} theme={theme} />
        </div>

        {/* Editable Formula Input + Quick Save Custom Formula */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold" style={{ color: theme.muted }}>
              Zone d’édition (cliquez sur n’importe quel symbole pour l’insérer au curseur ou entourer la sélection) :
            </span>
            <textarea
              ref={taRef}
              rows={3}
              value={value}
              onChange={(e) => commitTex(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                  e.preventDefault();
                  if (e.shiftKey) redo();
                  else undo();
                } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                  e.preventDefault();
                  redo();
                }
              }}
              placeholder="Ex: \int_{0}^{+\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}"
              className="w-full p-2.5 rounded-xl border font-mono text-xs bg-transparent outline-none resize-y"
              style={{ borderColor: theme.accent, background: theme.cardBg, color: theme.heading }}
            />
          </div>

          {/* Matrix Generator + Save to My Formulas */}
          <div className="space-y-2.5 p-3 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1 font-semibold text-[11px]" style={{ color: theme.heading }}>
                <Grid3X3 className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                Générateur de Matrice
              </span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={matRows}
                  onChange={(e) => setMatRows(Math.max(1, Math.min(6, Number(e.target.value))))}
                  className="w-10 px-1 py-0.5 rounded border bg-transparent text-center"
                  style={{ borderColor: theme.border }}
                  title="Lignes"
                />
                <span>×</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={matCols}
                  onChange={(e) => setMatCols(Math.max(1, Math.min(6, Number(e.target.value))))}
                  className="w-10 px-1 py-0.5 rounded border bg-transparent text-center"
                  style={{ borderColor: theme.border }}
                  title="Colonnes"
                />
                <select
                  value={matEnv}
                  onChange={(e) => setMatEnv(e.target.value as 'pmatrix' | 'bmatrix' | 'vmatrix')}
                  className="px-1.5 py-0.5 rounded border text-[11px] outline-none cursor-pointer"
                  style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                >
                  <option value="pmatrix">( )</option>
                  <option value="bmatrix">[ ]</option>
                  <option value="vmatrix">| |</option>
                </select>
                <button
                  type="button"
                  onClick={insertMatrix}
                  className="px-2 py-0.5 rounded text-white font-semibold cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  Insérer
                </button>
              </div>
            </div>

            {onSaveCustomFormula && (
              <div className="flex items-center gap-1.5 pt-1 border-t" style={{ borderColor: theme.border }}>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Nom (ex: Mon théorème)..."
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg border bg-transparent outline-none text-[11px]"
                  style={{ borderColor: theme.border }}
                />
                <button
                  type="button"
                  disabled={!value.trim()}
                  onClick={handleSaveCustom}
                  className="px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                  style={{ borderColor: theme.accent, color: theme.accent, background: theme.accentSoft }}
                  title="Enregistrer cette formule dans « ⭐ Mes Formules »"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {savedFlag ? 'Sauvé ✓' : 'Sauvegarder'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Full Categorized LaTeX Symbol & Structure Palette */}
        <div className="p-3 rounded-xl border space-y-2.5" style={{ background: theme.cardBg, borderColor: theme.border }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-xs" style={{ color: theme.heading }}>
              Palette complète de symboles & structures LaTeX ({filteredSymbols.length} / {LATEX_SYMBOLS_CATALOG.length})
            </span>
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg border"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <Search className="w-3 h-3 opacity-60" />
              <input
                type="text"
                value={symSearch}
                onChange={(e) => setSymSearch(e.target.value)}
                placeholder="Chercher un symbole (alpha, intégrale, matrice, flèche, infini...)"
                className="bg-transparent outline-none w-56 text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1">
            {LATEX_SYMBOL_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSymCategory(c.id)}
                className="px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                style={{
                  background: symCategory === c.id ? theme.accentSoft : theme.appBg,
                  borderColor: symCategory === c.id ? theme.accent : theme.border,
                  color: symCategory === c.id ? theme.accent : theme.muted,
                }}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5 max-h-[220px] overflow-y-auto pr-1">
            {filteredSymbols.map((sym: LatexSymbolItem) => (
              <button
                key={sym.id}
                type="button"
                onClick={() => insertSnippet(sym.tex, sym.wrapTemplate)}
                title={`${sym.label}  —  ${sym.tex}`}
                className="p-1.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 hover:opacity-90 cursor-pointer text-center"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.heading }}
              >
                <span className="text-sm font-serif leading-tight">{sym.display}</span>
                <span className="text-[9px] truncate w-full opacity-65 font-mono">
                  {sym.tex.replace(/\\begin\{([^}]+)\}[\s\S]*/, '$1')}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

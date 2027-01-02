import React, { useMemo, useState } from 'react';
import { Code2, Search, X } from 'lucide-react';
import { CODE_LANGUAGES_CATALOG } from '../utils/codeLanguagesCatalog';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface CodeBlockPickerModalProps {
  theme: NotesThemePreset;
  onInsert: (codeFenceMarkdown: string) => void;
  onOpenInCodeMirror?: (langId: string, initialCode: string) => void;
  onClose: () => void;
}

export const CodeBlockPickerModal: React.FC<CodeBlockPickerModalProps> = ({
  theme,
  onInsert,
  onOpenInCodeMirror,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Tous');
  const [includeStarter, setIncludeStarter] = useState(true);
  const [customLang, setCustomLang] = useState('');

  const categories = [
    'Tous',
    'Web & Frontend',
    'Systèmes & Backend',
    'Python, Data & IA',
    'Bases de données & API',
    'Shell, DevOps & Config',
    'Mobile, Jeu & Science',
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CODE_LANGUAGES_CATALOG.filter((l) => {
      if (category !== 'Tous' && l.category !== category) return false;
      if (!q) return true;
      return (
        l.label.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const insertLanguage = (langId: string, snippet = '') => {
    const body = includeStarter && snippet ? snippet : '// Votre code ici...';
    onInsert(`\n\`\`\`${langId}\n${body}\n\`\`\`\n`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Code2 className="w-4 h-4" style={{ color: theme.accent }} />
            Insérer un bloc de code ({CODE_LANGUAGES_CATALOG.length}+ langages)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b space-y-2" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border flex-1 min-w-[180px]"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <Search className="w-3.5 h-3.5 opacity-60" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un langage (python, sql, rust, bash, docker, c++, php...)"
                className="w-full bg-transparent outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeStarter}
                onChange={(e) => setIncludeStarter(e.target.checked)}
                className="accent-rose-500"
              />
              <span>Inclure un exemple</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-1">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className="px-2 py-1 rounded-lg border font-medium cursor-pointer"
                style={{
                  background: category === c ? theme.accentSoft : theme.cardBg,
                  borderColor: category === c ? theme.accent : theme.border,
                  color: category === c ? theme.accent : theme.muted,
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 content-start" style={{ background: theme.listBg }}>
          {filtered.map((lang) => (
            <div
              key={lang.id}
              className="p-2.5 rounded-xl border text-left flex flex-col justify-between gap-2"
              style={{ background: theme.cardBg, borderColor: theme.border }}
            >
              <button
                type="button"
                onClick={() => insertLanguage(lang.id, lang.snippet)}
                className="text-left hover:opacity-90 cursor-pointer"
              >
                <div className="font-bold truncate" style={{ color: theme.heading }}>
                  {lang.label}
                </div>
                <div className="text-[10px] font-mono mt-0.5 truncate" style={{ color: theme.accent }}>
                  ```{lang.id}
                </div>
              </button>
              {onOpenInCodeMirror && (
                <button
                  type="button"
                  onClick={() => {
                    const body = includeStarter && lang.snippet ? lang.snippet : '// Votre code ici...';
                    onClose();
                    onOpenInCodeMirror(lang.id, body);
                  }}
                  className="px-2 py-0.5 rounded border text-[10px] font-semibold text-center hover:opacity-85 cursor-pointer"
                  style={{ borderColor: theme.border, color: theme.muted }}
                  title={`Écrire du ${lang.label} dans CodeMirror IDE`}
                >
                  CodeMirror IDE
                </button>
              )}
            </div>
          ))}
        </div>

        <div
          className="px-4 py-2.5 border-t flex flex-wrap items-center gap-2 shrink-0"
          style={{ borderColor: theme.border, background: theme.cardBg }}
        >
          <span style={{ color: theme.muted }}>Autre langage :</span>
          <input
            type="text"
            value={customLang}
            onChange={(e) => setCustomLang(e.target.value)}
            placeholder="ex: graphql, nix, prisma, assembly..."
            className="px-2.5 py-1 rounded-lg border bg-transparent outline-none flex-1 min-w-[160px]"
            style={{ borderColor: theme.border }}
          />
          {onOpenInCodeMirror && (
            <button
              type="button"
              onClick={() => {
                const targetLang = customLang.trim().toLowerCase() || 'python';
                onClose();
                onOpenInCodeMirror(targetLang, '');
              }}
              className="px-3 py-1 rounded-lg border font-semibold cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.accent, color: theme.accent }}
            >
              Ouvrir CodeMirror IDE
            </button>
          )}
          <button
            type="button"
            onClick={() => insertLanguage(customLang.trim().toLowerCase() || 'text')}
            className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer"
            style={{ background: theme.accent }}
          >
            Insérer bloc personnalisé
          </button>
        </div>
      </div>
    </div>
  );
};

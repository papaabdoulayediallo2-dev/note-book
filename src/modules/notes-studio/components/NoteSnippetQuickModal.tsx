import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  FileText,
  GripHorizontal,
  Plus,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { Snippet, SnippetFormField, TextExpanderConfig } from '../../../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { formatSnippetLivePreview } from '../utils/snippetExpand';

const QUICK_PREFIXES = ['\\', ';', '/', '!'];
const QUICK_VARS = [
  '{{Nom}}',
  '{{Champ|défaut}}',
  '{{Notes:multi}}',
  '{{iso_date}}',
  '{{date}}',
  '{{heure}}',
  '{{clipboard}}',
  '{{uuid_short}}',
  '{{pin:6}}',
  '{{username}}',
];
const CATEGORIES = ['Contact', 'Email', 'Identité', 'Liens', 'Travail', 'Dev', 'Productivité', 'Général'];

interface NoteSnippetQuickModalProps {
  theme: NotesThemePreset;
  snippets: Snippet[];
  config: TextExpanderConfig;
  initialContent?: string;
  onSaveSnippet: (snippet: Snippet) => Promise<Snippet[]>;
  onDeleteSnippet: (id: string) => Promise<Snippet[]>;
  onInsertSnippet: (snippet: Snippet) => Promise<void>;
  onClose: () => void;
}

export const NoteSnippetQuickModal: React.FC<NoteSnippetQuickModalProps> = ({
  theme,
  snippets,
  config,
  initialContent = '',
  onSaveSnippet,
  onDeleteSnippet,
  onInsertSnippet,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('\\');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Contact');
  const [content, setContent] = useState(initialContent);
  const [autoExpand, setAutoExpand] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return snippets;
    return snippets.filter(
      (s) =>
        s.keyword.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q),
    );
  }, [snippets, search]);

  const applyPrefix = (prefix: string) => {
    const clean = keyword.trim();
    if (!clean) {
      setKeyword(prefix);
      return;
    }
    if (QUICK_PREFIXES.includes(clean[0])) {
      setKeyword(prefix + clean.slice(1));
    } else {
      setKeyword(prefix + clean);
    }
  };

  const resetCreator = () => {
    setEditId(null);
    setKeyword('\\');
    setName('');
    setContent('');
    setCategory('Contact');
    setAutoExpand(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const kw = keyword.trim();
    if (kw.length < 2 || /\s/.test(kw)) {
      setStatusMsg({
        ok: false,
        text: 'Le mot-clé doit faire au moins 2 caractères sans espace (ex: \\email).',
      });
      return;
    }
    if (!content.trim()) {
      setStatusMsg({ ok: false, text: 'Saisissez le texte de remplacement.' });
      return;
    }
    setBusy(true);
    try {
      const existing = editId ? snippets.find((s) => s.id === editId) : null;
      await onSaveSnippet({
        id: editId ?? '',
        name: name.trim() || kw,
        keyword: kw,
        content,
        category: category || 'Général',
        auto_expand: autoExpand,
        usage_count: existing?.usage_count ?? 0,
      });
      setStatusMsg({
        ok: true,
        text: `Raccourci « ${kw} » enregistré (actif dans Notes Pro & Suite Pro).`,
      });
      resetCreator();
    } catch (err) {
      setStatusMsg({ ok: false, text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[86vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: theme.border, background: theme.sidebarBg }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Zap className="w-4 h-4" style={{ color: theme.accent }} />
            <span>Raccourcis Texte Suite Pro (ex: \email)</span>
            <span
              className="px-2 py-0.5 rounded text-[10px] font-mono"
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              {config.enabled
                ? config.trigger_mode === 'delimiter'
                  ? 'Espace / Tab'
                  : 'Instantané'
                : 'En pause'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:opacity-80 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 flex-1 min-h-0 overflow-y-auto">
          {/* Left: Create or Edit Shortcut */}
          <form onSubmit={handleSave} className="space-y-3 border rounded-xl p-3" style={{ borderColor: theme.border, background: theme.appBg }}>
            <div className="flex items-center justify-between font-semibold" style={{ color: theme.heading }}>
              <span className="inline-flex items-center gap-1.5">
                {editId ? <Edit3 className="w-3.5 h-3.5" style={{ color: theme.accent }} /> : <Plus className="w-3.5 h-3.5" style={{ color: theme.accent }} />}
                {editId ? 'Modifier le raccourci' : 'Créer un nouveau raccourci ici'}
              </span>
              {editId && (
                <button type="button" onClick={resetCreator} className="text-[11px] opacity-75 hover:opacity-100 cursor-pointer">
                  Annuler
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span style={{ color: theme.muted }}>Déclencheur (ex: \email, ;sig)</span>
                <div className="flex gap-1">
                  {QUICK_PREFIXES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => applyPrefix(p)}
                      className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer"
                      style={{
                        borderColor: keyword.startsWith(p) ? theme.accent : theme.border,
                        color: keyword.startsWith(p) ? theme.accent : theme.text,
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="\email"
                className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent font-mono outline-none"
                style={{ borderColor: theme.border }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nom (ex: Mon Email)"
                className="px-2.5 py-1.5 rounded-lg border bg-transparent outline-none"
                style={{ borderColor: theme.border }}
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-2 py-1.5 rounded-lg border outline-none cursor-pointer"
                style={{ borderColor: theme.border, background: theme.cardBg, color: theme.text }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap gap-1">
                {QUICK_VARS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setContent((c) => (c ? `${c} ${v}` : v))}
                    className="px-1.5 py-0.5 rounded border font-mono text-[10px] cursor-pointer hover:opacity-80"
                    style={{ borderColor: theme.border, color: theme.muted }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Valeur insérée (ex: mon.nom@gmail.com)"
                className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none resize-y"
                style={{ borderColor: theme.border }}
              />
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoExpand}
                onChange={(e) => setAutoExpand(e.target.checked)}
              />
              <span>Remplacement automatique dès la saisie (Notes Pro + Windows)</span>
            </label>

            {statusMsg && (
              <div
                className="px-2.5 py-1.5 rounded-lg border text-[11px]"
                style={{
                  borderColor: statusMsg.ok ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)',
                  color: statusMsg.ok ? '#10b981' : '#f87171',
                }}
              >
                {statusMsg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              style={{ background: theme.accent }}
            >
              <Check className="w-3.5 h-3.5" />
              {editId ? 'Mettre à jour le raccourci' : 'Enregistrer le raccourci'}
            </button>
          </form>

          {/* Right: Existing Suite Pro Shortcuts List */}
          <div className="flex flex-col min-h-0 space-y-2.5">
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border"
              style={{ borderColor: theme.border, background: theme.appBg }}
            >
              <Search className="w-3.5 h-3.5 opacity-60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer vos raccourcis (\email, ;sig...)..."
                className="bg-transparent outline-none flex-1"
              />
            </div>

            <div className="flex-1 min-h-[240px] max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {filtered.length === 0 ? (
                <div className="p-4 text-center opacity-60 border rounded-xl" style={{ borderColor: theme.border }}>
                  Aucun raccourci trouvé. Créez-en un à gauche (ex: <code className="font-mono">\email</code>).
                </div>
              ) : (
                filtered.map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-xl border flex items-start justify-between gap-2"
                    style={{ borderColor: theme.border, background: theme.appBg }}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <code
                          className="px-1.5 py-0.5 rounded font-mono font-bold text-[11px]"
                          style={{ background: theme.accentSoft, color: theme.accent }}
                        >
                          {s.keyword}
                        </code>
                        <span className="font-semibold truncate" style={{ color: theme.heading }}>
                          {s.name}
                        </span>
                        {s.auto_expand === false && (
                          <span className="text-[10px] opacity-60">(manuel)</span>
                        )}
                      </div>
                      <div className="text-[11px] opacity-75 truncate">{s.content}</div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await onInsertSnippet(s);
                          onClose();
                        }}
                        className="px-2 py-1 rounded text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                        title="Insérer dans la note au curseur"
                      >
                        Insérer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(s.id);
                          setKeyword(s.keyword);
                          setName(s.name);
                          setCategory(s.category || 'Général');
                          setContent(s.content);
                          setAutoExpand(s.auto_expand ?? true);
                        }}
                        className="p-1 rounded border hover:opacity-80 cursor-pointer"
                        style={{ borderColor: theme.border }}
                        title="Modifier"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSnippet(s.id)}
                        className="p-1 rounded border hover:opacity-80 cursor-pointer text-rose-400"
                        style={{ borderColor: theme.border }}
                        title="Supprimer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface NoteSnippetFormPromptModalProps {
  theme: NotesThemePreset;
  snippetName: string;
  snippetKeyword?: string;
  rawContent?: string;
  fields: SnippetFormField[];
  onSubmit: (values: Record<string, string>) => Promise<void>;
  onClose: () => void;
}

export const NoteSnippetFormPromptModal: React.FC<NoteSnippetFormPromptModalProps> = ({
  theme,
  snippetName,
  snippetKeyword,
  rawContent,
  fields,
  onSubmit,
  onClose,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, Math.round((window.innerWidth - 460) / 2)) : 120,
    y: typeof window !== 'undefined' ? Math.max(24, Math.round((window.innerHeight - 380) / 2)) : 120,
  }));

  const windowDragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  useEffect(() => {
    const init: Record<string, string> = {};
    for (const f of fields) {
      init[f.key] = f.default_value || '';
    }
    setValues(init);
  }, [fields]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!windowDragRef.current.active) return;
      const nx = Math.max(8, Math.min(window.innerWidth - 360, windowDragRef.current.ox + (e.clientX - windowDragRef.current.sx)));
      const ny = Math.max(8, Math.min(window.innerHeight - 200, windowDragRef.current.oy + (e.clientY - windowDragRef.current.sy)));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      windowDragRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const livePreview = useMemo(() => {
    if (!rawContent) {
      return fields.map((f) => values[f.key] || f.default_value || `[${f.label}]`).join(' · ');
    }
    return formatSnippetLivePreview(rawContent, values);
  }, [rawContent, fields, values]);

  const submitForm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const innerBg = theme.appBg;
  const showKeywordBadge = Boolean(
    snippetKeyword && snippetKeyword.trim() !== snippetName.trim(),
  );

  return (
    <div
      data-snippet-form-hud="1"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        zIndex: 9999,
        width: 'min(460px, calc(100vw - 24px))',
        maxHeight: '80vh',
        background: theme.cardBg,
        borderColor: theme.border,
        color: theme.text,
      }}
      className="rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
    >
      {/* Draggable HUD Header */}
      <div
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
          windowDragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
        }}
        className="px-3 py-2 border-b flex items-center justify-between gap-2 cursor-move select-none shrink-0"
        style={{ borderColor: theme.border, background: innerBg }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 shrink-0 opacity-60" />
          <FileText className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
          <span className="font-bold truncate" style={{ color: theme.heading }}>
            {snippetName}
          </span>
          {showKeywordBadge && (
            <span
              className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0"
              style={{ background: theme.accentSoft, color: theme.accent, border: `1px solid ${theme.accent}44` }}
            >
              {snippetKeyword}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-white/10 cursor-pointer shrink-0"
          title="Fermer (Échap)"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Form Fields + Live Preview */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitForm();
        }}
        className="flex-1 min-h-0 flex flex-col"
      >
        <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2.5">
          {fields.map((f, idx) => (
            <label key={f.key} className="block space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[11px]" style={{ color: theme.heading }}>{f.label}</span>
                {f.multiline && (
                  <span className="text-[9.5px] font-mono" style={{ color: theme.muted }}>
                    Ctrl+↵ Insérer
                  </span>
                )}
              </div>
              {f.multiline ? (
                <textarea
                  autoFocus={idx === 0}
                  rows={3}
                  value={values[f.key] ?? ''}
                  placeholder={f.default_value || `Tapez ${f.label.toLowerCase()}…`}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void submitForm();
                    }
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border outline-none text-xs"
                  style={{ borderColor: theme.accent, background: innerBg, color: theme.heading }}
                />
              ) : (
                <input
                  autoFocus={idx === 0}
                  type="text"
                  value={values[f.key] ?? ''}
                  placeholder={f.default_value || `Tapez ${f.label.toLowerCase()}…`}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border outline-none text-xs focus:ring-1"
                  style={{ borderColor: theme.accent, background: innerBg, color: theme.heading }}
                />
              )}
            </label>
          ))}

          {/* Live Formatted Preview */}
          <div className="pt-0.5 space-y-1">
            <div className="text-[10px] font-medium" style={{ color: theme.muted }}>
              Aperçu formaté
            </div>
            <div
              data-snippet-live-preview="1"
              className="px-2.5 py-1.5 rounded-lg border font-mono text-[10.5px] whitespace-pre-wrap max-h-24 overflow-y-auto"
              style={{ borderColor: theme.border, background: innerBg, color: theme.text }}
            >
              {livePreview}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-3.5 py-2 border-t flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.border, background: innerBg }}
        >
          <span className="text-[9.5px] font-mono" style={{ color: theme.muted }}>
            Tab Suiv. · Entrée / Ctrl+↵ Insérer · Échap
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg border font-medium cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-50"
              style={{ background: theme.accent }}
            >
              <Check className="w-3.5 h-3.5" />
              Insérer
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Command, FileSpreadsheet, FileText, Search, Sparkles, X } from 'lucide-react';
import { notesApi } from '../api';
import type { ExternalDocSearchHit, NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export interface NotesQuickCommand {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

interface NotesCommandPaletteProps {
  notes: NoteRecord[];
  commands: NotesQuickCommand[];
  theme: NotesThemePreset;
  onSelectNote: (note: NoteRecord) => void;
  onSelectExternalDoc?: (hit: ExternalDocSearchHit) => void;
  onClose: () => void;
}

export const NotesCommandPalette: React.FC<NotesCommandPaletteProps> = ({
  notes,
  commands,
  theme,
  onSelectNote,
  onSelectExternalDoc,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [docHits, setDocHits] = useState<ExternalDocSearchHit[]>([]);

  useEffect(() => {
    const raw = query.trim();
    if (!onSelectExternalDoc || raw.startsWith('>') || raw.length < 2) {
      setDocHits([]);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      notesApi
        .searchExternalDocs(raw)
        .then((res) => {
          if (!cancelled) setDocHits(res);
        })
        .catch(() => {
          if (!cancelled) setDocHits([]);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, onSelectExternalDoc]);

  const items = useMemo(() => {
    const raw = query.trim();
    const onlyCommands = raw.startsWith('>');
    const q = (onlyCommands ? raw.slice(1) : raw).trim().toLowerCase();

    const matchedCmds = commands
      .filter((c) => !q || c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
      .map((c) => ({
        kind: 'command' as const,
        id: `cmd:${c.id}`,
        title: c.label,
        subtitle: c.category,
        shortcut: c.shortcut,
        action: () => {
          onClose();
          c.run();
        },
      }));

    const matchedNotes = onlyCommands
      ? []
      : notes
          .filter((n) => !n.is_trashed)
          .filter(
            (n) =>
              !q ||
              n.title.toLowerCase().includes(q) ||
              n.tags.some((t) => t.toLowerCase().includes(q)) ||
              (!n.is_locked && n.content.toLowerCase().includes(q)),
          )
          .slice(0, 20)
          .map((n) => ({
            kind: 'note' as const,
            id: `note:${n.id}`,
            title: n.title || 'Sans titre',
            subtitle: n.tags.length > 0 ? n.tags.map((t) => `#${t}`).join(' ') : `${n.word_count} mots`,
            shortcut: n.is_pinned ? '📌' : undefined,
            action: () => {
              onSelectNote(n);
              onClose();
            },
          }));

    const matchedDocs =
      onlyCommands || !onSelectExternalDoc
        ? []
        : docHits.map((hit, idx) => ({
            kind: 'doc' as const,
            id: `doc:${hit.path}:${hit.page_or_section}:${idx}`,
            title: hit.name,
            subtitle: hit.snippet,
            shortcut: `${hit.ext.toUpperCase()} · p.${hit.page_or_section}`,
            action: () => {
              onSelectExternalDoc(hit);
              onClose();
            },
          }));

    return onlyCommands || !q
      ? [...matchedCmds, ...matchedNotes]
      : [...matchedNotes, ...matchedDocs, ...matchedCmds];
  }, [query, commands, notes, docHits, onSelectNote, onSelectExternalDoc, onClose]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-start justify-center pt-16 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3.5 py-2.5 border-b flex items-center gap-2" style={{ borderColor: theme.border }}>
          <Search className="w-4 h-4" style={{ color: theme.accent }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(Math.max(0, items.length - 1), i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[activeIdx]) {
                e.preventDefault();
                items[activeIdx].action();
              }
            }}
            placeholder="Aller à une note ou tapez > pour les commandes (Diaporama, Kanban, Exporter...)"
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: theme.heading }}
          />
          <button type="button" onClick={onClose} className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-1.5 space-y-0.5">
          {items.length === 0 ? (
            <div className="p-6 text-center opacity-60">Aucun résultat.</div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={item.action}
                className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer"
                style={{
                  background: idx === activeIdx ? theme.accentSoft : 'transparent',
                  color: idx === activeIdx ? theme.accent : theme.text,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.kind === 'command' ? (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                  ) : item.kind === 'doc' ? (
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" style={{ color: '#f59e0b' }} />
                  ) : (
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: idx === activeIdx ? theme.accent : theme.heading }}>
                      {item.title}
                    </div>
                    <div className="text-[10px] opacity-65 truncate">{item.subtitle}</div>
                  </div>
                </div>
                {item.shortcut && (
                  <span className="px-1.5 py-0.5 rounded border text-[10px] font-mono shrink-0" style={{ borderColor: theme.border }}>
                    {item.shortcut}
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        <div className="px-3.5 py-1.5 border-t flex items-center justify-between text-[10px] opacity-65" style={{ borderColor: theme.border }}>
          <span className="inline-flex items-center gap-1"><Command className="w-3 h-3" /> ↑/↓ Naviguer · Entrée Ouvrir · Échap Fermer</span>
          <span>Astuce : préfixe <code className="font-mono">&gt;</code> pour filtrer les actions</span>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { CheckSquare, ExternalLink, Search, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import { extractTasks } from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface GlobalTasksModalProps {
  notes: NoteRecord[];
  theme: NotesThemePreset;
  onToggleTask: (noteId: string, lineIndex: number) => Promise<void>;
  onJumpToNote: (noteId: string) => void;
  onClose: () => void;
}

export const GlobalTasksModal: React.FC<GlobalTasksModalProps> = ({
  notes,
  theme,
  onToggleTask,
  onJumpToNote,
  onClose,
}) => {
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('open');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const out: Array<{
      noteId: string;
      noteTitle: string;
      tags: string[];
      readOnly: boolean;
      lineIndex: number;
      checked: boolean;
      text: string;
      indent: number;
    }> = [];

    for (const n of notes) {
      if (n.is_trashed || n.is_archived || n.is_locked) continue;
      for (const t of extractTasks(n.content)) {
        out.push({
          noteId: n.id,
          noteTitle: n.title || 'Sans titre',
          tags: n.tags,
          readOnly: n.is_read_only,
          lineIndex: t.lineIndex,
          checked: t.checked,
          text: t.text,
          indent: t.indent,
        });
      }
    }
    return out;
  }, [notes]);

  const doneCount = items.filter((i) => i.checked).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === 'open' && it.checked) return false;
      if (filter === 'done' && !it.checked) return false;
      if (!q) return true;
      return (
        it.text.toLowerCase().includes(q) ||
        it.noteTitle.toLowerCase().includes(q) ||
        it.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, filter, query]);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-3"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <CheckSquare className="w-4 h-4" style={{ color: theme.accent }} />
            Tableau Global des Tâches ({doneCount}/{items.length} · {pct}%)
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b flex flex-wrap items-center gap-2" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border flex-1 min-w-[180px]" style={{ background: theme.appBg, borderColor: theme.border }}>
            <Search className="w-3.5 h-3.5 opacity-60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer par tâche, note ou #tag..."
              className="w-full bg-transparent outline-none"
            />
          </div>
          {(['open', 'done', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className="px-3 py-1 rounded-lg border font-medium cursor-pointer"
              style={{
                background: filter === f ? theme.accentSoft : theme.appBg,
                borderColor: filter === f ? theme.accent : theme.border,
                color: filter === f ? theme.accent : theme.muted,
              }}
            >
              {f === 'open' ? 'À faire' : f === 'done' ? 'Terminées' : 'Toutes'}
            </button>
          ))}
        </div>

        <div className="h-1.5 w-full bg-black/20">
          <div className="h-full transition-all" style={{ width: `${pct}%`, background: theme.accent }} />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
          {filtered.length === 0 ? (
            <div className="p-8 text-center opacity-60">Aucune tâche correspondante dans vos notes.</div>
          ) : (
            filtered.map((it) => (
              <div
                key={`${it.noteId}-${it.lineIndex}`}
                className="flex items-center gap-2.5 p-2.5 rounded-xl border"
                style={{
                  background: theme.appBg,
                  borderColor: theme.border,
                  marginLeft: `${Math.min(36, it.indent * 16)}px`,
                }}
              >
                <input
                  type="checkbox"
                  checked={it.checked}
                  disabled={it.readOnly}
                  onChange={() => onToggleTask(it.noteId, it.lineIndex)}
                  className="w-4 h-4 rounded accent-rose-500 cursor-pointer shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className={it.checked ? 'line-through opacity-55' : ''}>{it.text}</div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]" style={{ color: theme.muted }}>
                    <span>Note : {it.noteTitle}</span>
                    {it.tags.slice(0, 3).map((t) => (
                      <span key={t} style={{ color: theme.accent }}>
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onJumpToNote(it.noteId);
                    onClose();
                  }}
                  className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 shrink-0 cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, color: theme.accent }}
                >
                  Ouvrir <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

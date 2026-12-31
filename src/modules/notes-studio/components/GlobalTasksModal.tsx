import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckSquare, ExternalLink, Search, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import { extractWeeklyAgenda, type AgendaBucket } from '../utils/editorHelpers';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface GlobalTasksModalProps {
  notes: NoteRecord[];
  theme: NotesThemePreset;
  onToggleTask: (noteId: string, lineIndex: number) => Promise<void>;
  onJumpToNote: (noteId: string) => void;
  onClose: () => void;
}

const BUCKET_META: Array<{ id: AgendaBucket; label: string; color: string }> = [
  { id: 'overdue', label: 'En retard', color: '#ef4444' },
  { id: 'today', label: 'Aujourd’hui', color: '#f59e0b' },
  { id: 'this_week', label: 'Cette semaine (7 j)', color: '#3b82f6' },
  { id: 'later', label: 'À venir', color: '#10b981' },
  { id: 'unscheduled', label: 'Sans échéance', color: '#94a3b8' },
];

export const GlobalTasksModal: React.FC<GlobalTasksModalProps> = ({
  notes,
  theme,
  onToggleTask,
  onJumpToNote,
  onClose,
}) => {
  const [filter, setFilter] = useState<'agenda' | 'open' | 'done' | 'all'>('agenda');
  const [query, setQuery] = useState('');

  const items = useMemo(() => extractWeeklyAgenda(notes), [notes]);

  const doneCount = items.filter((i) => i.checked).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === 'open' && it.checked) return false;
      if (filter === 'agenda' && it.checked) return false;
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
            Agenda &amp; Tableau Global des Tâches ({doneCount}/{items.length} · {pct}%)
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
              placeholder="Filtrer par tâche, note, date ou #tag..."
              className="w-full bg-transparent outline-none"
            />
          </div>
          {(['agenda', 'open', 'done', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className="px-3 py-1 rounded-lg border font-medium cursor-pointer inline-flex items-center gap-1"
              style={{
                background: filter === f ? theme.accentSoft : theme.appBg,
                borderColor: filter === f ? theme.accent : theme.border,
                color: filter === f ? theme.accent : theme.muted,
              }}
            >
              {f === 'agenda' && <CalendarDays className="w-3 h-3" />}
              {f === 'agenda' ? 'Agenda semaine' : f === 'open' ? 'À faire' : f === 'done' ? 'Terminées' : 'Toutes'}
            </button>
          ))}
        </div>

        <div className="h-1.5 w-full bg-black/20">
          <div className="h-full transition-all" style={{ width: `${pct}%`, background: theme.accent }} />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="p-8 text-center opacity-60">Aucune tâche correspondante dans vos notes.</div>
          ) : filter === 'agenda' ? (
            BUCKET_META.map((bucket) => {
              const bucketItems = filtered.filter((it) => it.bucket === bucket.id);
              if (bucketItems.length === 0) return null;
              return (
                <div key={bucket.id} className="space-y-1.5">
                  <div className="flex items-center gap-2 px-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: bucket.color }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: bucket.color }} />
                    <span>{bucket.label}</span>
                    <span className="opacity-70">({bucketItems.length})</span>
                  </div>
                  {bucketItems.map((it) => (
                    <div
                      key={`${it.noteId}-${it.lineIndex}`}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border"
                      style={{
                        background: theme.appBg,
                        borderColor: theme.border,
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
                        <div>{it.text}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]" style={{ color: theme.muted }}>
                          <span>Note : {it.noteTitle}</span>
                          {it.dueDate && (
                            <span className="px-1.5 py-0.5 rounded font-mono font-semibold" style={{ background: `${bucket.color}22`, color: bucket.color }}>
                              {it.dueDate}{it.dueTime ? ` ${it.dueTime}` : ''}
                            </span>
                          )}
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
                        className="px-2 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer hover:opacity-80 shrink-0"
                        style={{ borderColor: theme.border }}
                      >
                        <ExternalLink className="w-3 h-3" /> Ouvrir
                      </button>
                    </div>
                  ))}
                </div>
              );
            })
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

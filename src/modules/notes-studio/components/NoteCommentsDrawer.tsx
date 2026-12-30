import React, { useState } from 'react';
import { Check, MessageSquarePlus, Reply, Trash2, X } from 'lucide-react';
import type { NoteComment, NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NoteCommentsDrawerProps {
  note: NoteRecord;
  initialQuote?: string;
  theme: NotesThemePreset;
  onSaveComments: (comments: NoteComment[]) => Promise<void>;
  onClose: () => void;
}

export const NoteCommentsDrawer: React.FC<NoteCommentsDrawerProps> = ({
  note,
  initialQuote = '',
  theme,
  onSaveComments,
  onClose,
}) => {
  const comments = note.comments ?? [];
  const [quote, setQuote] = useState(initialQuote);
  const [text, setText] = useState('');
  const [showResolved, setShowResolved] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const item: NoteComment = {
      id: `cmt_${Date.now().toString(36)}`,
      quote: quote.trim(),
      author: 'Vous',
      text: text.trim(),
      resolved: false,
      created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      replies: [],
    };
    await onSaveComments([item, ...comments]);
    setText('');
    setQuote('');
  };

  const visible = comments.filter((c) => showResolved || !c.resolved);

  return (
    <div
      className="w-80 shrink-0 border-l flex flex-col min-h-0 text-xs"
      style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.text }}
    >
      <div className="px-3 py-2.5 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
        <span className="font-bold flex items-center gap-1.5" style={{ color: theme.heading }}>
          <MessageSquarePlus className="w-4 h-4" style={{ color: theme.accent }} />
          Commentaires en marge ({comments.filter((c) => !c.resolved).length})
        </span>
        <button type="button" onClick={onClose} className="cursor-pointer opacity-70 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={addComment} className="p-3 border-b space-y-2" style={{ borderColor: theme.border }}>
        <input
          type="text"
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          placeholder="Passage surligné / extrait (optionnel)"
          className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none text-[11px]"
          style={{ borderColor: theme.border }}
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="Laisser un commentaire ou une suggestion sans modifier la note..."
          className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none text-xs resize-none"
          style={{ borderColor: theme.border }}
        />
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-[10px] opacity-75 cursor-pointer">
            <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} className="accent-rose-500" />
            Voir résolus
          </label>
          <button type="submit" className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer" style={{ background: theme.accent }}>
            Commenter
          </button>
        </div>
      </form>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
        {visible.length === 0 ? (
          <div className="text-center opacity-60 py-6">Aucun fil actif sur cette note.</div>
        ) : (
          visible.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border p-2.5 space-y-2"
              style={{
                background: theme.cardBg,
                borderColor: c.resolved ? theme.border : theme.accent,
                opacity: c.resolved ? 0.65 : 1,
              }}
            >
              {c.quote && (
                <div className="px-2 py-1 rounded border-l-2 italic text-[11px]" style={{ borderColor: theme.accent, background: theme.appBg }}>
                  « {c.quote} »
                </div>
              )}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-bold" style={{ color: theme.heading }}>{c.author}</span>
                  <span className="ml-1.5 text-[10px] opacity-60">{c.created_at}</span>
                  <p className="mt-0.5 leading-relaxed">{c.text}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void onSaveComments(
                        comments.map((x) => (x.id === c.id ? { ...x, resolved: !x.resolved } : x)),
                      );
                    }}
                    title={c.resolved ? 'Rouvrir' : 'Marquer comme résolu'}
                    className="p-1 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: c.resolved ? theme.muted : '#10b981' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void onSaveComments(comments.filter((x) => x.id !== c.id));
                    }}
                    title="Supprimer"
                    className="p-1 rounded hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {c.replies.length > 0 && (
                <div className="pl-2.5 border-l space-y-1.5" style={{ borderColor: theme.border }}>
                  {c.replies.map((r) => (
                    <div key={r.id} className="text-[11px]">
                      <span className="font-semibold" style={{ color: theme.heading }}>{r.author}</span>
                      <span className="ml-1 text-[9px] opacity-60">{r.created_at}</span>
                      <div>{r.text}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={replyDrafts[c.id] ?? ''}
                  onChange={(e) => setReplyDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                  placeholder="Répondre..."
                  className="flex-1 px-2 py-1 rounded border bg-transparent outline-none text-[11px]"
                  style={{ borderColor: theme.border }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = (replyDrafts[c.id] ?? '').trim();
                    if (!txt) return;
                    const next = comments.map((x) =>
                      x.id === c.id
                        ? {
                            ...x,
                            replies: [
                              ...x.replies,
                              {
                                id: `rep_${Date.now().toString(36)}`,
                                author: 'Vous',
                                text: txt,
                                created_at: new Date().toISOString().slice(11, 16),
                              },
                            ],
                          }
                        : x,
                    );
                    setReplyDrafts((d) => ({ ...d, [c.id]: '' }));
                    void onSaveComments(next);
                  }}
                  className="p-1 rounded border cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, color: theme.accent }}
                  title="Envoyer réponse"
                >
                  <Reply className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

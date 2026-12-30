import React, { useMemo, useState } from 'react';
import { Camera, History, RotateCcw, X } from 'lucide-react';
import type { NoteRecord, NoteRevision } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface VersionHistoryModalProps {
  note: NoteRecord;
  currentContent: string;
  theme: NotesThemePreset;
  onCreateSnapshot: () => Promise<void>;
  onRestoreRevision: (revisionId: string) => Promise<void>;
  onClose: () => void;
}

interface DiffLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split(/\r?\n/);
  const b = newText.split(/\r?\n/);
  const out: DiffLine[] = [];
  const maxLen = Math.max(a.length, b.length);
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i] });
      i += 1;
      j += 1;
    } else if (j < b.length && (i >= a.length || !a.slice(i, i + 4).includes(b[j]))) {
      out.push({ kind: 'added', text: b[j] });
      j += 1;
    } else if (i < a.length) {
      out.push({ kind: 'removed', text: a[i] });
      i += 1;
    }
    if (out.length > maxLen * 2 + 50) break;
  }
  return out;
}

export const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({
  note,
  currentContent,
  theme,
  onCreateSnapshot,
  onRestoreRevision,
  onClose,
}) => {
  const revisions: NoteRevision[] = note.snapshots ?? [];
  const [selectedId, setSelectedId] = useState<string>(revisions[0]?.id ?? '');
  const [busy, setBusy] = useState(false);

  const selected = useMemo(
    () => revisions.find((r) => r.id === selectedId) ?? revisions[0] ?? null,
    [revisions, selectedId],
  );

  const diffLines = useMemo(
    () => (selected ? computeLineDiff(selected.content, currentContent) : []),
    [selected, currentContent],
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-4xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <History className="w-4 h-4" style={{ color: theme.accent }} />
            Historique des versions — « {note.title} » ({revisions.length})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || note.is_locked}
              onClick={async () => {
                setBusy(true);
                try {
                  await onCreateSnapshot();
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3 py-1 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              style={{ background: theme.accent }}
            >
              <Camera className="w-3.5 h-3.5" /> Créer instantané
            </button>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {revisions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="font-semibold" style={{ color: theme.heading }}>
              Aucun instantané enregistré pour cette note
            </div>
            <p className="opacity-70 max-w-md mx-auto">
              Des instantanés automatiques sont créés lors de vos modifications majeures, ou cliquez sur « Créer instantané » ci-dessus avant un remaniement.
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <div
              className="w-60 shrink-0 border-r overflow-y-auto p-2 space-y-1.5"
              style={{ background: theme.sidebarBg, borderColor: theme.border }}
            >
              {revisions.map((rev) => {
                const active = rev.id === selected?.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setSelectedId(rev.id)}
                    className="w-full text-left p-2.5 rounded-xl border cursor-pointer"
                    style={{
                      background: active ? theme.accentSoft : theme.cardBg,
                      borderColor: active ? theme.accent : theme.border,
                    }}
                  >
                    <div className="font-bold" style={{ color: active ? theme.accent : theme.heading }}>
                      {rev.label}
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5">{rev.created_at.replace('T', ' ')}</div>
                    <div className="text-[10px] opacity-60">{rev.word_count} mot(s)</div>
                  </button>
                );
              })}
            </div>

            {selected && (
              <div className="flex-1 min-w-0 flex flex-col" style={{ background: theme.editorBg }}>
                <div
                  className="px-4 py-2 border-b flex items-center justify-between"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                >
                  <span>
                    Comparaison : <strong style={{ color: theme.accent }}>Version archivée</strong> vs{' '}
                    <strong style={{ color: '#10b981' }}>État actuel</strong>
                  </span>
                  <button
                    type="button"
                    disabled={busy || note.is_read_only || note.is_locked}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onRestoreRevision(selected.id);
                        onClose();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    style={{ background: theme.accent }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restaurer cette version
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-xs space-y-0.5">
                  {diffLines.map((d, idx) => (
                    <div
                      key={idx}
                      className="px-2 py-0.5 rounded whitespace-pre-wrap"
                      style={{
                        background:
                          d.kind === 'removed'
                            ? 'rgba(239,68,68,0.16)'
                            : d.kind === 'added'
                              ? 'rgba(16,185,129,0.16)'
                              : 'transparent',
                        color:
                          d.kind === 'removed'
                            ? '#fca5a5'
                            : d.kind === 'added'
                              ? '#6ee7b7'
                              : theme.text,
                      }}
                    >
                      <span className="inline-block w-4 opacity-70 select-none">
                        {d.kind === 'removed' ? '−' : d.kind === 'added' ? '+' : ' '}
                      </span>
                      {d.text || ' '}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

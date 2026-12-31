import React, { useMemo, useState } from 'react';
import { Camera, Columns, History, RotateCcw, X } from 'lucide-react';
import type { NoteRecord, NoteRevision } from '../types';
import { computeLcsDiff } from '../utils/editorHelpers';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface VersionHistoryModalProps {
  note: NoteRecord;
  currentContent: string;
  theme: NotesThemePreset;
  onCreateSnapshot: () => Promise<void>;
  onRestoreRevision: (revisionId: string) => Promise<void>;
  onClose: () => void;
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
  const [diffMode, setDiffMode] = useState<'side_by_side' | 'unified'>('side_by_side');
  const [busy, setBusy] = useState(false);

  const selected = useMemo(
    () => revisions.find((r) => r.id === selectedId) ?? revisions[0] ?? null,
    [revisions, selectedId],
  );

  const diffData = useMemo(
    () => (selected ? computeLcsDiff(selected.content, currentContent) : null),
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

            {selected && diffData && (
              <div className="flex-1 min-w-0 flex flex-col" style={{ background: theme.editorBg }}>
                <div
                  className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                >
                  <div className="flex items-center gap-2">
                    <span>
                      <strong style={{ color: '#fca5a5' }}>−{diffData.removedCount}</strong> /{' '}
                      <strong style={{ color: '#6ee7b7' }}>+{diffData.addedCount}</strong> lignes
                    </span>
                    <div className="inline-flex rounded-lg border overflow-hidden text-[10px]" style={{ borderColor: theme.border }}>
                      <button
                        type="button"
                        onClick={() => setDiffMode('side_by_side')}
                        className="px-2 py-0.5 cursor-pointer inline-flex items-center gap-1"
                        style={{
                          background: diffMode === 'side_by_side' ? theme.accentSoft : 'transparent',
                          color: diffMode === 'side_by_side' ? theme.accent : theme.muted,
                        }}
                      >
                        <Columns className="w-3 h-3" /> Côte-à-côte
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiffMode('unified')}
                        className="px-2 py-0.5 cursor-pointer"
                        style={{
                          background: diffMode === 'unified' ? theme.accentSoft : 'transparent',
                          color: diffMode === 'unified' ? theme.accent : theme.muted,
                        }}
                      >
                        Unifié
                      </button>
                    </div>
                  </div>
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

                {diffMode === 'side_by_side' ? (
                  <div className="flex-1 min-h-0 overflow-auto p-3 font-mono text-[11px]">
                    <div className="grid grid-cols-2 gap-1 font-sans text-[10px] font-bold uppercase mb-1.5 px-2" style={{ color: theme.muted }}>
                      <div>Version archivée ({selected.label})</div>
                      <div>État actuel</div>
                    </div>
                    <div className="space-y-0.5">
                      {diffData.sideBySide.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-1.5">
                          <div
                            className="flex items-start gap-2 px-2 py-0.5 rounded whitespace-pre-wrap break-words"
                            style={{
                              background:
                                row.kind === 'removed' || row.kind === 'changed'
                                  ? 'rgba(239,68,68,0.16)'
                                  : 'transparent',
                              color:
                                row.kind === 'removed' || row.kind === 'changed'
                                  ? '#fca5a5'
                                  : theme.text,
                            }}
                          >
                            <span className="w-6 shrink-0 text-right opacity-50 select-none">
                              {row.leftNum ?? ''}
                            </span>
                            <span className="flex-1 min-w-0">{row.leftText ?? ' '}</span>
                          </div>
                          <div
                            className="flex items-start gap-2 px-2 py-0.5 rounded whitespace-pre-wrap break-words"
                            style={{
                              background:
                                row.kind === 'added' || row.kind === 'changed'
                                  ? 'rgba(16,185,129,0.16)'
                                  : 'transparent',
                              color:
                                row.kind === 'added' || row.kind === 'changed'
                                  ? '#6ee7b7'
                                  : theme.text,
                            }}
                          >
                            <span className="w-6 shrink-0 text-right opacity-50 select-none">
                              {row.rightNum ?? ''}
                            </span>
                            <span className="flex-1 min-w-0">{row.rightText ?? ' '}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-xs space-y-0.5">
                    {diffData.unified.map((d, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 px-2 py-0.5 rounded whitespace-pre-wrap"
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
                        <span className="w-7 shrink-0 text-right opacity-50 select-none">
                          {d.oldLineNum ?? ''}
                        </span>
                        <span className="w-7 shrink-0 text-right opacity-50 select-none">
                          {d.newLineNum ?? ''}
                        </span>
                        <span className="inline-block w-4 opacity-70 select-none">
                          {d.kind === 'removed' ? '−' : d.kind === 'added' ? '+' : ' '}
                        </span>
                        <span className="flex-1 min-w-0">{d.text || ' '}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

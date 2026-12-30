import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Link2Off, Paperclip, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import type { NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { auditNotesVault } from '../utils/wikiFeatures';

interface VaultMaintenanceModalProps {
  notes: NoteRecord[];
  theme: NotesThemePreset;
  onJumpToNoteId: (noteId: string) => void;
  onCreateMissingNote: (title: string) => Promise<void>;
  onRemoveAttachment: (noteId: string, attachmentId: string) => Promise<void>;
  onTrashDuplicate: (noteId: string) => Promise<void>;
  onClose: () => void;
}

export const VaultMaintenanceModal: React.FC<VaultMaintenanceModalProps> = ({
  notes,
  theme,
  onJumpToNoteId,
  onCreateMissingNote,
  onRemoveAttachment,
  onTrashDuplicate,
  onClose,
}) => {
  const [tab, setTab] = useState<'links' | 'attachments' | 'duplicates'>('links');
  const report = useMemo(() => auditNotesVault(notes), [notes]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[85vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <ShieldCheck className="w-4 h-4" style={{ color: theme.accent }} />
            Maintenance & Santé du Coffre Wiki
          </div>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b flex gap-2" style={{ borderColor: theme.border }}>
          {[
            { id: 'links' as const, label: `Liens cassés (${report.brokenLinks.length})`, icon: <Link2Off className="w-3.5 h-3.5" /> },
            { id: 'attachments' as const, label: `PJ non référencées (${report.unlinkedAttachments.length})`, icon: <Paperclip className="w-3.5 h-3.5" /> },
            { id: 'duplicates' as const, label: `Doublons (${report.duplicates.length})`, icon: <Copy className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
              style={{
                borderColor: tab === t.id ? theme.accent : theme.border,
                background: tab === t.id ? theme.accentSoft : theme.appBg,
                color: tab === t.id ? theme.accent : theme.muted,
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2.5" style={{ background: theme.editorBg }}>
          {tab === 'links' && (
            report.brokenLinks.length === 0 ? (
              <div className="p-6 text-center opacity-75 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                Aucun lien cassé ! Tous vos `[[WikiLinks]]` et transclusions `![[...]]` sont valides.
              </div>
            ) : (
              report.brokenLinks.map((b, idx) => (
                <div key={`${b.sourceId}-${idx}`} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ background: theme.cardBg, borderColor: theme.border }}>
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-1.5" style={{ color: theme.heading }}>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <code className="font-mono" style={{ color: theme.accent }}>{b.raw}</code>
                    </div>
                    <div className="text-[11px] opacity-70">Dans : {b.sourceTitle}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => { onJumpToNoteId(b.sourceId); onClose(); }}
                      className="px-2 py-1 rounded border cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      Ouvrir source
                    </button>
                    {!b.section && (
                      <button
                        type="button"
                        onClick={() => void onCreateMissingNote(b.target)}
                        className="px-2 py-1 rounded text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Créer « {b.target} »
                      </button>
                    )}
                  </div>
                </div>
              ))
            )
          )}

          {tab === 'attachments' && (
            report.unlinkedAttachments.length === 0 ? (
              <div className="p-6 text-center opacity-75 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                Toutes vos pièces jointes sont référencées dans leurs notes.
              </div>
            ) : (
              report.unlinkedAttachments.map((a) => (
                <div key={a.attachmentId} className="p-3 rounded-xl border flex items-center justify-between gap-2" style={{ background: theme.cardBg, borderColor: theme.border }}>
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: theme.heading }}>{a.name}</div>
                    <div className="text-[11px] opacity-70">Note : {a.noteTitle} · {Math.max(1, Math.round(a.sizeBytes / 1024))} Ko</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => { onJumpToNoteId(a.noteId); onClose(); }} className="px-2 py-1 rounded border cursor-pointer" style={{ borderColor: theme.border }}>
                      Voir
                    </button>
                    <button type="button" onClick={() => void onRemoveAttachment(a.noteId, a.attachmentId)} className="px-2 py-1 rounded border text-rose-400 cursor-pointer inline-flex items-center gap-1" style={{ borderColor: theme.border }}>
                      <Trash2 className="w-3 h-3" /> Supprimer
                    </button>
                  </div>
                </div>
              ))
            )
          )}

          {tab === 'duplicates' && (
            report.duplicates.length === 0 ? (
              <div className="p-6 text-center opacity-75 flex flex-col items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                Aucun doublon détecté dans votre carnet.
              </div>
            ) : (
              report.duplicates.map((grp, i) => (
                <div key={i} className="p-3 rounded-xl border space-y-2" style={{ background: theme.cardBg, borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.heading }}>{grp.label}</div>
                  {grp.notes.map((n) => (
                    <div key={n.id} className="flex items-center justify-between gap-2 px-2 py-1 rounded" style={{ background: theme.appBg }}>
                      <span className="truncate">{n.title || 'Sans titre'} ({n.updatedAt.slice(0, 10)})</span>
                      <div className="flex gap-1.5 shrink-0">
                        <button type="button" onClick={() => { onJumpToNoteId(n.id); onClose(); }} className="px-2 py-0.5 rounded border cursor-pointer" style={{ borderColor: theme.border }}>
                          Ouvrir
                        </button>
                        <button type="button" onClick={() => void onTrashDuplicate(n.id)} className="px-2 py-0.5 rounded border text-rose-400 cursor-pointer" style={{ borderColor: theme.border }}>
                          Corbeille
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
};

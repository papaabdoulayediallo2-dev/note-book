import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Clock,
  Crop,
  ExternalLink,
  GitBranch,
  Info,
  Link2,
  ListTree,
  Paperclip,
  Pencil,
  Plus,
  ScanText,
  Trash2,
  X,
} from 'lucide-react';
import type { BacklinkHit, NoteAttachment, NoteRecord } from '../types';
import {
  extractHeadingsToc,
  extractTasks,
  type TaskLineItem,
  type TocHeading,
} from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface NotesInspectorDrawerProps {
  note: NoteRecord;
  allNotes?: NoteRecord[];
  content: string;
  backlinks: BacklinkHit[];
  theme: NotesThemePreset;
  onJumpToHeading: (headingId: string) => void;
  onJumpToNoteId: (noteId: string) => void;
  onToggleTask: (lineIndex: number) => void;
  onMoveTask: (lineIndex: number, dir: 'up' | 'down') => void;
  onInsertAttachmentInline?: (att: NoteAttachment) => void;
  onEditSketch?: (att: NoteAttachment) => void;
  onCropAttachment?: (att: NoteAttachment) => void;
  onRunOcr?: (att: NoteAttachment) => void;
  onOpenAttachmentOs?: (att: NoteAttachment) => void;
  onRemoveAttachment?: (att: NoteAttachment) => void;
  onClose?: () => void;
}

export const NotesInspectorDrawer: React.FC<NotesInspectorDrawerProps> = ({
  note,
  allNotes = [],
  content,
  backlinks,
  theme,
  onJumpToHeading,
  onJumpToNoteId,
  onToggleTask,
  onMoveTask,
  onInsertAttachmentInline,
  onEditSketch,
  onCropAttachment,
  onRunOcr,
  onOpenAttachmentOs,
  onRemoveAttachment,
  onClose,
}) => {
  const [tab, setTab] = useState<'toc' | 'backlinks' | 'tasks' | 'graph' | 'stats'>('toc');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('all');

  const toc: TocHeading[] = extractHeadingsToc(content);
  const allTasks: TaskLineItem[] = extractTasks(content);
  const filteredTasks = allTasks.filter((t) =>
    taskFilter === 'open' ? !t.checked : taskFilter === 'done' ? t.checked : true,
  );

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;
  const readMins = wordCount === 0 ? 0 : Math.max(1, Math.round(wordCount / 200));

  const tabs = [
    { id: 'toc' as const, label: 'Plan', icon: <ListTree className="w-3.5 h-3.5" />, count: toc.length },
    { id: 'backlinks' as const, label: 'Liens', icon: <Link2 className="w-3.5 h-3.5" />, count: backlinks.length },
    { id: 'tasks' as const, label: 'Tâches', icon: <CheckSquare className="w-3.5 h-3.5" />, count: allTasks.length },
    { id: 'graph' as const, label: 'Graphe', icon: <GitBranch className="w-3.5 h-3.5" />, count: 0 },
    { id: 'stats' as const, label: 'Infos', icon: <Info className="w-3.5 h-3.5" />, count: 0 },
  ];

  return (
    <aside
      className="w-full shrink-0 flex flex-col min-h-0"
      style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.text }}
    >
      <div className="flex items-stretch border-b shrink-0" style={{ borderColor: theme.border }}>
        <div className="grid grid-cols-5 flex-1 min-w-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="py-2 px-1 flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer border-b-2"
              style={{
                borderColor: tab === t.id ? theme.accent : 'transparent',
                color: tab === t.id ? theme.accent : theme.muted,
              }}
            >
              {t.icon}
              <span>
                {t.label}
                {t.count > 0 ? ` (${t.count})` : ''}
              </span>
            </button>
          ))}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Masquer l'inspecteur"
            className="px-2 hover:bg-white/10 cursor-pointer shrink-0 border-l"
            style={{ borderColor: theme.border, color: theme.muted }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 text-xs">
        {tab === 'toc' && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: theme.muted }}>
              Table des matières
            </div>
            {toc.length === 0 ? (
              <div className="opacity-60">Ajoutez `# Titre` ou `## Sous-titre`.</div>
            ) : (
              toc.map((h, i) => (
                <button
                  key={`${h.id}-${i}`}
                  type="button"
                  onClick={() => onJumpToHeading(h.id)}
                  className="w-full text-left py-1 px-2 rounded-lg hover:bg-white/5 cursor-pointer truncate"
                  style={{ paddingLeft: `${8 + (h.level - 1) * 10}px`, color: theme.text }}
                >
                  <span className="opacity-45 mr-1 font-mono text-[10px]">H{h.level}</span>
                  {h.text}
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'backlinks' && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
              Backlinks ({backlinks.length})
            </div>
            {backlinks.length === 0 ? (
              <div className="opacity-60 leading-relaxed">
                Aucune autre note ne mentionne <code className="px-1 rounded" style={{ background: theme.cardBg }}>[[{note.title}]]</code>.
              </div>
            ) : (
              backlinks.map((b) => (
                <button
                  key={b.source_id}
                  type="button"
                  onClick={() => onJumpToNoteId(b.source_id)}
                  className="w-full text-left p-2.5 rounded-xl border hover:opacity-90 cursor-pointer space-y-1"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  <div className="font-semibold truncate" style={{ color: theme.accent }}>
                    {b.source_title}
                  </div>
                  {b.snippet && (
                    <div className="text-[11px] line-clamp-2 opacity-75">{b.snippet}</div>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'tasks' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1">
              {(['all', 'open', 'done'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTaskFilter(f)}
                  className="flex-1 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                  style={{
                    background: taskFilter === f ? theme.accentSoft : theme.cardBg,
                    borderColor: taskFilter === f ? theme.accent : theme.border,
                    color: taskFilter === f ? theme.accent : theme.muted,
                  }}
                >
                  {f === 'all' ? 'Toutes' : f === 'open' ? 'À faire' : 'Faites'}
                </button>
              ))}
            </div>
            {filteredTasks.length === 0 ? (
              <div className="opacity-60">Aucune tâche correspondante dans cette note.</div>
            ) : (
              <div className="space-y-1.5">
                {filteredTasks.map((t) => (
                  <div
                    key={t.lineIndex}
                    className="p-2 rounded-lg border flex items-start gap-2"
                    style={{
                      background: theme.cardBg,
                      borderColor: theme.border,
                      marginLeft: `${Math.min(24, t.indent * 10)}px`,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={t.checked}
                      disabled={note.is_read_only}
                      onChange={() => onToggleTask(t.lineIndex)}
                      className="mt-0.5 accent-rose-500 cursor-pointer shrink-0"
                    />
                    <span className={`flex-1 min-w-0 break-words ${t.checked ? 'line-through opacity-55' : ''}`}>
                      {t.text}
                    </span>
                    {!note.is_read_only && (
                      <div className="flex flex-col gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onMoveTask(t.lineIndex, 'up')}
                          title="Monter la tâche"
                          className="opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveTask(t.lineIndex, 'down')}
                          title="Descendre la tâche"
                          className="opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'graph' && (() => {
          const activeTitleLow = note.title.trim().toLowerCase();
          const outgoingTargets: NoteRecord[] = [];
          const linkMatches = Array.from(content.matchAll(/!?\[\[([^\[\]\r\n|]+?)(?:#[^\]\r\n|]*)?(?:\|[^\]\r\n]*)?\]\]/g));
          const seenIds = new Set<string>([note.id]);
          for (const m of linkMatches) {
            const targetLow = m[1].trim().toLowerCase();
            const found = allNotes.find(
              (n) => !n.is_trashed && (n.title.trim().toLowerCase() === targetLow || n.id.toLowerCase() === targetLow),
            );
            if (found && !seenIds.has(found.id)) {
              seenIds.add(found.id);
              outgoingTargets.push(found);
            }
          }
          const incomingSources: NoteRecord[] = backlinks
            .map((b) => allNotes.find((n) => n.id === b.source_id))
            .filter((n): n is NoteRecord => Boolean(n) && !seenIds.has(n!.id) && Boolean(seenIds.add(n!.id)));
          const neighbors = [...outgoingTargets, ...incomingSources];
          if (neighbors.length === 0 && activeTitleLow) {
            return (
              <div className="opacity-65 leading-relaxed">
                Aucun voisin connecté. Ajoutez <code className="font-mono px-1 rounded" style={{ background: theme.cardBg }}>[[Une autre note]]</code> pour voir le graphe local ici.
              </div>
            );
          }
          return (
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
                Graphe local ({neighbors.length} voisins)
              </div>
              <svg viewBox="0 0 220 190" className="w-full rounded-xl border" style={{ background: theme.editorBg, borderColor: theme.border }}>
                {neighbors.map((nb, idx) => {
                  const angle = (idx / Math.max(1, neighbors.length)) * Math.PI * 2 - Math.PI / 2;
                  const nx = 110 + Math.cos(angle) * 70;
                  const ny = 95 + Math.sin(angle) * 65;
                  return (
                    <g key={nb.id} onClick={() => onJumpToNoteId(nb.id)} className="cursor-pointer">
                      <line x1={110} y1={95} x2={nx} y2={ny} stroke={theme.accent} strokeOpacity={0.6} strokeWidth={1.5} />
                      <circle cx={nx} cy={ny} r={10} fill={theme.cardBg} stroke={theme.accent} strokeWidth={1.5} />
                      <text x={nx} y={ny + 19} textAnchor="middle" fill={theme.text} fontSize={8.5}>
                        {(nb.title || 'Note').slice(0, 14)}
                      </text>
                    </g>
                  );
                })}
                <circle cx={110} cy={95} r={14} fill={theme.accent} />
                <text x={110} y={121} textAnchor="middle" fill={theme.heading} fontSize={9} fontWeight="bold">
                  {(note.title || 'Active').slice(0, 14)}
                </text>
              </svg>
            </div>
          );
        })()}

        {tab === 'stats' && (
          <div className="space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
              Statistiques & Métadonnées
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="text-[10px]" style={{ color: theme.muted }}>Mots</div>
                <div className="text-base font-bold" style={{ color: theme.heading }}>{wordCount}</div>
              </div>
              <div className="p-2.5 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="text-[10px]" style={{ color: theme.muted }}>Caractères</div>
                <div className="text-base font-bold" style={{ color: theme.heading }}>{charCount}</div>
              </div>
              <div className="p-2.5 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="text-[10px]" style={{ color: theme.muted }}>Temps de lecture</div>
                <div className="text-sm font-bold flex items-center gap-1" style={{ color: theme.accent }}>
                  <Clock className="w-3.5 h-3.5" /> {readMins} min
                </div>
              </div>
              <div className="p-2.5 rounded-xl border" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <div className="text-[10px]" style={{ color: theme.muted }}>Tâches</div>
                <div className="text-sm font-bold" style={{ color: theme.heading }}>
                  {allTasks.filter((t) => t.checked).length}/{allTasks.length}
                </div>
              </div>
            </div>
            <div className="p-2.5 rounded-xl border space-y-1 text-[11px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
              <div><span style={{ color: theme.muted }}>Modifiée :</span> {note.updated_at.replace('T', ' ')}</div>
              <div><span style={{ color: theme.muted }}>Créée :</span> {note.created_at.replace('T', ' ')}</div>
              <div className="truncate font-mono text-[10px] opacity-70">ID : {note.id}</div>
            </div>

            {note.attachments.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: theme.border }}>
                <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: theme.muted }}>
                  <Paperclip className="w-3 h-3" /> Croquis & Pièces jointes ({note.attachments.length})
                </div>
                {note.attachments.map((att) => {
                  const isVisual = att.kind === 'image' || att.kind === 'sketch';
                  return (
                    <div key={att.id} className="p-2 rounded-lg border flex items-center justify-between gap-1 text-[11px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
                      <span className="truncate flex-1" title={att.name}>{att.name}</span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {isVisual && onInsertAttachmentInline && !note.is_read_only && (
                          <button type="button" onClick={() => onInsertAttachmentInline(att)} className="p-1 rounded hover:bg-white/10 cursor-pointer" style={{ color: theme.accent }} title="Insérer dans la page">
                            <Plus className="w-3 h-3" />
                          </button>
                        )}
                        {att.kind === 'sketch' && onEditSketch && !note.is_read_only && (
                          <button type="button" onClick={() => onEditSketch(att)} className="p-1 rounded hover:bg-white/10 cursor-pointer" style={{ color: theme.accent }} title="Modifier croquis">
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        {isVisual && onCropAttachment && !note.is_read_only && (
                          <button type="button" onClick={() => onCropAttachment(att)} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="Recadrer">
                            <Crop className="w-3 h-3" />
                          </button>
                        )}
                        {(isVisual || att.kind === 'pdf') && onRunOcr && (
                          <button type="button" onClick={() => onRunOcr(att)} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="OCR">
                            <ScanText className="w-3 h-3" />
                          </button>
                        )}
                        {onOpenAttachmentOs && (
                          <button type="button" onClick={() => onOpenAttachmentOs(att)} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="Ouvrir">
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        {!note.is_read_only && onRemoveAttachment && (
                          <button type="button" onClick={() => onRemoveAttachment(att)} className="p-1 rounded hover:text-rose-400 cursor-pointer" title="Supprimer">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

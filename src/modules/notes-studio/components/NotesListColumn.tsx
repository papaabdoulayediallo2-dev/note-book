import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Folder,
  FolderInput,
  FolderPlus,
  GitMerge,
  Lock,
  Pencil,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteFolder, NoteRecord, NotesSidebarSection } from '../types';
import { computeVirtualWindow } from '../utils/listVirtualization';
import { extractHighlightedSnippet } from '../utils/wikiFeatures';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { ItemContextMenu, type SidebarListContextTarget } from './ItemContextMenu';

export interface FlattenedFolderOption {
  id: string;
  name: string;
  icon: string;
  depth: number;
  label: string;
}

export function flattenFoldersTree(folders: NoteFolder[]): FlattenedFolderOption[] {
  const byParent = new Map<string, NoteFolder[]>();
  const idSet = new Set(folders.map((f) => f.id));
  for (const f of folders) {
    const pid = f.parent_id && idSet.has(f.parent_id) && f.parent_id !== f.id ? f.parent_id : '__root__';
    const arr = byParent.get(pid) ?? [];
    arr.push(f);
    byParent.set(pid, arr);
  }
  const out: FlattenedFolderOption[] = [];
  const walk = (pid: string, depth: number, visited: Set<string>) => {
    const items = (byParent.get(pid) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    for (const f of items) {
      if (visited.has(f.id)) continue;
      visited.add(f.id);
      const pad = depth > 0 ? `${'  '.repeat(depth)}└ ` : '';
      out.push({
        id: f.id,
        name: f.name,
        icon: f.icon || '📁',
        depth,
        label: `${pad}${f.icon || '📁'} ${f.name}`,
      });
      walk(f.id, depth + 1, visited);
    }
  };
  walk('__root__', 0, new Set());
  return out;
}

interface NotesListColumnProps {
  allNotes: NoteRecord[];
  visibleNotes: NoteRecord[];
  folders: NoteFolder[];
  section: NotesSidebarSection;
  activeTag: string | null;
  activeFolderId: string | null;
  selectedId: string | null;
  searchQuery: string;
  theme: NotesThemePreset;
  listLimit: number;
  onIncreaseLimit: () => void;
  onSelectNote: (note: NoteRecord) => void;
  onSelectFolder: (folderId: string | null) => void;
  onCreateNoteInFolder: (folderId: string | null) => Promise<void>;
  onCreateFolder: (name: string, parentId?: string | null) => Promise<NoteFolder | void>;
  onRenameFolder: (id: string, name: string) => Promise<void>;
  onDeleteFolder: (id: string) => Promise<void>;
  onExportFolderBooklet?: (folder: NoteFolder, format: 'pdf' | 'docx') => void | Promise<void>;
  onMoveNotesToFolder: (noteIds: string[], folderId: string | null) => Promise<void>;
  onMergeNotes: (ids: string[]) => Promise<void>;
  onCreateSubpage?: (parentId: string) => void;
  onTogglePinNote?: (note: NoteRecord) => Promise<void>;
  onDuplicateNote?: (note: NoteRecord) => Promise<void>;
  onExportNote?: (note: NoteRecord) => void;
  onToggleReadOnlyNote?: (note: NoteRecord) => Promise<void>;
  onToggleArchiveNote?: (note: NoteRecord) => Promise<void>;
  onTrashNote?: (note: NoteRecord) => Promise<void>;
  onRestoreNote?: (note: NoteRecord) => Promise<void>;
  onDeleteNotePermanently?: (note: NoteRecord) => Promise<void>;
  onClose?: () => void;
}

export const NotesListColumn: React.FC<NotesListColumnProps> = ({
  allNotes,
  visibleNotes,
  folders,
  section,
  activeTag,
  activeFolderId,
  selectedId,
  searchQuery,
  theme,
  listLimit,
  onIncreaseLimit,
  onSelectNote,
  onSelectFolder,
  onCreateNoteInFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onExportFolderBooklet,
  onMoveNotesToFolder,
  onMergeNotes,
  onCreateSubpage,
  onTogglePinNote,
  onDuplicateNote,
  onExportNote,
  onToggleReadOnlyNote,
  onToggleArchiveNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNotePermanently,
  onClose,
}) => {
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showNewFolderBar, setShowNewFolderBar] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveMenuNoteId, setMoveMenuNoteId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<SidebarListContextTarget | null>(null);
  const [newSubfolderParentId, setNewSubfolderParentId] = useState<string | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const [virtualScrollTop, setVirtualScrollTop] = useState(0);
  const [virtualViewportHeight, setVirtualViewportHeight] = useState(560);

  const folderOptions = useMemo(() => flattenFoldersTree(folders), [folders]);
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const activeFolder = activeFolderId && activeFolderId !== '__unfiled__'
    ? folderById.get(activeFolderId) ?? null
    : null;

  const activeUnarchivedNotes = useMemo(
    () => allNotes.filter((n) => !n.is_trashed && !n.is_archived),
    [allNotes],
  );

  const folderNoteCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let unfiled = 0;
    for (const n of activeUnarchivedNotes) {
      if (!n.folder_id || !folderById.has(n.folder_id)) {
        unfiled += 1;
      } else {
        counts.set(n.folder_id, (counts.get(n.folder_id) ?? 0) + 1);
      }
    }
    return { counts, unfiled };
  }, [activeUnarchivedNotes, folderById]);

  const childFolders = useMemo(() => {
    if (section !== 'all' || activeTag) return [];
    const targetParent = activeFolder ? activeFolder.id : null;
    if (activeFolderId === '__unfiled__') return [];
    return folders
      .filter((f) => (f.parent_id ?? null) === targetParent)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [folders, activeFolder, activeFolderId, section, activeTag]);

  const submitNewFolder = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const parentId = newSubfolderParentId ?? (activeFolder ? activeFolder.id : null);
    await onCreateFolder(trimmed, parentId);
    setNewFolderName('');
    setNewSubfolderParentId(null);
    setShowNewFolderBar(false);
  };

  const handleBulkMove = async (targetFolderId: string | null) => {
    if (selectedIds.length === 0) return;
    await onMoveNotesToFolder(selectedIds, targetFolderId);
    setMultiSelectMode(false);
    setSelectedIds([]);
  };

  const handleDropOnFolder = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    setDragOverFolderId(null);
    const noteId = e.dataTransfer.getData('text/notebook-note-id') || e.dataTransfer.getData('text/plain');
    if (noteId) {
      await onMoveNotesToFolder([noteId], targetFolderId);
    }
  };

  const headerTitle = activeFolderId === '__unfiled__'
    ? `Sans dossier (${visibleNotes.length})`
    : activeFolder
    ? `${activeFolder.icon || '📁'} ${activeFolder.name} (${visibleNotes.length})`
    : activeTag
    ? `#${activeTag} (${visibleNotes.length})`
    : `${section.toUpperCase()} (${visibleNotes.length})`;

  return (
    <section
      className="w-full shrink-0 flex flex-col min-h-0"
      style={{ background: theme.listBg, borderColor: theme.border }}
    >
      {/* Header */}
      <div
        className="px-2.5 py-2 border-b text-[11px] flex items-center justify-between gap-1 shrink-0"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1">
          {activeFolderId && (
            <button
              type="button"
              onClick={() => onSelectFolder(activeFolder?.parent_id ?? null)}
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
              title={activeFolder?.parent_id ? 'Remonter au dossier parent' : 'Revenir à toutes les notes'}
              style={{ color: theme.accent }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="font-semibold tracking-wide truncate" title={headerTitle} style={{ color: activeFolderId ? theme.heading : theme.muted }}>
            {headerTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeFolder && (
            <button
              type="button"
              onClick={() => { void onCreateNoteInFolder(activeFolder.id); }}
              className="px-1.5 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.accent }}
              title={`Créer une note dans « ${activeFolder.name} »`}
            >
              <Plus className="w-3 h-3" /> Note
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewFolderBar((v) => !v)}
            className="px-1.5 py-0.5 rounded border text-[10px] font-medium inline-flex items-center gap-0.5 cursor-pointer hover:opacity-85"
            style={{
              borderColor: showNewFolderBar ? theme.accent : theme.border,
              color: showNewFolderBar ? theme.accent : theme.muted,
            }}
            title={activeFolder ? `Créer un sous-dossier dans « ${activeFolder.name} »` : 'Créer un nouveau dossier (cours, projet...)'}
          >
            <FolderPlus className="w-3 h-3" /> Dossier
          </button>
          <button
            type="button"
            onClick={() => {
              setMultiSelectMode((m) => !m);
              setSelectedIds([]);
            }}
            className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
            style={{
              borderColor: multiSelectMode ? theme.accent : theme.border,
              color: multiSelectMode ? theme.accent : theme.muted,
            }}
            title="Sélectionner plusieurs notes pour les déplacer dans un dossier ou fusionner"
          >
            {multiSelectMode ? 'Fin' : 'Sélect.'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Fermer / masquer la colonne des notes"
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: theme.muted }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline New Folder Creation Bar */}
      {showNewFolderBar && (
        <div
          className="px-2.5 py-2 border-b space-y-1.5 shrink-0"
          style={{ background: theme.cardBg, borderColor: theme.border }}
        >
          <div className="text-[10px] font-semibold flex items-center justify-between" style={{ color: theme.muted }}>
            <span>
              {activeFolder ? `Nouveau sous-dossier dans ${activeFolder.name}` : 'Nouveau dossier / cours'}
            </span>
            <button type="button" onClick={() => setShowNewFolderBar(false)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void submitNewFolder();
                } else if (e.key === 'Escape') {
                  setShowNewFolderBar(false);
                }
              }}
              placeholder="Ex : Cours Oracle SQL, Maths..."
              className="flex-1 min-w-0 px-2 py-1 rounded border text-xs bg-transparent outline-none"
              style={{ borderColor: theme.border, color: theme.text }}
            />
            <button
              type="button"
              onClick={() => { void submitNewFolder(); }}
              className="px-2 py-1 rounded text-[11px] font-semibold text-white cursor-pointer shrink-0"
              style={{ background: theme.accent }}
            >
              Créer
            </button>
          </div>
        </div>
      )}

      {/* Multi-select Bulk Actions Bar (Move to Folder / Merge) */}
      {multiSelectMode && (
        <div
          className="px-2.5 py-1.5 border-b flex items-center gap-1.5 flex-wrap shrink-0"
          style={{ background: theme.cardBg, borderColor: theme.border }}
        >
          <span className="text-[10px] font-semibold" style={{ color: theme.accent }}>
            {selectedIds.length} cochée(s)
          </span>
          {selectedIds.length > 0 && (
            <>
              <select
                value=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '__none__') {
                    void handleBulkMove(null);
                  } else if (v) {
                    void handleBulkMove(v);
                  }
                }}
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[10px] outline-none cursor-pointer"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
                title="Déplacer les notes cochées vers un dossier"
              >
                <option value="">Déplacer vers dossier…</option>
                <option value="__none__">📂 Retirer du dossier</option>
                {folderOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {selectedIds.length >= 2 && (
                <button
                  type="button"
                  onClick={async () => {
                    await onMergeNotes(selectedIds);
                    setMultiSelectMode(false);
                    setSelectedIds([]);
                  }}
                  className="px-1.5 py-0.5 rounded text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  style={{ background: theme.accent }}
                  title="Fusionner les notes cochées"
                >
                  <GitMerge className="w-3 h-3" /> Fusionner
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Scrollable Folders & Note Cards */}
      <div
        ref={listScrollRef}
        data-notes-virtual-list="1"
        className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5"
        onScroll={(e) => {
          const el = e.currentTarget;
          setVirtualScrollTop(el.scrollTop);
          if (el.clientHeight > 0 && el.clientHeight !== virtualViewportHeight) {
            setVirtualViewportHeight(el.clientHeight);
          }
          if (visibleNotes.length <= 50 && el.scrollTop + el.clientHeight >= el.scrollHeight - 80 && listLimit < visibleNotes.length) {
            onIncreaseLimit();
          }
        }}
      >
        {/* Subfolders / Course Folder Shelf inside List */}
        {section === 'all' && !activeTag && (childFolders.length > 0 || activeFolderId) && (
          <div className="space-y-1 pb-1.5 mb-1 border-b" style={{ borderColor: theme.border }}>
            {activeFolder && (
              <div className="flex items-center justify-between px-1.5 py-1 rounded-lg text-[10px]" style={{ background: theme.cardBg, color: theme.muted }}>
                <button
                  type="button"
                  onClick={() => onSelectFolder(null)}
                  className="hover:underline cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  Tous les dossiers
                </button>
                <div className="flex items-center gap-1">
                  {renamingFolderId === activeFolder.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && renameDraft.trim()) {
                          void onRenameFolder(activeFolder.id, renameDraft.trim());
                          setRenamingFolderId(null);
                        } else if (e.key === 'Escape') {
                          setRenamingFolderId(null);
                        }
                      }}
                      onBlur={() => setRenamingFolderId(null)}
                      className="px-1.5 py-0.5 rounded border text-[10px] bg-transparent outline-none w-28"
                      style={{ borderColor: theme.accent, color: theme.text }}
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(activeFolder.id);
                          setRenameDraft(activeFolder.name);
                        }}
                        title="Renommer ce dossier"
                        className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteFolder(activeFolder.id);
                          onSelectFolder(activeFolder.parent_id ?? null);
                        }}
                        title="Supprimer ce dossier (les notes sont conservées)"
                        className="p-0.5 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {childFolders.length > 0 && (
              <div className="space-y-1">
                {childFolders.map((f) => {
                  const cnt = folderNoteCounts.counts.get(f.id) ?? 0;
                  const isDragOver = dragOverFolderId === f.id;
                  return (
                    <div
                      key={f.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverFolderId(f.id);
                      }}
                      onDragLeave={() => setDragOverFolderId((cur) => (cur === f.id ? null : cur))}
                      onDrop={(e) => { void handleDropOnFolder(e, f.id); }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setContextMenu({ kind: 'folder', x: e.clientX, y: e.clientY, folder: f });
                      }}
                      className="group flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors"
                      style={{
                        background: isDragOver ? theme.accentSoft : theme.cardBg,
                        borderColor: isDragOver ? theme.accent : theme.border,
                        color: theme.heading,
                      }}
                      onClick={() => {
                        if (renamingFolderId !== f.id) onSelectFolder(f.id);
                      }}
                    >
                      <span className="text-sm shrink-0">{f.icon || '📁'}</span>
                      {renamingFolderId === f.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameDraft}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && renameDraft.trim()) {
                              void onRenameFolder(f.id, renameDraft.trim());
                              setRenamingFolderId(null);
                            } else if (e.key === 'Escape') {
                              setRenamingFolderId(null);
                            }
                          }}
                          onBlur={() => setRenamingFolderId(null)}
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-xs bg-transparent outline-none"
                          style={{ borderColor: theme.accent, color: theme.text }}
                        />
                      ) : (
                        <>
                          <span className="truncate font-semibold flex-1">{f.name}</span>
                          <span className="text-[10px] opacity-65">{cnt}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onCreateNoteInFolder(f.id);
                        }}
                        title={`Nouvelle note dans « ${f.name} »`}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer"
                        style={{ color: theme.accent }}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {visibleNotes.length === 0 ? (
          <div className="p-4 text-center text-xs opacity-65 space-y-2">
            <div>{activeFolder ? `Aucune note dans « ${activeFolder.name} ».` : 'Aucune note trouvée.'}</div>
            {activeFolder && (
              <button
                type="button"
                onClick={() => { void onCreateNoteInFolder(activeFolder.id); }}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{ borderColor: theme.accent, color: theme.accent }}
              >
                + Créer une note ici
              </button>
            )}
          </div>
        ) : (
          (() => {
            const effectiveNotes = visibleNotes.length > 50 ? visibleNotes : visibleNotes.slice(0, listLimit);
            const vWin = moveMenuNoteId
              ? { startIdx: 0, endIdx: effectiveNotes.length, topSpacerPx: 0, bottomSpacerPx: 0, isVirtualized: false }
              : computeVirtualWindow({
                  totalCount: effectiveNotes.length,
                  itemHeight: 94,
                  scrollTop: virtualScrollTop,
                  viewportHeight: virtualViewportHeight,
                  overscan: 6,
                  threshold: 50,
                });
            const windowedNotes = effectiveNotes.slice(vWin.startIdx, vWin.endIdx);
            return (
          <>
            {vWin.topSpacerPx > 0 && <div style={{ height: vWin.topSpacerPx }} aria-hidden="true" />}
            {windowedNotes.map((n) => {
              const selected = n.id === selectedId;
              const checkedMerge = selectedIds.includes(n.id);
              const hit = searchQuery.trim() && !n.is_locked ? extractHighlightedSnippet(n, searchQuery) : null;
              const noteFolder = n.folder_id ? folderById.get(n.folder_id) ?? null : null;
              const showMoveMenu = moveMenuNoteId === n.id;

              return (
                <div
                  key={n.id}
                  draggable={!multiSelectMode}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/notebook-note-id', n.id);
                    e.dataTransfer.setData('text/plain', n.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setContextMenu({ kind: 'note', x: e.clientX, y: e.clientY, note: n });
                  }}
                  className="group relative rounded-xl border transition-colors"
                  style={{
                    background: (multiSelectMode ? checkedMerge : selected) ? theme.accentSoft : theme.cardBg,
                    borderColor: (multiSelectMode ? checkedMerge : selected) ? theme.accent : theme.border,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (multiSelectMode) {
                        setSelectedIds((prev) =>
                          prev.includes(n.id) ? prev.filter((id) => id !== n.id) : [...prev, n.id],
                        );
                      } else {
                        onSelectNote(n);
                      }
                    }}
                    className="w-full text-left p-2.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 pr-5">
                      {multiSelectMode && (
                        <input
                          type="checkbox"
                          readOnly
                          checked={checkedMerge}
                          className="accent-rose-500 shrink-0"
                        />
                      )}
                      {n.is_pinned && <Pin className="w-3 h-3 shrink-0" style={{ color: theme.accent }} />}
                      {n.is_locked && <Lock className="w-3 h-3 shrink-0" style={{ color: theme.accent }} />}
                      <span className="text-xs font-bold truncate" style={{ color: theme.heading }}>
                        {n.title || 'Sans titre'}
                      </span>
                    </div>
                    <div className="text-[11px] line-clamp-2 mt-1 opacity-75">
                      {n.is_locked ? (
                        '🔒 Contenu chiffré AES-256'
                      ) : hit ? (
                        <>
                          {hit.source === 'ocr' && (
                            <span className="text-[9px] font-bold mr-1" style={{ color: theme.accent }}>
                              [OCR]
                            </span>
                          )}
                          {hit.before}
                          <mark
                            className="rounded px-0.5 font-semibold"
                            style={{ background: theme.accentSoft, color: theme.accent }}
                          >
                            {hit.match}
                          </mark>
                          {hit.after}
                        </>
                      ) : (
                        n.content.replace(/[#*`]/g, '').slice(0, 110)
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1.5 mt-1.5 text-[10px]" style={{ color: theme.muted }}>
                      <span className="truncate">{n.updated_at.slice(0, 10)}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {noteFolder && noteFolder.id !== activeFolderId && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[9px] font-medium max-w-[105px] truncate"
                            style={{ borderColor: theme.border, color: theme.accent }}
                            title={`Dossier : ${noteFolder.name}`}
                          >
                            <Folder className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{noteFolder.name}</span>
                          </span>
                        )}
                        {n.todo_total > 0 && (
                          <span style={{ color: theme.accent }}>
                            ☑ {n.todo_done}/{n.todo_total}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {!multiSelectMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMoveMenuNoteId((cur) => (cur === n.id ? null : n.id));
                      }}
                      title="Déplacer cette note dans un dossier"
                      className="absolute top-2 right-2 p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-white/10 cursor-pointer"
                      style={{ color: noteFolder ? theme.accent : theme.muted }}
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {showMoveMenu && (
                    <div
                      className="mt-1 mx-2 mb-2 p-2 rounded-lg border space-y-1 text-[11px]"
                      style={{ background: theme.appBg, borderColor: theme.accent }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: theme.muted }}>
                        <span>Classer dans un dossier :</span>
                        <button type="button" onClick={() => setMoveMenuNoteId(null)} className="cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await onMoveNotesToFolder([n.id], null);
                          setMoveMenuNoteId(null);
                        }}
                        className="w-full text-left px-2 py-1 rounded hover:bg-white/10 cursor-pointer"
                        style={{ color: !n.folder_id ? theme.accent : theme.text }}
                      >
                        📂 Sans dossier (Racine)
                      </button>
                      {folderOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={async () => {
                            await onMoveNotesToFolder([n.id], opt.id);
                            setMoveMenuNoteId(null);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-white/10 truncate cursor-pointer"
                          style={{ color: n.folder_id === opt.id ? theme.accent : theme.text }}
                        >
                          {opt.label}
                        </button>
                      ))}
                      {folderOptions.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMoveMenuNoteId(null);
                            setShowNewFolderBar(true);
                          }}
                          className="w-full text-left px-2 py-1 rounded hover:bg-white/10 cursor-pointer font-semibold"
                          style={{ color: theme.accent }}
                        >
                          + Créer votre premier dossier...
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {vWin.bottomSpacerPx > 0 && <div style={{ height: vWin.bottomSpacerPx }} aria-hidden="true" />}
            {!vWin.isVirtualized && listLimit < visibleNotes.length && (
              <button
                type="button"
                onClick={onIncreaseLimit}
                className="w-full py-1.5 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                style={{ borderColor: theme.border, color: theme.accent }}
              >
                Charger plus ({visibleNotes.length - listLimit} restantes)
              </button>
            )}
          </>
            );
          })()
        )}
      </div>

      <ItemContextMenu
        target={contextMenu}
        theme={theme}
        folders={folders}
        onClose={() => setContextMenu(null)}
        onOpenFolder={onSelectFolder}
        onCreateNoteInFolder={onCreateNoteInFolder}
        onCreateSubfolder={(pid) => {
          setNewSubfolderParentId(pid);
          setNewFolderName('');
          setShowNewFolderBar(true);
        }}
        onRenameFolder={(folder) => {
          setRenamingFolderId(folder.id);
          setRenameDraft(folder.name);
        }}
        onDeleteFolder={onDeleteFolder}
        onExportFolderBooklet={onExportFolderBooklet}
        onOpenNote={onSelectNote}
        onCreateSubpage={onCreateSubpage}
        onTogglePinNote={onTogglePinNote}
        onDuplicateNote={onDuplicateNote}
        onMoveNoteToFolder={(noteId, folderId) => onMoveNotesToFolder([noteId], folderId)}
        onExportNote={onExportNote}
        onToggleReadOnlyNote={onToggleReadOnlyNote}
        onToggleArchiveNote={onToggleArchiveNote}
        onTrashNote={onTrashNote}
        onRestoreNote={onRestoreNote}
        onDeleteNotePermanently={onDeleteNotePermanently}
      />
    </section>
  );
};

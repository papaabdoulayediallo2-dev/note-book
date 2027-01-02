import React, { useState } from 'react';
import {
  Archive,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Columns,
  FileCode2,
  FilePlus2,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  FolderPlus,
  Layers,
  Network,
  Pencil,
  Pin,
  Plus,
  Presentation,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  FolderPcFile,
  MountedDirNode,
  MountedFileItem,
  MountedFolderTree,
  NoteFolder,
  NoteRecord,
  NotesSidebarSection,
  TagMeta,
} from '../types';
import type { TagTreeNode } from '../utils/markdownEngine';
import { computeVirtualWindow } from '../utils/listVirtualization';
import { getTagGlyph, type NotesThemePreset } from '../utils/tagIconsCatalog';
import { ItemContextMenu, type SidebarListContextTarget } from './ItemContextMenu';

interface NotesSidebarProps {
  notes: NoteRecord[];
  visibleNotes?: NoteRecord[];
  folders?: NoteFolder[];
  folderFiles?: FolderPcFile[];
  externalDragOverFolderId?: string | null;
  tagTree: TagTreeNode[];
  tagMetas: Record<string, TagMeta>;
  section: NotesSidebarSection;
  activeTag: string | null;
  activeFolderId?: string | null;
  activeNoteId?: string | null;
  searchQuery: string;
  theme: NotesThemePreset;
  appGlyph: string;
  onSelectSection: (sec: NotesSidebarSection) => void;
  onSelectTag: (tag: string | null) => void;
  onSelectFolder?: (folderId: string | null) => void;
  onCreateFolder?: (name: string, parentId?: string | null) => Promise<NoteFolder | void>;
  onRenameFolder?: (id: string, name: string) => Promise<void>;
  onDeleteFolder?: (id: string) => Promise<void>;
  onExportFolderBooklet?: (folder: NoteFolder, format: 'pdf' | 'docx') => void | Promise<void>;
  onMoveNotesToFolder?: (noteIds: string[], folderId: string | null) => Promise<void>;
  onCreateNoteInFolder?: (folderId: string | null) => Promise<void>;
  onAddPcFilesToFolder?: (folderId: string | null) => Promise<void>;
  onDropHtmlFilesToFolder?: (files: FileList, folderId: string | null) => Promise<void>;
  onMovePcFileToFolder?: (fileId: string, folderId: string | null) => Promise<void>;
  onRemovePcFile?: (fileId: string) => Promise<void>;
  onRevealPcFile?: (path: string) => void;
  onSelectNote?: (note: NoteRecord) => void;
  onCreateSubpage?: (parentId: string) => void;
  onTogglePinNote?: (note: NoteRecord) => Promise<void>;
  onDuplicateNote?: (note: NoteRecord) => Promise<void>;
  onExportNote?: (note: NoteRecord) => void;
  onToggleReadOnlyNote?: (note: NoteRecord) => Promise<void>;
  onToggleArchiveNote?: (note: NoteRecord) => Promise<void>;
  onTrashNote?: (note: NoteRecord) => Promise<void>;
  onRestoreNote?: (note: NoteRecord) => Promise<void>;
  onDeleteNotePermanently?: (note: NoteRecord) => Promise<void>;
  onAppendSearchToken: (tok: string) => void;
  onCustomizeTag: (tagPath: string) => void;
  onOpenSettings: () => void;
  onOpenJournalToday: () => void;
  onOpenLessons?: () => void;
  onOpenDevopsLessons?: () => void;
  onEmptyTrash: () => void;
  mountedFolders?: MountedFolderTree[];
  mountedFiles?: MountedFileItem[];
  activeDocPath?: string | null;
  onMountExternalFolder?: () => void;
  onMountExternalFiles?: () => void;
  onRefreshMountedFolders?: () => void;
  onUnmountExternalFolder?: (folderId: string) => void;
  onUnmountExternalFile?: (path: string) => void;
  onOpenExternalDoc?: (file: MountedFileItem, openInSplit?: boolean) => void;
  onClose?: () => void;
}

const SPECIAL_FILTERS = [
  '@todo',
  '@done',
  '@images',
  '@pdf',
  '@sketch',
  '@locked',
  '@math',
  '@mermaid',
  '@today',
  '@yesterday',
  '@last7days',
];

export const NotesSidebar: React.FC<NotesSidebarProps> = ({
  notes,
  visibleNotes,
  folders = [],
  folderFiles = [],
  externalDragOverFolderId = null,
  tagTree,
  tagMetas,
  section,
  activeTag,
  activeFolderId = null,
  activeNoteId = null,
  searchQuery,
  theme,
  appGlyph,
  onSelectSection,
  onSelectTag,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onExportFolderBooklet,
  onMoveNotesToFolder,
  onCreateNoteInFolder,
  onAddPcFilesToFolder,
  onDropHtmlFilesToFolder,
  onMovePcFileToFolder,
  onRemovePcFile,
  onRevealPcFile,
  onSelectNote,
  onCreateSubpage,
  onTogglePinNote,
  onDuplicateNote,
  onExportNote,
  onToggleReadOnlyNote,
  onToggleArchiveNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNotePermanently,
  onAppendSearchToken,
  onCustomizeTag,
  onOpenSettings,
  onOpenJournalToday,
  onOpenLessons,
  onOpenDevopsLessons,
  onEmptyTrash,
  mountedFolders = [],
  mountedFiles = [],
  activeDocPath = null,
  onMountExternalFolder,
  onMountExternalFiles,
  onRefreshMountedFolders,
  onUnmountExternalFolder,
  onUnmountExternalFile,
  onOpenExternalDoc,
  onClose,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creatingFolderParentId, setCreatingFolderParentId] = useState<string | null | undefined>(undefined);
  const [newFolderDraft, setNewFolderDraft] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderDraft, setRenameFolderDraft] = useState('');
  const [searchListScrollTop, setSearchListScrollTop] = useState(0);
  const [dragTargetFolder, setDragTargetFolder] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<SidebarListContextTarget | null>(null);

  const activeNotes = notes.filter((n) => !n.is_trashed && !n.is_archived);
  const pinnedTags = Object.values(tagMetas).filter((m) => m.pinned);

  const counts = {
    all: activeNotes.length,
    todo: activeNotes.filter((n) => n.todo_total > 0).length,
    pinned: activeNotes.filter((n) => n.is_pinned).length,
    journal: notes.filter((n) => !n.is_trashed && n.is_journal).length,
    untagged: activeNotes.filter((n) => n.tags.length === 0).length,
    archive: notes.filter((n) => !n.is_trashed && n.is_archived).length,
    trash: notes.filter((n) => n.is_trashed).length,
  };

  const navItems: Array<{ id: NotesSidebarSection; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'all', label: 'Toutes les notes', count: counts.all, icon: <Layers className="w-4 h-4" /> },
    { id: 'todo', label: 'Tâches (@todo)', count: counts.todo, icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'pinned', label: 'Épinglées', count: counts.pinned, icon: <Pin className="w-4 h-4" /> },
    { id: 'journal', label: 'Journal', count: counts.journal, icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'untagged', label: 'Sans tag', count: counts.untagged, icon: <FileQuestion className="w-4 h-4" /> },
    { id: 'archive', label: 'Archives', count: counts.archive, icon: <Archive className="w-4 h-4" /> },
    { id: 'trash', label: 'Corbeille', count: counts.trash, icon: <Trash2 className="w-4 h-4" /> },
  ];

  const activeIdsSet = new Set(activeNotes.map((n) => n.id));
  const childrenByParent = new Map<string, NoteRecord[]>();
  for (const n of activeNotes) {
    const pid = n.parent_id && activeIdsSet.has(n.parent_id) && n.parent_id !== n.id ? n.parent_id : '__root__';
    const arr = childrenByParent.get(pid) ?? [];
    arr.push(n);
    childrenByParent.set(pid, arr);
  }

  const folderIdSet = new Set(folders.map((f) => f.id));
  const foldersByParent = new Map<string, NoteFolder[]>();
  for (const f of folders) {
    const pid = f.parent_id && folderIdSet.has(f.parent_id) && f.parent_id !== f.id ? f.parent_id : '__root__';
    const arr = foldersByParent.get(pid) ?? [];
    arr.push(f);
    foldersByParent.set(pid, arr);
  }
  const directFolderCount = new Map<string, number>();
  let unfiledCount = 0;
  for (const n of activeNotes) {
    if (!n.folder_id || !folderIdSet.has(n.folder_id)) {
      unfiledCount += 1;
    } else {
      directFolderCount.set(n.folder_id, (directFolderCount.get(n.folder_id) ?? 0) + 1);
    }
  }
  const pcFilesInFolder = new Map<string, FolderPcFile[]>();
  const rootPcFiles: FolderPcFile[] = [];
  for (const pf of folderFiles) {
    if (!pf.folder_id || !folderIdSet.has(pf.folder_id)) {
      rootPcFiles.push(pf);
      unfiledCount += 1;
    } else {
      const arr = pcFilesInFolder.get(pf.folder_id) ?? [];
      arr.push(pf);
      pcFilesInFolder.set(pf.folder_id, arr);
      directFolderCount.set(pf.folder_id, (directFolderCount.get(pf.folder_id) ?? 0) + 1);
    }
  }
  const countFolderRecursive = (fid: string, seen = new Set<string>()): number => {
    if (seen.has(fid)) return 0;
    seen.add(fid);
    let total = directFolderCount.get(fid) ?? 0;
    for (const sub of foldersByParent.get(fid) ?? []) {
      total += countFolderRecursive(sub.id, seen);
    }
    return total;
  };

  const handleDropNoteToFolder = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    setDragTargetFolder(null);
    const pcFileId = e.dataTransfer.getData('text/notebook-pc-file-id');
    if (pcFileId && onMovePcFileToFolder) {
      await onMovePcFileToFolder(pcFileId, targetFolderId);
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onDropHtmlFilesToFolder) {
      await onDropHtmlFilesToFolder(e.dataTransfer.files, targetFolderId);
      return;
    }
    if (!onMoveNotesToFolder) return;
    const noteId = e.dataTransfer.getData('text/notebook-note-id') || e.dataTransfer.getData('text/plain');
    if (noteId) {
      await onMoveNotesToFolder([noteId], targetFolderId);
    }
  };

  const submitSidebarNewFolder = async () => {
    const trimmed = newFolderDraft.trim();
    if (!trimmed || !onCreateFolder) return;
    await onCreateFolder(trimmed, creatingFolderParentId ?? null);
    setNewFolderDraft('');
    setCreatingFolderParentId(undefined);
  };

  const notesInFolder = new Map<string, NoteRecord[]>();
  const rootNotesUnfiled: NoteRecord[] = [];
  for (const n of activeNotes) {
    if (n.parent_id && activeIdsSet.has(n.parent_id) && n.parent_id !== n.id) {
      continue;
    }
    if (!n.folder_id || !folderIdSet.has(n.folder_id)) {
      rootNotesUnfiled.push(n);
    } else {
      const arr = notesInFolder.get(n.folder_id) ?? [];
      arr.push(n);
      notesInFolder.set(n.folder_id, arr);
    }
  }

  const renderNoteItemRow = (n: NoteRecord, depth = 0): React.ReactNode => {
    const kids = childrenByParent.get(n.id) ?? [];
    const hasKids = kids.length > 0;
    const isOpen = expanded[`pg_${n.id}`] ?? true;
    const selected = n.id === activeNoteId;
    return (
      <div key={n.id}>
        <div
          draggable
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
          className="group flex items-center gap-1 pr-1 py-1 rounded-lg text-xs cursor-pointer"
          style={{
            paddingLeft: `${6 + depth * 12}px`,
            background: selected ? theme.accentSoft : 'transparent',
            color: selected ? theme.accent : theme.text,
          }}
        >
          {hasKids ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((p) => ({ ...p, [`pg_${n.id}`]: !isOpen }));
              }}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
          ) : (
            <span className="w-3 shrink-0" />
          )}
          <button
            type="button"
            onClick={() => onSelectNote?.(n)}
            className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
          >
            <span className="text-[11px] shrink-0">{n.icon || (n.is_locked ? '🔒' : '📄')}</span>
            <span className="truncate">{n.title || 'Sans titre'}</span>
          </button>
          {onCreateSubpage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCreateSubpage(n.id);
              }}
              title="Créer une sous-page imbriquée"
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: theme.accent }}
            >
              <Plus className="w-3 h-3" />
            </button>
          )}
        </div>
        {hasKids && isOpen && kids.map((kid) => renderNoteItemRow(kid, depth + 1))}
      </div>
    );
  };

  const renderFolderTree = (parentId: string, depth = 0): React.ReactNode => {
    const list = (foldersByParent.get(parentId) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    if (list.length === 0 || depth > 6) return null;
    return list.map((f) => {
      const kids = foldersByParent.get(f.id) ?? [];
      const folderNotes = notesInFolder.get(f.id) ?? [];
      const folderPc = pcFilesInFolder.get(f.id) ?? [];
      const isOpen = expanded[`fld_${f.id}`] ?? true;
      const isSelected = activeFolderId === f.id;
      const isDragOver = dragTargetFolder === f.id || externalDragOverFolderId === f.id;
      const cnt = countFolderRecursive(f.id);

      return (
        <div key={f.id}>
          <div
            data-folder-drop-id={f.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragTargetFolder(f.id);
            }}
            onDragLeave={() => setDragTargetFolder((cur) => (cur === f.id ? null : cur))}
            onDrop={(e) => { void handleDropNoteToFolder(e, f.id); }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setContextMenu({ kind: 'folder', x: e.clientX, y: e.clientY, folder: f });
            }}
            className="group flex items-center gap-1 pr-1 py-1 rounded-lg text-xs cursor-pointer transition-colors"
            style={{
              paddingLeft: `${6 + depth * 12}px`,
              background: isDragOver || isSelected ? theme.accentSoft : 'transparent',
              color: isSelected ? theme.accent : theme.text,
              outline: isDragOver ? `1px dashed ${theme.accent}` : 'none',
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((p) => ({ ...p, [`fld_${f.id}`]: !isOpen }));
              }}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              title={isOpen ? 'Replier le dossier' : 'Déplier le dossier'}
            >
              {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>

            {renamingFolderId === f.id ? (
              <input
                type="text"
                autoFocus
                value={renameFolderDraft}
                onChange={(e) => setRenameFolderDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && renameFolderDraft.trim() && onRenameFolder) {
                    void onRenameFolder(f.id, renameFolderDraft.trim());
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
              <button
                type="button"
                onClick={() => {
                  setExpanded((p) => ({ ...p, [`fld_${f.id}`]: true }));
                  onSelectTag(null);
                  onSelectSection('all');
                  onSelectFolder?.(isSelected ? null : f.id);
                }}
                className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
              >
                <span className="text-xs shrink-0">{f.icon || '📁'}</span>
                <span className="truncate font-medium">{f.name}</span>
                <span className="ml-auto text-[10px] opacity-60">{cnt}</span>
              </button>
            )}

            {renamingFolderId !== f.id && (
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0">
                {onCreateNoteInFolder && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((p) => ({ ...p, [`fld_${f.id}`]: true }));
                      void onCreateNoteInFolder(f.id);
                    }}
                    title="Nouvelle note dans ce dossier"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
                {onAddPcFilesToFolder && (
                  <button
                    type="button"
                    data-folder-upload-btn={f.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((p) => ({ ...p, [`fld_${f.id}`]: true }));
                      void onAddPcFilesToFolder(f.id);
                    }}
                    title="Ajouter des fichiers du PC dans ce dossier (PDF, Word, PPTX, Excel, Code...)"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    <Upload className="w-3 h-3" />
                  </button>
                )}
                {onCreateFolder && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((p) => ({ ...p, [`fld_${f.id}`]: true }));
                      setCreatingFolderParentId(f.id);
                      setNewFolderDraft('');
                    }}
                    title="Créer un sous-dossier"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.muted }}
                  >
                    <FolderPlus className="w-3 h-3" />
                  </button>
                )}
                {onRenameFolder && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRenamingFolderId(f.id);
                      setRenameFolderDraft(f.name);
                    }}
                    title="Renommer le dossier"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.muted }}
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
                {onDeleteFolder && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeleteFolder(f.id);
                    }}
                    title="Supprimer le dossier (notes conservées)"
                    className="p-0.5 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {creatingFolderParentId === f.id && (
            <div className="flex items-center gap-1 pr-1 py-1" style={{ paddingLeft: `${18 + depth * 12}px` }}>
              <input
                type="text"
                autoFocus
                value={newFolderDraft}
                onChange={(e) => setNewFolderDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void submitSidebarNewFolder();
                  } else if (e.key === 'Escape') {
                    setCreatingFolderParentId(undefined);
                  }
                }}
                placeholder="Sous-dossier..."
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[11px] bg-transparent outline-none"
                style={{ borderColor: theme.accent, color: theme.text }}
              />
            </div>
          )}

          {isOpen && (
            <div>
              {kids.length > 0 && renderFolderTree(f.id, depth + 1)}
              {folderNotes.map((n) => renderNoteItemRow(n, depth + 1))}
              {folderPc.map((pf) => renderFolderPcFileRow(pf, 22 + depth * 12))}
              {kids.length === 0 && folderNotes.length === 0 && folderPc.length === 0 && (
                <div className="text-[10px] opacity-45 py-0.5" style={{ paddingLeft: `${22 + depth * 12}px` }}>
                  Dossier vide
                </div>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  const renderExternalFileIcon = (kind: string) => {
    switch (kind) {
      case 'pdf':
        return <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
      case 'word':
        return <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
      case 'ppt':
        return <Presentation className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
      case 'excel':
        return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'code':
      case 'markdown':
        return <FileCode2 className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />;
      default:
        return <FileText className="w-3.5 h-3.5 opacity-70 shrink-0" />;
    }
  };

  const renderFolderPcFileRow = (pf: FolderPcFile, paddingLeft: number): React.ReactNode => {
    const isSelected = activeDocPath === pf.path;
    return (
      <div
        key={pf.id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/notebook-pc-file-id', pf.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setContextMenu({ kind: 'pc_file', x: e.clientX, y: e.clientY, file: pf });
        }}
        className="group flex items-center gap-1 pr-1 py-1 rounded-lg text-xs cursor-pointer hover:bg-white/5"
        style={{
          paddingLeft: `${paddingLeft}px`,
          background: isSelected ? theme.accentSoft : 'transparent',
          color: isSelected ? theme.accent : theme.text,
        }}
      >
        <button
          type="button"
          onClick={() => onOpenExternalDoc?.(pf, false)}
          className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
          title={`${pf.name} (${pf.path}) — Cliquer pour ouvrir`}
        >
          {renderExternalFileIcon(pf.kind)}
          <span className="truncate">{pf.name}</span>
        </button>
        {onOpenExternalDoc && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenExternalDoc(pf, true);
            }}
            title="Ouvrir à côté en Split"
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
            style={{ color: theme.accent }}
          >
            <Columns className="w-3 h-3" />
          </button>
        )}
        {onRemovePcFile && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void onRemovePcFile(pf.id);
            }}
            title="Retirer du dossier"
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  const renderExternalFileRow = (f: MountedFileItem, paddingLeft: number, onRemove?: () => void): React.ReactNode => {
    const isSelected = activeDocPath === f.path;
    return (
      <div
        key={f.path}
        className="group flex items-center gap-1 pr-1 py-1 rounded-lg text-xs cursor-pointer hover:bg-white/5"
        style={{
          paddingLeft: `${paddingLeft}px`,
          background: isSelected ? theme.accentSoft : 'transparent',
          color: isSelected ? theme.accent : theme.text,
        }}
      >
        <button
          type="button"
          onClick={() => onOpenExternalDoc?.(f, false)}
          className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
          title={`${f.name} — Cliquer pour ouvrir`}
        >
          {renderExternalFileIcon(f.kind)}
          <span className="truncate">{f.name}</span>
        </button>
        {onOpenExternalDoc && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenExternalDoc(f, true);
            }}
            title="Ouvrir à côté en Split"
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
            style={{ color: theme.accent }}
          >
            <Columns className="w-3 h-3" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="Retirer ce fichier de l’explorateur"
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  };

  const renderMountedDirNode = (node: MountedDirNode, depth = 0): React.ReactNode => {
    const key = `ext_${node.path}`;
    const isOpen = expanded[key] ?? depth === 0;
    return (
      <div key={node.path}>
        {depth > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((p) => ({ ...p, [key]: !isOpen }))}
            className="w-full flex items-center gap-1 pr-1 py-1 rounded-lg text-xs cursor-pointer hover:bg-white/5 text-left"
            style={{ paddingLeft: `${6 + depth * 11}px`, color: theme.text }}
          >
            {isOpen ? <ChevronDown className="w-3 h-3 opacity-60 shrink-0" /> : <ChevronRight className="w-3 h-3 opacity-60 shrink-0" />}
            <span className="text-xs shrink-0">📁</span>
            <span className="truncate font-medium">{node.name}</span>
          </button>
        )}
        {isOpen && (
          <div>
            {node.dirs.map((d) => renderMountedDirNode(d, depth + 1))}
            {node.files.map((f) => renderExternalFileRow(f, (depth > 0 ? 18 : 10) + depth * 11))}
          </div>
        )}
      </div>
    );
  };

  const renderTreeNodes = (nodes: TagTreeNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      const hasChildren = node.children.length > 0;
      const isOpen = expanded[node.fullPath] ?? true;
      const isSelected = activeTag === node.fullPath;
      const meta = node.meta ?? tagMetas[node.fullPath];
      const glyph = getTagGlyph(meta?.icon);
      const color = meta?.color ?? theme.accent;

      return (
        <div key={node.fullPath}>
          <div
            className="group flex items-center gap-1 pr-1.5 py-1 rounded-lg text-xs cursor-pointer"
            style={{
              paddingLeft: `${8 + depth * 12}px`,
              background: isSelected ? theme.accentSoft : 'transparent',
              color: isSelected ? theme.accent : theme.text,
            }}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((p) => ({ ...p, [node.fullPath]: !isOpen }));
                }}
                className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              >
                {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => onSelectTag(isSelected ? null : node.fullPath)}
              className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
            >
              <span className="text-xs shrink-0" style={{ color }}>
                {glyph}
              </span>
              <span className="truncate font-medium">{node.segment}</span>
              <span className="ml-auto text-[10px] opacity-60">{node.totalCount}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCustomizeTag(node.fullPath);
              }}
              title="Personnaliser icône, couleur ou renommer"
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: theme.muted }}
            >
              <SlidersHorizontal className="w-3 h-3" />
            </button>
          </div>
          {hasChildren && isOpen && renderTreeNodes(node.children, depth + 1)}
        </div>
      );
    });

  return (
    <aside
      className="w-full shrink-0 flex flex-col min-h-0"
      style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.text }}
    >
      {/* Header */}
      <div
        className="px-3 py-2.5 border-b flex items-center justify-between shrink-0"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-lg">{appGlyph}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold truncate" style={{ color: theme.heading }}>
              Notes Pro & Wiki
            </div>
            <div className="text-[10px] truncate" style={{ color: theme.muted }}>
              Hors-ligne · Markdown
            </div>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            title="Apparence, polices & thème"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            style={{ color: theme.muted }}
          >
            <Settings className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Masquer cette barre latérale"
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              style={{ color: theme.muted }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Sections & Tags */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2.5 space-y-4">
        <div className="space-y-0.5">
          {navItems.map((it) => {
            const active = section === it.id && !activeTag && !(it.id === 'all' && activeFolderId);
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  onSelectTag(null);
                  onSelectFolder?.(null);
                  onSelectSection(it.id);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                style={{
                  background: active ? theme.accentSoft : 'transparent',
                  color: active ? theme.accent : theme.text,
                }}
              >
                <span style={{ color: active ? theme.accent : theme.muted }}>{it.icon}</span>
                <span className="truncate flex-1 text-left">{it.label}</span>
                <span className="text-[10px] opacity-60">{it.count}</span>
              </button>
            );
          })}
          {section === 'trash' && counts.trash > 0 && (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="w-full mt-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer text-left"
            >
              Vider la corbeille ({counts.trash})
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onOpenJournalToday}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
            style={{
              background: theme.cardBg,
              borderColor: theme.border,
              color: theme.accent,
            }}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Note Journal du jour
          </button>
          {onOpenLessons && (
            <button
              type="button"
              data-sidebar-lessons-btn="1"
              onClick={onOpenLessons}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{
                background: theme.accentSoft,
                borderColor: `${theme.accent}44`,
                color: theme.accent,
              }}
              title="Accéder aux 6 fiches complètes de Maths (Fonctions, ln/exp, Complexes, Suites, Équa. Diff., Primitives)"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Leçons Maths (6 PDF)
            </button>
          )}
          {onOpenDevopsLessons && (
            <button
              type="button"
              data-sidebar-devops-lessons-btn="1"
              onClick={onOpenDevopsLessons}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
              style={{
                background: theme.cardBg,
                borderColor: theme.border,
                color: theme.heading,
              }}
              title="Formation complète Docker, Compose, Git, GitHub Actions, GitLab CI, Déploiement & DevSecOps (12 cours complets)"
            >
              <Terminal className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              Cours Docker &amp; CI/CD (12)
            </button>
          )}
          <button
            type="button"
            data-sidebar-algo-btn="1"
            onClick={() => window.dispatchEvent(new CustomEvent('notebook:open-algo-studio'))}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-85"
            style={{
              background: theme.cardBg,
              borderColor: theme.border,
              color: theme.heading,
            }}
            title="Ouvrir le Labo Algorithmes complet (Graphes, Tris, Arbres, Structures, IA, Architecture)"
          >
            <Network className="w-3.5 h-3.5" style={{ color: theme.accent }} />
            Labo Algorithmes
          </button>
        </div>

        {/* Pinned Tags */}
        {pinnedTags.length > 0 && (
          <div>
            <div className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
              Tags épinglés
            </div>
            <div className="space-y-0.5">
              {pinnedTags.map((m) => (
                <button
                  key={m.tag}
                  type="button"
                  onClick={() => onSelectTag(activeTag === m.tag ? null : m.tag)}
                  className="w-full flex items-center gap-2 px-2 py-1 rounded-lg text-xs cursor-pointer"
                  style={{
                    background: activeTag === m.tag ? theme.accentSoft : 'transparent',
                    color: activeTag === m.tag ? theme.accent : theme.text,
                  }}
                >
                  <span style={{ color: m.color }}>{getTagGlyph(m.icon)}</span>
                  <span className="truncate">#{m.tag}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filtered Notes Results (Search / Tags / Corbeille / Archives / Tâches) */}
        {(section !== 'all' || Boolean(activeTag) || Boolean(searchQuery.trim())) && visibleNotes && (
          <div>
            <div
              className="px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider"
              style={{ color: theme.accent }}
            >
              <span className="truncate">
                {searchQuery.trim()
                  ? `Recherche (${visibleNotes.length})`
                  : activeTag
                    ? `#${activeTag} (${visibleNotes.length})`
                    : `${section === 'trash' ? 'Corbeille' : section === 'archive' ? 'Archives' : section} (${visibleNotes.length})`}
              </span>
              {(activeTag || section !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectTag(null);
                    onSelectSection('all');
                  }}
                  className="text-[10px] opacity-75 hover:opacity-100 cursor-pointer"
                  style={{ color: theme.muted }}
                  title="Revenir à toutes les notes"
                >
                  ×
                </button>
              )}
            </div>
            {visibleNotes.length === 0 ? (
              <div className="px-2 text-[11px] opacity-60">Aucune note correspondante.</div>
            ) : (
              (() => {
                const swin = computeVirtualWindow({
                  totalCount: visibleNotes.length,
                  itemHeight: 30,
                  scrollTop: searchListScrollTop,
                  viewportHeight: 224,
                  overscan: 6,
                  threshold: 45,
                });
                return (
                  <div
                    data-sidebar-virtual-list="1"
                    className="space-y-0.5 max-h-56 overflow-y-auto"
                    onScroll={(e) => setSearchListScrollTop(e.currentTarget.scrollTop)}
                  >
                    {swin.topSpacerPx > 0 && <div style={{ height: swin.topSpacerPx }} aria-hidden="true" />}
                    {visibleNotes.slice(swin.startIdx, swin.endIdx).map((n) => renderNoteItemRow(n, 0))}
                    {swin.bottomSpacerPx > 0 && <div style={{ height: swin.bottomSpacerPx }} aria-hidden="true" />}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Dossiers / Cours */}
        {onSelectFolder && (
          <div>
            <div
              className="px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider"
              style={{ color: theme.muted }}
            >
              <span className="inline-flex items-center gap-1">
                <FolderOpen className="w-3 h-3" /> Dossiers ({folders.length})
              </span>
              {onCreateFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setCreatingFolderParentId((cur) => (cur === null ? undefined : null));
                    setNewFolderDraft('');
                  }}
                  title="Créer un dossier (cours, matière, projet...)"
                  className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                  style={{ color: theme.accent }}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {creatingFolderParentId === null && (
              <div className="flex items-center gap-1 px-1.5 py-1 mb-1">
                <input
                  type="text"
                  autoFocus
                  value={newFolderDraft}
                  onChange={(e) => setNewFolderDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void submitSidebarNewFolder();
                    } else if (e.key === 'Escape') {
                      setCreatingFolderParentId(undefined);
                    }
                  }}
                  placeholder="Nom du dossier / cours..."
                  className="flex-1 min-w-0 px-2 py-1 rounded border text-[11px] bg-transparent outline-none"
                  style={{ borderColor: theme.accent, color: theme.text }}
                />
                <button
                  type="button"
                  onClick={() => { void submitSidebarNewFolder(); }}
                  className="px-2 py-1 rounded text-[10px] font-semibold text-white cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  OK
                </button>
              </div>
            )}

            <div className="space-y-0.5">
              {renderFolderTree('__root__')}
              <div
                data-folder-drop-id="__unfiled__"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTargetFolder('__unfiled__');
                }}
                onDragLeave={() => setDragTargetFolder((cur) => (cur === '__unfiled__' ? null : cur))}
                onDrop={(e) => { void handleDropNoteToFolder(e, null); }}
              >
                <div
                  className="group flex items-center gap-1 px-1.5 py-1 rounded-lg text-xs cursor-pointer"
                  style={{
                    background:
                      dragTargetFolder === '__unfiled__' ||
                      externalDragOverFolderId === '__unfiled__' ||
                      activeFolderId === '__unfiled__'
                        ? theme.accentSoft
                        : 'transparent',
                    outline:
                      dragTargetFolder === '__unfiled__' || externalDragOverFolderId === '__unfiled__'
                        ? `1px dashed ${theme.accent}`
                        : 'none',
                    color: activeFolderId === '__unfiled__' ? theme.accent : theme.muted,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setExpanded((p) => ({ ...p, __unfiled__: !(p.__unfiled__ ?? true) }))}
                    className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    {(expanded.__unfiled__ ?? true) ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTag(null);
                      onSelectSection('all');
                      onSelectFolder(activeFolderId === '__unfiled__' ? null : '__unfiled__');
                    }}
                    className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <span className="text-xs">📂</span>
                    <span className="truncate flex-1">{folders.length > 0 ? 'Notes racine' : 'Toutes les notes'}</span>
                    <span className="text-[10px] opacity-60">{rootNotesUnfiled.length + rootPcFiles.length}</span>
                  </button>
                  {onAddPcFilesToFolder && (
                    <button
                      type="button"
                      data-folder-upload-btn="__unfiled__"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded((p) => ({ ...p, __unfiled__: true }));
                        void onAddPcFilesToFolder(null);
                      }}
                      title="Ajouter des fichiers du PC dans Notes racine"
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 cursor-pointer shrink-0"
                      style={{ color: theme.accent }}
                    >
                      <Upload className="w-3 h-3" />
                    </button>
                  )}
                </div>
                {(expanded.__unfiled__ ?? true) && (
                  <div className="space-y-0.5">
                    {rootNotesUnfiled.map((n) => renderNoteItemRow(n, 1))}
                    {rootPcFiles.map((pf) => renderFolderPcFileRow(pf, 22))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dossiers & fichiers externes (PDF, Word, PowerPoint, Excel, Code...) */}
        {(onMountExternalFolder || onMountExternalFiles) && (
          <div>
            <div
              className="px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider"
              style={{ color: theme.muted }}
            >
              <span className="inline-flex items-center gap-1 truncate">
                <FileText className="w-3 h-3 shrink-0" /> Docs externes ({mountedFolders.length + mountedFiles.length})
              </span>
              <div className="flex items-center gap-0.5 shrink-0">
                {(mountedFolders.length > 0 || mountedFiles.length > 0) && onRefreshMountedFolders && (
                  <button
                    type="button"
                    onClick={onRefreshMountedFolders}
                    title="Actualiser les dossiers & fichiers externes"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.muted }}
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                )}
                {onMountExternalFiles && (
                  <button
                    type="button"
                    onClick={onMountExternalFiles}
                    title="Ajouter un ou plusieurs fichiers (PDF, Word .docx, PowerPoint .pptx, Excel .xlsx, Code)"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                  </button>
                )}
                {onMountExternalFolder && (
                  <button
                    type="button"
                    onClick={onMountExternalFolder}
                    title="Ajouter un dossier externe (PDF, Word, PowerPoint, Excel...)"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {mountedFolders.length === 0 && mountedFiles.length === 0 ? (
              <div className="space-y-1">
                {onMountExternalFiles && (
                  <button
                    type="button"
                    onClick={onMountExternalFiles}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-dashed text-[11px] text-left cursor-pointer hover:bg-white/5 opacity-80 hover:opacity-100"
                    style={{ borderColor: theme.border, color: theme.muted }}
                  >
                    + Ajouter un fichier (PDF, Word, PPT, Excel)
                  </button>
                )}
                {onMountExternalFolder && (
                  <button
                    type="button"
                    onClick={onMountExternalFolder}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-dashed text-[11px] text-left cursor-pointer hover:bg-white/5 opacity-75 hover:opacity-100"
                    style={{ borderColor: theme.border, color: theme.muted }}
                  >
                    + Ajouter un dossier complet
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {mountedFiles.length > 0 && (
                  <div className="space-y-0.5">
                    {mountedFiles.map((f) =>
                      renderExternalFileRow(
                        f,
                        8,
                        onUnmountExternalFile ? () => onUnmountExternalFile(f.path) : undefined,
                      ),
                    )}
                  </div>
                )}
                {mountedFolders.map((mf) => {
                  const key = `ext_root_${mf.id}`;
                  const isOpen = expanded[key] ?? true;
                  return (
                    <div key={mf.id}>
                      <div className="group flex items-center gap-1 pr-1 py-1 rounded-lg text-xs hover:bg-white/5">
                        <button
                          type="button"
                          onClick={() => setExpanded((p) => ({ ...p, [key]: !isOpen }))}
                          className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                        >
                          {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpanded((p) => ({ ...p, [key]: !isOpen }))}
                          className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
                          title={mf.path}
                        >
                          <span className="text-xs shrink-0">🗂️</span>
                          <span className="truncate font-semibold" style={{ color: theme.heading }}>{mf.name}</span>
                        </button>
                        {onUnmountExternalFolder && (
                          <button
                            type="button"
                            onClick={() => onUnmountExternalFolder(mf.id)}
                            title="Retirer ce dossier externe"
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {isOpen && (mf.exists ? renderMountedDirNode(mf.root, 0) : (
                        <div className="pl-6 text-[10px] text-rose-400">Dossier introuvable</div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Hierarchical Tag Tree */}
        <div>
          <div className="px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
            <span>Tags (#hiérarchie)</span>
            <span>{tagTree.length}</span>
          </div>
          {tagTree.length === 0 ? (
            <div className="px-2 text-[11px] opacity-60">Ajoutez `#projet` dans une note.</div>
          ) : (
            <div className="space-y-0.5">{renderTreeNodes(tagTree)}</div>
          )}
        </div>

        {/* Special Search Operators */}
        <div>
          <div className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
            Filtres rapides @
          </div>
          <div className="flex flex-wrap gap-1 px-1">
            {SPECIAL_FILTERS.map((tok) => {
              const active = searchQuery.toLowerCase().includes(tok);
              return (
                <button
                  key={tok}
                  type="button"
                  onClick={() => onAppendSearchToken(tok)}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer border"
                  style={{
                    background: active ? theme.accentSoft : theme.cardBg,
                    borderColor: active ? theme.accent : theme.border,
                    color: active ? theme.accent : theme.muted,
                  }}
                >
                  {tok}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <ItemContextMenu
        target={contextMenu}
        theme={theme}
        folders={folders}
        onClose={() => setContextMenu(null)}
        onOpenFolder={(fid) => {
          onSelectTag(null);
          onSelectSection('all');
          onSelectFolder?.(fid);
        }}
        onCreateNoteInFolder={onCreateNoteInFolder}
        onAddPcFilesToFolder={onAddPcFilesToFolder}
        onOpenPcFile={onOpenExternalDoc ? (file, split) => onOpenExternalDoc(file, Boolean(split)) : undefined}
        onMovePcFileToFolder={onMovePcFileToFolder}
        onRevealPcFile={onRevealPcFile}
        onRemovePcFile={onRemovePcFile}
        onCreateSubfolder={(pid) => {
          setExpanded((p) => ({ ...p, [`fld_${pid}`]: true }));
          setCreatingFolderParentId(pid);
          setNewFolderDraft('');
        }}
        onRenameFolder={(folder) => {
          setRenamingFolderId(folder.id);
          setRenameFolderDraft(folder.name);
        }}
        onDeleteFolder={onDeleteFolder}
        onExportFolderBooklet={onExportFolderBooklet}
        onOpenNote={onSelectNote}
        onCreateSubpage={onCreateSubpage}
        onTogglePinNote={onTogglePinNote}
        onDuplicateNote={onDuplicateNote}
        onMoveNoteToFolder={
          onMoveNotesToFolder
            ? (noteId, folderId) => onMoveNotesToFolder([noteId], folderId)
            : undefined
        }
        onExportNote={onExportNote}
        onToggleReadOnlyNote={onToggleReadOnlyNote}
        onToggleArchiveNote={onToggleArchiveNote}
        onTrashNote={onTrashNote}
        onRestoreNote={onRestoreNote}
        onDeleteNotePermanently={onDeleteNotePermanently}
      />
    </aside>
  );
};

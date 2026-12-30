import React, { useState } from 'react';
import {
  Archive,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileQuestion,
  FolderOpen,
  FolderPlus,
  FolderTree,
  HardDriveDownload,
  FolderSync,
  Layers,
  Pencil,
  Pin,
  Plus,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteFolder, NoteRecord, NotesSidebarSection, TagMeta } from '../types';
import type { TagTreeNode } from '../utils/markdownEngine';
import { getTagGlyph, type NotesThemePreset } from '../utils/tagIconsCatalog';
import { ItemContextMenu, type SidebarListContextTarget } from './ItemContextMenu';

interface NotesSidebarProps {
  notes: NoteRecord[];
  folders?: NoteFolder[];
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
  onMoveNotesToFolder?: (noteIds: string[], folderId: string | null) => Promise<void>;
  onCreateNoteInFolder?: (folderId: string | null) => Promise<void>;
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
  onEmptyTrash: () => void;
  onBackupZip: () => void;
  onOpenVaultSync?: () => void;
  externalMdMode?: boolean;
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
  folders = [],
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
  onMoveNotesToFolder,
  onCreateNoteInFolder,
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
  onEmptyTrash,
  onBackupZip,
  onOpenVaultSync,
  externalMdMode = false,
  onClose,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creatingFolderParentId, setCreatingFolderParentId] = useState<string | null | undefined>(undefined);
  const [newFolderDraft, setNewFolderDraft] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderDraft, setRenameFolderDraft] = useState('');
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
    if (!onMoveNotesToFolder) return;
    const noteId = e.dataTransfer.getData('text/cryptinel-note-id') || e.dataTransfer.getData('text/plain');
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

  const renderFolderTree = (parentId: string, depth = 0): React.ReactNode => {
    const list = (foldersByParent.get(parentId) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    if (list.length === 0 || depth > 6) return null;
    return list.map((f) => {
      const kids = foldersByParent.get(f.id) ?? [];
      const hasKids = kids.length > 0;
      const isOpen = expanded[`fld_${f.id}`] ?? true;
      const isSelected = activeFolderId === f.id;
      const isDragOver = dragTargetFolder === f.id;
      const cnt = countFolderRecursive(f.id);

      return (
        <div key={f.id}>
          <div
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
            {hasKids ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((p) => ({ ...p, [`fld_${f.id}`]: !isOpen }));
                }}
                className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              >
                {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
            ) : (
              <span className="w-3.5 shrink-0" />
            )}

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
                      void onCreateNoteInFolder(f.id);
                    }}
                    title="Nouvelle note dans ce dossier"
                    className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                    style={{ color: theme.accent }}
                  >
                    <Plus className="w-3 h-3" />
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

          {hasKids && isOpen && renderFolderTree(f.id, depth + 1)}
        </div>
      );
    });
  };

  const renderPageTree = (parentId: string, depth = 0): React.ReactNode => {
    const list = childrenByParent.get(parentId) ?? [];
    if (list.length === 0 || depth > 8) return null;
    return list.slice(0, depth === 0 ? 18 : 30).map((n) => {
      const kids = childrenByParent.get(n.id) ?? [];
      const hasKids = kids.length > 0;
      const isOpen = expanded[`pg_${n.id}`] ?? true;
      const selected = n.id === activeNoteId;
      return (
        <div key={n.id}>
          <div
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
              <span className="w-3.5 shrink-0" />
            )}
            <button
              type="button"
              onClick={() => onSelectNote?.(n)}
              className="flex items-center gap-1 flex-1 min-w-0 text-left cursor-pointer"
            >
              <span className="text-[11px] shrink-0">{n.icon || '📄'}</span>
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
          {hasKids && isOpen && renderPageTree(n.id, depth + 1)}
        </div>
      );
    });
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
              {folders.length > 0 && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTargetFolder('__unfiled__');
                  }}
                  onDragLeave={() => setDragTargetFolder((cur) => (cur === '__unfiled__' ? null : cur))}
                  onDrop={(e) => { void handleDropNoteToFolder(e, null); }}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs cursor-pointer"
                  style={{
                    background:
                      dragTargetFolder === '__unfiled__' || activeFolderId === '__unfiled__'
                        ? theme.accentSoft
                        : 'transparent',
                    color: activeFolderId === '__unfiled__' ? theme.accent : theme.muted,
                  }}
                  onClick={() => {
                    onSelectTag(null);
                    onSelectSection('all');
                    onSelectFolder(activeFolderId === '__unfiled__' ? null : '__unfiled__');
                  }}
                >
                  <span className="text-xs">📂</span>
                  <span className="truncate flex-1">Sans dossier</span>
                  <span className="text-[10px] opacity-60">{unfiledCount}</span>
                </div>
              )}
              {folders.length === 0 && creatingFolderParentId === undefined && (
                <div className="px-2 text-[11px] opacity-60">
                  Cliquez sur + pour classer vos cours.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Infinite Nested Pages Hierarchy */}
        {onSelectNote && (
          <div>
            <div className="px-2 mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.muted }}>
              <span className="inline-flex items-center gap-1">
                <FolderTree className="w-3 h-3" /> Pages imbriquées
              </span>
              <span>{activeNotes.length}</span>
            </div>
            <div className="space-y-0.5">{renderPageTree('__root__')}</div>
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

      {/* Sidebar Bottom Backup & Vault Sync */}
      <div className="p-2 border-t space-y-1.5 shrink-0" style={{ borderColor: theme.border }}>
        {onOpenVaultSync && (
          <button
            type="button"
            onClick={onOpenVaultSync}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-85"
            style={{
              background: externalMdMode ? theme.accentSoft : theme.cardBg,
              borderColor: externalMdMode ? theme.accent : theme.border,
              color: externalMdMode ? theme.accent : theme.text,
            }}
            title="Ouvrir un dossier local .md, importer un coffre Dossier/ZIP ou synchroniser (Git / WebDAV / Gist)"
          >
            <FolderSync className="w-3.5 h-3.5" style={{ color: theme.accent }} />
            {externalMdMode ? 'Dossier .md actif · Sync' : 'Coffre .md & Sync'}
          </button>
        )}
        <button
          type="button"
          onClick={onBackupZip}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer hover:opacity-85"
          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
          title="Exporter toutes vos notes, médias et réglages dans une archive ZIP portable"
        >
          <HardDriveDownload className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          Sauvegarde carnet (.zip)
        </button>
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

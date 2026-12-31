import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Columns,
  CopyPlus,
  Download,
  ExternalLink,
  FileEdit,
  FilePlus2,
  FolderInput,
  FolderOpen,
  FolderPlus,
  LockOpen,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FolderPcFile, NoteFolder, NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export type SidebarListContextTarget =
  | { kind: 'folder'; x: number; y: number; folder: NoteFolder }
  | { kind: 'note'; x: number; y: number; note: NoteRecord }
  | { kind: 'pc_file'; x: number; y: number; file: FolderPcFile };

interface ItemContextMenuProps {
  target: SidebarListContextTarget | null;
  theme: NotesThemePreset;
  folders?: NoteFolder[];
  onClose: () => void;
  // Folder callbacks
  onOpenFolder?: (folderId: string) => void;
  onCreateNoteInFolder?: (folderId: string | null) => void | Promise<void>;
  onAddPcFilesToFolder?: (folderId: string | null) => void | Promise<void>;
  onCreateSubfolder?: (parentId: string) => void;
  onRenameFolder?: (folder: NoteFolder) => void;
  onDeleteFolder?: (folderId: string) => void | Promise<void>;
  onExportFolderBooklet?: (folder: NoteFolder, format: 'pdf' | 'docx') => void | Promise<void>;
  // PC file callbacks
  onOpenPcFile?: (file: FolderPcFile, openInSplit?: boolean) => void;
  onMovePcFileToFolder?: (fileId: string, folderId: string | null) => void | Promise<void>;
  onRevealPcFile?: (path: string) => void;
  onRemovePcFile?: (fileId: string) => void | Promise<void>;
  // Note callbacks
  onOpenNote?: (note: NoteRecord) => void;
  onCreateSubpage?: (parentNoteId: string) => void;
  onTogglePinNote?: (note: NoteRecord) => void | Promise<void>;
  onDuplicateNote?: (note: NoteRecord) => void | Promise<void>;
  onMoveNoteToFolder?: (noteId: string, folderId: string | null) => void | Promise<void>;
  onExportNote?: (note: NoteRecord) => void;
  onToggleReadOnlyNote?: (note: NoteRecord) => void | Promise<void>;
  onToggleArchiveNote?: (note: NoteRecord) => void | Promise<void>;
  onTrashNote?: (note: NoteRecord) => void | Promise<void>;
  onRestoreNote?: (note: NoteRecord) => void | Promise<void>;
  onDeleteNotePermanently?: (note: NoteRecord) => void | Promise<void>;
}

export const ItemContextMenu: React.FC<ItemContextMenuProps> = ({
  target,
  theme,
  folders = [],
  onClose,
  onOpenFolder,
  onCreateNoteInFolder,
  onAddPcFilesToFolder,
  onCreateSubfolder,
  onRenameFolder,
  onDeleteFolder,
  onExportFolderBooklet,
  onOpenPcFile,
  onMovePcFileToFolder,
  onRevealPcFile,
  onRemovePcFile,
  onOpenNote,
  onCreateSubpage,
  onTogglePinNote,
  onDuplicateNote,
  onMoveNoteToFolder,
  onExportNote,
  onToggleReadOnlyNote,
  onToggleArchiveNote,
  onTrashNote,
  onRestoreNote,
  onDeleteNotePermanently,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    setShowFolderPicker(false);
    setCoords(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onDown = (ev: MouseEvent) => {
      if (menuRef.current?.contains(ev.target as Node)) return;
      onClose();
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    const onBlur = () => onClose();
    window.addEventListener('mousedown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [target, onClose]);

  const sortedFolders = useMemo(
    () => folders.slice().sort((a, b) => a.name.localeCompare(b.name)),
    [folders],
  );

  useLayoutEffect(() => {
    if (!target || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let nextLeft = target.x;
    if (nextLeft + rect.width + pad > vw) {
      nextLeft = Math.max(pad, Math.min(target.x - rect.width, vw - rect.width - pad));
    }
    nextLeft = Math.max(pad, Math.min(nextLeft, vw - rect.width - pad));

    let nextTop = target.y;
    if (nextTop + rect.height + pad > vh) {
      const flipped = target.y - rect.height;
      nextTop = flipped >= pad ? flipped : Math.max(pad, vh - rect.height - pad);
    }
    nextTop = Math.max(pad, Math.min(nextTop, vh - rect.height - pad));
    setCoords({ left: Math.round(nextLeft), top: Math.round(nextTop) });
  }, [target, showFolderPicker, sortedFolders.length]);

  if (!target) return null;

  const menuW = 246;
  const estH = target.kind === 'folder' ? 230 : showFolderPicker ? 460 : 380;
  const left = coords?.left ?? Math.max(8, Math.min(target.x, window.innerWidth - menuW - 8));
  const top = coords?.top ?? Math.max(8, Math.min(target.y, window.innerHeight - estH - 8));

  const itemCls =
    'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors cursor-pointer hover:bg-white/10';

  return (
    <div
      ref={menuRef}
      data-native-menu-ignore="true"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="fixed z-[9998] w-60 rounded-xl border p-1.5 shadow-2xl select-none"
      style={{
        left,
        top,
        maxHeight: 'calc(100vh - 16px)',
        overflowY: 'auto',
        background: theme.cardBg,
        borderColor: theme.border,
        color: theme.text,
      }}
    >
      {target.kind === 'folder' ? (
        <>
          <div
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider truncate opacity-60"
            style={{ color: theme.heading }}
          >
            {target.folder.icon || '📁'} {target.folder.name}
          </div>
          {onOpenFolder && (
            <button
              type="button"
              onClick={() => {
                onOpenFolder(target.folder.id);
                onClose();
              }}
              className={itemCls}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>Ouvrir le dossier</span>
            </button>
          )}
          {onCreateNoteInFolder && (
            <button
              type="button"
              onClick={() => {
                void onCreateNoteInFolder(target.folder.id);
                onClose();
              }}
              className={itemCls}
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>Nouvelle note ici</span>
            </button>
          )}
          {onAddPcFilesToFolder && (
            <button
              type="button"
              data-add-pc-files-folder="1"
              onClick={() => {
                void onAddPcFilesToFolder(target.folder.id);
                onClose();
              }}
              className={itemCls}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>Ajouter des fichiers du PC...</span>
            </button>
          )}
          {onCreateSubfolder && (
            <button
              type="button"
              onClick={() => {
                onCreateSubfolder(target.folder.id);
                onClose();
              }}
              className={itemCls}
            >
              <FolderPlus className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Nouveau sous-dossier</span>
            </button>
          )}
          {onRenameFolder && (
            <button
              type="button"
              onClick={() => {
                onRenameFolder(target.folder);
                onClose();
              }}
              className={itemCls}
            >
              <Pencil className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Renommer le dossier</span>
            </button>
          )}
          {onExportFolderBooklet && (
            <>
              <div className="my-1 border-t" style={{ borderColor: theme.border }} />
              <button
                type="button"
                data-export-folder-booklet="pdf"
                onClick={() => {
                  void onExportFolderBooklet(target.folder, 'pdf');
                  onClose();
                }}
                className={itemCls}
              >
                <Download className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                <span>Exporter livret PDF (avec TdM)</span>
              </button>
              <button
                type="button"
                data-export-folder-booklet="docx"
                onClick={() => {
                  void onExportFolderBooklet(target.folder, 'docx');
                  onClose();
                }}
                className={itemCls}
              >
                <Download className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span>Exporter livret Word (.docx)</span>
              </button>
            </>
          )}
          {onDeleteFolder && (
            <>
              <div className="my-1 border-t" style={{ borderColor: theme.border }} />
              <button
                type="button"
                onClick={() => {
                  void onDeleteFolder(target.folder.id);
                  onClose();
                }}
                className={`${itemCls} text-rose-400 hover:bg-rose-500/15`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Supprimer le dossier</span>
              </button>
            </>
          )}
        </>
      ) : target.kind === 'pc_file' ? (
        <>
          <div
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider truncate opacity-60"
            style={{ color: theme.heading }}
          >
            📎 {target.file.name}
          </div>
          {onOpenPcFile && (
            <>
              <button
                type="button"
                onClick={() => {
                  onOpenPcFile(target.file, false);
                  onClose();
                }}
                className={itemCls}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                <span>Ouvrir le fichier</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenPcFile(target.file, true);
                  onClose();
                }}
                className={itemCls}
              >
                <Columns className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                <span>Ouvrir à côté en Split</span>
              </button>
            </>
          )}
          {onMovePcFileToFolder && (
            <div>
              <button
                type="button"
                onClick={() => setShowFolderPicker((v) => !v)}
                className={itemCls}
              >
                <FolderInput className="w-3.5 h-3.5 shrink-0 opacity-80" />
                <span className="flex-1">Déplacer vers un dossier...</span>
                <ChevronRight className={`w-3 h-3 transition-transform ${showFolderPicker ? 'rotate-90' : ''}`} />
              </button>
              {showFolderPicker && (
                <div className="pl-3 pr-1 py-1 space-y-0.5 max-h-40 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      void onMovePcFileToFolder(target.file.id, null);
                      onClose();
                    }}
                    className={itemCls}
                  >
                    <span className="text-xs">📂</span>
                    <span className="truncate">Notes racine (hors dossier)</span>
                  </button>
                  {sortedFolders.map((fld) => (
                    <button
                      key={fld.id}
                      type="button"
                      onClick={() => {
                        void onMovePcFileToFolder(target.file.id, fld.id);
                        onClose();
                      }}
                      className={itemCls}
                      style={{
                        color: target.file.folder_id === fld.id ? theme.accent : theme.text,
                      }}
                    >
                      <span className="text-xs">{fld.icon || '📁'}</span>
                      <span className="truncate">{fld.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {onRevealPcFile && !target.file.path.startsWith('web-file://') && (
            <button
              type="button"
              onClick={() => {
                onRevealPcFile(target.file.path);
                onClose();
              }}
              className={itemCls}
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Révéler dans l&apos;Explorateur</span>
            </button>
          )}
          {onRemovePcFile && (
            <>
              <div className="my-1 border-t" style={{ borderColor: theme.border }} />
              <button
                type="button"
                onClick={() => {
                  void onRemovePcFile(target.file.id);
                  onClose();
                }}
                className={`${itemCls} text-rose-400 hover:bg-rose-500/15`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Retirer du dossier</span>
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <div
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider truncate opacity-60"
            style={{ color: theme.heading }}
          >
            {target.note.icon || '📄'} {target.note.title || 'Sans titre'}
          </div>
          {onOpenNote && (
            <button
              type="button"
              onClick={() => {
                onOpenNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>Ouvrir la note</span>
            </button>
          )}
          {onCreateSubpage && !target.note.is_trashed && (
            <button
              type="button"
              onClick={() => {
                onCreateSubpage(target.note.id);
                onClose();
              }}
              className={itemCls}
            >
              <FilePlus2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Créer une sous-page</span>
            </button>
          )}
          {onTogglePinNote && !target.note.is_trashed && (
            <button
              type="button"
              onClick={() => {
                void onTogglePinNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              {target.note.is_pinned ? (
                <PinOff className="w-3.5 h-3.5 shrink-0 opacity-80" />
              ) : (
                <Pin className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              )}
              <span>{target.note.is_pinned ? 'Désépingler' : 'Épingler en haut'}</span>
            </button>
          )}
          {onDuplicateNote && (
            <button
              type="button"
              onClick={() => {
                void onDuplicateNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              <CopyPlus className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Dupliquer la note</span>
            </button>
          )}
          {onMoveNoteToFolder && !target.note.is_trashed && (
            <div>
              <button
                type="button"
                onClick={() => setShowFolderPicker((v) => !v)}
                className={`${itemCls} justify-between`}
              >
                <span className="flex items-center gap-2">
                  <FolderInput className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span>Déplacer vers un dossier</span>
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 opacity-60 transition-transform ${showFolderPicker ? 'rotate-90' : ''}`}
                />
              </button>
              {showFolderPicker && (
                <div
                  className="mx-1.5 my-1 p-1 rounded-lg border max-h-36 overflow-y-auto space-y-0.5 text-[11px]"
                  style={{ background: theme.appBg, borderColor: theme.border }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      void onMoveNoteToFolder(target.note.id, null);
                      onClose();
                    }}
                    className="w-full text-left px-2 py-1 rounded hover:bg-white/10 truncate cursor-pointer"
                    style={{ color: !target.note.folder_id ? theme.accent : theme.text }}
                  >
                    📂 Sans dossier (Racine)
                  </button>
                  {sortedFolders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        void onMoveNoteToFolder(target.note.id, f.id);
                        onClose();
                      }}
                      className="w-full text-left px-2 py-1 rounded hover:bg-white/10 truncate cursor-pointer"
                      style={{ color: target.note.folder_id === f.id ? theme.accent : theme.text }}
                    >
                      {f.icon || '📁'} {f.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {onExportNote && (
            <button
              type="button"
              onClick={() => {
                onExportNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              <Download className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Exporter…</span>
            </button>
          )}
          {onToggleReadOnlyNote && !target.note.is_trashed && (
            <button
              type="button"
              onClick={() => {
                void onToggleReadOnlyNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              {target.note.is_read_only ? (
                <FileEdit className="w-3.5 h-3.5 shrink-0 opacity-80" />
              ) : (
                <LockOpen className="w-3.5 h-3.5 shrink-0 opacity-80" />
              )}
              <span>{target.note.is_read_only ? 'Autoriser la modification' : 'Passer en lecture seule'}</span>
            </button>
          )}
          {onToggleArchiveNote && !target.note.is_trashed && (
            <button
              type="button"
              onClick={() => {
                void onToggleArchiveNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              {target.note.is_archived ? (
                <ArchiveRestore className="w-3.5 h-3.5 shrink-0 opacity-80" />
              ) : (
                <Archive className="w-3.5 h-3.5 shrink-0 opacity-80" />
              )}
              <span>{target.note.is_archived ? 'Sortir des archives' : 'Archiver la note'}</span>
            </button>
          )}
          <div className="my-1 border-t" style={{ borderColor: theme.border }} />
          {target.note.is_trashed && onRestoreNote && (
            <button
              type="button"
              onClick={() => {
                void onRestoreNote(target.note);
                onClose();
              }}
              className={itemCls}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>Restaurer depuis la corbeille</span>
            </button>
          )}
          {!target.note.is_trashed && onTrashNote && (
            <button
              type="button"
              onClick={() => {
                void onTrashNote(target.note);
                onClose();
              }}
              className={`${itemCls} text-rose-400 hover:bg-rose-500/15`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Mettre à la corbeille</span>
            </button>
          )}
          {onDeleteNotePermanently && (
            <button
              type="button"
              onClick={() => {
                void onDeleteNotePermanently(target.note);
                onClose();
              }}
              className={`${itemCls} text-rose-400 hover:bg-rose-500/15`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Supprimer définitivement</span>
            </button>
          )}
        </>
      )}
    </div>
  );
};

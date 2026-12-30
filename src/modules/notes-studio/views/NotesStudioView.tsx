import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckSquare,
  ChevronRight,
  Columns,
  Command,
  CopyPlus,
  Download,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  FolderInput,
  FolderSync,
  GitBranch,
  GripVertical,
  History,
  Image as ImageIcon,
  Kanban,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  Presentation,
  Rows2,
  Search,
  ShieldCheck,
  Smile,
  Split,
  Square,
  Target,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { setAppWindowTitle, syncWindowThemeChrome } from '@shared';
import { notesApi } from '../api';
import { GlobalTasksModal } from '../components/GlobalTasksModal';
import { ImageCropModal } from '../components/ImageCropModal';
import { InfiniteCanvasModal, type InfiniteCanvasDoc } from '../components/InfiniteCanvasModal';
import { KnowledgeGraphModal } from '../components/KnowledgeGraphModal';
import { NativeDocViewer } from '../components/NativeDocViewer';
import {
  NoteExportModal,
  NoteLockModal,
  TableInsertModal,
  WebcamCaptureModal,
  WebLinkPreviewModal,
} from '../components/NoteExtrasModals';
import { NoteCommentsDrawer } from '../components/NoteCommentsDrawer';
import { NoteEditorPane } from '../components/NoteEditorPane';
import { NoteFlashcardsModal } from '../components/NoteFlashcardsModal';
import { NoteMarkdownRenderer } from '../components/NoteMarkdownRenderer';
import { NoteSlideshowModal } from '../components/NoteSlideshowModal';
import { NoteVoiceMemoModal } from '../components/NoteVoiceMemoModal';
import { NoteWysiwygEditor } from '../components/NoteWysiwygEditor';
import { NotesCommandPalette, type NotesQuickCommand } from '../components/NotesCommandPalette';
import { NotesDatabaseModal } from '../components/NotesDatabaseModal';
import { NotesInspectorDrawer } from '../components/NotesInspectorDrawer';
import { NotesListColumn, flattenFoldersTree } from '../components/NotesListColumn';
import { NotesSettingsModal } from '../components/NotesSettingsModal';
import { NotesSidebar } from '../components/NotesSidebar';
import { NotionBlockEditor } from '../components/NotionBlockEditor';
import { PaneResizer } from '../components/PaneResizer';
import { SketchPadModal } from '../components/SketchPadModal';
import { TagCustomizerModal } from '../components/TagCustomizerModal';
import { TemplatesModal } from '../components/TemplatesModal';
import { VaultAndSyncModal } from '../components/VaultAndSyncModal';
import { VaultMaintenanceModal } from '../components/VaultMaintenanceModal';
import { VersionHistoryModal } from '../components/VersionHistoryModal';
import type {
  BacklinkHit,
  MountedFileItem,
  MountedFolderTree,
  NoteAttachment,
  NoteComment,
  NoteRecord,
  NotesSidebarSection,
  NotesStudioConfig,
  NoteViewMode,
  NotesWorkspaceSnapshot,
  SketchStroke,
  TagMeta,
  WorkspaceTab,
} from '../types';
import { renderNoteToJpgDataUrl } from '../utils/jpgExporter';
import {
  buildHierarchicalTagTree,
  formatNoteImageMarkdown,
  moveTaskLine,
  slugifyHeading,
  sortMarkdownTableByColumn,
  toggleTaskAtLine,
  updateImageBlockAtLine,
} from '../utils/markdownEngine';
import { createStarterDatabases, type NotionDatabase } from '../utils/relationalDbEngine';
import { APP_ICON_OPTIONS, resolveNotesTheme } from '../utils/tagIconsCatalog';
import {
  extractDueReminders,
  resolveNoteByTitleOrAlias,
  setNoteProperty,
} from '../utils/wikiFeatures';

export interface NotesStudioViewProps {
  isDetached?: boolean;
  initialNoteId?: string | null;
}

export const NotesStudioView: React.FC<NotesStudioViewProps> = ({
  isDetached = false,
  initialNoteId = null,
}) => {
  const [snapshot, setSnapshot] = useState<NotesWorkspaceSnapshot | null>(null);
  const [visibleNotes, setVisibleNotes] = useState<NoteRecord[]>([]);
  const [section, setSection] = useState<NotesSidebarSection>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const activeFolderRef = useRef<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialNoteId);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [viewMode, setViewMode] = useState<NoteViewMode>('split');
  const [splitDirectEdit, setSplitDirectEdit] = useState<boolean>(false);
  const [unlockedPlaintext, setUnlockedPlaintext] = useState<Record<string, { text: string; password: string }>>({});
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const [backlinks, setBacklinks] = useState<BacklinkHit[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [showSidebar, setShowSidebar] = useState(
    !isDetached || !initialNoteId || initialNoteId === 'main' || initialNoteId === 'active',
  );
  const [showList, setShowList] = useState(false);
  const [showInspector, setShowInspector] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1420 : false,
  );
  const [zenMode, setZenMode] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [showSettings, setShowSettings] = useState(false);
  const [customizingTag, setCustomizingTag] = useState<string | null>(null);
  const [lockModalMode, setLockModalMode] = useState<'lock' | 'unlock' | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [sketchTarget, setSketchTarget] = useState<NoteAttachment | null | 'new'>(null);
  const [cropTarget, setCropTarget] = useState<{ att: NoteAttachment; dataUrl: string } | null>(null);
  const [showWebcamModal, setShowWebcamModal] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showLinkPreviewModal, setShowLinkPreviewModal] = useState(false);
  const [showGraphModal, setShowGraphModal] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showGlobalTasksModal, setShowGlobalTasksModal] = useState(false);
  const [showGoalInput, setShowGoalInput] = useState(false);
  const [goalDraft, setGoalDraft] = useState('500');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [mountedFolders, setMountedFolders] = useState<MountedFolderTree[]>([]);
  const [workspaceTabs, setWorkspaceTabs] = useState<WorkspaceTab[]>([]);
  const [primaryTabId, setPrimaryTabId] = useState<string | null>(initialNoteId);
  const [secondaryTabId, setSecondaryTabId] = useState<string | null>(null);
  const [paneSplitLayout, setPaneSplitLayout] = useState<'single' | 'cols' | 'rows'>('single');
  const [focusedPane, setFocusedPane] = useState<1 | 2>(1);
  const [tabContextMenu, setTabContextMenu] = useState<{ tabId: string; x: number; y: number } | null>(null);
  const [listLimit, setListLimit] = useState(80);
  const [vaultLockedOverlay, setVaultLockedOverlay] = useState(false);
  const [showDatabaseModal, setShowDatabaseModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSlideshowModal, setShowSlideshowModal] = useState(false);
  const [showVoiceMemoModal, setShowVoiceMemoModal] = useState(false);
  const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [vaultSyncTab, setVaultSyncTab] = useState<'vault' | 'git' | 'webdav' | 'gist' | null>(null);
  const [showBackupZipModal, setShowBackupZipModal] = useState(false);
  const [backupZipPassword, setBackupZipPassword] = useState('');
  const [blocksMode, setBlocksMode] = useState(false);
  const [showCanvasModal, setShowCanvasModal] = useState(false);
  const [showCommentsDrawer, setShowCommentsDrawer] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const splitContainerRef = useRef<HTMLElement | null>(null);
  const workspaceAreaRef = useRef<HTMLDivElement | null>(null);
  const [layoutSizes, setLayoutSizes] = useState<{
    sidebarWidth: number;
    listWidth: number;
    inspectorWidth: number;
    splitRatio: number;
    workspaceSplitRatio: number;
  }>(() => {
    const defaults = {
      sidebarWidth: 224,
      listWidth: 248,
      inspectorWidth: 240,
      splitRatio: 50,
      workspaceSplitRatio: 50,
    };
    try {
      const raw = window.localStorage.getItem('notebook.layout.v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof defaults>;
        return {
          sidebarWidth: Math.min(380, Math.max(170, Number(parsed.sidebarWidth) || 224)),
          listWidth: Math.min(460, Math.max(185, Number(parsed.listWidth) || 248)),
          inspectorWidth: Math.min(420, Math.max(185, Number(parsed.inspectorWidth) || 240)),
          splitRatio: Math.min(78, Math.max(22, Number(parsed.splitRatio) || 50)),
          workspaceSplitRatio: Math.min(80, Math.max(20, Number(parsed.workspaceSplitRatio) || 50)),
        };
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });
  const dragOriginRef = useRef({
    sidebarWidth: 224,
    listWidth: 248,
    inspectorWidth: 240,
    splitRatio: 50,
    splitWidthPx: 800,
    workspaceSplitRatio: 50,
    workspaceSizePx: 900,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('notebook.layout.v1', JSON.stringify(layoutSizes));
    } catch {
      // ignore storage errors
    }
  }, [layoutSizes]);

  const saveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<{
    id: string;
    title: string;
    content: string;
    lockedPassword?: string;
  } | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const resolveAttachmentOsPath = (relPath: string): string => {
    const rawBase = (snapshot?.data_dir ?? '').replace(/[\\/]+$/, '');
    const sep = rawBase.includes('/') && !rawBase.includes('\\') ? '/' : '\\';
    const assetsRoot = snapshot?.external_md_mode
      ? `${rawBase}${sep}.notebook${sep}assets`
      : `${rawBase}${sep}assets`;
    const cleanRel = relPath.replace(/[\\/]+/g, sep).replace(/^[\\/]+/, '');
    return `${assetsRoot}${sep}${cleanRel}`;
  };

  const refreshWorkspace = useCallback(async () => {
    const [snap, mounted] = await Promise.all([
      notesApi.getWorkspace(),
      notesApi.listMountedFolders().catch(() => [] as MountedFolderTree[]),
    ]);
    setSnapshot(snap);
    setMountedFolders(mounted);
    return snap;
  }, []);

  const refreshFilteredList = useCallback(
    async (
      q: string,
      sec: NotesSidebarSection,
      tag: string | null,
      folderFilter: string | null | undefined = activeFolderRef.current,
    ) => {
      const rows = await notesApi.search({
        query: q,
        section: sec,
        tag_filter: tag,
        folder_filter: folderFilter ?? null,
      });
      setVisibleNotes(rows);
      return rows;
    },
    [],
  );

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const snap = await refreshWorkspace();
        const rows = await refreshFilteredList(searchQuery, section, activeTag);
        const target =
          (initialNoteId && initialNoteId !== 'main' && initialNoteId !== 'active'
            ? snap.notes.find((n) => n.id === initialNoteId)
            : null) ??
          rows[0] ??
          snap.notes[0] ??
          null;
        if (target) {
          setSelectedId(target.id);
          setPrimaryTabId(target.id);
          setWorkspaceTabs((prev) =>
            prev.some((t) => t.id === target.id)
              ? prev
              : [...prev, { kind: 'note', id: target.id, noteId: target.id }],
          );
          setDraftTitle(target.title);
          setDraftContent(target.is_locked ? '' : target.content);
          setHistory([target.id]);
          setHistoryIdx(0);
        }
        unlisten = await notesApi.onUpdated(async () => {
          await refreshWorkspace();
          await refreshFilteredList(searchQuery, section, activeTag);
        });
      } catch (err) {
        setBootError(String(err));
      }
    })();
    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    activeFolderRef.current = activeFolderId;
    refreshFilteredList(searchQuery, section, activeTag, activeFolderId).catch(() => {});
    setListLimit(80);
  }, [searchQuery, section, activeTag, activeFolderId, refreshFilteredList]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      lastActivityRef.current = Date.now();
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setZenMode((z) => !z);
      } else if (ctrl && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
    };
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', bump);
    window.addEventListener('mousemove', bump, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', bump);
      window.removeEventListener('mousemove', bump);
    };
  }, []);

  const triggerGlobalLock = useCallback(() => {
    setUnlockedPlaintext({});
    if (pendingDraftRef.current?.lockedPassword) {
      pendingDraftRef.current = null;
    }
    setVaultLockedOverlay(true);
    notify('Espace Notes verrouillé.');
  }, []);

  useEffect(() => {
    const mins = snapshot?.config.auto_lock_minutes ?? 0;
    if (!mins || mins <= 0 || vaultLockedOverlay) return;
    const id = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= mins * 60_000) {
        triggerGlobalLock();
      }
    }, 15_000);
    return () => window.clearInterval(id);
  }, [snapshot?.config.auto_lock_minutes, vaultLockedOverlay, triggerGlobalLock]);

  const activeNote = useMemo(() => {
    if (!snapshot || !selectedId) return null;
    return snapshot.notes.find((n) => n.id === selectedId) ?? null;
  }, [snapshot, selectedId]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (!pending) return;
    pendingDraftRef.current = null;
    setSavingDraft(true);
    try {
      if (pending.lockedPassword) {
        await notesApi.saveLockedNote(
          pending.id,
          pending.lockedPassword,
          pending.title,
          pending.content,
        );
      } else {
        await notesApi.save({
          id: pending.id,
          title: pending.title,
          content: pending.content,
        });
      }
    } finally {
      setSavingDraft(false);
    }
  }, []);

  const selectNote = useCallback(
    async (note: NoteRecord, pushHistory = true) => {
      await flushPendingSave();
      setSelectedId(note.id);
      setPrimaryTabId(note.id);
      setFocusedPane(1);
      setWorkspaceTabs((prev) => {
        if (prev.some((t) => t.id === note.id)) return prev;
        const tab: WorkspaceTab = { kind: 'note', id: note.id, noteId: note.id };
        return [...prev, tab].slice(-14);
      });
      setDraftTitle(note.title);
      if (note.is_locked) {
        const cached = unlockedPlaintext[note.id];
        setDraftContent(cached ? cached.text : '');
      } else {
        setDraftContent(note.content);
      }
      if (pushHistory) {
        setHistory((prev) => {
          const base = prev.slice(0, historyIdx + 1);
          if (base[base.length - 1] === note.id) return base;
          const next = [...base, note.id].slice(-30);
          setHistoryIdx(next.length - 1);
          return next;
        });
      }
    },
    [flushPendingSave, historyIdx, unlockedPlaintext],
  );

  // Sync backlinks and auto-load small image/sketch attachment previews for selected note
  useEffect(() => {
    if (!activeNote) {
      setBacklinks([]);
      return;
    }
    notesApi.getBacklinks(activeNote.id).then(setBacklinks).catch(() => setBacklinks([]));
    for (const att of activeNote.attachments) {
      if ((att.kind === 'image' || att.kind === 'sketch') && !attachmentUrls[att.id]) {
        notesApi
          .readAttachmentDataUrl(activeNote.id, att.id)
          .then((url) => setAttachmentUrls((prev) => ({ ...prev, [att.id]: url })))
          .catch(() => {});
      }
    }
  }, [activeNote?.id, activeNote?.attachments.length]);

  const scheduleDraftSave = (nextTitle: string, nextContent: string) => {
    if (!activeNote || activeNote.is_read_only) return;
    if (activeNote.is_locked && !unlockedPlaintext[activeNote.id]) return;
    const lockedPw = activeNote.is_locked ? unlockedPlaintext[activeNote.id]?.password : undefined;
    if (lockedPw) {
      setUnlockedPlaintext((p) => ({
        ...p,
        [activeNote.id]: { text: nextContent, password: lockedPw },
      }));
    }
    pendingDraftRef.current = {
      id: activeNote.id,
      title: nextTitle,
      content: nextContent,
      lockedPassword: lockedPw,
    };
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      flushPendingSave().catch(() => {});
    }, 350);
  };

  const folderSelectOptions = useMemo(
    () => flattenFoldersTree(snapshot?.folders ?? []),
    [snapshot?.folders],
  );

  const handleCreateFolder = async (name: string, parentId?: string | null) => {
    try {
      const created = await notesApi.createFolder({ name, parent_id: parentId ?? null });
      await refreshWorkspace();
      notify(`Dossier « ${created.name} » créé.`);
      return created;
    } catch (e) {
      notify(String(e));
    }
  };

  const handleRenameFolder = async (id: string, name: string) => {
    try {
      const renamed = await notesApi.renameFolder({ id, name });
      await refreshWorkspace();
      notify(`Dossier renommé en « ${renamed.name} ».`);
    } catch (e) {
      notify(String(e));
    }
  };

  const handleDeleteFolder = async (id: string) => {
    try {
      await notesApi.deleteFolder(id);
      if (activeFolderId === id) {
        setActiveFolderId(null);
      }
      await refreshWorkspace();
      await refreshFilteredList(searchQuery, section, activeTag);
      notify('Dossier supprimé (vos notes sont conservées).');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleMoveNotesToFolder = async (noteIds: string[], folderId: string | null) => {
    try {
      await notesApi.moveNotesToFolder(noteIds, folderId);
      await refreshWorkspace();
      await refreshFilteredList(searchQuery, section, activeTag);
      const targetName = folderId
        ? snapshot?.folders?.find((f) => f.id === folderId)?.name ?? 'dossier'
        : 'Sans dossier';
      notify(
        noteIds.length > 1
          ? `${noteIds.length} note(s) déplacée(s) vers « ${targetName} ».`
          : `Note déplacée vers « ${targetName} ».`,
      );
    } catch (e) {
      notify(String(e));
    }
  };

  const handleCreateNoteInFolder = async (folderId: string | null) => {
    await flushPendingSave();
    const initialTag = activeTag ? `#${activeTag}\n\n` : '';
    const validFolderId = folderId && folderId !== '__unfiled__' ? folderId : null;
    const created = await notesApi.create({
      title: '',
      content: `# Nouvelle note\n\n${initialTag}`,
      folder_id: validFolderId,
    });
    if (validFolderId) {
      setSection('all');
      setActiveTag(null);
      setActiveFolderId(validFolderId);
    }
    await refreshWorkspace();
    await refreshFilteredList(searchQuery, validFolderId ? 'all' : section, validFolderId ? null : activeTag, validFolderId ?? activeFolderId);
    await selectNote(created);
  };

  const handleCreateNote = async () => {
    await handleCreateNoteInFolder(activeFolderId && activeFolderId !== '__unfiled__' ? activeFolderId : null);
  };

  const handleOpenJournalToday = async () => {
    await flushPendingSave();
    const journal = await notesApi.getOrCreateJournalToday();
    setSection('journal');
    setActiveTag(null);
    await refreshWorkspace();
    await selectNote(journal);
  };

  const applyNoteFlagsAndRefresh = async (
    flags: { id: string; is_pinned?: boolean; is_archived?: boolean; is_trashed?: boolean; is_read_only?: boolean },
    message: string,
  ) => {
    try {
      await notesApi.setFlags(flags);
      if (flags.is_trashed && selectedId === flags.id) setSelectedId(null);
      await refreshWorkspace();
      await refreshFilteredList(searchQuery, section, activeTag);
      notify(message);
    } catch (e) {
      notify(String(e));
    }
  };

  const handleTogglePinSpecificNote = (note: NoteRecord) =>
    applyNoteFlagsAndRefresh(
      { id: note.id, is_pinned: !note.is_pinned },
      note.is_pinned ? 'Note désépinglée.' : 'Note épinglée.',
    );

  const handleToggleReadOnlySpecificNote = (note: NoteRecord) =>
    applyNoteFlagsAndRefresh(
      { id: note.id, is_read_only: !note.is_read_only },
      note.is_read_only ? 'Modification activée.' : 'Note passée en lecture seule.',
    );

  const handleToggleArchiveSpecificNote = (note: NoteRecord) =>
    applyNoteFlagsAndRefresh(
      { id: note.id, is_archived: !note.is_archived },
      note.is_archived ? 'Note sortie des archives.' : 'Note archivée.',
    );

  const handleTrashSpecificNote = (note: NoteRecord) =>
    applyNoteFlagsAndRefresh({ id: note.id, is_trashed: true }, 'Note déplacée dans la corbeille.');

  const handleRestoreSpecificNote = (note: NoteRecord) =>
    applyNoteFlagsAndRefresh({ id: note.id, is_trashed: false }, 'Note restaurée depuis la corbeille.');

  const handleDuplicateSpecificNote = async (note: NoteRecord) => {
    try {
      await flushPendingSave();
      const copy = await notesApi.duplicateNote(note.id);
      await refreshWorkspace();
      await refreshFilteredList(searchQuery, section, activeTag);
      await selectNote(copy);
      notify('Note dupliquée.');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleExportSpecificNote = async (note: NoteRecord) => {
    await selectNote(note);
    setShowExportModal(true);
  };

  const handleDeleteSpecificNotePermanently = async (note: NoteRecord) => {
    try {
      await notesApi.deletePermanently(note.id);
      if (selectedId === note.id) setSelectedId(null);
      setWorkspaceTabs((prev) => prev.filter((t) => t.id !== note.id));
      if (primaryTabId === note.id) setPrimaryTabId(null);
      if (secondaryTabId === note.id) setSecondaryTabId(null);
      await refreshWorkspace();
      await refreshFilteredList(searchQuery, section, activeTag);
      notify('Note supprimée définitivement.');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleCreateSubpageForNote = async (parentId: string) => {
    await flushPendingSave();
    const sub = await notesApi.create({
      title: 'Nouvelle sous-page',
      content: '# Nouvelle sous-page\n\n',
      parent_id: parentId,
      folder_id: activeFolderId && activeFolderId !== '__unfiled__' ? activeFolderId : null,
    });
    await refreshWorkspace();
    await refreshFilteredList(searchQuery, section, activeTag);
    await selectNote(sub);
    notify('Sous-page créée ✓');
  };

  const handleToggleTask = (lineIdx: number) => {
    if (!activeNote || activeNote.is_read_only) return;
    const next = toggleTaskAtLine(draftContent, lineIdx);
    setDraftContent(next);
    scheduleDraftSave(draftTitle, next);
  };

  const handleMoveTask = (lineIdx: number, dir: 'up' | 'down') => {
    if (!activeNote || activeNote.is_read_only) return;
    const next = moveTaskLine(draftContent, lineIdx, dir);
    setDraftContent(next);
    scheduleDraftSave(draftTitle, next);
  };

  const handleClickWikiLink = async (target: string, sec?: string) => {
    if (!snapshot) return;
    const found = resolveNoteByTitleOrAlias(snapshot.notes, target);
    if (found) {
      await selectNote(found);
      if (sec) {
        const slug = slugifyHeading(sec);
        requestAnimationFrame(() => {
          document.getElementById(`note-heading-${slug}`)?.scrollIntoView({ behavior: 'smooth' });
        });
      }
    } else {
      const created = await notesApi.create({
        title: target,
        content: `# ${target}\n\nCréée depuis [[${activeNote?.title ?? ''}]]\n`,
      });
      await refreshWorkspace();
      await selectNote(created);
      notify(`Note Wiki « ${target} » créée et liée.`);
    }
  };

  const allTagsList = useMemo(() => {
    if (!snapshot) return [];
    const set = new Set<string>();
    for (const n of snapshot.notes) {
      for (const t of n.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [snapshot]);

  const theme = resolveNotesTheme(snapshot?.config.theme);
  const tagTree = useMemo(
    () => (snapshot ? buildHierarchicalTagTree(snapshot.notes, snapshot.tag_metas) : []),
    [snapshot],
  );
  const appGlyph =
    APP_ICON_OPTIONS.find((i) => i.id === snapshot?.config.app_icon)?.glyph ?? '🪶';

  useEffect(() => {
    if (!snapshot?.config.theme) return;
    syncWindowThemeChrome(
      {
        bgHex: theme.sidebarBg,
        textHex: theme.heading,
        borderHex: theme.accent,
        isLight: !theme.isDark,
      },
      'self',
    ).catch(() => {});
  }, [snapshot?.config.theme, theme.sidebarBg, theme.heading, theme.accent, theme.isDark]);

  useEffect(() => {
    const windowTitle = activeNote?.title
      ? `${activeNote.title} — Note-Book`
      : 'Note-Book — Notes Pro & Wiki';
    void setAppWindowTitle(windowTitle);
  }, [activeNote?.title]);

  const quickCommands = useMemo<NotesQuickCommand[]>(
    () => [
      { id: 'new-note', label: 'Nouvelle note', category: 'Création', shortcut: 'Ctrl+N', run: () => { void handleCreateNote(); } },
      { id: 'journal', label: 'Journal du jour', category: 'Création', run: () => { void handleOpenJournalToday(); } },
      { id: 'database', label: 'Ouvrir Bases Relationnelles / Kanban', category: 'Vues', run: () => setShowDatabaseModal(true) },
      { id: 'canvas', label: 'Ouvrir Tableau Blanc Infini (Canvas)', category: 'Vues', run: () => setShowCanvasModal(true) },
      { id: 'blocks', label: 'Basculer Mode Blocs Drag & Drop', category: 'Édition', run: () => setBlocksMode((b) => !b) },
      { id: 'comments', label: 'Afficher / masquer Commentaires en marge', category: 'Collaboration', run: () => setShowCommentsDrawer((c) => !c) },
      { id: 'graph', label: 'Graphe de connaissances', category: 'Vues', run: () => setShowGraphModal(true) },
      { id: 'tasks', label: 'Tableau global des tâches', category: 'Vues', run: () => setShowGlobalTasksModal(true) },
      { id: 'flashcards', label: 'Révision Flashcards (SM-2)', category: 'Étude', run: () => setShowFlashcardsModal(true) },
      { id: 'slideshow', label: 'Mode Diaporama / Présentation', category: 'Présentation', run: () => setShowSlideshowModal(true) },
      { id: 'voice-memo', label: 'Mémo vocal & Transcription Whisper', category: 'Audio', run: () => setShowVoiceMemoModal(true) },
      { id: 'export', label: 'Exporter / Livre Wiki (.html, .pdf...)', category: 'Export', run: () => setShowExportModal(true) },
      { id: 'backup-zip', label: 'Sauvegarde ZIP (chiffrée optionnelle)', category: 'Sécurité', run: () => setShowBackupZipModal(true) },
      { id: 'vault-folder', label: 'Ouvrir un dossier local (.md) / Import ZIP massif', category: 'Coffre', run: () => setVaultSyncTab('vault') },
      { id: 'sync-git', label: 'Synchroniser le coffre avec Git', category: 'Synchronisation', run: () => setVaultSyncTab('git') },
      { id: 'sync-webdav', label: 'Synchroniser via WebDAV / Nextcloud', category: 'Synchronisation', run: () => setVaultSyncTab('webdav') },
      { id: 'publish-gist', label: 'Publier sur GitHub Gist', category: 'Partage', run: () => setVaultSyncTab('gist') },
      { id: 'maintenance', label: 'Audit & Maintenance du coffre', category: 'Maintenance', run: () => setShowMaintenanceModal(true) },
      { id: 'settings', label: 'Paramètres & Thèmes Notes Pro', category: 'Réglages', run: () => setShowSettings(true) },
      { id: 'zen', label: 'Basculer Mode Focus Zen', category: 'Affichage', shortcut: 'Ctrl+Shift+F', run: () => setZenMode((z) => !z) },
      { id: 'lock-all', label: 'Tout verrouiller maintenant', category: 'Sécurité', run: triggerGlobalLock },
    ],
    [triggerGlobalLock],
  );

  const resolvedTabs = useMemo(() => {
    const byId = new Map((snapshot?.notes ?? []).map((n) => [n.id, n]));
    return workspaceTabs.filter((t) => {
      if (t.kind === 'doc') return true;
      const n = byId.get(t.noteId);
      return Boolean(n && !n.is_trashed);
    });
  }, [snapshot?.notes, workspaceTabs]);

  const primaryTab = useMemo(
    () => resolvedTabs.find((t) => t.id === primaryTabId) ?? null,
    [resolvedTabs, primaryTabId],
  );

  const secondaryTab = useMemo(
    () => resolvedTabs.find((t) => t.id === secondaryTabId) ?? null,
    [resolvedTabs, secondaryTabId],
  );

  const activeDocPath = useMemo(() => {
    const focusedTab = focusedPane === 2 ? secondaryTab : primaryTab;
    if (focusedTab?.kind === 'doc') return focusedTab.path;
    if (secondaryTab?.kind === 'doc') return secondaryTab.path;
    if (primaryTab?.kind === 'doc') return primaryTab.path;
    return null;
  }, [focusedPane, primaryTab, secondaryTab]);

  const openExternalDoc = useCallback(
    (file: MountedFileItem, openInSplit = false) => {
      const tabId = `doc::${file.path}`;
      const tab: WorkspaceTab = {
        kind: 'doc',
        id: tabId,
        path: file.path,
        name: file.name,
        ext: file.ext,
        docKind: String(file.kind),
      };
      setWorkspaceTabs((prev) => (prev.some((t) => t.id === tabId) ? prev : [...prev, tab].slice(-14)));
      if (openInSplit) {
        setSecondaryTabId(tabId);
        setPaneSplitLayout((cur) => (cur === 'single' ? 'cols' : cur));
        setFocusedPane(2);
        setPrimaryTabId((cur) => cur ?? selectedId ?? null);
      } else if (paneSplitLayout !== 'single' && focusedPane === 2) {
        setSecondaryTabId(tabId);
      } else {
        setPrimaryTabId(tabId);
        setFocusedPane(1);
      }
    },
    [paneSplitLayout, focusedPane, selectedId],
  );

  const openTabInSecondaryPane = useCallback(
    (tabId: string) => {
      setSecondaryTabId(tabId);
      setPaneSplitLayout((cur) => (cur === 'single' ? 'cols' : cur));
      setFocusedPane(2);
      if (primaryTabId === tabId) {
        const alt =
          resolvedTabs.find((t) => t.id !== tabId && t.kind === 'note') ??
          resolvedTabs.find((t) => t.id !== tabId) ??
          null;
        if (alt) setPrimaryTabId(alt.id);
      }
    },
    [primaryTabId, resolvedTabs],
  );

  const activateSplitMode = useCallback(
    (mode: 'single' | 'cols' | 'rows') => {
      setPaneSplitLayout(mode);
      if (mode !== 'single' && !secondaryTabId) {
        const candidate =
          resolvedTabs.find((t) => t.id !== primaryTabId) ??
          null;
        if (candidate) setSecondaryTabId(candidate.id);
      }
    },
    [primaryTabId, resolvedTabs, secondaryTabId],
  );

  const closeTab = useCallback(
    (tabId: string) => {
      const remaining = resolvedTabs.filter((x) => x.id !== tabId);
      setWorkspaceTabs((prev) => prev.filter((x) => x.id !== tabId));
      if (primaryTabId === tabId) {
        const fallback = remaining.find((t) => t.id !== secondaryTabId) ?? remaining[0] ?? null;
        if (fallback?.kind === 'note') {
          const target = snapshot?.notes.find((n) => n.id === fallback.noteId);
          if (target) {
            void selectNote(target, false);
          } else {
            setPrimaryTabId(null);
          }
        } else {
          setPrimaryTabId(fallback ? fallback.id : null);
        }
      }
      if (secondaryTabId === tabId) {
        const nextSec = remaining.find((t) => t.id !== primaryTabId)?.id ?? null;
        setSecondaryTabId(nextSec);
        if (!nextSec && paneSplitLayout !== 'single') {
          setFocusedPane(1);
        }
      }
    },
    [paneSplitLayout, primaryTabId, resolvedTabs, secondaryTabId, selectNote, snapshot?.notes],
  );

  const closeOtherTabs = useCallback(
    (keepId: string) => {
      const kept = resolvedTabs.find((t) => t.id === keepId);
      setWorkspaceTabs(kept ? [kept] : []);
      setPrimaryTabId(keepId);
      setSecondaryTabId(null);
      setPaneSplitLayout('single');
      setFocusedPane(1);
      if (kept?.kind === 'note') {
        const n = snapshot?.notes.find((item) => item.id === kept.noteId);
        if (n) void selectNote(n, false);
      }
    },
    [resolvedTabs, selectNote, snapshot?.notes],
  );

  const handleMountExternalFolder = async () => {
    try {
      const updated = await notesApi.mountExternalFolder();
      if (!updated) return;
      setMountedFolders(updated);
      const last = updated[updated.length - 1];
      notify(last ? `Dossier « ${last.name} » ajouté à l’explorateur.` : 'Dossiers externes mis à jour ✓');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleRefreshMountedFolders = async () => {
    try {
      const mounted = await notesApi.listMountedFolders();
      setMountedFolders(mounted);
      notify('Dossiers externes actualisés ✓');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleUnmountExternalFolder = async (folderId: string) => {
    try {
      await notesApi.unmountExternalFolder(folderId);
      await refreshWorkspace();
      notify('Dossier externe retiré de l’explorateur.');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleInsertMarkdownFromDoc = useCallback(
    (md: string) => {
      if (!activeNote) {
        notify('Ouvrez ou sélectionnez d’abord une note pour y insérer cet extrait.');
        return;
      }
      if (activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) {
        notify('La note active est protégée / en lecture seule.');
        return;
      }
      const sep = draftContent.endsWith('\n\n') ? '' : draftContent.endsWith('\n') ? '\n' : '\n\n';
      const next = `${draftContent}${sep}${md.trim()}\n`;
      setDraftContent(next);
      scheduleDraftSave(draftTitle, next);
      notify(`Extrait inséré dans « ${activeNote.title || 'Sans titre'} » ✓`);
    },
    [activeNote, draftContent, draftTitle, scheduleDraftSave, unlockedPlaintext],
  );

  const notionDatabases = useMemo<NotionDatabase[]>(() => {
    const raw = snapshot?.notion_databases;
    return Array.isArray(raw) && raw.length > 0 ? (raw as NotionDatabase[]) : createStarterDatabases();
  }, [snapshot?.notion_databases]);

  const canvasDocs = useMemo<InfiniteCanvasDoc[] | undefined>(() => {
    const raw = snapshot?.canvases;
    return Array.isArray(raw) && raw.length > 0 ? (raw as InfiniteCanvasDoc[]) : undefined;
  }, [snapshot?.canvases]);

  const dueReminders = useMemo(
    () => (snapshot ? extractDueReminders(snapshot.notes) : []),
    [snapshot?.notes],
  );

  // Active @remind(YYYY-MM-DD HH:mm) desktop scheduler
  useEffect(() => {
    if (!snapshot) return;
    const checkReminders = () => {
      const nowMs = Date.now();
      let fired: Record<string, boolean> = {};
      try {
        fired = JSON.parse(localStorage.getItem('cryptinel_notes_fired_reminders_v1') || '{}');
      } catch {
        fired = {};
      }
      let changed = false;
      for (const rem of dueReminders) {
        if (rem.dueMs <= nowMs && !fired[rem.key]) {
          fired[rem.key] = true;
          changed = true;
          const title = `⏰ Rappel Note — ${rem.noteTitle}`;
          notify(`${title} : ${rem.lineText}`);
          notesApi.sendDesktopNotification(title, rem.lineText).catch(() => {});
        }
      }
      if (changed) {
        try {
          localStorage.setItem('cryptinel_notes_fired_reminders_v1', JSON.stringify(fired));
        } catch {
          // ignore
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 25_000);
    return () => window.clearInterval(timer);
  }, [dueReminders]);

  const breadcrumbsChain = useMemo(() => {
    if (!snapshot || !activeNote) return [];
    const byId = new Map(snapshot.notes.map((n) => [n.id, n]));
    const chain: NoteRecord[] = [];
    const seen = new Set<string>();
    let cur: NoteRecord | undefined = activeNote;
    while (cur && !seen.has(cur.id) && chain.length < 10) {
      seen.add(cur.id);
      chain.unshift(cur);
      cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
    }
    return chain;
  }, [snapshot?.notes, activeNote]);

  const handleRunActionButton = useCallback(
    (actionType: string, payload: string, label: string) => {
      if (actionType === 'open_canvas') {
        setShowCanvasModal(true);
        return;
      }
      if (actionType === 'open_database') {
        setShowDatabaseModal(true);
        return;
      }
      if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
      if (actionType === 'insert_journal_entry') {
        const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const entry = `\n### Entrée (${stamp})\n- ${payload || 'Nouvelle entrée'}\n`;
        const next = `${draftContent.replace(/\n+$/, '')}\n${entry}`;
        setDraftContent(next);
        scheduleDraftSave(draftTitle, next);
        notify(`Bouton « ${label} » exécuté ✓`);
        return;
      }
      const line = payload || `- [ ] Tâche ajoutée (${label})`;
      const next = `${draftContent.replace(/\n+$/, '')}\n${line}\n`;
      setDraftContent(next);
      scheduleDraftSave(draftTitle, next);
      notify(`Action « ${label} » exécutée ✓`);
    },
    [activeNote, draftContent, draftTitle],
  );

  const insertAttachmentImageIntoPage = useCallback(
    (att: NoteAttachment, dataUrl?: string) => {
      if (dataUrl) {
        setAttachmentUrls((prev) => ({ ...prev, [att.id]: dataUrl }));
      }
      if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
      const mdImg = formatNoteImageMarkdown({
        alt: att.name,
        src: `attachment:${att.id}`,
        widthPct: 60,
        align: 'center',
        wrap: 'inline',
        x: 0,
        y: 0,
      });
      setDraftContent((prev) => {
        const trimmed = prev.replace(/\n+$/, '');
        const next = trimmed ? `${trimmed}\n\n${mdImg}\n` : `${mdImg}\n`;
        scheduleDraftSave(draftTitle, next);
        return next;
      });
    },
    [activeNote, draftTitle],
  );

  const handleAttachFileToActiveNote = async () => {
    if (!activeNote) return;
    try {
      const res = await notesApi.addAttachmentFile(activeNote.id, null, true);
      if (res.attachment.kind === 'image' || res.attachment.kind === 'sketch') {
        const url = await notesApi.readAttachmentDataUrl(activeNote.id, res.attachment.id).catch(() => undefined);
        insertAttachmentImageIntoPage(res.attachment, url);
      }
      await refreshWorkspace();
      notify(`Pièce jointe « ${res.attachment.name} » ajoutée${res.attachment.ocr_text ? ' (OCR indexé)' : ''}.`);
    } catch (e) {
      if (!String(e).includes('annulée')) notify(String(e));
    }
  };

  const handlePasteImageToActiveNote = async (dataUrl: string) => {
    if (!activeNote) return;
    try {
      const res = await notesApi.addAttachmentDataUrl(activeNote.id, 'capture_collee.png', dataUrl, null, true);
      insertAttachmentImageIntoPage(res.attachment, dataUrl);
      await refreshWorkspace();
      notify(`Image collée dans la page (« ${res.attachment.name} »)`);
    } catch (e) {
      notify(String(e));
    }
  };

  const handleScanWiaToActiveNote = async () => {
    if (!activeNote) return;
    try {
      const res = await notesApi.scanWiaAttachment(activeNote.id, true);
      if (res.attachment.kind === 'image') {
        const url = await notesApi.readAttachmentDataUrl(activeNote.id, res.attachment.id).catch(() => undefined);
        insertAttachmentImageIntoPage(res.attachment, url);
      }
      await refreshWorkspace();
      notify(`Document scanné : ${res.attachment.name}`);
    } catch (e) {
      notify(String(e));
    }
  };

  if (bootError) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#16171b] text-zinc-200 p-6 text-center gap-3">
        <div className="text-sm font-semibold text-rose-400">Erreur de chargement Notes Pro</div>
        <div className="text-xs text-zinc-400 max-w-md">{bootError}</div>
        <button
          type="button"
          onClick={() => {
            setBootError(null);
            refreshWorkspace().catch((e) => setBootError(String(e)));
          }}
          className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-semibold cursor-pointer"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div
        className="flex items-center justify-center h-full min-h-[260px] text-sm"
        style={{ color: 'var(--text-secondary)' }}
      >
        Chargement de Notes Pro & Wiki...
      </div>
    );
  }

  return (
    <div
      className="flex flex-col w-full h-full overflow-hidden border-0"
      style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
    >
      {/* Top Action Bar (OS native titlebar handles title, drag & Snap Layouts when detached) */}
      <header
        className="px-3 py-2 border-b flex flex-wrap items-center gap-2 shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSidebar((s) => !s)}
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Afficher / masquer la barre des tags"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowList((s) => !s)}
            className="px-2 py-1 rounded-lg text-xs border hover:opacity-85 cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Afficher / masquer la liste des notes"
          >
            Liste
          </button>
          <button
            type="button"
            disabled={historyIdx <= 0}
            onClick={() => {
              const targetId = history[historyIdx - 1];
              const target = snapshot.notes.find((n) => n.id === targetId);
              if (target) {
                setHistoryIdx((i) => i - 1);
                selectNote(target, false);
              }
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            title="Note précédente"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={historyIdx >= history.length - 1}
            onClick={() => {
              const targetId = history[historyIdx + 1];
              const target = snapshot.notes.find((n) => n.id === targetId);
              if (target) {
                setHistoryIdx((i) => i + 1);
                selectNote(target, false);
              }
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            title="Note suivante"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Search Input */}
        <div
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border flex-1 min-w-[200px] max-w-md"
          style={{ background: theme.appBg, borderColor: theme.border }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: theme.muted }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher texte, #tag, @todo, @images, @today, OCR..."
            className="w-full bg-transparent text-xs outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[10px] opacity-60 hover:opacity-100 cursor-pointer"
            >
              Effacer
            </button>
          )}
        </div>

        {/* Quick Create & Import */}
        <button
          type="button"
          onClick={handleCreateNote}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
          style={{ background: theme.accent }}
        >
          <FilePlus2 className="w-3.5 h-3.5" /> Nouvelle note
        </button>

        <button
          type="button"
          onClick={async () => {
            try {
              const imported = await notesApi.importFile(null);
              await refreshWorkspace();
              await refreshFilteredList(searchQuery, section, activeTag);
              await selectNote(imported);
              notify(`Note « ${imported.title} » importée.`);
            } catch (e) {
              if (!String(e).includes('annulé')) notify(String(e));
            }
          }}
          className="px-2.5 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Importer (.md, .txt, .html, .textbundle)"
        >
          <FolderInput className="w-3.5 h-3.5" /> Importer
        </button>

        <button
          type="button"
          onClick={() => setShowTemplatesModal(true)}
          className="px-2.5 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Modèles de notes & création rapide"
        >
          <LayoutTemplate className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Modèles
        </button>

        <button
          type="button"
          onClick={() => setShowGraphModal(true)}
          className="px-2.5 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Graphe de connaissances interactif (WikiLinks & #Tags)"
        >
          <GitBranch className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Graphe
        </button>

        <button
          type="button"
          onClick={() => setShowGlobalTasksModal(true)}
          className="px-2.5 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Tableau global de toutes les tâches"
        >
          <CheckSquare className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Tâches
        </button>

        <button
          type="button"
          onClick={() => setShowDatabaseModal(true)}
          className="px-2 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Bases de données relationnelles (Tableau, Kanban, Calendrier, Timeline, Galerie, Graphiques, Formulaire)"
        >
          <Kanban className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          <span className="hidden xl:inline">Base</span>
        </button>

        <button
          type="button"
          onClick={() => setShowCanvasModal(true)}
          className="px-2 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Tableau blanc spatial infini (Obsidian Canvas)"
        >
          <Layers className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          <span className="hidden xl:inline">Canvas</span>
        </button>

        {dueReminders.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const target = snapshot.notes.find((n) => n.id === dueReminders[0].noteId);
              if (target) void selectNote(target);
              notify(`Prochain rappel : ${dueReminders[0].dateTimeStr} — ${dueReminders[0].lineText}`);
            }}
            className="px-2 py-1 rounded-xl text-[11px] border inline-flex items-center gap-1 cursor-pointer"
            style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
            title="Rappels programmés (@remind)"
          >
            <AlarmClock className="w-3 h-3" /> {dueReminders.length}
          </button>
        )}

        <button
          type="button"
          onClick={() => setVaultSyncTab('vault')}
          className="px-2 py-1.5 rounded-xl text-xs border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
          style={{
            borderColor: snapshot.external_md_mode ? theme.accent : theme.border,
            background: snapshot.external_md_mode ? theme.accentSoft : 'transparent',
            color: snapshot.external_md_mode ? theme.accent : theme.text,
          }}
          title="Ouvrir un dossier local .md, importer un coffre Dossier/ZIP ou synchroniser (Git / WebDAV / Gist)"
        >
          <FolderSync className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          <span className="hidden xl:inline">{snapshot.external_md_mode ? 'Dossier .md' : 'Coffre / Sync'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowFlashcardsModal(true)}
          className="p-1.5 rounded-xl border cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Flashcards & répétition espacée SM-2 (Question :: Réponse)"
        >
          <Brain className="w-3.5 h-3.5" style={{ color: theme.accent }} />
        </button>

        <button
          type="button"
          onClick={() => setShowCommandPalette(true)}
          className="p-1.5 rounded-xl border cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Palette de commandes & Quick Switcher (Ctrl+K / Ctrl+P)"
        >
          <Command className="w-3.5 h-3.5" style={{ color: theme.text }} />
        </button>

        <button
          type="button"
          onClick={triggerGlobalLock}
          className="p-1.5 rounded-xl border cursor-pointer hover:opacity-85"
          style={{ borderColor: theme.border }}
          title="Tout verrouiller (confidentialité immédiate)"
        >
          <Lock className="w-3.5 h-3.5" style={{ color: theme.accent }} />
        </button>

        <button
          type="button"
          onClick={() => setZenMode((z) => !z)}
          className="p-1.5 rounded-xl border cursor-pointer hover:opacity-85"
          style={{
            borderColor: zenMode ? theme.accent : theme.border,
            color: zenMode ? theme.accent : theme.text,
            background: zenMode ? theme.accentSoft : 'transparent',
          }}
          title="Mode Focus Zen sans distraction (Ctrl+Shift+F)"
        >
          {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {/* Active Note Toolbar Actions */}
        {activeNote && (
          <div className="ml-auto flex flex-wrap items-center gap-1">
            {/* View Mode Selector */}
            <div className="flex items-center rounded-lg border p-0.5" style={{ borderColor: theme.border, background: theme.appBg }}>
              {[
                { id: 'direct' as const, label: 'Direct', icon: <FileEdit className="w-3 h-3" /> },
                { id: 'editor' as const, label: 'Éditeur', icon: <Pencil className="w-3 h-3" /> },
                { id: 'split' as const, label: 'Split', icon: <Columns className="w-3 h-3" /> },
                { id: 'reading' as const, label: 'Lecture', icon: <Eye className="w-3 h-3" /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setBlocksMode(false);
                    setViewMode(m.id);
                  }}
                  className="px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    background: !blocksMode && viewMode === m.id ? theme.accentSoft : 'transparent',
                    color: !blocksMode && viewMode === m.id ? theme.accent : theme.muted,
                  }}
                >
                  {m.icon}
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBlocksMode((b) => !b)}
                className="px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  background: blocksMode ? theme.accentSoft : 'transparent',
                  color: blocksMode ? theme.accent : theme.muted,
                }}
                title="Mode Blocs Notion (Glisser-déposer ⋮⋮ & 2 à 5 colonnes)"
              >
                <GripVertical className="w-3 h-3" />
                <span className="hidden md:inline">Blocs</span>
              </button>
            </div>

            {viewMode === 'split' && (
              <button
                type="button"
                onClick={() => setSplitDirectEdit((v) => !v)}
                title="Activer / désactiver l’édition directe WYSIWYG sur le panneau résultat"
                className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  borderColor: splitDirectEdit ? theme.accent : theme.border,
                  background: splitDirectEdit ? theme.accentSoft : theme.appBg,
                  color: splitDirectEdit ? theme.accent : theme.muted,
                }}
              >
                <FileEdit className="w-3 h-3" />
                <span className="hidden md:inline">Modifier résultat</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                notesApi
                  .setFlags({ id: activeNote.id, is_pinned: !activeNote.is_pinned })
                  .then(() => refreshWorkspace())
                  .catch((e) => notify(String(e)))
              }
              title={activeNote.is_pinned ? 'Désépingler' : 'Épingler'}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{
                borderColor: activeNote.is_pinned ? theme.accent : theme.border,
                color: activeNote.is_pinned ? theme.accent : theme.muted,
              }}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowSlideshowModal(true)}
              title="Mode Diaporama / Présentation (--- ou ## H2)"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border, color: theme.accent }}
            >
              <Presentation className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowVoiceMemoModal(true)}
              title="Mémo vocal & Transcription Whisper locale"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border, color: theme.accent }}
            >
              <Mic className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              title="Historique des versions & diff"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              <History className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              title="Exporter (.md, .txt, .html, .rtf, .textbundle, .pdf, .docx, .epub, .jpg)"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            {/* More Actions Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((m) => !m)}
                title="Plus d'actions sur la note (Dupliquer, Objectif, Chiffrer AES-256, Archiver, Corbeille)"
                className="p-1.5 rounded-lg border cursor-pointer"
                style={{
                  borderColor: showMoreMenu ? theme.accent : theme.border,
                  color: showMoreMenu ? theme.accent : theme.text,
                }}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {showMoreMenu && (
                <div
                  className="absolute right-0 mt-1.5 w-56 rounded-xl border shadow-2xl z-40 p-1.5 text-xs space-y-0.5"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  <button
                    type="button"
                    onClick={async () => {
                      setShowMoreMenu(false);
                      try {
                        await flushPendingSave();
                        const copy = await notesApi.duplicateNote(activeNote.id);
                        await refreshWorkspace();
                        await refreshFilteredList(searchQuery, section, activeTag);
                        await selectNote(copy);
                        notify(`Note dupliquée : « ${copy.title} »`);
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <CopyPlus className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Dupliquer cette note
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setGoalDraft(String(activeNote.word_goal || 500));
                      setShowGoalInput((g) => !g);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Target className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Objectif de mots…
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      notesApi
                        .setFlags({ id: activeNote.id, is_read_only: !activeNote.is_read_only })
                        .then(() => refreshWorkspace())
                        .catch((e) => notify(String(e)));
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                    {activeNote.is_read_only ? 'Désactiver lecture seule' : 'Activer lecture seule'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setLockModalMode(activeNote.is_locked ? 'unlock' : 'lock');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    {activeNote.is_locked ? (
                      <Unlock className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                    ) : (
                      <Lock className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                    )}
                    {activeNote.is_locked ? 'Déverrouiller (AES-256)' : 'Chiffrer par mot de passe'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      notesApi
                        .setFlags({ id: activeNote.id, is_archived: !activeNote.is_archived })
                        .then(() => refreshWorkspace())
                        .catch((e) => notify(String(e)));
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    {activeNote.is_archived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    {activeNote.is_archived ? 'Sortir des archives' : 'Archiver la note'}
                  </button>
                  <div className="my-1 border-t" style={{ borderColor: theme.border }} />
                  <button
                    type="button"
                    onClick={async () => {
                      setShowMoreMenu(false);
                      try {
                        if (activeNote.is_trashed) {
                          await notesApi.deletePermanently(activeNote.id);
                          setSelectedId(null);
                          notify('Note supprimée définitivement.');
                        } else {
                          await notesApi.setFlags({ id: activeNote.id, is_trashed: true });
                          notify('Note déplacée dans la corbeille.');
                        }
                        await refreshWorkspace();
                        await refreshFilteredList(searchQuery, section, activeTag);
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {activeNote.is_trashed ? 'Supprimer définitivement' : 'Mettre à la corbeille'}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowInspector((s) => !s)}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              title="Inspecteur (Plan, Backlinks, Tâches, Stats)"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </header>

      {/* Main 3/4 Pane Workspace */}
      {showGoalInput && activeNote && (
        <div
          className="px-4 py-2 border-b flex items-center gap-2 text-xs shrink-0"
          style={{ background: theme.cardBg, borderColor: theme.border }}
        >
          <span>Objectif de mots pour « {activeNote.title} » :</span>
          <input
            type="number"
            min={0}
            step={50}
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
            className="w-24 px-2 py-1 rounded border bg-transparent outline-none"
            style={{ borderColor: theme.border }}
          />
          <button
            type="button"
            onClick={async () => {
              const num = parseInt(goalDraft, 10);
              await notesApi.setWordGoal(activeNote.id, Number.isFinite(num) && num > 0 ? num : null);
              await refreshWorkspace();
              setShowGoalInput(false);
              notify(num > 0 ? `Objectif fixé à ${num} mots.` : 'Objectif retiré.');
            }}
            className="px-3 py-1 rounded text-white font-semibold cursor-pointer"
            style={{ background: theme.accent }}
          >
            Appliquer
          </button>
          <button
            type="button"
            onClick={async () => {
              await notesApi.setWordGoal(activeNote.id, null);
              await refreshWorkspace();
              setShowGoalInput(false);
            }}
            className="px-2.5 py-1 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            Désactiver
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!zenMode && showSidebar && (
          <>
            <div className="shrink-0 min-h-0 flex" style={{ width: layoutSizes.sidebarWidth }}>
              <NotesSidebar
            notes={snapshot.notes}
            folders={snapshot.folders ?? []}
            tagTree={tagTree}
            tagMetas={snapshot.tag_metas}
            section={section}
            activeTag={activeTag}
            activeFolderId={activeFolderId}
            activeNoteId={selectedId}
            searchQuery={searchQuery}
            theme={theme}
            appGlyph={appGlyph}
            onSelectSection={setSection}
            onSelectTag={setActiveTag}
            onSelectFolder={setActiveFolderId}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onMoveNotesToFolder={handleMoveNotesToFolder}
            onCreateNoteInFolder={handleCreateNoteInFolder}
            onSelectNote={(n) => {
              void selectNote(n);
            }}
            onCreateSubpage={(parentId) => {
              void handleCreateSubpageForNote(parentId);
            }}
            onTogglePinNote={handleTogglePinSpecificNote}
            onDuplicateNote={handleDuplicateSpecificNote}
            onExportNote={(n) => {
              void handleExportSpecificNote(n);
            }}
            onToggleReadOnlyNote={handleToggleReadOnlySpecificNote}
            onToggleArchiveNote={handleToggleArchiveSpecificNote}
            onTrashNote={handleTrashSpecificNote}
            onRestoreNote={handleRestoreSpecificNote}
            onDeleteNotePermanently={handleDeleteSpecificNotePermanently}
            onAppendSearchToken={(tok) =>
              setSearchQuery((q) =>
                q.toLowerCase().includes(tok)
                  ? q.replace(new RegExp(tok, 'ig'), '').trim()
                  : `${q} ${tok}`.trim(),
              )
            }
            onCustomizeTag={setCustomizingTag}
            onOpenSettings={() => setShowSettings(true)}
            onOpenJournalToday={handleOpenJournalToday}
            onEmptyTrash={async () => {
              const removed = await notesApi.emptyTrash();
              notify(`${removed} note(s) supprimée(s) définitivement.`);
              await refreshWorkspace();
              await refreshFilteredList(searchQuery, section, activeTag);
            }}
            onBackupZip={() => {
              setBackupZipPassword('');
              setShowBackupZipModal(true);
            }}
            onOpenVaultSync={() => setVaultSyncTab('vault')}
            externalMdMode={Boolean(snapshot.external_md_mode)}
            mountedFolders={mountedFolders}
            activeDocPath={activeDocPath}
            onMountExternalFolder={() => {
              void handleMountExternalFolder();
            }}
            onRefreshMountedFolders={() => {
              void handleRefreshMountedFolders();
            }}
            onUnmountExternalFolder={(fid) => {
              void handleUnmountExternalFolder(fid);
            }}
            onOpenExternalDoc={(file, split) => {
              openExternalDoc(file, Boolean(split));
            }}
            onClose={() => setShowSidebar(false)}
          />
            </div>
            <PaneResizer
              theme={theme}
              title="Glisser pour redimensionner la barre latérale (double-clic = défaut)"
              onDragStart={() => {
                dragOriginRef.current.sidebarWidth = layoutSizes.sidebarWidth;
              }}
              onDragDelta={(dx) =>
                setLayoutSizes((prev) => ({
                  ...prev,
                  sidebarWidth: Math.round(Math.min(360, Math.max(160, dragOriginRef.current.sidebarWidth + dx))),
                }))
              }
              onReset={() => setLayoutSizes((prev) => ({ ...prev, sidebarWidth: 208 }))}
            />
          </>
        )}

        {/* Note Cards Column + Course Folders */}
        {!zenMode && showList && (
          <>
            <div className="shrink-0 min-h-0 flex" style={{ width: layoutSizes.listWidth }}>
              <NotesListColumn
            allNotes={snapshot.notes}
            visibleNotes={visibleNotes}
            folders={snapshot.folders ?? []}
            section={section}
            activeTag={activeTag}
            activeFolderId={activeFolderId}
            selectedId={selectedId}
            searchQuery={searchQuery}
            theme={theme}
            listLimit={listLimit}
            onIncreaseLimit={() => setListLimit((l) => l + 80)}
            onSelectNote={(n) => {
              void selectNote(n);
            }}
            onSelectFolder={(fid) => {
              setActiveTag(null);
              setSection('all');
              setActiveFolderId(fid);
            }}
            onCreateNoteInFolder={handleCreateNoteInFolder}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onMoveNotesToFolder={handleMoveNotesToFolder}
            onCreateSubpage={(parentId) => {
              void handleCreateSubpageForNote(parentId);
            }}
            onTogglePinNote={handleTogglePinSpecificNote}
            onDuplicateNote={handleDuplicateSpecificNote}
            onExportNote={(n) => {
              void handleExportSpecificNote(n);
            }}
            onToggleReadOnlyNote={handleToggleReadOnlySpecificNote}
            onToggleArchiveNote={handleToggleArchiveSpecificNote}
            onTrashNote={handleTrashSpecificNote}
            onRestoreNote={handleRestoreSpecificNote}
            onDeleteNotePermanently={handleDeleteSpecificNotePermanently}
            onMergeNotes={async (ids) => {
              try {
                await flushPendingSave();
                const merged = await notesApi.mergeNotes(ids, null);
                await refreshWorkspace();
                await refreshFilteredList(searchQuery, section, activeTag);
                await selectNote(merged);
                notify(`Notes fusionnées dans « ${merged.title} »`);
              } catch (e) {
                notify(String(e));
              }
            }}
            onClose={() => setShowList(false)}
          />
            </div>
            <PaneResizer
              theme={theme}
              title="Glisser pour redimensionner la liste des notes (double-clic = défaut)"
              onDragStart={() => {
                dragOriginRef.current.listWidth = layoutSizes.listWidth;
              }}
              onDragDelta={(dx) =>
                setLayoutSizes((prev) => ({
                  ...prev,
                  listWidth: Math.round(Math.min(460, Math.max(185, dragOriginRef.current.listWidth + dx))),
                }))
              }
              onReset={() => setLayoutSizes((prev) => ({ ...prev, listWidth: 248 }))}
            />
          </>
        )}

        {/* VS Code Multi-Tab Strip + Split Panes Workspace */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {!zenMode && (resolvedTabs.length > 0 || paneSplitLayout !== 'single') && (
            <div
              className="flex items-center justify-between gap-2 px-2 py-1 border-b shrink-0"
              style={{ background: theme.sidebarBg, borderColor: theme.border }}
            >
              <div className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1">
                {resolvedTabs.map((t) => {
                  const isNote = t.kind === 'note';
                  const noteObj = isNote ? snapshot.notes.find((n) => n.id === t.noteId) : undefined;
                  const label = isNote ? (noteObj?.title || 'Sans titre') : t.name;
                  const inPane1 = primaryTabId === t.id;
                  const inPane2 = paneSplitLayout !== 'single' && secondaryTabId === t.id;
                  const active = (focusedPane === 1 && inPane1) || (focusedPane === 2 && inPane2) || (paneSplitLayout === 'single' && inPane1);
                  const badge =
                    !isNote
                      ? t.docKind === 'pdf'
                        ? { text: 'PDF', color: '#f87171' }
                        : t.docKind === 'word'
                          ? { text: 'DOC', color: '#60a5fa' }
                          : t.docKind === 'ppt'
                            ? { text: 'PPT', color: '#fb923c' }
                            : t.docKind === 'excel'
                              ? { text: 'XLS', color: '#34d399' }
                              : t.docKind === 'image'
                                ? { text: 'IMG', color: '#c084fc' }
                                : { text: (t.ext || 'DOC').toUpperCase().slice(0, 4), color: theme.accent }
                      : null;

                  return (
                    <div
                      key={t.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setTabContextMenu({ tabId: t.id, x: e.clientX, y: e.clientY });
                      }}
                      className="group inline-flex items-center gap-1 pl-2 pr-1 py-1 rounded-lg text-[11px] border shrink-0 max-w-[215px]"
                      style={{
                        background: active ? theme.appBg : (inPane1 || inPane2) ? theme.cardBg : 'transparent',
                        borderColor: active ? theme.accent : (inPane1 || inPane2) ? theme.border : 'transparent',
                        color: active ? theme.heading : theme.muted,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (paneSplitLayout !== 'single' && secondaryTabId === t.id && focusedPane === 2) {
                            setFocusedPane(2);
                            if (isNote && noteObj) void selectNote(noteObj);
                            return;
                          }
                          if (paneSplitLayout !== 'single' && secondaryTabId === t.id && primaryTabId !== t.id) {
                            setFocusedPane(2);
                            return;
                          }
                          if (isNote && noteObj) {
                            void selectNote(noteObj);
                          } else if (paneSplitLayout !== 'single' && focusedPane === 2) {
                            setSecondaryTabId(t.id);
                          } else {
                            setPrimaryTabId(t.id);
                            setFocusedPane(1);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 truncate font-medium cursor-pointer"
                        title={isNote ? label : t.path}
                      >
                        {badge ? (
                          <span
                            className="text-[9px] font-bold px-1 rounded shrink-0"
                            style={{ background: `${badge.color}22`, color: badge.color }}
                          >
                            {badge.text}
                          </span>
                        ) : (
                          <FileText className="w-3 h-3 shrink-0 opacity-75" />
                        )}
                        <span className="truncate">{noteObj?.is_locked ? '🔒 ' : ''}{label}</span>
                      </button>

                      {paneSplitLayout !== 'single' && (inPane1 || inPane2) && (
                        <span
                          className="text-[9px] px-1 rounded font-bold shrink-0"
                          style={{ background: theme.accentSoft, color: theme.accent }}
                          title={inPane1 && inPane2 ? 'Ouvert dans Volet 1 & 2' : inPane1 ? 'Volet 1' : 'Volet 2'}
                        >
                          {inPane1 && inPane2 ? '1·2' : inPane1 ? '1' : '2'}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTabInSecondaryPane(t.id);
                        }}
                        className="p-0.5 rounded hover:bg-white/10 cursor-pointer opacity-0 group-hover:opacity-80 hover:!opacity-100 shrink-0"
                        title="Ouvrir côte à côte dans le Volet 2"
                      >
                        <Columns className="w-2.5 h-2.5" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(t.id);
                        }}
                        className="p-0.5 rounded hover:bg-white/10 cursor-pointer opacity-65 hover:opacity-100 shrink-0"
                        title="Fermer cet onglet"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* VS Code Split Layout Switcher */}
              <div
                className="inline-flex items-center rounded-lg border p-0.5 shrink-0"
                style={{ borderColor: theme.border, background: theme.appBg }}
              >
                <button
                  type="button"
                  onClick={() => activateSplitMode('single')}
                  className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    background: paneSplitLayout === 'single' ? theme.accentSoft : 'transparent',
                    color: paneSplitLayout === 'single' ? theme.accent : theme.muted,
                  }}
                  title="1 seul volet"
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => activateSplitMode('cols')}
                  className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    background: paneSplitLayout === 'cols' ? theme.accentSoft : 'transparent',
                    color: paneSplitLayout === 'cols' ? theme.accent : theme.muted,
                  }}
                  title="Split horizontal (côte à côte : Note + PDF/PPT/Excel)"
                >
                  <Columns className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => activateSplitMode('rows')}
                  className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    background: paneSplitLayout === 'rows' ? theme.accentSoft : 'transparent',
                    color: paneSplitLayout === 'rows' ? theme.accent : theme.muted,
                  }}
                  title="Split vertical (haut / bas)"
                >
                  <Rows2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}

          {tabContextMenu && (
            <div
              className="fixed inset-0 z-50"
              onClick={() => setTabContextMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setTabContextMenu(null);
              }}
            >
              <div
                className="fixed w-52 rounded-xl border shadow-2xl p-1 text-xs space-y-0.5"
                style={{
                  left: Math.min(tabContextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 220),
                  top: Math.min(tabContextMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 700) - 160),
                  background: theme.cardBg,
                  borderColor: theme.border,
                  color: theme.text,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    const tab = resolvedTabs.find((x) => x.id === tabContextMenu.tabId);
                    setTabContextMenu(null);
                    if (!tab) return;
                    if (tab.kind === 'note') {
                      const n = snapshot.notes.find((item) => item.id === tab.noteId);
                      if (n) void selectNote(n);
                    } else {
                      setPrimaryTabId(tab.id);
                      setFocusedPane(1);
                    }
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer flex items-center gap-2"
                >
                  <Square className="w-3.5 h-3.5 opacity-70" /> Ouvrir dans le Volet 1
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openTabInSecondaryPane(tabContextMenu.tabId);
                    setTabContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer flex items-center gap-2"
                >
                  <Split className="w-3.5 h-3.5 opacity-70" /> Ouvrir côte à côte (Volet 2)
                </button>
                <div className="my-1 border-t" style={{ borderColor: theme.border }} />
                <button
                  type="button"
                  onClick={() => {
                    closeTab(tabContextMenu.tabId);
                    setTabContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  Fermer l’onglet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeOtherTabs(tabContextMenu.tabId);
                    setTabContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  Fermer les autres onglets
                </button>
              </div>
            </div>
          )}

          <div
            ref={workspaceAreaRef}
            className={`flex-1 min-w-0 min-h-0 flex overflow-hidden ${paneSplitLayout === 'rows' ? 'flex-col' : 'flex-row'}`}
          >
            {/* Volet 1 (Primary Pane: Note Workspace or External Doc) */}
            <div
              onMouseDown={() => setFocusedPane(1)}
              className={`min-w-0 min-h-0 flex flex-col overflow-hidden ${paneSplitLayout === 'single' ? 'flex-1' : 'shrink-0'}`}
              style={
                paneSplitLayout === 'cols'
                  ? { width: `${layoutSizes.workspaceSplitRatio}%` }
                  : paneSplitLayout === 'rows'
                    ? { height: `${layoutSizes.workspaceSplitRatio}%` }
                    : undefined
              }
            >
              {primaryTab?.kind === 'doc' ? (
                <NativeDocViewer
                  path={primaryTab.path}
                  name={primaryTab.name}
                  theme={theme}
                  hasActiveNote={Boolean(activeNote)}
                  isFocusedPane={focusedPane === 1}
                  onFocusPane={() => setFocusedPane(1)}
                  onOpenSideBySide={() => {
                    const docId = primaryTab.id;
                    setSecondaryTabId(docId);
                    setPaneSplitLayout((cur) => (cur === 'single' ? 'cols' : cur));
                    setFocusedPane(2);
                    if (activeNote) {
                      setPrimaryTabId(activeNote.id);
                    } else {
                      const alt = resolvedTabs.find((t) => t.kind === 'note');
                      if (alt) setPrimaryTabId(alt.id);
                    }
                  }}
                  onInsertMarkdownIntoNote={handleInsertMarkdownFromDoc}
                  onNotify={notify}
                />
              ) : (
                <>
          {!zenMode && activeNote && (
            <div
              className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              {/* Fil d'Ariane (Breadcrumbs) */}
              <div className="flex items-center gap-1 flex-wrap min-w-0">
                {breadcrumbsChain.map((crumb, cIdx) => (
                  <React.Fragment key={crumb.id}>
                    {cIdx > 0 && <ChevronRight className="w-3 h-3 opacity-50" />}
                    <button
                      type="button"
                      onClick={() => { void selectNote(crumb); }}
                      className="px-1.5 py-0.5 rounded hover:bg-white/10 truncate max-w-[160px] cursor-pointer"
                      style={{ color: crumb.id === activeNote.id ? theme.heading : theme.muted, fontWeight: crumb.id === activeNote.id ? 600 : 400 }}
                    >
                      {crumb.icon ? `${crumb.icon} ` : ''}{crumb.title || 'Sans titre'}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={activeNote.folder_id ?? ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    void handleMoveNotesToFolder([activeNote.id], val);
                  }}
                  title="Classer cette note dans un dossier / cours"
                  className="px-2 py-0.5 rounded border text-[11px] outline-none cursor-pointer max-w-[165px]"
                  style={{
                    background: theme.cardBg,
                    borderColor: activeNote.folder_id ? theme.accent : theme.border,
                    color: activeNote.folder_id ? theme.accent : theme.muted,
                  }}
                >
                  <option value="">📂 Sans dossier</option>
                  {folderSelectOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    await flushPendingSave();
                    const sub = await notesApi.create({
                      title: 'Sous-page',
                      content: `# Sous-page de ${activeNote.title}\n\n`,
                      parent_id: activeNote.id,
                    });
                    await refreshWorkspace();
                    await refreshFilteredList(searchQuery, section, activeTag);
                    await selectNote(sub);
                  }}
                  className="px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, color: theme.accent }}
                  title="Créer une sous-page enfant"
                >
                  <Plus className="w-3 h-3" /> Sous-page
                </button>
                <button
                  type="button"
                  onClick={() => setShowCoverPicker((v) => !v)}
                  className="px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                  style={{ borderColor: showCoverPicker ? theme.accent : theme.border }}
                  title="Bannière de couverture & Icône de page"
                >
                  <ImageIcon className="w-3 h-3" /> <Smile className="w-3 h-3" /> Couverture / Icône
                </button>
                <button
                  type="button"
                  onClick={() => setShowCommentsDrawer((c) => !c)}
                  className="px-2 py-0.5 rounded border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                  style={{
                    borderColor: showCommentsDrawer ? theme.accent : theme.border,
                    background: showCommentsDrawer ? theme.accentSoft : 'transparent',
                    color: showCommentsDrawer ? theme.accent : theme.text,
                  }}
                >
                  <MessageSquare className="w-3 h-3" /> Commentaires ({(activeNote.comments ?? []).filter((x) => !x.resolved).length})
                </button>
              </div>
            </div>
          )}

          {/* Cover Banner & Page Icon Customization */}
          {!zenMode && activeNote && (activeNote.cover_url || activeNote.icon || showCoverPicker) && (
            <div className="border-b shrink-0" style={{ borderColor: theme.border, background: theme.cardBg }}>
              {activeNote.cover_url && (
                <div className="relative h-24 w-full overflow-hidden">
                  {activeNote.cover_url.startsWith('linear-gradient') ? (
                    <div className="w-full h-full" style={{ background: activeNote.cover_url }} />
                  ) : (
                    <img
                      src={activeNote.cover_url}
                      alt="Couverture"
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `50% ${activeNote.cover_offset ?? 50}%` }}
                    />
                  )}
                  <div className="absolute bottom-2 left-4 flex items-center gap-2">
                    {activeNote.icon && (
                      <span className="text-2xl px-2 py-0.5 rounded-xl bg-black/50 backdrop-blur">{activeNote.icon}</span>
                    )}
                  </div>
                </div>
              )}
              {showCoverPicker && (
                <div className="px-4 py-2 flex flex-wrap items-center gap-2 text-[11px]">
                  <span>Icône :</span>
                  {['📝', '🚀', '📚', '🧠', '⚙️', '📊', '🔒', '💡', '✅', '🎨', ''].map((ic) => (
                    <button
                      key={ic || 'none'}
                      type="button"
                      onClick={async () => {
                        await notesApi.setPageMeta({ id: activeNote.id, icon: ic });
                        await refreshWorkspace();
                      }}
                      className="px-1.5 py-0.5 rounded border cursor-pointer"
                      style={{ borderColor: activeNote.icon === ic ? theme.accent : theme.border }}
                    >
                      {ic || 'Aucune'}
                    </button>
                  ))}
                  <span className="ml-2">Couverture :</span>
                  {[
                    { lbl: 'Aurore', val: 'linear-gradient(135deg, #0ea5e9, #6366f1, #ec4899)' },
                    { lbl: 'Émeraude', val: 'linear-gradient(135deg, #059669, #10b981, #34d399)' },
                    { lbl: 'Rubis', val: 'linear-gradient(135deg, #991b1b, #ef4444, #f97316)' },
                    { lbl: 'URL...', val: '__url__' },
                    { lbl: 'Retirer', val: '' },
                  ].map((c) => (
                    <button
                      key={c.lbl}
                      type="button"
                      onClick={async () => {
                        let url = c.val;
                        if (url === '__url__') {
                          const entered = window.prompt('URL de l’image de couverture (https://...) :', 'https://');
                          if (!entered) return;
                          url = entered.trim();
                        }
                        await notesApi.setPageMeta({ id: activeNote.id, cover_url: url });
                        await refreshWorkspace();
                      }}
                      className="px-2 py-0.5 rounded border cursor-pointer"
                      style={{ borderColor: theme.border }}
                    >
                      {c.lbl}
                    </button>
                  ))}
                  {activeNote.cover_url && !activeNote.cover_url.startsWith('linear-gradient') && (
                    <label className="flex items-center gap-1.5 ml-2">
                      <span>Recadrage Y ({activeNote.cover_offset ?? 50}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={activeNote.cover_offset ?? 50}
                        onChange={async (e) => {
                          await notesApi.setPageMeta({ id: activeNote.id, cover_offset: Number(e.target.value) });
                          await refreshWorkspace();
                        }}
                        className="accent-rose-500 w-24"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}
        <main ref={splitContainerRef} className="flex-1 min-w-0 min-h-0 flex overflow-hidden">
          {!activeNote ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="text-4xl mb-2">{appGlyph}</div>
              <div className="text-base font-bold mb-1" style={{ color: theme.heading }}>
                Sélectionnez ou créez une note
              </div>
              <button
                type="button"
                onClick={handleCreateNote}
                className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ background: theme.accent }}
              >
                + Nouvelle note instantanée
              </button>
            </div>
          ) : blocksMode ? (
            <div className="w-full min-w-0 min-h-0 flex flex-col">
              <NotionBlockEditor
                content={draftContent}
                readOnly={activeNote.is_read_only || (activeNote.is_locked && !draftContent)}
                theme={theme}
                syncedBlocks={snapshot.synced_blocks}
                onChangeContent={(next) => {
                  setDraftContent(next);
                  scheduleDraftSave(draftTitle, next);
                }}
                onSaveSyncedBlock={(id, title, body) => {
                  void notesApi.saveSyncedBlock(id, title, body);
                }}
                onRunActionButton={handleRunActionButton}
              />
            </div>
          ) : (
            <>
              {viewMode === 'direct' && (
                <div className="w-full min-w-0 min-h-0 flex flex-col">
                  <NoteWysiwygEditor
                    note={activeNote}
                    title={draftTitle}
                    content={draftContent}
                    theme={theme}
                    config={snapshot.config}
                    attachments={activeNote.attachments}
                    attachmentUrls={attachmentUrls}
                    onChangeTitle={(v) => {
                      setDraftTitle(v);
                      scheduleDraftSave(v, draftContent);
                    }}
                    onChangeContent={(v) => {
                      setDraftContent(v);
                      scheduleDraftSave(draftTitle, v);
                    }}
                    onFlushSave={() => {
                      flushPendingSave()
                        .then(() => notify('Note enregistrée ✓'))
                        .catch((e) => notify(String(e)));
                    }}
                    onAttachFile={handleAttachFileToActiveNote}
                    onOpenSketchPad={() => setSketchTarget('new')}
                    onOpenWebcam={() => setShowWebcamModal(true)}
                    onScanWia={handleScanWiaToActiveNote}
                    onOpenTableModal={() => setShowTableModal(true)}
                    onPasteImageDataUrl={handlePasteImageToActiveNote}
                    onLoadAttachmentPreview={async (att) => {
                      try {
                        const url = await notesApi.readAttachmentDataUrl(activeNote.id, att.id);
                        setAttachmentUrls((prev) => ({ ...prev, [att.id]: url }));
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onEditSketch={(att) => setSketchTarget(att)}
                    onCropAttachment={async (att) => {
                      try {
                        const url = attachmentUrls[att.id] ?? (await notesApi.readAttachmentDataUrl(activeNote.id, att.id));
                        setCropTarget({ att, dataUrl: url });
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onRunOcr={async (att) => {
                      try {
                        const res = await notesApi.runAttachmentOcr(activeNote.id, att.id);
                        await refreshWorkspace();
                        notify(res.ocr_text ? `OCR indexé (${res.ocr_text.length} car.)` : 'Aucun texte OCR détecté.');
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onOpenAttachmentOs={(att) => {
                      notesApi.openFileInOs(resolveAttachmentOsPath(att.rel_path)).catch((e) => notify(String(e)));
                    }}
                    onRemoveAttachment={async (att) => {
                      try {
                        await notesApi.removeAttachment(activeNote.id, att.id);
                        await refreshWorkspace();
                        notify(`Pièce jointe « ${att.name} » supprimée.`);
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onRequestUnlock={() => setLockModalMode('unlock')}
                  />
                </div>
              )}

              {(viewMode === 'editor' || viewMode === 'split') && (
                <div
                  className={`min-w-0 min-h-0 flex flex-col ${viewMode === 'split' ? 'shrink-0' : 'w-full'}`}
                  style={viewMode === 'split' ? { width: `${layoutSizes.splitRatio}%` } : undefined}
                >
                  <NoteEditorPane
                    note={activeNote}
                    title={draftTitle}
                    content={draftContent}
                    theme={theme}
                    config={snapshot.config}
                    allNotes={snapshot.notes}
                    allTags={allTagsList}
                    attachmentUrls={attachmentUrls}
                    onChangeTitle={(v) => {
                      setDraftTitle(v);
                      scheduleDraftSave(v, draftContent);
                    }}
                    onChangeContent={(v) => {
                      setDraftContent(v);
                      scheduleDraftSave(draftTitle, v);
                    }}
                    onChangeDirection={async (dir) => {
                      await notesApi.save({
                        id: activeNote.id,
                        title: draftTitle,
                        content: draftContent,
                        direction: dir,
                      });
                      await refreshWorkspace();
                    }}
                    onFlushSave={() => {
                      flushPendingSave().then(() => notify('Note enregistrée ✓'));
                    }}
                    onAttachFile={handleAttachFileToActiveNote}
                    onOpenSketchPad={() => setSketchTarget('new')}
                    onOpenWebcam={() => setShowWebcamModal(true)}
                    onScanWia={handleScanWiaToActiveNote}
                    onOpenTableModal={() => setShowTableModal(true)}
                    onOpenLinkPreviewModal={() => setShowLinkPreviewModal(true)}
                    onPasteImageDataUrl={handlePasteImageToActiveNote}
                    onLoadAttachmentPreview={async (att) => {
                      try {
                        const url = await notesApi.readAttachmentDataUrl(activeNote.id, att.id);
                        setAttachmentUrls((prev) => ({ ...prev, [att.id]: url }));
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onEditSketch={(att) => setSketchTarget(att)}
                    onCropAttachment={async (att) => {
                      try {
                        const url = attachmentUrls[att.id] ?? (await notesApi.readAttachmentDataUrl(activeNote.id, att.id));
                        setCropTarget({ att, dataUrl: url });
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onRunOcr={async (att) => {
                      try {
                        const res = await notesApi.runAttachmentOcr(activeNote.id, att.id);
                        await refreshWorkspace();
                        notify(res.ocr_text ? `OCR indexé (${res.ocr_text.length} car.)` : 'Aucun texte OCR détecté.');
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onOpenAttachmentOs={(att) => {
                      notesApi.openFileInOs(resolveAttachmentOsPath(att.rel_path)).catch((e) => notify(String(e)));
                    }}
                    onRemoveAttachment={async (att) => {
                      try {
                        await notesApi.removeAttachment(activeNote.id, att.id);
                        await refreshWorkspace();
                        notify(`Pièce jointe « ${att.name} » supprimée.`);
                      } catch (e) {
                        notify(String(e));
                      }
                    }}
                    onRequestUnlock={() => setLockModalMode('unlock')}
                  />
                </div>
              )}

              {viewMode === 'split' && (
                <PaneResizer
                  theme={theme}
                  title="Glisser pour redimensionner Éditeur ↔ Aperçu (double-clic = 50/50)"
                  onDragStart={() => {
                    dragOriginRef.current.splitRatio = layoutSizes.splitRatio;
                    dragOriginRef.current.splitWidthPx = splitContainerRef.current?.clientWidth || 800;
                  }}
                  onDragDelta={(dx) => {
                    const total = Math.max(320, dragOriginRef.current.splitWidthPx);
                    const nextPct = dragOriginRef.current.splitRatio + (dx / total) * 100;
                    setLayoutSizes((prev) => ({
                      ...prev,
                      splitRatio: Math.round(Math.min(78, Math.max(22, nextPct)) * 10) / 10,
                    }));
                  }}
                  onReset={() => setLayoutSizes((prev) => ({ ...prev, splitRatio: 50 }))}
                />
              )}

              {(viewMode === 'reading' || viewMode === 'split') && (
                <div className={`min-w-0 min-h-0 flex flex-col ${viewMode === 'split' ? 'flex-1' : 'w-full'}`} style={{ background: theme.editorBg }}>
                  {viewMode === 'split' && (
                    <div
                      className="px-3 py-1 border-b flex items-center justify-between text-[11px] shrink-0"
                      style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.muted }}
                    >
                      <span className="font-medium flex items-center gap-1.5">
                        {splitDirectEdit ? (
                          <FileEdit className="w-3 h-3" style={{ color: theme.accent }} />
                        ) : (
                          <Eye className="w-3 h-3" style={{ color: theme.accent }} />
                        )}
                        {splitDirectEdit ? 'Résultat — Édition directe active (synchronisée)' : 'Résultat — Aperçu interactif'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSplitDirectEdit((v) => !v)}
                        className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer hover:opacity-85"
                        style={{
                          borderColor: splitDirectEdit ? theme.accent : theme.border,
                          background: splitDirectEdit ? theme.accentSoft : 'transparent',
                          color: splitDirectEdit ? theme.accent : theme.text,
                        }}
                      >
                        {splitDirectEdit ? 'Passer en Aperçu' : 'Activer modification directe'}
                      </button>
                    </div>
                  )}

                  {viewMode === 'split' && splitDirectEdit ? (
                    <div className="flex-1 min-h-0 flex flex-col">
                      <NoteWysiwygEditor
                        note={activeNote}
                        title={draftTitle}
                        content={draftContent}
                        theme={theme}
                        config={snapshot.config}
                        attachments={activeNote.attachments}
                        attachmentUrls={attachmentUrls}
                        hideAttachmentStrip
                        onChangeTitle={(v) => {
                          setDraftTitle(v);
                          scheduleDraftSave(v, draftContent);
                        }}
                        onChangeContent={(v) => {
                          setDraftContent(v);
                          scheduleDraftSave(draftTitle, v);
                        }}
                        onFlushSave={() => {
                          flushPendingSave()
                            .then(() => notify('Note enregistrée ✓'))
                            .catch((e) => notify(String(e)));
                        }}
                        onAttachFile={handleAttachFileToActiveNote}
                        onOpenSketchPad={() => setSketchTarget('new')}
                        onOpenWebcam={() => setShowWebcamModal(true)}
                        onScanWia={handleScanWiaToActiveNote}
                        onOpenTableModal={() => setShowTableModal(true)}
                        onPasteImageDataUrl={handlePasteImageToActiveNote}
                        onRequestUnlock={() => setLockModalMode('unlock')}
                      />
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto">
                      <NoteMarkdownRenderer
                        note={activeNote}
                        content={draftContent}
                        allNotes={snapshot.notes}
                        syncedBlocks={snapshot.synced_blocks}
                        notionDatabases={notionDatabases}
                        theme={theme}
                        config={snapshot.config}
                        attachmentUrls={attachmentUrls}
                        onToggleTask={handleToggleTask}
                        onRunActionButton={handleRunActionButton}
                        onSaveDatabases={async (nextDbs) => {
                          await notesApi.saveNotionDatabases(nextDbs);
                          await refreshWorkspace();
                        }}
                        onSortTableColumn={(tableLineIdx, colIdx, dir) => {
                          if (activeNote.is_read_only || activeNote.is_locked) return;
                          const next = sortMarkdownTableByColumn(draftContent, tableLineIdx, colIdx, dir);
                          if (next !== draftContent) {
                            setDraftContent(next);
                            scheduleDraftSave(draftTitle, next);
                          }
                        }}
                        onUpdateImageLayout={(lineIdx, patch) => {
                          if (activeNote.is_read_only || activeNote.is_locked) return;
                          const next = updateImageBlockAtLine(draftContent, lineIdx, patch);
                          if (next !== draftContent) {
                            setDraftContent(next);
                            scheduleDraftSave(draftTitle, next);
                          }
                        }}
                        onClickWikiLink={handleClickWikiLink}
                        onClickTag={(t) => setActiveTag(t)}
                        onCopyCode={(code) => notesApi.copyText(code).then(() => notify('Code copié !'))}
                        onLoadAttachmentPreview={async (att) => {
                          try {
                            const url = await notesApi.readAttachmentDataUrl(activeNote.id, att.id);
                            setAttachmentUrls((prev) => ({ ...prev, [att.id]: url }));
                          } catch (e) {
                            notify(String(e));
                          }
                        }}
                        onOpenAttachmentOs={(att) => {
                          notesApi.openFileInOs(resolveAttachmentOsPath(att.rel_path)).catch((e) => notify(String(e)));
                        }}
                        onRunOcr={async (att) => {
                          try {
                            const res = await notesApi.runAttachmentOcr(activeNote.id, att.id);
                            await refreshWorkspace();
                            notify(res.ocr_text ? `OCR indexé (${res.ocr_text.length} car.)` : 'Aucun texte OCR détecté.');
                          } catch (e) {
                            notify(String(e));
                          }
                        }}
                        onRemoveAttachment={async (att) => {
                          try {
                            await notesApi.removeAttachment(activeNote.id, att.id);
                            await refreshWorkspace();
                            notify(`Pièce jointe « ${att.name} » supprimée.`);
                          } catch (e) {
                            notify(String(e));
                          }
                        }}
                        onCropAttachment={async (att) => {
                          try {
                            const url = attachmentUrls[att.id] ?? (await notesApi.readAttachmentDataUrl(activeNote.id, att.id));
                            setCropTarget({ att, dataUrl: url });
                          } catch (e) {
                            notify(String(e));
                          }
                        }}
                        onEditSketch={(att) => setSketchTarget(att)}
                        onRequestUnlock={() => setLockModalMode('unlock')}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
                </>
              )}
            </div>

            {/* Volet 2 (Split Pane: Native Doc Viewer or Secondary Note Reader) */}
            {paneSplitLayout !== 'single' && (
              <>
                <PaneResizer
                  theme={theme}
                  orientation={paneSplitLayout === 'cols' ? 'vertical' : 'horizontal'}
                  title="Glisser pour redimensionner les 2 volets (double-clic = 50/50)"
                  onDragStart={() => {
                    dragOriginRef.current.workspaceSplitRatio = layoutSizes.workspaceSplitRatio;
                    const rect = workspaceAreaRef.current?.getBoundingClientRect();
                    dragOriginRef.current.workspaceSizePx =
                      paneSplitLayout === 'cols' ? rect?.width || 900 : rect?.height || 600;
                  }}
                  onDragDelta={(delta) => {
                    const total = Math.max(320, dragOriginRef.current.workspaceSizePx);
                    const nextPct = dragOriginRef.current.workspaceSplitRatio + (delta / total) * 100;
                    setLayoutSizes((prev) => ({
                      ...prev,
                      workspaceSplitRatio: Math.round(Math.min(80, Math.max(20, nextPct)) * 10) / 10,
                    }));
                  }}
                  onReset={() => setLayoutSizes((prev) => ({ ...prev, workspaceSplitRatio: 50 }))}
                />

                <div
                  onMouseDown={() => setFocusedPane(2)}
                  className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden"
                  style={{
                    background: theme.appBg,
                    boxShadow: focusedPane === 2 ? `inset 0 2px 0 ${theme.accent}` : undefined,
                  }}
                >
                  {secondaryTab?.kind === 'doc' ? (
                    <NativeDocViewer
                      path={secondaryTab.path}
                      name={secondaryTab.name}
                      theme={theme}
                      hasActiveNote={Boolean(activeNote)}
                      isFocusedPane={focusedPane === 2}
                      onFocusPane={() => setFocusedPane(2)}
                      onInsertMarkdownIntoNote={handleInsertMarkdownFromDoc}
                      onNotify={notify}
                    />
                  ) : secondaryTab?.kind === 'note' ? (() => {
                    const secNote = snapshot.notes.find((n) => n.id === secondaryTab.noteId);
                    if (!secNote) {
                      return (
                        <div className="flex-1 flex items-center justify-center text-xs" style={{ color: theme.muted }}>
                          Note introuvable dans ce volet.
                        </div>
                      );
                    }
                    const isSameAsActive = activeNote?.id === secNote.id;
                    return (
                      <div className="flex-1 min-h-0 flex flex-col overflow-hidden" style={{ background: theme.editorBg }}>
                        <div
                          className="px-3 py-1.5 border-b flex items-center justify-between gap-2 text-[11px] shrink-0"
                          style={{ background: theme.sidebarBg, borderColor: theme.border }}
                        >
                          <span className="font-semibold truncate" style={{ color: theme.heading }}>
                            📝 {secNote.title || 'Sans titre'} {isSameAsActive ? '(synchro en direct)' : '(lecture côte à côte)'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isSameAsActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  void selectNote(secNote);
                                }}
                                className="px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer hover:opacity-85"
                                style={{ borderColor: theme.border, color: theme.accent }}
                              >
                                Éditer dans Volet 1
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => activateSplitMode('single')}
                              className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                              style={{ color: theme.muted }}
                              title="Fermer ce volet"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto">
                          <NoteMarkdownRenderer
                            note={secNote}
                            content={isSameAsActive ? draftContent : secNote.is_locked ? (unlockedPlaintext[secNote.id]?.text ?? '') : secNote.content}
                            allNotes={snapshot.notes}
                            syncedBlocks={snapshot.synced_blocks}
                            notionDatabases={notionDatabases}
                            theme={theme}
                            config={snapshot.config}
                            attachmentUrls={attachmentUrls}
                            onToggleTask={isSameAsActive ? handleToggleTask : () => {}}
                            onRunActionButton={handleRunActionButton}
                            onSaveDatabases={async (nextDbs) => {
                              await notesApi.saveNotionDatabases(nextDbs);
                              await refreshWorkspace();
                            }}
                            onSortTableColumn={() => {}}
                            onUpdateImageLayout={() => {}}
                            onClickWikiLink={handleClickWikiLink}
                            onClickTag={(t) => setActiveTag(t)}
                            onCopyCode={(code) => notesApi.copyText(code).then(() => notify('Code copié !'))}
                            onLoadAttachmentPreview={async (att) => {
                              try {
                                const url = await notesApi.readAttachmentDataUrl(secNote.id, att.id);
                                setAttachmentUrls((prev) => ({ ...prev, [att.id]: url }));
                              } catch (e) {
                                notify(String(e));
                              }
                            }}
                            onOpenAttachmentOs={(att) => {
                              notesApi.openFileInOs(resolveAttachmentOsPath(att.rel_path)).catch((e) => notify(String(e)));
                            }}
                            onRunOcr={async () => {}}
                            onRemoveAttachment={async () => {}}
                            onCropAttachment={async () => {}}
                            onEditSketch={() => {}}
                            onRequestUnlock={() => setLockModalMode('unlock')}
                          />
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                      <Split className="w-8 h-8 opacity-40" style={{ color: theme.accent }} />
                      <div className="text-xs font-semibold" style={{ color: theme.heading }}>
                        Volet 2 prêt (Split VS Code)
                      </div>
                      <p className="text-[11px] max-w-xs" style={{ color: theme.muted }}>
                        Cliquez sur l’icône <strong style={{ color: theme.accent }}>◫</strong> d’un PDF, PowerPoint, Word, Excel ou onglet dans l’explorateur de gauche pour l’afficher ici.
                      </p>
                      {resolvedTabs.filter((t) => t.id !== primaryTabId).length > 0 && (
                        <div className="flex flex-wrap justify-center gap-1.5 max-w-sm">
                          {resolvedTabs
                            .filter((t) => t.id !== primaryTabId)
                            .map((t) => {
                              const lbl =
                                t.kind === 'doc'
                                  ? t.name
                                  : snapshot.notes.find((n) => n.id === t.noteId)?.title || 'Sans titre';
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setSecondaryTabId(t.id)}
                                  className="px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer hover:opacity-85"
                                  style={{ borderColor: theme.border, background: theme.cardBg, color: theme.text }}
                                >
                                  {lbl}
                                </button>
                              );
                            })}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => activateSplitMode('single')}
                        className="mt-1 px-3 py-1 rounded-lg border text-[11px] cursor-pointer"
                        style={{ borderColor: theme.border, color: theme.muted }}
                      >
                        Fermer le 2e volet
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {!zenMode && showInspector && activeNote && (
          <>
            <PaneResizer
              theme={theme}
              title="Glisser pour redimensionner l'inspecteur (double-clic = défaut)"
              onDragStart={() => {
                dragOriginRef.current.inspectorWidth = layoutSizes.inspectorWidth;
              }}
              onDragDelta={(dx) =>
                setLayoutSizes((prev) => ({
                  ...prev,
                  inspectorWidth: Math.round(Math.min(420, Math.max(185, dragOriginRef.current.inspectorWidth - dx))),
                }))
              }
              onReset={() => setLayoutSizes((prev) => ({ ...prev, inspectorWidth: 240 }))}
            />
            <div className="shrink-0 min-h-0 flex" style={{ width: layoutSizes.inspectorWidth }}>
              <NotesInspectorDrawer
            note={activeNote}
            content={draftContent}
            backlinks={backlinks}
            allNotes={snapshot.notes}
            theme={theme}
            onJumpToHeading={(id) => {
              if (viewMode === 'editor') setViewMode('split');
              requestAnimationFrame(() => {
                document.getElementById(`note-heading-${id}`)?.scrollIntoView({ behavior: 'smooth' });
              });
            }}
            onJumpToNoteId={async (id) => {
              const target = snapshot.notes.find((n) => n.id === id);
              if (target) await selectNote(target);
            }}
            onToggleTask={handleToggleTask}
            onMoveTask={handleMoveTask}
            onInsertAttachmentInline={(att) => {
              const url = attachmentUrls[att.id];
              insertAttachmentImageIntoPage(att, url);
            }}
            onEditSketch={(att) => setSketchTarget(att)}
            onCropAttachment={async (att) => {
              try {
                const url = attachmentUrls[att.id] ?? (await notesApi.readAttachmentDataUrl(activeNote.id, att.id));
                setCropTarget({ att, dataUrl: url });
              } catch (e) {
                notify(String(e));
              }
            }}
            onRunOcr={async (att) => {
              try {
                const res = await notesApi.runAttachmentOcr(activeNote.id, att.id);
                await refreshWorkspace();
                notify(res.ocr_text ? `OCR indexé (${res.ocr_text.length} car.)` : 'Aucun texte OCR détecté.');
              } catch (e) {
                notify(String(e));
              }
            }}
            onOpenAttachmentOs={(att) => {
              notesApi.openFileInOs(resolveAttachmentOsPath(att.rel_path)).catch((e) => notify(String(e)));
            }}
            onRemoveAttachment={async (att) => {
              try {
                await notesApi.removeAttachment(activeNote.id, att.id);
                await refreshWorkspace();
                notify(`Pièce jointe « ${att.name} » supprimée.`);
              } catch (e) {
                notify(String(e));
              }
            }}
            onClose={() => setShowInspector(false)}
          />
            </div>
          </>
        )}

        {!zenMode && showCommentsDrawer && activeNote && (
          <NoteCommentsDrawer
            note={activeNote}
            theme={theme}
            onSaveComments={async (nextComments: NoteComment[]) => {
              await notesApi.setPageMeta({ id: activeNote.id, comments: nextComments });
              await refreshWorkspace();
            }}
            onClose={() => setShowCommentsDrawer(false)}
          />
        )}
      </div>

      {/* Clean Ergonomic Status Footer Bar */}
      <footer
        className="px-3 py-1 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.muted }}
      >
        <div className="flex items-center gap-3">
          <span className="font-medium" style={{ color: savingDraft ? theme.accent : '#10b981' }}>
            {savingDraft ? 'Enregistrement…' : 'Enregistré localement ✓'}
          </span>
          {activeNote && (
            <span>
              {draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0} mots · {draftContent.length} car. ·{' '}
              {Math.max(1, Math.round((draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0) / 200))} min
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden lg:inline opacity-75">
            Ctrl+Z Annuler · Ctrl+B Gras · Ctrl+M Formules · Ctrl+Shift+C Code · Ctrl+F Chercher · Ctrl+Shift+F Zen
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={async () => {
                const next = Math.max(12, snapshot.config.font_size_px - 1);
                await notesApi.saveConfig({ ...snapshot.config, font_size_px: next });
                await refreshWorkspace();
              }}
              className="px-1.5 py-0.5 rounded border hover:opacity-80 cursor-pointer"
              style={{ borderColor: theme.border }}
              title="Réduire la taille du texte"
            >
              A−
            </button>
            <span>{snapshot.config.font_size_px}px</span>
            <button
              type="button"
              onClick={async () => {
                const next = Math.min(22, snapshot.config.font_size_px + 1);
                await notesApi.saveConfig({ ...snapshot.config, font_size_px: next });
                await refreshWorkspace();
              }}
              className="px-1.5 py-0.5 rounded border hover:opacity-80 cursor-pointer"
              style={{ borderColor: theme.border }}
              title="Agrandir la taille du texte"
            >
              A+
            </button>
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-2 rounded-xl border shadow-xl text-xs font-medium"
          style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.heading }}
        >
          {toast}
        </div>
      )}

      {/* Modals */}
      {showSettings && (
        <NotesSettingsModal
          config={snapshot.config}
          onSave={async (cfg: NotesStudioConfig) => {
            await notesApi.saveConfig(cfg);
            await refreshWorkspace();
            notify('Préférences Notes Pro enregistrées.');
          }}
          onOpenVaultSync={() => {
            setShowSettings(false);
            setVaultSyncTab('vault');
          }}
          onOpenMaintenance={() => {
            setShowSettings(false);
            setShowMaintenanceModal(true);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {vaultSyncTab && (
        <VaultAndSyncModal
          theme={theme}
          dataDir={snapshot.data_dir}
          externalMdMode={Boolean(snapshot.external_md_mode)}
          recentVaults={snapshot.recent_vaults}
          activeNote={activeNote}
          initialTab={vaultSyncTab}
          onRefreshWorkspace={async () => {
            await refreshWorkspace();
            await refreshFilteredList(searchQuery, section, activeTag);
          }}
          onNotify={notify}
          onClose={() => setVaultSyncTab(null)}
        />
      )}

      {customizingTag && (
        <TagCustomizerModal
          tag={customizingTag}
          initialMeta={snapshot.tag_metas[customizingTag]}
          theme={theme}
          onSaveMeta={async (meta: TagMeta) => {
            await notesApi.setTagMeta(meta);
            await refreshWorkspace();
          }}
          onRenameTag={async (oldT, newT) => {
            const cnt = await notesApi.renameTag(oldT, newT);
            await refreshWorkspace();
            notify(`Tag renommé dans ${cnt} note(s).`);
          }}
          onClose={() => setCustomizingTag(null)}
        />
      )}

      {lockModalMode && activeNote && (
        <NoteLockModal
          mode={lockModalMode}
          noteTitle={activeNote.title}
          theme={theme}
          onConfirm={async (pw, permanent) => {
            if (lockModalMode === 'lock') {
              await flushPendingSave();
              await notesApi.lockNote(activeNote.id, pw);
              setDraftContent('');
              notify('Note chiffrée avec succès (AES-256-GCM).');
            } else {
              const res = await notesApi.unlockNote(activeNote.id, pw, Boolean(permanent));
              setDraftContent(res.plaintext);
              if (!permanent) {
                setUnlockedPlaintext((p) => ({
                  ...p,
                  [activeNote.id]: { text: res.plaintext, password: pw },
                }));
              } else {
                setUnlockedPlaintext((p) => {
                  const copy = { ...p };
                  delete copy[activeNote.id];
                  return copy;
                });
              }
              notify(permanent ? 'Chiffrement retiré.' : 'Note déverrouillée pour cette session.');
            }
            await refreshWorkspace();
          }}
          onClose={() => setLockModalMode(null)}
        />
      )}

      {showExportModal && activeNote && (
        <NoteExportModal
          note={activeNote}
          allTags={allTagsList}
          theme={theme}
          onCopyLink={async () => {
            await notesApi.copyText(`cryptinel://note/${activeNote.id}`);
            notify('Lien direct copié dans le presse-papiers !');
          }}
          onExportWikiBook={async (tagFilter, format) => {
            try {
              const out = await notesApi.exportWikiBook(tagFilter, format, null);
              notify(`Livre Wiki (${format}) enregistré : ${out}`);
            } catch (e) {
              if (!String(e).includes('annulé')) notify(String(e));
            }
          }}
          onExport={async (fmt) => {
            try {
              if (fmt === 'jpg') {
                const jpgUrl = await renderNoteToJpgDataUrl(activeNote, draftContent, snapshot.config.theme);
                const saved = await notesApi.saveJpgExport(activeNote.title, jpgUrl);
                notify(`Export JPG réussi : ${saved}`);
                return;
              }
              const saved = await notesApi.exportFile(
                activeNote.id,
                fmt,
                null,
                activeNote.is_locked ? draftContent : null,
              );
              notify(`Export ${fmt.toUpperCase()} enregistré : ${saved}`);
            } catch (e) {
              if (!String(e).includes('annulé')) notify(String(e));
            }
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {sketchTarget && activeNote && (
        <SketchPadModal
          initialName={sketchTarget === 'new' ? 'croquis.png' : sketchTarget.name}
          initialStrokes={(() => {
            if (sketchTarget === 'new' || !sketchTarget.sketch_strokes_json) return [];
            try {
              return JSON.parse(sketchTarget.sketch_strokes_json) as SketchStroke[];
            } catch {
              return [];
            }
          })()}
          theme={theme}
          onSave={async (name, dataUrl, strokesJson) => {
            if (sketchTarget === 'new') {
              const res = await notesApi.addAttachmentDataUrl(activeNote.id, name, dataUrl, strokesJson, false);
              insertAttachmentImageIntoPage(res.attachment, dataUrl);
              notify('Croquis ajouté dans la page !');
            } else {
              const res = await notesApi.updateAttachmentImage(
                activeNote.id,
                sketchTarget.id,
                dataUrl,
                strokesJson,
              );
              setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: dataUrl }));
              notify('Croquis mis à jour !');
            }
            await refreshWorkspace();
          }}
          onClose={() => setSketchTarget(null)}
        />
      )}

      {cropTarget && activeNote && (
        <ImageCropModal
          imageName={cropTarget.att.name}
          sourceDataUrl={cropTarget.dataUrl}
          theme={theme}
          onSave={async (newUrl) => {
            const res = await notesApi.updateAttachmentImage(activeNote.id, cropTarget.att.id, newUrl, null);
            setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: newUrl }));
            await refreshWorkspace();
            notify('Image redimensionnée / recadrée.');
          }}
          onClose={() => setCropTarget(null)}
        />
      )}

      {showWebcamModal && activeNote && (
        <WebcamCaptureModal
          theme={theme}
          onCapture={async (dataUrl) => {
            const res = await notesApi.addAttachmentDataUrl(activeNote.id, 'photo_webcam.png', dataUrl, null, true);
            insertAttachmentImageIntoPage(res.attachment, dataUrl);
            await refreshWorkspace();
            notify('Photo capturée et ajoutée dans la page.');
          }}
          onClose={() => setShowWebcamModal(false)}
        />
      )}

      {showTableModal && activeNote && (
        <TableInsertModal
          theme={theme}
          onInsert={(md) => {
            const trimmed = draftContent.replace(/\n+$/, '');
            const cleanTable = md.trim();
            const next = trimmed ? `${trimmed}\n\n${cleanTable}\n` : `${cleanTable}\n`;
            setDraftContent(next);
            scheduleDraftSave(draftTitle, next);
          }}
          onClose={() => setShowTableModal(false)}
        />
      )}

      {showLinkPreviewModal && activeNote && (
        <WebLinkPreviewModal
          theme={theme}
          onConfirm={async (url) => {
            await notesApi.fetchLinkPreview(activeNote.id, url);
            await refreshWorkspace();
            notify('Aperçu de lien Web ajouté.');
          }}
          onClose={() => setShowLinkPreviewModal(false)}
        />
      )}

      {showGraphModal && (
        <KnowledgeGraphModal
          notes={snapshot.notes}
          activeNoteId={selectedId}
          theme={theme}
          onSelectNote={async (id) => {
            const target = snapshot.notes.find((n) => n.id === id);
            if (target) await selectNote(target);
          }}
          onClose={() => setShowGraphModal(false)}
        />
      )}

      {showTemplatesModal && (
        <TemplatesModal
          templates={snapshot.templates ?? []}
          activeTitle={draftTitle}
          activeContent={draftContent}
          canSaveActive={Boolean(activeNote && !activeNote.is_locked)}
          theme={theme}
          onCreateFromTemplate={async (tpl) => {
            await flushPendingSave();
            const created = await notesApi.create({ title: '', content: tpl.content });
            await refreshWorkspace();
            await refreshFilteredList(searchQuery, section, activeTag);
            await selectNote(created);
            notify(`Note créée depuis « ${tpl.name} ».`);
          }}
          onInsertTemplateIntoCurrent={(tpl) => {
            if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
            const next = `${draftContent}\n${tpl.content}`;
            setDraftContent(next);
            scheduleDraftSave(draftTitle, next);
            notify(`Modèle « ${tpl.name} » inséré.`);
          }}
          onSaveCurrentAsTemplate={async (args) => {
            await notesApi.saveTemplate(args);
            await refreshWorkspace();
            notify(`Modèle « ${args.name} » sauvegardé.`);
          }}
          onDeleteCustomTemplate={async (id) => {
            await notesApi.deleteTemplate(id);
            await refreshWorkspace();
            notify('Modèle personnalisé supprimé.');
          }}
          onClose={() => setShowTemplatesModal(false)}
        />
      )}

      {showHistoryModal && activeNote && (
        <VersionHistoryModal
          note={activeNote}
          currentContent={draftContent}
          theme={theme}
          onCreateSnapshot={async () => {
            await flushPendingSave();
            await notesApi.saveSnapshot(activeNote.id, 'Instantané manuel');
            await refreshWorkspace();
            notify('Instantané enregistré dans l’historique.');
          }}
          onRestoreRevision={async (revId) => {
            const restored = await notesApi.restoreRevision(activeNote.id, revId);
            await refreshWorkspace();
            setDraftTitle(restored.title);
            setDraftContent(restored.content);
            notify('Version antérieure restaurée.');
          }}
          onClose={() => setShowHistoryModal(false)}
        />
      )}

      {showGlobalTasksModal && (
        <GlobalTasksModal
          notes={snapshot.notes}
          theme={theme}
          onToggleTask={async (noteId, lineIdx) => {
            const updated = await notesApi.toggleTaskLine(noteId, lineIdx);
            if (activeNote && activeNote.id === noteId) {
              setDraftContent(updated.content);
            }
            await refreshWorkspace();
          }}
          onJumpToNote={async (noteId) => {
            const target = snapshot.notes.find((n) => n.id === noteId);
            if (target) await selectNote(target);
          }}
          onClose={() => setShowGlobalTasksModal(false)}
        />
      )}

      {showDatabaseModal && (
        <NotesDatabaseModal
          notes={snapshot.notes}
          databases={notionDatabases}
          theme={theme}
          onSaveDatabases={async (nextDbs) => {
            await notesApi.saveNotionDatabases(nextDbs);
            await refreshWorkspace();
          }}
          onInsertLinkedView={(snippet) => {
            if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
            const next = `${draftContent.replace(/\n+$/, '')}\n\n${snippet}\n`;
            setDraftContent(next);
            scheduleDraftSave(draftTitle, next);
          }}
          onNotify={(msg) => {
            notify(msg);
            notesApi.sendDesktopNotification('Note-Book', msg).catch(() => {});
          }}
          onSelectNote={(n) => {
            void selectNote(n);
          }}
          onUpdateNoteContent={async (n, nextContent) => {
            await notesApi.save({ id: n.id, title: n.title, content: nextContent });
            if (activeNote?.id === n.id) setDraftContent(nextContent);
            await refreshWorkspace();
          }}
          onCreateNoteWithProp={async (status) => {
            const created = await notesApi.create({
              title: `Tâche — ${status}`,
              content: setNoteProperty('# Nouvelle fiche\n\nDescription...\n', 'statut', status),
            });
            await refreshWorkspace();
            await refreshFilteredList(searchQuery, section, activeTag);
            await selectNote(created);
          }}
          onClose={() => setShowDatabaseModal(false)}
        />
      )}

      {showCanvasModal && (
        <InfiniteCanvasModal
          notes={snapshot.notes}
          canvases={canvasDocs}
          theme={theme}
          onSaveCanvases={async (nextCanvases) => {
            await notesApi.saveCanvases(nextCanvases);
            await refreshWorkspace();
          }}
          onUpdateNoteContent={async (n, nextContent) => {
            await notesApi.save({ id: n.id, title: n.title, content: nextContent });
            if (activeNote?.id === n.id) setDraftContent(nextContent);
            await refreshWorkspace();
          }}
          onClose={() => setShowCanvasModal(false)}
        />
      )}

      {showCommandPalette && (
        <NotesCommandPalette
          notes={snapshot.notes}
          commands={quickCommands}
          theme={theme}
          onSelectNote={(n) => {
            void selectNote(n);
          }}
          onClose={() => setShowCommandPalette(false)}
        />
      )}

      {showSlideshowModal && activeNote && (
        <NoteSlideshowModal
          note={activeNote}
          content={draftContent}
          allNotes={snapshot.notes}
          theme={theme}
          config={snapshot.config}
          attachmentUrls={attachmentUrls}
          onClose={() => setShowSlideshowModal(false)}
        />
      )}

      {showVoiceMemoModal && activeNote && (
        <NoteVoiceMemoModal
          theme={theme}
          onInsertTranscript={(md) => {
            if (activeNote.is_read_only || activeNote.is_locked) return;
            const trimmed = draftContent.replace(/\n+$/, '');
            const next = trimmed ? `${trimmed}\n\n${md}\n` : `${md}\n`;
            setDraftContent(next);
            scheduleDraftSave(draftTitle, next);
            notify('Mémo vocal transcrit et inséré ✓');
          }}
          onClose={() => setShowVoiceMemoModal(false)}
        />
      )}

      {showFlashcardsModal && (
        <NoteFlashcardsModal
          notes={snapshot.notes}
          activeNoteId={selectedId}
          theme={theme}
          onInsertSampleCard={(md) => {
            if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
            const next = `${draftContent.replace(/\n+$/, '')}\n\n${md}\n`;
            setDraftContent(next);
            scheduleDraftSave(draftTitle, next);
            notify('Flashcard ajoutée à la note active.');
          }}
          onClose={() => setShowFlashcardsModal(false)}
        />
      )}

      {showMaintenanceModal && (
        <VaultMaintenanceModal
          notes={snapshot.notes}
          theme={theme}
          onJumpToNoteId={(id) => {
            const target = snapshot.notes.find((n) => n.id === id);
            if (target) void selectNote(target);
          }}
          onCreateMissingNote={async (title) => {
            await notesApi.create({ title, content: `# ${title}\n\n` });
            await refreshWorkspace();
            await refreshFilteredList(searchQuery, section, activeTag);
            notify(`Note manquante « ${title} » créée.`);
          }}
          onRemoveAttachment={async (noteId, attId) => {
            await notesApi.removeAttachment(noteId, attId);
            await refreshWorkspace();
            notify('Pièce jointe orpheline supprimée.');
          }}
          onTrashDuplicate={async (noteId) => {
            await notesApi.setFlags({ id: noteId, is_trashed: true });
            await refreshWorkspace();
            await refreshFilteredList(searchQuery, section, activeTag);
            notify('Doublon déplacé dans la corbeille.');
          }}
          onClose={() => setShowMaintenanceModal(false)}
        />
      )}

      {showBackupZipModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setShowBackupZipModal(false);
              try {
                const zipPath = await notesApi.backupWorkspaceZip(
                  null,
                  backupZipPassword.trim() ? backupZipPassword.trim() : null,
                );
                notify(
                  backupZipPassword.trim()
                    ? `Sauvegarde ZIP chiffrée AES-256 enregistrée : ${zipPath}`
                    : `Sauvegarde ZIP enregistrée : ${zipPath}`,
                );
              } catch (err) {
                if (!String(err).includes('annulée')) notify(String(err));
              } finally {
                setBackupZipPassword('');
              }
            }}
            className="w-full max-w-md rounded-2xl border shadow-2xl p-5 space-y-4 text-xs"
            style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm flex items-center gap-2" style={{ color: theme.heading }}>
                <Lock className="w-4 h-4" style={{ color: theme.accent }} /> Sauvegarde ZIP du coffre
              </div>
              <button type="button" onClick={() => setShowBackupZipModal(false)} className="cursor-pointer opacity-70 hover:opacity-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="opacity-80">
              Laissez vide pour un ZIP standard lisible directement, ou saisissez un mot de passe pour chiffrer l’archive en AES-256-GCM.
            </p>
            <input
              type="password"
              value={backupZipPassword}
              onChange={(e) => setBackupZipPassword(e.target.value)}
              placeholder="Mot de passe ZIP AES-256 (optionnel)"
              className="w-full px-3 py-2 rounded-lg border bg-transparent outline-none"
              style={{ borderColor: theme.border }}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBackupZipModal(false)}
                className="px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                Créer la sauvegarde ZIP
              </button>
            </div>
          </form>
        </div>
      )}

      {vaultLockedOverlay && (
        <div
          className="fixed inset-0 z-50 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center"
          style={{ background: 'rgba(12, 13, 18, 0.92)', color: theme.text }}
        >
          <div className="p-4 rounded-2xl mb-4" style={{ background: theme.accentSoft, color: theme.accent }}>
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold mb-1" style={{ color: theme.heading }}>
            Espace Notes Pro verrouillé
          </h2>
          <p className="text-xs max-w-sm mb-5 opacity-75">
            Vos notes déverrouillées en mémoire ont été masquées par sécurité{snapshot.config.auto_lock_minutes ? ` (inactivité ${snapshot.config.auto_lock_minutes} min)` : ''}.
          </p>
          <button
            type="button"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setVaultLockedOverlay(false);
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 inline-flex items-center gap-2"
            style={{ background: theme.accent }}
          >
            <Unlock className="w-4 h-4" /> Déverrouiller Notes Pro
          </button>
        </div>
      )}
    </div>
  );
};

export default NotesStudioView;

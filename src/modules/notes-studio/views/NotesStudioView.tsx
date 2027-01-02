import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns,
  CopyPlus,
  Download,
  Eye,
  FileEdit,
  FileText,
  GripVertical,
  History,
  Layers,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  PenTool,
  Pencil,
  Pin,
  Presentation,
  Rows2,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Split,
  Square,
  Target,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  notesThemeToAppTheme,
  setAppTheme,
  setAppWindowFullscreen,
  setAppWindowTitle,
  syncWindowThemeChrome,
} from '@shared';
import { isTauriRuntime } from '@api/client';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { notesApi } from '../api';

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await loader();
    } catch (firstErr) {
      await new Promise((r) => setTimeout(r, 350));
      try {
        return await loader();
      } catch {
        throw firstErr;
      }
    }
  });
}

const GlobalTasksModal = React.lazy(() =>
  import('../components/GlobalTasksModal').then((m) => ({ default: m.GlobalTasksModal })),
);
const ImageCropModal = React.lazy(() =>
  import('../components/ImageCropModal').then((m) => ({ default: m.ImageCropModal })),
);
import type { InfiniteCanvasDoc } from '../components/InfiniteCanvasModal';
const InfiniteCanvasModal = React.lazy(() =>
  import('../components/InfiniteCanvasModal').then((m) => ({ default: m.InfiniteCanvasModal })),
);
const KnowledgeGraphModal = React.lazy(() =>
  import('../components/KnowledgeGraphModal').then((m) => ({ default: m.KnowledgeGraphModal })),
);
const MathLessonsModal = lazyWithRetry(() =>
  import('../components/MathLessonsModal').then((m) => ({ default: m.MathLessonsModal })),
);
const AlgoStudioView = lazyWithRetry(() =>
  import('../../algo-studio/views/AlgoStudioView').then((m) => ({ default: m.AlgoStudioView })),
);
const MathFormulaBuilderModal = lazyWithRetry(() =>
  import('../components/MathFormulaBuilderModal').then((m) => ({ default: m.MathFormulaBuilderModal })),
);
const NativeDocViewer = lazyWithRetry(() =>
  import('../components/NativeDocViewer').then((m) => ({ default: m.NativeDocViewer })),
);
const NoteExportModal = React.lazy(() =>
  import('../components/NoteExtrasModals').then((m) => ({ default: m.NoteExportModal })),
);
const NoteLockModal = React.lazy(() =>
  import('../components/NoteExtrasModals').then((m) => ({ default: m.NoteLockModal })),
);
const TableInsertModal = React.lazy(() =>
  import('../components/NoteExtrasModals').then((m) => ({ default: m.TableInsertModal })),
);
const WebcamCaptureModal = React.lazy(() =>
  import('../components/NoteExtrasModals').then((m) => ({ default: m.WebcamCaptureModal })),
);
const WebLinkPreviewModal = React.lazy(() =>
  import('../components/NoteExtrasModals').then((m) => ({ default: m.WebLinkPreviewModal })),
);
const NoteAudioReaderModal = React.lazy(() =>
  import('../components/NoteAudioReaderModal').then((m) => ({ default: m.NoteAudioReaderModal })),
);
import { NoteCommentsDrawer } from '../components/NoteCommentsDrawer';
import { NoteEditorPane } from '../components/NoteEditorPane';
const NoteFlashcardsModal = React.lazy(() =>
  import('../components/NoteFlashcardsModal').then((m) => ({ default: m.NoteFlashcardsModal })),
);
const MedicalStudioModal = React.lazy(() =>
  import('../components/MedicalStudioModal').then((m) => ({ default: m.MedicalStudioModal })),
);
const ImageOcclusionModal = React.lazy(() =>
  import('../components/ImageOcclusionModal').then((m) => ({ default: m.ImageOcclusionModal })),
);
const PageStylePickerModal = React.lazy(() =>
  import('../components/PageStylePickerModal').then((m) => ({ default: m.PageStylePickerModal })),
);
const InkNotebookModal = React.lazy(() =>
  import('../components/InkNotebookModal').then((m) => ({ default: m.InkNotebookModal })),
);
import { NoteMarkdownRenderer } from '../components/NoteMarkdownRenderer';
const NoteSlideshowModal = React.lazy(() =>
  import('../components/NoteSlideshowModal').then((m) => ({ default: m.NoteSlideshowModal })),
);
const NoteVoiceMemoModal = React.lazy(() =>
  import('../components/NoteVoiceMemoModal').then((m) => ({ default: m.NoteVoiceMemoModal })),
);
import { NoteWysiwygEditor } from '../components/NoteWysiwygEditor';
import type { NotesQuickCommand } from '../components/NotesCommandPalette';
const NotesCommandPalette = React.lazy(() =>
  import('../components/NotesCommandPalette').then((m) => ({ default: m.NotesCommandPalette })),
);
const NotesDatabaseModal = React.lazy(() =>
  import('../components/NotesDatabaseModal').then((m) => ({ default: m.NotesDatabaseModal })),
);
const NotesSettingsModal = React.lazy(() =>
  import('../components/NotesSettingsModal').then((m) => ({ default: m.NotesSettingsModal })),
);
import { NotesRightToolsDrawer } from '../components/NotesRightToolsDrawer';
import { NotesSidebar } from '../components/NotesSidebar';
const NotesUpdateModal = React.lazy(() =>
  import('../components/NotesUpdateModal').then((m) => ({ default: m.NotesUpdateModal })),
);
const NotionBlockEditor = React.lazy(() =>
  import('../components/NotionBlockEditor').then((m) => ({ default: m.NotionBlockEditor })),
);
import { PaneResizer } from '../components/PaneResizer';
const SketchPadModal = React.lazy(() =>
  import('../components/SketchPadModal').then((m) => ({ default: m.SketchPadModal })),
);
const TagCustomizerModal = React.lazy(() =>
  import('../components/TagCustomizerModal').then((m) => ({ default: m.TagCustomizerModal })),
);
const TemplatesModal = React.lazy(() =>
  import('../components/TemplatesModal').then((m) => ({ default: m.TemplatesModal })),
);
const VaultAndSyncModal = React.lazy(() =>
  import('../components/VaultAndSyncModal').then((m) => ({ default: m.VaultAndSyncModal })),
);
const VaultMaintenanceModal = React.lazy(() =>
  import('../components/VaultMaintenanceModal').then((m) => ({ default: m.VaultMaintenanceModal })),
);
const VersionHistoryModal = React.lazy(() =>
  import('../components/VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal })),
);
const DevopsLessonsModal = React.lazy(() =>
  import('../components/DevopsLessonsModal').then((m) => ({ default: m.DevopsLessonsModal })),
);
import type { MathLessonEntry } from '../utils/mathLessonsCatalog';
import { MATH_LESSONS_CATALOG } from '../utils/mathLessonsCatalog';
import { DEVOPS_LESSONS_CATALOG } from '../utils/devopsLessonsCatalog';
import type {
  GithubUpdateCheckResult,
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
import { buildNotesQuickCommands } from '../utils/notesQuickCommands';
import {
  exportNoteWithVectors,
  exportWikiBookWithVectors,
  importAllDevopsLessonsToFolder,
  importAllMathLessonsToFolder,
  importSingleDevopsLessonToFolder,
  importSingleMathLessonToFolder,
} from '../utils/notesStudioActions';
import {
  getPaperTemplateSpec,
  NOTE_PAGE_STYLE_EVENT,
  parseNotePageDirective,
  resolveEffectiveNotePageDirective,
  saveNotePageStyle,
  stripNotePageDirective,
  type PageFormatId,
  type PageLayoutMode,
  type PaperTemplateId,
  type PaperTintId,
} from '../utils/inkNotebookEngine';
import { preRenderMermaidSvgs } from '../components/MathMermaidRenderer';
import {
  buildHierarchicalTagTree,
  formatNoteImageMarkdown,
  slugifyHeading,
  sortMarkdownTableByColumn,
  toggleTaskAtLine,
  updateFencedCodeBlockAtLine,
  updateImageBlockAtLine,
} from '../utils/markdownEngine';
import { createStarterDatabases, type NotionDatabase } from '../utils/relationalDbEngine';
import {
  APP_ICON_OPTIONS,
  BODY_FONT_OPTIONS,
  resolveBodyFontValue,
  resolveNotesTheme,
} from '../utils/tagIconsCatalog';
import {
  applyTemplateVariables,
  extractDueReminders,
  resolveNoteByTitleOrAlias,
  setNoteProperty,
} from '../utils/wikiFeatures';
import {
  buildFolderBookletMarkdown,
  findNotesReferencingWikiTitle,
  renameWikiLinksInMarkdown,
} from '../utils/vaultAutomationHelpers';
import type { NoteFolder } from '../types';

export interface NotesStudioViewProps {
  isDetached?: boolean;
  initialNoteId?: string | null;
}

class NotesPaneSafeBoundary extends React.Component<
  {
    resetKey: string;
    rawFallbackText?: string;
    onCopyRaw?: () => void;
    children: React.ReactNode;
  },
  { hasError: boolean; message: string }
> {
  constructor(props: {
    resetKey: string;
    rawFallbackText?: string;
    onCopyRaw?: () => void;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error || 'Erreur de rendu'),
    };
  }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 text-xs">
          <div className="text-amber-400 font-bold text-sm">
            Erreur de rendu interceptée sur ce volet
          </div>
          <div className="opacity-75 max-w-md break-words">{this.state.message}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-3 py-1.5 rounded-lg text-white font-semibold bg-blue-600 cursor-pointer"
            >
              Réessayer
            </button>
            {this.props.onCopyRaw && (
              <button
                type="button"
                onClick={this.props.onCopyRaw}
                className="px-3 py-1.5 rounded-lg border border-slate-500 cursor-pointer"
              >
                Copier le texte brut de la note
              </button>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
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
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [showSidebar, setShowSidebar] = useState(
    !isDetached || !initialNoteId || initialNoteId === 'main' || initialNoteId === 'active',
  );
  const [showRightTools, setShowRightTools] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('notebook.showRightTools') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('notebook.showRightTools', showRightTools ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [showRightTools]);
  const [zenMode, setZenMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const prevPanelsBeforeFsRef = useRef<{ sidebar: boolean; rightTools: boolean } | null>(null);

  const toggleFullscreenMode = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        prevPanelsBeforeFsRef.current = {
          sidebar: showSidebar,
          rightTools: showRightTools,
        };
        setZenMode(false);
        setShowSidebar(false);
        setShowRightTools(false);
      } else {
        setZenMode(false);
        if (prevPanelsBeforeFsRef.current) {
          setShowSidebar(prevPanelsBeforeFsRef.current.sidebar);
          setShowRightTools(prevPanelsBeforeFsRef.current.rightTools);
          prevPanelsBeforeFsRef.current = null;
        }
      }
      void setAppWindowFullscreen(next);
      return next;
    });
  }, [showSidebar, showRightTools]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreenMode();
      }
    };
    const onFsChange = () => {
      if (typeof document !== 'undefined' && !document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
        setZenMode(false);
        if (prevPanelsBeforeFsRef.current) {
          setShowSidebar(prevPanelsBeforeFsRef.current.sidebar);
          setShowRightTools(prevPanelsBeforeFsRef.current.rightTools);
          prevPanelsBeforeFsRef.current = null;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [toggleFullscreenMode, isFullscreen]);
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
  const [mountedFiles, setMountedFiles] = useState<MountedFileItem[]>([]);
  const [externalDragOverFolderId, setExternalDragOverFolderId] = useState<string | null>(null);
  const [docJumpPages, setDocJumpPages] = useState<Record<string, number>>({});
  const [workspaceTabs, setWorkspaceTabs] = useState<WorkspaceTab[]>([]);
  const [primaryTabId, setPrimaryTabId] = useState<string | null>(initialNoteId);
  const [secondaryTabId, setSecondaryTabId] = useState<string | null>(null);
  const [paneSplitLayout, setPaneSplitLayout] = useState<'single' | 'cols' | 'rows'>('single');
  const [focusedPane, setFocusedPane] = useState<1 | 2>(1);
  const [tabContextMenu, setTabContextMenu] = useState<{ tabId: string; x: number; y: number } | null>(null);
  const [vaultLockedOverlay, setVaultLockedOverlay] = useState(false);
  const [showDatabaseModal, setShowDatabaseModal] = useState(false);
  const [showPageStyleModal, setShowPageStyleModal] = useState(false);
  const [showInkNotebookModal, setShowInkNotebookModal] = useState(false);
  const [pageStyleRev, setPageStyleRev] = useState(0);
  useEffect(() => {
    const handler = () => setPageStyleRev((r) => r + 1);
    window.addEventListener(NOTE_PAGE_STYLE_EVENT, handler);
    return () => window.removeEventListener(NOTE_PAGE_STYLE_EVENT, handler);
  }, []);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSlideshowModal, setShowSlideshowModal] = useState(false);
  const [showVoiceMemoModal, setShowVoiceMemoModal] = useState(false);
  const [showAudioReaderModal, setShowAudioReaderModal] = useState(false);
  const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
  const [showMedicalStudioModal, setShowMedicalStudioModal] = useState(false);
  const [showImageOcclusionModal, setShowImageOcclusionModal] = useState(false);
  const [occlusionInitialImage, setOcclusionInitialImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const [occlusionEditState, setOcclusionEditState] = useState<{
    code: string;
    lineIndex: number;
    resolvedSrc: string;
  } | null>(null);
  const [audioPlayerState, setAudioPlayerState] = useState<{
    url: string;
    label: string;
    startSec: number;
  } | null>(null);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const [showLessonsModal, setShowLessonsModal] = useState(false);
  const [showDevopsLessonsModal, setShowDevopsLessonsModal] = useState(false);
  const [showAlgoModal, setShowAlgoModal] = useState(false);
  const [lessonCasMode, setLessonCasMode] = useState<MathLessonEntry['casMode'] | null>(null);
  const [autoPairsEnabled, setAutoPairsEnabled] = useState(true);
  const [showColumnGuide, setShowColumnGuide] = useState(false);
  const [highlightActiveLine, setHighlightActiveLine] = useState(false);
  const [typewriterMode, setTypewriterMode] = useState(false);
  const [splitScrollSync, setSplitScrollSync] = useState(true);
  const [previewScrollRatio, setPreviewScrollRatio] = useState<number | null>(null);
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const isApplyingPreviewScrollRef = useRef(false);
  const [pendingWikiRename, setPendingWikiRename] = useState<{
    oldTitle: string;
    newTitle: string;
    noteIds: string[];
  } | null>(null);
  const snapshotNotesRef = useRef<NoteRecord[]>([]);
  const [goToLineTrigger, setGoToLineTrigger] = useState(0);
  const [foldAllSignal, setFoldAllSignal] = useState(0);
  const [editorMeta, setEditorMeta] = useState<{
    line: number;
    col: number;
    foldableCount: number;
    foldedCount: number;
  }>({ line: 1, col: 1, foldableCount: 0, foldedCount: 0 });
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [vaultSyncTab, setVaultSyncTab] = useState<'vault' | 'git' | 'webdav' | 'gist' | null>(null);
  const [showBackupZipModal, setShowBackupZipModal] = useState(false);
  const [backupZipPassword, setBackupZipPassword] = useState('');
  const [blocksMode, setBlocksMode] = useState(false);
  const [showCanvasModal, setShowCanvasModal] = useState(false);
  const [showCommentsDrawer, setShowCommentsDrawer] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<GithubUpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const splitContainerRef = useRef<HTMLElement | null>(null);
  const workspaceAreaRef = useRef<HTMLDivElement | null>(null);
  const [layoutSizes, setLayoutSizes] = useState<{
    sidebarWidth: number;
    splitRatio: number;
    workspaceSplitRatio: number;
  }>(() => {
    const defaults = {
      sidebarWidth: 224,
      splitRatio: 50,
      workspaceSplitRatio: 50,
    };
    try {
      const raw = window.localStorage.getItem('notebook.layout.v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<typeof defaults>;
        return {
          sidebarWidth: Math.min(380, Math.max(170, Number(parsed.sidebarWidth) || 224)),
          splitRatio: Math.min(85, Math.max(15, Number(parsed.splitRatio) || 50)),
          workspaceSplitRatio: Math.min(88, Math.max(12, Number(parsed.workspaceSplitRatio) || 50)),
        };
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });
  const dragOriginRef = useRef({
    sidebarWidth: 224,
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
  const algoInsertHandlerRef = useRef<
    ((detail: { markdown?: string; pngDataUrl?: string | null; label?: string }) => Promise<void>) | null
  >(null);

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
    const [snap, mounted, files] = await Promise.all([
      notesApi.getWorkspace(),
      notesApi.listMountedFolders().catch(() => [] as MountedFolderTree[]),
      notesApi.listMountedFiles().catch(() => [] as MountedFileItem[]),
    ]);
    setSnapshot(snap);
    setMountedFolders(mounted);
    setMountedFiles(files);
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

  const runGithubUpdateCheck = useCallback(async (interactive = false) => {
    setCheckingUpdate(true);
    if (interactive) setShowUpdateModal(true);
    try {
      const res = await notesApi.checkGithubUpdate();
      setUpdateInfo(res);
      if (res.update_available) {
        let ignored = '';
        try {
          ignored = window.localStorage.getItem('notebook.ignoredUpdateVersion') || '';
        } catch {
          ignored = '';
        }
        if (interactive || ignored !== res.latest_version) {
          setShowUpdateModal(true);
        }
      }
    } catch (err) {
      if (interactive) {
        notify(`Vérification mise à jour : ${String(err)}`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, []);

  // Silent startup check for newer GitHub Releases (~2.5s after launch)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runGithubUpdateCheck(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [runGithubUpdateCheck]);

  useEffect(() => {
    activeFolderRef.current = activeFolderId;
    refreshFilteredList(searchQuery, section, activeTag, activeFolderId).catch(() => { });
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
    if (!snapshot) return null;
    snapshotNotesRef.current = snapshot.notes;
    if (!selectedId) return null;
    return snapshot.notes.find((n) => n.id === selectedId) ?? null;
  }, [snapshot, selectedId]);

  useEffect(() => {
    if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) return;
    if (!/<!--\s*page-style:[^>]+-->/i.test(draftContent)) return;
    const legacy = parseNotePageDirective(draftContent);
    if (Object.keys(legacy).length > 0) {
      saveNotePageStyle(activeNote.id, legacy);
    }
    const stripped = stripNotePageDirective(draftContent);
    if (stripped !== draftContent) {
      setDraftContent(stripped);
      scheduleDraftSave(draftTitle, stripped);
    }
  }, [activeNote?.id, draftContent]);

  useEffect(() => {
    const cfg = snapshot?.config;
    if (!cfg) return;
    setAutoPairsEnabled(cfg.auto_pairs_enabled ?? true);
    setShowColumnGuide(Boolean(cfg.show_column_guide));
    setHighlightActiveLine(Boolean(cfg.highlight_active_line));
    setTypewriterMode(Boolean(cfg.typewriter_mode));
    setSplitScrollSync(cfg.split_scroll_sync ?? true);
  }, [
    snapshot?.config?.auto_pairs_enabled,
    snapshot?.config?.show_column_guide,
    snapshot?.config?.highlight_active_line,
    snapshot?.config?.typewriter_mode,
    snapshot?.config?.split_scroll_sync,
  ]);

  const togglePersistedEditorConfig = useCallback(
    (
      key:
        | 'auto_pairs_enabled'
        | 'show_column_guide'
        | 'highlight_active_line'
        | 'typewriter_mode'
        | 'split_scroll_sync',
      nextVal: boolean,
    ) => {
      if (key === 'auto_pairs_enabled') setAutoPairsEnabled(nextVal);
      else if (key === 'show_column_guide') setShowColumnGuide(nextVal);
      else if (key === 'highlight_active_line') setHighlightActiveLine(nextVal);
      else if (key === 'typewriter_mode') setTypewriterMode(nextVal);
      else setSplitScrollSync(nextVal);

      if (!snapshot?.config) return;
      void notesApi
        .saveConfig({ ...snapshot.config, [key]: nextVal })
        .then(() => refreshWorkspace())
        .catch(() => { });
    },
    [snapshot?.config],
  );

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (!pending) return;
    pendingDraftRef.current = null;
    const prevNote = snapshotNotesRef.current.find((n) => n.id === pending.id);
    const oldTitle = prevNote?.title.trim() ?? '';
    const newTitle = pending.title.trim();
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
      if (oldTitle && newTitle && oldTitle.toLowerCase() !== newTitle.toLowerCase()) {
        const refs = findNotesReferencingWikiTitle(snapshotNotesRef.current, oldTitle, pending.id);
        if (refs.length > 0) {
          setPendingWikiRename({
            oldTitle,
            newTitle,
            noteIds: refs.map((r) => r.id),
          });
        }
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

  // Auto-load small image/sketch attachment previews for selected note
  useEffect(() => {
    if (!activeNote) return;
    for (const att of activeNote.attachments) {
      if ((att.kind === 'image' || att.kind === 'sketch') && !attachmentUrls[att.id]) {
        notesApi
          .readAttachmentDataUrl(activeNote.id, att.id)
          .then((url) => setAttachmentUrls((prev) => ({ ...prev, [att.id]: url })))
          .catch(() => { });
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
      flushPendingSave().catch(() => { });
    }, 350);
  };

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

  useEffect(() => {
    algoInsertHandlerRef.current = async (detail) => {
      let extraBlock = detail.markdown || '';
      if (detail.pngDataUrl) {
        if (activeNote && !activeNote.is_read_only && !activeNote.is_locked) {
          try {
            const added = await notesApi.addAttachmentDataUrl(
              activeNote.id,
              `algo-${Date.now().toString(36)}.png`,
              detail.pngDataUrl,
              null,
              false,
            );
            setAttachmentUrls((prev) => ({
              ...prev,
              [added.attachment.id]: detail.pngDataUrl ?? '',
            }));
            extraBlock = `${extraBlock}\n![${detail.label || 'Schéma Algorithme'}](attachment:${added.attachment.id})\n`;
            await refreshWorkspace();
          } catch {
            extraBlock = `${extraBlock}\n![${detail.label || 'Schéma Algorithme'}](${detail.pngDataUrl})\n`;
          }
        } else {
          extraBlock = `${extraBlock}\n![${detail.label || 'Schéma Algorithme'}](${detail.pngDataUrl})\n`;
        }
      }
      if (activeNote && !activeNote.is_read_only && !activeNote.is_locked) {
        const next = `${draftContent.replace(/\n+$/, '')}\n\n${extraBlock.trim()}\n`;
        setDraftContent(next);
        scheduleDraftSave(draftTitle, next);
        notify('Élément du Labo Algorithmes ajouté à la note active ✓');
        return;
      }
      const created = await notesApi.create({
        title: detail.label || 'Fiche Labo Algorithmes',
        content: `# ${detail.label || 'Fiche Labo Algorithmes'}\n\n${extraBlock.trim()}\n`,
      });
      await refreshWorkspace();
      await selectNote(created);
      notify('Nouvelle note créée avec l’élément du Labo Algorithmes ✓');
    };
  });

  useEffect(() => {
    const onAlgoInsert = (ev: Event) => {
      const ce = ev as CustomEvent<{ markdown?: string; pngDataUrl?: string | null; label?: string }>;
      if (ce.detail) {
        void algoInsertHandlerRef.current?.(ce.detail);
      }
    };
    const onOpenAlgo = () => setShowAlgoModal(true);
    window.addEventListener('notebook:insert-algo-markdown', onAlgoInsert);
    window.addEventListener('notebook:open-algo-studio', onOpenAlgo);
    return () => {
      window.removeEventListener('notebook:insert-algo-markdown', onAlgoInsert);
      window.removeEventListener('notebook:open-algo-studio', onOpenAlgo);
    };
  }, []);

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

  const handleClickWikiLink = async (target: string, sec?: string) => {
    if (!snapshot) return;
    const rawTarget = target.trim();
    const targetLow = rawTarget.toLowerCase();

    // Check mounted external documents (e.g. [[Cours.pdf#page=14]] or [[Slides.pptx#slide=5]])
    const flattenMounted = (): MountedFileItem[] => {
      const out: MountedFileItem[] = [...mountedFiles];
      const walk = (node: MountedFolderTree['root']) => {
        out.push(...node.files);
        for (const d of node.dirs) walk(d);
      };
      for (const f of mountedFolders) walk(f.root);
      return out;
    };
    const matchedDoc = flattenMounted().find(
      (f) => f.name.toLowerCase() === targetLow || f.path.toLowerCase() === targetLow,
    );
    if (matchedDoc) {
      let pageNum = 1;
      if (sec) {
        const pm = sec.trim().match(/^(?:page|slide|feuille|sheet|p)\s*=\s*(\d+)/i);
        if (pm) pageNum = Math.max(1, parseInt(pm[1], 10) || 1);
      }
      setDocJumpPages((prev) => ({ ...prev, [matchedDoc.path]: pageNum }));
      openExternalDoc(matchedDoc, Boolean(activeNote));
      notify(`Document ouvert : ${matchedDoc.name} (p.${pageNum})`);
      return;
    }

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
    setAppTheme(notesThemeToAppTheme(snapshot.config.theme));
    syncWindowThemeChrome(
      {
        bgHex: theme.sidebarBg,
        textHex: theme.heading,
        borderHex: theme.accent,
        isLight: !theme.isDark,
      },
      'self',
    ).catch(() => { });
  }, [snapshot?.config.theme, theme.sidebarBg, theme.heading, theme.accent, theme.isDark]);

  useEffect(() => {
    void setAppWindowTitle('Note-Book');
  }, [activeNote?.title]);

  const quickCommands = useMemo<NotesQuickCommand[]>(
    () =>
      buildNotesQuickCommands({
        createNote: () => { void handleCreateNote(); },
        openJournalToday: () => { void handleOpenJournalToday(); },
        openDatabase: () => setShowDatabaseModal(true),
        openCanvas: () => setShowCanvasModal(true),
        toggleBlocksMode: () => setBlocksMode((b) => !b),
        toggleFullscreenMode,
        toggleCommentsDrawer: () => setShowCommentsDrawer((c) => !c),
        toggleCoverPicker: () => setShowCoverPicker((v) => !v),
        openGraph: () => setShowGraphModal(true),
        openGlobalTasks: () => setShowGlobalTasksModal(true),
        openFlashcards: () => setShowFlashcardsModal(true),
        openMedicalStudio: () => setShowMedicalStudioModal(true),
        openImageOcclusion: () => { setOcclusionInitialImage(null); setShowImageOcclusionModal(true); },
        openLessons: () => setShowLessonsModal(true),
        openDevopsLessons: () => setShowDevopsLessonsModal(true),
        openPageStyle: () => setShowPageStyleModal(true),
        openInkNotebook: () => setShowInkNotebookModal(true),
        openCasMode: (mode) => setLessonCasMode(mode),
        openSlideshow: () => setShowSlideshowModal(true),
        openVoiceMemo: () => setShowVoiceMemoModal(true),
        openAudioReader: () => setShowAudioReaderModal(true),
        openExport: () => setShowExportModal(true),
        openBackupZip: () => setShowBackupZipModal(true),
        openVaultTab: (tab) => setVaultSyncTab(tab),
        openMaintenance: () => setShowMaintenanceModal(true),
        checkGithubUpdates: () => { void runGithubUpdateCheck(true); },
        openSettings: () => setShowSettings(true),
        toggleZenMode: () => setZenMode((z) => !z),
        triggerGlobalLock,
      }),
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
      const [mounted, files] = await Promise.all([
        notesApi.listMountedFolders(),
        notesApi.listMountedFiles(),
      ]);
      setMountedFolders(mounted);
      setMountedFiles(files);
      notify('Dossiers & fichiers externes actualisés ✓');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleMountExternalFiles = async () => {
    try {
      const prevSet = new Set(mountedFiles.map((f) => f.path.toLowerCase()));
      const updated = await notesApi.mountExternalFiles();
      if (!updated) return;
      setMountedFiles(updated);
      const newlyAdded = updated.find((f) => !prevSet.has(f.path.toLowerCase())) ?? updated[updated.length - 1];
      if (newlyAdded) {
        openExternalDoc(newlyAdded, false);
        notify(`Fichier « ${newlyAdded.name} » ajouté et ouvert.`);
      } else {
        notify('Fichiers externes mis à jour ✓');
      }
    } catch (e) {
      notify(String(e));
    }
  };

  const handleAddPcFilesToFolder = async (folderId: string | null, filePaths?: string[]) => {
    try {
      const prevIds = new Set((snapshot?.folder_files ?? []).map((pf) => pf.id));
      const updated = await notesApi.addPcFilesToFolder(folderId, filePaths ?? null);
      await refreshWorkspace();
      const added = updated.filter((pf) => !prevIds.has(pf.id));
      if (added.length === 1) {
        openExternalDoc(added[0], false);
        notify(`Fichier « ${added[0].name} » ajouté dans le dossier ✓`);
      } else if (added.length > 1) {
        notify(`${added.length} fichiers ajoutés dans le dossier ✓`);
      } else {
        notify('Dossier mis à jour ✓');
      }
    } catch (e) {
      if (!String(e).includes('annulée')) notify(String(e));
    }
  };

  const handleDropHtmlFilesToFolder = async (files: FileList, folderId: string | null) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    let added = 0;
    for (const file of list) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Lecture impossible'));
          reader.onerror = () => reject(new Error('Erreur lecture'));
          reader.readAsDataURL(file);
        });
        await notesApi.addPcFileDataUrlToFolder(folderId, file.name, dataUrl);
        added += 1;
      } catch (e) {
        notify(String(e));
      }
    }
    if (added > 0) {
      await refreshWorkspace();
      notify(`${added} fichier(s) déposé(s) dans le dossier ✓`);
    }
  };

  const handleMovePcFileToFolder = async (fileId: string, folderId: string | null) => {
    try {
      await notesApi.movePcFileToFolder(fileId, folderId);
      await refreshWorkspace();
      notify('Fichier déplacé dans le dossier ✓');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleRemovePcFile = async (fileId: string) => {
    try {
      await notesApi.removePcFileFromFolder(fileId);
      await refreshWorkspace();
      notify('Fichier retiré du dossier.');
    } catch (e) {
      notify(String(e));
    }
  };

  const handleAddPcFilesToFolderRef = useRef(handleAddPcFilesToFolder);
  handleAddPcFilesToFolderRef.current = handleAddPcFilesToFolder;

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload as { type: string; paths?: string[]; position?: { x: number; y: number } };
        if (payload.type === 'over' && payload.position) {
          const dpr = window.devicePixelRatio || 1;
          const x = payload.position.x / dpr;
          const y = payload.position.y / dpr;
          const el =
            document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder-drop-id]') ??
            document.elementFromPoint(payload.position.x, payload.position.y)?.closest<HTMLElement>('[data-folder-drop-id]');
          setExternalDragOverFolderId(el?.dataset.folderDropId ?? null);
        } else if (payload.type === 'leave') {
          setExternalDragOverFolderId(null);
        } else if (payload.type === 'drop' && payload.position && payload.paths && payload.paths.length > 0) {
          const dpr = window.devicePixelRatio || 1;
          const x = payload.position.x / dpr;
          const y = payload.position.y / dpr;
          const el =
            document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder-drop-id]') ??
            document.elementFromPoint(payload.position.x, payload.position.y)?.closest<HTMLElement>('[data-folder-drop-id]');
          setExternalDragOverFolderId(null);
          if (el?.dataset.folderDropId) {
            const targetFid = el.dataset.folderDropId === '__unfiled__' ? null : el.dataset.folderDropId;
            void handleAddPcFilesToFolderRef.current(targetFid, payload.paths);
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => { });
    return () => {
      unlisten?.();
    };
  }, []);

  const handleUnmountExternalFile = async (filePath: string) => {
    try {
      const updated = await notesApi.unmountExternalFile(filePath);
      setMountedFiles(updated);
      notify('Fichier retiré de l’explorateur.');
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

  const handleSendCaptureToNoteFromDoc = useCallback(
    async (capName: string, dataUrl: string, captionMd: string) => {
      if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) {
        notify('Ouvrez ou sélectionnez d’abord une note modifiable.');
        return;
      }
      const res = await notesApi.addAttachmentDataUrl(activeNote.id, capName, dataUrl, null, true);
      setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: dataUrl }));
      const mdImg = formatNoteImageMarkdown({
        alt: capName,
        src: `attachment:${res.attachment.id}`,
        widthPct: 68,
        align: 'center',
        wrap: 'inline',
        x: 0,
        y: 0,
      });
      handleInsertMarkdownFromDoc(`${captionMd}\n\n${mdImg}`);
      await refreshWorkspace();
    },
    [activeNote, handleInsertMarkdownFromDoc, unlockedPlaintext],
  );

  const handlePlayAudioTimestamp = useCallback(
    async (attId: string, seconds: number, label: string) => {
      if (!activeNote) return;
      try {
        const url = attachmentUrls[attId] ?? (await notesApi.readAttachmentDataUrl(activeNote.id, attId));
        if (url && !attachmentUrls[attId]) {
          setAttachmentUrls((prev) => ({ ...prev, [attId]: url }));
        }
        setAudioPlayerState({ url, label, startSec: seconds });
        requestAnimationFrame(() => {
          const el = audioElemRef.current;
          if (el) {
            el.currentTime = seconds;
            void el.play().catch(() => { });
          }
        });
      } catch (e) {
        notify(`Audio introuvable : ${String(e)}`);
      }
    },
    [activeNote, attachmentUrls],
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
        fired = JSON.parse(localStorage.getItem('notebook_notes_fired_reminders_v1') || '{}');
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
          notesApi.sendDesktopNotification(title, rem.lineText).catch(() => { });
        }
      }
      if (changed) {
        try {
          localStorage.setItem('notebook_notes_fired_reminders_v1', JSON.stringify(fired));
        } catch {
          // ignore
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 25_000);
    return () => window.clearInterval(timer);
  }, [dueReminders]);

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

  const handleDropFilesToActiveNote = async (files: FileList) => {
    if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
    const list = Array.from(files);
    if (list.length === 0) return;
    let addedCount = 0;
    for (const file of list) {
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Lecture fichier impossible'));
          reader.onerror = () => reject(new Error('Erreur lecture fichier'));
          reader.readAsDataURL(file);
        });
        const res = await notesApi.addAttachmentDataUrl(activeNote.id, file.name, dataUrl, null, true);
        if (res.attachment.kind === 'image' || res.attachment.kind === 'sketch') {
          insertAttachmentImageIntoPage(res.attachment, dataUrl);
        } else {
          const linkMd = `[📎 ${res.attachment.name}](attachment:${res.attachment.id})`;
          setDraftContent((prev) => {
            const trimmed = prev.replace(/\n+$/, '');
            const next = trimmed ? `${trimmed}\n\n${linkMd}\n` : `${linkMd}\n`;
            scheduleDraftSave(draftTitle, next);
            return next;
          });
        }
        addedCount += 1;
      } catch (e) {
        notify(`Erreur dépôt « ${file.name} » : ${String(e)}`);
      }
    }
    if (addedCount > 0) {
      await refreshWorkspace();
      notify(`${addedCount} fichier(s) déposé(s) et lié(s) dans la note ✓`);
    }
  };

  const handleExportFolderBooklet = async (folder: NoteFolder, format: 'pdf' | 'docx') => {
    if (!snapshot) return;
    try {
      const folderIds = new Set<string>([folder.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const f of snapshot.folders ?? []) {
          if (f.parent_id && folderIds.has(f.parent_id) && !folderIds.has(f.id)) {
            folderIds.add(f.id);
            changed = true;
          }
        }
      }
      const notesInFolder = snapshot.notes.filter(
        (n) => !n.is_trashed && !n.is_locked && n.folder_id && folderIds.has(n.folder_id),
      );
      if (notesInFolder.length === 0) {
        notify(`Le dossier « ${folder.name} » ne contient aucune note déverrouillée.`);
        return;
      }
      const bookletMd = buildFolderBookletMarkdown(folder.name, notesInFolder, true);
      const svgs =
        format === 'pdf'
          ? {
            ...(await preRenderMermaidSvgs([bookletMd])),
            ...(await import('../components/ScienceRenderers')).preRenderScienceSvgs([bookletMd]),
          }
          : null;
      const saved = await notesApi.exportFolderBooklet(
        folder.name,
        bookletMd,
        format,
        null,
        svgs && Object.keys(svgs).length > 0 ? svgs : null,
      );
      notify(`Livret ${format.toUpperCase()} (« ${folder.name} » · ${notesInFolder.length} notes) exporté : ${saved}`);
    } catch (e) {
      if (!String(e).includes('annulé')) notify(String(e));
    }
  };

  const handleConfirmWikiLinkRename = async () => {
    if (!pendingWikiRename || !snapshot) return;
    const { oldTitle, newTitle, noteIds } = pendingWikiRename;
    setPendingWikiRename(null);
    let updatedFiles = 0;
    let totalRefs = 0;
    for (const id of noteIds) {
      const target = snapshot.notes.find((n) => n.id === id);
      if (!target || target.is_locked || target.is_read_only) continue;
      const res = renameWikiLinksInMarkdown(target.content, oldTitle, newTitle);
      if (res.replacements > 0) {
        await notesApi.save({ id: target.id, title: target.title, content: res.content });
        updatedFiles += 1;
        totalRefs += res.replacements;
      }
    }
    await refreshWorkspace();
    notify(`${totalRefs} lien(s) [[${oldTitle}]] → [[${newTitle}]] mis à jour dans ${updatedFiles} note(s) ✓`);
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
      {/* Unified Single-Line Top Bar (Nav, Search, Open Tabs, Split Switcher, View Mode & Tools) */}
      <header
        className="px-2.5 py-1.5 border-b flex max-sm:flex-wrap items-center gap-1.5 shrink-0 min-w-0"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (zenMode) {
                setZenMode(false);
                setShowSidebar(true);
              } else {
                setShowSidebar((s) => !s);
              }
            }}
            data-sidebar-toggle="1"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            title="Afficher / masquer la barre latérale explorateur"
          >
            <PanelLeft className="w-4 h-4" />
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

        {/* Search Input (shrinks first when horizontal space is tight) */}
        <div
          className="flex items-center gap-1.5 px-2 py-1 rounded-xl border flex-[0_1_175px] min-w-[60px]"
          style={{ background: theme.appBg, borderColor: theme.border }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: theme.muted }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher..."
            title="Rechercher texte, #tag, @todo, @images, @today, OCR..."
            className="w-full min-w-0 bg-transparent text-xs outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[10px] opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            >
              ×
            </button>
          )}
        </div>

        {/* Open Tabs + Split Switcher integrated directly in the top bar */}
        {!zenMode && (resolvedTabs.length > 0 || paneSplitLayout !== 'single') && (
          <div className="flex-1 min-w-[80px] flex items-center gap-1" data-header-tabs="1">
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
                    className="group inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg text-[11px] border shrink-0 max-w-[175px]"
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
                      className="inline-flex items-center gap-1 truncate font-medium cursor-pointer"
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

            {/* Split Layout Switcher */}
            <div
              className="inline-flex items-center rounded-lg border p-0.5 shrink-0"
              style={{ borderColor: theme.border, background: theme.appBg }}
            >
              <button
                type="button"
                onClick={() => activateSplitMode('single')}
                className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center cursor-pointer"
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
                className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center cursor-pointer"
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
                className="px-1.5 py-0.5 rounded text-[10px] inline-flex items-center cursor-pointer"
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

        {/* Active Note Compact Controls & Right Tools Toggle */}
        {activeNote ? (
          <div className="ml-auto flex items-center gap-1 shrink-0">
            {/* Compact View Mode Selector */}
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
                  title={m.label}
                  onClick={() => {
                    setBlocksMode(false);
                    setViewMode(m.id);
                  }}
                  className="px-1.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    background: !blocksMode && viewMode === m.id ? theme.accentSoft : 'transparent',
                    color: !blocksMode && viewMode === m.id ? theme.accent : theme.muted,
                  }}
                >
                  {m.icon}
                  <span className={!blocksMode && viewMode === m.id ? 'hidden lg:inline' : 'hidden 2xl:inline'}>{m.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBlocksMode((b) => !b)}
                className="px-1.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                style={{
                  background: blocksMode ? theme.accentSoft : 'transparent',
                  color: blocksMode ? theme.accent : theme.muted,
                }}
                title="Mode Blocs (Glisser-déposer ⋮⋮ & 2 à 5 colonnes)"
              >
                <GripVertical className="w-3 h-3" />
                <span className={blocksMode ? 'hidden lg:inline' : 'hidden 2xl:inline'}>Blocs</span>
              </button>
            </div>

            {(() => {
              void pageStyleRev;
              const pDir = resolveEffectiveNotePageDirective(activeNote.id, draftContent);
              const effMode: PageLayoutMode = pDir.mode ?? snapshot.config.page_layout_mode ?? 'continuous';
              const effFmt: PageFormatId = (pDir.format ?? snapshot.config.page_format ?? 'a4_portrait') as PageFormatId;
              const effTpl: PaperTemplateId = (pDir.template ?? snapshot.config.paper_template ?? 'blank') as PaperTemplateId;
              const effTint: PaperTintId = (pDir.tint ?? snapshot.config.paper_tint ?? 'theme') as PaperTintId;
              const tplLabel = getPaperTemplateSpec(effTpl).label;
              return (
                <div className="inline-flex items-center rounded-lg border p-0.5 shrink-0" style={{ borderColor: theme.border, background: theme.appBg }}>
                  <button
                    type="button"
                    data-page-mode-toggle="1"
                    onClick={() => {
                      const nextMode: PageLayoutMode = effMode === 'paged' ? 'continuous' : 'paged';
                      saveNotePageStyle(activeNote.id, {
                        mode: nextMode,
                        format: effFmt,
                        template: effTpl,
                        tint: effTint,
                      });
                      const cleaned = stripNotePageDirective(draftContent);
                      if (cleaned !== draftContent) {
                        setDraftContent(cleaned);
                        scheduleDraftSave(draftTitle, cleaned);
                      }
                    }}
                    title={effMode === 'paged' ? 'Mode Pages actif — cliquer pour revenir en continu' : 'Basculer en Mode Pages (feuilles séparées)'}
                    className="px-1.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      background: effMode === 'paged' ? theme.accentSoft : 'transparent',
                      color: effMode === 'paged' ? theme.accent : theme.muted,
                    }}
                  >
                    {effMode === 'paged' ? <BookOpen className="w-3 h-3" /> : <ScrollText className="w-3 h-3" />}
                    <span className="hidden xl:inline">{effMode === 'paged' ? 'Pages' : 'Continu'}</span>
                  </button>
                  <button
                    type="button"
                    data-page-style-btn="1"
                    onClick={() => setShowPageStyleModal(true)}
                    title={`Type de page actif : ${tplLabel} — Cliquer pour changer de papier ou format`}
                    className="px-1.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      background: effTpl !== 'blank' || effTint !== 'theme' ? theme.accentSoft : 'transparent',
                      color: effTpl !== 'blank' || effTint !== 'theme' ? theme.accent : theme.muted,
                    }}
                  >
                    <Layers className="w-3 h-3" />
                    <span className="hidden 2xl:inline max-w-[80px] truncate">{tplLabel}</span>
                  </button>
                  <select
                    data-quick-font-select="1"
                    value={BODY_FONT_OPTIONS.find((f) => f.id === pDir.font || f.value === (pDir.font ?? snapshot.config.font_body))?.id ?? BODY_FONT_OPTIONS[0].id}
                    onChange={(e) => {
                      const nextFontId = e.target.value;
                      saveNotePageStyle(activeNote.id, { font: nextFontId });
                      const cleaned = stripNotePageDirective(draftContent);
                      if (cleaned !== draftContent) {
                        setDraftContent(cleaned);
                        scheduleDraftSave(draftTitle, cleaned);
                      }
                    }}
                    title="Changer rapidement la police d'écriture (manuscrite, plume, classique...)"
                    className="hidden sm:inline-block max-w-[115px] px-1 py-0.5 rounded text-[10.5px] bg-transparent outline-none cursor-pointer"
                    style={{ color: theme.text }}
                  >
                    {BODY_FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id} style={{ background: theme.cardBg, color: theme.text }}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-ink-notebook-btn="1"
                    onClick={() => setShowInkNotebookModal(true)}
                    title="Ouvrir le Cahier Manuscrit / Stylet Multi-Pages"
                    className="px-1.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                    style={{ color: theme.accent }}
                  >
                    <PenTool className="w-3 h-3" />
                  </button>
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              title="Exporter (.md, .txt, .html, .rtf, .textbundle, .pdf, .docx, .epub, .jpg)"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            {updateInfo?.update_available && (
              <button
                type="button"
                onClick={() => setShowUpdateModal(true)}
                title={`Nouvelle version Note-Book v${updateInfo.latest_version} disponible sur GitHub`}
                className="px-1.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                style={{
                  borderColor: theme.accent,
                  background: theme.accentSoft,
                  color: theme.accent,
                }}
              >
                <Sparkles className="w-3 h-3" /> v{updateInfo.latest_version}
              </button>
            )}

            {/* More Actions Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((m) => !m)}
                title="Plus d'actions sur la note (Épingler, Diaporama, Vocal, Historique, Dupliquer, Chiffrer...)"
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
                  className="absolute right-0 mt-1.5 w-60 rounded-xl border shadow-2xl z-40 p-1.5 text-xs space-y-0.5"
                  style={{ background: theme.cardBg, borderColor: theme.border }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      notesApi
                        .setFlags({ id: activeNote.id, is_pinned: !activeNote.is_pinned })
                        .then(() => refreshWorkspace())
                        .catch((e) => notify(String(e)));
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Pin className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                    {activeNote.is_pinned ? 'Désépingler la note' : 'Épingler la note'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowSlideshowModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Presentation className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Mode Diaporama
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowVoiceMemoModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <Mic className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Mémo vocal (Whisper)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowHistoryModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 cursor-pointer text-left"
                  >
                    <History className="w-3.5 h-3.5" style={{ color: theme.accent }} /> Historique des versions
                  </button>
                  <div className="my-1 border-t" style={{ borderColor: theme.border }} />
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
              onClick={() => {
                if (zenMode) {
                  setZenMode(false);
                  setShowRightTools(true);
                } else {
                  setShowRightTools((v) => !v);
                }
              }}
              data-right-tools-toggle="1"
              className="relative px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 shrink-0"
              style={{
                borderColor: showRightTools ? theme.accent : theme.border,
                background: showRightTools ? theme.accentSoft : 'transparent',
                color: showRightTools ? theme.accent : theme.text,
              }}
              title="Ouvrir / replier l’onglet Outils & Vues à droite"
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Outils</span>
              {dueReminders.length > 0 && (
                <span className="w-2 h-2 rounded-full" style={{ background: theme.accent }} />
              )}
            </button>

            <button
              type="button"
              onClick={toggleFullscreenMode}
              data-fullscreen-toggle="1"
              className="px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 shrink-0"
              style={{
                borderColor: isFullscreen ? theme.accent : theme.border,
                background: isFullscreen ? theme.accentSoft : 'transparent',
                color: isFullscreen ? theme.accent : theme.text,
              }}
              title={isFullscreen ? 'Quitter le plein écran (F11)' : 'Passer en plein écran (F11) pour avoir plus d’espace'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
            </button>
          </div>
        ) : (
          <div className="ml-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (zenMode) {
                  setZenMode(false);
                  setShowRightTools(true);
                } else {
                  setShowRightTools((v) => !v);
                }
              }}
              data-right-tools-toggle="1"
              className="relative px-2 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 shrink-0"
              style={{
                borderColor: showRightTools ? theme.accent : theme.border,
                background: showRightTools ? theme.accentSoft : 'transparent',
                color: showRightTools ? theme.accent : theme.text,
              }}
              title="Ouvrir / replier l’onglet Outils & Vues à droite"
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Outils</span>
              {dueReminders.length > 0 && (
                <span className="w-2 h-2 rounded-full" style={{ background: theme.accent }} />
              )}
            </button>
            <button
              type="button"
              onClick={toggleFullscreenMode}
              data-fullscreen-toggle="1"
              className="px-2 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85 shrink-0"
              style={{
                borderColor: isFullscreen ? theme.accent : theme.border,
                background: isFullscreen ? theme.accentSoft : 'transparent',
                color: isFullscreen ? theme.accent : theme.text,
              }}
              title={isFullscreen ? 'Quitter le plein écran (F11)' : 'Passer en plein écran (F11)'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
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

      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {!zenMode && showSidebar && (
          <>
            <div className="shrink-0 min-h-0 flex" style={{ width: layoutSizes.sidebarWidth }}>
              <NotesSidebar
                notes={snapshot.notes}
                visibleNotes={visibleNotes}
                folders={snapshot.folders ?? []}
                folderFiles={snapshot.folder_files ?? []}
                externalDragOverFolderId={externalDragOverFolderId}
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
                onExportFolderBooklet={handleExportFolderBooklet}
                onMoveNotesToFolder={handleMoveNotesToFolder}
                onCreateNoteInFolder={handleCreateNoteInFolder}
                onAddPcFilesToFolder={(fid) => handleAddPcFilesToFolder(fid)}
                onDropHtmlFilesToFolder={handleDropHtmlFilesToFolder}
                onMovePcFileToFolder={handleMovePcFileToFolder}
                onRemovePcFile={handleRemovePcFile}
                onRevealPcFile={(p) => {
                  notesApi.revealInExplorer(p).catch((e) => notify(String(e)));
                }}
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
                onOpenLessons={() => setShowLessonsModal(true)}
                onOpenDevopsLessons={() => setShowDevopsLessonsModal(true)}
                onEmptyTrash={async () => {
                  const removed = await notesApi.emptyTrash();
                  notify(`${removed} note(s) supprimée(s) définitivement.`);
                  await refreshWorkspace();
                  await refreshFilteredList(searchQuery, section, activeTag);
                }}
                mountedFolders={mountedFolders}
                mountedFiles={mountedFiles}
                activeDocPath={activeDocPath}
                onMountExternalFolder={() => {
                  void handleMountExternalFolder();
                }}
                onMountExternalFiles={() => {
                  void handleMountExternalFiles();
                }}
                onRefreshMountedFolders={() => {
                  void handleRefreshMountedFolders();
                }}
                onUnmountExternalFolder={(fid) => {
                  void handleUnmountExternalFolder(fid);
                }}
                onUnmountExternalFile={(p) => {
                  void handleUnmountExternalFile(p);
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
              onReset={() => setLayoutSizes((prev) => ({ ...prev, sidebarWidth: 224 }))}
            />
          </>
        )}

        {/* Split Panes Workspace */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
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
                  left: Math.max(8, Math.min(tabContextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 220)),
                  top: Math.max(8, Math.min(tabContextMenu.y, (typeof window !== 'undefined' ? window.innerHeight : 700) - 210)),
                  maxHeight: 'calc(100vh - 16px)',
                  overflowY: 'auto',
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
                <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs opacity-60">Chargement du lecteur document…</div>}>
                  <NativeDocViewer
                    path={primaryTab.path}
                    name={primaryTab.name}
                    theme={theme}
                    initialPage={docJumpPages[primaryTab.path] ?? null}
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
                    onSendCaptureToNote={handleSendCaptureToNoteFromDoc}
                    onSendCaptureToOcclusion={(capName, dataUrl) => {
                      setOcclusionInitialImage({ name: capName, dataUrl });
                      setShowImageOcclusionModal(true);
                    }}
                    onNotify={notify}
                  />
                </React.Suspense>
              ) : (
                <>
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
                        <React.Suspense fallback={null}>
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
                        </React.Suspense>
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
                              allNotes={snapshot.notes}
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
                              onDropFiles={handleDropFilesToActiveNote}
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
                              onToggleLineNumbers={async (nextShow) => {
                                try {
                                  await notesApi.saveConfig({
                                    ...snapshot.config,
                                    show_line_numbers: nextShow,
                                  });
                                  await refreshWorkspace();
                                } catch {
                                  // noop
                                }
                              }}
                              autoPairsEnabled={autoPairsEnabled}
                              showColumnGuide={showColumnGuide}
                              highlightActiveLine={highlightActiveLine}
                              typewriterMode={typewriterMode}
                              splitScrollSync={viewMode === 'split' && splitScrollSync}
                              externalScrollRatio={viewMode === 'split' ? previewScrollRatio : null}
                              onEditorScrollRatio={(ratio) => {
                                if (viewMode !== 'split' || !splitScrollSync) return;
                                const pv = previewScrollRef.current;
                                if (!pv) return;
                                const maxPv = pv.scrollHeight - pv.clientHeight;
                                if (maxPv <= 8) return;
                                isApplyingPreviewScrollRef.current = true;
                                pv.scrollTop = Math.max(0, Math.min(maxPv, ratio * maxPv));
                                requestAnimationFrame(() => {
                                  isApplyingPreviewScrollRef.current = false;
                                });
                              }}
                              onDropFiles={handleDropFilesToActiveNote}
                              goToLineTrigger={goToLineTrigger}
                              foldAllSignal={foldAllSignal}
                              onEditorMetaChange={setEditorMeta}
                              onFlushSave={() => {
                                flushPendingSave().then(() => notify('Note enregistrée ✓'));
                              }}
                              onAttachFile={handleAttachFileToActiveNote}
                              onOpenSketchPad={() => setSketchTarget('new')}
                              onOpenWebcam={() => setShowWebcamModal(true)}
                              onScanWia={handleScanWiaToActiveNote}
                              onOpenTableModal={() => setShowTableModal(true)}
                              onOpenLinkPreviewModal={() => setShowLinkPreviewModal(true)}
                              onOpenMedicalModal={() => setShowMedicalStudioModal(true)}
                              onOpenOcclusionModal={() => {
                                setOcclusionInitialImage(null);
                                setShowImageOcclusionModal(true);
                              }}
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
                          <div className={`relative min-w-0 min-h-0 flex flex-col ${viewMode === 'split' ? 'flex-1' : 'w-full'}`} style={{ background: theme.editorBg }}>
                            {viewMode === 'split' && (
                              <button
                                type="button"
                                onClick={() => setSplitDirectEdit((v) => !v)}
                                data-split-direct-toggle="1"
                                title={splitDirectEdit ? 'Revenir à l’Aperçu interactif' : 'Activer l’édition directe sur ce panneau'}
                                className="absolute bottom-2.5 right-3.5 z-20 px-2.5 py-1 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-md backdrop-blur-md opacity-85 hover:opacity-100 transition-opacity"
                                style={{
                                  borderColor: splitDirectEdit ? theme.accent : theme.border,
                                  background: splitDirectEdit ? theme.accentSoft : theme.cardBg,
                                  color: splitDirectEdit ? theme.accent : theme.text,
                                }}
                              >
                                {splitDirectEdit ? <Eye className="w-3 h-3" /> : <FileEdit className="w-3 h-3" />}
                                <span>{splitDirectEdit ? 'Aperçu' : 'Édition directe'}</span>
                              </button>
                            )}

                            {viewMode === 'split' && splitDirectEdit ? (
                              <div className="flex-1 min-h-0 flex flex-col">
                                <NoteWysiwygEditor
                                  note={activeNote}
                                  title={draftTitle}
                                  content={draftContent}
                                  theme={theme}
                                  config={snapshot.config}
                                  allNotes={snapshot.notes}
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
                                  onDropFiles={handleDropFilesToActiveNote}
                                  onRequestUnlock={() => setLockModalMode('unlock')}
                                />
                              </div>
                            ) : (
                              <div
                                ref={previewScrollRef}
                                className="flex-1 min-h-0 overflow-y-auto"
                                onScroll={(e) => {
                                  if (viewMode !== 'split' || !splitScrollSync || isApplyingPreviewScrollRef.current) return;
                                  const pv = e.currentTarget;
                                  const maxPv = pv.scrollHeight - pv.clientHeight;
                                  if (maxPv > 12) {
                                    setPreviewScrollRatio(Math.max(0, Math.min(1, pv.scrollTop / maxPv)));
                                  }
                                }}
                              >
                                <NotesPaneSafeBoundary
                                  resetKey={`${activeNote.id}:${viewMode}:${draftContent.length}`}
                                  rawFallbackText={draftContent}
                                  onCopyRaw={() => {
                                    void notesApi.copyText(draftContent).then(() => notify('Texte brut de la note copié !'));
                                  }}
                                >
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
                                    onUpdateCodeBlock={(lineIdx, nextCode, nextLang) => {
                                      if (activeNote.is_read_only || activeNote.is_locked) return;
                                      const next = updateFencedCodeBlockAtLine(draftContent, lineIdx, nextCode, nextLang);
                                      if (next !== draftContent) {
                                        setDraftContent(next);
                                        scheduleDraftSave(draftTitle, next);
                                      }
                                    }}
                                    onEditOcclusion={(code, lineIdx, resolvedSrc) => {
                                      setOcclusionInitialImage(null);
                                      setOcclusionEditState({ code, lineIndex: lineIdx, resolvedSrc });
                                      setShowImageOcclusionModal(true);
                                    }}
                                    onPlayAudioTimestamp={(attId, sec, lbl) => {
                                      void handlePlayAudioTimestamp(attId, sec, lbl);
                                    }}
                                    onInsertPageBreak={() => {
                                      if (activeNote.is_read_only || activeNote.is_locked) return;
                                      const trimmed = draftContent.replace(/\n+$/, '');
                                      const next = trimmed ? `${trimmed}\n\n<!-- pagebreak -->\n\n` : '<!-- pagebreak -->\n\n';
                                      setDraftContent(next);
                                      scheduleDraftSave(draftTitle, next);
                                      notify('Saut de page inséré ✓');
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
                                </NotesPaneSafeBoundary>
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
                      workspaceSplitRatio: Math.round(Math.min(88, Math.max(12, nextPct)) * 10) / 10,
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
                    <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs opacity-60">Chargement du lecteur document…</div>}>
                      <NativeDocViewer
                        path={secondaryTab.path}
                        name={secondaryTab.name}
                        theme={theme}
                        initialPage={docJumpPages[secondaryTab.path] ?? null}
                        hasActiveNote={Boolean(activeNote)}
                        isFocusedPane={focusedPane === 2}
                        onFocusPane={() => setFocusedPane(2)}
                        onInsertMarkdownIntoNote={handleInsertMarkdownFromDoc}
                        onSendCaptureToNote={handleSendCaptureToNoteFromDoc}
                        onSendCaptureToOcclusion={(capName, dataUrl) => {
                          setOcclusionInitialImage({ name: capName, dataUrl });
                          setShowImageOcclusionModal(true);
                        }}
                        onNotify={notify}
                      />
                    </React.Suspense>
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
                            onToggleTask={isSameAsActive ? handleToggleTask : () => { }}
                            onRunActionButton={handleRunActionButton}
                            onSaveDatabases={async (nextDbs) => {
                              await notesApi.saveNotionDatabases(nextDbs);
                              await refreshWorkspace();
                            }}
                            onSortTableColumn={() => { }}
                            onUpdateImageLayout={() => { }}
                            onPlayAudioTimestamp={(attId, sec, lbl) => {
                              void handlePlayAudioTimestamp(attId, sec, lbl);
                            }}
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
                            onRunOcr={async () => { }}
                            onRemoveAttachment={async () => { }}
                            onCropAttachment={async () => { }}
                            onEditSketch={() => { }}
                            onRequestUnlock={() => setLockModalMode('unlock')}
                          />
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                      <Split className="w-8 h-8 opacity-40" style={{ color: theme.accent }} />
                      <div className="text-xs font-semibold" style={{ color: theme.heading }}>
                        Volet 2 prêt (Split côte à côte)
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

        {!zenMode && showRightTools && (
          <NotesRightToolsDrawer
            theme={theme}
            activeSubjectHint={
              snapshot.folders?.find((f) => f.id === activeNote?.folder_id)?.name ||
              activeNote?.tags?.[0] ||
              null
            }
            externalMdMode={Boolean(snapshot.external_md_mode)}
            zenMode={zenMode}
            dueRemindersCount={dueReminders.length}
            nextReminderLabel={dueReminders[0]?.lineText}
            onJumpToReminder={() => {
              const target = snapshot.notes.find((n) => n.id === dueReminders[0]?.noteId);
              if (target) void selectNote(target);
              if (dueReminders[0]) {
                notify(`Prochain rappel : ${dueReminders[0].dateTimeStr} — ${dueReminders[0].lineText}`);
              }
            }}
            onCreateNote={handleCreateNote}
            onImportFile={async () => {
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
            onOpenTemplates={() => setShowTemplatesModal(true)}
            onOpenGraph={() => setShowGraphModal(true)}
            onOpenGlobalTasks={() => setShowGlobalTasksModal(true)}
            onOpenDatabase={() => setShowDatabaseModal(true)}
            onOpenCanvas={() => setShowCanvasModal(true)}
            onOpenVaultSync={() => setVaultSyncTab('vault')}
            onOpenFlashcards={() => setShowFlashcardsModal(true)}
            onOpenLessons={() => setShowLessonsModal(true)}
            onOpenDevopsLessons={() => setShowDevopsLessonsModal(true)}
            onOpenMedicalStudio={() => setShowMedicalStudioModal(true)}
            onOpenImageOcclusion={() => {
              setOcclusionInitialImage(null);
              setShowImageOcclusionModal(true);
            }}
            onOpenPageStyle={() => setShowPageStyleModal(true)}
            onOpenInkNotebook={() => setShowInkNotebookModal(true)}
            onOpenAudioReader={() => setShowAudioReaderModal(true)}
            onOpenCommandPalette={() => setShowCommandPalette(true)}
            onLockAll={triggerGlobalLock}
            onToggleZen={() => setZenMode((z) => !z)}
            onClose={() => setShowRightTools(false)}
          />
        )}
      </div>

      {/* Clean Ergonomic Unified Status Footer Bar */}
      <footer
        data-editor-statusbar="1"
        className="px-3 py-1 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0 select-none"
        style={{ background: theme.sidebarBg, borderColor: theme.border, color: theme.muted }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-medium" style={{ color: savingDraft ? theme.accent : '#10b981' }}>
            {savingDraft ? 'Enregistrement…' : 'Enregistré localement ✓'}
          </span>
          {activeNote && (
            <>
              <button
                type="button"
                onClick={() => setGoToLineTrigger((n) => n + 1)}
                className="font-mono hover:underline cursor-pointer"
                style={{ color: theme.heading }}
                title="Aller à la ligne (Ctrl+G)"
              >
                Ln {editorMeta.line}, Col {editorMeta.col}
              </button>
              <span>·</span>
              <span>
                {draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0} mots · {draftContent.length} car. ·{' '}
                ~{Math.max(1, Math.ceil((draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0) / 200))} min
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeNote && (viewMode === 'editor' || viewMode === 'split') && (
            <>
              <button
                type="button"
                onClick={() => togglePersistedEditorConfig('auto_pairs_enabled', !autoPairsEnabled)}
                className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer"
                style={{
                  borderColor: autoPairsEnabled ? theme.accent : theme.border,
                  color: autoPairsEnabled ? theme.accent : theme.muted,
                  background: autoPairsEnabled ? theme.accentSoft : 'transparent',
                }}
                title="Fermeture automatique (), [], {}, &quot;&quot;, ''"
              >
                Auto-paires
              </button>
              <button
                type="button"
                onClick={() => togglePersistedEditorConfig('show_column_guide', !showColumnGuide)}
                className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer"
                style={{
                  borderColor: showColumnGuide ? theme.accent : theme.border,
                  color: showColumnGuide ? theme.accent : theme.muted,
                  background: showColumnGuide ? theme.accentSoft : 'transparent',
                }}
                title="Guide visuel colonne 80"
              >
                Guide 80c
              </button>
              <button
                type="button"
                onClick={() => togglePersistedEditorConfig('highlight_active_line', !highlightActiveLine)}
                className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer"
                style={{
                  borderColor: highlightActiveLine ? theme.accent : theme.border,
                  color: highlightActiveLine ? theme.accent : theme.muted,
                  background: highlightActiveLine ? theme.accentSoft : 'transparent',
                }}
                title="Surligner la ligne active"
              >
                Ligne active
              </button>
              <button
                type="button"
                onClick={() => togglePersistedEditorConfig('typewriter_mode', !typewriterMode)}
                className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer"
                style={{
                  borderColor: typewriterMode ? theme.accent : theme.border,
                  color: typewriterMode ? theme.accent : theme.muted,
                  background: typewriterMode ? theme.accentSoft : 'transparent',
                }}
                title="Mode Focus (centre la ligne active & atténue le reste)"
              >
                Focus actif
              </button>
              {viewMode === 'split' && (
                <button
                  type="button"
                  data-split-scroll-sync="1"
                  onClick={() => togglePersistedEditorConfig('split_scroll_sync', !splitScrollSync)}
                  className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer"
                  style={{
                    borderColor: splitScrollSync ? theme.accent : theme.border,
                    color: splitScrollSync ? theme.accent : theme.muted,
                    background: splitScrollSync ? theme.accentSoft : 'transparent',
                  }}
                  title="Synchroniser le défilement Éditeur ↔ Aperçu en mode Split"
                >
                  Sync scroll
                </button>
              )}
              {editorMeta.foldableCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFoldAllSignal((n) => n + 1)}
                  className="px-1.5 py-0.5 rounded border text-[10.5px] cursor-pointer hover:opacity-85"
                  style={{ borderColor: theme.border, color: theme.text }}
                  title="Replier ou déplier toutes les sections H1–H3 et blocs (Mermaid, Algo, Code)"
                >
                  {editorMeta.foldedCount > 0 ? 'Déplier tout' : 'Plier tout'}
                </button>
              )}
              <span className="hidden sm:inline font-mono text-[10px] opacity-75 px-1">UTF-8 · LF</span>
            </>
          )}
          {(() => {
            void pageStyleRev;
            const pDir = activeNote
              ? resolveEffectiveNotePageDirective(activeNote.id, draftContent)
              : {};
            const activeFontPx = pDir.size ?? snapshot.config.font_size_px;
            const applyFontDelta = async (delta: number) => {
              const next = Math.max(11, Math.min(28, activeFontPx + delta));
              if (activeNote) {
                saveNotePageStyle(activeNote.id, { size: next });
              }
              setSnapshot((prev) =>
                prev ? { ...prev, config: { ...prev.config, font_size_px: next } } : prev,
              );
              await notesApi.saveConfig({ ...snapshot.config, font_size_px: next });
              await refreshWorkspace();
            };
            return (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void applyFontDelta(-1)}
                  className="px-1.5 py-0.5 rounded border hover:opacity-80 cursor-pointer"
                  style={{ borderColor: theme.border }}
                  title="Réduire la taille du texte"
                >
                  A−
                </button>
                <span data-status-font-size="1">{activeFontPx}px</span>
                <button
                  type="button"
                  onClick={() => void applyFontDelta(1)}
                  className="px-1.5 py-0.5 rounded border hover:opacity-80 cursor-pointer"
                  style={{ borderColor: theme.border }}
                  title="Agrandir la taille du texte"
                >
                  A+
                </button>
              </div>
            );
          })()}
        </div>
      </footer>

      {/* WikiLink Rename Prompt Banner */}
      {pendingWikiRename && (
        <div
          data-wikilink-rename-banner="1"
          className="fixed bottom-16 right-5 z-50 px-3.5 py-2.5 rounded-xl border shadow-2xl text-xs flex items-center gap-3 max-w-md"
          style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.text }}
        >
          <span className="flex-1 min-w-0">
            <strong>{pendingWikiRename.noteIds.length} note(s)</strong> pointent vers{' '}
            <code>[[{pendingWikiRename.oldTitle}]]</code>.
          </span>
          <button
            type="button"
            onClick={() => void handleConfirmWikiLinkRename()}
            className="px-2.5 py-1 rounded-lg text-white font-semibold cursor-pointer shrink-0"
            style={{ background: theme.accent }}
          >
            Mettre à jour → [[{pendingWikiRename.newTitle}]]
          </button>
          <button
            type="button"
            onClick={() => setPendingWikiRename(null)}
            className="p-1 rounded hover:bg-white/10 cursor-pointer opacity-70"
            title="Ignorer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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
      <React.Suspense fallback={null}>
        {showSettings && (
          <NotesSettingsModal
            config={snapshot.config}
            externalMdMode={Boolean(snapshot.external_md_mode)}
            onSave={async (cfg: NotesStudioConfig) => {
              if (activeNote && cfg.font_size_px !== snapshot.config.font_size_px) {
                saveNotePageStyle(activeNote.id, { size: cfg.font_size_px });
              }
              await notesApi.saveConfig(cfg);
              await refreshWorkspace();
              notify('Préférences Notes Pro enregistrées.');
            }}
            onOpenVaultSync={() => {
              setShowSettings(false);
              setVaultSyncTab('vault');
            }}
            onBackupZip={() => {
              setShowSettings(false);
              setBackupZipPassword('');
              setShowBackupZipModal(true);
            }}
            onOpenMaintenance={() => {
              setShowSettings(false);
              setShowMaintenanceModal(true);
            }}
            onCheckUpdates={() => {
              void runGithubUpdateCheck(true);
            }}
            onClose={() => setShowSettings(false)}
          />
        )}

        {showUpdateModal && (
          <NotesUpdateModal
            theme={theme}
            updateInfo={updateInfo}
            checking={checkingUpdate}
            onRecheck={() => runGithubUpdateCheck(true)}
            onIgnoreVersion={(ver) => {
              try {
                window.localStorage.setItem('notebook.ignoredUpdateVersion', ver);
              } catch {
                // ignore
              }
              notify(`Notification ignorée pour v${ver}.`);
            }}
            onNotify={notify}
            onClose={() => setShowUpdateModal(false)}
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
              await notesApi.copyText(`notebook://note/${activeNote.id}`);
              notify('Lien direct copié dans le presse-papiers !');
            }}
            onExportWikiBook={async (tagFilter, format) => {
              try {
                const out = await exportWikiBookWithVectors({ notes: snapshot.notes, tagFilter, format });
                notify(`Livre Wiki (${format}) enregistré : ${out}`);
              } catch (e) {
                if (!String(e).includes('annulé')) notify(String(e));
              }
            }}
            onExport={async (fmt) => {
              try {
                const res = await exportNoteWithVectors({
                  note: activeNote,
                  draftContent,
                  format: fmt,
                  themeId: snapshot.config.theme,
                });
                notify(res.message);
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
              const curFolder = snapshot.folders?.find((f) => f.id === (activeNote?.folder_id ?? activeFolderId))?.name ?? 'Racine';
              const expanded = applyTemplateVariables(tpl.content, { folderName: curFolder, title: tpl.name });
              const created = await notesApi.create({ title: '', content: expanded, folder_id: activeFolderId ?? undefined });
              await refreshWorkspace();
              await refreshFilteredList(searchQuery, section, activeTag);
              await selectNote(created);
              notify(`Note créée depuis « ${tpl.name} ».`);
            }}
            onInsertTemplateIntoCurrent={(tpl) => {
              if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
              const curFolder = snapshot.folders?.find((f) => f.id === activeNote.folder_id)?.name ?? 'Racine';
              const expanded = applyTemplateVariables(tpl.content, { folderName: curFolder, title: draftTitle });
              const next = `${draftContent}\n${expanded}`;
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
              notesApi.sendDesktopNotification('Note-Book', msg).catch(() => { });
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

        {showPageStyleModal && (
          <React.Suspense fallback={null}>
            {(() => {
              void pageStyleRev;
              const pDir = resolveEffectiveNotePageDirective(activeNote?.id, draftContent);
              return (
                <PageStylePickerModal
                  theme={theme}
                  currentMode={pDir.mode ?? snapshot.config.page_layout_mode ?? 'continuous'}
                  currentFormat={(pDir.format ?? snapshot.config.page_format ?? 'a4_portrait') as PageFormatId}
                  currentTemplate={(pDir.template ?? snapshot.config.paper_template ?? 'blank') as PaperTemplateId}
                  currentTint={(pDir.tint ?? snapshot.config.paper_tint ?? 'theme') as PaperTintId}
                  currentFont={pDir.font ?? snapshot.config.font_body}
                  currentSize={pDir.size ?? snapshot.config.font_size_px}
                  currentCover={pDir.cover ?? 'none'}
                  currentCoverSub={pDir.coverSub ?? ''}
                  hasActiveNote={Boolean(activeNote)}
                  onApplyToActiveNote={(nextStyle) => {
                    if (!activeNote) return;
                    saveNotePageStyle(activeNote.id, nextStyle);
                    const cleaned = stripNotePageDirective(draftContent);
                    if (cleaned !== draftContent && !activeNote.is_read_only && (!activeNote.is_locked || unlockedPlaintext[activeNote.id])) {
                      setDraftContent(cleaned);
                      scheduleDraftSave(draftTitle, cleaned);
                    }
                    notify(`Mise en page appliquée : ${nextStyle.mode === 'paged' ? 'Mode Pages' : 'Continu'} · ${getPaperTemplateSpec(nextStyle.template).label} ✓`);
                  }}
                  onSaveAsDefault={async (nextStyle) => {
                    if (activeNote) {
                      saveNotePageStyle(activeNote.id, nextStyle);
                    }
                    await notesApi.saveConfig({
                      ...snapshot.config,
                      page_layout_mode: nextStyle.mode,
                      page_format: nextStyle.format,
                      paper_template: nextStyle.template,
                      paper_tint: nextStyle.tint,
                      font_body: nextStyle.font ? resolveBodyFontValue(nextStyle.font) : snapshot.config.font_body,
                      font_size_px: nextStyle.size ?? snapshot.config.font_size_px,
                    });
                    await refreshWorkspace();
                    notify('Type de page et police par défaut enregistrés ✓');
                  }}
                  onInsertPageBreak={() => {
                    if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
                    const trimmed = draftContent.replace(/\n+$/, '');
                    const next = trimmed ? `${trimmed}\n\n<!-- pagebreak -->\n\n` : '<!-- pagebreak -->\n\n';
                    setDraftContent(next);
                    scheduleDraftSave(draftTitle, next);
                    notify('Saut de page inséré ✓');
                  }}
                  onOpenInkNotebook={() => setShowInkNotebookModal(true)}
                  onClose={() => setShowPageStyleModal(false)}
                />
              );
            })()}
          </React.Suspense>
        )}

        {showInkNotebookModal && (
          <React.Suspense fallback={null}>
            {(() => {
              const pDir = parseNotePageDirective(draftContent);
              return (
                <InkNotebookModal
                  theme={theme}
                  activeNoteWritable={Boolean(
                    activeNote && !activeNote.is_read_only && (!activeNote.is_locked || unlockedPlaintext[activeNote.id]),
                  )}
                  initialFormat={(pDir.format ?? snapshot.config.page_format ?? 'a4_portrait') as PageFormatId}
                  initialTemplate={(pDir.template ?? snapshot.config.paper_template ?? 'seyes') as PaperTemplateId}
                  initialTint={(pDir.tint ?? snapshot.config.paper_tint ?? 'cream') as PaperTintId}
                  onSavePagesToNote={async (pages) => {
                    if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) return;
                    const snippets: string[] = [];
                    for (const pg of pages) {
                      const res = await notesApi.addAttachmentDataUrl(activeNote.id, pg.name, pg.dataUrl, null, false);
                      setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: pg.dataUrl }));
                      snippets.push(`![${pg.name}](attachment:${res.attachment.id})`);
                    }
                    const trimmed = draftContent.replace(/\n+$/, '');
                    const joined = snippets.join('\n\n<!-- pagebreak -->\n\n');
                    const next = trimmed ? `${trimmed}\n\n<!-- pagebreak -->\n\n${joined}\n` : `${joined}\n`;
                    setDraftContent(next);
                    scheduleDraftSave(draftTitle, next);
                    await refreshWorkspace();
                    notify(`${pages.length} page(s) manuscrites insérée(s) dans la note ✓`);
                  }}
                  onClose={() => setShowInkNotebookModal(false)}
                />
              );
            })()}
          </React.Suspense>
        )}

        {showCanvasModal && (
          <InfiniteCanvasModal
            notes={snapshot.notes}
            canvases={canvasDocs}
            theme={theme}
            hasActiveNote={Boolean(activeNote)}
            onSaveCanvases={async (nextCanvases) => {
              await notesApi.saveCanvases(nextCanvases);
              await refreshWorkspace();
            }}
            onUpdateNoteContent={async (n, nextContent) => {
              await notesApi.save({ id: n.id, title: n.title, content: nextContent });
              if (activeNote?.id === n.id) setDraftContent(nextContent);
              await refreshWorkspace();
            }}
            onInsertMarkdownIntoNote={(md) => {
              handleInsertMarkdownFromDoc(md);
            }}
            onInsertImageIntoNote={async (capName, dataUrl) => {
              await handleSendCaptureToNoteFromDoc(capName, dataUrl, `### Canvas : ${capName.replace(/\.png$/, '')}`);
              setShowCanvasModal(false);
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
            onSelectExternalDoc={(hit) => {
              const pg = Math.max(1, hit.page_or_section || 1);
              setDocJumpPages((prev) => ({ ...prev, [hit.path]: pg }));
              openExternalDoc(
                {
                  name: hit.name,
                  path: hit.path,
                  ext: hit.ext,
                  kind: hit.kind,
                  size_bytes: 0,
                },
                Boolean(activeNote),
              );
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
            onSaveRecordedAudio={async (filename, wavDataUrl) => {
              if (activeNote.is_read_only || activeNote.is_locked) return null;
              const res = await notesApi.addAttachmentDataUrl(activeNote.id, filename, wavDataUrl, null, true);
              setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: wavDataUrl }));
              await refreshWorkspace();
              return res.attachment.id;
            }}
            onInsertTranscript={(md) => {
              if (activeNote.is_read_only || activeNote.is_locked) return;
              const trimmed = draftContent.replace(/\n+$/, '');
              const next = trimmed ? `${trimmed}\n\n${md}\n` : `${md}\n`;
              setDraftContent(next);
              scheduleDraftSave(draftTitle, next);
              notify('Mémo vocal & marqueurs insérés ✓');
            }}
            onClose={() => setShowVoiceMemoModal(false)}
          />
        )}

        {showFlashcardsModal && (
          <NoteFlashcardsModal
            notes={snapshot.notes.map((n) => (n.id === selectedId ? { ...n, content: draftContent } : n))}
            folders={snapshot.folders ?? []}
            activeNoteId={selectedId}
            attachmentUrls={attachmentUrls}
            theme={theme}
            onInsertSampleCard={(md) => {
              if (!activeNote || activeNote.is_read_only || activeNote.is_locked) return;
              const next = `${draftContent.replace(/\n+$/, '')}\n\n${md}\n`;
              setDraftContent(next);
              scheduleDraftSave(draftTitle, next);
              notify('Contenu ajouté à la note active.');
            }}
            onClose={() => setShowFlashcardsModal(false)}
          />
        )}

        {showMedicalStudioModal && (
          <React.Suspense fallback={null}>
            <MedicalStudioModal
              activeNoteWritable={Boolean(
                activeNote && !activeNote.is_read_only && (!activeNote.is_locked || unlockedPlaintext[activeNote.id]),
              )}
              theme={theme}
              onInsertMarkdown={(md) => {
                if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) {
                  notify('Ouvrez ou déverrouillez d’abord une note modifiable.');
                  return;
                }
                const sep = draftContent.endsWith('\n\n') ? '' : draftContent.endsWith('\n') ? '\n' : '\n\n';
                const next = `${draftContent}${sep}${md.trim()}\n`;
                setDraftContent(next);
                scheduleDraftSave(draftTitle, next);
                notify('Données médicales insérées dans la note ✓');
              }}
              onOpenOcclusion={() => {
                setOcclusionInitialImage(null);
                setShowImageOcclusionModal(true);
              }}
              onClose={() => setShowMedicalStudioModal(false)}
            />
          </React.Suspense>
        )}

        {showImageOcclusionModal && (
          <React.Suspense fallback={null}>
            <ImageOcclusionModal
              key={occlusionEditState ? `occ-edit-${occlusionEditState.lineIndex}` : 'occ-new'}
              activeNote={activeNote}
              initialImage={occlusionInitialImage}
              initialEdit={occlusionEditState}
              theme={theme}
              onUpdateOcclusionBlock={(lineIdx, nextBody) => {
                if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) return;
                const next = updateFencedCodeBlockAtLine(draftContent, lineIdx, nextBody);
                if (next !== draftContent) {
                  setDraftContent(next);
                  scheduleDraftSave(draftTitle, next);
                  notify('Caches Image Occlusion mis à jour ✓');
                }
              }}
              onInsertOcclusionBlock={async (filename, dataUrl, occMd) => {
                if (!activeNote || activeNote.is_read_only || (activeNote.is_locked && !unlockedPlaintext[activeNote.id])) {
                  notify('Ouvrez ou déverrouillez d’abord une note modifiable.');
                  return;
                }
                let finalMd = occMd;
                if (dataUrl) {
                  const res = await notesApi.addAttachmentDataUrl(activeNote.id, filename, dataUrl, null, true);
                  setAttachmentUrls((prev) => ({ ...prev, [res.attachment.id]: dataUrl }));
                  finalMd = occMd.replace('__ATT_SRC__', `attachment:${res.attachment.id}`);
                }
                const sep = draftContent.endsWith('\n\n') ? '' : draftContent.endsWith('\n') ? '\n' : '\n\n';
                const next = `${draftContent}${sep}${finalMd.trim()}\n`;
                setDraftContent(next);
                scheduleDraftSave(draftTitle, next);
                await refreshWorkspace();
                notify('Image Occlusion & cartes SM-2 ajoutées à la note ✓');
              }}
              onClose={() => {
                setShowImageOcclusionModal(false);
                setOcclusionInitialImage(null);
                setOcclusionEditState(null);
              }}
            />
          </React.Suspense>
        )}

        {audioPlayerState && (
          <div
            data-audio-timestamp-player="1"
            className="fixed bottom-9 right-5 z-40 rounded-xl border shadow-2xl p-2.5 flex items-center gap-2.5 text-xs"
            style={{ background: theme.cardBg, borderColor: theme.accent, color: theme.text }}
          >
            <div className="max-w-[180px] truncate font-semibold" style={{ color: theme.heading }}>
              {audioPlayerState.label}
            </div>
            <audio
              ref={audioElemRef}
              src={audioPlayerState.url}
              controls
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (audioPlayerState.startSec > 0) {
                  el.currentTime = audioPlayerState.startSec;
                  void el.play().catch(() => { });
                }
              }}
              className="h-8 max-w-[230px]"
            />
            <button
              type="button"
              onClick={() => setAudioPlayerState(null)}
              className="p-1 rounded hover:opacity-75 cursor-pointer"
              title="Fermer le lecteur"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showAudioReaderModal && activeNote && (
          <NoteAudioReaderModal
            title={draftTitle}
            content={draftContent}
            theme={theme}
            onClose={() => setShowAudioReaderModal(false)}
          />
        )}

        {showLessonsModal && (
          <React.Suspense fallback={null}>
            <MathLessonsModal
              theme={theme}
              config={snapshot.config}
              allNotes={snapshot.notes}
              attachmentUrls={attachmentUrls}
              hasActiveNote={Boolean(activeNote)}
              onImportSingleLesson={async (lesson) => {
                await flushPendingSave();
                const { folder, created } = await importSingleMathLessonToFolder({
                  lesson,
                  folders: snapshot.folders ?? [],
                });
                await refreshWorkspace();
                await refreshFilteredList(searchQuery, section, activeTag);
                await selectNote(created);
                setShowLessonsModal(false);
                notify(`Leçon « ${lesson.shortTitle} » ajoutée dans « ${folder.name} » ✓`);
              }}
              onImportAllLessonsFolder={async () => {
                await flushPendingSave();
                const lastCreated = await importAllMathLessonsToFolder({
                  folders: snapshot.folders ?? [],
                  existingNotes: snapshot.notes,
                });
                await refreshWorkspace();
                await refreshFilteredList(searchQuery, section, activeTag);
                if (lastCreated) await selectNote(lastCreated);
                setShowLessonsModal(false);
                notify(`Les ${MATH_LESSONS_CATALOG.length} leçons complètes ont été importées dans « 📚 Leçons Maths » ✓`);
              }}
              onInsertSnippetIntoNote={(md) => handleInsertMarkdownFromDoc(md)}
              onOpenOriginalPdf={async (lesson) => {
                const mountedHit = mountedFiles.find(
                  (f) =>
                    f.name.toLowerCase() === lesson.pdfFilename.toLowerCase() ||
                    f.name.toLowerCase() === lesson.pdfDecomposedFilename.toLowerCase(),
                );
                if (mountedHit) {
                  setShowLessonsModal(false);
                  openExternalDoc(mountedHit, Boolean(activeNote));
                  return;
                }
                const candidates = [
                  `c:\\layeflowRUST\\note-book\\${lesson.pdfDecomposedFilename}`,
                  `c:\\layeflowRUST\\note-book\\${lesson.pdfFilename}`,
                ];
                for (const cand of candidates) {
                  try {
                    await notesApi.readExternalDoc(cand);
                    setShowLessonsModal(false);
                    openExternalDoc(
                      { name: lesson.pdfFilename, path: cand, ext: 'pdf', kind: 'pdf', size_bytes: 0 },
                      Boolean(activeNote),
                    );
                    return;
                  } catch {
                    // try next candidate
                  }
                }
                notify(`Montez ou sélectionnez le fichier « ${lesson.pdfFilename} » depuis l’explorateur de fichiers.`);
                try {
                  const picked = await notesApi.mountExternalFiles(null);
                  setMountedFiles(picked);
                  const latest = picked.find(
                    (f) =>
                      f.name.toLowerCase().includes(lesson.pdfFilename.toLowerCase().slice(0, 8)),
                  );
                  if (latest) {
                    setShowLessonsModal(false);
                    openExternalDoc(latest, Boolean(activeNote));
                  }
                } catch {
                  // user cancelled
                }
              }}
              onOpenInCas={(casMode) => setLessonCasMode(casMode)}
              onClose={() => setShowLessonsModal(false)}
            />
          </React.Suspense>
        )}

        {showDevopsLessonsModal && (
          <React.Suspense fallback={null}>
            <DevopsLessonsModal
              theme={theme}
              config={snapshot.config}
              allNotes={snapshot.notes}
              attachmentUrls={attachmentUrls}
              hasActiveNote={Boolean(activeNote)}
              onImportSingleLesson={async (lesson) => {
                await flushPendingSave();
                const { folder, created } = await importSingleDevopsLessonToFolder({
                  lesson,
                  folders: snapshot.folders ?? [],
                });
                await refreshWorkspace();
                await refreshFilteredList(searchQuery, section, activeTag);
                await selectNote(created);
                setShowDevopsLessonsModal(false);
                notify(`Cours « ${lesson.shortTitle} » importé dans « ${folder.name} » ✓`);
              }}
              onImportAllLessonsFolder={async () => {
                await flushPendingSave();
                const lastCreated = await importAllDevopsLessonsToFolder({
                  folders: snapshot.folders ?? [],
                  existingNotes: snapshot.notes,
                });
                await refreshWorkspace();
                await refreshFilteredList(searchQuery, section, activeTag);
                if (lastCreated) await selectNote(lastCreated);
                setShowDevopsLessonsModal(false);
                notify(`Les ${DEVOPS_LESSONS_CATALOG.length} cours Docker & CI/CD ont été importés dans « 🐳 Cours Docker & CI/CD » ✓`);
              }}
              onInsertSnippetIntoNote={(md) => handleInsertMarkdownFromDoc(md)}
              onClose={() => setShowDevopsLessonsModal(false)}
            />
          </React.Suspense>
        )}

        {showAlgoModal && (
          <div
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAlgoModal(false);
            }}
          >
            <div
              className="w-full max-w-[96vw] h-[92vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
              style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
            >
              <React.Suspense
                fallback={
                  <div className="p-8 text-center text-xs" style={{ color: theme.muted }}>
                    Chargement du Labo Algorithmes…
                  </div>
                }
              >
                <AlgoStudioView
                  theme={theme}
                  onClose={() => setShowAlgoModal(false)}
                  onInsertedToNote={() => setShowAlgoModal(false)}
                />
              </React.Suspense>
            </div>
          </div>
        )}

        {lessonCasMode && (
          <React.Suspense fallback={null}>
            <MathFormulaBuilderModal
              theme={theme}
              initialMode="science"
              initialScienceTool="calculus"
              initialCalcMode={lessonCasMode}
              onInsert={(md) => handleInsertMarkdownFromDoc(md)}
              onClose={() => setLessonCasMode(null)}
            />
          </React.Suspense>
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
      </React.Suspense>
    </div>
  );
};

export default NotesStudioView;

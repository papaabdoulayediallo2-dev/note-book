import React, { useMemo, useState } from 'react';
import {
  Container,
  FolderPlus,
  GitBranch,
  Plus,
  Search,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import type { NoteRecord, NotesStudioConfig } from '../types';
import {
  DEVOPS_LESSONS_CATALOG,
  type DevopsLessonEntry,
} from '../utils/devopsLessonsCatalog';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { NoteMarkdownRenderer } from './NoteMarkdownRenderer';

interface DevopsLessonsModalProps {
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  allNotes: NoteRecord[];
  attachmentUrls: Record<string, string>;
  hasActiveNote: boolean;
  onImportSingleLesson: (lesson: DevopsLessonEntry) => Promise<void>;
  onImportAllLessonsFolder: () => Promise<void>;
  onInsertSnippetIntoNote: (md: string) => void;
  onClose: () => void;
}

export const DevopsLessonsModal: React.FC<DevopsLessonsModalProps> = ({
  theme,
  config,
  allNotes,
  attachmentUrls,
  hasActiveNote,
  onImportSingleLesson,
  onImportAllLessonsFolder,
  onInsertSnippetIntoNote,
  onClose,
}) => {
  const [trackFilter, setTrackFilter] = useState<'all' | 'docker' | 'cicd'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(DEVOPS_LESSONS_CATALOG[0].id);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEVOPS_LESSONS_CATALOG.filter((l) => {
      if (trackFilter !== 'all' && l.track !== trackFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.tags.some((t) => t.toLowerCase().includes(q)) ||
        l.markdown.toLowerCase().includes(q)
      );
    });
  }, [trackFilter, query]);

  const active = useMemo(
    () =>
      DEVOPS_LESSONS_CATALOG.find((l) => l.id === selectedId) ??
      filtered[0] ??
      DEVOPS_LESSONS_CATALOG[0],
    [selectedId, filtered],
  );

  const previewNote: NoteRecord = useMemo(
    () => ({
      id: active.id,
      title: active.title,
      content: active.markdown,
      tags: active.tags,
      is_pinned: false,
      is_archived: false,
      is_trashed: false,
      is_read_only: true,
      is_journal: false,
      direction: 'ltr',
      view_mode: 'reading',
      is_locked: false,
      created_at: '',
      updated_at: '',
      attachments: [],
      link_previews: [],
      word_count: 0,
      char_count: 0,
      reading_minutes: 0,
      todo_total: 0,
      todo_done: 0,
    }),
    [active],
  );

  const noop = () => {};
  const dockerCount = DEVOPS_LESSONS_CATALOG.filter((l) => l.track === 'docker').length;
  const cicdCount = DEVOPS_LESSONS_CATALOG.filter((l) => l.track === 'cicd').length;

  return (
    <div
      data-devops-lessons-modal="1"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-6xl h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <Terminal className="w-4 h-4" style={{ color: theme.accent }} />
            <span>
              Formation Complète Docker &amp; CI/CD ({DEVOPS_LESSONS_CATALOG.length} modules exhaustifs)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              data-devops-import-all-btn="1"
              onClick={async () => {
                setBusy(true);
                try {
                  await onImportAllLessonsFolder();
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50"
              style={{ background: theme.accent }}
              title="Créer un dossier « 🐳 Leçons Docker & CI/CD » contenant les 12 cours complets dans vos Notes"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Tout mettre dans un dossier Cours ({DEVOPS_LESSONS_CATALOG.length})
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Modules Sidebar */}
          <aside
            className="w-80 shrink-0 border-r flex flex-col min-h-0"
            style={{ background: theme.sidebarBg, borderColor: theme.border }}
          >
            <div className="p-2.5 border-b space-y-2" style={{ borderColor: theme.border }}>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'all', label: `Tous (${DEVOPS_LESSONS_CATALOG.length})` },
                    { id: 'docker', label: `Docker (${dockerCount})` },
                    { id: 'cicd', label: `CI/CD (${cicdCount})` },
                  ] as const
                ).map((tab) => {
                  const isActive = trackFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTrackFilter(tab.id)}
                      className="px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer"
                      style={{
                        background: isActive ? theme.accentSoft : theme.cardBg,
                        borderColor: isActive ? theme.accent : theme.border,
                        color: isActive ? theme.accent : theme.muted,
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <Search className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher commande, flag, YAML, Dockerfile..."
                  className="bg-transparent outline-none w-full"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
              {filtered.map((lesson) => {
                const isSelected = lesson.id === active.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    data-devops-lesson-item={lesson.id}
                    onClick={() => setSelectedId(lesson.id)}
                    className="w-full text-left p-2.5 rounded-xl border space-y-1 transition-colors cursor-pointer"
                    style={{
                      background: isSelected ? theme.accentSoft : theme.cardBg,
                      borderColor: isSelected ? theme.accent : theme.border,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase"
                        style={{ color: theme.accent }}
                      >
                        {lesson.track === 'docker' ? (
                          <Container className="w-3 h-3" />
                        ) : (
                          <GitBranch className="w-3 h-3" />
                        )}
                        {lesson.track === 'docker' ? 'Docker' : 'Git & CI/CD'}
                      </span>
                      <span
                        className="text-[9.5px] px-1.5 py-0.5 rounded-full border"
                        style={{ borderColor: theme.border, color: theme.muted }}
                      >
                        {lesson.level}
                      </span>
                    </div>
                    <div className="font-bold text-[12px] leading-snug" style={{ color: theme.heading }}>
                      {lesson.shortTitle}
                    </div>
                    <div className="text-[10.5px] opacity-75 line-clamp-2">{lesson.summary}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Lesson Content */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0">
            <div
              className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
              style={{ borderColor: theme.border, background: theme.cardBg }}
            >
              <div className="min-w-0">
                <div className="font-bold text-sm truncate" style={{ color: theme.heading }}>
                  {active.title}
                </div>
                <div className="text-[10.5px] truncate" style={{ color: theme.muted }}>
                  Niveau : {active.level} · {active.tags.map((t) => `#${t}`).join(' ')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onImportSingleLesson(active);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer hover:opacity-85 disabled:opacity-50"
                  style={{ borderColor: theme.border, background: theme.appBg }}
                >
                  <Plus className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                  Importer en Note éditable
                </button>
                {hasActiveNote && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSnippetIntoNote(active.markdown);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white font-semibold cursor-pointer hover:opacity-90"
                    style={{ background: theme.accent }}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Insérer dans la note ouverte
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5" style={{ background: theme.editorBg }}>
              <NoteMarkdownRenderer
                note={previewNote}
                content={active.markdown}
                allNotes={allNotes}
                theme={theme}
                config={{ ...config, page_layout_mode: 'continuous' }}
                attachmentUrls={attachmentUrls}
                onToggleTask={noop}
                onClickWikiLink={noop}
                onClickTag={noop}
                onCopyCode={(code) => {
                  void navigator.clipboard?.writeText(code);
                }}
                onLoadAttachmentPreview={noop}
                onOpenAttachmentOs={noop}
                onRunOcr={noop}
                onRemoveAttachment={noop}
                onCropAttachment={noop}
                onEditSketch={noop}
                onRequestUnlock={noop}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

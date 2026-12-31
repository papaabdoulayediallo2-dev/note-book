import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  FileText,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { NoteRecord, NotesStudioConfig } from '../types';
import { MATH_LESSONS_CATALOG, type MathLessonEntry } from '../utils/mathLessonsCatalog';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { NoteMarkdownRenderer } from './NoteMarkdownRenderer';

interface MathLessonsModalProps {
  theme: NotesThemePreset;
  config: NotesStudioConfig;
  allNotes: NoteRecord[];
  attachmentUrls: Record<string, string>;
  hasActiveNote: boolean;
  onImportSingleLesson: (lesson: MathLessonEntry) => Promise<void>;
  onImportAllLessonsFolder: () => Promise<void>;
  onInsertSnippetIntoNote: (md: string) => void;
  onOpenOriginalPdf: (lesson: MathLessonEntry) => Promise<void>;
  onOpenInCas: (casMode: MathLessonEntry['casMode']) => void;
  onClose: () => void;
}

export const MathLessonsModal: React.FC<MathLessonsModalProps> = ({
  theme,
  config,
  allNotes,
  attachmentUrls,
  hasActiveNote,
  onImportSingleLesson,
  onImportAllLessonsFolder,
  onInsertSnippetIntoNote,
  onOpenOriginalPdf,
  onOpenInCas,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(MATH_LESSONS_CATALOG[0].id);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MATH_LESSONS_CATALOG;
    return MATH_LESSONS_CATALOG.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [query]);

  const active = useMemo(
    () => MATH_LESSONS_CATALOG.find((l) => l.id === selectedId) ?? filtered[0] ?? MATH_LESSONS_CATALOG[0],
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

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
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
            <BookOpen className="w-4 h-4" style={{ color: theme.accent }} />
            <span>Leçons &amp; Fiches Maths du Programme ({MATH_LESSONS_CATALOG.length} chapitres)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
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
              title="Créer un dossier « Leçons Maths » contenant les 5 cours éditables dans vos Notes"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Tout mettre dans un dossier Leçons
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Chapters Sidebar */}
          <aside
            className="w-72 shrink-0 border-r flex flex-col min-h-0"
            style={{ background: theme.sidebarBg, borderColor: theme.border }}
          >
            <div className="p-2.5 border-b" style={{ borderColor: theme.border }}>
              <div
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <Search className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher complexe, suite, ln..."
                  className="bg-transparent outline-none w-full"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
              {filtered.map((lesson, idx) => {
                const isSelected = lesson.id === active.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedId(lesson.id)}
                    className="w-full text-left p-2.5 rounded-xl border space-y-1 transition-colors cursor-pointer"
                    style={{
                      background: isSelected ? theme.accentSoft : theme.cardBg,
                      borderColor: isSelected ? theme.accent : theme.border,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono uppercase opacity-70">Chapitre {idx + 1}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-mono" style={{ background: theme.appBg, color: theme.accent }}>
                        {lesson.pdfFilename.replace(/\.pdf$/i, '').slice(0, 18)}
                      </span>
                    </div>
                    <div className="font-bold text-xs leading-snug" style={{ color: isSelected ? theme.accent : theme.heading }}>
                      {lesson.shortTitle}
                    </div>
                    <div className="text-[11px] opacity-75 line-clamp-2">{lesson.summary}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Rendered Lesson Area */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden" style={{ background: theme.editorBg }}>
            {/* Action Ribbon */}
            <div
              className="px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {active.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-full text-[10.5px] font-mono border"
                    style={{ borderColor: theme.border, background: theme.cardBg, color: theme.accent }}
                  >
                    #{t}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInCas(active.casMode);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer hover:opacity-90"
                  style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
                >
                  <Calculator className="w-3.5 h-3.5" /> Calculatrice CAS associée
                </button>

                <button
                  type="button"
                  onClick={() => { void onOpenOriginalPdf(active); }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-90"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                  title={`Ouvrir ${active.pdfFilename} dans le lecteur PDF intégré`}
                >
                  <FileText className="w-3.5 h-3.5 text-rose-400" /> Ouvrir PDF original
                </button>

                {hasActiveNote && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSnippetIntoNote(active.markdown);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-90"
                    style={{ borderColor: theme.border, background: theme.cardBg }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Insérer dans la note active
                  </button>
                )}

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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-white font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50"
                  style={{ background: theme.accent }}
                >
                  <Sparkles className="w-3.5 h-3.5" /> Créer une note de cours
                </button>
              </div>
            </div>

            {/* Full Interactive Lesson Preview */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <div className="max-w-3xl mx-auto">
                <NoteMarkdownRenderer
                  note={previewNote}
                  content={active.markdown}
                  allNotes={allNotes}
                  theme={theme}
                  config={config}
                  attachmentUrls={attachmentUrls}
                  onToggleTask={noop}
                  onClickWikiLink={noop}
                  onClickTag={noop}
                  onCopyCode={(code) => {
                    void navigator.clipboard?.writeText(code).catch(() => {});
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
    </div>
  );
};

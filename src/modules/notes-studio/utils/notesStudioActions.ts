import { notesApi } from '../api';
import { preRenderMermaidSvgs } from '../components/MathMermaidRenderer';
import type { NoteFolder, NoteRecord, NotesStudioConfig } from '../types';
import { renderNoteToJpgDataUrl } from '../utils/jpgExporter';
import { MATH_LESSONS_CATALOG, type MathLessonEntry } from '../utils/mathLessonsCatalog';
import { DEVOPS_LESSONS_CATALOG, type DevopsLessonEntry } from '../utils/devopsLessonsCatalog';

export async function exportWikiBookWithVectors(params: {
  notes: NoteRecord[];
  tagFilter: string | null;
  format: 'html_book' | 'pdf_book';
}): Promise<string> {
  const normTag = params.tagFilter?.trim().toLowerCase() || null;
  const targetTexts = params.notes
    .filter((n) => !n.is_trashed && !n.is_locked)
    .filter(
      (n) =>
        !normTag ||
        n.tags.some((t) => t === normTag || t.startsWith(`${normTag}/`)),
    )
    .map((n) => n.content);
  const mermaidSvgs = {
    ...(await preRenderMermaidSvgs(targetTexts)),
    ...(await import('../components/ScienceRenderers')).preRenderScienceSvgs(targetTexts),
  };
  return notesApi.exportWikiBook(
    params.tagFilter,
    params.format,
    null,
    Object.keys(mermaidSvgs).length > 0 ? mermaidSvgs : null,
  );
}

export async function exportNoteWithVectors(params: {
  note: NoteRecord;
  draftContent: string;
  format: string;
  themeId: NotesStudioConfig['theme'];
}): Promise<{ message: string }> {
  if (params.format === 'jpg') {
    const jpgUrl = await renderNoteToJpgDataUrl(params.note, params.draftContent, params.themeId);
    const saved = await notesApi.saveJpgExport(params.note.title, jpgUrl);
    return { message: `Export JPG réussi : ${saved}` };
  }
  const needsVectorSvgs = ['pdf', 'pdf_normal', 'pdf_interactive', 'html'].includes(params.format);
  const mermaidSvgs = needsVectorSvgs
    ? {
        ...(await preRenderMermaidSvgs([params.draftContent, params.note.content])),
        ...(await import('../components/ScienceRenderers')).preRenderScienceSvgs([
          params.draftContent,
          params.note.content,
        ]),
      }
    : {};
  const saved = await notesApi.exportFile(
    params.note.id,
    params.format,
    null,
    params.note.is_locked ? params.draftContent : null,
    Object.keys(mermaidSvgs).length > 0 ? mermaidSvgs : null,
  );
  return { message: `Export ${params.format.toUpperCase()} enregistré : ${saved}` };
}

export async function importSingleMathLessonToFolder(params: {
  lesson: MathLessonEntry;
  folders: NoteFolder[];
}): Promise<{ folder: NoteFolder; created: NoteRecord }> {
  const existingFolder = params.folders.find(
    (f) => f.name.toLowerCase().includes('leçons maths') || f.name.toLowerCase().includes('lecons maths'),
  );
  const folder = existingFolder ?? (await notesApi.createFolder({ name: '📚 Leçons Maths' }));
  const created = await notesApi.create({
    title: params.lesson.title,
    content: params.lesson.markdown,
    folder_id: folder.id,
  });
  return { folder, created };
}

export async function importAllMathLessonsToFolder(params: {
  folders: NoteFolder[];
  existingNotes: NoteRecord[];
}): Promise<NoteRecord | null> {
  const existingFolder = params.folders.find(
    (f) => f.name.toLowerCase().includes('leçons maths') || f.name.toLowerCase().includes('lecons maths'),
  );
  const folder = existingFolder ?? (await notesApi.createFolder({ name: '📚 Leçons Maths' }));
  let lastCreated: NoteRecord | null = null;
  for (const lesson of MATH_LESSONS_CATALOG) {
    const already = params.existingNotes.find(
      (n) => !n.is_trashed && n.folder_id === folder.id && n.title.trim() === lesson.title.trim(),
    );
    if (!already) {
      lastCreated = await notesApi.create({
        title: lesson.title,
        content: lesson.markdown,
        folder_id: folder.id,
      });
    }
  }
  return lastCreated;
}

export async function importSingleDevopsLessonToFolder(params: {
  lesson: DevopsLessonEntry;
  folders: NoteFolder[];
}): Promise<{ folder: NoteFolder; created: NoteRecord }> {
  const existingFolder = params.folders.find(
    (f) => f.name.toLowerCase().includes('docker') && f.name.toLowerCase().includes('ci/cd'),
  );
  const folder = existingFolder ?? (await notesApi.createFolder({ name: '🐳 Cours Docker & CI/CD' }));
  const created = await notesApi.create({
    title: params.lesson.title,
    content: params.lesson.markdown,
    folder_id: folder.id,
  });
  return { folder, created };
}

export async function importAllDevopsLessonsToFolder(params: {
  folders: NoteFolder[];
  existingNotes: NoteRecord[];
}): Promise<NoteRecord | null> {
  const existingFolder = params.folders.find(
    (f) => f.name.toLowerCase().includes('docker') && f.name.toLowerCase().includes('ci/cd'),
  );
  const folder = existingFolder ?? (await notesApi.createFolder({ name: '🐳 Cours Docker & CI/CD' }));
  let lastCreated: NoteRecord | null = null;
  for (const lesson of DEVOPS_LESSONS_CATALOG) {
    const already = params.existingNotes.find(
      (n) => !n.is_trashed && n.folder_id === folder.id && n.title.trim() === lesson.title.trim(),
    );
    if (!already) {
      lastCreated = await notesApi.create({
        title: lesson.title,
        content: lesson.markdown,
        folder_id: folder.id,
      });
    }
  }
  return lastCreated;
}

export type {
  BacklinkHit,
  CreateNoteInput,
  NoteAttachment,
  NoteAttachmentKind,
  NoteDirection,
  NoteLinkPreview,
  NoteRecord,
  NoteRevision,
  NoteTemplate,
  NotesAttachmentAdded,
  NotesOcrResult,
  NotesSearchQuery,
  NotesSidebarSection,
  NotesStudioConfig,
  NotesUnlockResult,
  NotesWorkspaceSnapshot,
  NoteViewMode,
  SaveNoteInput,
  SketchStroke,
  TagMeta,
} from './types';

export function loadNotesStudioView() {
  return import('./views/NotesStudioView');
}

export function loadNotesDetachedApp() {
  return import('./views/NotesDetachedApp').then((m) => ({
    default: m.NotesDetachedApp,
  }));
}

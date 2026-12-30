export type NoteAttachmentKind = 'image' | 'video' | 'pdf' | 'file' | 'sketch';

export interface NoteAttachment {
  id: string;
  name: string;
  kind: NoteAttachmentKind;
  mime: string;
  rel_path: string;
  size_bytes: number;
  width?: number | null;
  height?: number | null;
  ocr_text: string;
  sketch_strokes_json?: string | null;
  created_at: string;
}

export interface NoteRevision {
  id: string;
  title: string;
  content: string;
  label: string;
  created_at: string;
  word_count: number;
}

export interface NoteTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  content: string;
  is_builtin: boolean;
}

export interface NoteLinkPreview {
  url: string;
  title: string;
  description: string;
  domain: string;
  image_url?: string | null;
  fetched_at: string;
}

export type NoteDirection = 'auto' | 'ltr' | 'rtl';
export type NoteViewMode = 'direct' | 'split' | 'editor' | 'reading';

export interface NoteCommentReply {
  id: string;
  author: string;
  text: string;
  created_at: string;
}

export interface NoteComment {
  id: string;
  quote: string;
  author: string;
  text: string;
  resolved: boolean;
  created_at: string;
  replies: NoteCommentReply[];
}

export interface SyncedBlockRecord {
  id: string;
  title: string;
  content: string;
  updated_at: string;
}

export interface PageMetaInput {
  id: string;
  clear_parent?: boolean | null;
  parent_id?: string | null;
  icon?: string | null;
  cover_url?: string | null;
  cover_offset?: number | null;
  comments?: NoteComment[] | null;
}

export interface NoteFolder {
  id: string;
  name: string;
  parent_id?: string | null;
  icon: string;
  color: string;
  created_at: string;
}

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  tags: string[];
  aliases?: string[];
  parent_id?: string | null;
  folder_id?: string | null;
  icon?: string | null;
  cover_url?: string | null;
  cover_offset?: number | null;
  comments?: NoteComment[];
  is_pinned: boolean;
  is_archived: boolean;
  is_trashed: boolean;
  is_read_only: boolean;
  is_journal: boolean;
  journal_date?: string | null;
  direction: NoteDirection | string;
  view_mode: NoteViewMode | string;
  is_locked: boolean;
  cipher_b64?: string | null;
  nonce_b64?: string | null;
  salt_b64?: string | null;
  attachments: NoteAttachment[];
  link_previews: NoteLinkPreview[];
  word_count: number;
  char_count: number;
  reading_minutes: number;
  todo_total: number;
  todo_done: number;
  snapshots?: NoteRevision[];
  word_goal?: number | null;
  created_at: string;
  updated_at: string;
  trashed_at?: string | null;
}

export interface TagMeta {
  tag: string;
  icon: string;
  color: string;
  pinned: boolean;
}

export interface NotesStudioConfig {
  theme: 'bear_dark' | 'paper_light' | 'sepia' | 'nord' | 'oled_contrast' | string;
  font_body: string;
  font_heading: string;
  font_code: string;
  font_size_px: number;
  line_height: number;
  editor_width_px: number;
  paragraph_spacing_px: number;
  hide_markdown_in_reading: boolean;
  app_icon: string;
  sort_by: 'updated_desc' | 'created_desc' | 'title_asc' | string;
  auto_extract_tags: boolean;
  auto_lock_minutes?: number;
  git_sync_mirror?: boolean;
  bear_smart_hide?: boolean;
}

export interface NotesWorkspaceSnapshot {
  notes: NoteRecord[];
  folders?: NoteFolder[];
  tag_metas: Record<string, TagMeta>;
  templates?: NoteTemplate[];
  config: NotesStudioConfig;
  data_dir: string;
  notion_databases?: unknown[];
  synced_blocks?: Record<string, SyncedBlockRecord>;
  canvases?: unknown[];
}

export interface BacklinkHit {
  source_id: string;
  source_title: string;
  snippet: string;
}

export interface NotesUnlockResult {
  note: NoteRecord;
  plaintext: string;
}

export interface NotesOcrResult {
  note: NoteRecord;
  ocr_text: string;
}

export interface NotesAttachmentAdded {
  note: NoteRecord;
  attachment: NoteAttachment;
}

export type NotesSidebarSection =
  | 'all'
  | 'todo'
  | 'pinned'
  | 'journal'
  | 'untagged'
  | 'archive'
  | 'trash';

export interface CreateNoteInput {
  title?: string;
  content?: string;
  tags?: string[];
  is_journal?: boolean;
  journal_date?: string;
  direction?: string;
  view_mode?: string;
  parent_id?: string | null;
  folder_id?: string | null;
}

export interface SaveNoteInput {
  id: string;
  title: string;
  content: string;
  tags?: string[];
  is_pinned?: boolean;
  is_archived?: boolean;
  is_read_only?: boolean;
  direction?: string;
  view_mode?: string;
}

export interface NotesSearchQuery {
  query: string;
  tag_filter?: string | null;
  folder_filter?: string | null;
  section: NotesSidebarSection | string;
}

export interface SketchStroke {
  color: string;
  width: number;
  eraser: boolean;
  points: Array<{ x: number; y: number }>;
}

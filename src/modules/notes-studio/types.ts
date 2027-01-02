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
  theme:
    | 'bear_dark'
    | 'paper_light'
    | 'sepia'
    | 'nord'
    | 'oled_contrast'
    | 'darcula'
    | 'dracula'
    | 'monokai'
    | 'one_dark'
    | 'tokyo_night'
    | 'gruvbox_dark'
    | 'catppuccin_mocha'
    | 'solarized_light'
    | string;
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
  show_line_numbers?: boolean;
  word_autocomplete?: boolean;
  auto_pairs_enabled?: boolean;
  show_column_guide?: boolean;
  highlight_active_line?: boolean;
  typewriter_mode?: boolean;
  split_scroll_sync?: boolean;
  page_layout_mode?: 'continuous' | 'paged';
  page_format?: 'a4_portrait' | 'a4_landscape' | 'a5_notebook' | 'us_letter' | 'bristol_a5';
  paper_template?: string;
  paper_tint?: 'theme' | 'white' | 'cream' | 'kraft' | 'slate';
}

export interface NotesWorkspaceSnapshot {
  notes: NoteRecord[];
  folders?: NoteFolder[];
  folder_files?: FolderPcFile[];
  tag_metas: Record<string, TagMeta>;
  templates?: NoteTemplate[];
  config: NotesStudioConfig;
  data_dir: string;
  external_md_mode?: boolean;
  recent_vaults?: string[];
  notion_databases?: unknown[];
  synced_blocks?: Record<string, SyncedBlockRecord>;
  canvases?: unknown[];
}

export interface VaultSwitchReport {
  vault_dir: string;
  external_md_mode: boolean;
  notes_count: number;
  folders_count: number;
  imported_from_disk: number;
}

export interface BulkImportReport {
  notes_imported: number;
  folders_created: number;
  attachments_imported: number;
  source_label: string;
}

export interface VaultSyncConfig {
  git_remote_url: string;
  git_branch: string;
  git_author_name: string;
  git_author_email: string;
  webdav_url: string;
  webdav_username: string;
  webdav_password: string;
  github_token: string;
  gist_public: boolean;
  last_sync_at?: string | null;
  last_sync_status?: string | null;
}

export interface GitSyncStatus {
  git_available: boolean;
  is_repo: boolean;
  repo_dir: string;
  branch: string;
  remote_url: string;
  changed_files: number;
}

export interface SyncOperationResult {
  ok: boolean;
  provider: string;
  message: string;
  details: string;
  synced_at: string;
}

export interface GistPublishResult {
  id: string;
  html_url: string;
  files_count: number;
  is_public: boolean;
}

export type ExternalFileKind =
  | 'pdf'
  | 'word'
  | 'ppt'
  | 'excel'
  | 'image'
  | 'video'
  | 'audio'
  | 'markdown'
  | 'code'
  | 'text'
  | 'other';

export interface MountedFileItem {
  name: string;
  path: string;
  ext: string;
  kind: ExternalFileKind | string;
  size_bytes: number;
}

export interface FolderPcFile {
  id: string;
  folder_id?: string | null;
  name: string;
  path: string;
  ext: string;
  kind: ExternalFileKind | string;
  size_bytes: number;
  added_at: string;
}

export interface MountedDirNode {
  name: string;
  path: string;
  dirs: MountedDirNode[];
  files: MountedFileItem[];
}

export interface MountedFolderTree {
  id: string;
  name: string;
  path: string;
  added_at: string;
  exists: boolean;
  root: MountedDirNode;
}

export type DocxBlock =
  | { block_type: 'heading'; level: number; text: string }
  | { block_type: 'paragraph'; text: string }
  | { block_type: 'table'; rows: string[][] }
  | { block_type: 'image'; name: string; data_url: string };

export interface PptSlideRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  font_size_pt?: number | null;
  color?: string | null;
}

export interface PptSlideParagraph {
  runs: PptSlideRun[];
  align: string;
  bullet: boolean;
  level: number;
}

export interface PptSlideElement {
  kind: 'text' | 'image' | 'table' | 'shape' | string;
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
  fill?: string | null;
  stroke?: string | null;
  text_paragraphs: PptSlideParagraph[];
  image_url?: string | null;
  table_rows?: string[][] | null;
  valign?: string | null;
}

export interface PptxSlideData {
  index: number;
  title: string;
  paragraphs: string[];
  notes: string;
  images: string[];
  aspect_ratio?: number | null;
  bg_css?: string | null;
  elements?: PptSlideElement[];
}

export interface SheetData {
  name: string;
  rows: string[][];
}

export interface ExternalDocContent {
  path: string;
  name: string;
  ext: string;
  kind: ExternalFileKind | string;
  size_bytes: number;
  data_url?: string | null;
  text_content?: string | null;
  pdf_pages?: Array<[number, string]> | null;
  docx_blocks?: DocxBlock[] | null;
  pptx_slides?: PptxSlideData[] | null;
  sheets?: SheetData[] | null;
  warning?: string | null;
}

export type WorkspaceTab =
  | { kind: 'note'; id: string; noteId: string }
  | { kind: 'doc'; id: string; path: string; name: string; ext: string; docKind: string };

export interface ExternalDocSearchHit {
  path: string;
  name: string;
  ext: string;
  kind: string;
  page_or_section: number;
  snippet: string;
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

export interface GithubUpdateCheckResult {
  current_version: string;
  latest_version: string;
  update_available: boolean;
  release_name: string;
  release_notes: string;
  html_url: string;
  published_at: string;
  download_url?: string | null;
  asset_name?: string | null;
  asset_size?: number | null;
}

export interface OfficeEngineStatus {
  available: boolean;
  engine_kind:
  | 'microsoft_office'
  | 'wps_office'
  | 'libreoffice_managed'
  | 'libreoffice_system'
  | 'keynote'
  | 'none'
  | string;
  engine_label: string;
  managed_installed: boolean;
  managed_version: string;
  managed_path: string;
  downloading: boolean;
  progress_pct: number;
  stage: 'idle' | 'resolving' | 'downloading' | 'extracting' | 'ready' | 'error' | string;
  error?: string | null;
}

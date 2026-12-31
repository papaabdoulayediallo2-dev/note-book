import { invokeCmd, listenEvent, type TauriCommandName } from '@api/client';
import type { UnlistenFn } from '@tauri-apps/api/event';
import type { Snippet, SnippetFormField, TextExpanderConfig } from '../../types';
import type {
  BacklinkHit, BulkImportReport, CreateNoteInput, ExternalDocContent, ExternalDocSearchHit, FolderPcFile, GistPublishResult,
  GithubUpdateCheckResult, GitSyncStatus, MountedFileItem, MountedFolderTree, NoteFolder, NoteRecord, NoteTemplate, NotesAttachmentAdded,
  NotesOcrResult, NotesSearchQuery, NotesStudioConfig, NotesUnlockResult, NotesWorkspaceSnapshot,
  OfficeEngineStatus, PageMetaInput, SaveNoteInput, SyncedBlockRecord, SyncOperationResult, TagMeta,
  VaultSwitchReport, VaultSyncConfig,
} from './types';

export type NotesStudioCommand =
  | 'copy_text_to_clipboard'
  | 'delete_snippet'
  | 'expand_snippet_for_editor'
  | 'get_text_expander_config'
  | 'list_snippets'
  | 'notes_check_github_update'
  | 'notes_download_and_install_update'
  | 'save_snippet'
  | 'notes_add_attachment_data_url'
  | 'notes_add_attachment_file'
  | 'notes_add_pc_file_data_url_to_folder'
  | 'notes_add_pc_files_to_folder'
  | 'notes_backup_workspace_zip'
  | 'notes_create'
  | 'notes_create_folder'
  | 'notes_delete_folder'
  | 'notes_delete_permanently'
  | 'notes_delete_template'
  | 'notes_duplicate'
  | 'notes_empty_trash'
  | 'notes_export_file'
  | 'notes_export_folder_booklet'
  | 'notes_export_wiki_book'
  | 'notes_fetch_link_preview'
  | 'notes_get_backlinks'
  | 'notes_get_office_engine_status'
  | 'notes_get_or_create_journal_today'
  | 'notes_get_sync_config'
  | 'notes_get_workspace'
  | 'notes_import_file'
  | 'notes_import_vault_bulk'
  | 'notes_install_office_engine'
  | 'notes_list_mounted_files'
  | 'notes_list_mounted_folders'
  | 'notes_lock'
  | 'notes_merge'
  | 'notes_mount_external_files'
  | 'notes_mount_external_folder'
  | 'notes_move_notes_to_folder'
  | 'notes_move_pc_file_to_folder'
  | 'notes_open_detached_window'
  | 'notes_open_vault_folder'
  | 'notes_parse_spreadsheet_bytes'
  | 'notes_publish_github_gist'
  | 'notes_read_attachment_data_url'
  | 'notes_read_external_doc'
  | 'notes_read_external_raw_b64'
  | 'notes_reload_vault_from_disk'
  | 'notes_remove_attachment'
  | 'notes_remove_office_engine'
  | 'notes_remove_pc_file_from_folder'
  | 'notes_rename_folder'
  | 'notes_rename_tag'
  | 'notes_render_office_to_pdf'
  | 'notes_reset_default_vault'
  | 'notes_restore_revision'
  | 'notes_run_attachment_ocr'
  | 'notes_save'
  | 'notes_save_canvases'
  | 'notes_save_config'
  | 'notes_save_external_text_file'
  | 'notes_save_jpg_export'
  | 'notes_save_locked'
  | 'notes_save_notion_databases'
  | 'notes_save_snapshot'
  | 'notes_save_sync_config'
  | 'notes_save_synced_block'
  | 'notes_save_template'
  | 'notes_scan_wia_attachment'
  | 'notes_search'
  | 'notes_search_external_docs'
  | 'notes_send_desktop_notification'
  | 'notes_set_flags'
  | 'notes_set_page_meta'
  | 'notes_set_tag_meta'
  | 'notes_set_word_goal'
  | 'notes_sync_git_run'
  | 'notes_sync_git_status'
  | 'notes_sync_webdav_pull'
  | 'notes_sync_webdav_push'
  | 'notes_toggle_task_line'
  | 'notes_unlock'
  | 'notes_unmount_external_file'
  | 'notes_unmount_external_folder'
  | 'notes_update_attachment_image'
  | 'open_file_in_os'
  | 'reveal_in_explorer'
  | 'whisper_cancel_dictation'
  | 'whisper_download_engine'
  | 'whisper_download_model'
  | 'whisper_get_status'
  | 'whisper_start_dictation'
  | 'whisper_stop_and_transcribe'
  | 'whisper_transcribe_wav_b64';

export function notesCall<T = unknown>(
  command: NotesStudioCommand & TauriCommandName,
  args?: object,
): Promise<T> {
  return invokeCmd<T>(command, args);
}

export const notesApi = {
  getWorkspace: () => notesCall<NotesWorkspaceSnapshot>('notes_get_workspace'),
  search: (query: NotesSearchQuery) => notesCall<NoteRecord[]>('notes_search', { query }),
  create: (input: CreateNoteInput) => notesCall<NoteRecord>('notes_create', { input }),
  getOrCreateJournalToday: () => notesCall<NoteRecord>('notes_get_or_create_journal_today'),
  save: (input: SaveNoteInput) => notesCall<NoteRecord>('notes_save', { input }),
  setFlags: (args: { id: string; is_pinned?: boolean; is_archived?: boolean; is_trashed?: boolean; is_read_only?: boolean }) =>
    notesCall<NoteRecord>('notes_set_flags', args),
  setPageMeta: (input: PageMetaInput) => notesCall<NoteRecord>('notes_set_page_meta', { input }),
  createFolder: (args: { name: string; parent_id?: string | null; icon?: string | null; color?: string | null }) =>
    notesCall<NoteFolder>('notes_create_folder', {
      name: args.name,
      parent_id: args.parent_id ?? null,
      icon: args.icon ?? null,
      color: args.color ?? null,
    }),
  renameFolder: (args: { id: string; name: string; icon?: string | null; color?: string | null }) =>
    notesCall<NoteFolder>('notes_rename_folder', {
      id: args.id,
      name: args.name,
      icon: args.icon ?? null,
      color: args.color ?? null,
    }),
  deleteFolder: (id: string) => notesCall<number>('notes_delete_folder', { id }),
  moveNotesToFolder: (noteIds: string[], folderId: string | null) =>
    notesCall<number>('notes_move_notes_to_folder', { note_ids: noteIds, folder_id: folderId }),
  deletePermanently: (id: string) => notesCall<void>('notes_delete_permanently', { id }),
  emptyTrash: () => notesCall<number>('notes_empty_trash'),
  setTagMeta: (meta: TagMeta) => notesCall<TagMeta>('notes_set_tag_meta', { meta }),
  renameTag: (oldTag: string, newTag: string) => notesCall<number>('notes_rename_tag', { old_tag: oldTag, new_tag: newTag }),
  saveConfig: (config: NotesStudioConfig) => notesCall<NotesStudioConfig>('notes_save_config', { config }),
  getBacklinks: (noteId: string) => notesCall<BacklinkHit[]>('notes_get_backlinks', { note_id: noteId }),
  lockNote: (noteId: string, password: string) => notesCall<NoteRecord>('notes_lock', { note_id: noteId, password }),
  unlockNote: (noteId: string, password: string, permanent: boolean) => notesCall<NotesUnlockResult>('notes_unlock', { note_id: noteId, password, permanent }),
  saveLockedNote: (noteId: string, password: string, title: string, plaintext: string) =>
    notesCall<NoteRecord>('notes_save_locked', { note_id: noteId, password, title, plaintext }),
  addAttachmentFile: (noteId: string, filePath?: string | null, runOcr = true) =>
    notesCall<NotesAttachmentAdded>('notes_add_attachment_file', { note_id: noteId, file_path: filePath ?? null, run_ocr: runOcr }),
  addAttachmentDataUrl: (noteId: string, name: string, dataUrl: string, sketchStrokesJson?: string | null, runOcr = false) =>
    notesCall<NotesAttachmentAdded>('notes_add_attachment_data_url', { note_id: noteId, name, data_url: dataUrl, sketch_strokes_json: sketchStrokesJson ?? null, run_ocr: runOcr }),
  updateAttachmentImage: (noteId: string, attachmentId: string, dataUrl: string, sketchStrokesJson?: string | null) =>
    notesCall<NotesAttachmentAdded>('notes_update_attachment_image', { note_id: noteId, attachment_id: attachmentId, data_url: dataUrl, sketch_strokes_json: sketchStrokesJson ?? null }),
  runAttachmentOcr: (noteId: string, attachmentId: string) => notesCall<NotesOcrResult>('notes_run_attachment_ocr', { note_id: noteId, attachment_id: attachmentId }),
  removeAttachment: (noteId: string, attachmentId: string) => notesCall<NoteRecord>('notes_remove_attachment', { note_id: noteId, attachment_id: attachmentId }),
  readAttachmentDataUrl: (noteId: string, attachmentId: string) => notesCall<string>('notes_read_attachment_data_url', { note_id: noteId, attachment_id: attachmentId }),
  scanWiaAttachment: (noteId: string, runOcr = true) => notesCall<NotesAttachmentAdded>('notes_scan_wia_attachment', { note_id: noteId, run_ocr: runOcr }),
  fetchLinkPreview: (noteId: string, url: string) => notesCall<NoteRecord>('notes_fetch_link_preview', { note_id: noteId, url }),
  exportFile: (
    noteId: string,
    format: string,
    outputPath?: string | null,
    plaintextOverride?: string | null,
    mermaidSvgs?: Record<string, string> | null,
  ) =>
    notesCall<string>('notes_export_file', {
      note_id: noteId,
      format,
      output_path: outputPath ?? null,
      plaintext_override: plaintextOverride ?? null,
      mermaid_svgs: mermaidSvgs ?? null,
    }),
  saveJpgExport: (title: string, dataUrl: string, outputPath?: string | null) =>
    notesCall<string>('notes_save_jpg_export', { title, data_url: dataUrl, output_path: outputPath ?? null }),
  importFile: (filePath?: string | null) => notesCall<NoteRecord>('notes_import_file', { file_path: filePath ?? null }),
  openDetachedWindow: (noteId?: string | null, title?: string | null) =>
    notesCall<string>('notes_open_detached_window', { note_id: noteId ?? null, title: title ?? null }),
  saveSnapshot: (noteId: string, label?: string | null) => notesCall<NoteRecord>('notes_save_snapshot', { note_id: noteId, label: label ?? null }),
  restoreRevision: (noteId: string, revisionId: string) => notesCall<NoteRecord>('notes_restore_revision', { note_id: noteId, revision_id: revisionId }),
  setWordGoal: (noteId: string, goal: number | null) => notesCall<NoteRecord>('notes_set_word_goal', { note_id: noteId, goal }),
  duplicateNote: (noteId: string) => notesCall<NoteRecord>('notes_duplicate', { note_id: noteId }),
  mergeNotes: (sourceIds: string[], newTitle?: string | null) => notesCall<NoteRecord>('notes_merge', { source_ids: sourceIds, new_title: newTitle ?? null }),
  toggleTaskLine: (noteId: string, lineIndex: number) => notesCall<NoteRecord>('notes_toggle_task_line', { note_id: noteId, line_index: lineIndex }),
  saveTemplate: (args: { name: string; category: string; description: string; content: string }) => notesCall<NoteTemplate>('notes_save_template', args),
  deleteTemplate: (id: string) => notesCall<void>('notes_delete_template', { id }),
  backupWorkspaceZip: (outputPath?: string | null, password?: string | null) =>
    notesCall<string>('notes_backup_workspace_zip', { output_path: outputPath ?? null, password: password ?? null }),
  exportWikiBook: (
    tagFilter?: string | null,
    format: 'html_book' | 'pdf_book' = 'html_book',
    outputPath?: string | null,
    mermaidSvgs?: Record<string, string> | null,
  ) =>
    notesCall<string>('notes_export_wiki_book', {
      tag_filter: tagFilter ?? null,
      format,
      output_path: outputPath ?? null,
      mermaid_svgs: mermaidSvgs ?? null,
    }),
  exportFolderBooklet: (
    title: string,
    markdown: string,
    format: 'pdf' | 'docx' | 'html' = 'pdf',
    outputPath?: string | null,
    mermaidSvgs?: Record<string, string> | null,
  ) =>
    notesCall<string>('notes_export_folder_booklet', {
      title,
      markdown,
      format,
      output_path: outputPath ?? null,
      mermaid_svgs: mermaidSvgs ?? null,
    }),
  saveNotionDatabases: (databases: unknown) => notesCall<void>('notes_save_notion_databases', { databases }),
  saveSyncedBlock: (id: string, title: string, content: string) => notesCall<SyncedBlockRecord>('notes_save_synced_block', { id, title, content }),
  saveCanvases: (canvases: unknown) => notesCall<void>('notes_save_canvases', { canvases }),
  sendDesktopNotification: (title: string, body: string) => notesCall<void>('notes_send_desktop_notification', { title, body }),
  openVaultFolder: (folderPath?: string | null) =>
    notesCall<VaultSwitchReport>('notes_open_vault_folder', { folder_path: folderPath ?? null }),
  resetDefaultVault: () => notesCall<VaultSwitchReport>('notes_reset_default_vault'),
  reloadVaultFromDisk: () => notesCall<number>('notes_reload_vault_from_disk'),
  importVaultBulk: (mode: 'folder' | 'zip', path?: string | null, folderName?: string | null) =>
    notesCall<BulkImportReport>('notes_import_vault_bulk', {
      mode,
      path: path ?? null,
      folder_name: folderName ?? null,
    }),
  getSyncConfig: () => notesCall<VaultSyncConfig>('notes_get_sync_config'),
  saveSyncConfig: (config: VaultSyncConfig) => notesCall<VaultSyncConfig>('notes_save_sync_config', { config }),
  syncGitStatus: () => notesCall<GitSyncStatus>('notes_sync_git_status'),
  syncGitRun: (commitMessage?: string | null, config?: VaultSyncConfig | null) =>
    notesCall<SyncOperationResult>('notes_sync_git_run', {
      commit_message: commitMessage ?? null,
      config: config ?? null,
    }),
  syncWebdavPush: (config?: VaultSyncConfig | null) =>
    notesCall<SyncOperationResult>('notes_sync_webdav_push', { config: config ?? null }),
  syncWebdavPull: (config?: VaultSyncConfig | null) =>
    notesCall<SyncOperationResult>('notes_sync_webdav_pull', { config: config ?? null }),
  publishGithubGist: (args: {
    noteId?: string | null;
    description?: string | null;
    isPublic?: boolean | null;
    token?: string | null;
  }) =>
    notesCall<GistPublishResult>('notes_publish_github_gist', {
      note_id: args.noteId ?? null,
      description: args.description ?? null,
      is_public: args.isPublic ?? null,
      token: args.token ?? null,
    }),
  listMountedFolders: () => notesCall<MountedFolderTree[]>('notes_list_mounted_folders'),
  mountExternalFolder: (folderPath?: string | null) =>
    notesCall<MountedFolderTree[]>('notes_mount_external_folder', { folder_path: folderPath ?? null }),
  unmountExternalFolder: (folderId: string) =>
    notesCall<MountedFolderTree[]>('notes_unmount_external_folder', { folder_id: folderId }),
  readExternalDoc: (path: string) =>
    notesCall<ExternalDocContent>('notes_read_external_doc', { path }),
  saveExternalTextFile: (path: string, content: string) =>
    notesCall<void>('notes_save_external_text_file', { path, content }),
  listMountedFiles: () => notesCall<MountedFileItem[]>('notes_list_mounted_files'),
  searchExternalDocs: (query: string) =>
    notesCall<ExternalDocSearchHit[]>('notes_search_external_docs', { query }),
  mountExternalFiles: (filePaths?: string[] | null) =>
    notesCall<MountedFileItem[]>('notes_mount_external_files', { file_paths: filePaths ?? null }),
  unmountExternalFile: (path: string) =>
    notesCall<MountedFileItem[]>('notes_unmount_external_file', { path }),
  addPcFilesToFolder: (folderId?: string | null, filePaths?: string[] | null) =>
    notesCall<FolderPcFile[]>('notes_add_pc_files_to_folder', {
      folder_id: folderId ?? null,
      file_paths: filePaths ?? null,
    }),
  addPcFileDataUrlToFolder: (folderId: string | null | undefined, filename: string, dataUrl: string) =>
    notesCall<FolderPcFile[]>('notes_add_pc_file_data_url_to_folder', {
      folder_id: folderId ?? null,
      filename,
      data_url: dataUrl,
    }),
  movePcFileToFolder: (fileId: string, folderId?: string | null) =>
    notesCall<FolderPcFile[]>('notes_move_pc_file_to_folder', {
      file_id: fileId,
      folder_id: folderId ?? null,
    }),
  removePcFileFromFolder: (fileId: string) =>
    notesCall<FolderPcFile[]>('notes_remove_pc_file_from_folder', { file_id: fileId }),
  readExternalRawB64: (path: string) =>
    notesCall<string>('notes_read_external_raw_b64', { path }),
  renderOfficeToPdf: (path: string, includeNotes?: boolean | null) =>
    notesCall<string>('notes_render_office_to_pdf', {
      path,
      include_notes: includeNotes ?? null,
    }),
  whisperGetStatus: () => notesCall<{ engine_available: boolean; downloaded_models: string[]; active_model: string }>('whisper_get_status'),
  whisperDownloadEngine: () => notesCall<unknown>('whisper_download_engine'),
  whisperDownloadModel: (modelId: string) => notesCall<unknown>('whisper_download_model', { model_id: modelId }),
  whisperTranscribeWavB64: (wavB64: string, language?: string | null) =>
    notesCall<{ text: string; duration_ms: number }>('whisper_transcribe_wav_b64', {
      wav_b64: wavB64,
      language: language ?? null,
    }),
  whisperStart: (audioSource?: string | null) => notesCall<unknown>('whisper_start_dictation', { audio_source: audioSource ?? null }),
  whisperStopAndTranscribe: () => notesCall<{ text: string; duration_ms: number }>('whisper_stop_and_transcribe'),
  whisperCancel: () => notesCall<unknown>('whisper_cancel_dictation'),
  openFileInOs: (path: string) => notesCall<string>('open_file_in_os', { path }),
  revealInExplorer: (path: string) => notesCall<void>('reveal_in_explorer', { path }),
  copyText: (text: string) =>
    notesCall<void>('copy_text_to_clipboard', { text, auto_paste: false }),
  listSnippets: () => notesCall<Snippet[]>('list_snippets'),
  getTextExpanderConfig: () => notesCall<TextExpanderConfig>('get_text_expander_config'),
  saveSnippet: (snippet: Snippet) => notesCall<Snippet[]>('save_snippet', { snippet }),
  deleteSnippet: (id: string) => notesCall<Snippet[]>('delete_snippet', { id }),
  expandSnippetForEditor: (id: string, formValues?: Record<string, string>) =>
    notesCall<{
      snippet_name: string;
      expanded: string;
      raw_content: string;
      pending_fields: SnippetFormField[];
    }>('expand_snippet_for_editor', {
      id,
      form_values: formValues ?? null,
    }),
  checkGithubUpdate: () => notesCall<GithubUpdateCheckResult>('notes_check_github_update'),
  downloadAndInstallUpdate: (downloadUrl: string, assetName: string) =>
    notesCall<string>('notes_download_and_install_update', {
      download_url: downloadUrl,
      asset_name: assetName,
    }),
  getOfficeEngineStatus: () => notesCall<OfficeEngineStatus>('notes_get_office_engine_status'),
  installOfficeEngine: () => notesCall<OfficeEngineStatus>('notes_install_office_engine'),
  removeOfficeEngine: () => notesCall<OfficeEngineStatus>('notes_remove_office_engine'),
  parseSpreadsheetBytes: (filename: string, base64Data: string) =>
    notesCall<Array<{ name: string; rows: string[][] }>>('notes_parse_spreadsheet_bytes', {
      filename,
      base64_data: base64Data,
    }),
  onOfficeEngineProgress: (cb: (status: OfficeEngineStatus) => void): Promise<UnlistenFn> =>
    listenEvent<OfficeEngineStatus>('notebook://office-engine-progress', (e) => cb(e.payload)),
  onUpdated: (cb: () => void): Promise<UnlistenFn> =>
    listenEvent('notes-studio-updated', () => cb()),
};

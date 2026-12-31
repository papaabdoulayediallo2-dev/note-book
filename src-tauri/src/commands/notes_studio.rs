//! Commandes Tauri IPC pour Notes Pro & Wiki Studio (`notes_studio`).

use crate::notes_studio::{
    global_store, media_ocr::fetch_web_link_preview, BacklinkHit, CreateNoteInput,
    FolderPcFile, NoteAttachment, NoteFolder, NoteRecord, NoteTemplate, NotesSearchQuery,
    NotesStudioConfig, NotesWorkspaceSnapshot, PageMetaInput, SaveNoteInput, SyncedBlockRecord,
    TagMeta,
};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesUnlockResult {
    pub note: NoteRecord,
    pub plaintext: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesOcrResult {
    pub note: NoteRecord,
    pub ocr_text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesAttachmentAdded {
    pub note: NoteRecord,
    pub attachment: NoteAttachment,
}

fn emit_notes_updated(app: &AppHandle) {
    let _ = app.emit("notes-studio-updated", ());
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_get_workspace() -> NotesWorkspaceSnapshot {
    global_store().snapshot()
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_search(query: NotesSearchQuery) -> Vec<NoteRecord> {
    global_store().search(&query)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_create(app: AppHandle, input: CreateNoteInput) -> Result<NoteRecord, String> {
    let note = global_store().create_note(input)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_get_or_create_journal_today(app: AppHandle) -> Result<NoteRecord, String> {
    let note = global_store().get_or_create_journal_today()?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save(app: AppHandle, input: SaveNoteInput) -> Result<NoteRecord, String> {
    let note = global_store().save_note(input)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_set_flags(
    app: AppHandle,
    id: String,
    is_pinned: Option<bool>,
    is_archived: Option<bool>,
    is_trashed: Option<bool>,
    is_read_only: Option<bool>,
) -> Result<NoteRecord, String> {
    let note =
        global_store().set_note_flags(&id, is_pinned, is_archived, is_trashed, is_read_only)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_delete_permanently(app: AppHandle, id: String) -> Result<(), String> {
    global_store().delete_note_permanently(&id)?;
    emit_notes_updated(&app);
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_empty_trash(app: AppHandle) -> Result<usize, String> {
    let count = global_store().empty_trash()?;
    emit_notes_updated(&app);
    Ok(count)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_set_tag_meta(app: AppHandle, meta: TagMeta) -> Result<TagMeta, String> {
    let saved = global_store().set_tag_meta(meta)?;
    emit_notes_updated(&app);
    Ok(saved)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_rename_tag(
    app: AppHandle,
    old_tag: String,
    new_tag: String,
) -> Result<usize, String> {
    let count = global_store().rename_tag_everywhere(&old_tag, &new_tag)?;
    emit_notes_updated(&app);
    Ok(count)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_config(
    app: AppHandle,
    config: NotesStudioConfig,
) -> Result<NotesStudioConfig, String> {
    let saved = global_store().save_config(config)?;
    emit_notes_updated(&app);
    Ok(saved)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_get_backlinks(note_id: String) -> Result<Vec<BacklinkHit>, String> {
    global_store().get_backlinks(&note_id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_snapshot(
    app: AppHandle,
    note_id: String,
    label: Option<String>,
) -> Result<NoteRecord, String> {
    let note = global_store().save_snapshot_now(&note_id, label)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_restore_revision(
    app: AppHandle,
    note_id: String,
    revision_id: String,
) -> Result<NoteRecord, String> {
    let note = global_store().restore_revision(&note_id, &revision_id)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_set_word_goal(
    app: AppHandle,
    note_id: String,
    goal: Option<usize>,
) -> Result<NoteRecord, String> {
    let note = global_store().set_word_goal(&note_id, goal)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_duplicate(app: AppHandle, note_id: String) -> Result<NoteRecord, String> {
    let copy = global_store().duplicate_note(&note_id)?;
    emit_notes_updated(&app);
    Ok(copy)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_merge(
    app: AppHandle,
    source_ids: Vec<String>,
    new_title: Option<String>,
) -> Result<NoteRecord, String> {
    let merged = global_store().merge_notes(&source_ids, new_title)?;
    emit_notes_updated(&app);
    Ok(merged)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_toggle_task_line(
    app: AppHandle,
    note_id: String,
    line_index: usize,
) -> Result<NoteRecord, String> {
    let note = global_store().toggle_task_line(&note_id, line_index)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_template(
    app: AppHandle,
    name: String,
    category: String,
    description: String,
    content: String,
) -> Result<NoteTemplate, String> {
    let tpl = global_store().save_custom_template(&name, &category, &description, &content)?;
    emit_notes_updated(&app);
    Ok(tpl)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_delete_template(app: AppHandle, id: String) -> Result<(), String> {
    global_store().delete_custom_template(&id)?;
    emit_notes_updated(&app);
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_backup_workspace_zip(
    output_path: Option<String>,
    password: Option<String>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let out = if let Some(p) = output_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            let fname = format!(
                "NoteBook_Backup_{}.zip",
                chrono::Local::now().format("%Y-%m-%d")
            );
            rfd::FileDialog::new()
                .set_title("Sauvegarde complète du carnet Notes Pro (ZIP)")
                .set_file_name(fname)
                .add_filter("Archive ZIP", &["zip"])
                .save_file()
                .ok_or_else(|| "Sauvegarde annulée".to_string())?
        };
        global_store().backup_workspace_zip(&out, password.as_deref())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_export_wiki_book(
    tag_filter: Option<String>,
    format: String,
    output_path: Option<String>,
    mermaid_svgs: Option<std::collections::HashMap<String, String>>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let ext = if format == "pdf_book" { "pdf" } else { "html" };
        let out = if let Some(p) = output_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            let fname = format!(
                "NoteBook_Livre_Wiki_{}.{}",
                chrono::Local::now().format("%Y-%m-%d"),
                ext
            );
            rfd::FileDialog::new()
                .set_title("Exporter Livre Wiki complet (HTML ou PDF)")
                .set_file_name(fname)
                .add_filter(if ext == "pdf" { "PDF" } else { "HTML" }, &[ext])
                .save_file()
                .ok_or_else(|| "Export annulé".to_string())?
        };
        global_store().export_wiki_book(
            tag_filter.as_deref(),
            &format,
            &out,
            mermaid_svgs.as_ref(),
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_export_folder_booklet(
    title: String,
    markdown: String,
    format: String,
    output_path: Option<String>,
    mermaid_svgs: Option<std::collections::HashMap<String, String>>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let fmt_lc = format.trim().to_ascii_lowercase();
        let ext = match fmt_lc.as_str() {
            "docx" => "docx",
            "html" => "html",
            _ => "pdf",
        };
        let out = if let Some(p) = output_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            let safe_stem: String = title
                .chars()
                .map(|c| if c.is_alphanumeric() || matches!(c, ' ' | '-' | '_') { c } else { '_' })
                .collect();
            let fname = format!(
                "{}_{}.{}",
                safe_stem.trim().replace(' ', "_"),
                chrono::Local::now().format("%Y-%m-%d"),
                ext
            );
            rfd::FileDialog::new()
                .set_title("Exporter le livret complet du dossier")
                .set_file_name(fname)
                .save_file()
                .ok_or_else(|| "Export annulé".to_string())?
        };
        crate::notes_studio::export_import::export_folder_booklet_from_markdown(
            &title,
            &markdown,
            &fmt_lc,
            &out,
            mermaid_svgs.as_ref(),
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_lock(app: AppHandle, note_id: String, password: String) -> Result<NoteRecord, String> {
    let note = global_store().lock_note(&note_id, &password)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_unlock(
    app: AppHandle,
    note_id: String,
    password: String,
    permanent: bool,
) -> Result<NotesUnlockResult, String> {
    let (note, plaintext) = global_store().unlock_note(&note_id, &password, permanent)?;
    if permanent {
        emit_notes_updated(&app);
    }
    Ok(NotesUnlockResult { note, plaintext })
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_locked(
    app: AppHandle,
    note_id: String,
    password: String,
    title: String,
    plaintext: String,
) -> Result<NoteRecord, String> {
    let note =
        global_store().save_locked_note_with_password(&note_id, &password, title, plaintext)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_add_attachment_file(
    app: AppHandle,
    note_id: String,
    file_path: Option<String>,
    run_ocr: Option<bool>,
) -> Result<NotesAttachmentAdded, String> {
    tokio::task::spawn_blocking(move || {
        let chosen = if let Some(p) = file_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            rfd::FileDialog::new()
                .set_title("Joindre un fichier à la note")
                .pick_file()
                .ok_or_else(|| "Sélection annulée".to_string())?
        };
        let (note, attachment) =
            global_store().add_attachment_from_path(&note_id, &chosen, run_ocr.unwrap_or(true))?;
        emit_notes_updated(&app);
        Ok(NotesAttachmentAdded { note, attachment })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_add_attachment_data_url(
    app: AppHandle,
    note_id: String,
    name: String,
    data_url: String,
    sketch_strokes_json: Option<String>,
    run_ocr: Option<bool>,
) -> Result<NotesAttachmentAdded, String> {
    let (note, attachment) = global_store().add_attachment_from_data_url(
        &note_id,
        &name,
        &data_url,
        sketch_strokes_json,
        run_ocr.unwrap_or(false),
    )?;
    emit_notes_updated(&app);
    Ok(NotesAttachmentAdded { note, attachment })
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_update_attachment_image(
    app: AppHandle,
    note_id: String,
    attachment_id: String,
    data_url: String,
    sketch_strokes_json: Option<String>,
) -> Result<NotesAttachmentAdded, String> {
    let (note, attachment) = global_store().update_image_or_sketch(
        &note_id,
        &attachment_id,
        &data_url,
        sketch_strokes_json,
    )?;
    emit_notes_updated(&app);
    Ok(NotesAttachmentAdded { note, attachment })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_run_attachment_ocr(
    app: AppHandle,
    note_id: String,
    attachment_id: String,
) -> Result<NotesOcrResult, String> {
    tokio::task::spawn_blocking(move || {
        let (note, ocr_text) =
            global_store().run_and_store_attachment_ocr(&note_id, &attachment_id)?;
        emit_notes_updated(&app);
        Ok(NotesOcrResult { note, ocr_text })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_remove_attachment(
    app: AppHandle,
    note_id: String,
    attachment_id: String,
) -> Result<NoteRecord, String> {
    let note = global_store().remove_attachment(&note_id, &attachment_id)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_read_attachment_data_url(
    note_id: String,
    attachment_id: String,
) -> Result<String, String> {
    global_store().read_attachment_data_url(&note_id, &attachment_id)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_scan_wia_attachment(
    app: AppHandle,
    note_id: String,
    run_ocr: Option<bool>,
) -> Result<NotesAttachmentAdded, String> {
    tokio::task::spawn_blocking(move || {
        let data_url = crate::pdf_helper::scan_from_wia_device()?;
        let (note, attachment) = global_store().add_attachment_from_data_url(
            &note_id,
            "scan_wia.jpg",
            &data_url,
            None,
            run_ocr.unwrap_or(true),
        )?;
        emit_notes_updated(&app);
        Ok(NotesAttachmentAdded { note, attachment })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_fetch_link_preview(
    app: AppHandle,
    note_id: String,
    url: String,
) -> Result<NoteRecord, String> {
    let preview = fetch_web_link_preview(&url).await?;
    let note = global_store().attach_link_preview(&note_id, preview)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_export_file(
    note_id: String,
    format: String,
    output_path: Option<String>,
    plaintext_override: Option<String>,
    mermaid_svgs: Option<std::collections::HashMap<String, String>>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let snap = global_store().snapshot();
        let title = snap
            .notes
            .iter()
            .find(|n| n.id == note_id)
            .map(|n| n.title.clone())
            .unwrap_or_else(|| "note".to_string());
        let default_name =
            crate::notes_studio::NotesStudioStore::default_export_filename(&title, &format);
        let default_str = default_name.to_string_lossy().to_string();

        let out = if let Some(p) = output_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            let ext = match format.to_ascii_lowercase().as_str() {
                "markdown" => "md",
                "text" => "txt",
                "pdf_normal" | "pdf_interactive" => "pdf",
                _ => format.as_str(),
            };
            rfd::FileDialog::new()
                .set_title(format!("Exporter la note ({})", ext.to_uppercase()))
                .set_file_name(&default_str)
                .add_filter(ext.to_uppercase(), &[ext])
                .save_file()
                .ok_or_else(|| "Export annulé".to_string())?
        };

        global_store().export_note_to_path(
            &note_id,
            &format,
            &out,
            plaintext_override,
            mermaid_svgs.as_ref(),
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_save_jpg_export(
    title: String,
    data_url: String,
    output_path: Option<String>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let default_name =
            crate::notes_studio::NotesStudioStore::default_export_filename(&title, "jpg");
        let default_str = default_name.to_string_lossy().to_string();
        let out = if let Some(p) = output_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            rfd::FileDialog::new()
                .set_title("Exporter la note en image JPG")
                .set_file_name(&default_str)
                .add_filter("Image JPEG", &["jpg", "jpeg"])
                .save_file()
                .ok_or_else(|| "Export JPG annulé".to_string())?
        };
        let (_, bytes) = crate::notes_studio::media_ocr::decode_data_url(&data_url)?;
        if let Some(parent) = out.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        std::fs::write(&out, &bytes).map_err(|e| format!("Écriture JPG impossible : {}", e))?;
        Ok(out.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_import_file(
    app: AppHandle,
    file_path: Option<String>,
) -> Result<NoteRecord, String> {
    tokio::task::spawn_blocking(move || {
        let chosen = if let Some(p) = file_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            rfd::FileDialog::new()
                .set_title("Importer une note (Markdown, Texte, HTML, TextBundle)")
                .add_filter("Notes", &["md", "txt", "html", "htm", "textbundle", "zip"])
                .pick_file()
                .ok_or_else(|| "Import annulé".to_string())?
        };
        let imported = global_store().import_note_from_path(&chosen)?;
        emit_notes_updated(&app);
        Ok(imported)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// IMPORTANT: Async so `WebviewWindowBuilder::build()` runs off the main WebView2 UI thread
/// and never deadlocks window creation or WM_CLOSE on Windows.
#[tauri::command(rename_all = "snake_case")]
pub async fn notes_open_detached_window(
    app: AppHandle,
    note_id: Option<String>,
    title: Option<String>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let clean_id: String = note_id
            .as_deref()
            .unwrap_or("")
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
            .collect();

        let (label, url_str, default_title, width, height) = if clean_id.is_empty() {
            (
                "notes_main".to_string(),
                "index.html?mode=notes_studio&id=main".to_string(),
                "Note-Book — Notes Pro & Wiki".to_string(),
                1140.0,
                780.0,
            )
        } else {
            (
                format!("notes_note_{}", clean_id),
                format!("index.html?mode=notes_studio&id={}", clean_id),
                "Note Détachée — Note-Book".to_string(),
                980.0,
                740.0,
            )
        };

        if let Some(existing) = app.get_webview_window(&label) {
            let _ = existing.unminimize();
            let _ = existing.show();
            let _ = existing.set_focus();
            return Ok(label);
        }

        let win_title = title
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(default_title);

        let win = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(url_str.into()))
            .title(&win_title)
            .inner_size(width, height)
            .min_inner_size(640.0, 480.0)
            .resizable(true)
            .decorations(true)
            .center()
            .build()
            .map_err(|e| format!("Impossible d'ouvrir la fenêtre détachée Note-Book : {}", e))?;
        crate::window_theme::configure_native_webview(&win);
        let _ = win.set_focus();
        Ok(label)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_set_page_meta(app: AppHandle, input: PageMetaInput) -> Result<NoteRecord, String> {
    let note = global_store().set_page_meta(input)?;
    emit_notes_updated(&app);
    Ok(note)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_notion_databases(app: AppHandle, databases: serde_json::Value) -> Result<(), String> {
    global_store().save_notion_databases(databases)?;
    emit_notes_updated(&app);
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_synced_block(
    app: AppHandle,
    id: String,
    title: String,
    content: String,
) -> Result<SyncedBlockRecord, String> {
    let rec = global_store().save_synced_block(id, title, content)?;
    emit_notes_updated(&app);
    Ok(rec)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_canvases(app: AppHandle, canvases: serde_json::Value) -> Result<(), String> {
    global_store().save_canvases(canvases)?;
    emit_notes_updated(&app);
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_send_desktop_notification(title: String, body: String) -> Result<(), String> {
    let _ = notify_rust::Notification::new()
        .summary(&title)
        .body(&body)
        .show();
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_create_folder(
    app: AppHandle,
    name: String,
    parent_id: Option<String>,
    icon: Option<String>,
    color: Option<String>,
) -> Result<NoteFolder, String> {
    let folder = global_store().create_folder(name, parent_id, icon, color)?;
    emit_notes_updated(&app);
    Ok(folder)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_rename_folder(
    app: AppHandle,
    id: String,
    name: String,
    icon: Option<String>,
    color: Option<String>,
) -> Result<NoteFolder, String> {
    let folder = global_store().rename_folder(id, name, icon, color)?;
    emit_notes_updated(&app);
    Ok(folder)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_delete_folder(app: AppHandle, id: String) -> Result<usize, String> {
    let count = global_store().delete_folder(id)?;
    emit_notes_updated(&app);
    Ok(count)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_move_notes_to_folder(
    app: AppHandle,
    note_ids: Vec<String>,
    folder_id: Option<String>,
) -> Result<usize, String> {
    let count = global_store().move_notes_to_folder(&note_ids, folder_id)?;
    emit_notes_updated(&app);
    Ok(count)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_open_vault_folder(
    app: AppHandle,
    folder_path: Option<String>,
) -> Result<crate::notes_studio::vault::VaultSwitchReport, String> {
    tokio::task::spawn_blocking(move || {
        let chosen = if let Some(p) = folder_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            rfd::FileDialog::new()
                .set_title("Ouvrir un dossier local de notes (.md)")
                .pick_folder()
                .ok_or_else(|| "Sélection de dossier annulée".to_string())?
        };
        let report = global_store().switch_vault_folder(&chosen)?;
        emit_notes_updated(&app);
        Ok(report)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_reset_default_vault(
    app: AppHandle,
) -> Result<crate::notes_studio::vault::VaultSwitchReport, String> {
    let report = global_store().reset_to_default_vault()?;
    emit_notes_updated(&app);
    Ok(report)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_reload_vault_from_disk(app: AppHandle) -> Result<usize, String> {
    tokio::task::spawn_blocking(move || {
        let updated = global_store().scan_disk_into_external_vault()?;
        emit_notes_updated(&app);
        Ok(updated)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_import_vault_bulk(
    app: AppHandle,
    mode: String,
    path: Option<String>,
    folder_name: Option<String>,
) -> Result<crate::notes_studio::vault::BulkImportReport, String> {
    tokio::task::spawn_blocking(move || {
        let is_zip = mode.eq_ignore_ascii_case("zip");
        let chosen = if let Some(p) = path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else if is_zip {
            rfd::FileDialog::new()
                .set_title("Importer un coffre ZIP (.md / Note-Book)")
                .add_filter("Archives ZIP", &["zip"])
                .pick_file()
                .ok_or_else(|| "Import ZIP annulé".to_string())?
        } else {
            rfd::FileDialog::new()
                .set_title("Importer un dossier complet de notes Markdown")
                .pick_folder()
                .ok_or_else(|| "Import dossier annulé".to_string())?
        };

        let report = if is_zip {
            global_store().bulk_import_zip(&chosen, folder_name)?
        } else {
            global_store().bulk_import_folder(&chosen, folder_name)?
        };
        emit_notes_updated(&app);
        Ok(report)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_get_sync_config() -> crate::notes_studio::sync::VaultSyncConfig {
    global_store().get_sync_config()
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_sync_config(
    config: crate::notes_studio::sync::VaultSyncConfig,
) -> Result<crate::notes_studio::sync::VaultSyncConfig, String> {
    global_store().save_sync_config(config)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_sync_git_status() -> crate::notes_studio::sync::GitSyncStatus {
    global_store().get_git_status()
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_sync_git_run(
    app: AppHandle,
    commit_message: Option<String>,
    config: Option<crate::notes_studio::sync::VaultSyncConfig>,
) -> Result<crate::notes_studio::sync::SyncOperationResult, String> {
    tokio::task::spawn_blocking(move || {
        let res = global_store().sync_git(commit_message, config)?;
        emit_notes_updated(&app);
        Ok(res)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_sync_webdav_push(
    config: Option<crate::notes_studio::sync::VaultSyncConfig>,
) -> Result<crate::notes_studio::sync::SyncOperationResult, String> {
    global_store().sync_webdav_push(config).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_sync_webdav_pull(
    app: AppHandle,
    config: Option<crate::notes_studio::sync::VaultSyncConfig>,
) -> Result<crate::notes_studio::sync::SyncOperationResult, String> {
    let res = global_store().sync_webdav_pull(config).await?;
    emit_notes_updated(&app);
    Ok(res)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_publish_github_gist(
    note_id: Option<String>,
    description: Option<String>,
    is_public: Option<bool>,
    token: Option<String>,
) -> Result<crate::notes_studio::sync::GistPublishResult, String> {
    global_store()
        .publish_github_gist(note_id, description, is_public, token)
        .await
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_list_mounted_folders() -> Vec<crate::notes_studio::docs_viewer::MountedFolderTree> {
    global_store().list_mounted_folders()
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_mount_external_folder(
    app: AppHandle,
    folder_path: Option<String>,
) -> Result<Vec<crate::notes_studio::docs_viewer::MountedFolderTree>, String> {
    tokio::task::spawn_blocking(move || {
        let chosen = if let Some(p) = folder_path.filter(|s| !s.trim().is_empty()) {
            PathBuf::from(p)
        } else {
            rfd::FileDialog::new()
                .set_title("Ajouter un dossier externe (PDF, Word, PowerPoint, Excel...)")
                .pick_folder()
                .ok_or_else(|| "Sélection de dossier annulée".to_string())?
        };
        let trees = global_store().mount_external_folder(&chosen)?;
        emit_notes_updated(&app);
        Ok(trees)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_unmount_external_folder(
    app: AppHandle,
    folder_id: String,
) -> Result<Vec<crate::notes_studio::docs_viewer::MountedFolderTree>, String> {
    let trees = global_store().unmount_external_folder(&folder_id)?;
    emit_notes_updated(&app);
    Ok(trees)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_read_external_doc(
    path: String,
) -> Result<crate::notes_studio::docs_viewer::ExternalDocContent, String> {
    tokio::task::spawn_blocking(move || crate::notes_studio::docs_viewer::read_external_document(&path))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_save_external_text_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content.as_bytes())
        .map_err(|e| format!("Enregistrement fichier impossible : {e}"))
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_list_mounted_files() -> Vec<crate::notes_studio::docs_viewer::MountedFileItem> {
    global_store().list_mounted_files()
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_search_external_docs(
    query: String,
) -> Result<Vec<crate::notes_studio::docs_viewer::ExternalDocSearchHit>, String> {
    tokio::task::spawn_blocking(move || global_store().search_external_documents(&query))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_mount_external_files(
    app: AppHandle,
    file_paths: Option<Vec<String>>,
) -> Result<Vec<crate::notes_studio::docs_viewer::MountedFileItem>, String> {
    tokio::task::spawn_blocking(move || {
        let chosen: Vec<PathBuf> = if let Some(paths) = file_paths.filter(|v| !v.is_empty()) {
            paths.into_iter().map(PathBuf::from).collect()
        } else {
            rfd::FileDialog::new()
                .set_title("Ajouter un ou plusieurs fichiers (PDF, Word, PowerPoint, Excel, Code...)")
                .pick_files()
                .ok_or_else(|| "Sélection de fichier annulée".to_string())?
        };
        let list = global_store().mount_external_files(&chosen)?;
        emit_notes_updated(&app);
        Ok(list)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_unmount_external_file(
    app: AppHandle,
    path: String,
) -> Result<Vec<crate::notes_studio::docs_viewer::MountedFileItem>, String> {
    let list = global_store().unmount_external_file(&path)?;
    emit_notes_updated(&app);
    Ok(list)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_add_pc_files_to_folder(
    app: AppHandle,
    folder_id: Option<String>,
    file_paths: Option<Vec<String>>,
) -> Result<Vec<FolderPcFile>, String> {
    tokio::task::spawn_blocking(move || {
        let chosen: Vec<PathBuf> = if let Some(paths) = file_paths.filter(|v| !v.is_empty()) {
            paths.into_iter().map(PathBuf::from).collect()
        } else {
            rfd::FileDialog::new()
                .set_title("Ajouter des fichiers du PC dans ce dossier")
                .pick_files()
                .ok_or_else(|| "Sélection de fichier annulée".to_string())?
        };
        let list = global_store().add_pc_files_to_folder(folder_id, &chosen)?;
        emit_notes_updated(&app);
        Ok(list)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_add_pc_file_data_url_to_folder(
    app: AppHandle,
    folder_id: Option<String>,
    filename: String,
    data_url: String,
) -> Result<Vec<FolderPcFile>, String> {
    tokio::task::spawn_blocking(move || {
        let list = global_store().add_pc_file_data_url_to_folder(folder_id, filename, data_url)?;
        emit_notes_updated(&app);
        Ok(list)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_move_pc_file_to_folder(
    app: AppHandle,
    file_id: String,
    folder_id: Option<String>,
) -> Result<Vec<FolderPcFile>, String> {
    let list = global_store().move_pc_file_to_folder(file_id, folder_id)?;
    emit_notes_updated(&app);
    Ok(list)
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_remove_pc_file_from_folder(
    app: AppHandle,
    file_id: String,
) -> Result<Vec<FolderPcFile>, String> {
    let list = global_store().remove_pc_file_from_folder(file_id)?;
    emit_notes_updated(&app);
    Ok(list)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_read_external_raw_b64(path: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        crate::notes_studio::docs_viewer::read_external_raw_b64(std::path::Path::new(&path))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_render_office_to_pdf(
    path: String,
    include_notes: Option<bool>,
) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        crate::notes_studio::docs_viewer::render_office_file_to_pdf_data_url(
            std::path::Path::new(&path),
            include_notes,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

const GITHUB_RELEASES_API_URL: &str =
    "https://api.github.com/repos/papaabdoulayediallo2-dev/note-book/releases/latest";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GithubUpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_name: String,
    pub release_notes: String,
    pub html_url: String,
    pub published_at: String,
    pub download_url: Option<String>,
    pub asset_name: Option<String>,
    pub asset_size: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct GithubApiAsset {
    name: String,
    browser_download_url: String,
    size: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct GithubApiRelease {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    html_url: String,
    published_at: Option<String>,
    #[serde(default)]
    assets: Vec<GithubApiAsset>,
}

fn parse_semver_parts(raw: &str) -> ((u64, u64, u64), bool) {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    let (core, has_pre) = match trimmed.split_once('-') {
        Some((c, _)) => (c, true),
        None => (trimmed, false),
    };
    let core = core.split('+').next().unwrap_or(core);
    let mut nums = core.split('.').map(|s| {
        s.chars()
            .take_while(|c| c.is_ascii_digit())
            .collect::<String>()
            .parse::<u64>()
            .unwrap_or(0)
    });
    let maj = nums.next().unwrap_or(0);
    let min = nums.next().unwrap_or(0);
    let pat = nums.next().unwrap_or(0);
    ((maj, min, pat), has_pre)
}

fn is_newer_semver(current: &str, latest: &str) -> bool {
    let (cur_v, cur_pre) = parse_semver_parts(current);
    let (lat_v, lat_pre) = parse_semver_parts(latest);
    if lat_v != cur_v {
        return lat_v > cur_v;
    }
    cur_pre && !lat_pre
}

fn score_asset_for_platform(name: &str) -> Option<i32> {
    let lc = name.to_ascii_lowercase();
    if lc.ends_with(".sig") || lc.ends_with(".sha256") || lc.ends_with(".blockmap") || lc.ends_with(".json") {
        return None;
    }
    let os = std::env::consts::OS;
    let arch = std::env::consts::ARCH;
    let arch_bonus = match arch {
        "aarch64" => if lc.contains("aarch64") || lc.contains("arm64") || lc.contains("universal") { 20 } else { 0 },
        "x86_64" => if lc.contains("x64") || lc.contains("x86_64") || lc.contains("amd64") || lc.contains("universal") { 20 } else { 0 },
        _ => 0,
    };

    match os {
        "windows" => {
            if lc.ends_with("-setup.exe") || lc.ends_with(".exe") {
                Some(100 + arch_bonus)
            } else if lc.ends_with(".msi") {
                Some(80 + arch_bonus)
            } else {
                None
            }
        }
        "macos" => {
            if lc.ends_with(".dmg") {
                Some(100 + arch_bonus)
            } else if lc.ends_with(".app.tar.gz") {
                Some(70 + arch_bonus)
            } else {
                None
            }
        }
        _ => {
            if lc.ends_with(".appimage") {
                Some(100 + arch_bonus)
            } else if lc.ends_with(".deb") {
                Some(85 + arch_bonus)
            } else if lc.ends_with(".rpm") {
                Some(70 + arch_bonus)
            } else {
                None
            }
        }
    }
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_check_github_update() -> Result<GithubUpdateCheckResult, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(12))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(GITHUB_RELEASES_API_URL)
        .header("User-Agent", format!("Note-Book/{current}"))
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("Impossible de contacter GitHub : {e}"))?;

    if resp.status().as_u16() == 404 {
        return Ok(GithubUpdateCheckResult {
            current_version: current.clone(),
            latest_version: current,
            update_available: false,
            release_name: "Aucune release publiée".to_string(),
            release_notes: String::new(),
            html_url: "https://github.com/papaabdoulayediallo2-dev/note-book/releases".to_string(),
            published_at: String::new(),
            download_url: None,
            asset_name: None,
            asset_size: None,
        });
    }
    if !resp.status().is_success() {
        return Err(format!("GitHub Releases HTTP {}", resp.status()));
    }

    let release: GithubApiRelease = resp
        .json()
        .await
        .map_err(|e| format!("Réponse GitHub invalide : {e}"))?;

    let latest = release.tag_name.trim_start_matches(['v', 'V']).to_string();
    let update_available = is_newer_semver(&current, &latest);

    let best_asset = release
        .assets
        .iter()
        .filter_map(|a| score_asset_for_platform(&a.name).map(|score| (score, a)))
        .max_by_key(|(score, _)| *score)
        .map(|(_, a)| a);

    Ok(GithubUpdateCheckResult {
        current_version: current,
        latest_version: latest,
        update_available,
        release_name: release.name.unwrap_or_else(|| release.tag_name.clone()),
        release_notes: release.body.unwrap_or_default(),
        html_url: release.html_url,
        published_at: release.published_at.unwrap_or_default(),
        download_url: best_asset.map(|a| a.browser_download_url.clone()),
        asset_name: best_asset.map(|a| a.name.clone()),
        asset_size: best_asset.and_then(|a| a.size),
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_download_and_install_update(
    download_url: String,
    asset_name: String,
) -> Result<String, String> {
    let ok_host = download_url.starts_with("https://github.com/")
        || download_url.starts_with("https://objects.githubusercontent.com/")
        || download_url.starts_with("https://release-assets.githubusercontent.com/");
    if !ok_host {
        return Err("URL de téléchargement GitHub non autorisée.".to_string());
    }

    let clean_name: String = asset_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let fname = if clean_name.is_empty() {
        "Note-Book-update.bin".to_string()
    } else {
        clean_name
    };

    let dir = std::env::temp_dir().join("notebook-updates");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let dest = dir.join(&fname);

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(300))
        .build()
        .map_err(|e| e.to_string())?;
    let bytes = client
        .get(&download_url)
        .header("User-Agent", "Note-Book-Updater")
        .send()
        .await
        .map_err(|e| format!("Échec téléchargement mise à jour : {e}"))?
        .error_for_status()
        .map_err(|e| format!("Erreur serveur GitHub : {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Lecture flux impossible : {e}"))?;

    if bytes.is_empty() {
        return Err("Fichier de mise à jour vide.".to_string());
    }
    std::fs::write(&dest, &bytes).map_err(|e| format!("Écriture installeur impossible : {e}"))?;

    #[cfg(target_os = "windows")]
    {
        if fname.to_ascii_lowercase().ends_with(".msi") {
            std::process::Command::new("msiexec")
                .args(["/i", &dest.to_string_lossy()])
                .spawn()
                .map_err(|e| format!("Lancement MSI impossible : {e}"))?;
        } else {
            std::process::Command::new(&dest)
                .spawn()
                .map_err(|e| format!("Lancement installeur impossible : {e}"))?;
        }
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dest)
            .spawn()
            .map_err(|e| format!("Ouverture DMG impossible : {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("chmod")
            .args(["+x", &dest.to_string_lossy()])
            .status();
        let opened = std::process::Command::new("xdg-open").arg(&dest).spawn();
        if opened.is_err() {
            let _ = std::process::Command::new(&dest).spawn();
        }
    }

    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_get_office_engine_status() -> Result<crate::notes_studio::office_engine::OfficeEngineStatus, String> {
    Ok(crate::notes_studio::office_engine::get_office_engine_status())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_install_office_engine(
    app: AppHandle,
) -> Result<crate::notes_studio::office_engine::OfficeEngineStatus, String> {
    crate::notes_studio::office_engine::install_managed_office_engine(Some(app)).await
}

#[tauri::command(rename_all = "snake_case")]
pub fn notes_remove_office_engine() -> Result<crate::notes_studio::office_engine::OfficeEngineStatus, String> {
    crate::notes_studio::office_engine::remove_managed_office_engine()
}

#[tauri::command(rename_all = "snake_case")]
pub async fn notes_parse_spreadsheet_bytes(
    filename: String,
    base64_data: String,
) -> Result<Vec<crate::notes_studio::docs_viewer::SheetData>, String> {
    tokio::task::spawn_blocking(move || {
        crate::notes_studio::docs_viewer::parse_spreadsheet_bytes_base64(&filename, &base64_data)
    })
    .await
    .map_err(|e| e.to_string())?
}

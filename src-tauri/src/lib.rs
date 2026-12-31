pub mod commands;
pub mod crypto_utils;
pub mod notes_studio;
pub mod pdf_helper;
pub mod storage;
pub mod window_theme;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    use tauri::Manager;
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            #[cfg(target_os = "macos")]
            {
                use tauri::menu::{MenuBuilder, PredefinedMenuItem, SubmenuBuilder};
                let app_submenu = SubmenuBuilder::new(app, "Note-Book")
                    .item(&PredefinedMenuItem::about(app, Some("À propos de Note-Book"), None)?)
                    .separator()
                    .item(&PredefinedMenuItem::services(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::hide(app, None)?)
                    .item(&PredefinedMenuItem::hide_others(app, None)?)
                    .item(&PredefinedMenuItem::show_all(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::quit(app, Some("Quitter Note-Book"))?)
                    .build()?;
                let edit_submenu = SubmenuBuilder::new(app, "Édition")
                    .item(&PredefinedMenuItem::undo(app, None)?)
                    .item(&PredefinedMenuItem::redo(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::cut(app, None)?)
                    .item(&PredefinedMenuItem::copy(app, None)?)
                    .item(&PredefinedMenuItem::paste(app, None)?)
                    .item(&PredefinedMenuItem::select_all(app, None)?)
                    .build()?;
                let window_submenu = SubmenuBuilder::new(app, "Fenêtre")
                    .item(&PredefinedMenuItem::minimize(app, None)?)
                    .item(&PredefinedMenuItem::maximize(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::close_window(app, None)?)
                    .build()?;
                let menu = MenuBuilder::new(app)
                    .item(&app_submenu)
                    .item(&edit_submenu)
                    .item(&window_submenu)
                    .build()?;
                app.set_menu(menu)?;
            }

            if let Some(main_win) = app.get_webview_window("main") {
                crate::window_theme::configure_native_webview(&main_win);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::notes_studio::notes_get_workspace,
            commands::notes_studio::notes_search,
            commands::notes_studio::notes_create,
            commands::notes_studio::notes_get_or_create_journal_today,
            commands::notes_studio::notes_save,
            commands::notes_studio::notes_set_flags,
            commands::notes_studio::notes_set_page_meta,
            commands::notes_studio::notes_create_folder,
            commands::notes_studio::notes_rename_folder,
            commands::notes_studio::notes_delete_folder,
            commands::notes_studio::notes_move_notes_to_folder,
            commands::notes_studio::notes_delete_permanently,
            commands::notes_studio::notes_empty_trash,
            commands::notes_studio::notes_set_tag_meta,
            commands::notes_studio::notes_rename_tag,
            commands::notes_studio::notes_save_config,
            commands::notes_studio::notes_get_backlinks,
            commands::notes_studio::notes_save_snapshot,
            commands::notes_studio::notes_restore_revision,
            commands::notes_studio::notes_set_word_goal,
            commands::notes_studio::notes_duplicate,
            commands::notes_studio::notes_merge,
            commands::notes_studio::notes_toggle_task_line,
            commands::notes_studio::notes_save_template,
            commands::notes_studio::notes_delete_template,
            commands::notes_studio::notes_backup_workspace_zip,
            commands::notes_studio::notes_export_wiki_book,
            commands::notes_studio::notes_export_folder_booklet,
            commands::notes_studio::notes_lock,
            commands::notes_studio::notes_unlock,
            commands::notes_studio::notes_save_locked,
            commands::notes_studio::notes_add_attachment_file,
            commands::notes_studio::notes_add_attachment_data_url,
            commands::notes_studio::notes_update_attachment_image,
            commands::notes_studio::notes_run_attachment_ocr,
            commands::notes_studio::notes_remove_attachment,
            commands::notes_studio::notes_read_attachment_data_url,
            commands::notes_studio::notes_scan_wia_attachment,
            commands::notes_studio::notes_fetch_link_preview,
            commands::notes_studio::notes_export_file,
            commands::notes_studio::notes_save_jpg_export,
            commands::notes_studio::notes_import_file,
            commands::notes_studio::notes_open_detached_window,
            commands::notes_studio::notes_save_notion_databases,
            commands::notes_studio::notes_save_synced_block,
            commands::notes_studio::notes_save_canvases,
            commands::notes_studio::notes_send_desktop_notification,
            commands::notes_studio::notes_open_vault_folder,
            commands::notes_studio::notes_reset_default_vault,
            commands::notes_studio::notes_reload_vault_from_disk,
            commands::notes_studio::notes_import_vault_bulk,
            commands::notes_studio::notes_get_sync_config,
            commands::notes_studio::notes_save_sync_config,
            commands::notes_studio::notes_sync_git_status,
            commands::notes_studio::notes_sync_git_run,
            commands::notes_studio::notes_sync_webdav_push,
            commands::notes_studio::notes_sync_webdav_pull,
            commands::notes_studio::notes_publish_github_gist,
            commands::notes_studio::notes_list_mounted_folders,
            commands::notes_studio::notes_mount_external_folder,
            commands::notes_studio::notes_unmount_external_folder,
            commands::notes_studio::notes_read_external_doc,
            commands::notes_studio::notes_save_external_text_file,
            commands::notes_studio::notes_list_mounted_files,
            commands::notes_studio::notes_search_external_docs,
            commands::notes_studio::notes_mount_external_files,
            commands::notes_studio::notes_unmount_external_file,
            commands::notes_studio::notes_add_pc_files_to_folder,
            commands::notes_studio::notes_add_pc_file_data_url_to_folder,
            commands::notes_studio::notes_move_pc_file_to_folder,
            commands::notes_studio::notes_remove_pc_file_from_folder,
            commands::notes_studio::notes_read_external_raw_b64,
            commands::notes_studio::notes_render_office_to_pdf,
            commands::notes_studio::notes_check_github_update,
            commands::notes_studio::notes_download_and_install_update,
            commands::notes_studio::notes_get_office_engine_status,
            commands::notes_studio::notes_install_office_engine,
            commands::notes_studio::notes_remove_office_engine,
            commands::notes_studio::notes_parse_spreadsheet_bytes,
            commands::snippets_and_os::list_snippets,
            commands::snippets_and_os::save_snippet,
            commands::snippets_and_os::delete_snippet,
            commands::snippets_and_os::get_text_expander_config,
            commands::snippets_and_os::expand_snippet_for_editor,
            commands::snippets_and_os::copy_text_to_clipboard,
            commands::snippets_and_os::open_file_in_os,
            commands::snippets_and_os::reveal_in_explorer,
            commands::snippets_and_os::set_window_theme_chrome,
            commands::snippets_and_os::whisper_get_status,
            commands::snippets_and_os::whisper_download_engine,
            commands::snippets_and_os::whisper_download_model,
            commands::snippets_and_os::whisper_transcribe_wav_b64,
            commands::snippets_and_os::whisper_start_dictation,
            commands::snippets_and_os::whisper_stop_and_transcribe,
            commands::snippets_and_os::whisper_cancel_dictation,
            commands::algo_video_studio::algo_video_ffmpeg_status,
            commands::algo_video_studio::algo_video_ffmpeg_install,
            commands::algo_video_studio::algo_video_ffmpeg_start,
            commands::algo_video_studio::algo_video_ffmpeg_push_frames,
            commands::algo_video_studio::algo_video_ffmpeg_finish,
            commands::algo_video_studio::algo_video_ffmpeg_abort,
            commands::spellcheck::spellcheck_word_suggestions,
            commands::spellcheck::spellcheck_add_to_dictionary,
        ])
        .run(tauri::generate_context!())
        .expect("Erreur démarrage Note-Book");
}

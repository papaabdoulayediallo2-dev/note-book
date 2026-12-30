use crate::storage;
use crate::window_theme::{sync_windows_theme_chrome, WindowThemeChrome};
use chrono::Local;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Snippet {
    pub id: String,
    pub name: String,
    pub keyword: String,
    pub content: String,
    pub category: String,
    #[serde(default)]
    pub auto_expand: Option<bool>,
    #[serde(default)]
    pub usage_count: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TextExpanderConfig {
    pub enabled: bool,
    pub trigger_mode: String,
    pub char_delay_ms: u64,
    pub backspace_delay_ms: u64,
    pub paste_mode: String,
    #[serde(default)]
    pub form_opacity: Option<u8>,
}

impl Default for TextExpanderConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            trigger_mode: "instant".to_string(),
            char_delay_ms: 4,
            backspace_delay_ms: 4,
            paste_mode: "auto".to_string(),
            form_opacity: Some(94),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnippetFormField {
    pub key: String,
    pub label: String,
    pub default_value: String,
    pub multiline: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExpandSnippetResult {
    pub snippet_name: String,
    pub expanded: String,
    pub raw_content: String,
    pub pending_fields: Vec<SnippetFormField>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WhisperStatusResult {
    pub engine_available: bool,
    pub downloaded_models: Vec<String>,
    pub active_model: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WhisperTranscriptResult {
    pub text: String,
    pub duration_ms: u64,
}

fn snippets_path() -> PathBuf {
    storage::app_data_dir().join("snippets.json")
}

fn load_snippets_list() -> Vec<Snippet> {
    let p = snippets_path();
    if let Some(list) = storage::load_json::<Vec<Snippet>>(&p) {
        return list;
    }
    let seeded = vec![Snippet {
        id: "snip_sig".to_string(),
        name: "Signature rapide".to_string(),
        keyword: ";sig".to_string(),
        content: "Cordialement,\nNote-Book · {{date}}".to_string(),
        category: "Général".to_string(),
        auto_expand: Some(true),
        usage_count: Some(0),
    }];
    let _ = storage::save_json_atomic(&p, &seeded);
    seeded
}

#[tauri::command(rename_all = "snake_case")]
pub fn list_snippets() -> Vec<Snippet> {
    load_snippets_list()
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_snippet(app: AppHandle, snippet: Snippet) -> Result<Vec<Snippet>, String> {
    let mut list = load_snippets_list();
    let mut item = snippet;
    if item.id.trim().is_empty() {
        item.id = format!("snip_{}", &uuid::Uuid::new_v4().to_string()[..8]);
    }
    if let Some(existing) = list.iter_mut().find(|s| s.id == item.id) {
        *existing = item;
    } else {
        list.push(item);
    }
    storage::save_json_atomic(&snippets_path(), &list)?;
    let _ = app.emit("snippets-updated", &list);
    Ok(list)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_snippet(app: AppHandle, id: String) -> Result<Vec<Snippet>, String> {
    let list: Vec<Snippet> = load_snippets_list()
        .into_iter()
        .filter(|s| s.id != id)
        .collect();
    storage::save_json_atomic(&snippets_path(), &list)?;
    let _ = app.emit("snippets-updated", &list);
    Ok(list)
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_text_expander_config() -> TextExpanderConfig {
    TextExpanderConfig::default()
}

#[tauri::command(rename_all = "snake_case")]
pub fn expand_snippet_for_editor(id: String) -> Result<ExpandSnippetResult, String> {
    let item = load_snippets_list()
        .into_iter()
        .find(|s| s.id == id)
        .ok_or_else(|| "Raccourci introuvable.".to_string())?;
    let now = Local::now();
    let expanded = item
        .content
        .replace("{{date}}", &now.format("%d/%m/%Y").to_string())
        .replace("{{heure}}", &now.format("%H:%M").to_string())
        .replace("{{datetime}}", &now.format("%d/%m/%Y %H:%M").to_string())
        .replace("{{uuid}}", &uuid::Uuid::new_v4().to_string());
    Ok(ExpandSnippetResult {
        snippet_name: item.name,
        expanded,
        raw_content: item.content,
        pending_fields: Vec::new(),
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn copy_text_to_clipboard(text: String, _auto_paste: Option<bool>) -> Result<(), String> {
    let mut cb = arboard::Clipboard::new().map_err(|e| format!("Presse-papiers indisponible : {e}"))?;
    cb.set_text(text).map_err(|e| format!("Copie impossible : {e}"))?;
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn open_file_in_os(path: String) -> Result<String, String> {
    let p = PathBuf::from(&path);
    if !p.exists() {
        return Err(format!("Fichier introuvable : {path}"));
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &path])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(path)
}

#[tauri::command(rename_all = "snake_case")]
pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let target = PathBuf::from(&path)
            .parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| PathBuf::from(&path));
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn set_window_theme_chrome(
    app: AppHandle,
    bg_hex: String,
    text_hex: String,
    border_hex: String,
    is_light: bool,
) {
    sync_windows_theme_chrome(
        &app,
        WindowThemeChrome {
            bg_hex,
            text_hex,
            border_hex,
            is_light,
        },
    );
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_get_status() -> WhisperStatusResult {
    WhisperStatusResult {
        engine_available: false,
        downloaded_models: Vec::new(),
        active_model: String::new(),
    }
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_download_engine() -> Result<(), String> {
    Err("Dictée Whisper hors ligne non activée dans ce build autonome.".to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_download_model(_model_id: String) -> Result<(), String> {
    Err("Dictée Whisper hors ligne non activée dans ce build autonome.".to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_start_dictation(_audio_source: Option<String>) -> Result<(), String> {
    Err("Dictée Whisper hors ligne non activée dans ce build autonome.".to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_stop_and_transcribe() -> Result<WhisperTranscriptResult, String> {
    Ok(WhisperTranscriptResult {
        text: String::new(),
        duration_ms: 0,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_cancel_dictation() -> Result<(), String> {
    Ok(())
}

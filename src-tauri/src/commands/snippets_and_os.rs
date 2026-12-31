use crate::storage;
use crate::window_theme::{sync_windows_theme_chrome, WindowThemeChrome};
use base64::{engine::general_purpose::STANDARD as B64_STD, Engine as _};
use chrono::Local;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};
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

fn is_date_dynamic_token(raw_inner: &str) -> bool {
    let trimmed = raw_inner.trim();
    let head = trimmed
        .split(':')
        .next()
        .unwrap_or(trimmed)
        .trim()
        .to_ascii_lowercase();
    let rest = if let Some(r) = head.strip_prefix("iso_date") {
        r
    } else if let Some(r) = head.strip_prefix("date") {
        r
    } else {
        return false;
    };
    if rest.is_empty() {
        return true;
    }
    if !rest.starts_with('+') && !rest.starts_with('-') {
        return false;
    }
    let num_unit = rest[1..].trim();
    if num_unit.len() < 2 {
        return false;
    }
    let unit = num_unit.chars().last().unwrap_or(' ');
    let digits = &num_unit[..num_unit.len() - unit.len_utf8()].trim();
    !digits.is_empty()
        && digits.chars().all(|c| c.is_ascii_digit())
        && matches!(unit, 'j' | 'd' | 's' | 'w' | 'm' | 'a' | 'y')
}

fn is_random_dynamic_token(raw_inner: &str) -> bool {
    let trimmed = raw_inner.trim();
    let mut parts = trimmed.splitn(2, ':');
    let prefix = parts.next().unwrap_or("").trim().to_ascii_lowercase();
    if !matches!(prefix.as_str(), "rand" | "pin" | "mdp" | "password") {
        return false;
    }
    match parts.next() {
        None => true,
        Some(len_s) => {
            let t = len_s.trim();
            !t.is_empty() && t.chars().all(|c| c.is_ascii_digit())
        }
    }
}

fn is_builtin_dynamic_token(raw_inner: &str) -> bool {
    let trimmed = raw_inner.trim();
    let lower = trimmed.to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "date"
            | "iso_date"
            | "heure"
            | "time"
            | "datetime"
            | "timestamp"
            | "epoch"
            | "jour"
            | "mois"
            | "annee"
            | "année"
            | "year"
            | "semaine"
            | "week"
            | "uuid"
            | "uuid_short"
            | "username"
            | "hostname"
            | "clipboard"
            | "clip_trim"
            | "clip_upper"
            | "clip_lower"
    ) || is_date_dynamic_token(trimmed)
        || is_random_dynamic_token(trimmed)
}

fn parse_form_placeholder(raw_inner: &str) -> Option<SnippetFormField> {
    let trimmed = raw_inner.trim();
    if trimmed.is_empty() || is_builtin_dynamic_token(trimmed) {
        return None;
    }
    let (left_raw, default_value) = match trimmed.find('|') {
        Some(i) => (trimmed[..i].trim(), trimmed[i + 1..].to_string()),
        None => (trimmed, String::new()),
    };
    if left_raw.is_empty() {
        return None;
    }
    let lower_left = left_raw.to_ascii_lowercase();
    let mut label = left_raw.to_string();
    let mut multiline = false;
    if lower_left.starts_with("form:") {
        label = left_raw[5..].trim().to_string();
    } else if lower_left.starts_with("form_text:") || lower_left.starts_with("area:") {
        if let Some(c) = left_raw.find(':') {
            label = left_raw[c + 1..].trim().to_string();
            multiline = true;
        }
    } else if lower_left.ends_with(":multi")
        || lower_left.ends_with(":multiline")
        || lower_left.ends_with(":area")
    {
        if let Some(c) = left_raw.rfind(':') {
            label = left_raw[..c].trim().to_string();
            multiline = true;
        }
    }
    if label.is_empty() {
        return None;
    }
    Some(SnippetFormField {
        key: label.to_ascii_lowercase(),
        label,
        default_value,
        multiline,
    })
}

fn extract_form_fields_from_template(content: &str) -> Vec<SnippetFormField> {
    let mut fields = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let Ok(re) = regex::Regex::new(r"\{\{([^{}]+)\}\}") else {
        return fields;
    };
    for caps in re.captures_iter(content) {
        let Some(inner) = caps.get(1).map(|m| m.as_str()) else {
            continue;
        };
        if let Some(f) = parse_form_placeholder(inner) {
            if seen.insert(f.key.clone()) {
                fields.push(f);
            }
        }
    }
    fields
}

fn random_token_string(prefix: &str, len: usize) -> String {
    let charset: &[u8] = match prefix {
        "pin" => b"0123456789",
        "mdp" | "password" => b"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*",
        _ => b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
    };
    let mut bytes = vec![0u8; len];
    let _ = getrandom::getrandom(&mut bytes);
    bytes
        .into_iter()
        .map(|b| charset[(b as usize) % charset.len()] as char)
        .collect()
}

fn resolve_builtin_dynamic_token(raw_inner: &str) -> Option<String> {
    use chrono::Datelike;
    let trimmed = raw_inner.trim();
    let lower = trimmed.to_ascii_lowercase();
    let now = Local::now();
    let fr_days = [
        "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche",
    ];
    let fr_months = [
        "janvier", "février", "mars", "avril", "mai", "juin",
        "juillet", "août", "septembre", "octobre", "novembre", "décembre",
    ];

    if is_date_dynamic_token(trimmed) {
        let mut split = trimmed.splitn(2, ':');
        let head = split.next().unwrap_or("").trim().to_ascii_lowercase();
        let fmt_opt = split.next().map(|s| s.trim());
        let is_iso = head.starts_with("iso_date");
        let rest = if is_iso {
            &head["iso_date".len()..]
        } else {
            &head["date".len()..]
        };
        let target_dt = if rest.is_empty() {
            now
        } else {
            let sign: i64 = if rest.starts_with('-') { -1 } else { 1 };
            let unit = rest.chars().last().unwrap_or('j');
            let n = rest[1..rest.len() - unit.len_utf8()]
                .trim()
                .parse::<i64>()
                .unwrap_or(0)
                * sign;
            match unit {
                'j' | 'd' => now + chrono::Duration::days(n),
                's' | 'w' => now + chrono::Duration::weeks(n),
                'm' => now + chrono::Duration::days(n * 30),
                'a' | 'y' => now + chrono::Duration::days(n * 365),
                _ => now,
            }
        };
        if let Some(fmt) = fmt_opt {
            let month_name = fr_months[(target_dt.month0() as usize).min(11)];
            let day_name = fr_days[target_dt.weekday().num_days_from_monday() as usize];
            return Some(
                fmt.replace("YYYY", &target_dt.format("%Y").to_string())
                    .replace("MMMM", month_name)
                    .replace("MM", &target_dt.format("%m").to_string())
                    .replace("DD", &target_dt.format("%d").to_string())
                    .replace("dddd", day_name)
                    .replace("HH", &target_dt.format("%H").to_string())
                    .replace("mm", &target_dt.format("%M").to_string()),
            );
        }
        return Some(if is_iso {
            target_dt.format("%Y-%m-%d").to_string()
        } else {
            target_dt.format("%d/%m/%Y").to_string()
        });
    }

    match lower.as_str() {
        "heure" | "time" => Some(now.format("%H:%M").to_string()),
        "datetime" => Some(now.format("%d/%m/%Y %H:%M").to_string()),
        "timestamp" | "epoch" => Some(now.timestamp().to_string()),
        "jour" => Some(fr_days[now.weekday().num_days_from_monday() as usize].to_string()),
        "mois" => Some(fr_months[(now.month0() as usize).min(11)].to_string()),
        "annee" | "année" | "year" => Some(now.format("%Y").to_string()),
        "semaine" | "week" => Some(now.iso_week().week().to_string()),
        "uuid" => Some(uuid::Uuid::new_v4().to_string()),
        "uuid_short" => Some(uuid::Uuid::new_v4().to_string().chars().take(8).collect()),
        "clipboard" | "clip_trim" | "clip_upper" | "clip_lower" => {
            let text = arboard::Clipboard::new()
                .ok()
                .and_then(|mut c| c.get_text().ok())
                .unwrap_or_default();
            Some(match lower.as_str() {
                "clip_trim" => text.trim().to_string(),
                "clip_upper" => text.trim().to_ascii_uppercase(),
                "clip_lower" => text.trim().to_ascii_lowercase(),
                _ => text,
            })
        }
        "username" => Some(
            std::env::var("USERNAME")
                .or_else(|_| std::env::var("USER"))
                .unwrap_or_else(|_| "Note-Book".to_string()),
        ),
        "hostname" => Some(
            std::env::var("COMPUTERNAME")
                .or_else(|_| std::env::var("HOSTNAME"))
                .unwrap_or_else(|_| "localhost".to_string()),
        ),
        _ if is_random_dynamic_token(trimmed) => {
            let mut split = trimmed.splitn(2, ':');
            let prefix = split.next().unwrap_or("rand").trim().to_ascii_lowercase();
            let default_len = match prefix.as_str() {
                "pin" => 6,
                "mdp" | "password" => 16,
                _ => 8,
            };
            let len = split
                .next()
                .and_then(|s| s.trim().parse::<usize>().ok())
                .unwrap_or(default_len)
                .clamp(1, 64);
            Some(random_token_string(&prefix, len))
        }
        _ => None,
    }
}

#[tauri::command(rename_all = "snake_case")]
pub fn expand_snippet_for_editor(
    id: String,
    form_values: Option<std::collections::HashMap<String, String>>,
) -> Result<ExpandSnippetResult, String> {
    let item = load_snippets_list()
        .into_iter()
        .find(|s| s.id == id)
        .ok_or_else(|| "Raccourci introuvable.".to_string())?;

    let pending_fields = extract_form_fields_from_template(&item.content);
    if !pending_fields.is_empty() && form_values.is_none() {
        return Ok(ExpandSnippetResult {
            snippet_name: item.name,
            expanded: item.content.clone(),
            raw_content: item.content,
            pending_fields,
        });
    }

    let values_map = form_values.unwrap_or_default();
    let expanded = if let Ok(re) = regex::Regex::new(r"\{\{([^{}]+)\}\}") {
        re.replace_all(&item.content, |caps: &regex::Captures| {
            let full = caps.get(0).map(|m| m.as_str()).unwrap_or("");
            let inner = caps.get(1).map(|m| m.as_str()).unwrap_or("");
            if let Some(f) = parse_form_placeholder(inner) {
                return values_map
                    .get(&f.key)
                    .cloned()
                    .unwrap_or(f.default_value);
            }
            resolve_builtin_dynamic_token(inner).unwrap_or_else(|| full.to_string())
        })
        .into_owned()
    } else {
        item.content.clone()
    };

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

const WHISPER_RELEASES_API_URL: &str =
    "https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=10";
const WHISPER_WIN_ZIP_FALLBACK_URL: &str =
    "https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip";

fn whisper_bin_dir() -> PathBuf {
    storage::app_data_dir().join("whisper").join("bin")
}

fn whisper_models_dir() -> PathBuf {
    storage::app_data_dir().join("whisper").join("models")
}

fn find_whisper_exe() -> Option<PathBuf> {
    let bin = whisper_bin_dir();
    let names: &[&str] = if cfg!(target_os = "windows") {
        &["whisper-cli.exe", "main.exe", "whisper.exe"]
    } else {
        &["whisper-cli", "whisper", "main"]
    };
    for name in names {
        let direct = bin.join(name);
        if direct.is_file() {
            return Some(direct);
        }
    }
    if let Ok(entries) = fs::read_dir(&bin) {
        for ent in entries.flatten() {
            let p = ent.path();
            if p.is_dir() {
                for name in names {
                    let cand = p.join(name);
                    if cand.is_file() {
                        return Some(cand);
                    }
                }
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        for sys_path in [
            "/opt/homebrew/bin/whisper-cli",
            "/usr/local/bin/whisper-cli",
            "/usr/bin/whisper-cli",
        ] {
            let p = PathBuf::from(sys_path);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

fn model_filename_for_id(model_id: &str) -> Option<&'static str> {
    match model_id.trim().to_ascii_lowercase().as_str() {
        "tiny" => Some("ggml-tiny.bin"),
        "base" => Some("ggml-base.bin"),
        "small" => Some("ggml-small.bin"),
        "medium" => Some("ggml-medium.bin"),
        _ => None,
    }
}

fn list_downloaded_whisper_models() -> Vec<String> {
    let dir = whisper_models_dir();
    let mut found = Vec::new();
    for id in ["tiny", "base", "small", "medium"] {
        if let Some(fname) = model_filename_for_id(id)
            && dir.join(fname).is_file()
        {
            found.push(id.to_string());
        }
    }
    found
}

fn build_whisper_http_client(timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .user_agent("NoteBook/1.1.3")
        .build()
        .map_err(|e| format!("Client HTTP Whisper impossible : {e}"))
}

fn sanitize_whisper_output(raw: &str) -> String {
    let mut parts = Vec::new();
    for line in raw.lines() {
        let mut t = line.trim();
        while t.starts_with('[') {
            if let Some(idx) = t.find(']') {
                let tag = &t[..=idx];
                if tag.contains("-->")
                    || tag.eq_ignore_ascii_case("[BLANK_AUDIO]")
                    || tag.eq_ignore_ascii_case("[SILENCE]")
                    || tag.eq_ignore_ascii_case("[MUSIC]")
                    || tag.eq_ignore_ascii_case("[INAUDIBLE]")
                {
                    t = t[idx + 1..].trim();
                    continue;
                }
            }
            break;
        }
        if !t.is_empty() {
            parts.push(t);
        }
    }
    parts.join(" ").trim().to_string()
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_get_status() -> WhisperStatusResult {
    let downloaded_models = list_downloaded_whisper_models();
    let active_model = if downloaded_models.iter().any(|m| m == "base") {
        "base".to_string()
    } else {
        downloaded_models.first().cloned().unwrap_or_default()
    };
    WhisperStatusResult {
        engine_available: find_whisper_exe().is_some(),
        downloaded_models,
        active_model,
    }
}

#[tauri::command(rename_all = "snake_case")]
pub async fn whisper_download_engine() -> Result<WhisperStatusResult, String> {
    if find_whisper_exe().is_some() {
        return Ok(whisper_get_status());
    }

    #[cfg(target_os = "macos")]
    {
        let status = tokio::task::spawn_blocking(|| {
            Command::new("brew").args(["install", "whisper-cpp"]).status()
        })
        .await
        .map_err(|e| format!("Erreur installation Homebrew : {e}"))?;
        if status.map(|s| s.success()).unwrap_or(false) && find_whisper_exe().is_some() {
            return Ok(whisper_get_status());
        }
        return Err(
            "Installez whisper-cpp sur macOS via Homebrew : `brew install whisper-cpp`.".to_string(),
        );
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        return Err(
            "Installez `whisper-cli` (whisper.cpp) via votre gestionnaire de paquets Linux puis réessayez."
                .to_string(),
        );
    }

    #[cfg(target_os = "windows")]
    {
        let client = build_whisper_http_client(180)?;
        let mut download_url = WHISPER_WIN_ZIP_FALLBACK_URL.to_string();
        if let Ok(resp) = client
            .get(WHISPER_RELEASES_API_URL)
            .header("Accept", "application/vnd.github+json")
            .send()
            .await
            && resp.status().is_success()
            && let Ok(json) = resp.json::<serde_json::Value>().await
            && let Some(arr) = json.as_array()
        {
            'outer: for rel in arr {
                if rel.get("draft").and_then(|v| v.as_bool()).unwrap_or(false) {
                    continue;
                }
                if let Some(assets) = rel.get("assets").and_then(|v| v.as_array()) {
                    for asset in assets {
                        let name = asset.get("name").and_then(|v| v.as_str()).unwrap_or("");
                        if name.eq_ignore_ascii_case("whisper-bin-x64.zip")
                            && let Some(url) = asset.get("browser_download_url").and_then(|v| v.as_str())
                            && url.starts_with("https://")
                        {
                            download_url = url.to_string();
                            break 'outer;
                        }
                    }
                }
            }
        }

        let resp = client
            .get(&download_url)
            .send()
            .await
            .map_err(|e| format!("Téléchargement moteur Whisper échoué : {e}"))?;
        if !resp.status().is_success() {
            return Err(format!(
                "Téléchargement moteur Whisper HTTP {}",
                resp.status()
            ));
        }
        let zip_bytes = resp
            .bytes()
            .await
            .map_err(|e| format!("Lecture archive Whisper échouée : {e}"))?
            .to_vec();

        tokio::task::spawn_blocking(move || -> Result<(), String> {
            let target_dir = whisper_bin_dir();
            fs::create_dir_all(&target_dir)
                .map_err(|e| format!("Création dossier Whisper impossible : {e}"))?;
            let mut archive = zip::ZipArchive::new(Cursor::new(zip_bytes))
                .map_err(|e| format!("Archive ZIP Whisper invalide : {e}"))?;
            for i in 0..archive.len() {
                let mut file = archive
                    .by_index(i)
                    .map_err(|e| format!("Lecture ZIP Whisper impossible : {e}"))?;
                let raw_name = file.name().replace('\\', "/");
                if raw_name.is_empty() || raw_name.contains("..") || file.is_dir() {
                    continue;
                }
                let file_name = Path::new(&raw_name)
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_default();
                let low = file_name.to_ascii_lowercase();
                if !file_name.is_empty() && (low.ends_with(".exe") || low.ends_with(".dll")) {
                    let mut buf = Vec::new();
                    file.read_to_end(&mut buf)
                        .map_err(|e| format!("Extraction {} impossible : {e}", file_name))?;
                    let out_path = target_dir.join(&file_name);
                    fs::write(&out_path, &buf)
                        .map_err(|e| format!("Écriture {} impossible : {e}", out_path.display()))?;
                }
            }
            if find_whisper_exe().is_none() {
                return Err("Archive extraite mais whisper-cli.exe introuvable.".to_string());
            }
            Ok(())
        })
        .await
        .map_err(|e| format!("Thread extraction Whisper échoué : {e}"))??;

        Ok(whisper_get_status())
    }
}

#[tauri::command(rename_all = "snake_case")]
pub async fn whisper_download_model(model_id: String) -> Result<WhisperStatusResult, String> {
    let fname = model_filename_for_id(&model_id)
        .ok_or_else(|| format!("Modèle Whisper inconnu : {model_id}"))?;
    let dir = whisper_models_dir();
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Création dossier modèles impossible : {e}"))?;
    let dest = dir.join(fname);
    if dest.is_file() {
        return Ok(whisper_get_status());
    }

    let url = format!("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/{fname}");
    let client = build_whisper_http_client(600)?;
    let mut resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Téléchargement modèle {model_id} échoué : {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("HuggingFace HTTP {} pour {fname}", resp.status()));
    }

    let tmp = dir.join(format!("{fname}.part"));
    let mut file = fs::File::create(&tmp)
        .map_err(|e| format!("Création fichier modèle temporaire impossible : {e}"))?;
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("Flux téléchargement modèle interrompu : {e}"))?
    {
        file.write_all(&chunk)
            .map_err(|e| format!("Écriture modèle impossible : {e}"))?;
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);
    fs::rename(&tmp, &dest)
        .map_err(|e| format!("Finalisation fichier modèle impossible : {e}"))?;

    Ok(whisper_get_status())
}

#[tauri::command(rename_all = "snake_case")]
pub async fn whisper_transcribe_wav_b64(
    wav_b64: String,
    language: Option<String>,
) -> Result<WhisperTranscriptResult, String> {
    let exe = find_whisper_exe()
        .ok_or_else(|| "Moteur Whisper non installé. Cliquez sur Installer Whisper.".to_string())?;
    let models = list_downloaded_whisper_models();
    let model_id = if models.iter().any(|m| m == "base") {
        "base".to_string()
    } else {
        models.first().cloned().ok_or_else(|| {
            "Aucun modèle Whisper installé. Téléchargez le modèle base.".to_string()
        })?
    };
    let fname = model_filename_for_id(&model_id).unwrap();
    let model_path = whisper_models_dir().join(fname);

    let wav_bytes = B64_STD
        .decode(wav_b64.trim())
        .map_err(|e| format!("Données audio WAV invalides : {e}"))?;
    if wav_bytes.len() < 4000 {
        return Err("Enregistrement trop court (< 0.1s).".to_string());
    }

    let lang = language
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("fr")
        .to_string();

    tokio::task::spawn_blocking(move || -> Result<WhisperTranscriptResult, String> {
        let t0 = Instant::now();
        let wav_path = std::env::temp_dir().join(format!(
            "notebook_whisper_{}.wav",
            Local::now().format("%Y%m%d_%H%M%S_%3f")
        ));
        fs::write(&wav_path, &wav_bytes)
            .map_err(|e| format!("Écriture WAV temporaire impossible : {e}"))?;

        let mut cmd = Command::new(&exe);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000);
        }
        if let Some(dir) = exe.parent() {
            cmd.current_dir(dir);
        }
        let output = cmd
            .arg("-m")
            .arg(&model_path)
            .arg("-f")
            .arg(&wav_path)
            .arg("-l")
            .arg(&lang)
            .arg("-nt")
            .output()
            .map_err(|e| format!("Exécution whisper-cli impossible : {e}"));
        let _ = fs::remove_file(&wav_path);

        let output = output?;
        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            return Err(format!(
                "Whisper a échoué : {}",
                stderr.chars().take(240).collect::<String>()
            ));
        }
        let stdout = String::from_utf8_lossy(&output.stdout);
        let text = sanitize_whisper_output(&stdout);
        if text.is_empty() {
            return Err("Aucune parole détectée dans l'enregistrement.".to_string());
        }
        Ok(WhisperTranscriptResult {
            text,
            duration_ms: t0.elapsed().as_millis() as u64,
        })
    })
    .await
    .map_err(|e| format!("Thread transcription Whisper échoué : {e}"))?
}

#[tauri::command(rename_all = "snake_case")]
pub fn whisper_start_dictation(_audio_source: Option<String>) -> Result<(), String> {
    if find_whisper_exe().is_none() || list_downloaded_whisper_models().is_empty() {
        return Err("Moteur et modèle Whisper requis avant enregistrement.".to_string());
    }
    Ok(())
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

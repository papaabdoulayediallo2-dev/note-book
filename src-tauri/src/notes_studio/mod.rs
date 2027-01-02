//! Notes Pro & Wiki Studio (style Bear) — Modèle, tags hiérarchiques, WikiLinks,
//! filtres avancés `@`, statistiques et persistance atomique hors-ligne.

pub mod crypto;
pub mod docs_viewer;
pub mod export_import;
pub mod interactive_export;
pub mod math_mermaid_html;
pub mod media_ocr;
pub mod office_engine;
pub mod sync;
pub mod vault;

use chrono::{Duration, Local, NaiveDate, NaiveDateTime};
use parking_lot::RwLock;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap, HashSet};
use std::path::PathBuf;
use std::sync::OnceLock;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum NoteAttachmentKind {
    Image,
    Video,
    Pdf,
    File,
    Sketch,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteAttachment {
    pub id: String,
    pub name: String,
    pub kind: NoteAttachmentKind,
    pub mime: String,
    /// Relative path inside `notes_studio/assets/<note_id>/` (or legacy absolute path).
    pub rel_path: String,
    #[serde(default)]
    pub size_bytes: u64,
    #[serde(default)]
    pub width: Option<u32>,
    #[serde(default)]
    pub height: Option<u32>,
    #[serde(default)]
    pub ocr_text: String,
    /// Editable vector stroke JSON persisted alongside PNG for freehand sketches.
    #[serde(default)]
    pub sketch_strokes_json: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteRevision {
    pub id: String,
    pub title: String,
    pub content: String,
    pub label: String,
    pub created_at: String,
    #[serde(default)]
    pub word_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteTemplate {
    pub id: String,
    pub name: String,
    pub category: String,
    pub description: String,
    pub content: String,
    #[serde(default)]
    pub is_builtin: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteLinkPreview {
    pub url: String,
    pub title: String,
    pub description: String,
    pub domain: String,
    #[serde(default)]
    pub image_url: Option<String>,
    pub fetched_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteCommentReply {
    pub id: String,
    pub author: String,
    pub text: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteComment {
    pub id: String,
    #[serde(default)]
    pub quote: String,
    pub author: String,
    pub text: String,
    #[serde(default)]
    pub resolved: bool,
    pub created_at: String,
    #[serde(default)]
    pub replies: Vec<NoteCommentReply>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncedBlockRecord {
    pub id: String,
    #[serde(default)]
    pub title: String,
    pub content: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PageMetaInput {
    pub id: String,
    #[serde(default)]
    pub clear_parent: Option<bool>,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub cover_url: Option<String>,
    #[serde(default)]
    pub cover_offset: Option<u8>,
    #[serde(default)]
    pub comments: Option<Vec<NoteComment>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteRecord {
    pub id: String,
    pub title: String,
    /// Plaintext Markdown body. Cleared on disk when `is_locked == true`.
    pub content: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub folder_id: Option<String>,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub cover_url: Option<String>,
    #[serde(default)]
    pub cover_offset: Option<u8>,
    #[serde(default)]
    pub comments: Vec<NoteComment>,
    #[serde(default)]
    pub is_pinned: bool,
    #[serde(default)]
    pub is_archived: bool,
    #[serde(default)]
    pub is_trashed: bool,
    #[serde(default)]
    pub is_read_only: bool,
    #[serde(default)]
    pub is_journal: bool,
    #[serde(default)]
    pub journal_date: Option<String>,
    #[serde(default = "default_dir_auto")]
    pub direction: String,
    #[serde(default = "default_view_split")]
    pub view_mode: String,
    #[serde(default)]
    pub is_locked: bool,
    #[serde(default)]
    pub cipher_b64: Option<String>,
    #[serde(default)]
    pub nonce_b64: Option<String>,
    #[serde(default)]
    pub salt_b64: Option<String>,
    #[serde(default)]
    pub attachments: Vec<NoteAttachment>,
    #[serde(default)]
    pub link_previews: Vec<NoteLinkPreview>,
    #[serde(default)]
    pub word_count: usize,
    #[serde(default)]
    pub char_count: usize,
    #[serde(default)]
    pub reading_minutes: usize,
    #[serde(default)]
    pub todo_total: usize,
    #[serde(default)]
    pub todo_done: usize,
    #[serde(default)]
    pub snapshots: Vec<NoteRevision>,
    #[serde(default)]
    pub word_goal: Option<usize>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub trashed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoteFolder {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default = "default_folder_icon")]
    pub icon: String,
    #[serde(default = "default_tag_color")]
    pub color: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TagMeta {
    pub tag: String,
    #[serde(default = "default_tag_icon")]
    pub icon: String,
    #[serde(default = "default_tag_color")]
    pub color: String,
    #[serde(default)]
    pub pinned: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesStudioConfig {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_font_body")]
    pub font_body: String,
    #[serde(default = "default_font_heading")]
    pub font_heading: String,
    #[serde(default = "default_font_code")]
    pub font_code: String,
    #[serde(default = "default_font_size")]
    pub font_size_px: u32,
    #[serde(default = "default_line_height")]
    pub line_height: f32,
    #[serde(default = "default_editor_width")]
    pub editor_width_px: u32,
    #[serde(default = "default_paragraph_spacing")]
    pub paragraph_spacing_px: u32,
    #[serde(default = "default_true")]
    pub hide_markdown_in_reading: bool,
    #[serde(default = "default_app_icon")]
    pub app_icon: String,
    #[serde(default = "default_sort")]
    pub sort_by: String,
    #[serde(default = "default_true")]
    pub auto_extract_tags: bool,
    #[serde(default)]
    pub auto_lock_minutes: u32,
    #[serde(default)]
    pub git_sync_mirror: bool,
    #[serde(default)]
    pub bear_smart_hide: bool,
    #[serde(default = "default_true")]
    pub show_line_numbers: bool,
    #[serde(default = "default_true")]
    pub word_autocomplete: bool,
    #[serde(default = "default_true")]
    pub auto_pairs_enabled: bool,
    #[serde(default)]
    pub show_column_guide: bool,
    #[serde(default)]
    pub highlight_active_line: bool,
    #[serde(default)]
    pub typewriter_mode: bool,
    #[serde(default = "default_true")]
    pub split_scroll_sync: bool,
    #[serde(default = "default_page_layout_mode")]
    pub page_layout_mode: String,
    #[serde(default = "default_page_format")]
    pub page_format: String,
    #[serde(default = "default_paper_template")]
    pub paper_template: String,
    #[serde(default = "default_paper_tint")]
    pub paper_tint: String,
}

fn default_page_layout_mode() -> String {
    "continuous".to_string()
}
fn default_page_format() -> String {
    "a4_portrait".to_string()
}
fn default_paper_template() -> String {
    "blank".to_string()
}
fn default_paper_tint() -> String {
    "theme".to_string()
}

impl Default for NotesStudioConfig {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            font_body: default_font_body(),
            font_heading: default_font_heading(),
            font_code: default_font_code(),
            font_size_px: default_font_size(),
            line_height: default_line_height(),
            editor_width_px: default_editor_width(),
            paragraph_spacing_px: default_paragraph_spacing(),
            hide_markdown_in_reading: true,
            app_icon: default_app_icon(),
            sort_by: default_sort(),
            auto_extract_tags: true,
            auto_lock_minutes: 0,
            git_sync_mirror: false,
            bear_smart_hide: false,
            show_line_numbers: true,
            word_autocomplete: true,
            auto_pairs_enabled: true,
            show_column_guide: false,
            highlight_active_line: false,
            typewriter_mode: false,
            split_scroll_sync: true,
            page_layout_mode: default_page_layout_mode(),
            page_format: default_page_format(),
            paper_template: default_paper_template(),
            paper_tint: default_paper_tint(),
        }
    }
}

fn default_json_array() -> serde_json::Value {
    serde_json::Value::Array(Vec::new())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MountedDocFolder {
    pub id: String,
    pub name: String,
    pub path: String,
    pub added_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FolderPcFile {
    pub id: String,
    #[serde(default)]
    pub folder_id: Option<String>,
    pub name: String,
    pub path: String,
    pub ext: String,
    pub kind: String,
    #[serde(default)]
    pub size_bytes: u64,
    pub added_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct NotesStoreData {
    #[serde(default)]
    pub notes: Vec<NoteRecord>,
    #[serde(default)]
    pub folders: Vec<NoteFolder>,
    #[serde(default)]
    pub folder_files: Vec<FolderPcFile>,
    #[serde(default)]
    pub mounted_folders: Vec<MountedDocFolder>,
    #[serde(default)]
    pub mounted_files: Vec<String>,
    #[serde(default)]
    pub tag_metas: HashMap<String, TagMeta>,
    #[serde(default)]
    pub custom_templates: Vec<NoteTemplate>,
    #[serde(default)]
    pub config: NotesStudioConfig,
    #[serde(default)]
    pub seeded_welcome: bool,
    #[serde(default = "default_json_array")]
    pub notion_databases: serde_json::Value,
    #[serde(default)]
    pub synced_blocks: HashMap<String, SyncedBlockRecord>,
    #[serde(default = "default_json_array")]
    pub canvases: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NotesWorkspaceSnapshot {
    pub notes: Vec<NoteRecord>,
    pub folders: Vec<NoteFolder>,
    #[serde(default)]
    pub folder_files: Vec<FolderPcFile>,
    pub tag_metas: HashMap<String, TagMeta>,
    pub templates: Vec<NoteTemplate>,
    pub config: NotesStudioConfig,
    pub data_dir: String,
    #[serde(default)]
    pub external_md_mode: bool,
    #[serde(default)]
    pub recent_vaults: Vec<String>,
    pub notion_databases: serde_json::Value,
    pub synced_blocks: HashMap<String, SyncedBlockRecord>,
    pub canvases: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BacklinkHit {
    pub source_id: String,
    pub source_title: String,
    pub snippet: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WikiLinkRef {
    pub target: String,
    pub section: Option<String>,
    pub alias: Option<String>,
    pub raw: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct CreateNoteInput {
    pub title: Option<String>,
    pub content: Option<String>,
    pub tags: Option<Vec<String>>,
    pub is_journal: Option<bool>,
    pub journal_date: Option<String>,
    pub direction: Option<String>,
    pub view_mode: Option<String>,
    #[serde(default)]
    pub parent_id: Option<String>,
    #[serde(default)]
    pub folder_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaveNoteInput {
    pub id: String,
    pub title: String,
    pub content: String,
    pub tags: Option<Vec<String>>,
    pub is_pinned: Option<bool>,
    pub is_archived: Option<bool>,
    pub is_read_only: Option<bool>,
    pub direction: Option<String>,
    pub view_mode: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct NotesSearchQuery {
    #[serde(default)]
    pub query: String,
    #[serde(default)]
    pub tag_filter: Option<String>,
    #[serde(default)]
    pub folder_filter: Option<String>,
    #[serde(default = "default_section_all")]
    pub section: String,
}

fn default_dir_auto() -> String {
    "auto".to_string()
}
fn default_view_split() -> String {
    "split".to_string()
}
fn default_tag_icon() -> String {
    "hash".to_string()
}
fn default_folder_icon() -> String {
    "📁".to_string()
}
fn default_tag_color() -> String {
    "#ef4444".to_string()
}
fn default_theme() -> String {
    "bear_dark".to_string()
}
fn default_font_body() -> String {
    "Inter, system-ui, sans-serif".to_string()
}
fn default_font_heading() -> String {
    "Inter, system-ui, sans-serif".to_string()
}
fn default_font_code() -> String {
    "JetBrains Mono, Consolas, monospace".to_string()
}
fn default_font_size() -> u32 {
    15
}
fn default_line_height() -> f32 {
    1.65
}
fn default_editor_width() -> u32 {
    780
}
fn default_paragraph_spacing() -> u32 {
    12
}
fn default_app_icon() -> String {
    "feather".to_string()
}
fn default_sort() -> String {
    "updated_desc".to_string()
}
fn default_true() -> bool {
    true
}
fn default_section_all() -> String {
    "all".to_string()
}

pub fn now_iso() -> String {
    Local::now().format("%Y-%m-%dT%H:%M:%S").to_string()
}

pub fn today_ymd() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

/// Strips fenced code blocks and inline code spans before scanning tags or WikiLinks.
fn strip_code_spans(markdown: &str) -> String {
    let mut out = String::with_capacity(markdown.len());
    let mut in_fence = false;
    for line in markdown.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_fence = !in_fence;
            out.push('\n');
            continue;
        }
        if in_fence {
            out.push('\n');
            continue;
        }
        // Strip inline `code` spans and URLs containing #fragments
        let mut cleaned = String::with_capacity(line.len());
        let mut in_inline = false;
        for c in line.chars() {
            if c == '`' {
                in_inline = !in_inline;
                cleaned.push(' ');
                continue;
            }
            if in_inline {
                cleaned.push(' ');
                continue;
            }
            cleaned.push(c);
        }
        out.push_str(&cleaned);
        out.push('\n');
    }
    out
}

/// Extracts Bear-style tags (`#tag`, `#nested/subtag`, `#multi word#`) cleanly while
/// ignoring Markdown `# Heading`, hex colors (`#fff`, `#ef4444`), and URL `#anchors`.
pub fn extract_tags_from_markdown(markdown: &str) -> Vec<String> {
    static URL_RE: OnceLock<Regex> = OnceLock::new();
    let url_re = URL_RE.get_or_init(|| Regex::new(r"https?://\S+").expect("url regex"));

    let stripped = strip_code_spans(markdown);
    let mut tags = BTreeSet::new();

    for raw_line in stripped.lines() {
        let no_urls = url_re.replace_all(raw_line, " ");
        // Ignore Markdown ATX heading prefix `# Heading` at start of line
        let trimmed = no_urls.trim_start();
        if trimmed.starts_with('#') {
            let hash_count = trimmed.chars().take_while(|c| *c == '#').count();
            if hash_count <= 6
                && trimmed
                    .chars()
                    .nth(hash_count)
                    .is_some_and(|c| c.is_whitespace())
            {
                continue;
            }
        }

        let chars: Vec<char> = no_urls.chars().collect();
        let mut i = 0usize;
        while i < chars.len() {
            let valid_prev = i == 0 || matches!(chars[i - 1], ' ' | '\t' | '(' | '[' | '>' | ',' | ';');
            if chars[i] == '#' && valid_prev && i + 1 < chars.len() && !chars[i + 1].is_whitespace() {
                // Attempt Bear multi-word tag `#multi word#`: closing `#` must be preceded by \S
                // and cannot cross a space-then-`#` (which starts a new tag).
                let mut j = i + 1;
                let mut found_multi_end: Option<usize> = None;
                while j < chars.len() && j - i <= 65 {
                    if chars[j] == '#' {
                        let prev_non_space = j > i + 1 && !chars[j - 1].is_whitespace();
                        let next_boundary =
                            j + 1 >= chars.len() || matches!(chars[j + 1], ' ' | '\t' | '.' | ',' | ';' | ':' | '!' | '?' | ')' | ']' | '}' | '<' | '>');
                        if prev_non_space && next_boundary {
                            found_multi_end = Some(j);
                        }
                        break;
                    }
                    j += 1;
                }

                if let Some(end_idx) = found_multi_end {
                    let raw: String = chars[i + 1..end_idx].iter().collect();
                    let normalized = normalize_tag(&raw);
                    if !normalized.is_empty() && !looks_like_hex_color(&normalized) {
                        tags.insert(normalized);
                    }
                    i = end_idx + 1;
                    continue;
                }

                // Single-token / nested tag `#tag/sub`
                let mut k = i + 1;
                while k < chars.len()
                    && (chars[k].is_alphanumeric() || matches!(chars[k], '_' | '-' | '/'))
                    && k - i <= 64
                {
                    k += 1;
                }
                if k > i + 1 {
                    let raw: String = chars[i + 1..k].iter().collect();
                    let normalized = normalize_tag(&raw);
                    if !normalized.is_empty()
                        && !looks_like_hex_color(&normalized)
                        && !normalized.chars().all(|c| c.is_ascii_digit())
                    {
                        tags.insert(normalized);
                    }
                    i = k;
                    continue;
                }
            }
            i += 1;
        }
    }

    tags.into_iter().collect()
}

pub fn normalize_tag(raw: &str) -> String {
    let cleaned = raw
        .trim()
        .trim_matches('/')
        .split('/')
        .map(|seg| seg.trim())
        .filter(|seg| !seg.is_empty())
        .collect::<Vec<_>>()
        .join("/");
    cleaned.to_lowercase()
}

fn looks_like_hex_color(tag: &str) -> bool {
    if !(tag.len() == 3 || tag.len() == 6 || tag.len() == 8) {
        return false;
    }
    let is_hex = tag.chars().all(|c| c.is_ascii_hexdigit());
    let has_digit = tag.chars().any(|c| c.is_ascii_digit());
    let has_hex_letter = tag
        .chars()
        .any(|c| matches!(c.to_ascii_lowercase(), 'a'..='f'));
    is_hex && has_digit && has_hex_letter
}

/// Extracts `[[Note]]`, `[[Note#Section]]`, `[[Note|Alias]]`, `[[Note#Section|Alias]]`.
pub fn extract_wikilinks(markdown: &str) -> Vec<WikiLinkRef> {
    static WIKI_RE: OnceLock<Regex> = OnceLock::new();
    let re = WIKI_RE.get_or_init(|| Regex::new(r"\[\[([^\[\]\r\n]{1,140})\]\]").expect("wiki re"));
    let stripped = strip_code_spans(markdown);
    let mut refs = Vec::new();

    for caps in re.captures_iter(&stripped) {
        let Some(inner) = caps.get(1).map(|m| m.as_str().trim()) else {
            continue;
        };
        if inner.is_empty() {
            continue;
        }
        let (target_and_sec, alias) = match inner.split_once('|') {
            Some((left, right)) => (
                left.trim(),
                (!right.trim().is_empty()).then(|| right.trim().to_string()),
            ),
            None => (inner, None),
        };
        let (target, section) = match target_and_sec.split_once('#') {
            Some((t, s)) => (
                t.trim().to_string(),
                (!s.trim().is_empty()).then(|| s.trim().to_string()),
            ),
            None => (target_and_sec.trim().to_string(), None),
        };
        if !target.is_empty() {
            refs.push(WikiLinkRef {
                target,
                section,
                alias,
                raw: caps.get(0).map(|m| m.as_str()).unwrap_or("").to_string(),
            });
        }
    }
    refs
}

/// Computes live statistics (words, chars, reading time, tasks).
pub fn compute_note_stats(note: &mut NoteRecord, auto_extract_tags: bool) {
    if note.is_locked {
        note.todo_total = 0;
        note.todo_done = 0;
        return;
    }
    let words = note.content.split_whitespace().count();
    let chars = note.content.chars().count();
    note.word_count = words;
    note.char_count = chars;
    note.reading_minutes = if words == 0 {
        0
    } else {
        (words / 200).max(1)
    };

    let mut total = 0usize;
    let mut done = 0usize;
    for line in note.content.lines() {
        let t = line.trim_start();
        if t.starts_with("- [ ] ") || t.starts_with("* [ ] ") {
            total += 1;
        } else if t.starts_with("- [x] ")
            || t.starts_with("- [X] ")
            || t.starts_with("* [x] ")
            || t.starts_with("* [X] ")
        {
            total += 1;
            done += 1;
        }
    }
    note.todo_total = total;
    note.todo_done = done;

    if auto_extract_tags {
        let mut merged: BTreeSet<String> = extract_tags_from_markdown(&note.content)
            .into_iter()
            .collect();
        if note.is_journal {
            merged.insert("journal".to_string());
        }
        note.tags = merged.into_iter().collect();
    }
    note.aliases = extract_aliases_from_markdown(&note.content);
}

/// Extracts `aliases: [a, b]` YAML or `aliases:: a, b` / `alias:: a` inline metadata.
pub fn extract_aliases_from_markdown(markdown: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut push_list = |raw: &str| {
        for part in raw.trim().trim_matches(|c| c == '[' || c == ']').split(',') {
            let clean = part.trim().trim_matches(|c| c == '"' || c == '\'').to_string();
            if !clean.is_empty() && !out.iter().any(|x: &String| x.eq_ignore_ascii_case(&clean)) {
                out.push(clean);
            }
        }
    };
    let lines: Vec<&str> = markdown.lines().collect();
    if lines.first().map(|l| l.trim()) == Some("---") {
        for line in lines.iter().skip(1) {
            if line.trim() == "---" {
                break;
            }
            if let Some((k, v)) = line.split_once(':') {
                let kl = k.trim().to_ascii_lowercase();
                if kl == "aliases" || kl == "alias" {
                    push_list(v);
                }
            }
        }
    }
    for line in &lines {
        let t = line.trim();
        let low = t.to_ascii_lowercase();
        if low.starts_with("aliases::") || low.starts_with("alias::") {
            if let Some((_, v)) = t.split_once("::") {
                push_list(v);
            }
        }
    }
    out
}

pub fn infer_title_from_content(explicit_title: &str, content: &str) -> String {
    let trimmed = explicit_title.trim();
    if !trimmed.is_empty() {
        return trimmed.to_string();
    }
    for line in content.lines() {
        let t = line.trim().trim_start_matches('#').trim();
        if !t.is_empty() {
            return t.chars().take(80).collect();
        }
    }
    "Note sans titre".to_string()
}

pub fn compute_backlinks(notes: &[NoteRecord], target: &NoteRecord) -> Vec<BacklinkHit> {
    let target_title_lc = target.title.trim().to_lowercase();
    let target_id_lc = target.id.to_lowercase();
    let alias_lcs: Vec<String> = target
        .aliases
        .iter()
        .map(|a| a.trim().to_lowercase())
        .filter(|a| !a.is_empty())
        .collect();
    let mut hits = Vec::new();

    for source in notes {
        if source.id == target.id || source.is_trashed || source.is_locked {
            continue;
        }
        let links = extract_wikilinks(&source.content);
        if links.iter().any(|l| {
            let t_lc = l.target.trim().to_lowercase();
            t_lc == target_title_lc
                || t_lc == target_id_lc
                || alias_lcs.iter().any(|al| al == &t_lc)
        }) {
            let snippet = source
                .content
                .lines()
                .find(|line| line.to_lowercase().contains(&format!("[[{}", target_title_lc)))
                .or_else(|| {
                    source
                        .content
                        .lines()
                        .find(|line| line.contains("[["))
                })
                .unwrap_or("")
                .trim()
                .chars()
                .take(140)
                .collect::<String>();
            hits.push(BacklinkHit {
                source_id: source.id.clone(),
                source_title: source.title.clone(),
                snippet,
            });
        }
    }
    hits
}

fn parse_note_date(ts: &str) -> Option<NaiveDate> {
    if let Ok(dt) = NaiveDateTime::parse_from_str(ts, "%Y-%m-%dT%H:%M:%S") {
        return Some(dt.date());
    }
    NaiveDate::parse_from_str(ts.get(..10).unwrap_or(ts), "%Y-%m-%d").ok()
}

fn collect_folder_subtree(folders: &[NoteFolder], root_id: &str) -> HashSet<String> {
    let mut set = HashSet::new();
    let mut stack = vec![root_id.to_string()];
    while let Some(cur) = stack.pop() {
        if !set.insert(cur.clone()) {
            continue;
        }
        for f in folders {
            if f.parent_id.as_deref() == Some(cur.as_str()) && !set.contains(&f.id) {
                stack.push(f.id.clone());
            }
        }
    }
    set
}

pub fn matches_search_query(note: &NoteRecord, q: &NotesSearchQuery) -> bool {
    match q.section.as_str() {
        "trash" => {
            if !note.is_trashed {
                return false;
            }
        }
        "archive" => {
            if note.is_trashed || !note.is_archived {
                return false;
            }
        }
        "pinned" => {
            if note.is_trashed || note.is_archived || !note.is_pinned {
                return false;
            }
        }
        "todo" => {
            if note.is_trashed || note.is_archived || note.todo_total == 0 {
                return false;
            }
        }
        "journal" => {
            if note.is_trashed || !note.is_journal {
                return false;
            }
        }
        "untagged" => {
            if note.is_trashed || note.is_archived || !note.tags.is_empty() {
                return false;
            }
        }
        _ => {
            if note.is_trashed || note.is_archived {
                return false;
            }
        }
    }

    if let Some(ref tf) = q.tag_filter {
        let tf_norm = normalize_tag(tf);
        if !tf_norm.is_empty() {
            let matches_tag = note.tags.iter().any(|t| {
                t == &tf_norm || t.starts_with(&format!("{}/", tf_norm))
            });
            if !matches_tag {
                return false;
            }
        }
    }

    let raw_query = q.query.trim();
    if raw_query.is_empty() {
        return true;
    }

    let content_lc = note.content.to_lowercase();
    let title_lc = note.title.to_lowercase();
    let ocr_joined_lc = note
        .attachments
        .iter()
        .map(|a| format!("{} {}", a.name, a.ocr_text))
        .collect::<Vec<_>>()
        .join("\n")
        .to_lowercase();
    let today = Local::now().date_naive();

    // Split on explicit ` OR ` branches; each branch evaluates AND / NOT / quotes / fuzzy
    let or_branches: Vec<&str> = raw_query.split(" OR ").collect();
    or_branches.into_iter().any(|branch| {
        matches_boolean_branch(note, branch, &title_lc, &content_lc, &ocr_joined_lc, today)
    })
}

fn fuzzy_contains_token(haystack_lc: &str, tok_lc: &str) -> bool {
    if haystack_lc.contains(tok_lc) {
        return true;
    }
    let tok_chars: Vec<char> = tok_lc.chars().collect();
    if tok_chars.len() < 5 {
        return false;
    }
    haystack_lc
        .split(|c: char| !c.is_alphanumeric() && c != '_')
        .any(|word| {
            let wc: Vec<char> = word.chars().collect();
            if wc.len() < 4 || wc.len().abs_diff(tok_chars.len()) > 1 {
                return false;
            }
            let mut prev: Vec<usize> = (0..=tok_chars.len()).collect();
            for i in 1..=wc.len() {
                let mut cur = vec![i; tok_chars.len() + 1];
                let mut row_min = i;
                for j in 1..=tok_chars.len() {
                    let cost = usize::from(wc[i - 1] != tok_chars[j - 1]);
                    cur[j] = (cur[j - 1] + 1).min(prev[j] + 1).min(prev[j - 1] + cost);
                    row_min = row_min.min(cur[j]);
                }
                if row_min > 1 {
                    return false;
                }
                prev = cur;
            }
            prev[tok_chars.len()] <= 1
        })
}

fn matches_boolean_branch(
    note: &NoteRecord,
    branch_raw: &str,
    title_lc: &str,
    content_lc: &str,
    ocr_joined_lc: &str,
    today: chrono::NaiveDate,
) -> bool {
    static QUOTE_RE: OnceLock<Regex> = OnceLock::new();
    let quote_re = QUOTE_RE.get_or_init(|| Regex::new(r#"(-?)"([^"]+)""#).expect("quote re"));
    for caps in quote_re.captures_iter(branch_raw) {
        let is_neg = caps.get(1).is_some_and(|m| m.as_str() == "-");
        if let Some(phrase) = caps.get(2) {
            let p_lc = phrase.as_str().to_lowercase();
            let hit = title_lc.contains(&p_lc)
                || content_lc.contains(&p_lc)
                || ocr_joined_lc.contains(&p_lc);
            if is_neg && hit {
                return false;
            }
            if !is_neg && !hit {
                return false;
            }
        }
    }
    let remainder = quote_re.replace_all(branch_raw, " ");
    let mut negate_next = false;

    for token in remainder.split_whitespace() {
        if token.eq_ignore_ascii_case("AND") {
            continue;
        }
        if token.eq_ignore_ascii_case("NOT") {
            negate_next = true;
            continue;
        }
        let tok_lc = token.to_lowercase();
        if let Some(special) = tok_lc.strip_prefix('@') {
            negate_next = false;
            let ok = match special {
                "todo" => note.todo_total > note.todo_done,
                "done" => note.todo_total > 0 && note.todo_done == note.todo_total,
                "images" => note
                    .attachments
                    .iter()
                    .any(|a| matches!(a.kind, NoteAttachmentKind::Image | NoteAttachmentKind::Sketch)),
                "files" => !note.attachments.is_empty(),
                "pdf" => note
                    .attachments
                    .iter()
                    .any(|a| matches!(a.kind, NoteAttachmentKind::Pdf)),
                "sketch" => note
                    .attachments
                    .iter()
                    .any(|a| matches!(a.kind, NoteAttachmentKind::Sketch)),
                "locked" => note.is_locked,
                "unlocked" => !note.is_locked,
                "pinned" => note.is_pinned,
                "archived" => note.is_archived,
                "trashed" => note.is_trashed,
                "untagged" => note.tags.is_empty(),
                "journal" => note.is_journal,
                "math" => content_lc.contains("$$") || contains_inline_math(&note.content),
                "mermaid" => content_lc.contains("```mermaid"),
                "code" => content_lc.contains("```"),
                "links" => content_lc.contains("[[") || !note.link_previews.is_empty() || content_lc.contains("http"),
                "rtl" => note.direction == "rtl" || has_rtl_chars(&note.content),
                "today" => parse_note_date(&note.updated_at).is_some_and(|d| d == today),
                "yesterday" => parse_note_date(&note.updated_at)
                    .is_some_and(|d| d == today - Duration::days(1)),
                "last7days" => parse_note_date(&note.updated_at)
                    .is_some_and(|d| d >= today - Duration::days(7)),
                _ => true,
            };
            if !ok {
                return false;
            }
        } else if let Some(neg_tag) = tok_lc.strip_prefix("-#") {
            negate_next = false;
            let norm = normalize_tag(neg_tag);
            if note.tags.iter().any(|t| t == &norm || t.starts_with(&format!("{}/", norm))) {
                return false;
            }
        } else if let Some(neg_word) = tok_lc.strip_prefix('-') {
            negate_next = false;
            if !neg_word.is_empty()
                && (title_lc.contains(neg_word)
                    || content_lc.contains(neg_word)
                    || ocr_joined_lc.contains(neg_word))
            {
                return false;
            }
        } else if let Some(tag_tok) = tok_lc.strip_prefix('#') {
            let norm = normalize_tag(tag_tok);
            let hit = norm.is_empty()
                || note
                    .tags
                    .iter()
                    .any(|t| t == &norm || t.starts_with(&format!("{}/", norm)));
            let is_neg = negate_next;
            negate_next = false;
            if (is_neg && hit) || (!is_neg && !hit) {
                return false;
            }
        } else {
            let matches_tag = note.tags.iter().any(|t| t.contains(&tok_lc));
            let hit = fuzzy_contains_token(title_lc, &tok_lc)
                || fuzzy_contains_token(content_lc, &tok_lc)
                || fuzzy_contains_token(ocr_joined_lc, &tok_lc)
                || matches_tag;
            let is_neg = negate_next;
            negate_next = false;
            if (is_neg && hit) || (!is_neg && !hit) {
                return false;
            }
        }
    }

    true
}

fn contains_inline_math(text: &str) -> bool {
    let bytes = text.as_bytes();
    let mut count = 0usize;
    let mut i = 0usize;
    while i < bytes.len() {
        if bytes[i] == b'$' {
            count += 1;
            if count >= 2 {
                return true;
            }
        }
        i += 1;
    }
    false
}

pub fn has_rtl_chars(text: &str) -> bool {
    text.chars().any(|c| {
        matches!(c as u32, 0x0590..=0x08FF | 0xFB50..=0xFDFF | 0xFE70..=0xFEFF)
    })
}

pub struct NotesStudioStore {
    root_dir: RwLock<PathBuf>,
    external_md_mode: RwLock<bool>,
    state: RwLock<NotesStoreData>,
}

static GLOBAL_STORE: OnceLock<NotesStudioStore> = OnceLock::new();

pub fn global_store() -> &'static NotesStudioStore {
    GLOBAL_STORE.get_or_init(|| {
        let reg = vault::load_vault_registry();
        if reg.external_md_mode
            && let Some(ref ext_dir) = reg.active_vault_dir
        {
            let p = PathBuf::from(ext_dir);
            if p.is_dir() {
                let store = NotesStudioStore::load_from_dir_with_mode(p, true);
                let _ = store.scan_disk_into_external_vault();
                return store;
            }
        }
        NotesStudioStore::load_from_dir_with_mode(vault::default_internal_vault_dir(), false)
    })
}

impl NotesStudioStore {
    pub fn load_from_dir(root_dir: PathBuf) -> Self {
        Self::load_from_dir_with_mode(root_dir, false)
    }

    pub fn load_from_dir_with_mode(root_dir: PathBuf, external_md_mode: bool) -> Self {
        let data_dir = if external_md_mode {
            root_dir.join(".notebook")
        } else {
            root_dir.clone()
        };
        let _ = std::fs::create_dir_all(data_dir.join("assets"));
        let store_path = data_dir.join("store.json");
        let mut data: NotesStoreData =
            crate::storage::load_json(&store_path).unwrap_or_default();

        if !external_md_mode && !data.seeded_welcome && data.notes.is_empty() {
            seed_welcome_notes(&mut data);
            data.seeded_welcome = true;
            let _ = crate::storage::save_json_atomic(&store_path, &data);
        }

        let auto_tags = data.config.auto_extract_tags;
        for n in &mut data.notes {
            compute_note_stats(n, auto_tags);
        }

        Self {
            root_dir: RwLock::new(root_dir),
            external_md_mode: RwLock::new(external_md_mode),
            state: RwLock::new(data),
        }
    }

    pub fn root_dir(&self) -> PathBuf {
        self.root_dir.read().clone()
    }

    pub fn is_external_md_mode(&self) -> bool {
        *self.external_md_mode.read()
    }

    pub fn data_store_dir(&self) -> PathBuf {
        let root = self.root_dir();
        if self.is_external_md_mode() {
            root.join(".notebook")
        } else {
            root
        }
    }

    pub fn assets_dir(&self) -> PathBuf {
        self.data_store_dir().join("assets")
    }

    fn persist_locked(&self, guard: &NotesStoreData) -> Result<(), String> {
        let data_dir = self.data_store_dir();
        let _ = std::fs::create_dir_all(&data_dir);
        crate::storage::save_json_atomic(&data_dir.join("store.json"), guard)?;
        if self.is_external_md_mode() {
            vault::sync_external_vault_to_disk_locked(&self.root_dir(), guard);
        } else if guard.config.git_sync_mirror {
            self.sync_markdown_mirror_locked(guard);
        }
        Ok(())
    }

    fn sync_markdown_mirror_locked(&self, guard: &NotesStoreData) {
        let mirror_dir = self.root_dir().join("markdown_mirror");
        let _ = std::fs::create_dir_all(&mirror_dir);
        let mut expected = std::collections::HashSet::new();
        for note in &guard.notes {
            if note.is_trashed || note.is_locked {
                continue;
            }
            let fname = Self::default_export_filename(&note.title, "md");
            let stem = fname.file_stem().and_then(|s| s.to_str()).unwrap_or("note");
            let short_id: String = note.id.chars().take(6).collect();
            let file_name = format!("{}_{}.md", stem, short_id);
            expected.insert(file_name.clone());
            let mut body = String::new();
            body.push_str(&format!(
                "---\nid: {}\ntitle: \"{}\"\ntags: [{}]\nupdated_at: {}\n---\n\n",
                note.id,
                note.title.replace('"', "'"),
                note.tags.join(", "),
                note.updated_at
            ));
            body.push_str(&note.content);
            let target = mirror_dir.join(file_name);
            let same = std::fs::read_to_string(&target).ok().is_some_and(|c| c == body);
            if !same {
                let _ = std::fs::write(&target, body);
            }
        }
        if let Ok(entries) = std::fs::read_dir(&mirror_dir) {
            for ent in entries.flatten() {
                if let Some(name) = ent.file_name().to_str()
                    && !expected.contains(name)
                {
                    let _ = std::fs::remove_file(ent.path());
                }
            }
        }
    }

    pub fn snapshot(&self) -> NotesWorkspaceSnapshot {
        let guard = self.state.read();
        let mut notes = guard.notes.clone();
        sort_notes(&mut notes, &guard.config.sort_by);
        let mut templates = builtin_templates();
        templates.extend(guard.custom_templates.clone());
        let reg = vault::load_vault_registry();
        NotesWorkspaceSnapshot {
            notes,
            folders: guard.folders.clone(),
            folder_files: guard.folder_files.clone(),
            tag_metas: guard.tag_metas.clone(),
            templates,
            config: guard.config.clone(),
            data_dir: self.root_dir().to_string_lossy().to_string(),
            external_md_mode: self.is_external_md_mode(),
            recent_vaults: reg.recent_vaults,
            notion_databases: guard.notion_databases.clone(),
            synced_blocks: guard.synced_blocks.clone(),
            canvases: guard.canvases.clone(),
        }
    }

    pub fn search(&self, q: &NotesSearchQuery) -> Vec<NoteRecord> {
        let guard = self.state.read();
        let folder_subtree: Option<HashSet<String>> = q
            .folder_filter
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty() && *s != "__unfiled__")
            .map(|fid| collect_folder_subtree(&guard.folders, fid));
        let filter_unfiled = q.folder_filter.as_deref().map(str::trim) == Some("__unfiled__");

        let mut matched: Vec<NoteRecord> = guard
            .notes
            .iter()
            .filter(|n| {
                if !matches_search_query(n, q) {
                    return false;
                }
                if filter_unfiled {
                    return n.folder_id.as_deref().is_none_or(|s| s.trim().is_empty());
                }
                if let Some(ref allowed) = folder_subtree {
                    return n.folder_id.as_deref().is_some_and(|fid| allowed.contains(fid));
                }
                true
            })
            .cloned()
            .collect();
        sort_notes(&mut matched, &guard.config.sort_by);
        matched
    }

    pub fn create_folder(
        &self,
        name: String,
        parent_id: Option<String>,
        icon: Option<String>,
        color: Option<String>,
    ) -> Result<NoteFolder, String> {
        let trimmed = name.trim().to_string();
        if trimmed.is_empty() {
            return Err("Le nom du dossier ne peut pas être vide.".to_string());
        }
        let mut guard = self.state.write();
        let valid_parent = parent_id
            .map(|p| p.trim().to_string())
            .filter(|p| !p.is_empty() && guard.folders.iter().any(|f| f.id == *p));
        let folder = NoteFolder {
            id: Uuid::new_v4().to_string(),
            name: trimmed,
            parent_id: valid_parent,
            icon: icon
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(default_folder_icon),
            color: color
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(default_tag_color),
            created_at: now_iso(),
        };
        guard.folders.push(folder.clone());
        self.persist_locked(&guard)?;
        Ok(folder)
    }

    pub fn rename_folder(
        &self,
        id: String,
        name: String,
        icon: Option<String>,
        color: Option<String>,
    ) -> Result<NoteFolder, String> {
        let trimmed = name.trim().to_string();
        if trimmed.is_empty() {
            return Err("Le nom du dossier ne peut pas être vide.".to_string());
        }
        let mut guard = self.state.write();
        let f = guard
            .folders
            .iter_mut()
            .find(|f| f.id == id)
            .ok_or_else(|| "Dossier introuvable.".to_string())?;
        f.name = trimmed;
        if let Some(ic) = icon.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
            f.icon = ic;
        }
        if let Some(col) = color.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
            f.color = col;
        }
        let out = f.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn delete_folder(&self, id: String) -> Result<usize, String> {
        let mut guard = self.state.write();
        let pos = guard
            .folders
            .iter()
            .position(|f| f.id == id)
            .ok_or_else(|| "Dossier introuvable.".to_string())?;
        let parent_of_deleted = guard.folders[pos].parent_id.clone();
        guard.folders.remove(pos);

        let mut rehomed = 0usize;
        for sub in &mut guard.folders {
            if sub.parent_id.as_deref() == Some(&id) {
                sub.parent_id = parent_of_deleted.clone();
                rehomed += 1;
            }
        }
        for note in &mut guard.notes {
            if note.folder_id.as_deref() == Some(&id) {
                note.folder_id = parent_of_deleted.clone();
                rehomed += 1;
            }
        }
        for pf in &mut guard.folder_files {
            if pf.folder_id.as_deref() == Some(&id) {
                pf.folder_id = parent_of_deleted.clone();
                rehomed += 1;
            }
        }
        self.persist_locked(&guard)?;
        Ok(rehomed)
    }

    pub fn add_pc_files_to_folder(
        &self,
        folder_id: Option<String>,
        paths: &[PathBuf],
    ) -> Result<Vec<FolderPcFile>, String> {
        let mut guard = self.state.write();
        let target_folder = folder_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty() && *s != "__unfiled__")
            .map(|s| s.to_string());
        if let Some(fid) = &target_folder {
            if !guard.folders.iter().any(|f| &f.id == fid) {
                return Err("Dossier cible introuvable.".to_string());
            }
        }
        let mut changed = false;
        for p in paths {
            let Some(item) = docs_viewer::file_item_from_path(p) else {
                continue;
            };
            let canonical = std::fs::canonicalize(p).unwrap_or_else(|_| p.clone());
            let path_str = canonical.to_string_lossy().to_string();
            let already = guard.folder_files.iter().any(|existing| {
                existing.folder_id == target_folder
                    && existing.path.eq_ignore_ascii_case(&path_str)
            });
            if already {
                continue;
            }
            guard.folder_files.push(FolderPcFile {
                id: Uuid::new_v4().to_string(),
                folder_id: target_folder.clone(),
                name: item.name,
                path: path_str,
                ext: item.ext,
                kind: item.kind,
                size_bytes: item.size_bytes,
                added_at: now_iso(),
            });
            changed = true;
        }
        if changed {
            self.persist_locked(&guard)?;
        }
        Ok(guard.folder_files.clone())
    }

    pub fn add_pc_file_data_url_to_folder(
        &self,
        folder_id: Option<String>,
        filename: String,
        data_url: String,
    ) -> Result<Vec<FolderPcFile>, String> {
        let b64_part = data_url.split(',').nth(1).unwrap_or(&data_url);
        use base64::Engine as _;
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(b64_part.trim())
            .map_err(|e| format!("Décodage fichier impossible : {e}"))?;
        let dir = self.root_dir().join("folder_files");
        std::fs::create_dir_all(&dir).map_err(|e| format!("Création dossier folder_files impossible : {e}"))?;
        let clean_name: String = filename
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | ' ') { c } else { '_' })
            .collect();
        let file_id = Uuid::new_v4().to_string();
        let stored_name = format!("{}_{}", &file_id[..8], clean_name);
        let dest = dir.join(&stored_name);
        std::fs::write(&dest, &bytes).map_err(|e| format!("Écriture fichier impossible : {e}"))?;
        self.add_pc_files_to_folder(folder_id, &[dest])
    }

    pub fn move_pc_file_to_folder(
        &self,
        file_id: String,
        folder_id: Option<String>,
    ) -> Result<Vec<FolderPcFile>, String> {
        let mut guard = self.state.write();
        let target_folder = folder_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty() && *s != "__unfiled__")
            .map(|s| s.to_string());
        if let Some(fid) = &target_folder {
            if !guard.folders.iter().any(|f| &f.id == fid) {
                return Err("Dossier cible introuvable.".to_string());
            }
        }
        let pos = guard
            .folder_files
            .iter()
            .position(|pf| pf.id == file_id)
            .ok_or_else(|| "Fichier introuvable dans le dossier.".to_string())?;
        guard.folder_files[pos].folder_id = target_folder;
        self.persist_locked(&guard)?;
        Ok(guard.folder_files.clone())
    }

    pub fn remove_pc_file_from_folder(&self, file_id: String) -> Result<Vec<FolderPcFile>, String> {
        let mut guard = self.state.write();
        guard.folder_files.retain(|pf| pf.id != file_id);
        self.persist_locked(&guard)?;
        Ok(guard.folder_files.clone())
    }

    pub fn move_notes_to_folder(
        &self,
        note_ids: &[String],
        folder_id: Option<String>,
    ) -> Result<usize, String> {
        let mut guard = self.state.write();
        let normalized_folder = folder_id
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        if let Some(ref fid) = normalized_folder
            && !guard.folders.iter().any(|f| f.id == *fid)
        {
            return Err("Dossier cible introuvable.".to_string());
        }
        let target_ids: HashSet<&str> = note_ids.iter().map(String::as_str).collect();
        let now = now_iso();
        let mut updated = 0usize;
        for note in &mut guard.notes {
            if target_ids.contains(note.id.as_str()) {
                note.folder_id = normalized_folder.clone();
                note.updated_at = now.clone();
                updated += 1;
            }
        }
        self.persist_locked(&guard)?;
        Ok(updated)
    }

    pub fn create_note(&self, input: CreateNoteInput) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let now = now_iso();
        let content = input.content.unwrap_or_default();
        let explicit_title = input.title.unwrap_or_default();
        let title = infer_title_from_content(&explicit_title, &content);
        let is_journal = input.is_journal.unwrap_or(false);
        let journal_date = if is_journal {
            Some(input.journal_date.unwrap_or_else(today_ymd))
        } else {
            input.journal_date
        };

        let folder_id = input
            .folder_id
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty() && guard.folders.iter().any(|f| f.id == *s));

        let mut note = NoteRecord {
            id: Uuid::new_v4().to_string(),
            title,
            content,
            tags: input.tags.unwrap_or_default(),
            aliases: Vec::new(),
            parent_id: input.parent_id,
            folder_id,
            icon: None,
            cover_url: None,
            cover_offset: Some(50),
            comments: Vec::new(),
            is_pinned: false,
            is_archived: false,
            is_trashed: false,
            is_read_only: false,
            is_journal,
            journal_date,
            direction: input.direction.unwrap_or_else(default_dir_auto),
            view_mode: input.view_mode.unwrap_or_else(default_view_split),
            is_locked: false,
            cipher_b64: None,
            nonce_b64: None,
            salt_b64: None,
            attachments: Vec::new(),
            link_previews: Vec::new(),
            word_count: 0,
            char_count: 0,
            reading_minutes: 0,
            todo_total: 0,
            todo_done: 0,
            snapshots: Vec::new(),
            word_goal: None,
            created_at: now.clone(),
            updated_at: now,
            trashed_at: None,
        };
        compute_note_stats(&mut note, guard.config.auto_extract_tags);
        guard.notes.insert(0, note.clone());
        self.persist_locked(&guard)?;
        Ok(note)
    }

    pub fn get_or_create_journal_today(&self) -> Result<NoteRecord, String> {
        let today = today_ymd();
        let mut carried_section = String::new();
        {
            let guard = self.state.read();
            if let Some(existing) = guard
                .notes
                .iter()
                .find(|n| n.is_journal && !n.is_trashed && n.journal_date.as_deref() == Some(&today))
            {
                return Ok(existing.clone());
            }
            if let Some(prev_journal) = guard
                .notes
                .iter()
                .filter(|n| {
                    n.is_journal
                        && !n.is_trashed
                        && n.journal_date.as_deref().map(|d| d < today.as_str()).unwrap_or(false)
                })
                .max_by(|a, b| a.journal_date.cmp(&b.journal_date))
            {
                let mut seen = std::collections::HashSet::new();
                let mut tasks = Vec::new();
                for line in prev_journal.content.lines() {
                    let tr = line.trim();
                    let rest = tr
                        .strip_prefix("- [ ] ")
                        .or_else(|| tr.strip_prefix("* [ ] "));
                    if let Some(txt) = rest {
                        let clean = txt.trim();
                        if !clean.is_empty() && seen.insert(clean.to_lowercase()) {
                            tasks.push(format!("- [ ] {}", clean));
                        }
                    }
                }
                if !tasks.is_empty() {
                    let prev_date = prev_journal.journal_date.as_deref().unwrap_or("veille");
                    carried_section = format!(
                        "## Tâches reportées de la veille ({})\n{}\n\n",
                        prev_date,
                        tasks.join("\n")
                    );
                }
            }
        }
        let body = format!(
            "# Journal du {}\n\n#journal/quotidien\n\n{}## Intentions du jour\n- [ ] Priorité #1\n- [ ] Revue rapide des notes\n\n## Notes & réflexions\n\n",
            today, carried_section
        );
        self.create_note(CreateNoteInput {
            title: Some(format!("Journal — {}", today)),
            content: Some(body),
            is_journal: Some(true),
            journal_date: Some(today),
            ..Default::default()
        })
    }

    pub fn save_note(&self, input: SaveNoteInput) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let idx = guard
            .notes
            .iter()
            .position(|n| n.id == input.id)
            .ok_or_else(|| format!("Note introuvable : {}", input.id))?;

        let mut prev_title_for_rename: Option<(String, String)> = None;
        let mut updated = {
            let note = &mut guard.notes[idx];
            if note.is_locked {
                return Err("Déverrouillez cette note chiffrée avant de la modifier.".to_string());
            }
            if note.is_read_only && input.is_read_only != Some(false) {
                return Err("Cette note est en mode lecture seule.".to_string());
            }
            // Auto-snapshot previous version if content changed significantly
            let prev_len = note.content.len();
            let new_len = input.content.len();
            if note.content != input.content
                && prev_len > 20
                && (prev_len.abs_diff(new_len) >= 80 || note.snapshots.is_empty())
            {
                let should_push = note
                    .snapshots
                    .first()
                    .is_none_or(|last| last.content != note.content);
                if should_push {
                    note.snapshots.insert(
                        0,
                        NoteRevision {
                            id: Uuid::new_v4().to_string(),
                            title: note.title.clone(),
                            content: note.content.clone(),
                            label: "Auto".to_string(),
                            created_at: now_iso(),
                            word_count: note.word_count,
                        },
                    );
                    if note.snapshots.len() > 20 {
                        note.snapshots.truncate(20);
                    }
                }
            }
            let old_title = note.title.clone();
            let next_title = infer_title_from_content(&input.title, &input.content);
            if !old_title.trim().is_empty()
                && !next_title.trim().is_empty()
                && old_title.trim() != next_title.trim()
                && old_title.trim() != "Note sans titre"
                && old_title.trim() != "Nouvelle note"
            {
                prev_title_for_rename = Some((old_title, next_title.clone()));
            }
            note.title = next_title;
            note.content = input.content;
            if let Some(tags) = input.tags {
                note.tags = tags;
            }
            if let Some(p) = input.is_pinned {
                note.is_pinned = p;
            }
            if let Some(a) = input.is_archived {
                note.is_archived = a;
            }
            if let Some(ro) = input.is_read_only {
                note.is_read_only = ro;
            }
            if let Some(dir) = input.direction {
                note.direction = dir;
            }
            if let Some(vm) = input.view_mode {
                note.view_mode = vm;
            }
            note.updated_at = now_iso();
            compute_note_stats(note, auto_tags);
            note.clone()
        };

        // Obsidian Global Auto-Rename: rewrite [[OldTitle...]] / ![[OldTitle...]] across all vault notes
        if let Some((old_t, new_t)) = prev_title_for_rename {
            let escaped = regex::escape(old_t.trim());
            if let Ok(re) = Regex::new(&format!(r"(?i)(!?\[\[)\s*{}\s*((?:#[^\]|]*)?(?:\|[^\]]*)?\]\])", escaped)) {
                for other in &mut guard.notes {
                    if other.is_locked || other.is_trashed {
                        continue;
                    }
                    if other.content.to_lowercase().contains(&old_t.trim().to_lowercase()) {
                        let rewritten = re
                            .replace_all(&other.content, |caps: &regex::Captures| {
                                format!("{}{}{}", &caps[1], new_t, &caps[2])
                            })
                            .into_owned();
                        if rewritten != other.content {
                            other.content = rewritten;
                            compute_note_stats(other, auto_tags);
                            if other.id == updated.id {
                                updated = other.clone();
                            }
                        }
                    }
                }
            }
        }

        self.persist_locked(&guard)?;
        Ok(updated)
    }

    pub fn set_page_meta(&self, input: PageMetaInput) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let idx = guard
            .notes
            .iter()
            .position(|n| n.id == input.id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if input.clear_parent == Some(true) {
            guard.notes[idx].parent_id = None;
        } else if let Some(pid) = input.parent_id {
            if pid != input.id {
                guard.notes[idx].parent_id = if pid.trim().is_empty() { None } else { Some(pid) };
            }
        }
        if let Some(icon) = input.icon {
            guard.notes[idx].icon = if icon.trim().is_empty() { None } else { Some(icon) };
        }
        if let Some(cover) = input.cover_url {
            guard.notes[idx].cover_url = if cover.trim().is_empty() { None } else { Some(cover) };
        }
        if let Some(offset) = input.cover_offset {
            guard.notes[idx].cover_offset = Some(offset.min(100));
        }
        if let Some(comments) = input.comments {
            guard.notes[idx].comments = comments;
        }
        guard.notes[idx].updated_at = now_iso();
        let out = guard.notes[idx].clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn save_notion_databases(&self, databases: serde_json::Value) -> Result<(), String> {
        let mut guard = self.state.write();
        guard.notion_databases = databases;
        self.persist_locked(&guard)
    }

    pub fn save_synced_block(&self, id: String, title: String, content: String) -> Result<SyncedBlockRecord, String> {
        let mut guard = self.state.write();
        let rec = SyncedBlockRecord {
            id: id.clone(),
            title,
            content,
            updated_at: now_iso(),
        };
        guard.synced_blocks.insert(id, rec.clone());
        self.persist_locked(&guard)?;
        Ok(rec)
    }

    pub fn save_canvases(&self, canvases: serde_json::Value) -> Result<(), String> {
        let mut guard = self.state.write();
        guard.canvases = canvases;
        self.persist_locked(&guard)
    }

    pub fn set_note_flags(
        &self,
        id: &str,
        is_pinned: Option<bool>,
        is_archived: Option<bool>,
        is_trashed: Option<bool>,
        is_read_only: Option<bool>,
    ) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if let Some(p) = is_pinned {
            note.is_pinned = p;
        }
        if let Some(a) = is_archived {
            note.is_archived = a;
        }
        if let Some(t) = is_trashed {
            note.is_trashed = t;
            note.trashed_at = if t { Some(now_iso()) } else { None };
        }
        if let Some(ro) = is_read_only {
            note.is_read_only = ro;
        }
        note.updated_at = now_iso();
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn delete_note_permanently(&self, id: &str) -> Result<(), String> {
        let mut guard = self.state.write();
        let before = guard.notes.len();
        guard.notes.retain(|n| n.id != id);
        if guard.notes.len() == before {
            return Err("Note introuvable.".to_string());
        }
        let asset_dir = self.assets_dir().join(id);
        if asset_dir.exists() {
            let _ = std::fs::remove_dir_all(asset_dir);
        }
        self.persist_locked(&guard)
    }

    pub fn empty_trash(&self) -> Result<usize, String> {
        let mut guard = self.state.write();
        let ids: Vec<String> = guard
            .notes
            .iter()
            .filter(|n| n.is_trashed)
            .map(|n| n.id.clone())
            .collect();
        let count = ids.len();
        guard.notes.retain(|n| !n.is_trashed);
        for id in ids {
            let dir = self.assets_dir().join(id);
            if dir.exists() {
                let _ = std::fs::remove_dir_all(dir);
            }
        }
        self.persist_locked(&guard)?;
        Ok(count)
    }

    pub fn set_tag_meta(&self, meta: TagMeta) -> Result<TagMeta, String> {
        let mut guard = self.state.write();
        let normalized = normalize_tag(&meta.tag);
        if normalized.is_empty() {
            return Err("Nom de tag invalide.".to_string());
        }
        let clean = TagMeta {
            tag: normalized.clone(),
            icon: meta.icon,
            color: meta.color,
            pinned: meta.pinned,
        };
        guard.tag_metas.insert(normalized, clean.clone());
        self.persist_locked(&guard)?;
        Ok(clean)
    }

    pub fn rename_tag_everywhere(&self, old_tag: &str, new_tag: &str) -> Result<usize, String> {
        let old_norm = normalize_tag(old_tag);
        let new_norm = normalize_tag(new_tag);
        if old_norm.is_empty() || new_norm.is_empty() {
            return Err("Nom de tag invalide.".to_string());
        }
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let mut changed = 0usize;
        let pattern = Regex::new(&format!(r"(?i)#{}#", regex::escape(&old_norm)))
            .map_err(|e| e.to_string())?;
        let single_pattern = Regex::new(&format!(r"(?i)#{}\b", regex::escape(&old_norm)))
            .map_err(|e| e.to_string())?;
        let replacement = if new_norm.contains(' ') {
            format!("#{}#", new_norm)
        } else {
            format!("#{}", new_norm)
        };

        for note in &mut guard.notes {
            if note.is_locked {
                continue;
            }
            if note.tags.iter().any(|t| t == &old_norm) {
                let s1 = pattern.replace_all(&note.content, replacement.as_str());
                let s2 = single_pattern.replace_all(&s1, replacement.as_str());
                note.content = s2.into_owned();
                note.updated_at = now_iso();
                compute_note_stats(note, auto_tags);
                changed += 1;
            }
        }
        if let Some(mut meta) = guard.tag_metas.remove(&old_norm) {
            meta.tag = new_norm.clone();
            guard.tag_metas.insert(new_norm, meta);
        }
        self.persist_locked(&guard)?;
        Ok(changed)
    }

    pub fn save_config(&self, config: NotesStudioConfig) -> Result<NotesStudioConfig, String> {
        let mut guard = self.state.write();
        guard.config = config.clone();
        self.persist_locked(&guard)?;
        Ok(config)
    }

    pub fn get_backlinks(&self, note_id: &str) -> Result<Vec<BacklinkHit>, String> {
        let guard = self.state.read();
        let target = guard
            .notes
            .iter()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        Ok(compute_backlinks(&guard.notes, target))
    }

    pub fn resolve_attachment_path(&self, rel_or_abs: &str) -> PathBuf {
        let candidate = PathBuf::from(rel_or_abs);
        if candidate.is_absolute() {
            candidate
        } else {
            self.assets_dir().join(candidate)
        }
    }

    pub fn save_snapshot_now(&self, note_id: &str, label: Option<String>) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if note.is_locked {
            return Err("Déverrouillez la note avant de créer un instantané.".to_string());
        }
        note.snapshots.insert(
            0,
            NoteRevision {
                id: Uuid::new_v4().to_string(),
                title: note.title.clone(),
                content: note.content.clone(),
                label: label
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or_else(|| "Instantané manuel".to_string()),
                created_at: now_iso(),
                word_count: note.word_count,
            },
        );
        if note.snapshots.len() > 20 {
            note.snapshots.truncate(20);
        }
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn restore_revision(&self, note_id: &str, revision_id: &str) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if note.is_locked {
            return Err("Déverrouillez la note avant de restaurer une version.".to_string());
        }
        if note.is_read_only {
            return Err("Désactivez la lecture seule avant de restaurer.".to_string());
        }
        let rev = note
            .snapshots
            .iter()
            .find(|r| r.id == revision_id)
            .cloned()
            .ok_or_else(|| "Version introuvable.".to_string())?;

        // Keep safety snapshot of current state before restoring
        note.snapshots.insert(
            0,
            NoteRevision {
                id: Uuid::new_v4().to_string(),
                title: note.title.clone(),
                content: note.content.clone(),
                label: "Avant restauration".to_string(),
                created_at: now_iso(),
                word_count: note.word_count,
            },
        );
        if note.snapshots.len() > 20 {
            note.snapshots.truncate(20);
        }
        note.title = rev.title;
        note.content = rev.content;
        note.updated_at = now_iso();
        compute_note_stats(note, auto_tags);
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn set_word_goal(&self, note_id: &str, goal: Option<usize>) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        note.word_goal = goal.filter(|g| *g > 0);
        note.updated_at = now_iso();
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn duplicate_note(&self, note_id: &str) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let orig = guard
            .notes
            .iter()
            .find(|n| n.id == note_id)
            .cloned()
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if orig.is_locked {
            return Err("Déverrouillez cette note avant de la dupliquer.".to_string());
        }
        let now = now_iso();
        let mut copy = NoteRecord {
            id: Uuid::new_v4().to_string(),
            title: format!("{} (Copie)", orig.title),
            content: orig.content,
            tags: orig.tags,
            aliases: orig.aliases,
            parent_id: orig.parent_id,
            folder_id: orig.folder_id,
            icon: orig.icon,
            cover_url: orig.cover_url,
            cover_offset: orig.cover_offset,
            comments: Vec::new(),
            is_pinned: false,
            is_archived: false,
            is_trashed: false,
            is_read_only: false,
            is_journal: false,
            journal_date: None,
            direction: orig.direction,
            view_mode: orig.view_mode,
            is_locked: false,
            cipher_b64: None,
            nonce_b64: None,
            salt_b64: None,
            attachments: Vec::new(),
            link_previews: orig.link_previews,
            word_count: orig.word_count,
            char_count: orig.char_count,
            reading_minutes: orig.reading_minutes,
            todo_total: orig.todo_total,
            todo_done: orig.todo_done,
            snapshots: Vec::new(),
            word_goal: orig.word_goal,
            created_at: now.clone(),
            updated_at: now,
            trashed_at: None,
        };
        compute_note_stats(&mut copy, auto_tags);
        guard.notes.insert(0, copy.clone());
        self.persist_locked(&guard)?;
        Ok(copy)
    }

    pub fn merge_notes(
        &self,
        source_ids: &[String],
        new_title: Option<String>,
    ) -> Result<NoteRecord, String> {
        if source_ids.len() < 2 {
            return Err("Sélectionnez au moins 2 notes à fusionner.".to_string());
        }
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let mut sections = Vec::new();
        let mut titles = Vec::new();
        for sid in source_ids {
            let note = guard
                .notes
                .iter()
                .find(|n| n.id == *sid)
                .ok_or_else(|| format!("Note introuvable : {}", sid))?;
            if note.is_locked {
                return Err(format!("La note « {} » est chiffrée.", note.title));
            }
            titles.push(note.title.clone());
            sections.push(format!("## {}\n\n{}", note.title, note.content.trim()));
        }
        let title = new_title
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("Fusion : {}", titles.join(" + ")));
        let combined_body = format!("# {}\n\n{}", title, sections.join("\n\n---\n\n"));
        let now = now_iso();
        let mut merged = NoteRecord {
            id: Uuid::new_v4().to_string(),
            title: title.chars().take(90).collect(),
            content: combined_body,
            tags: Vec::new(),
            aliases: Vec::new(),
            parent_id: None,
            folder_id: None,
            icon: None,
            cover_url: None,
            cover_offset: Some(50),
            comments: Vec::new(),
            is_pinned: false,
            is_archived: false,
            is_trashed: false,
            is_read_only: false,
            is_journal: false,
            journal_date: None,
            direction: "auto".to_string(),
            view_mode: "split".to_string(),
            is_locked: false,
            cipher_b64: None,
            nonce_b64: None,
            salt_b64: None,
            attachments: Vec::new(),
            link_previews: Vec::new(),
            word_count: 0,
            char_count: 0,
            reading_minutes: 0,
            todo_total: 0,
            todo_done: 0,
            snapshots: Vec::new(),
            word_goal: None,
            created_at: now.clone(),
            updated_at: now,
            trashed_at: None,
        };
        compute_note_stats(&mut merged, auto_tags);
        guard.notes.insert(0, merged.clone());
        self.persist_locked(&guard)?;
        Ok(merged)
    }

    pub fn toggle_task_line(&self, note_id: &str, line_index: usize) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if note.is_locked || note.is_read_only {
            return Err("Impossible de cocher une tâche sur une note verrouillée ou en lecture seule.".to_string());
        }
        let mut lines: Vec<String> = note.content.lines().map(str::to_string).collect();
        if line_index >= lines.len() {
            return Err("Ligne de tâche hors limites.".to_string());
        }
        let line = &lines[line_index];
        if let Some(pos) = line.find("[ ] ") {
            lines[line_index] = format!("{}[x] {}", &line[..pos], &line[pos + 4..]);
        } else if let Some(pos) = line.find("[x] ").or_else(|| line.find("[X] ")) {
            lines[line_index] = format!("{}[ ] {}", &line[..pos], &line[pos + 4..]);
        }
        note.content = lines.join("\n");
        note.updated_at = now_iso();
        compute_note_stats(note, auto_tags);
        let out = note.clone();
        self.persist_locked(&guard)?;
        Ok(out)
    }

    pub fn save_custom_template(
        &self,
        name: &str,
        category: &str,
        description: &str,
        content: &str,
    ) -> Result<NoteTemplate, String> {
        let clean_name = name.trim();
        if clean_name.is_empty() {
            return Err("Le nom du modèle ne peut pas être vide.".to_string());
        }
        let mut guard = self.state.write();
        let tpl = NoteTemplate {
            id: format!("custom-{}", Uuid::new_v4()),
            name: clean_name.to_string(),
            category: if category.trim().is_empty() {
                "Mes modèles".to_string()
            } else {
                category.trim().to_string()
            },
            description: description.trim().to_string(),
            content: content.to_string(),
            is_builtin: false,
        };
        guard.custom_templates.insert(0, tpl.clone());
        self.persist_locked(&guard)?;
        Ok(tpl)
    }

    pub fn delete_custom_template(&self, id: &str) -> Result<(), String> {
        let mut guard = self.state.write();
        let before = guard.custom_templates.len();
        guard.custom_templates.retain(|t| t.id != id);
        if guard.custom_templates.len() == before {
            return Err("Modèle personnalisé introuvable.".to_string());
        }
        self.persist_locked(&guard)
    }
}

pub fn builtin_templates() -> Vec<NoteTemplate> {
    vec![
        NoteTemplate {
            id: "tpl-meeting".into(),
            name: "Compte-rendu de Réunion".into(),
            category: "Travail".into(),
            description: "Participants, ordre du jour, décisions clés & suivi des actions.".into(),
            is_builtin: true,
            content: "# Réunion — [Sujet]\n\n#travail/reunions\n\n- **Date** : Aujourd'hui\n- **Participants** : \n\n## Ordre du jour\n1. Point d'avancement\n2. Blocages & arbitrages\n\n## Décisions prises\n- \n\n## Actions à suivre\n- [ ] Action #1 — Responsable\n- [ ] Action #2 — Échéance\n".into(),
        },
        NoteTemplate {
            id: "tpl-rfc".into(),
            name: "Fiche Architecture / RFC Technique".into(),
            category: "Dev & Tech".into(),
            description: "Contexte, design système Mermaid, risques & plan de déploiement.".into(),
            is_builtin: true,
            content: "# RFC — [Nom du module]\n\n#dev/architecture\n\n## Contexte & Objectif\nDécrivez le problème résolu et les contraintes.\n\n## Schéma d'architecture\n```mermaid\nflowchart LR\n  Client[Interface] --> API[Service Core]\n  API --> DB[(Persistance)]\n```\n\n## Comparatif des options\n| Option | Avantages | Risques |\n| --- | --- | --- |\n| Approche A | Simple | Limite d'échelle |\n| Approche B | Modulaire | Coût initial |\n\n## Liste de validation\n- [ ] Tests de non-régression\n- [ ] Documentation à jour\n".into(),
        },
        NoteTemplate {
            id: "tpl-cornell".into(),
            name: "Notes Cornell (Cours / Livre)".into(),
            category: "Études & Wiki".into(),
            description: "Mots-clés, prise de notes structurée, formules & synthèse.".into(),
            is_builtin: true,
            content: "# Fiche Lecture — [Titre du chapitre]\n\n#savoir/fiches\n\n## Concepts & Questions clés\n- **Idée centrale** : \n\n## Notes détaillées\n> Citation importante ou définition.\n\nFormule clé : $$f(x) = \\sum_{i=1}^{n} w_i x_i$$\n\n## Résumé en 3 phrases\n- \n".into(),
        },
        NoteTemplate {
            id: "tpl-bug".into(),
            name: "Investigation Bug / Incident".into(),
            category: "Dev & Tech".into(),
            description: "Symptômes, reproduction, cause racine et correctif vérifié.".into(),
            is_builtin: true,
            content: "# Incident — [Résumé court]\n\n#dev/bugs\n\n## Symptômes observés\n- \n\n## Étapes pour reproduire\n1. \n2. \n\n## Cause racine\n```rust\n// Extrait incriminé\n```\n\n## Plan de résolution\n- [ ] Correctif appliqué\n- [ ] Vérification en conditions réelles\n".into(),
        },
        NoteTemplate {
            id: "tpl-journal-review".into(),
            name: "Revue Quotidienne & Gratitude".into(),
            category: "Personnel".into(),
            description: "Top 3 priorités du matin, bilan du soir et apprentissages.".into(),
            is_builtin: true,
            content: "# Revue du jour\n\n#journal/bilan\n\n## Top 3 priorités\n- [ ] Priorité #1\n- [ ] Priorité #2\n- [ ] Priorité #3\n\n## Moments positifs & Gratitude\n- \n\n## Ce que je retiens aujourd'hui\n- \n".into(),
        },
        NoteTemplate {
            id: "tpl-roadmap".into(),
            name: "Plan de Projet & Jalons".into(),
            category: "Travail".into(),
            description: "Tableau des livrables, jalons et checklist de lancement.".into(),
            is_builtin: true,
            content: "# Projet — [Nom]\n\n#travail/projets\n\n| Jalon | Cible | Statut |\n| --- | --- | --- |\n| Phase 1 — Prototype | S+1 | En cours |\n| Phase 2 — Bêta | S+3 | À faire |\n\n## Livrables\n- [ ] Cahier des charges validé\n- [ ] Revue finale & mise en production\n".into(),
        },
        NoteTemplate {
            id: "tpl-math-physics".into(),
            name: "Fiche de révision Maths / Physique".into(),
            category: "Études & Sciences".into(),
            description: "Théorèmes, formules LaTeX, courbe interactive et exercices types.".into(),
            is_builtin: true,
            content: "# Fiche de Révision — [Chapitre]\n\n#etudes/maths #sciences/fiches\n\n## Définitions & Théorèmes essentiels\n> [!IMPORTANT]\n> Énoncé exact du théorème à retenir.\n\nFormule clé : $$f(x) = \\int_{a}^{b} u(t)\\,dt$$\n\n## Exemple visuel & Tableau de variations\n```plot\nxmin=-3\nxmax=3\nderivative=true\nx^3 - 3*x\n```\n\n```variation\nx: -∞, -1, 1, +∞\nf'(x): +, 0, -, 0, +\nf(x): -∞, ↗, 2, ↘, -2, ↗, +∞\n```\n\n## Pièges classiques & Entraînement\n- [ ] Refaire la démonstration principale\n- [ ] Vérifier les cas limites / valeurs interdites\n".into(),
        },
        NoteTemplate {
            id: "tpl-lab-report".into(),
            name: "Compte-rendu de TP / Labo".into(),
            category: "Études & Sciences".into(),
            description: "Objectif, montage/circuit, tableau de mesures, incertitudes et conclusion.".into(),
            is_builtin: true,
            content: "# Compte-rendu TP — [Titre]\n\n#etudes/tp #physique\n\n## 1. Objectif & Principe théorique\nDécrire le phénomène étudié et la grandeur mesurée.\n\n## 2. Schéma du montage\n```circuit\n[V:5V] -- [R:1kΩ] -- [C:10µF] -- [GND]\n```\n\n## 3. Tableau de mesures\n| Essai | Grandeur X | Grandeur Y | Écart (%) |\n| --- | --- | --- | --- |\n| 1 | 1.0 | 2.4 | 1.2% |\n| 2 | 2.0 | 4.9 | 0.8% |\n\n## 4. Analyse & Conclusion\n- **Incertitude estimée** : $\\Delta Y = \\pm 0.05$\n- **Interprétation** : \n".into(),
        },
        NoteTemplate {
            id: "tpl-sql-oracle".into(),
            name: "Fiche SQL & Oracle PL/SQL".into(),
            category: "Dev & Tech".into(),
            description: "Modèle relationnel ER Mermaid, requêtes SQL avancées et bloc PL/SQL.".into(),
            is_builtin: true,
            content: "# Fiche SQL / Oracle — [Thème]\n\n#dev/sql #oracle\n\n## Modèle Entité-Association\n```mermaid\nerDiagram\n  DEPT ||--o{ EMP : emploie\n  DEPT { number deptno PK string dname string loc }\n  EMP { number empno PK string ename number sal number deptno FK }\n```\n\n## Requêtes essentielles\n```sql\nSELECT d.dname, COUNT(e.empno) AS nb_employes, ROUND(AVG(e.sal), 2) AS moy_sal\nFROM dept d\nLEFT JOIN emp e ON e.deptno = d.deptno\nGROUP BY d.dname\nORDER BY nb_employes DESC;\n```\n\n## Procédure PL/SQL type\n```plsql\nCREATE OR REPLACE PROCEDURE maj_salaire(p_deptno IN NUMBER, p_taux IN NUMBER) AS\nBEGIN\n  UPDATE emp SET sal = sal * (1 + p_taux) WHERE deptno = p_deptno;\n  COMMIT;\nEND;\n/\n```\n".into(),
        },
        NoteTemplate {
            id: "tpl-calculus-study".into(),
            name: "Étude de fonction & Dérivées".into(),
            category: "Études & Sciences".into(),
            description: "Plan complet d'analyse : domaine, limites, f', f'', variations et primitive.".into(),
            is_builtin: true,
            content: "# Étude de la fonction — $f(x)$\n\n#etudes/analyse\n\n## 1. Domaine de définition & Parité\n$$D_f = \\mathbb{R}$$\n\n## 2. Limites aux bornes\n$$\\lim_{x \\to -\\infty} f(x) = \\dots \\qquad \\lim_{x \\to +\\infty} f(x) = \\dots$$\n\n## 3. Dérivées f'(x) & f''(x) (Convexité)\n- $$f'(x) = \\dots$$\n- $$f''(x) = \\dots$$\n\n## 4. Tableau de variations & Courbe\n*Utilisez Ctrl+M → Calculatrice CAS complète → Étude complète pour remplir automatiquement !*\n".into(),
        },
        NoteTemplate {
            id: "tpl-med-item".into(),
            name: "Fiche Pathologie / Item Médecine".into(),
            category: "Médecine & Santé".into(),
            description: "Plan complet ECN/EDN : Définition, Épidémio, Physiopath, Clinique, Paraclinique, PEC & Gravité.".into(),
            is_builtin: true,
            content: "# Item [N°] — [Nom de la pathologie]\n\n#medecine/item #R1\ndiscipline:: Cardiologie\ntour:: R1\nrang:: Rang A\n\n> [!WARNING] Signes de gravité / Urgence vitale\n> - Choc, détresse respiratoire, trouble de conscience ($GCS \\le 8$)\n\n## 1. Définition & Épidémiologie\n- **Définition** :: ...\n- **Facteurs de risque** : \n\n## 2. Physiopathologie\n- Mécanisme principal :: ...\n\n## 3. Diagnostic positif (Clinique & Paraclinique)\n### Signes fonctionnels & Examen physique\n- **Signe pathognomonique** : {{À compléter}}\n\n### Examens complémentaires\n- **1re intention** : \n- **Biologie** : NFS, Ionogramme, Créatinine, CRP\n\n## 4. Diagnostics différentiels\n- \n\n## 5. Prise en charge & Surveillance\n- **Traitement étiologique** : \n- **Traitement symptomatique** : \n- **Surveillance** : Clinique (constantes) & Paraclinique\n\n## 6. Entraînement QCM Concours\n```qcm\nQ: À propos de [Pathologie], quelle(s) proposition(s) est/sont exacte(s) ?\n- [x] Proposition A exacte :: Justification clinique concise\n- [ ] Proposition B fausse :: Piège classique à éviter\n- [x] Proposition C exacte :: Référence recommandation\n- [ ] Proposition D fausse :: Contre-indication majeure\n- [ ] Proposition E fausse :: Diagnostic différentiel\nExplication: Synthèse des points clés à retenir pour le tour R2.\n```\n".into(),
        },
        NoteTemplate {
            id: "tpl-med-pharma".into(),
            name: "Fiche Médicament & Pharmacologie".into(),
            category: "Médecine & Santé".into(),
            description: "DCI, Classe, Mécanisme d'action, Indications, Contre-indications, EI & Surveillance.".into(),
            is_builtin: true,
            content: "# Pharmacologie — [DCI / Classe thérapeutique]\n\n#medecine/pharma\nclasse:: \ndci:: \n\n## 1. Mécanisme d'action & Pharmacocinétique\n- **Cible** :: Récepteur / Enzyme\n- **Métabolisme / Élimination** : Hépatique / Rénale (adapter si $DFG < 30\\text{ mL/min}$)\n\n## 2. Indications principales\n- \n\n## 3. Contre-indications absolues & relatives\n> [!CAUTION] Contre-indications majeures\n> - Grossesse / Allaitement : ...\n> - Interactions médicamenteuses à risque : \n\n## 4. Effets indésirables notables\n- Fréquents :: ...\n- Graves (arrêt immédiat) :: ...\n\n## 5. Bilan pré-thérapeutique & Surveillance\n| Moment | Paramètre clinique | Paramètre biologique |\n| --- | --- | --- |\n| Pré-thérapeutique | PA, FC, Poids | Ionogramme, Créatinine, BHC |\n| Suivi | Tolérance | K+, DFG, Transaminases |\n".into(),
        },
        NoteTemplate {
            id: "tpl-med-soap".into(),
            name: "Observation Clinique & Garde (SOAP)".into(),
            category: "Médecine & Santé".into(),
            description: "Observation structurée d'étudiant hospitalier : Motif, ATCD, Appareils, Hypothèses & CAT.".into(),
            is_builtin: true,
            content: "# Observation Médicale — [Initiales / Service]\n\n#medecine/stage #clinique\n\n- **Motif d'hospitalisation** : \n- **Constantes** : PA $\\dots/\\dots$ mmHg · FC $\\dots$/min · SpO2 $\\dots$% AA · T° $\\dots$°C · FR $\\dots$/min · GCS $15/15$\n\n## S — Subjectif (Interrogatoire)\n- **ATCD médicaux & chirurgicaux** : \n- **Traitements habituels & Allergies** : \n- **Mode de vie** : Tabac ($\\dots$ PA), Autonomie\n- **Histoire de la maladie** : \n\n## O — Objectif (Examen par appareil)\n- **Cardiovasculaire** : BDC réguliers, pas de souffle, pouls perçus, pas d'OMI\n- **Pleuro-pulmonaire** : MV symétrique, pas de foyer\n- **Abdominal** : Souple, dépressible, indolore\n- **Neurologique** : Pas de déficit sensitivo-moteur\n\n## A — Analyse & Hypothèses diagnostiques\n1. Hypothèse principale : \n2. Diagnostics différentiels : \n\n## P — Plan / Conduite à tenir (CAT)\n- [ ] Bilan biologique : NFS, CRP, Ionogramme, Créatinine, BHC\n- [ ] Imagerie demandée : \n- [ ] Prescriptions & Surveillance : \n".into(),
        },
        NoteTemplate {
            id: "tpl-med-dp".into(),
            name: "Dossier Progressif Type Concours (DP)".into(),
            category: "Médecine & Santé".into(),
            description: "Énoncé clinique commun avec questions séquentielles verrouillées et barème discordances.".into(),
            is_builtin: true,
            content: "# Dossier Progressif — [Cas Clinique]\n\n#medecine/dp #concours\n\n```dp\ntitle=DP : Dyspnée aiguë aux urgences\nvignette=Un patient de 68 ans, tabagique à 40 PA, hypertendu traité, consulte aux urgences pour dyspnée d'aggravation rapide depuis 48h avec douleur basithoracique droite et fièvre à 38,8°C. Constantes : PA 105/65 mmHg, FC 112/min, FR 28/min, SpO2 88% en air ambiant.\n\n[Q1]\nQuestion: Quel(s) signe(s) de gravité immédiat(s) présente ce patient dès l'accueil ?\n- [x] Polypnée (FR ≥ 25/min) :: Critère majeur de gravité respiratoire / qSOFA\n- [x] Hypoxémie sévère (SpO2 < 90% en air ambiant) :: Nécessite O2 titré immédiat\n- [x] Tachycardie > 100/min associée à PAS limite :: Retentissement hémodynamique / sepsis\n- [ ] Tabagisme à 40 PA :: Facteur de risque chronique, pas un signe de gravité aigu\n- [ ] Âge de 68 ans :: Terrain à surveiller mais pas un signe vital aigu\nExplication: L'association FR ≥ 22/min et hypotension/tachycardie impose une évaluation qSOFA et une oxygénothérapie immédiate.\n\n[Q2]\nQuestion: Quel bilan de première intention demandez-vous en urgence ?\n- [x] Radiographie thoracique (ou TDM si doute) :: Recherche de foyer pneumonique / épanchement\n- [x] Gaz du sang artériels :: Quantifie PaO2, PaCO2 (hypercapnie sur terrain BPCO) et lactates\n- [x] Hémocultures (2 paires) + NFS, CRP, Ionogramme, Créatinine :: Bilan infectieux et de retentissement\n- [ ] Épreuve d'effort :: Formelle contre-indication en phase aiguë instable\n- [ ] Spirométrie en urgence :: Contre-indiquée / ininterprétable en détresse respiratoire\nExplication: Chez un tabagique hypoxémique fébrile, GDS artériels + imagerie thoracique + hémocultures avant antibiothérapie guident la prise en charge.\n```\n".into(),
        },
    ]
}

fn sort_notes(notes: &mut [NoteRecord], sort_by: &str) {
    notes.sort_by(|a, b| {
        b.is_pinned
            .cmp(&a.is_pinned)
            .then_with(|| match sort_by {
                "created_desc" => b.created_at.cmp(&a.created_at),
                "title_asc" => a.title.to_lowercase().cmp(&b.title.to_lowercase()),
                _ => b.updated_at.cmp(&a.updated_at),
            })
    });
}

fn seed_welcome_notes(data: &mut NotesStoreData) {
    let now = now_iso();
    let welcome_md = r#"# Note-Book

#guides/demarrage #productivite #wiki personnel#

Note-Book réunit une écriture Markdown fluide, un Wiki personnel, des bases relationnelles et un tableau blanc infini en local : **gras**, *italique*, ~~barré~~, <u>souligné</u>, ==surligné== et liens internes [[Architecture Wiki]] ou [[Architecture Wiki#Formules & Diagrammes|Voir les maths]].

## Liste de tâches interactive
- [x] Créer votre premier espace de notes hors-ligne sans compte
- [ ] Cliquer sur un hashtag dans la barre latérale ou ajouter `#travail/idees`
- [ ] Tester le **Mode Lecture Épuré** (masque la syntaxe Markdown)
- [ ] Ouvrir une note dans une fenêtre détachée séparée
- [ ] Chiffrer une note sensible avec un mot de passe AES-256

## Tableau & Blocs de Code
| Fonctionnalité | Statut | Export |
| --- | --- | --- |
| Tags hiérarchiques & Icônes | Actif | `.md`, `.textbundle` |
| Chiffrement AES-256-GCM | Actif | `.pdf`, `.docx`, `.epub` |
| OCR Images & PDF Windows | Actif | `.html`, `.rtf`, `.jpg` |

```rust
pub fn salut_wiki(nom: &str) -> String {
    format!("Note-Book prêt pour {nom} !")
}
```

## Formules & Diagrammes rapides
Énergie relativiste : $E = mc^2$ et moyenne $\bar{x} = \frac{1}{n} \sum_{i=1}^{n} x_i$.

```mermaid
flowchart LR
  A[Idée rapide] --> B[Tags #imbriqués]
  B --> C[WikiLinks & Backlinks]
  C --> D[Export PDF / DOCX / ePub]
```
"#;

    let wiki_md = r#"# Architecture Wiki

#guides/wiki #dev/rust

Cette note illustre les **WikiLinks** et **Backlinks** automatiques vers [[Note-Book]].

## Formules & Diagrammes
Identité remarquable :
$$\int_{0}^{1} x^2 \, dx = \frac{1}{3}$$

### Support multilingue (RTL / LTR)
Vous pouvez basculer la direction RTL par note pour rédiger en arabe, hébreu ou persan :
مرحبا بكم في ملاحظات كريبتينيل الاحترافية!

## Prochaines étapes
- [ ] Utiliser `Ctrl+K` ou la recherche `@todo @images @today`
- [ ] Insérer un croquis modifiable à main levée
"#;

    for (idx, (title, body)) in [
        ("Note-Book", welcome_md),
        ("Architecture Wiki", wiki_md),
    ]
    .into_iter()
    .enumerate()
    {
        let mut rec = NoteRecord {
            id: format!("welcome-note-{}", idx + 1),
            title: title.to_string(),
            content: body.to_string(),
            tags: Vec::new(),
            aliases: Vec::new(),
            parent_id: None,
            folder_id: None,
            icon: None,
            cover_url: None,
            cover_offset: Some(50),
            comments: Vec::new(),
            is_pinned: idx == 0,
            is_archived: false,
            is_trashed: false,
            is_read_only: false,
            is_journal: false,
            journal_date: None,
            direction: "auto".to_string(),
            view_mode: "split".to_string(),
            is_locked: false,
            cipher_b64: None,
            nonce_b64: None,
            salt_b64: None,
            attachments: Vec::new(),
            link_previews: Vec::new(),
            word_count: 0,
            char_count: 0,
            reading_minutes: 0,
            todo_total: 0,
            todo_done: 0,
            snapshots: Vec::new(),
            word_goal: None,
            created_at: now.clone(),
            updated_at: now.clone(),
            trashed_at: None,
        };
        compute_note_stats(&mut rec, true);
        data.notes.push(rec);
    }

    data.tag_metas.insert(
        "guides/demarrage".to_string(),
        TagMeta {
            tag: "guides/demarrage".to_string(),
            icon: "sparkles".to_string(),
            color: "#f59e0b".to_string(),
            pinned: true,
        },
    );
    data.tag_metas.insert(
        "productivite".to_string(),
        TagMeta {
            tag: "productivite".to_string(),
            icon: "check-square".to_string(),
            color: "#10b981".to_string(),
            pinned: true,
        },
    );
}

#[cfg(test)]
mod tests {
    use super::{CreateNoteInput, NotesStudioConfig, NotesStudioStore};

    #[test]
    fn notes_studio_config_defaults_enable_pro_features() {
        let cfg = NotesStudioConfig::default();
        assert!(cfg.show_line_numbers);
        assert!(cfg.word_autocomplete);
        assert!(cfg.auto_pairs_enabled);
        assert!(cfg.split_scroll_sync);
        assert!(!cfg.highlight_active_line);
        assert!(!cfg.show_column_guide);
    }

    #[test]
    fn notes_store_lock_and_unlock_aes_gcm_roundtrip() {
        let tmp_dir = std::env::temp_dir().join(format!("nb_test_{}", uuid::Uuid::new_v4()));
        let store = NotesStudioStore::load_from_dir(tmp_dir.clone());
        let created = store
            .create_note(CreateNoteInput {
                title: Some("Secret Note".to_string()),
                content: Some("Contenu confidentiel #sec/aes\n- [ ] Vérifier".to_string()),
                tags: None,
                is_journal: None,
                journal_date: None,
                direction: None,
                view_mode: None,
                folder_id: None,
                parent_id: None,
            })
            .expect("create note");

        assert_eq!(created.todo_total, 1);
        assert!(created.tags.contains(&"sec/aes".to_string()));

        let locked = store.lock_note(&created.id, "MotDePasse123!").expect("lock note");
        assert!(locked.is_locked);
        assert!(locked.content.is_empty());

        let bad_unlock = store.unlock_note(&created.id, "MauvaisMdp", false);
        assert!(bad_unlock.is_err());

        let unlocked = store
            .unlock_note(&created.id, "MotDePasse123!", false)
            .expect("unlock note");
        assert!(unlocked.1.contains("Contenu confidentiel"));

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn notes_store_folder_pc_files_lifecycle() {
        let tmp_dir = std::env::temp_dir().join(format!("nb_pcfiles_{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp_dir).expect("mkdir");
        let sample_file = tmp_dir.join("Cours_SQL.pdf");
        std::fs::write(&sample_file, b"%PDF-1.4\n").expect("write sample");

        let store = NotesStudioStore::load_from_dir(tmp_dir.clone());
        let fld = store.create_folder("SQL".to_string(), None, None, None).expect("create folder");
        let added = store
            .add_pc_files_to_folder(Some(fld.id.clone()), &[sample_file.clone()])
            .expect("add pc file");
        assert_eq!(added.len(), 1);
        assert_eq!(added[0].folder_id.as_deref(), Some(fld.id.as_str()));
        assert_eq!(added[0].name, "Cours_SQL.pdf");
        assert_eq!(added[0].kind, "pdf");

        // Moving to root clears folder_id
        let moved = store
            .move_pc_file_to_folder(added[0].id.clone(), None)
            .expect("move to root");
        assert_eq!(moved[0].folder_id, None);

        // Moving back and deleting folder rehomes to root
        store
            .move_pc_file_to_folder(added[0].id.clone(), Some(fld.id.clone()))
            .expect("move back");
        store.delete_folder(fld.id.clone()).expect("delete folder");
        let snap = store.snapshot();
        assert_eq!(snap.folder_files.len(), 1);
        assert_eq!(snap.folder_files[0].folder_id, None);

        // Removal keeps real file intact on disk
        let remaining = store
            .remove_pc_file_from_folder(added[0].id.clone())
            .expect("remove pc file");
        assert!(remaining.is_empty());
        assert!(sample_file.exists());

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }
}

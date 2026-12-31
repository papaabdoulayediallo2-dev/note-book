//! Coffre dossier local (.md) & Import massif de coffres (Dossier / ZIP).

use super::{
    CreateNoteInput, NoteAttachmentKind, NoteFolder, NoteRecord, NotesStoreData,
    NotesStudioStore, compute_note_stats, infer_title_from_content, normalize_tag, now_iso,
};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::UNIX_EPOCH;
use uuid::Uuid;
use zip::ZipArchive;

static DISK_STATE_CACHE: OnceLock<Mutex<HashMap<PathBuf, (u128, String)>>> = OnceLock::new();

fn disk_cache() -> &'static Mutex<HashMap<PathBuf, (u128, String)>> {
    DISK_STATE_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn file_mtime_ms(path: &Path) -> Option<u128> {
    fs::metadata(path)
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis())
}

pub fn is_external_disk_conflict(
    known_mtime_ms: Option<u128>,
    current_mtime_ms: Option<u128>,
    disk_content: &str,
    last_written_content: Option<&str>,
    next_content: &str,
) -> bool {
    if disk_content == next_content {
        return false;
    }
    let (Some(known), Some(cur)) = (known_mtime_ms, current_mtime_ms) else {
        return false;
    };
    if cur <= known + 500 {
        return false;
    }
    !matches!(last_written_content, Some(lw) if lw == disk_content)
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct VaultRegistry {
    #[serde(default)]
    pub active_vault_dir: Option<String>,
    #[serde(default)]
    pub external_md_mode: bool,
    #[serde(default)]
    pub recent_vaults: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BulkImportReport {
    pub notes_imported: usize,
    pub folders_created: usize,
    pub attachments_imported: usize,
    pub source_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultSwitchReport {
    pub vault_dir: String,
    pub external_md_mode: bool,
    pub notes_count: usize,
    pub folders_count: usize,
    pub imported_from_disk: usize,
}

pub fn registry_file_path() -> PathBuf {
    crate::storage::app_data_dir().join("notes_studio_vault.json")
}

pub fn load_vault_registry() -> VaultRegistry {
    crate::storage::load_json(&registry_file_path()).unwrap_or_default()
}

pub fn save_vault_registry(reg: &VaultRegistry) -> Result<(), String> {
    crate::storage::save_json_atomic(&registry_file_path(), reg)
}

pub fn default_internal_vault_dir() -> PathBuf {
    crate::storage::app_data_dir().join("notes_studio")
}

fn should_skip_dir_name(name: &str) -> bool {
    let lc = name.to_ascii_lowercase();
    matches!(
        lc.as_str(),
        ".git" | ".obsidian" | ".notebook" | ".trash" | "node_modules" | "target" | ".vscode" | "__macosx"
    )
}

pub fn sanitize_fs_segment(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\0' => '_',
            _ if c.is_control() => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "Note".to_string()
    } else {
        trimmed.chars().take(90).collect()
    }
}

/// Removes Notion export 32-hex ID suffix like `Mon Document 1a2b3c4d5e6f78901234567890abcdef`.
pub fn strip_notion_hex_suffix(raw: &str) -> String {
    let trimmed = raw.trim();
    if let Some((left, right)) = trimmed.rsplit_once(' ') {
        if right.len() == 32 && right.chars().all(|c| c.is_ascii_hexdigit()) {
            let l = left.trim();
            if !l.is_empty() {
                return l.to_string();
            }
        }
    }
    trimmed.to_string()
}

pub struct ParsedMarkdownDoc {
    pub title: Option<String>,
    pub tags: Vec<String>,
    pub aliases: Vec<String>,
    pub body: String,
}

pub fn parse_frontmatter_and_body(raw: &str) -> ParsedMarkdownDoc {
    let normalized = raw.replace("\r\n", "\n");
    let lines: Vec<&str> = normalized.lines().collect();
    let mut title: Option<String> = None;
    let mut tags: Vec<String> = Vec::new();
    let mut aliases: Vec<String> = Vec::new();
    let mut body_start_idx = 0usize;

    if lines.first().map(|l| l.trim()) == Some("---") {
        let mut end_idx = None;
        for (i, line) in lines.iter().enumerate().skip(1) {
            if line.trim() == "---" {
                end_idx = Some(i);
                break;
            }
        }
        if let Some(end) = end_idx {
            body_start_idx = end + 1;
            let mut active_list_key: Option<&str> = None;
            for line in &lines[1..end] {
                let t = line.trim();
                if t.starts_with("- ") && active_list_key == Some("tags") {
                    let v = normalize_tag(t.trim_start_matches("- ").trim_matches(|c| c == '"' || c == '\''));
                    if !v.is_empty() && !tags.contains(&v) {
                        tags.push(v);
                    }
                    continue;
                }
                if t.starts_with("- ") && active_list_key == Some("aliases") {
                    let v = t.trim_start_matches("- ").trim_matches(|c| c == '"' || c == '\'').trim().to_string();
                    if !v.is_empty() && !aliases.contains(&v) {
                        aliases.push(v);
                    }
                    continue;
                }
                active_list_key = None;
                if let Some((k, v)) = t.split_once(':') {
                    let kl = k.trim().to_ascii_lowercase();
                    let vr = v.trim();
                    if kl == "title" {
                        let clean = vr.trim_matches(|c| c == '"' || c == '\'').trim().to_string();
                        if !clean.is_empty() {
                            title = Some(clean);
                        }
                    } else if kl == "tags" || kl == "tag" {
                        if vr.is_empty() {
                            active_list_key = Some("tags");
                        } else {
                            for item in vr.trim_matches(|c| c == '[' || c == ']').split(',') {
                                let norm = normalize_tag(item.trim().trim_matches(|c| c == '"' || c == '\'').trim_start_matches('#'));
                                if !norm.is_empty() && !tags.contains(&norm) {
                                    tags.push(norm);
                                }
                            }
                        }
                    } else if kl == "aliases" || kl == "alias" {
                        if vr.is_empty() {
                            active_list_key = Some("aliases");
                        } else {
                            for item in vr.trim_matches(|c| c == '[' || c == ']').split(',') {
                                let clean = item.trim().trim_matches(|c| c == '"' || c == '\'').trim().to_string();
                                if !clean.is_empty() && !aliases.contains(&clean) {
                                    aliases.push(clean);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let body = if body_start_idx > 0 {
        lines[body_start_idx..].join("\n").trim_start_matches('\n').to_string()
    } else {
        normalized
    };

    ParsedMarkdownDoc {
        title,
        tags,
        aliases,
        body,
    }
}

fn folder_rel_segments(folder_id: &str, folders: &[NoteFolder]) -> Vec<String> {
    let by_id: HashMap<&str, &NoteFolder> = folders.iter().map(|f| (f.id.as_str(), f)).collect();
    let mut segs = Vec::new();
    let mut seen = HashSet::new();
    let mut cur = Some(folder_id);
    while let Some(fid) = cur {
        if !seen.insert(fid) {
            break;
        }
        if let Some(f) = by_id.get(fid) {
            segs.push(sanitize_fs_segment(&f.name));
            cur = f.parent_id.as_deref();
        } else {
            break;
        }
    }
    segs.reverse();
    segs
}

pub fn disk_index_path(vault_dir: &Path) -> PathBuf {
    vault_dir.join(".notebook").join("disk_index.json")
}

/// Syncs active unarchived/unlocked notes directly as raw `.md` files inside an external Obsidian-style folder.
/// Uses `.notebook/disk_index.json` to move/clean up renamed or trashed files cleanly without mutating `guard`.
pub fn sync_external_vault_to_disk_locked(vault_dir: &Path, guard: &NotesStoreData) {
    let _ = fs::create_dir_all(vault_dir);
    let folders_snapshot = &guard.folders;
    let prev_index: HashMap<String, String> =
        crate::storage::load_json(&disk_index_path(vault_dir)).unwrap_or_default();
    let mut next_index: HashMap<String, String> = HashMap::new();
    let mut used_rel_paths: HashSet<String> = HashSet::new();

    for f in folders_snapshot {
        let mut p = vault_dir.to_path_buf();
        for seg in folder_rel_segments(&f.id, folders_snapshot) {
            p.push(seg);
        }
        let _ = fs::create_dir_all(&p);
    }

    let mut active_ids = HashSet::new();
    for note in &guard.notes {
        if note.is_trashed || note.is_archived || note.is_locked {
            continue;
        }
        active_ids.insert(note.id.clone());

        // Prefer existing mapped disk relative path if the folder chain still matches, else compute clean path
        let dir_segs = note
            .folder_id
            .as_deref()
            .map(|fid| folder_rel_segments(fid, folders_snapshot))
            .unwrap_or_default();

        let base_stem = sanitize_fs_segment(&note.title);
        let mut rel_parts = dir_segs.clone();
        rel_parts.push(format!("{base_stem}.md"));
        let mut rel_key = rel_parts.join("/");

        let mut suffix_idx = 2usize;
        while used_rel_paths.contains(&rel_key.to_ascii_lowercase()) {
            let mut next_parts = dir_segs.clone();
            next_parts.push(format!("{base_stem} ({suffix_idx}).md"));
            rel_key = next_parts.join("/");
            suffix_idx += 1;
        }
        used_rel_paths.insert(rel_key.to_ascii_lowercase());
        next_index.insert(note.id.clone(), rel_key.clone());

        if let Some(prev_rel) = prev_index.get(&note.id) {
            if prev_rel != &rel_key {
                let old_full = vault_dir.join(prev_rel.replace('/', std::path::MAIN_SEPARATOR_STR));
                if old_full.is_file() {
                    let _ = fs::remove_file(old_full);
                }
            }
        }

        let target = vault_dir.join(rel_key.replace('/', std::path::MAIN_SEPARATOR_STR));
        if let Some(parent) = target.parent() {
            let _ = fs::create_dir_all(parent);
        }

        let existing_on_disk = fs::read_to_string(&target).ok();
        let same = existing_on_disk
            .as_deref()
            .is_some_and(|existing| existing == note.content);
        if !same {
            if let Some(ref existing) = existing_on_disk {
                let cur_mtime = file_mtime_ms(&target);
                let cached = disk_cache().lock().get(&target).cloned();
                let is_conflict = is_external_disk_conflict(
                    cached.as_ref().map(|c| c.0),
                    cur_mtime,
                    existing,
                    cached.as_ref().map(|c| c.1.as_str()),
                    &note.content,
                );
                if is_conflict {
                    let ts = chrono::Local::now().format("%Y%m%d-%H%M%S");
                    let conflict_name = format!("{base_stem} (conflit-externe-{ts}).md");
                    let conflict_path = target
                        .parent()
                        .unwrap_or(vault_dir)
                        .join(conflict_name);
                    let _ = fs::write(&conflict_path, existing);
                }
            }
            if fs::write(&target, &note.content).is_ok() {
                let new_mtime = file_mtime_ms(&target).unwrap_or(0);
                disk_cache().lock().insert(target.clone(), (new_mtime, note.content.clone()));
            }
        } else if let Some(cur_mtime) = file_mtime_ms(&target) {
            disk_cache().lock().insert(target.clone(), (cur_mtime, note.content.clone()));
        }
    }

    // Remove stale `.md` files from previously tracked notes that were trashed/archived/deleted
    for (nid, prev_rel) in &prev_index {
        if !active_ids.contains(nid) {
            let old_full = vault_dir.join(prev_rel.replace('/', std::path::MAIN_SEPARATOR_STR));
            if old_full.is_file() {
                let _ = fs::remove_file(old_full);
            }
        }
    }

    let _ = fs::create_dir_all(vault_dir.join(".notebook"));
    let _ = crate::storage::save_json_atomic(&disk_index_path(vault_dir), &next_index);
}

fn ensure_folder_chain(
    folders: &mut Vec<NoteFolder>,
    segments: &[String],
) -> (Option<String>, usize) {
    let mut parent_id: Option<String> = None;
    let mut created = 0usize;
    for seg in segments {
        let clean = strip_notion_hex_suffix(seg);
        let clean_name = clean.trim();
        if clean_name.is_empty() {
            continue;
        }
        if let Some(existing) = folders.iter().find(|f| {
            f.parent_id == parent_id && f.name.eq_ignore_ascii_case(clean_name)
        }) {
            parent_id = Some(existing.id.clone());
        } else {
            let nf = NoteFolder {
                id: Uuid::new_v4().to_string(),
                name: clean_name.to_string(),
                parent_id: parent_id.clone(),
                icon: "📁".to_string(),
                color: "#ef4444".to_string(),
                created_at: now_iso(),
            };
            parent_id = Some(nf.id.clone());
            folders.push(nf);
            created += 1;
        }
    }
    (parent_id, created)
}

fn scan_dir_entries_recursive(
    root: &Path,
    cur: &Path,
    rel_segs: &[String],
    out_files: &mut Vec<(Vec<String>, PathBuf)>,
) {
    let Ok(entries) = fs::read_dir(cur) else {
        return;
    };
    let mut items: Vec<_> = entries.flatten().collect();
    items.sort_by_key(|e| e.file_name());

    for ent in items {
        let path = ent.path();
        let name = ent.file_name().to_string_lossy().to_string();
        if path.is_dir() {
            if should_skip_dir_name(&name) || name.starts_with('.') {
                continue;
            }
            let mut next = rel_segs.to_vec();
            next.push(name);
            scan_dir_entries_recursive(root, &path, &next, out_files);
        } else if path.is_file() {
            out_files.push((rel_segs.to_vec(), path));
        }
    }
}

fn attachment_kind_and_mime(ext_lc: &str) -> Option<(NoteAttachmentKind, &'static str)> {
    match ext_lc {
        "png" => Some((NoteAttachmentKind::Image, "image/png")),
        "jpg" | "jpeg" => Some((NoteAttachmentKind::Image, "image/jpeg")),
        "gif" => Some((NoteAttachmentKind::Image, "image/gif")),
        "webp" => Some((NoteAttachmentKind::Image, "image/webp")),
        "svg" => Some((NoteAttachmentKind::Image, "image/svg+xml")),
        "pdf" => Some((NoteAttachmentKind::Pdf, "application/pdf")),
        _ => None,
    }
}

fn rewrite_markdown_media_refs(
    body: &str,
    asset_lookup: &HashMap<String, String>,
) -> String {
    let mut out = body.to_string();
    // Obsidian wiki image embed: ![[foo/bar.png]] or ![[bar.png|300]]
    for (rel_key, att_id) in asset_lookup {
        let file_name = Path::new(rel_key)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or(rel_key);
        let target_url = format!("note-asset://{}", att_id);
        for pat in [rel_key.as_str(), file_name] {
            let wiki_exact = format!("![[{}]]", pat);
            if out.contains(&wiki_exact) {
                out = out.replace(&wiki_exact, &format!("![{}]({})", file_name, target_url));
            }
            let md_paren = format!("({})", pat);
            if out.contains(&md_paren) {
                out = out.replace(&md_paren, &format!("({})", target_url));
            }
            let md_dot = format!("(./{})", pat);
            if out.contains(&md_dot) {
                out = out.replace(&md_dot, &format!("({})", target_url));
            }
        }
    }
    out
}

fn build_imported_note_body(parsed: ParsedMarkdownDoc, title: &str) -> String {
    let mut content = parsed.body;
    if !parsed.tags.is_empty() {
        let existing_lc = content.to_lowercase();
        let missing_tags: Vec<String> = parsed
            .tags
            .iter()
            .filter(|t| !existing_lc.contains(&format!("#{t}")))
            .map(|t| format!("#{t}"))
            .collect();
        if !missing_tags.is_empty() {
            if !content.trim_end().is_empty() {
                content = format!("{}\n\n{}\n", missing_tags.join(" "), content.trim_start());
            } else {
                content = format!("# {}\n\n{}\n", title, missing_tags.join(" "));
            }
        }
    }
    if !parsed.aliases.is_empty() && !content.to_lowercase().contains("aliases::") {
        content = format!("aliases:: {}\n\n{}", parsed.aliases.join(", "), content);
    }
    content
}

impl NotesStudioStore {
    pub fn scan_disk_into_external_vault(&self) -> Result<usize, String> {
        let vault_dir = self.root_dir();
        let is_ext = self.is_external_md_mode();
        if !is_ext {
            return Ok(0);
        }

        let mut raw_files = Vec::new();
        scan_dir_entries_recursive(&vault_dir, &vault_dir, &[], &mut raw_files);

        let mut disk_index: HashMap<String, String> =
            crate::storage::load_json(&disk_index_path(&vault_dir)).unwrap_or_default();
        let mut imported_or_updated = 0usize;
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;

        for (segs, path) in raw_files {
            let ext_lc = path
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            if !matches!(ext_lc.as_str(), "md" | "markdown" | "txt") {
                continue;
            }
            let Ok(raw) = fs::read_to_string(&path) else {
                continue;
            };
            if let Some(mt) = file_mtime_ms(&path) {
                disk_cache().lock().insert(path.clone(), (mt, raw.clone()));
            }
            let rel_str = path
                .strip_prefix(&vault_dir)
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_else(|_| path.file_name().unwrap_or_default().to_string_lossy().to_string());

            let (folder_id, _) = ensure_folder_chain(&mut guard.folders, &segs);

            let matched_id = disk_index
                .iter()
                .find(|(_, v)| v.as_str() == rel_str.as_str())
                .map(|(k, _)| k.clone());

            if let Some(nid) = matched_id
                && let Some(existing) = guard.notes.iter_mut().find(|n| n.id == nid && !n.is_locked)
            {
                if existing.content != raw {
                    existing.content = raw;
                    existing.folder_id = folder_id.clone();
                    existing.updated_at = now_iso();
                    compute_note_stats(existing, auto_tags);
                    imported_or_updated += 1;
                }
                continue;
            }

            let stem = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Note");
            let parsed = parse_frontmatter_and_body(&raw);
            let clean_stem = strip_notion_hex_suffix(stem);
            let title = parsed
                .title
                .clone()
                .unwrap_or_else(|| infer_title_from_content(&clean_stem, &parsed.body));
            let content = if raw.trim_start().starts_with("---") {
                build_imported_note_body(parsed, &title)
            } else {
                raw
            };

            let now = now_iso();
            let note_id = Uuid::new_v4().to_string();
            disk_index.insert(note_id.clone(), rel_str);
            let mut rec = NoteRecord {
                id: note_id,
                title,
                content,
                tags: Vec::new(),
                aliases: Vec::new(),
                parent_id: None,
                folder_id,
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
            compute_note_stats(&mut rec, auto_tags);
            guard.notes.push(rec);
            imported_or_updated += 1;
        }

        if imported_or_updated > 0 || !guard.notes.is_empty() {
            let _ = crate::storage::save_json_atomic(
                &self.data_store_dir().join("store.json"),
                &*guard,
            );
            let _ = crate::storage::save_json_atomic(&disk_index_path(&vault_dir), &disk_index);
        }
        Ok(imported_or_updated)
    }

    pub fn switch_vault_folder(&self, folder_path: &Path) -> Result<VaultSwitchReport, String> {
        if !folder_path.exists() {
            fs::create_dir_all(folder_path)
                .map_err(|e| format!("Création dossier coffre impossible : {e}"))?;
        }
        if !folder_path.is_dir() {
            return Err("Le chemin choisi n'est pas un dossier.".to_string());
        }

        let canonical = fs::canonicalize(folder_path).unwrap_or_else(|_| folder_path.to_path_buf());
        let data_dir = canonical.join(".notebook");
        let _ = fs::create_dir_all(data_dir.join("assets"));
        let store_path = data_dir.join("store.json");
        let mut data: NotesStoreData =
            crate::storage::load_json(&store_path).unwrap_or_default();
        data.seeded_welcome = true;

        let auto_tags = data.config.auto_extract_tags;
        for n in &mut data.notes {
            compute_note_stats(n, auto_tags);
        }

        {
            *self.root_dir.write() = canonical.clone();
            *self.external_md_mode.write() = true;
            *self.state.write() = data;
        }

        let imported = self.scan_disk_into_external_vault()?;

        let mut reg = load_vault_registry();
        let dir_str = canonical.to_string_lossy().to_string();
        reg.active_vault_dir = Some(dir_str.clone());
        reg.external_md_mode = true;
        reg.recent_vaults.retain(|v| !v.eq_ignore_ascii_case(&dir_str));
        reg.recent_vaults.insert(0, dir_str.clone());
        reg.recent_vaults.truncate(8);
        let _ = save_vault_registry(&reg);

        let guard = self.state.read();
        Ok(VaultSwitchReport {
            vault_dir: dir_str,
            external_md_mode: true,
            notes_count: guard.notes.len(),
            folders_count: guard.folders.len(),
            imported_from_disk: imported,
        })
    }

    pub fn reset_to_default_vault(&self) -> Result<VaultSwitchReport, String> {
        let default_dir = default_internal_vault_dir();
        let _ = fs::create_dir_all(default_dir.join("assets"));
        let store_path = default_dir.join("store.json");
        let mut data: NotesStoreData =
            crate::storage::load_json(&store_path).unwrap_or_default();
        if !data.seeded_welcome && data.notes.is_empty() {
            super::seed_welcome_notes(&mut data);
            data.seeded_welcome = true;
            let _ = crate::storage::save_json_atomic(&store_path, &data);
        }
        let auto_tags = data.config.auto_extract_tags;
        for n in &mut data.notes {
            compute_note_stats(n, auto_tags);
        }
        {
            *self.root_dir.write() = default_dir.clone();
            *self.external_md_mode.write() = false;
            *self.state.write() = data;
        }

        let mut reg = load_vault_registry();
        reg.active_vault_dir = None;
        reg.external_md_mode = false;
        let _ = save_vault_registry(&reg);

        let guard = self.state.read();
        Ok(VaultSwitchReport {
            vault_dir: default_dir.to_string_lossy().to_string(),
            external_md_mode: false,
            notes_count: guard.notes.len(),
            folders_count: guard.folders.len(),
            imported_from_disk: 0,
        })
    }

    /// Bulk import an entire directory of `.md`/`.txt`/`.html` + attachments (Obsidian/Notion/local folder).
    pub fn bulk_import_folder(
        &self,
        folder_path: &Path,
        root_folder_name: Option<String>,
    ) -> Result<BulkImportReport, String> {
        if !folder_path.is_dir() {
            return Err("Dossier introuvable.".to_string());
        }
        let mut files = Vec::new();
        scan_dir_entries_recursive(folder_path, folder_path, &[], &mut files);
        if files.is_empty() {
            return Err("Le dossier sélectionné ne contient aucun fichier.".to_string());
        }

        let wrapper = root_folder_name
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .or_else(|| {
                folder_path
                    .file_name()
                    .and_then(|s| s.to_str())
                    .map(strip_notion_hex_suffix)
            });

        let mut raw_entries: Vec<(Vec<String>, String, Vec<u8>)> = Vec::new();
        for (segs, path) in files {
            if let Ok(bytes) = fs::read(&path) {
                let name = path
                    .file_name()
                    .and_then(|s| s.to_str())
                    .unwrap_or("fichier")
                    .to_string();
                let mut full_segs = Vec::new();
                if let Some(ref w) = wrapper {
                    full_segs.push(w.clone());
                }
                full_segs.extend(segs);
                raw_entries.push((full_segs, name, bytes));
            }
        }

        self.ingest_bulk_entries(
            raw_entries,
            folder_path.file_name().and_then(|s| s.to_str()).unwrap_or("Dossier").to_string(),
        )
    }

    /// Bulk import a Notion, Obsidian, or Note-Book `.zip` archive cleanly.
    pub fn bulk_import_zip(
        &self,
        zip_path: &Path,
        root_folder_name: Option<String>,
    ) -> Result<BulkImportReport, String> {
        let f = fs::File::open(zip_path)
            .map_err(|e| format!("Ouverture ZIP impossible : {e}"))?;
        let mut archive = ZipArchive::new(f)
            .map_err(|e| format!("Archive ZIP invalide : {e}"))?;

        let wrapper = root_folder_name
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .or_else(|| {
                zip_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .map(strip_notion_hex_suffix)
            });

        // If this ZIP is a Note-Book backup containing store.json, merge notes/folders from it
        let backup_store: Option<NotesStoreData> = {
            if let Ok(mut store_entry) = archive.by_name("store.json") {
                let mut raw = String::new();
                if store_entry.read_to_string(&mut raw).is_ok() {
                    serde_json::from_str::<NotesStoreData>(&raw).ok()
                } else {
                    None
                }
            } else {
                None
            }
        };

        if let Some(parsed_store) = backup_store {
            let mut notes_added = 0usize;
            let mut folders_added = 0usize;
            let mut atts_added = 0usize;
            {
                let mut guard = self.state.write();
                let existing_folder_ids: HashSet<String> =
                    guard.folders.iter().map(|f| f.id.clone()).collect();
                for f_in in parsed_store.folders {
                    if !existing_folder_ids.contains(&f_in.id) {
                        guard.folders.push(f_in);
                        folders_added += 1;
                    }
                }
                let existing_note_ids: HashSet<String> =
                    guard.notes.iter().map(|n| n.id.clone()).collect();
                for mut n_in in parsed_store.notes {
                    if existing_note_ids.contains(&n_in.id) {
                        n_in.id = Uuid::new_v4().to_string();
                    }
                    atts_added += n_in.attachments.len();
                    compute_note_stats(&mut n_in, guard.config.auto_extract_tags);
                    guard.notes.push(n_in);
                    notes_added += 1;
                }
                let _ = self.persist_locked(&guard);
            }
            for i in 0..archive.len() {
                if let Ok(mut ent) = archive.by_index(i) {
                    let name = ent.name().replace('\\', "/");
                    if let Some(rel) = name.strip_prefix("assets/")
                        && !ent.is_dir()
                        && !rel.contains("..")
                    {
                        let dest = self.assets_dir().join(rel);
                        if let Some(p) = dest.parent() {
                            let _ = fs::create_dir_all(p);
                        }
                        let mut buf = Vec::new();
                        if ent.read_to_end(&mut buf).is_ok() {
                            let _ = fs::write(dest, buf);
                        }
                    }
                }
            }
            return Ok(BulkImportReport {
                notes_imported: notes_added,
                folders_created: folders_added,
                attachments_imported: atts_added,
                source_label: zip_path
                    .file_name()
                    .and_then(|s| s.to_str())
                    .unwrap_or("archive.zip")
                    .to_string(),
            });
        }

        let mut raw_entries: Vec<(Vec<String>, String, Vec<u8>)> = Vec::new();
        for i in 0..archive.len() {
            let Ok(mut ent) = archive.by_index(i) else {
                continue;
            };
            if ent.is_dir() {
                continue;
            }
            let entry_name = ent.name().replace('\\', "/");
            if entry_name.contains("..") {
                continue;
            }
            let parts: Vec<String> = entry_name
                .split('/')
                .filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .collect();
            if parts.is_empty() || parts.iter().any(|s| should_skip_dir_name(s)) {
                continue;
            }
            let file_name = parts.last().cloned().unwrap_or_default();
            let dir_segs = &parts[..parts.len().saturating_sub(1)];
            let mut full_segs = Vec::new();
            if let Some(ref w) = wrapper {
                full_segs.push(w.clone());
            }
            full_segs.extend(dir_segs.iter().cloned());

            let mut buf = Vec::new();
            if ent.read_to_end(&mut buf).is_ok() {
                raw_entries.push((full_segs, file_name, buf));
            }
        }

        self.ingest_bulk_entries(
            raw_entries,
            zip_path.file_name().and_then(|s| s.to_str()).unwrap_or("archive.zip").to_string(),
        )
    }

    fn ingest_bulk_entries(
        &self,
        entries: Vec<(Vec<String>, String, Vec<u8>)>,
        source_label: String,
    ) -> Result<BulkImportReport, String> {
        let mut folders_created = 0usize;
        let mut notes_imported = 0usize;
        let mut attachments_imported = 0usize;

        // Pass 1: store attachment binaries into assets & record rel lookup
        let mut asset_map: HashMap<String, (super::NoteAttachment, String)> = HashMap::new();
        let assets_root = self.assets_dir();
        let import_bucket = format!("import_{}", &Uuid::new_v4().to_string()[..8]);
        let _ = fs::create_dir_all(assets_root.join(&import_bucket));

        for (segs, file_name, bytes) in &entries {
            let ext_lc = Path::new(file_name)
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            let Some((kind, mime)) = attachment_kind_and_mime(&ext_lc) else {
                continue;
            };
            let att_id = Uuid::new_v4().to_string();
            let safe_name = format!("{}_{}", &att_id[..8], sanitize_fs_segment(file_name));
            let rel_path = format!("{}/{}", import_bucket, safe_name);
            let disk_path = assets_root.join(&import_bucket).join(&safe_name);
            if fs::write(&disk_path, bytes).is_err() {
                continue;
            }
            let att = super::NoteAttachment {
                id: att_id.clone(),
                name: file_name.clone(),
                kind,
                mime: mime.to_string(),
                rel_path,
                size_bytes: bytes.len() as u64,
                width: None,
                height: None,
                ocr_text: String::new(),
                sketch_strokes_json: None,
                created_at: now_iso(),
            };
            let key_full = if segs.is_empty() {
                file_name.clone()
            } else {
                format!("{}/{}", segs.join("/"), file_name)
            };
            asset_map.insert(key_full, (att, att_id));
            attachments_imported += 1;
        }

        let lookup_ids: HashMap<String, String> = asset_map
            .iter()
            .map(|(k, (_, id))| (k.clone(), id.clone()))
            .collect();

        // Pass 2: create folders & notes
        let mut guard = self.state.write();
        let auto_tags = guard.config.auto_extract_tags;

        for (segs, file_name, bytes) in entries {
            let ext_lc = Path::new(&file_name)
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_ascii_lowercase();
            if !matches!(ext_lc.as_str(), "md" | "markdown" | "txt" | "html" | "htm") {
                continue;
            }
            let raw = String::from_utf8_lossy(&bytes).to_string();
            let stem = Path::new(&file_name)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("Note");
            let clean_stem = strip_notion_hex_suffix(stem);

            let (title, raw_body) = if ext_lc == "html" || ext_lc == "htm" {
                let doc = scraper::Html::parse_document(&raw);
                let title_sel = scraper::Selector::parse("title").ok();
                let html_title = title_sel
                    .and_then(|sel| doc.select(&sel).next())
                    .map(|el| el.text().collect::<String>().trim().to_string())
                    .filter(|s| !s.is_empty())
                    .unwrap_or_else(|| clean_stem.clone());
                let body_sel = scraper::Selector::parse("body").ok();
                let text = body_sel
                    .and_then(|sel| doc.select(&sel).next())
                    .map(|el| el.text().collect::<Vec<_>>().join(" "))
                    .unwrap_or(raw);
                (html_title, text.split_whitespace().collect::<Vec<_>>().join(" "))
            } else {
                let parsed = parse_frontmatter_and_body(&raw);
                let t = parsed
                    .title
                    .clone()
                    .unwrap_or_else(|| infer_title_from_content(&clean_stem, &parsed.body));
                (t, build_imported_note_body(parsed, &clean_stem))
            };

            let body = rewrite_markdown_media_refs(&raw_body, &lookup_ids);
            let (folder_id, created_cnt) = ensure_folder_chain(&mut guard.folders, &segs);
            folders_created += created_cnt;

            let mut attached_for_note = Vec::new();
            for (att, att_id) in asset_map.values() {
                if body.contains(&format!("note-asset://{}", att_id)) {
                    attached_for_note.push(att.clone());
                }
            }

            let now = now_iso();
            let mut note = NoteRecord {
                id: Uuid::new_v4().to_string(),
                title,
                content: body,
                tags: Vec::new(),
                aliases: Vec::new(),
                parent_id: None,
                folder_id,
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
                attachments: attached_for_note,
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
            compute_note_stats(&mut note, auto_tags);
            guard.notes.push(note);
            notes_imported += 1;
        }

        self.persist_locked(&guard)?;
        Ok(BulkImportReport {
            notes_imported,
            folders_created,
            attachments_imported,
            source_label,
        })
    }
}

#[allow(dead_code)]
fn _unused_marker(_: CreateNoteInput) {}

#[cfg(test)]
mod tests {
    use super::{file_mtime_ms, is_external_disk_conflict};

    #[test]
    fn external_disk_conflict_detects_newer_external_edits() {
        assert!(!is_external_disk_conflict(
            Some(1000),
            Some(2000),
            "same",
            Some("same"),
            "same"
        ));
        assert!(!is_external_disk_conflict(
            Some(1000),
            Some(1200),
            "old",
            Some("old"),
            "new"
        ));
        assert!(is_external_disk_conflict(
            Some(1000),
            Some(3000),
            "edited outside",
            Some("initial"),
            "edited inside"
        ));
        assert!(!is_external_disk_conflict(
            Some(1000),
            Some(3000),
            "initial",
            Some("initial"),
            "edited inside"
        ));
    }

    #[test]
    fn file_mtime_ms_reads_existing_file_timestamp() {
        let p = std::env::temp_dir().join("notebook_vault_mtime_test.txt");
        std::fs::write(&p, "hello").expect("write tmp");
        let mt = file_mtime_ms(&p);
        assert!(mt.is_some() && mt.unwrap() > 0);
        let _ = std::fs::remove_file(&p);
    }
}

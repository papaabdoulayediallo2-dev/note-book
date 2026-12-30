//! Dossiers externes montés (PDF, Word, PowerPoint, Excel, etc.) & lecteurs natifs OOXML / PDF / CSV / Texte.

use super::{MountedDocFolder, NotesStudioStore, now_iso};
use base64::Engine;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use uuid::Uuid;
use zip::ZipArchive;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MountedFileItem {
    pub name: String,
    pub path: String,
    pub ext: String,
    pub kind: String, // "pdf" | "word" | "ppt" | "excel" | "image" | "video" | "audio" | "markdown" | "code" | "text" | "other"
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MountedDirNode {
    pub name: String,
    pub path: String,
    pub dirs: Vec<MountedDirNode>,
    pub files: Vec<MountedFileItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MountedFolderTree {
    pub id: String,
    pub name: String,
    pub path: String,
    pub added_at: String,
    pub exists: bool,
    pub root: MountedDirNode,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "block_type", rename_all = "snake_case")]
pub enum DocxBlock {
    Heading { level: u8, text: String },
    Paragraph { text: String },
    Table { rows: Vec<Vec<String>> },
    Image { name: String, data_url: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PptxSlideData {
    pub index: usize,
    pub title: String,
    pub paragraphs: Vec<String>,
    pub notes: String,
    pub images: Vec<String>, // data URLs
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SheetData {
    pub name: String,
    pub rows: Vec<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExternalDocContent {
    pub path: String,
    pub name: String,
    pub ext: String,
    pub kind: String,
    pub size_bytes: u64,
    pub data_url: Option<String>,
    pub text_content: Option<String>,
    pub pdf_pages: Option<Vec<(u32, String)>>,
    pub docx_blocks: Option<Vec<DocxBlock>>,
    pub pptx_slides: Option<Vec<PptxSlideData>>,
    pub sheets: Option<Vec<SheetData>>,
    pub warning: Option<String>,
}

pub fn classify_external_ext(ext: &str) -> &'static str {
    match ext.to_ascii_lowercase().as_str() {
        "pdf" => "pdf",
        "docx" | "doc" | "odt" | "rtf" => "word",
        "pptx" | "ppt" | "odp" => "ppt",
        "xlsx" | "xls" | "ods" | "csv" | "tsv" => "excel",
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg" | "bmp" | "ico" => "image",
        "mp4" | "webm" | "mov" | "mkv" | "avi" => "video",
        "mp3" | "wav" | "ogg" | "m4a" | "flac" => "audio",
        "md" | "markdown" => "markdown",
        "rs" | "ts" | "tsx" | "js" | "jsx" | "py" | "sql" | "json" | "yaml" | "yml" | "toml"
        | "html" | "htm" | "css" | "c" | "cpp" | "h" | "hpp" | "java" | "go" | "sh" | "ps1"
        | "xml" | "php" | "rb" | "swift" | "kt" => "code",
        "txt" | "log" | "ini" | "env" | "conf" => "text",
        _ => "other",
    }
}

fn should_skip_scan_name(name: &str) -> bool {
    let lc = name.to_ascii_lowercase();
    lc.starts_with('.')
        || lc.starts_with("~$")
        || matches!(lc.as_str(), "node_modules" | "target" | "__pycache__" | ".git")
}

fn file_item_from_path(path: &Path) -> Option<MountedFileItem> {
    if !path.is_file() {
        return None;
    }
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string());
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let kind = classify_external_ext(&ext).to_string();
    let size_bytes = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    Some(MountedFileItem {
        name,
        path: path.to_string_lossy().to_string(),
        ext,
        kind,
        size_bytes,
    })
}

fn scan_dir_tree(dir: &Path, depth: usize) -> MountedDirNode {
    let name = dir
        .file_name()
        .and_then(|s| s.to_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| dir.to_string_lossy().to_string());
    let mut dirs = Vec::new();
    let mut files = Vec::new();

    if depth <= 6
        && let Ok(entries) = fs::read_dir(dir)
    {
        let mut items: Vec<_> = entries.flatten().collect();
        items.sort_by_key(|e| e.file_name());
        for ent in items {
            let path = ent.path();
            let ename = ent.file_name().to_string_lossy().to_string();
            if should_skip_scan_name(&ename) {
                continue;
            }
            if path.is_dir() {
                dirs.push(scan_dir_tree(&path, depth + 1));
            } else if let Some(item) = file_item_from_path(&path) {
                files.push(item);
            }
        }
    }

    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    MountedDirNode {
        name,
        path: dir.to_string_lossy().to_string(),
        dirs,
        files,
    }
}

fn build_mounted_tree(folder: &MountedDocFolder) -> MountedFolderTree {
    let p = Path::new(&folder.path);
    let exists = p.is_dir();
    let root = if exists {
        scan_dir_tree(p, 0)
    } else {
        MountedDirNode {
            name: folder.name.clone(),
            path: folder.path.clone(),
            dirs: Vec::new(),
            files: Vec::new(),
        }
    };
    MountedFolderTree {
        id: folder.id.clone(),
        name: folder.name.clone(),
        path: folder.path.clone(),
        added_at: folder.added_at.clone(),
        exists,
        root,
    }
}

fn decode_xml_entities(raw: &str) -> String {
    let mut s = raw
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&apos;", "'")
        .replace("&#10;", "\n")
        .replace("&#13;", "");

    static DEC_RE: OnceLock<Regex> = OnceLock::new();
    let re = DEC_RE.get_or_init(|| Regex::new(r"&#(\d+);").expect("xml dec re"));
    s = re
        .replace_all(&s, |caps: &regex::Captures| {
            caps.get(1)
                .and_then(|m| m.as_str().parse::<u32>().ok())
                .and_then(char::from_u32)
                .map(|c| c.to_string())
                .unwrap_or_default()
        })
        .to_string();
    s
}

fn strip_tags_text(xml_chunk: &str) -> String {
    static TAG_RE: OnceLock<Regex> = OnceLock::new();
    let re = TAG_RE.get_or_init(|| Regex::new(r"<[^>]+>").expect("tag re"));
    let stripped = re.replace_all(xml_chunk, "");
    decode_xml_entities(&stripped)
}

fn extract_tag_inner_runs(xml_chunk: &str, tag_pattern: &str) -> String {
    let Ok(re) = Regex::new(tag_pattern) else {
        return strip_tags_text(xml_chunk);
    };
    let mut out = String::new();
    for caps in re.captures_iter(xml_chunk) {
        if let Some(m) = caps.get(1) {
            out.push_str(&decode_xml_entities(m.as_str()));
        }
    }
    out
}

fn image_mime_for_path(name: &str) -> Option<&'static str> {
    let ext = Path::new(name)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "webp" => Some("image/webp"),
        "svg" => Some("image/svg+xml"),
        "bmp" => Some("image/bmp"),
        _ => None,
    }
}

fn read_zip_string(archive: &mut ZipArchive<fs::File>, entry: &str) -> Option<String> {
    let mut f = archive.by_name(entry).ok()?;
    let mut buf = String::new();
    f.read_to_string(&mut buf).ok()?;
    Some(buf)
}

fn parse_docx_blocks(path: &Path) -> Result<Vec<DocxBlock>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture DOCX impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("DOCX invalide : {e}"))?;
    let doc_xml = read_zip_string(&mut archive, "word/document.xml")
        .ok_or_else(|| "word/document.xml introuvable dans le fichier Word.".to_string())?;

    let mut media_images: Vec<(String, String)> = Vec::new();
    for i in 0..archive.len() {
        if let Ok(mut ent) = archive.by_index(i) {
            let ename = ent.name().to_string();
            if ename.starts_with("word/media/")
                && !ent.is_dir()
                && media_images.len() < 24
                && let Some(mime) = image_mime_for_path(&ename)
            {
                let mut bytes = Vec::new();
                if ent.read_to_end(&mut bytes).is_ok() && bytes.len() <= 4 * 1024 * 1024 {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
                    let short_name = Path::new(&ename)
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or("image")
                        .to_string();
                    media_images.push((short_name, format!("data:{mime};base64,{b64}")));
                }
            }
        }
    }

    static TBL_RE: OnceLock<Regex> = OnceLock::new();
    static P_RE: OnceLock<Regex> = OnceLock::new();
    static STYLE_RE: OnceLock<Regex> = OnceLock::new();
    static TR_RE: OnceLock<Regex> = OnceLock::new();
    static TC_RE: OnceLock<Regex> = OnceLock::new();

    let tbl_re = TBL_RE.get_or_init(|| Regex::new(r"(?s)<w:tbl\b[^>]*>.*?</w:tbl>").expect("tbl re"));
    let p_re = P_RE.get_or_init(|| Regex::new(r"(?s)<w:p\b[^>]*>.*?</w:p>").expect("p re"));
    let style_re = STYLE_RE.get_or_init(|| Regex::new(r#"<w:pStyle\s+w:val="([^"]+)""#).expect("style re"));
    let tr_re = TR_RE.get_or_init(|| Regex::new(r"(?s)<w:tr\b[^>]*>(.*?)</w:tr>").expect("tr re"));
    let tc_re = TC_RE.get_or_init(|| Regex::new(r"(?s)<w:tc\b[^>]*>(.*?)</w:tc>").expect("tc re"));

    let mut blocks = Vec::new();
    // Tokenize tables and paragraphs in document order by tracking byte spans
    let mut cursor = 0usize;
    for tbl_match in tbl_re.find_iter(&doc_xml) {
        let before = &doc_xml[cursor..tbl_match.start()];
        for pm in p_re.find_iter(before) {
            let p_xml = pm.as_str();
            let text = extract_tag_inner_runs(p_xml, r"(?s)<w:t\b[^>]*>(.*?)</w:t>");
            let trimmed = text.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Some(sc) = style_re.captures(p_xml).and_then(|c| c.get(1)) {
                let sv = sc.as_str().to_ascii_lowercase();
                if sv.contains("title") || sv.contains("heading1") || sv.contains("titre1") || sv == "1" {
                    blocks.push(DocxBlock::Heading { level: 1, text: trimmed.to_string() });
                    continue;
                }
                if sv.contains("heading2") || sv.contains("titre2") || sv == "2" {
                    blocks.push(DocxBlock::Heading { level: 2, text: trimmed.to_string() });
                    continue;
                }
                if sv.contains("heading3") || sv.contains("titre3") || sv == "3" {
                    blocks.push(DocxBlock::Heading { level: 3, text: trimmed.to_string() });
                    continue;
                }
            }
            blocks.push(DocxBlock::Paragraph { text: trimmed.to_string() });
        }

        let mut rows = Vec::new();
        for tr in tr_re.captures_iter(tbl_match.as_str()) {
            let mut row = Vec::new();
            for tc in tc_re.captures_iter(tr.get(1).map(|m| m.as_str()).unwrap_or("")) {
                let cell_txt = extract_tag_inner_runs(
                    tc.get(1).map(|m| m.as_str()).unwrap_or(""),
                    r"(?s)<w:t\b[^>]*>(.*?)</w:t>",
                );
                row.push(cell_txt.trim().to_string());
            }
            if !row.is_empty() {
                rows.push(row);
            }
        }
        if !rows.is_empty() {
            blocks.push(DocxBlock::Table { rows });
        }
        cursor = tbl_match.end();
    }

    let tail = &doc_xml[cursor..];
    for pm in p_re.find_iter(tail) {
        let p_xml = pm.as_str();
        let text = extract_tag_inner_runs(p_xml, r"(?s)<w:t\b[^>]*>(.*?)</w:t>");
        let trimmed = text.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Some(sc) = style_re.captures(p_xml).and_then(|c| c.get(1)) {
            let sv = sc.as_str().to_ascii_lowercase();
            if sv.contains("title") || sv.contains("heading1") || sv.contains("titre1") || sv == "1" {
                blocks.push(DocxBlock::Heading { level: 1, text: trimmed.to_string() });
                continue;
            }
            if sv.contains("heading2") || sv.contains("titre2") || sv == "2" {
                blocks.push(DocxBlock::Heading { level: 2, text: trimmed.to_string() });
                continue;
            }
            if sv.contains("heading3") || sv.contains("titre3") || sv == "3" {
                blocks.push(DocxBlock::Heading { level: 3, text: trimmed.to_string() });
                continue;
            }
        }
        blocks.push(DocxBlock::Paragraph { text: trimmed.to_string() });
    }

    for (name, data_url) in media_images {
        blocks.push(DocxBlock::Image { name, data_url });
    }

    Ok(blocks)
}

fn trailing_number(s: &str) -> usize {
    let digits: String = s
        .chars()
        .rev()
        .skip_while(|c| !c.is_ascii_digit())
        .take_while(|c| c.is_ascii_digit())
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .collect();
    digits.parse::<usize>().unwrap_or(0)
}

fn parse_pptx_slides(path: &Path) -> Result<Vec<PptxSlideData>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture PPTX impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("PPTX invalide : {e}"))?;

    let mut slide_entries: Vec<(usize, String)> = Vec::new();
    let mut notes_by_idx: HashMap<usize, String> = HashMap::new();
    let mut media_by_name: HashMap<String, String> = HashMap::new();

    for i in 0..archive.len() {
        if let Ok(mut ent) = archive.by_index(i) {
            let name = ent.name().to_string();
            if name.starts_with("ppt/slides/slide") && name.ends_with(".xml") {
                let stem = name.trim_end_matches(".xml");
                slide_entries.push((trailing_number(stem), name));
            } else if name.starts_with("ppt/notesSlides/notesSlide") && name.ends_with(".xml") {
                let stem = name.trim_end_matches(".xml");
                let idx = trailing_number(stem);
                let mut xml = String::new();
                if ent.read_to_string(&mut xml).is_ok() {
                    let note_txt = extract_paragraphs_ap(&xml).join("\n");
                    notes_by_idx.insert(idx, note_txt);
                }
            } else if name.starts_with("ppt/media/")
                && !ent.is_dir()
                && media_by_name.len() < 48
                && let Some(mime) = image_mime_for_path(&name)
            {
                let mut bytes = Vec::new();
                if ent.read_to_end(&mut bytes).is_ok() && bytes.len() <= 4 * 1024 * 1024 {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
                    let fname = Path::new(&name)
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or("")
                        .to_string();
                    media_by_name.insert(fname, format!("data:{mime};base64,{b64}"));
                }
            }
        }
    }

    slide_entries.sort_by_key(|(idx, _)| *idx);
    if slide_entries.is_empty() {
        return Err("Aucune diapositive trouvée dans le fichier PowerPoint.".to_string());
    }

    static TARGET_RE: OnceLock<Regex> = OnceLock::new();
    let target_re = TARGET_RE.get_or_init(|| Regex::new(r#"Target="([^"]+)""#).expect("rels target re"));

    let mut slides = Vec::new();
    for (pos, (slide_num, entry_name)) in slide_entries.into_iter().enumerate() {
        let xml = read_zip_string(&mut archive, &entry_name).unwrap_or_default();
        let paras = extract_paragraphs_ap(&xml);
        let title = paras
            .first()
            .cloned()
            .unwrap_or_else(|| format!("Diapositive {}", pos + 1));
        let body_paras = if paras.len() > 1 {
            paras[1..].to_vec()
        } else {
            Vec::new()
        };

        let rels_name = entry_name.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
        let mut slide_imgs = Vec::new();
        if let Some(rels_xml) = read_zip_string(&mut archive, &rels_name) {
            for caps in target_re.captures_iter(&rels_xml) {
                if let Some(t) = caps.get(1) {
                    let fname = Path::new(t.as_str())
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or("");
                    if let Some(du) = media_by_name.get(fname)
                        && !slide_imgs.contains(du)
                    {
                        slide_imgs.push(du.clone());
                    }
                }
            }
        }

        slides.push(PptxSlideData {
            index: pos + 1,
            title,
            paragraphs: body_paras,
            notes: notes_by_idx.get(&slide_num).cloned().unwrap_or_default(),
            images: slide_imgs,
        });
    }

    Ok(slides)
}

fn extract_paragraphs_ap(xml: &str) -> Vec<String> {
    static AP_RE: OnceLock<Regex> = OnceLock::new();
    let re = AP_RE.get_or_init(|| Regex::new(r"(?s)<a:p\b[^>]*>(.*?)</a:p>").expect("ap re"));
    let mut out = Vec::new();
    for caps in re.captures_iter(xml) {
        let p_xml = caps.get(1).map(|m| m.as_str()).unwrap_or("");
        let txt = extract_tag_inner_runs(p_xml, r"(?s)<a:t\b[^>]*>(.*?)</a:t>");
        let trimmed = txt.trim();
        if !trimmed.is_empty() {
            out.push(trimmed.to_string());
        }
    }
    out
}

fn col_letters_to_idx(col: &str) -> usize {
    let mut idx = 0usize;
    for b in col.bytes() {
        if b.is_ascii_alphabetic() {
            idx = idx * 26 + ((b.to_ascii_uppercase() - b'A') as usize + 1);
        }
    }
    idx.saturating_sub(1)
}

fn parse_xlsx_sheets(path: &Path) -> Result<Vec<SheetData>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture XLSX impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("XLSX invalide : {e}"))?;

    // 1. Shared strings
    let mut shared_strings: Vec<String> = Vec::new();
    if let Some(sst_xml) = read_zip_string(&mut archive, "xl/sharedStrings.xml") {
        static SI_RE: OnceLock<Regex> = OnceLock::new();
        let si_re = SI_RE.get_or_init(|| Regex::new(r"(?s)<si\b[^>]*>(.*?)</si>").expect("si re"));
        for caps in si_re.captures_iter(&sst_xml) {
            let txt = extract_tag_inner_runs(
                caps.get(1).map(|m| m.as_str()).unwrap_or(""),
                r"(?s)<t\b[^>]*>(.*?)</t>",
            );
            shared_strings.push(txt);
        }
    }

    // 2. Sheet names from workbook.xml
    let mut sheet_names: Vec<String> = Vec::new();
    if let Some(wb_xml) = read_zip_string(&mut archive, "xl/workbook.xml") {
        static SH_RE: OnceLock<Regex> = OnceLock::new();
        let sh_re = SH_RE.get_or_init(|| Regex::new(r#"<sheet\b[^>]*name="([^"]+)""#).expect("sh re"));
        for caps in sh_re.captures_iter(&wb_xml) {
            if let Some(m) = caps.get(1) {
                sheet_names.push(decode_xml_entities(m.as_str()));
            }
        }
    }

    let mut sheet_files: Vec<(usize, String)> = Vec::new();
    for i in 0..archive.len() {
        if let Ok(ent) = archive.by_index(i) {
            let name = ent.name().to_string();
            if name.starts_with("xl/worksheets/sheet") && name.ends_with(".xml") {
                sheet_files.push((trailing_number(name.trim_end_matches(".xml")), name));
            }
        }
    }
    sheet_files.sort_by_key(|(n, _)| *n);

    static ROW_RE: OnceLock<Regex> = OnceLock::new();
    static CELL_RE: OnceLock<Regex> = OnceLock::new();
    static REF_RE: OnceLock<Regex> = OnceLock::new();
    static TYPE_RE: OnceLock<Regex> = OnceLock::new();
    static VAL_RE: OnceLock<Regex> = OnceLock::new();

    let row_re = ROW_RE.get_or_init(|| Regex::new(r"(?s)<row\b[^>]*>(.*?)</row>").expect("row re"));
    let cell_re = CELL_RE.get_or_init(|| Regex::new(r"(?s)<c\b([^>]*)>(.*?)</c>").expect("cell re"));
    let ref_re = REF_RE.get_or_init(|| Regex::new(r#"r="([A-Za-z]+)\d+""#).expect("ref re"));
    let type_re = TYPE_RE.get_or_init(|| Regex::new(r#"t="([^"]+)""#).expect("type re"));
    let val_re = VAL_RE.get_or_init(|| Regex::new(r"(?s)<v\b[^>]*>(.*?)</v>").expect("val re"));

    let mut sheets = Vec::new();
    for (idx, (_, entry_name)) in sheet_files.into_iter().enumerate() {
        let xml = read_zip_string(&mut archive, &entry_name).unwrap_or_default();
        let mut rows: Vec<Vec<String>> = Vec::new();
        let mut max_cols = 0usize;

        for rcaps in row_re.captures_iter(&xml) {
            if rows.len() >= 400 {
                break;
            }
            let r_xml = rcaps.get(1).map(|m| m.as_str()).unwrap_or("");
            let mut row_cells: Vec<(usize, String)> = Vec::new();
            let mut seq_col = 0usize;

            for ccaps in cell_re.captures_iter(r_xml) {
                let attrs = ccaps.get(1).map(|m| m.as_str()).unwrap_or("");
                let inner = ccaps.get(2).map(|m| m.as_str()).unwrap_or("");
                let col_idx = ref_re
                    .captures(attrs)
                    .and_then(|c| c.get(1))
                    .map(|m| col_letters_to_idx(m.as_str()))
                    .unwrap_or(seq_col);
                seq_col = col_idx + 1;
                if col_idx >= 60 {
                    continue;
                }
                let cell_type = type_re
                    .captures(attrs)
                    .and_then(|c| c.get(1))
                    .map(|m| m.as_str())
                    .unwrap_or("");

                let value = if cell_type == "inlineStr" {
                    extract_tag_inner_runs(inner, r"(?s)<t\b[^>]*>(.*?)</t>")
                } else if let Some(v_raw) = val_re.captures(inner).and_then(|c| c.get(1)).map(|m| m.as_str().trim()) {
                    if cell_type == "s" {
                        v_raw
                            .parse::<usize>()
                            .ok()
                            .and_then(|i| shared_strings.get(i))
                            .cloned()
                            .unwrap_or_default()
                    } else if cell_type == "b" {
                        if v_raw == "1" { "TRUE".to_string() } else { "FALSE".to_string() }
                    } else {
                        decode_xml_entities(v_raw)
                    }
                } else {
                    String::new()
                };

                max_cols = max_cols.max(col_idx + 1);
                row_cells.push((col_idx, value));
            }

            let mut dense = vec![String::new(); max_cols.max(1)];
            for (c_idx, val) in row_cells {
                if c_idx < dense.len() {
                    dense[c_idx] = val;
                }
            }
            rows.push(dense);
        }

        for r in &mut rows {
            if r.len() < max_cols {
                r.resize(max_cols, String::new());
            }
        }

        let name = sheet_names
            .get(idx)
            .cloned()
            .unwrap_or_else(|| format!("Feuille {}", idx + 1));
        sheets.push(SheetData { name, rows });
    }

    Ok(sheets)
}

fn parse_csv_rows(raw: &str, delimiter: char) -> Vec<Vec<String>> {
    let mut rows = Vec::new();
    for line in raw.lines().take(500) {
        let mut cells = Vec::new();
        let mut cur = String::new();
        let mut in_quotes = false;
        let chars: Vec<char> = line.chars().collect();
        let mut i = 0usize;
        while i < chars.len() {
            let c = chars[i];
            if c == '"' {
                if in_quotes && chars.get(i + 1) == Some(&'"') {
                    cur.push('"');
                    i += 2;
                    continue;
                }
                in_quotes = !in_quotes;
            } else if c == delimiter && !in_quotes {
                cells.push(cur.trim().to_string());
                cur.clear();
            } else {
                cur.push(c);
            }
            i += 1;
        }
        cells.push(cur.trim().to_string());
        rows.push(cells);
    }
    rows
}

pub fn read_external_document(path_str: &str) -> Result<ExternalDocContent, String> {
    let path = Path::new(path_str);
    if !path.is_file() {
        return Err(format!("Fichier introuvable : {path_str}"));
    }
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("document")
        .to_string();
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let kind = classify_external_ext(&ext).to_string();
    let size_bytes = fs::metadata(path).map(|m| m.len()).unwrap_or(0);

    match ext.as_str() {
        "pdf" => {
            if size_bytes > 40 * 1024 * 1024 {
                return Err("PDF trop volumineux (> 40 Mo) pour l'aperçu inline — utilisez Ouvrir avec l'app OS.".to_string());
            }
            let bytes = fs::read(path).map_err(|e| format!("Lecture PDF impossible : {e}"))?;
            let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
            let pages = crate::pdf_helper::extract_text_per_page(path).ok();
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: Some(format!("data:application/pdf;base64,{b64}")),
                text_content: None,
                pdf_pages: pages,
                docx_blocks: None,
                pptx_slides: None,
                sheets: None,
                warning: None,
            })
        }
        "docx" => {
            let blocks = parse_docx_blocks(path)?;
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: None,
                text_content: None,
                pdf_pages: None,
                docx_blocks: Some(blocks),
                pptx_slides: None,
                sheets: None,
                warning: None,
            })
        }
        "pptx" => {
            let slides = parse_pptx_slides(path)?;
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: None,
                text_content: None,
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: Some(slides),
                sheets: None,
                warning: None,
            })
        }
        "xlsx" => {
            let sheets = parse_xlsx_sheets(path)?;
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: None,
                text_content: None,
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: None,
                sheets: Some(sheets),
                warning: None,
            })
        }
        "csv" | "tsv" => {
            let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
            let delim = if ext == "tsv" {
                '\t'
            } else if raw.lines().next().is_some_and(|l| l.matches(';').count() > l.matches(',').count()) {
                ';'
            } else {
                ','
            };
            let rows = parse_csv_rows(&raw, delim);
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: None,
                text_content: Some(raw),
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: None,
                sheets: Some(vec![SheetData { name: name.clone(), rows }]),
                warning: None,
            })
        }
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "svg" | "bmp" | "ico" => {
            let bytes = fs::read(path).map_err(|e| e.to_string())?;
            let mime = image_mime_for_path(&name).unwrap_or("image/png");
            let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: Some(format!("data:{mime};base64,{b64}")),
                text_content: None,
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: None,
                sheets: None,
                warning: None,
            })
        }
        "mp4" | "webm" | "mov" | "mp3" | "wav" | "ogg" | "m4a" => {
            if size_bytes > 50 * 1024 * 1024 {
                return Ok(ExternalDocContent {
                    path: path_str.to_string(),
                    name,
                    ext,
                    kind,
                    size_bytes,
                    data_url: None,
                    text_content: None,
                    pdf_pages: None,
                    docx_blocks: None,
                    pptx_slides: None,
                    sheets: None,
                    warning: Some("Média volumineux (> 50 Mo) : cliquez sur Ouvrir dans le lecteur système.".to_string()),
                });
            }
            let bytes = fs::read(path).map_err(|e| e.to_string())?;
            let mime = match ext.as_str() {
                "mp4" => "video/mp4",
                "webm" => "video/webm",
                "mov" => "video/quicktime",
                "mp3" => "audio/mpeg",
                "wav" => "audio/wav",
                "ogg" => "audio/ogg",
                "m4a" => "audio/mp4",
                _ => "application/octet-stream",
            };
            let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: Some(format!("data:{mime};base64,{b64}")),
                text_content: None,
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: None,
                sheets: None,
                warning: None,
            })
        }
        "doc" | "ppt" | "xls" | "odt" | "odp" | "ods" => Ok(ExternalDocContent {
            path: path_str.to_string(),
            name,
            ext,
            kind,
            size_bytes,
            data_url: None,
            text_content: None,
            pdf_pages: None,
            docx_blocks: None,
            pptx_slides: None,
            sheets: None,
            warning: Some("Les formats Office hérités (.doc/.ppt/.xls) ou OpenDocument s'ouvrent via votre application système (convertissez-les en .docx/.pptx/.xlsx/.pdf pour lecture intégrée).".to_string()),
        }),
        _ => {
            if size_bytes > 2 * 1024 * 1024 {
                return Ok(ExternalDocContent {
                    path: path_str.to_string(),
                    name,
                    ext,
                    kind,
                    size_bytes,
                    data_url: None,
                    text_content: None,
                    pdf_pages: None,
                    docx_blocks: None,
                    pptx_slides: None,
                    sheets: None,
                    warning: Some("Fichier binaire ou volumineux : cliquez sur Ouvrir dans l'app OS.".to_string()),
                });
            }
            let raw = fs::read(path).map_err(|e| e.to_string())?;
            let text = String::from_utf8(raw).ok();
            let warning = text
                .is_none()
                .then(|| "Format binaire non textuel : ouvrez-le via votre application système.".to_string());
            Ok(ExternalDocContent {
                path: path_str.to_string(),
                name: name.clone(),
                ext,
                kind,
                size_bytes,
                data_url: None,
                text_content: text,
                pdf_pages: None,
                docx_blocks: None,
                pptx_slides: None,
                sheets: None,
                warning,
            })
        }
    }
}

impl NotesStudioStore {
    pub fn list_mounted_folders(&self) -> Vec<MountedFolderTree> {
        let guard = self.state.read();
        guard
            .mounted_folders
            .iter()
            .map(build_mounted_tree)
            .collect()
    }

    pub fn mount_external_folder(&self, folder_path: &Path) -> Result<Vec<MountedFolderTree>, String> {
        if !folder_path.is_dir() {
            return Err("Le chemin choisi n'est pas un dossier valide.".to_string());
        }
        let canonical = fs::canonicalize(folder_path).unwrap_or_else(|_| folder_path.to_path_buf());
        let path_str = canonical.to_string_lossy().to_string();
        let name = canonical
            .file_name()
            .and_then(|s| s.to_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| path_str.clone());

        let mut guard = self.state.write();
        if !guard
            .mounted_folders
            .iter()
            .any(|f| f.path.eq_ignore_ascii_case(&path_str))
        {
            guard.mounted_folders.push(MountedDocFolder {
                id: Uuid::new_v4().to_string(),
                name,
                path: path_str,
                added_at: now_iso(),
            });
            self.persist_locked(&guard)?;
        }
        Ok(guard.mounted_folders.iter().map(build_mounted_tree).collect())
    }

    pub fn unmount_external_folder(&self, folder_id: &str) -> Result<Vec<MountedFolderTree>, String> {
        let mut guard = self.state.write();
        guard.mounted_folders.retain(|f| f.id != folder_id);
        self.persist_locked(&guard)?;
        Ok(guard.mounted_folders.iter().map(build_mounted_tree).collect())
    }

    pub fn list_mounted_files(&self) -> Vec<MountedFileItem> {
        let guard = self.state.read();
        guard
            .mounted_files
            .iter()
            .filter_map(|p| file_item_from_path(Path::new(p)))
            .collect()
    }

    pub fn mount_external_files(&self, paths: &[PathBuf]) -> Result<Vec<MountedFileItem>, String> {
        let mut guard = self.state.write();
        let mut changed = false;
        for p in paths {
            if !p.is_file() {
                continue;
            }
            let canonical = fs::canonicalize(p).unwrap_or_else(|_| p.clone());
            let s = canonical.to_string_lossy().to_string();
            if !guard
                .mounted_files
                .iter()
                .any(|existing| existing.eq_ignore_ascii_case(&s))
            {
                guard.mounted_files.push(s);
                changed = true;
            }
        }
        if changed {
            self.persist_locked(&guard)?;
        }
        Ok(guard
            .mounted_files
            .iter()
            .filter_map(|p| file_item_from_path(Path::new(p)))
            .collect())
    }

    pub fn unmount_external_file(&self, file_path: &str) -> Result<Vec<MountedFileItem>, String> {
        let mut guard = self.state.write();
        guard
            .mounted_files
            .retain(|p| !p.eq_ignore_ascii_case(file_path));
        self.persist_locked(&guard)?;
        Ok(guard
            .mounted_files
            .iter()
            .filter_map(|p| file_item_from_path(Path::new(p)))
            .collect())
    }
}

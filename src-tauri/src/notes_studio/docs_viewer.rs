//! Dossiers externes montés (PDF, Word, PowerPoint, Excel, etc.) & lecteurs natifs OOXML / PDF / CSV / Texte.

use super::{MountedDocFolder, NotesStudioStore, now_iso};
use base64::Engine;
use calamine::{Data, Reader, open_workbook_auto};
use regex::Regex;
use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Write};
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
pub struct PptSlideRun {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub font_size_pt: Option<f32>,
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PptSlideParagraph {
    pub runs: Vec<PptSlideRun>,
    pub align: String,
    pub bullet: bool,
    pub level: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PptSlideElement {
    pub kind: String, // "text" | "image" | "table" | "shape"
    pub x_pct: f32,
    pub y_pct: f32,
    pub w_pct: f32,
    pub h_pct: f32,
    pub fill: Option<String>,
    pub stroke: Option<String>,
    pub text_paragraphs: Vec<PptSlideParagraph>,
    pub image_url: Option<String>,
    pub table_rows: Option<Vec<Vec<String>>>,
    pub valign: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PptxSlideData {
    pub index: usize,
    pub title: String,
    pub paragraphs: Vec<String>,
    pub notes: String,
    pub images: Vec<String>, // data URLs
    #[serde(default)]
    pub aspect_ratio: Option<f32>,
    #[serde(default)]
    pub bg_css: Option<String>,
    #[serde(default)]
    pub elements: Vec<PptSlideElement>,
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
        "xlsx" | "xlsm" | "xlsb" | "xls" | "ods" | "csv" | "tsv" => "excel",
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

pub(crate) fn file_item_from_path(path: &Path) -> Option<MountedFileItem> {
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

fn decode_win1252_bytes(bytes: &[u8]) -> String {
    const EXTRA: [char; 32] = [
        '€', '\u{0081}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{008D}', 'Ž', '\u{008F}',
        '\u{0090}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{009D}', 'ž', 'Ÿ',
    ];
    let mut out = String::with_capacity(bytes.len());
    for &b in bytes {
        match b {
            0x80..=0x9F => out.push(EXTRA[(b - 0x80) as usize]),
            _ => out.push(b as char),
        }
    }
    out
}

fn decode_utf16le_bytes(bytes: &[u8]) -> String {
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|c| u16::from_le_bytes([c[0], c[1]]))
        .collect();
    String::from_utf16_lossy(&units)
}

fn doc_text_to_blocks(raw: &str) -> Vec<DocxBlock> {
    let mut blocks = Vec::new();
    let mut current_table: Vec<Vec<String>> = Vec::new();
    let mut current_row: Vec<String> = Vec::new();
    let mut cell_buf = String::new();

    let flush_paragraph = |line: &str, blocks: &mut Vec<DocxBlock>| {
        let cleaned: String = line
            .chars()
            .filter(|c| *c == '\t' || (!c.is_control()))
            .collect();
        let trimmed = cleaned.trim();
        if trimmed.is_empty() {
            return;
        }
        if blocks.is_empty() && trimmed.len() <= 90 && !trimmed.contains('.') {
            blocks.push(DocxBlock::Heading {
                level: 1,
                text: trimmed.to_string(),
            });
        } else {
            blocks.push(DocxBlock::Paragraph {
                text: trimmed.to_string(),
            });
        }
    };

    // Word 97-2003 separates paragraphs with \r (0x0D) and table cells/rows with \x07
    let bytes = raw.chars().collect::<Vec<_>>();
    let mut i = 0usize;
    let mut line_buf = String::new();
    while i < bytes.len() {
        let ch = bytes[i];
        if ch == '\u{0007}' {
            // Cell terminator or row terminator (\x07 followed by end-of-row)
            let trimmed_cell = cell_buf
                .chars()
                .filter(|c| !c.is_control())
                .collect::<String>()
                .trim()
                .to_string();
            if line_buf.trim().is_empty() && trimmed_cell.is_empty() && !current_row.is_empty() {
                current_table.push(std::mem::take(&mut current_row));
            } else {
                let combined = if line_buf.trim().is_empty() {
                    trimmed_cell
                } else {
                    format!("{} {}", line_buf.trim(), trimmed_cell).trim().to_string()
                };
                line_buf.clear();
                current_row.push(combined);
            }
            cell_buf.clear();
        } else if ch == '\r' || ch == '\n' {
            if !current_row.is_empty() {
                if !cell_buf.trim().is_empty() {
                    current_row.push(cell_buf.trim().to_string());
                    cell_buf.clear();
                }
                current_table.push(std::mem::take(&mut current_row));
            } else {
                if !current_table.is_empty() {
                    blocks.push(DocxBlock::Table {
                        rows: std::mem::take(&mut current_table),
                    });
                }
                flush_paragraph(&line_buf, &mut blocks);
                line_buf.clear();
            }
            if ch == '\r' && bytes.get(i + 1) == Some(&'\n') {
                i += 1;
            }
        } else if ch == '\u{000B}' {
            line_buf.push('\n');
        } else if ch == '\t' || !ch.is_control() {
            if !current_row.is_empty() || !cell_buf.is_empty() {
                cell_buf.push(ch);
            } else {
                line_buf.push(ch);
            }
        }
        i += 1;
    }

    if !current_row.is_empty() {
        current_table.push(current_row);
    }
    if !current_table.is_empty() {
        blocks.push(DocxBlock::Table { rows: current_table });
    }
    if !line_buf.trim().is_empty() {
        flush_paragraph(&line_buf, &mut blocks);
    }
    blocks
}

fn parse_rtf_to_blocks(raw: &str) -> Vec<DocxBlock> {
    let bytes = raw.as_bytes();
    let mut out = String::new();
    let mut i = 0usize;
    let mut skip_depth: Option<usize> = None;
    let mut depth = 0usize;
    let mut uc_stack: Vec<usize> = vec![1];

    while i < bytes.len() {
        let b = bytes[i];
        match b {
            b'{' => {
                depth += 1;
                let cur_uc = *uc_stack.last().unwrap_or(&1);
                uc_stack.push(cur_uc);
                i += 1;
            }
            b'}' => {
                if skip_depth == Some(depth) {
                    skip_depth = None;
                }
                depth = depth.saturating_sub(1);
                if uc_stack.len() > 1 {
                    uc_stack.pop();
                }
                i += 1;
            }
            b'\\' => {
                i += 1;
                if i >= bytes.len() {
                    break;
                }
                let next = bytes[i];
                if next == b'\\' || next == b'{' || next == b'}' {
                    if skip_depth.is_none() {
                        out.push(next as char);
                    }
                    i += 1;
                } else if next == b'*' {
                    if skip_depth.is_none() {
                        skip_depth = Some(depth);
                    }
                    i += 1;
                } else if next == b'\'' && i + 2 < bytes.len() {
                    let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");
                    if let Ok(val) = u8::from_str_radix(hex, 16)
                        && skip_depth.is_none()
                    {
                        out.push_str(&decode_win1252_bytes(&[val]));
                    }
                    i += 3;
                } else if next == b'~' {
                    if skip_depth.is_none() {
                        out.push(' ');
                    }
                    i += 1;
                } else if next == b'-' || next == b'_' {
                    if skip_depth.is_none() && next == b'_' {
                        out.push('-');
                    }
                    i += 1;
                } else if next.is_ascii_alphabetic() {
                    let start = i;
                    while i < bytes.len() && bytes[i].is_ascii_alphabetic() {
                        i += 1;
                    }
                    let word = std::str::from_utf8(&bytes[start..i]).unwrap_or("");
                    let param_start = i;
                    if i < bytes.len() && (bytes[i] == b'-' || bytes[i].is_ascii_digit()) {
                        i += 1;
                        while i < bytes.len() && bytes[i].is_ascii_digit() {
                            i += 1;
                        }
                    }
                    let param: Option<i64> = std::str::from_utf8(&bytes[param_start..i])
                        .ok()
                        .and_then(|s| s.parse().ok());
                    if i < bytes.len() && bytes[i] == b' ' {
                        i += 1;
                    }
                    match word {
                        "fonttbl" | "colortbl" | "stylesheet" | "info" | "pict" | "object"
                        | "fldinst" | "header" | "footer" | "headerl" | "headerr" | "headerf"
                        | "footerl" | "footerr" | "footerf" | "themedata" | "colorschememapping"
                        | "latentstyles" | "datastore" | "xmlnstbl" => {
                            if skip_depth.is_none() {
                                skip_depth = Some(depth);
                            }
                        }
                        "uc" => {
                            if let Some(n) = param
                                && let Some(top) = uc_stack.last_mut()
                            {
                                *top = n.max(0) as usize;
                            }
                        }
                        "u" => {
                            if skip_depth.is_none()
                                && let Some(code) = param
                            {
                                let u16_code = if code < 0 {
                                    (code + 65536) as u32
                                } else {
                                    code as u32
                                };
                                if let Some(c) = char::from_u32(u16_code) {
                                    out.push(c);
                                }
                                let skip_n = *uc_stack.last().unwrap_or(&1);
                                let mut skipped = 0usize;
                                while skipped < skip_n && i < bytes.len() {
                                    if bytes[i] == b'\\' && i + 3 < bytes.len() && bytes[i + 1] == b'\'' {
                                        i += 4;
                                    } else {
                                        i += 1;
                                    }
                                    skipped += 1;
                                }
                            }
                        }
                        "par" | "line" => {
                            if skip_depth.is_none() {
                                out.push('\n');
                            }
                        }
                        "tab" => {
                            if skip_depth.is_none() {
                                out.push('\t');
                            }
                        }
                        "emdash" => if skip_depth.is_none() { out.push('—'); },
                        "endash" => if skip_depth.is_none() { out.push('–'); },
                        "lquote" => if skip_depth.is_none() { out.push('‘'); },
                        "rquote" => if skip_depth.is_none() { out.push('’'); },
                        "ldblquote" => if skip_depth.is_none() { out.push('“'); },
                        "rdblquote" => if skip_depth.is_none() { out.push('”'); },
                        "bullet" => if skip_depth.is_none() { out.push('•'); },
                        _ => {}
                    }
                } else {
                    i += 1;
                }
            }
            b'\r' | b'\n' => i += 1,
            _ => {
                if skip_depth.is_none() {
                    out.push(b as char);
                }
                i += 1;
            }
        }
    }
    doc_text_to_blocks(&out)
}

fn parse_html_to_blocks(raw: &str) -> Vec<DocxBlock> {
    let doc = Html::parse_document(raw);
    let mut blocks = Vec::new();
    if let Ok(sel) = Selector::parse("h1,h2,h3,h4,p,li,tr") {
        for el in doc.select(&sel) {
            let tag = el.value().name();
            if tag == "tr" {
                let mut cells = Vec::new();
                if let Ok(csel) = Selector::parse("th,td") {
                    for c in el.select(&csel) {
                        let t: String = c.text().collect::<Vec<_>>().join(" ").trim().to_string();
                        cells.push(t);
                    }
                }
                if !cells.is_empty() {
                    if let Some(DocxBlock::Table { rows }) = blocks.last_mut() {
                        rows.push(cells);
                    } else {
                        blocks.push(DocxBlock::Table { rows: vec![cells] });
                    }
                }
                continue;
            }
            let text: String = el.text().collect::<Vec<_>>().join(" ").split_whitespace().collect::<Vec<_>>().join(" ");
            if text.is_empty() {
                continue;
            }
            match tag {
                "h1" => blocks.push(DocxBlock::Heading { level: 1, text }),
                "h2" => blocks.push(DocxBlock::Heading { level: 2, text }),
                "h3" | "h4" => blocks.push(DocxBlock::Heading { level: 3, text }),
                "li" => blocks.push(DocxBlock::Paragraph { text: format!("• {text}") }),
                _ => blocks.push(DocxBlock::Paragraph { text }),
            }
        }
    }
    blocks
}

fn parse_html_tables_to_sheets(raw: &str, fallback_name: &str) -> Vec<SheetData> {
    let doc = Html::parse_document(raw);
    let mut sheets = Vec::new();
    if let (Ok(tbl_sel), Ok(tr_sel), Ok(cell_sel)) = (
        Selector::parse("table"),
        Selector::parse("tr"),
        Selector::parse("th,td"),
    ) {
        for (idx, tbl) in doc.select(&tbl_sel).enumerate() {
            let mut rows = Vec::new();
            for tr in tbl.select(&tr_sel).take(600) {
                let row: Vec<String> = tr
                    .select(&cell_sel)
                    .take(60)
                    .map(|c| c.text().collect::<Vec<_>>().join(" ").trim().to_string())
                    .collect();
                if !row.is_empty() {
                    rows.push(row);
                }
            }
            if !rows.is_empty() {
                sheets.push(SheetData {
                    name: if idx == 0 { fallback_name.to_string() } else { format!("Table {}", idx + 1) },
                    rows,
                });
            }
        }
    }
    sheets
}

fn format_calamine_cell(cell: &Data) -> String {
    match cell {
        Data::Empty => String::new(),
        Data::String(s) => s.clone(),
        Data::Int(v) => v.to_string(),
        Data::Float(v) => {
            if v.fract().abs() < 1e-9 && v.abs() < 1e15 {
                format!("{}", *v as i64)
            } else {
                format!("{:.6}", v).trim_end_matches('0').trim_end_matches('.').to_string()
            }
        }
        Data::Bool(b) => if *b { "TRUE".to_string() } else { "FALSE".to_string() },
        Data::DateTime(dt) => dt.to_string(),
        Data::DateTimeIso(s) | Data::DurationIso(s) => s.clone(),
        Data::Error(e) => format!("#{e:?}"),
    }
}

pub fn parse_spreadsheet_via_calamine(path: &Path) -> Result<Vec<SheetData>, String> {
    let mut wb = open_workbook_auto(path).map_err(|e| format!("Lecture tableur impossible : {e}"))?;
    let names = wb.sheet_names().to_vec();
    let mut sheets = Vec::new();
    for sname in names {
        if let Ok(range) = wb.worksheet_range(&sname) {
            let rows: Vec<Vec<String>> = range
                .rows()
                .take(800)
                .map(|r| r.iter().take(60).map(format_calamine_cell).collect())
                .collect();
            sheets.push(SheetData { name: sname, rows });
        }
    }
    Ok(sheets)
}

pub fn parse_spreadsheet_bytes_base64(filename: &str, base64_data: &str) -> Result<Vec<SheetData>, String> {
    use base64::{Engine as _, engine::general_purpose::STANDARD};
    let clean_b64 = base64_data
        .split_once(",")
        .map(|(_, b)| b)
        .unwrap_or(base64_data)
        .trim();
    let bytes = STANDARD
        .decode(clean_b64)
        .map_err(|e| format!("Décodage base64 tableur impossible : {e}"))?;
    let ext = Path::new(filename)
        .extension()
        .and_then(|s| s.to_str())
        .map(|s| s.to_ascii_lowercase())
        .filter(|s| matches!(s.as_str(), "xlsx" | "xls" | "xlsm" | "xlsb" | "ods"))
        .unwrap_or_else(|| "xlsx".to_string());
    let tmp = std::env::temp_dir().join(format!("notebook_import_{}.{ext}", Uuid::new_v4()));
    fs::write(&tmp, &bytes).map_err(|e| format!("Écriture fichier temporaire impossible : {e}"))?;
    let res = if ext == "xls" {
        parse_xls_sheets(&tmp, filename)
    } else {
        parse_spreadsheet_via_calamine(&tmp)
    };
    let _ = fs::remove_file(&tmp);
    res
}

fn parse_xls_sheets(path: &Path, fallback_name: &str) -> Result<Vec<SheetData>, String> {
    if let Ok(res) = parse_spreadsheet_via_calamine(path)
        && !res.is_empty()
    {
        return Ok(res);
    }
    // Many systems/ERPs save HTML/XML/CSV inside .xls files
    let raw_bytes = fs::read(path).map_err(|e| format!("Lecture .xls impossible : {e}"))?;
    let raw = String::from_utf8_lossy(&raw_bytes);
    let lower = raw.to_ascii_lowercase();
    if lower.contains("<table") {
        let html_sheets = parse_html_tables_to_sheets(&raw, fallback_name);
        if !html_sheets.is_empty() {
            return Ok(html_sheets);
        }
    }
    if lower.contains("<worksheet") || lower.contains("<row") {
        static ROW_RE: OnceLock<Regex> = OnceLock::new();
        static DATA_RE: OnceLock<Regex> = OnceLock::new();
        let row_re = ROW_RE.get_or_init(|| Regex::new(r"(?is)<row\b[^>]*>(.*?)</row>").expect("row re"));
        let data_re = DATA_RE.get_or_init(|| Regex::new(r"(?is)<cell\b[^>]*>(.*?)</cell>").expect("cell re"));
        let mut rows = Vec::new();
        for rc in row_re.captures_iter(&raw).take(600) {
            let inner = rc.get(1).map(|m| m.as_str()).unwrap_or("");
            let cells: Vec<String> = data_re
                .captures_iter(inner)
                .take(60)
                .map(|c| strip_tags_text(c.get(1).map(|m| m.as_str()).unwrap_or("")).trim().to_string())
                .collect();
            if !cells.is_empty() {
                rows.push(cells);
            }
        }
        if !rows.is_empty() {
            return Ok(vec![SheetData { name: fallback_name.to_string(), rows }]);
        }
    }
    if raw_bytes.starts_with(b"\xD0\xCF\x11\xE0") {
        return Err("Impossible de décoder ce classeur .xls binaire.".to_string());
    }
    let delim = if raw.lines().next().is_some_and(|l| l.contains('\t')) { '\t' } else if raw.lines().next().is_some_and(|l| l.matches(';').count() > l.matches(',').count()) { ';' } else { ',' };
    Ok(vec![SheetData { name: fallback_name.to_string(), rows: parse_csv_rows(&raw, delim) }])
}

fn collect_odf_images(archive: &mut ZipArchive<fs::File>) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for i in 0..archive.len() {
        if let Ok(mut ent) = archive.by_index(i) {
            let ename = ent.name().to_string();
            if ename.starts_with("Pictures/")
                && !ent.is_dir()
                && map.len() < 32
                && let Some(mime) = image_mime_for_path(&ename)
            {
                let mut bytes = Vec::new();
                if ent.read_to_end(&mut bytes).is_ok() && bytes.len() <= 4 * 1024 * 1024 {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
                    map.insert(ename, format!("data:{mime};base64,{b64}"));
                }
            }
        }
    }
    map
}

fn parse_odt_blocks(path: &Path) -> Result<Vec<DocxBlock>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture ODT impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("ODT invalide : {e}"))?;
    let xml = read_zip_string(&mut archive, "content.xml")
        .ok_or_else(|| "content.xml introuvable dans le document OpenDocument (.odt).".to_string())?;
    let images = collect_odf_images(&mut archive);

    static TBL_RE: OnceLock<Regex> = OnceLock::new();
    static BLOCK_RE: OnceLock<Regex> = OnceLock::new();
    static LEVEL_RE: OnceLock<Regex> = OnceLock::new();
    static TR_RE: OnceLock<Regex> = OnceLock::new();
    static TC_RE: OnceLock<Regex> = OnceLock::new();

    let tbl_re = TBL_RE.get_or_init(|| Regex::new(r"(?s)<table:table\b[^>]*>.*?</table:table>").expect("odt tbl re"));
    let block_re = BLOCK_RE.get_or_init(|| Regex::new(r"(?s)<(text:h|text:p)\b([^>]*)>(.*?)</(?:text:h|text:p)>").expect("odt p re"));
    let level_re = LEVEL_RE.get_or_init(|| Regex::new(r#"text:outline-level="(\d+)""#).expect("odt lvl re"));
    let tr_re = TR_RE.get_or_init(|| Regex::new(r"(?s)<table:table-row\b[^>]*>(.*?)</table:table-row>").expect("odt tr re"));
    let tc_re = TC_RE.get_or_init(|| Regex::new(r"(?s)<table:table-cell\b[^>]*>(.*?)</table:table-cell>").expect("odt tc re"));

    let mut blocks = Vec::new();
    let push_paragraphs = |chunk: &str, blocks: &mut Vec<DocxBlock>| {
        for cap in block_re.captures_iter(chunk) {
            let tag = cap.get(1).map(|m| m.as_str()).unwrap_or("text:p");
            let attrs = cap.get(2).map(|m| m.as_str()).unwrap_or("");
            let inner = cap.get(3).map(|m| m.as_str()).unwrap_or("");
            let txt = strip_tags_text(inner);
            let trimmed = txt.trim();
            if trimmed.is_empty() {
                continue;
            }
            if tag == "text:h" {
                let lvl = level_re
                    .captures(attrs)
                    .and_then(|c| c.get(1))
                    .and_then(|m| m.as_str().parse::<u8>().ok())
                    .unwrap_or(1)
                    .clamp(1, 3);
                blocks.push(DocxBlock::Heading {
                    level: lvl,
                    text: trimmed.to_string(),
                });
            } else {
                blocks.push(DocxBlock::Paragraph {
                    text: trimmed.to_string(),
                });
            }
        }
    };

    let mut cursor = 0usize;
    for tbl in tbl_re.find_iter(&xml) {
        push_paragraphs(&xml[cursor..tbl.start()], &mut blocks);
        let mut rows = Vec::new();
        for tr in tr_re.captures_iter(tbl.as_str()) {
            let row: Vec<String> = tc_re
                .captures_iter(tr.get(1).map(|m| m.as_str()).unwrap_or(""))
                .map(|tc| strip_tags_text(tc.get(1).map(|m| m.as_str()).unwrap_or("")).trim().to_string())
                .collect();
            if !row.is_empty() {
                rows.push(row);
            }
        }
        if !rows.is_empty() {
            blocks.push(DocxBlock::Table { rows });
        }
        cursor = tbl.end();
    }
    push_paragraphs(&xml[cursor..], &mut blocks);

    for (img_name, data_url) in images {
        let short = Path::new(&img_name)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("image")
            .to_string();
        blocks.push(DocxBlock::Image {
            name: short,
            data_url,
        });
    }
    Ok(blocks)
}

fn parse_odp_slides(path: &Path) -> Result<Vec<PptxSlideData>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture ODP impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("ODP invalide : {e}"))?;
    let xml = read_zip_string(&mut archive, "content.xml")
        .ok_or_else(|| "content.xml introuvable dans la présentation ODP.".to_string())?;
    let images_map = collect_odf_images(&mut archive);

    static PAGE_RE: OnceLock<Regex> = OnceLock::new();
    static NOTES_RE: OnceLock<Regex> = OnceLock::new();
    static PARA_RE: OnceLock<Regex> = OnceLock::new();
    static HREF_RE: OnceLock<Regex> = OnceLock::new();

    let page_re = PAGE_RE.get_or_init(|| Regex::new(r"(?s)<draw:page\b[^>]*>(.*?)</draw:page>").expect("odp page re"));
    let notes_re = NOTES_RE.get_or_init(|| Regex::new(r"(?s)<presentation:notes\b[^>]*>.*?</presentation:notes>").expect("odp notes re"));
    let para_re = PARA_RE.get_or_init(|| Regex::new(r"(?s)<(?:text:p|text:h)\b[^>]*>(.*?)</(?:text:p|text:h)>").expect("odp p re"));
    let href_re = HREF_RE.get_or_init(|| Regex::new(r#"xlink:href="([^"]+)""#).expect("odp href re"));

    let mut slides = Vec::new();
    for (idx, pcap) in page_re.captures_iter(&xml).enumerate() {
        let page_xml = pcap.get(1).map(|m| m.as_str()).unwrap_or("");
        let notes_chunk = notes_re.find(page_xml).map(|m| m.as_str()).unwrap_or("");
        let body_xml = notes_re.replace_all(page_xml, "");

        let lines: Vec<String> = para_re
            .captures_iter(&body_xml)
            .map(|c| strip_tags_text(c.get(1).map(|m| m.as_str()).unwrap_or("")).trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        let notes_lines: Vec<String> = para_re
            .captures_iter(notes_chunk)
            .map(|c| strip_tags_text(c.get(1).map(|m| m.as_str()).unwrap_or("")).trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        let mut slide_imgs = Vec::new();
        for hcap in href_re.captures_iter(&body_xml) {
            if let Some(href) = hcap.get(1).map(|m| m.as_str().trim_start_matches("./"))
                && let Some(url) = images_map.get(href)
                && !slide_imgs.contains(url)
            {
                slide_imgs.push(url.clone());
            }
        }

        let title = lines
            .first()
            .cloned()
            .unwrap_or_else(|| format!("Diapositive {}", idx + 1));
        let paragraphs = if lines.len() > 1 { lines[1..].to_vec() } else { Vec::new() };
        slides.push(PptxSlideData {
            index: idx + 1,
            title,
            paragraphs,
            notes: notes_lines.join("\n"),
            images: slide_imgs,
            aspect_ratio: Some(16.0 / 9.0),
            bg_css: Some("#ffffff".to_string()),
            elements: Vec::new(),
        });
    }
    Ok(slides)
}

fn read_u16_le(buf: &[u8], off: usize) -> Option<u16> {
    buf.get(off..off + 2).map(|s| u16::from_le_bytes([s[0], s[1]]))
}

fn read_u32_le(buf: &[u8], off: usize) -> Option<u32> {
    buf.get(off..off + 4)
        .map(|s| u32::from_le_bytes([s[0], s[1], s[2], s[3]]))
}

fn extract_doc_clx_text(word_doc: &[u8], table_stm: &[u8]) -> Option<String> {
    if word_doc.len() < 0x01AA {
        return None;
    }
    let w_ident = read_u16_le(word_doc, 0)?;
    if w_ident != 0xA5EC && w_ident != 0xA5DC {
        return None;
    }
    let fc_clx = read_u32_le(word_doc, 0x01A2)? as usize;
    let lcb_clx = read_u32_le(word_doc, 0x01A6)? as usize;
    if lcb_clx == 0 || fc_clx.checked_add(lcb_clx)? > table_stm.len() {
        return None;
    }
    let clx = &table_stm[fc_clx..fc_clx + lcb_clx];
    let mut pos = 0usize;
    while pos < clx.len() {
        let clxt = clx[pos];
        if clxt == 0x01 {
            let cb = read_u16_le(clx, pos + 1)? as usize;
            pos += 3 + cb;
        } else if clxt == 0x02 {
            let lcb_pcdt = read_u32_le(clx, pos + 1)? as usize;
            let pcd_start = pos + 5;
            if pcd_start + lcb_pcdt > clx.len() || lcb_pcdt < 16 {
                return None;
            }
            let plc_pcd = &clx[pcd_start..pcd_start + lcb_pcdt];
            let n = (lcb_pcdt - 4) / 12;
            if n == 0 {
                return None;
            }
            let mut text = String::new();
            for i in 0..n {
                let cp_s = read_u32_le(plc_pcd, i * 4)? as usize;
                let cp_e = read_u32_le(plc_pcd, (i + 1) * 4)? as usize;
                if cp_e <= cp_s {
                    continue;
                }
                let char_count = cp_e - cp_s;
                let pcd_off = (n + 1) * 4 + i * 8;
                let fc_raw = read_u32_le(plc_pcd, pcd_off + 2)?;
                let is_compressed = (fc_raw & 0x4000_0000) != 0;
                if is_compressed {
                    let byte_off = ((fc_raw & 0x3FFF_FFFF) / 2) as usize;
                    let end = byte_off.saturating_add(char_count).min(word_doc.len());
                    if byte_off < end {
                        text.push_str(&decode_win1252_bytes(&word_doc[byte_off..end]));
                    }
                } else {
                    let byte_off = (fc_raw & 0x3FFF_FFFF) as usize;
                    let end = byte_off.saturating_add(char_count * 2).min(word_doc.len());
                    if byte_off < end {
                        text.push_str(&decode_utf16le_bytes(&word_doc[byte_off..end]));
                    }
                }
            }
            return (!text.trim().is_empty()).then_some(text);
        } else {
            break;
        }
    }
    None
}

fn parse_doc_blocks(path: &Path) -> Result<Vec<DocxBlock>, String> {
    let head = fs::read(path).map_err(|e| format!("Lecture .doc impossible : {e}"))?;
    if head.starts_with(b"PK\x03\x04") {
        if let Ok(b) = parse_docx_blocks(path) {
            return Ok(b);
        }
    }
    if head.starts_with(b"{\\rtf") || head.starts_with(b"{\\RTF") {
        let blocks = parse_rtf_to_blocks(&decode_win1252_bytes(&head));
        if !blocks.is_empty() {
            return Ok(blocks);
        }
    }
    let head_prefix = String::from_utf8_lossy(&head[..head.len().min(512)]).to_ascii_lowercase();
    if head_prefix.contains("<html") || head_prefix.contains("<!doctype") {
        let blocks = parse_html_to_blocks(&String::from_utf8_lossy(&head));
        if !blocks.is_empty() {
            return Ok(blocks);
        }
    }

    let mut comp = cfb::open(path).map_err(|e| format!("Conteneur OLE2 .doc invalide : {e}"))?;
    let mut word_doc = Vec::new();
    {
        let mut s = comp
            .open_stream("WordDocument")
            .or_else(|_| comp.open_stream("/WordDocument"))
            .map_err(|_| "Flux WordDocument introuvable dans ce fichier .doc.".to_string())?;
        s.read_to_end(&mut word_doc).map_err(|e| e.to_string())?;
    }

    let flags = read_u16_le(&word_doc, 0x000A).unwrap_or(0);
    let table_name = if (flags & 0x0200) != 0 { "1Table" } else { "0Table" };
    let mut table_stm = Vec::new();
    if let Ok(mut ts) = comp
        .open_stream(table_name)
        .or_else(|_| comp.open_stream(format!("/{table_name}")))
    {
        let _ = ts.read_to_end(&mut table_stm);
    }

    if let Some(raw_text) = extract_doc_clx_text(&word_doc, &table_stm) {
        let blocks = doc_text_to_blocks(&raw_text);
        if !blocks.is_empty() {
            return Ok(blocks);
        }
    }

    // Fallback: extract printable ASCII/Win1252 or UTF-16LE runs inside WordDocument stream
    let fc_min = read_u32_le(&word_doc, 0x0018).unwrap_or(0x400) as usize;
    let ccp_text = read_u32_le(&word_doc, 0x004C).unwrap_or(0) as usize;
    if ccp_text > 0 && fc_min < word_doc.len() {
        let slice_end = fc_min.saturating_add(ccp_text).min(word_doc.len());
        let candidate = decode_win1252_bytes(&word_doc[fc_min..slice_end]);
        let printable = candidate.chars().filter(|c| c.is_alphanumeric() || *c == ' ').count();
        if printable > candidate.len() / 3 {
            let blocks = doc_text_to_blocks(&candidate);
            if !blocks.is_empty() {
                return Ok(blocks);
            }
        }
    }

    Ok(vec![DocxBlock::Paragraph {
        text: "Document Word (.doc) chiffré ou ne contenant pas de texte extractible en clair.".to_string(),
    }])
}

fn read_i16_le(buf: &[u8], off: usize) -> Option<i16> {
    buf.get(off..off + 2).map(|s| i16::from_le_bytes([s[0], s[1]]))
}

fn read_i32_le(buf: &[u8], off: usize) -> Option<i32> {
    buf.get(off..off + 4)
        .map(|s| i32::from_le_bytes([s[0], s[1], s[2], s[3]]))
}

fn decode_ppt_blip_record(buf: &[u8], rec_pos: usize) -> Option<(String, usize)> {
    let ver_inst = read_u16_le(buf, rec_pos)?;
    let rec_type = read_u16_le(buf, rec_pos + 2)?;
    let rec_len = read_u32_le(buf, rec_pos + 4)? as usize;
    let payload_start = rec_pos.checked_add(8)?;
    let payload_end = payload_start.checked_add(rec_len)?;
    if rec_len == 0 || payload_end > buf.len() {
        return None;
    }
    let rec_inst = ver_inst >> 4;
    let hdr = match rec_type {
        0xF01D | 0xF02A => {
            if rec_inst == 0x46B || rec_inst == 0x6E3 { 33 } else { 17 }
        }
        0xF01E => {
            if rec_inst == 0x6E1 { 33 } else { 17 }
        }
        0xF01F => {
            if rec_inst == 0x7A9 { 33 } else { 17 }
        }
        _ => return None,
    };
    if hdr >= rec_len || rec_len - hdr > 4 * 1024 * 1024 {
        return None;
    }
    let img_slice = &buf[payload_start + hdr..payload_end];
    let url = match rec_type {
        0xF01D | 0xF02A => {
            let b64 = base64::engine::general_purpose::STANDARD.encode(img_slice);
            format!("data:image/jpeg;base64,{b64}")
        }
        0xF01E => {
            let b64 = base64::engine::general_purpose::STANDARD.encode(img_slice);
            format!("data:image/png;base64,{b64}")
        }
        0xF01F => {
            // Convert raw DIB (BITMAPINFOHEADER + pixels) into a complete BMP file
            let bi_size = read_u32_le(img_slice, 0).unwrap_or(40);
            let bit_count = read_u16_le(img_slice, 14).unwrap_or(24);
            let clr_used = read_u32_le(img_slice, 32).unwrap_or(0);
            let palette_bytes = if clr_used > 0 {
                clr_used.saturating_mul(4)
            } else if bit_count <= 8 {
                (1u32 << bit_count).saturating_mul(4)
            } else {
                0
            };
            let pixel_offset = 14u32.saturating_add(bi_size).saturating_add(palette_bytes);
            let file_size = 14u32.saturating_add(img_slice.len() as u32);
            let mut bmp = Vec::with_capacity(file_size as usize);
            bmp.extend_from_slice(b"BM");
            bmp.extend_from_slice(&file_size.to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&pixel_offset.to_le_bytes());
            bmp.extend_from_slice(img_slice);
            let b64 = base64::engine::general_purpose::STANDARD.encode(bmp);
            format!("data:image/bmp;base64,{b64}")
        }
        _ => return None,
    };
    Some((url, 8 + rec_len))
}

fn collect_ppt_pictures_indexed(
    comp: &mut cfb::CompoundFile<fs::File>,
) -> (Vec<String>, HashMap<u32, String>) {
    let mut seq = Vec::new();
    let mut by_off = HashMap::new();
    let mut pic_bytes = Vec::new();
    let Ok(mut s) = comp
        .open_stream("Pictures")
        .or_else(|_| comp.open_stream("/Pictures"))
    else {
        return (seq, by_off);
    };
    if s.read_to_end(&mut pic_bytes).is_err() {
        return (seq, by_off);
    }
    let mut pos = 0usize;
    while pos + 8 <= pic_bytes.len() && seq.len() < 48 {
        let Some(rec_len) = read_u32_le(&pic_bytes, pos + 4).map(|v| v as usize) else {
            break;
        };
        if rec_len == 0 || pos + 8 + rec_len > pic_bytes.len() {
            break;
        }
        if let Some((url, step)) = decode_ppt_blip_record(&pic_bytes, pos) {
            by_off.insert(pos as u32, url.clone());
            seq.push(url);
            pos += step;
        } else {
            pos += 8 + rec_len;
        }
    }
    (seq, by_off)
}

fn parse_persist_directory_atom(payload: &[u8], out: &mut HashMap<u32, usize>) {
    let mut p = 0usize;
    while p + 4 <= payload.len() {
        let hdr = read_u32_le(payload, p).unwrap_or(0);
        p += 4;
        let start_id = hdr & 0x000F_FFFF;
        let count = ((hdr >> 20) & 0x0FFF) as usize;
        if count == 0 || p + count * 4 > payload.len() {
            break;
        }
        for i in 0..count {
            if let Some(off) = read_u32_le(payload, p + i * 4) {
                out.insert(start_id + i as u32, off as usize);
            }
        }
        p += count * 4;
    }
}

fn resolve_ppt_persist_map(
    comp: &mut cfb::CompoundFile<fs::File>,
    ppt_doc: &[u8],
) -> HashMap<u32, usize> {
    let mut map = HashMap::new();
    let mut cur_edit_off: Option<usize> = None;

    let mut cu_bytes = Vec::new();
    if let Ok(mut s) = comp
        .open_stream("Current User")
        .or_else(|_| comp.open_stream("/Current User"))
        && s.read_to_end(&mut cu_bytes).is_ok()
        && cu_bytes.len() >= 20
        && read_u16_le(&cu_bytes, 2) == Some(0x0FF6)
    {
        cur_edit_off = read_u32_le(&cu_bytes, 16).map(|v| v as usize);
    }

    if let Some(mut edit_off) = cur_edit_off {
        let mut dir_offsets = Vec::new();
        let mut visited = std::collections::HashSet::new();
        for _ in 0..256 {
            if !visited.insert(edit_off) || edit_off + 28 > ppt_doc.len() {
                break;
            }
            if read_u16_le(ppt_doc, edit_off + 2) != Some(0x0FF5) {
                break;
            }
            let payload_off = edit_off + 8;
            let last_edit = read_u32_le(ppt_doc, payload_off + 8).unwrap_or(0) as usize;
            let dir_off = read_u32_le(ppt_doc, payload_off + 12).unwrap_or(0) as usize;
            dir_offsets.push(dir_off);
            if last_edit == 0 || last_edit == edit_off {
                break;
            }
            edit_off = last_edit;
        }
        for dir_off in dir_offsets.into_iter().rev() {
            if dir_off + 8 <= ppt_doc.len() && read_u16_le(ppt_doc, dir_off + 2) == Some(0x1772) {
                let len = read_u32_le(ppt_doc, dir_off + 4).unwrap_or(0) as usize;
                if let Some(pl) = ppt_doc.get(dir_off + 8..dir_off + 8 + len) {
                    parse_persist_directory_atom(pl, &mut map);
                }
            }
        }
    }

    if map.is_empty() {
        let mut pos = 0usize;
        while pos + 8 <= ppt_doc.len() {
            let rec_type = read_u16_le(ppt_doc, pos + 2).unwrap_or(0);
            let rec_len = read_u32_le(ppt_doc, pos + 4).unwrap_or(0) as usize;
            if pos + 8 + rec_len > ppt_doc.len() {
                break;
            }
            if rec_type == 0x1772 {
                parse_persist_directory_atom(&ppt_doc[pos + 8..pos + 8 + rec_len], &mut map);
            }
            pos += 8 + rec_len;
        }
    }
    map
}

fn find_first_rec_payload(buf: &[u8], target_type: u16) -> Option<(u16, &[u8])> {
    let mut pos = 0usize;
    while pos + 8 <= buf.len() {
        let ver_inst = read_u16_le(buf, pos)?;
        let rec_ver = ver_inst & 0x000F;
        let rec_inst = ver_inst >> 4;
        let rec_type = read_u16_le(buf, pos + 2)?;
        let rec_len = read_u32_le(buf, pos + 4)? as usize;
        pos += 8;
        if pos + rec_len > buf.len() {
            break;
        }
        let payload = &buf[pos..pos + rec_len];
        if rec_type == target_type {
            return Some((rec_inst, payload));
        }
        if rec_ver == 0x000F
            && let Some(hit) = find_first_rec_payload(payload, target_type)
        {
            return Some(hit);
        }
        pos += rec_len;
    }
    None
}

fn parse_ppt_bstore(
    doc_payload: &[u8],
    seq_pics: &[String],
    offset_pics: &HashMap<u32, String>,
) -> HashMap<u32, String> {
    let mut bstore = HashMap::new();
    let Some((_, bstore_payload)) = find_first_rec_payload(doc_payload, 0xF001) else {
        for (i, url) in seq_pics.iter().enumerate() {
            bstore.insert((i + 1) as u32, url.clone());
        }
        return bstore;
    };
    let mut pos = 0usize;
    let mut pib_idx = 1u32;
    while pos + 8 <= bstore_payload.len() {
        let rec_type = read_u16_le(bstore_payload, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(bstore_payload, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > bstore_payload.len() {
            break;
        }
        let payload = &bstore_payload[pos..pos + rec_len];
        if rec_type == 0xF007 && payload.len() >= 36 {
            let fo_delay = read_u32_le(payload, 28).unwrap_or(u32::MAX);
            let name_len = payload[33] as usize;
            let inline_off = 36usize.saturating_add(name_len);
            if let Some(url) = offset_pics.get(&fo_delay) {
                bstore.insert(pib_idx, url.clone());
            } else if inline_off + 8 <= payload.len()
                && let Some((url, _)) = decode_ppt_blip_record(payload, inline_off)
            {
                bstore.insert(pib_idx, url);
            } else if let Some(url) = seq_pics.get((pib_idx - 1) as usize) {
                bstore.insert(pib_idx, url.clone());
            }
            pib_idx += 1;
        }
        pos += rec_len;
    }
    bstore
}

fn parse_ppt_color_scheme(container_payload: &[u8]) -> Vec<String> {
    let mut colors = Vec::new();
    let mut pos = 0usize;
    while pos + 8 <= container_payload.len() {
        let ver_inst = read_u16_le(container_payload, pos).unwrap_or(0);
        let rec_type = read_u16_le(container_payload, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(container_payload, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > container_payload.len() {
            break;
        }
        let payload = &container_payload[pos..pos + rec_len];
        if rec_type == 0x07F0 && payload.len() >= 32 && (ver_inst >> 4) == 1 {
            for i in 0..8 {
                let r = payload[i * 4];
                let g = payload[i * 4 + 1];
                let b = payload[i * 4 + 2];
                colors.push(format!("#{r:02x}{g:02x}{b:02x}"));
            }
            return colors;
        }
        pos += rec_len;
    }
    colors
}

fn resolve_ppt_color_ref(val: u32, scheme: &[String]) -> Option<String> {
    let r = (val & 0xFF) as u8;
    let g = ((val >> 8) & 0xFF) as u8;
    let b = ((val >> 16) & 0xFF) as u8;
    let tag = ((val >> 24) & 0xFF) as u8;
    if tag == 0x08 {
        scheme.get(r as usize).cloned()
    } else if matches!(tag, 0x00 | 0x01 | 0x02 | 0xFE) {
        Some(format!("#{r:02x}{g:02x}{b:02x}"))
    } else {
        None
    }
}

#[derive(Default)]
struct EscherOptProps {
    pib: Option<u32>,
    fill_type: Option<u32>,
    fill_color: Option<u32>,
    fill_back_color: Option<u32>,
    fill_blip: Option<u32>,
    f_filled: Option<bool>,
    line_color: Option<u32>,
    f_line: Option<bool>,
}

fn parse_ppt_escher_opt(opt_payload: &[u8], prop_count: u16) -> EscherOptProps {
    let mut out = EscherOptProps::default();
    let table_bytes = (prop_count as usize).saturating_mul(6);
    if table_bytes > opt_payload.len() {
        return out;
    }
    for i in 0..prop_count as usize {
        let base = i * 6;
        let opid = read_u16_le(opt_payload, base).unwrap_or(0);
        let val = read_u32_le(opt_payload, base + 2).unwrap_or(0);
        let pid = opid & 0x3FFF;
        match pid {
            0x0104 => out.pib = Some(val),
            0x0180 => out.fill_type = Some(val),
            0x0181 => out.fill_color = Some(val),
            0x0183 => out.fill_back_color = Some(val),
            0x0186 => out.fill_blip = Some(val),
            0x01BF => {
                if (val & 0x0010_0000) != 0 {
                    out.f_filled = Some((val & 0x0000_0010) != 0);
                }
            }
            0x01C0 => out.line_color = Some(val),
            0x01FF => {
                if (val & 0x0008_0000) != 0 {
                    out.f_line = Some((val & 0x0000_0008) != 0);
                }
            }
            _ => {}
        }
    }
    out
}

fn parse_ppt_client_textbox(
    payload: &[u8],
    scheme: &[String],
    dark_surface: bool,
) -> (Vec<String>, Vec<PptSlideParagraph>) {
    let mut text_type: u32 = 1;
    let mut raw_text = String::new();
    let mut style_bytes: Option<&[u8]> = None;

    let mut pos = 0usize;
    while pos + 8 <= payload.len() {
        let rec_type = read_u16_le(payload, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(payload, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > payload.len() {
            break;
        }
        let chunk = &payload[pos..pos + rec_len];
        match rec_type {
            0x0F9F => {
                text_type = read_u32_le(chunk, 0).unwrap_or(1);
            }
            0x0FA0 => raw_text = decode_utf16le_bytes(chunk),
            0x0FA8 => raw_text = decode_win1252_bytes(chunk),
            0x0FA1 => style_bytes = Some(chunk),
            _ => {}
        }
        pos += rec_len;
    }

    let lines: Vec<String> = raw_text
        .split(['\r', '\n', '\u{000B}'])
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    if lines.is_empty() {
        return (lines, Vec::new());
    }

    let (default_pt, default_bold, default_align) = match text_type {
        0 => (26.0, true, "left"),
        6 => (34.0, true, "center"),
        5 => (20.0, false, "center"),
        _ => (15.0, false, "left"),
    };
    let fallback_color = if dark_surface { "#f8fafc" } else { "#1e293b" };

    // Optional StyleTextPropAtom inspection for first paragraph/character hints
    let mut first_font_pt: Option<f32> = None;
    let mut first_color: Option<String> = None;
    let mut first_bold: Option<bool> = None;
    if let Some(sb) = style_bytes {
        let total_chars = raw_text.chars().count().saturating_add(1);
        let mut p = 0usize;
        let mut covered = 0usize;
        let mut pf_ok = true;
        while covered < total_chars && p + 10 <= sb.len() {
            let cnt = read_u32_le(sb, p).unwrap_or(0) as usize;
            let mask = read_u32_le(sb, p + 6).unwrap_or(0);
            p += 10;
            if cnt == 0 {
                pf_ok = false;
                break;
            }
            if (mask & 0x000F) != 0 { p += 2; }
            if (mask & 0x0080) != 0 { p += 2; }
            if (mask & 0x0010) != 0 { p += 2; }
            if (mask & 0x0040) != 0 { p += 2; }
            if (mask & 0x0020) != 0 { p += 4; }
            if (mask & 0x0800) != 0 { p += 2; }
            if (mask & 0x1000) != 0 { p += 2; }
            if (mask & 0x2000) != 0 { p += 2; }
            if (mask & 0x4000) != 0 { p += 2; }
            if (mask & 0x0100) != 0 { p += 2; }
            if (mask & 0x0400) != 0 { p += 2; }
            if (mask & 0x8000) != 0 { p += 2; }
            if (mask & 0x0010_0000) != 0 {
                if p + 2 > sb.len() {
                    pf_ok = false;
                    break;
                }
                let ntabs = read_u16_le(sb, p).unwrap_or(0) as usize;
                p += 2 + ntabs.saturating_mul(4);
            }
            if (mask & 0x0001_0000) != 0 { p += 2; }
            if (mask & 0x000E_0000) != 0 { p += 2; }
            if (mask & 0x0020_0000) != 0 { p += 2; }
            if p > sb.len() {
                pf_ok = false;
                break;
            }
            covered = covered.saturating_add(cnt);
        }

        if pf_ok && p + 8 <= sb.len() {
            let cf_mask = read_u32_le(sb, p + 4).unwrap_or(0);
            let mut cp = p + 8;
            if (cf_mask & 0xFFFF) != 0 && cp + 2 <= sb.len() {
                let flags = read_u16_le(sb, cp).unwrap_or(0);
                first_bold = Some((flags & 0x0001) != 0);
                cp += 2;
            }
            if (cf_mask & 0x0001_0000) != 0 { cp += 2; }
            if (cf_mask & 0x0004_0000) != 0 { cp += 2; }
            if (cf_mask & 0x0008_0000) != 0 { cp += 2; }
            if (cf_mask & 0x0002_0000) != 0 && cp + 2 <= sb.len() {
                let sz = read_u16_le(sb, cp).unwrap_or(0);
                if sz >= 6 && sz <= 96 {
                    first_font_pt = Some(sz as f32);
                }
                cp += 2;
            }
            if (cf_mask & 0x0004_0000) == 0 && (cf_mask & 0x0010_0000) != 0 {
                // ignore: Color is bit 18 (0x0004_0000) in MS-PPT TextCFException! Wait: bit17=size(0x20000), bit18=color(0x40000)
            }
            // Re-scan exact CF mask bit order for fontSize(0x20000) & color(0x40000):
            let mut c2 = p + 8;
            if (cf_mask & 0xFFFF) != 0 { c2 += 2; }
            if (cf_mask & 0x0001_0000) != 0 { c2 += 2; } // fontRef
            if (cf_mask & 0x0008_0000) != 0 { c2 += 2; } // oldEAFontRef? actually mask order: fontRef(16), oldEA(21), ansi(22), symbol(23), size(17), color(18), position(19)
            let _ = cp;
            let _ = c2;
            // Clean spec-exact CF field order: 16:fontRef, 21:oldEAFontRef, 22:ansiFontRef, 23:symbolFontRef, 17:fontSize, 18:color
            let mut k = p + 8;
            if (cf_mask & 0xFFFF) != 0 { k += 2; }
            if (cf_mask & 0x0001_0000) != 0 { k += 2; }
            if (cf_mask & 0x0020_0000) != 0 { k += 2; }
            if (cf_mask & 0x0040_0000) != 0 { k += 2; }
            if (cf_mask & 0x0080_0000) != 0 { k += 2; }
            if (cf_mask & 0x0002_0000) != 0 {
                if k + 2 <= sb.len() {
                    let sz = read_u16_le(sb, k).unwrap_or(0);
                    if sz >= 6 && sz <= 96 {
                        first_font_pt = Some(sz as f32);
                    }
                }
                k += 2;
            }
            if (cf_mask & 0x0004_0000) != 0 && k + 4 <= sb.len() {
                if let Some(col_val) = read_u32_le(sb, k) {
                    first_color = resolve_ppt_color_ref(col_val, scheme);
                }
            }
        }
    }

    let font_pt = first_font_pt.unwrap_or(default_pt);
    let bold = first_bold.unwrap_or(default_bold);
    let color = first_color.unwrap_or_else(|| fallback_color.to_string());

    let paragraphs = lines
        .iter()
        .enumerate()
        .map(|(idx, line)| PptSlideParagraph {
            runs: vec![PptSlideRun {
                text: line.clone(),
                bold: bold || (idx == 0 && matches!(text_type, 0 | 6)),
                italic: false,
                underline: false,
                font_size_pt: Some(if idx == 0 && matches!(text_type, 0 | 6) {
                    font_pt.max(20.0)
                } else {
                    font_pt
                }),
                color: Some(color.clone()),
            }],
            align: default_align.to_string(),
            bullet: !matches!(text_type, 0 | 6) && lines.len() > 1,
            level: 0,
        })
        .collect();

    (lines, paragraphs)
}

fn ppt_anchor_rect_pct(
    anchor_payload: &[u8],
    slide_w: f32,
    slide_h: f32,
) -> Option<(f32, f32, f32, f32)> {
    let (l, t, r, b) = if anchor_payload.len() == 8 {
        let top = read_i16_le(anchor_payload, 0)? as f32;
        let left = read_i16_le(anchor_payload, 2)? as f32;
        let right = read_i16_le(anchor_payload, 4)? as f32;
        let bottom = read_i16_le(anchor_payload, 6)? as f32;
        (left, top, right, bottom)
    } else if anchor_payload.len() >= 16 {
        let left = read_i32_le(anchor_payload, 0)? as f32;
        let top = read_i32_le(anchor_payload, 4)? as f32;
        let right = read_i32_le(anchor_payload, 8)? as f32;
        let bottom = read_i32_le(anchor_payload, 12)? as f32;
        (left, top, right, bottom)
    } else {
        return None;
    };
    let w = r - l;
    let h = b - t;
    if w <= 1.0 || h <= 1.0 {
        return None;
    }
    Some((
        (l / slide_w) * 100.0,
        (t / slide_h) * 100.0,
        (w / slide_w) * 100.0,
        (h / slide_h) * 100.0,
    ))
}

fn collect_escher_sp_container(
    sp_payload: &[u8],
    slide_w: f32,
    slide_h: f32,
    scheme: &[String],
    bstore: &HashMap<u32, String>,
    is_master_template: bool,
    bg_out: &mut Option<String>,
    elements: &mut Vec<PptSlideElement>,
    text_lines_out: &mut Vec<String>,
) {
    let mut is_bg = false;
    let mut opt = EscherOptProps::default();
    let mut rect_pct: Option<(f32, f32, f32, f32)> = None;
    let mut textbox_payload: Option<&[u8]> = None;

    let mut pos = 0usize;
    while pos + 8 <= sp_payload.len() {
        let ver_inst = read_u16_le(sp_payload, pos).unwrap_or(0);
        let rec_inst = ver_inst >> 4;
        let rec_type = read_u16_le(sp_payload, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(sp_payload, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > sp_payload.len() {
            break;
        }
        let chunk = &sp_payload[pos..pos + rec_len];
        match rec_type {
            0xF00A if chunk.len() >= 8 => {
                let flags = read_u32_le(chunk, 4).unwrap_or(0);
                if (flags & 0x0400) != 0 {
                    is_bg = true;
                }
            }
            0xF00B => opt = parse_ppt_escher_opt(chunk, rec_inst),
            0xF010 => rect_pct = ppt_anchor_rect_pct(chunk, slide_w, slide_h),
            0xF00D => textbox_payload = Some(chunk),
            _ => {}
        }
        pos += rec_len;
    }

    if is_bg {
        if let Some(blip) = opt.fill_blip
            && let Some(url) = bstore.get(&blip)
        {
            *bg_out = Some(format!("url('{url}')"));
            return;
        }
        if opt.f_filled != Some(false)
            && let Some(fc) = opt.fill_color.and_then(|c| resolve_ppt_color_ref(c, scheme))
        {
            if matches!(opt.fill_type, Some(4..=7))
                && let Some(bc) = opt.fill_back_color.and_then(|c| resolve_ppt_color_ref(c, scheme))
            {
                *bg_out = Some(format!("linear-gradient(135deg, {fc}, {bc})"));
            } else {
                *bg_out = Some(fc);
            }
        }
        return;
    }

    if is_master_template && textbox_payload.is_some() {
        return;
    }

    let Some((x_pct, y_pct, w_pct, h_pct)) = rect_pct else {
        if !is_master_template
            && let Some(tb) = textbox_payload
        {
            let (lines, _) = parse_ppt_client_textbox(tb, scheme, false);
            text_lines_out.extend(lines);
        }
        return;
    };

    if let Some(pib) = opt.pib
        && let Some(url) = bstore.get(&pib)
    {
        elements.push(PptSlideElement {
            kind: "image".to_string(),
            x_pct,
            y_pct,
            w_pct,
            h_pct,
            fill: None,
            stroke: None,
            text_paragraphs: Vec::new(),
            image_url: Some(url.clone()),
            table_rows: None,
            valign: None,
        });
        return;
    }

    if is_master_template {
        return;
    }

    let fill = if opt.f_filled == Some(true) {
        opt.fill_color.and_then(|c| resolve_ppt_color_ref(c, scheme))
    } else {
        None
    };
    let stroke = if opt.f_line == Some(true) {
        opt.line_color.and_then(|c| resolve_ppt_color_ref(c, scheme))
    } else {
        None
    };
    let bg_dark = bg_out.as_deref().map(is_hex_dark).unwrap_or(false);
    let dark_surface = fill.as_deref().map(is_hex_dark).unwrap_or(bg_dark);

    let (lines, text_paragraphs) = if let Some(tb) = textbox_payload {
        parse_ppt_client_textbox(tb, scheme, dark_surface)
    } else {
        (Vec::new(), Vec::new())
    };
    text_lines_out.extend(lines);

    if fill.is_none() && stroke.is_none() && text_paragraphs.is_empty() {
        return;
    }

    elements.push(PptSlideElement {
        kind: if text_paragraphs.is_empty() { "shape".to_string() } else { "text".to_string() },
        x_pct,
        y_pct,
        w_pct,
        h_pct,
        fill,
        stroke,
        text_paragraphs,
        image_url: None,
        table_rows: None,
        valign: Some("top".to_string()),
    });
}

fn walk_escher_drawing(
    buf: &[u8],
    slide_w: f32,
    slide_h: f32,
    scheme: &[String],
    bstore: &HashMap<u32, String>,
    is_master_template: bool,
    bg_out: &mut Option<String>,
    elements: &mut Vec<PptSlideElement>,
    text_lines_out: &mut Vec<String>,
) {
    let mut pos = 0usize;
    while pos + 8 <= buf.len() {
        let ver_inst = read_u16_le(buf, pos).unwrap_or(0);
        let rec_ver = ver_inst & 0x000F;
        let rec_type = read_u16_le(buf, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(buf, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > buf.len() {
            break;
        }
        let payload = &buf[pos..pos + rec_len];
        if rec_type == 0xF004 {
            collect_escher_sp_container(
                payload,
                slide_w,
                slide_h,
                scheme,
                bstore,
                is_master_template,
                bg_out,
                elements,
                text_lines_out,
            );
        } else if rec_ver == 0x000F || matches!(rec_type, 0x040C | 0xF002 | 0xF003) {
            walk_escher_drawing(
                payload,
                slide_w,
                slide_h,
                scheme,
                bstore,
                is_master_template,
                bg_out,
                elements,
                text_lines_out,
            );
        }
        pos += rec_len;
    }
}

fn walk_ppt_records(
    buf: &[u8],
    in_slide_list: Option<u16>,
    slide_buckets: &mut Vec<Vec<String>>,
    notes_buckets: &mut Vec<Vec<String>>,
    cur_bucket: &mut Vec<String>,
    fallback_slides: &mut Vec<Vec<String>>,
    in_slide_container: bool,
) {
    let mut pos = 0usize;
    while pos + 8 <= buf.len() {
        let ver_inst = read_u16_le(buf, pos).unwrap_or(0);
        let rec_ver = ver_inst & 0x000F;
        let rec_inst = ver_inst >> 4;
        let rec_type = read_u16_le(buf, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(buf, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > buf.len() {
            break;
        }
        let payload = &buf[pos..pos + rec_len];
        if rec_ver == 0x000F {
            // Container record
            if rec_type == 0x0FF0 {
                // SlideListWithTextContainer: instance 0 = slides, instance 2 = notes
                let mut local_bucket = Vec::new();
                walk_ppt_records(
                    payload,
                    Some(rec_inst),
                    slide_buckets,
                    notes_buckets,
                    &mut local_bucket,
                    fallback_slides,
                    false,
                );
                if !local_bucket.is_empty() {
                    if rec_inst == 2 {
                        notes_buckets.push(local_bucket);
                    } else if rec_inst == 0 {
                        slide_buckets.push(local_bucket);
                    }
                }
            } else if rec_type == 0x03EE && in_slide_list.is_none() {
                let mut local_bucket = Vec::new();
                walk_ppt_records(
                    payload,
                    None,
                    slide_buckets,
                    notes_buckets,
                    &mut local_bucket,
                    fallback_slides,
                    true,
                );
                if !local_bucket.is_empty() {
                    fallback_slides.push(local_bucket);
                }
            } else {
                walk_ppt_records(
                    payload,
                    in_slide_list,
                    slide_buckets,
                    notes_buckets,
                    cur_bucket,
                    fallback_slides,
                    in_slide_container,
                );
            }
        } else if rec_type == 0x03F3 && in_slide_list.is_some() {
            // SlidePersistAtom: flush previous slide bucket if non-empty
            if !cur_bucket.is_empty() {
                if in_slide_list == Some(2) {
                    notes_buckets.push(std::mem::take(cur_bucket));
                } else if in_slide_list == Some(0) {
                    slide_buckets.push(std::mem::take(cur_bucket));
                } else {
                    cur_bucket.clear();
                }
            }
        } else if rec_type == 0x0FA0 {
            // TextCharsAtom (UTF-16LE)
            let raw = decode_utf16le_bytes(payload);
            for line in raw.split(['\r', '\n', '\u{000B}']) {
                let t = line.trim();
                if !t.is_empty() {
                    if in_slide_list.is_some() || in_slide_container {
                        cur_bucket.push(t.to_string());
                    }
                }
            }
        } else if rec_type == 0x0FA8 {
            // TextBytesAtom (Windows-1252)
            let raw = decode_win1252_bytes(payload);
            for line in raw.split(['\r', '\n', '\u{000B}']) {
                let t = line.trim();
                if !t.is_empty() {
                    if in_slide_list.is_some() || in_slide_container {
                        cur_bucket.push(t.to_string());
                    }
                }
            }
        }
        pos += rec_len;
    }
}

fn parse_ppt_slides_visual(
    ppt_doc: &[u8],
    persist_map: &HashMap<u32, usize>,
    seq_pics: &[String],
    offset_pics: &HashMap<u32, String>,
) -> Vec<PptxSlideData> {
    let Some((_, doc_payload)) = find_first_rec_payload(ppt_doc, 0x03E8) else {
        return Vec::new();
    };

    let mut slide_w: f32 = 5760.0;
    let mut slide_h: f32 = 4320.0;
    if let Some((_, doc_atom)) = find_first_rec_payload(doc_payload, 0x03E9)
        && let (Some(sx), Some(sy)) = (read_i32_le(doc_atom, 0), read_i32_le(doc_atom, 4))
        && sx > 100
        && sy > 100
    {
        slide_w = sx as f32;
        slide_h = sy as f32;
    }
    let aspect_ratio = (slide_w / slide_h).clamp(0.8, 3.0);
    let bstore = parse_ppt_bstore(doc_payload, seq_pics, offset_pics);

    let mut slide_persist_refs: Vec<u32> = Vec::new();
    let mut master_persist_refs: Vec<u32> = Vec::new();
    let mut notes_by_slide_id: HashMap<u32, String> = HashMap::new();

    // Walk direct children of DocumentContainer for SlideListWithTextContainer (0x0FF0)
    let mut pos = 0usize;
    while pos + 8 <= doc_payload.len() {
        let ver_inst = read_u16_le(doc_payload, pos).unwrap_or(0);
        let rec_inst = ver_inst >> 4;
        let rec_type = read_u16_le(doc_payload, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(doc_payload, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if pos + rec_len > doc_payload.len() {
            break;
        }
        let pl = &doc_payload[pos..pos + rec_len];
        if rec_type == 0x0FF0 {
            let mut sp = 0usize;
            while sp + 8 <= pl.len() {
                let stype = read_u16_le(pl, sp + 2).unwrap_or(0);
                let slen = read_u32_le(pl, sp + 4).unwrap_or(0) as usize;
                sp += 8;
                if sp + slen > pl.len() {
                    break;
                }
                if stype == 0x03F3 && slen >= 4 {
                    if let Some(pid_ref) = read_u32_le(&pl[sp..sp + slen], 0) {
                        match rec_inst {
                            0 => slide_persist_refs.push(pid_ref),
                            1 => master_persist_refs.push(pid_ref),
                            2 => {
                                if let Some(&noff) = persist_map.get(&pid_ref)
                                    && noff + 8 <= ppt_doc.len()
                                {
                                    let nlen = read_u32_le(ppt_doc, noff + 4).unwrap_or(0) as usize;
                                    if let Some(n_pl) = ppt_doc.get(noff + 8..noff + 8 + nlen) {
                                        let mut slide_id_ref = 0u32;
                                        if let Some((_, natom)) = find_first_rec_payload(n_pl, 0x03F1) {
                                            slide_id_ref = read_u32_le(natom, 0).unwrap_or(0);
                                        }
                                        let mut nlines = Vec::new();
                                        let mut dummy_bg = None;
                                        let mut dummy_els = Vec::new();
                                        walk_escher_drawing(
                                            n_pl,
                                            slide_w,
                                            slide_h,
                                            &[],
                                            &bstore,
                                            false,
                                            &mut dummy_bg,
                                            &mut dummy_els,
                                            &mut nlines,
                                        );
                                        let joined = nlines.join("\n");
                                        if slide_id_ref != 0 && !joined.trim().is_empty() {
                                            notes_by_slide_id.insert(slide_id_ref, joined);
                                        }
                                    }
                                }
                            }
                            _ => {}
                        }
                    }
                }
                sp += slen;
            }
        }
        pos += rec_len;
    }

    if slide_persist_refs.is_empty() {
        return Vec::new();
    }

    let mut master_bg: Option<String> = None;
    let mut master_scheme: Vec<String> = Vec::new();
    if let Some(&mpid) = master_persist_refs.first()
        && let Some(&moff) = persist_map.get(&mpid)
        && moff + 8 <= ppt_doc.len()
    {
        let mlen = read_u32_le(ppt_doc, moff + 4).unwrap_or(0) as usize;
        if let Some(mpl) = ppt_doc.get(moff + 8..moff + 8 + mlen) {
            master_scheme = parse_ppt_color_scheme(mpl);
            let mut dummy_els = Vec::new();
            let mut dummy_txt = Vec::new();
            walk_escher_drawing(
                mpl,
                slide_w,
                slide_h,
                &master_scheme,
                &bstore,
                true,
                &mut master_bg,
                &mut dummy_els,
                &mut dummy_txt,
            );
        }
    }

    let mut out = Vec::new();
    for (idx, pid_ref) in slide_persist_refs.iter().enumerate() {
        let Some(&soff) = persist_map.get(pid_ref) else { continue; };
        if soff + 8 > ppt_doc.len() {
            continue;
        }
        let slen = read_u32_le(ppt_doc, soff + 4).unwrap_or(0) as usize;
        let Some(s_pl) = ppt_doc.get(soff + 8..soff + 8 + slen) else { continue; };

        let mut notes_id_ref = 0u32;
        if let Some((_, satom)) = find_first_rec_payload(s_pl, 0x03EF) {
            notes_id_ref = read_u32_le(satom, 16).unwrap_or(0);
        }
        let mut scheme = parse_ppt_color_scheme(s_pl);
        if scheme.is_empty() {
            scheme = master_scheme.clone();
        }
        let mut bg_css = master_bg.clone();
        let mut elements = Vec::new();
        let mut lines = Vec::new();
        walk_escher_drawing(
            s_pl,
            slide_w,
            slide_h,
            &scheme,
            &bstore,
            false,
            &mut bg_css,
            &mut elements,
            &mut lines,
        );

        let title = lines
            .first()
            .cloned()
            .unwrap_or_else(|| format!("Diapositive {}", idx + 1));
        let paragraphs = if lines.len() > 1 { lines[1..].to_vec() } else { Vec::new() };
        let slide_imgs: Vec<String> = elements
            .iter()
            .filter_map(|e| e.image_url.clone())
            .collect();
        let notes = notes_by_slide_id
            .get(&notes_id_ref)
            .or_else(|| notes_by_slide_id.get(pid_ref))
            .cloned()
            .unwrap_or_default();

        out.push(PptxSlideData {
            index: idx + 1,
            title,
            paragraphs,
            notes,
            images: slide_imgs,
            aspect_ratio: Some(aspect_ratio),
            bg_css: Some(bg_css.unwrap_or_else(|| "#ffffff".to_string())),
            elements,
        });
    }

    out
}

fn parse_ppt_slides(path: &Path) -> Result<Vec<PptxSlideData>, String> {
    let head = fs::read(path).map_err(|e| format!("Lecture .ppt impossible : {e}"))?;
    if head.starts_with(b"PK\x03\x04") {
        if let Ok(s) = parse_pptx_slides(path) {
            return Ok(s);
        }
    }

    let mut comp = cfb::open(path).map_err(|e| format!("Conteneur OLE2 .ppt invalide : {e}"))?;
    let (deck_images, offset_pics) = collect_ppt_pictures_indexed(&mut comp);
    let mut ppt_doc = Vec::new();
    {
        let mut s = comp
            .open_stream("PowerPoint Document")
            .or_else(|_| comp.open_stream("/PowerPoint Document"))
            .map_err(|_| "Flux PowerPoint Document introuvable dans ce fichier .ppt.".to_string())?;
        s.read_to_end(&mut ppt_doc).map_err(|e| e.to_string())?;
    }

    let persist_map = resolve_ppt_persist_map(&mut comp, &ppt_doc);
    let visual_slides = parse_ppt_slides_visual(&ppt_doc, &persist_map, &deck_images, &offset_pics);
    if !visual_slides.is_empty() {
        let has_any_content = visual_slides
            .iter()
            .any(|s| !s.elements.is_empty() || !s.paragraphs.is_empty() || !s.images.is_empty() || !s.notes.is_empty());
        if has_any_content {
            return Ok(visual_slides);
        }
    }

    let mut slide_buckets = Vec::new();
    let mut notes_buckets = Vec::new();
    let mut cur_bucket = Vec::new();
    let mut fallback_slides = Vec::new();

    walk_ppt_records(
        &ppt_doc,
        None,
        &mut slide_buckets,
        &mut notes_buckets,
        &mut cur_bucket,
        &mut fallback_slides,
        false,
    );

    let raw_slides = if !slide_buckets.is_empty() {
        slide_buckets
    } else {
        fallback_slides
    };

    if raw_slides.is_empty() && deck_images.is_empty() {
        return Ok(vec![PptxSlideData {
            index: 1,
            title: "Présentation .ppt".to_string(),
            paragraphs: vec!["Aucun texte extractible (présentation peut-être chiffrée ou composée uniquement d'objets vectoriels).".to_string()],
            notes: String::new(),
            images: Vec::new(),
            aspect_ratio: Some(16.0 / 9.0),
            bg_css: Some("#ffffff".to_string()),
            elements: Vec::new(),
        }]);
    }

    let mut slides: Vec<PptxSlideData> = raw_slides
        .into_iter()
        .enumerate()
        .map(|(idx, lines)| {
            let title = lines
                .first()
                .cloned()
                .unwrap_or_else(|| format!("Diapositive {}", idx + 1));
            let paragraphs = if lines.len() > 1 { lines[1..].to_vec() } else { Vec::new() };
            let notes = notes_buckets
                .get(idx)
                .map(|n| n.join("\n"))
                .unwrap_or_default();
            PptxSlideData {
                index: idx + 1,
                title,
                paragraphs,
                notes,
                images: if idx == 0 { deck_images.clone() } else { Vec::new() },
                aspect_ratio: Some(16.0 / 9.0),
                bg_css: Some("#ffffff".to_string()),
                elements: Vec::new(),
            }
        })
        .collect();

    if slides.is_empty() && !deck_images.is_empty() {
        slides.push(PptxSlideData {
            index: 1,
            title: "Images de la présentation (.ppt)".to_string(),
            paragraphs: Vec::new(),
            notes: String::new(),
            images: deck_images,
            aspect_ratio: Some(16.0 / 9.0),
            bg_css: Some("#ffffff".to_string()),
            elements: Vec::new(),
        });
    }

    Ok(slides)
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

fn parse_theme_colors(theme_xml: &str) -> HashMap<String, String> {
    let mut map = HashMap::from([
        ("dk1".to_string(), "#111827".to_string()),
        ("lt1".to_string(), "#ffffff".to_string()),
        ("dk2".to_string(), "#1f2937".to_string()),
        ("lt2".to_string(), "#f3f4f6".to_string()),
        ("accent1".to_string(), "#2563eb".to_string()),
        ("accent2".to_string(), "#ea580c".to_string()),
        ("accent3".to_string(), "#64748b".to_string()),
        ("accent4".to_string(), "#eab308".to_string()),
        ("accent5".to_string(), "#3b82f6".to_string()),
        ("accent6".to_string(), "#16a34a".to_string()),
        ("hlink".to_string(), "#2563eb".to_string()),
    ]);
    for key in [
        "dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink",
    ] {
        let pat = format!(r"(?s)<a:{key}\b[^>]*>(.*?)</a:{key}>");
        if let Ok(re) = Regex::new(&pat)
            && let Some(c) = re.captures(theme_xml).and_then(|c| c.get(1))
        {
            let chunk = c.as_str();
            static HEX_RE: OnceLock<Regex> = OnceLock::new();
            let hre = HEX_RE.get_or_init(|| Regex::new(r#"(?:val|lastClr)="([0-9A-Fa-f]{6})""#).expect("hex re"));
            if let Some(hc) = hre.captures(chunk).and_then(|x| x.get(1)) {
                map.insert(key.to_string(), format!("#{}", hc.as_str()));
            }
        }
    }
    if let Some(v) = map.get("dk1").cloned() {
        map.insert("tx1".to_string(), v);
    }
    if let Some(v) = map.get("dk2").cloned() {
        map.insert("tx2".to_string(), v);
    }
    if let Some(v) = map.get("lt1").cloned() {
        map.insert("bg1".to_string(), v);
    }
    if let Some(v) = map.get("lt2").cloned() {
        map.insert("bg2".to_string(), v);
    }
    map
}

fn adjust_hex_lum(hex: &str, lum_mod: Option<f32>, lum_off: Option<f32>) -> String {
    let clean = hex.trim_start_matches('#');
    if clean.len() != 6 || (lum_mod.is_none() && lum_off.is_none()) {
        return hex.to_string();
    }
    let Ok(r) = u8::from_str_radix(&clean[0..2], 16) else { return hex.to_string(); };
    let Ok(g) = u8::from_str_radix(&clean[2..4], 16) else { return hex.to_string(); };
    let Ok(b) = u8::from_str_radix(&clean[4..6], 16) else { return hex.to_string(); };
    let m = lum_mod.unwrap_or(1.0);
    let o = lum_off.unwrap_or(0.0) * 255.0;
    let adj = |v: u8| -> u8 { ((v as f32) * m + o).round().clamp(0.0, 255.0) as u8 };
    format!("#{:02x}{:02x}{:02x}", adj(r), adj(g), adj(b))
}

fn is_hex_dark(hex: &str) -> bool {
    let clean = hex.trim_start_matches('#');
    if clean.len() != 6 {
        return false;
    }
    let r = u8::from_str_radix(&clean[0..2], 16).unwrap_or(255) as f32;
    let g = u8::from_str_radix(&clean[2..4], 16).unwrap_or(255) as f32;
    let b = u8::from_str_radix(&clean[4..6], 16).unwrap_or(255) as f32;
    (0.299 * r + 0.587 * g + 0.114 * b) < 140.0
}

fn resolve_ppt_color(xml_chunk: &str, theme: &HashMap<String, String>) -> Option<String> {
    if xml_chunk.contains("<a:noFill") {
        return None;
    }
    static SRGB_RE: OnceLock<Regex> = OnceLock::new();
    static SCHEME_RE: OnceLock<Regex> = OnceLock::new();
    static LUM_MOD_RE: OnceLock<Regex> = OnceLock::new();
    static LUM_OFF_RE: OnceLock<Regex> = OnceLock::new();

    let srgb_re = SRGB_RE.get_or_init(|| Regex::new(r#"<a:srgbClr\b[^>]*val="([0-9A-Fa-f]{6})"[^>]*>"#).expect("srgb re"));
    let scheme_re = SCHEME_RE.get_or_init(|| Regex::new(r#"<a:schemeClr\b[^>]*val="([a-zA-Z0-9_]+)"[^>]*>"#).expect("scheme re"));
    let mod_re = LUM_MOD_RE.get_or_init(|| Regex::new(r#"<a:lumMod\s+val="(\d+)""#).expect("mod re"));
    let off_re = LUM_OFF_RE.get_or_init(|| Regex::new(r#"<a:lumOff\s+val="(-?\d+)""#).expect("off re"));

    let lum_mod = mod_re
        .captures(xml_chunk)
        .and_then(|c| c.get(1))
        .and_then(|m| m.as_str().parse::<f32>().ok())
        .map(|v| v / 100_000.0);
    let lum_off = off_re
        .captures(xml_chunk)
        .and_then(|c| c.get(1))
        .and_then(|m| m.as_str().parse::<f32>().ok())
        .map(|v| v / 100_000.0);

    if let Some(c) = srgb_re.captures(xml_chunk).and_then(|c| c.get(1)) {
        return Some(adjust_hex_lum(&format!("#{}", c.as_str()), lum_mod, lum_off));
    }
    if let Some(c) = scheme_re.captures(xml_chunk).and_then(|c| c.get(1))
        && let Some(base) = theme.get(c.as_str())
    {
        return Some(adjust_hex_lum(base, lum_mod, lum_off));
    }
    None
}

fn extract_ppt_bg_css(xml: &str, theme: &HashMap<String, String>) -> Option<String> {
    static BG_RE: OnceLock<Regex> = OnceLock::new();
    static GRAD_GS_RE: OnceLock<Regex> = OnceLock::new();
    let bg_re = BG_RE.get_or_init(|| Regex::new(r"(?s)<p:bg\b[^>]*>(.*?)</p:bg>").expect("bg re"));
    let gs_re = GRAD_GS_RE.get_or_init(|| Regex::new(r"(?s)<a:gs\b[^>]*>(.*?)</a:gs>").expect("gs re"));

    let bg = bg_re.captures(xml).and_then(|c| c.get(1)).map(|m| m.as_str())?;
    if bg.contains("<a:gradFill") {
        let mut stops = Vec::new();
        for g in gs_re.captures_iter(bg) {
            if let Some(col) = resolve_ppt_color(g.get(1).map(|m| m.as_str()).unwrap_or(""), theme) {
                stops.push(col);
            }
        }
        if stops.len() >= 2 {
            return Some(format!("linear-gradient(135deg, {}, {})", stops[0], stops[stops.len() - 1]));
        }
        if let Some(c) = stops.first() {
            return Some(c.clone());
        }
    }
    if let Some(solid_idx) = bg.find("<a:solidFill") {
        return resolve_ppt_color(&bg[solid_idx..], theme);
    }
    resolve_ppt_color(bg, theme)
}

fn parse_xfrm_pct(chunk: &str, slide_cx: f32, slide_cy: f32) -> Option<(f32, f32, f32, f32)> {
    static XFRM_RE: OnceLock<Regex> = OnceLock::new();
    static OFF_RE: OnceLock<Regex> = OnceLock::new();
    static EXT_RE: OnceLock<Regex> = OnceLock::new();
    let xfrm_re = XFRM_RE.get_or_init(|| Regex::new(r"(?s)<a:xfrm\b[^>]*>(.*?)</a:xfrm>").expect("xfrm re"));
    let off_re = OFF_RE.get_or_init(|| Regex::new(r#"<a:off\b[^>]*x="(-?\d+)"[^>]*y="(-?\d+)""#).expect("off re"));
    let ext_re = EXT_RE.get_or_init(|| Regex::new(r#"<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)""#).expect("ext re"));

    let xfrm = xfrm_re.captures(chunk).and_then(|c| c.get(1)).map(|m| m.as_str())?;
    let oc = off_re.captures(xfrm)?;
    let ec = ext_re.captures(xfrm)?;
    let x: f32 = oc.get(1)?.as_str().parse().ok()?;
    let y: f32 = oc.get(2)?.as_str().parse().ok()?;
    let cx: f32 = ec.get(1)?.as_str().parse().ok()?;
    let cy: f32 = ec.get(2)?.as_str().parse().ok()?;
    if cx <= 0.0 || cy <= 0.0 {
        return None;
    }
    Some((
        (x / slide_cx) * 100.0,
        (y / slide_cy) * 100.0,
        (cx / slide_cx) * 100.0,
        (cy / slide_cy) * 100.0,
    ))
}

fn collect_layout_placeholders(
    xml: &str,
    slide_cx: f32,
    slide_cy: f32,
) -> HashMap<String, (f32, f32, f32, f32)> {
    let mut map = HashMap::new();
    static SP_RE: OnceLock<Regex> = OnceLock::new();
    static PH_RE: OnceLock<Regex> = OnceLock::new();
    static TYPE_RE: OnceLock<Regex> = OnceLock::new();
    static IDX_RE: OnceLock<Regex> = OnceLock::new();
    let sp_re = SP_RE.get_or_init(|| Regex::new(r"(?s)<p:sp\b[^>]*>.*?</p:sp>").expect("layout sp re"));
    let ph_re = PH_RE.get_or_init(|| Regex::new(r"<p:ph\b([^>]*)/>").expect("ph re"));
    let type_re = TYPE_RE.get_or_init(|| Regex::new(r#"type="([^"]+)""#).expect("ph type re"));
    let idx_re = IDX_RE.get_or_init(|| Regex::new(r#"idx="(\d+)""#).expect("ph idx re"));

    for m in sp_re.find_iter(xml) {
        let sp = m.as_str();
        let Some(rect) = parse_xfrm_pct(sp, slide_cx, slide_cy) else { continue; };
        if let Some(ph_attrs) = ph_re.captures(sp).and_then(|c| c.get(1)).map(|m| m.as_str()) {
            if let Some(idx) = idx_re.captures(ph_attrs).and_then(|c| c.get(1)).map(|m| m.as_str()) {
                map.insert(format!("idx:{idx}"), rect);
            }
            if let Some(ty) = type_re.captures(ph_attrs).and_then(|c| c.get(1)).map(|m| m.as_str()) {
                map.insert(format!("type:{ty}"), rect);
            }
        }
    }
    map
}

fn parse_ppt_text_paragraphs(
    tx_body: &str,
    ph_type: Option<&str>,
    theme: &HashMap<String, String>,
    dark_surface: bool,
) -> Vec<PptSlideParagraph> {
    static AP_RE: OnceLock<Regex> = OnceLock::new();
    static PPR_RE: OnceLock<Regex> = OnceLock::new();
    static AR_RE: OnceLock<Regex> = OnceLock::new();
    static RPR_RE: OnceLock<Regex> = OnceLock::new();
    static AT_RE: OnceLock<Regex> = OnceLock::new();
    static ALGN_RE: OnceLock<Regex> = OnceLock::new();
    static LVL_RE: OnceLock<Regex> = OnceLock::new();
    static SZ_RE: OnceLock<Regex> = OnceLock::new();

    let ap_re = AP_RE.get_or_init(|| Regex::new(r"(?s)<a:p\b[^>]*>(.*?)</a:p>").expect("ap re"));
    let ppr_re = PPR_RE.get_or_init(|| Regex::new(r"(?s)<a:pPr\b([^>]*)>(.*?)</a:pPr>|<a:pPr\b([^>]*)/>").expect("ppr re"));
    let ar_re = AR_RE.get_or_init(|| Regex::new(r"(?s)<a:r\b[^>]*>(.*?)</a:r>|<a:fld\b[^>]*>(.*?)</a:fld>").expect("ar re"));
    let rpr_re = RPR_RE.get_or_init(|| Regex::new(r"(?s)<a:rPr\b([^>]*)>(.*?)</a:rPr>|<a:rPr\b([^>]*)/>").expect("rpr re"));
    let at_re = AT_RE.get_or_init(|| Regex::new(r"(?s)<a:t\b[^>]*>(.*?)</a:t>").expect("at re"));
    let algn_re = ALGN_RE.get_or_init(|| Regex::new(r#"algn="([^"]+)""#).expect("algn re"));
    let lvl_re = LVL_RE.get_or_init(|| Regex::new(r#"lvl="(\d+)""#).expect("lvl re"));
    let sz_re = SZ_RE.get_or_init(|| Regex::new(r#"sz="(\d+)""#).expect("sz re"));

    let default_pt: f32 = match ph_type {
        Some("ctrTitle") => 36.0,
        Some("title") => 26.0,
        Some("subTitle") => 20.0,
        Some("sldNum") | Some("ftr") | Some("dt") => 11.0,
        _ => 16.0,
    };
    let default_bold = matches!(ph_type, Some("ctrTitle") | Some("title"));
    let default_color = if dark_surface { "#f8fafc" } else { "#1e293b" };

    let mut out = Vec::new();
    for pcap in ap_re.captures_iter(tx_body) {
        let p_xml = pcap.get(1).map(|m| m.as_str()).unwrap_or("");
        let (ppr_attrs, ppr_inner) = if let Some(pc) = ppr_re.captures(p_xml) {
            (
                pc.get(1).or_else(|| pc.get(3)).map(|m| m.as_str()).unwrap_or(""),
                pc.get(2).map(|m| m.as_str()).unwrap_or(""),
            )
        } else {
            ("", "")
        };

        let align = match algn_re.captures(ppr_attrs).and_then(|c| c.get(1)).map(|m| m.as_str()) {
            Some("ctr") => "center",
            Some("r") => "right",
            Some("just") => "justify",
            _ if matches!(ph_type, Some("ctrTitle") | Some("subTitle")) => "center",
            _ => "left",
        }
        .to_string();

        let level = lvl_re
            .captures(ppr_attrs)
            .and_then(|c| c.get(1))
            .and_then(|m| m.as_str().parse::<u8>().ok())
            .unwrap_or(0);
        let has_bu_none = ppr_inner.contains("<a:buNone");
        let has_bu = ppr_inner.contains("<a:buChar") || ppr_inner.contains("<a:buAutoNum");
        let bullet = !has_bu_none
            && (has_bu
                || (ph_type.is_none_or(|t| !matches!(t, "title" | "ctrTitle" | "subTitle" | "sldNum" | "ftr" | "dt"))
                    && level > 0));

        let mut runs = Vec::new();
        for rcap in ar_re.captures_iter(p_xml) {
            let r_xml = rcap.get(1).or_else(|| rcap.get(2)).map(|m| m.as_str()).unwrap_or("");
            let txt = at_re
                .captures_iter(r_xml)
                .filter_map(|t| t.get(1).map(|m| decode_xml_entities(m.as_str())))
                .collect::<String>();
            if txt.is_empty() {
                continue;
            }
            let (r_attrs, r_inner) = if let Some(rc) = rpr_re.captures(r_xml) {
                (
                    rc.get(1).or_else(|| rc.get(3)).map(|m| m.as_str()).unwrap_or(""),
                    rc.get(2).map(|m| m.as_str()).unwrap_or(""),
                )
            } else {
                ("", "")
            };
            let font_size_pt = sz_re
                .captures(r_attrs)
                .and_then(|c| c.get(1))
                .and_then(|m| m.as_str().parse::<f32>().ok())
                .map(|v| (v / 100.0).clamp(8.0, 96.0))
                .or(Some(default_pt));
            let bold = if r_attrs.contains("b=\"0\"") {
                false
            } else {
                r_attrs.contains("b=\"1\"") || default_bold
            };
            let italic = r_attrs.contains("i=\"1\"");
            let underline = r_attrs.contains("u=\"sng\"") || r_attrs.contains("u=\"dbl\"");
            let color = resolve_ppt_color(r_inner, theme)
                .or_else(|| Some(default_color.to_string()));
            runs.push(PptSlideRun {
                text: txt,
                bold,
                italic,
                underline,
                font_size_pt,
                color,
            });
        }

        if !runs.is_empty() {
            out.push(PptSlideParagraph {
                runs,
                align,
                bullet,
                level,
            });
        }
    }
    out
}

fn parse_pptx_slides(path: &Path) -> Result<Vec<PptxSlideData>, String> {
    let file = fs::File::open(path).map_err(|e| format!("Lecture PPTX impossible : {e}"))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("PPTX invalide : {e}"))?;

    let mut slide_cx: f32 = 12_192_000.0;
    let mut slide_cy: f32 = 6_858_000.0;
    if let Some(pres_xml) = read_zip_string(&mut archive, "ppt/presentation.xml") {
        static SLDSZ_RE: OnceLock<Regex> = OnceLock::new();
        static CX_RE: OnceLock<Regex> = OnceLock::new();
        static CY_RE: OnceLock<Regex> = OnceLock::new();
        let sz_re = SLDSZ_RE.get_or_init(|| Regex::new(r"<p:sldSz\b([^>]+)/?>").expect("sldSz re"));
        let cx_re = CX_RE.get_or_init(|| Regex::new(r#"cx="(\d+)""#).expect("cx re"));
        let cy_re = CY_RE.get_or_init(|| Regex::new(r#"cy="(\d+)""#).expect("cy re"));
        if let Some(attrs) = sz_re.captures(&pres_xml).and_then(|c| c.get(1)).map(|m| m.as_str()) {
            if let (Some(cx), Some(cy)) = (
                cx_re.captures(attrs).and_then(|c| c.get(1)).and_then(|m| m.as_str().parse::<f32>().ok()),
                cy_re.captures(attrs).and_then(|c| c.get(1)).and_then(|m| m.as_str().parse::<f32>().ok()),
            ) && cx > 0.0 && cy > 0.0
            {
                slide_cx = cx;
                slide_cy = cy;
            }
        }
    }
    let aspect_ratio = (slide_cx / slide_cy).clamp(0.8, 3.0);

    let theme_colors = read_zip_string(&mut archive, "ppt/theme/theme1.xml")
        .map(|x| parse_theme_colors(&x))
        .unwrap_or_else(|| parse_theme_colors(""));
    let master_bg = read_zip_string(&mut archive, "ppt/slideMasters/slideMaster1.xml")
        .and_then(|x| extract_ppt_bg_css(&x, &theme_colors));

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

    static REL_RE: OnceLock<Regex> = OnceLock::new();
    static RID_ATTR_RE: OnceLock<Regex> = OnceLock::new();
    static TGT_ATTR_RE: OnceLock<Regex> = OnceLock::new();
    static SPTREE_RE: OnceLock<Regex> = OnceLock::new();
    static NODE_RE: OnceLock<Regex> = OnceLock::new();
    static PH_RE: OnceLock<Regex> = OnceLock::new();
    static TYPE_RE: OnceLock<Regex> = OnceLock::new();
    static IDX_RE: OnceLock<Regex> = OnceLock::new();
    static TXBODY_RE: OnceLock<Regex> = OnceLock::new();
    static SPPR_RE: OnceLock<Regex> = OnceLock::new();
    static LN_RE: OnceLock<Regex> = OnceLock::new();
    static EMBED_RE: OnceLock<Regex> = OnceLock::new();
    static TBL_TR_RE: OnceLock<Regex> = OnceLock::new();
    static TBL_TC_RE: OnceLock<Regex> = OnceLock::new();

    let rel_re = REL_RE.get_or_init(|| Regex::new(r"<Relationship\b([^>]+)/?>").expect("rel re"));
    let rid_re = RID_ATTR_RE.get_or_init(|| Regex::new(r#"Id="([^"]+)""#).expect("rid re"));
    let tgt_re = TGT_ATTR_RE.get_or_init(|| Regex::new(r#"Target="([^"]+)""#).expect("tgt re"));
    let sptree_re = SPTREE_RE.get_or_init(|| Regex::new(r"(?s)<p:spTree\b[^>]*>(.*?)</p:spTree>").expect("sptree re"));
    let node_re = NODE_RE.get_or_init(|| Regex::new(r"(?s)<p:(sp|pic|graphicFrame)\b[^>]*>.*?</p:(?:sp|pic|graphicFrame)>").expect("node re"));
    let ph_re = PH_RE.get_or_init(|| Regex::new(r"<p:ph\b([^>]*)/>").expect("ph re"));
    let type_re = TYPE_RE.get_or_init(|| Regex::new(r#"type="([^"]+)""#).expect("type re"));
    let idx_re = IDX_RE.get_or_init(|| Regex::new(r#"idx="(\d+)""#).expect("idx re"));
    let txbody_re = TXBODY_RE.get_or_init(|| Regex::new(r"(?s)<p:txBody\b[^>]*>(.*?)</p:txBody>").expect("txbody re"));
    let sppr_re = SPPR_RE.get_or_init(|| Regex::new(r"(?s)<p:spPr\b[^>]*>(.*?)</p:spPr>").expect("sppr re"));
    let ln_re = LN_RE.get_or_init(|| Regex::new(r"(?s)<a:ln\b[^>]*>(.*?)</a:ln>").expect("ln re"));
    let embed_re = EMBED_RE.get_or_init(|| Regex::new(r#"r:embed="([^"]+)""#).expect("embed re"));
    let tr_re = TBL_TR_RE.get_or_init(|| Regex::new(r"(?s)<a:tr\b[^>]*>(.*?)</a:tr>").expect("atr re"));
    let tc_re = TBL_TC_RE.get_or_init(|| Regex::new(r"(?s)<a:tc\b[^>]*>(.*?)</a:tc>").expect("atc re"));

    let mut layout_cache: HashMap<String, (Option<String>, HashMap<String, (f32, f32, f32, f32)>)> = HashMap::new();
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
        let mut rid_to_media: HashMap<String, String> = HashMap::new();
        let mut slide_imgs = Vec::new();
        let mut layout_entry: Option<String> = None;

        if let Some(rels_xml) = read_zip_string(&mut archive, &rels_name) {
            for rcap in rel_re.captures_iter(&rels_xml) {
                let attrs = rcap.get(1).map(|m| m.as_str()).unwrap_or("");
                let rid = rid_re.captures(attrs).and_then(|c| c.get(1)).map(|m| m.as_str());
                let tgt = tgt_re.captures(attrs).and_then(|c| c.get(1)).map(|m| m.as_str());
                if let (Some(rid), Some(tgt)) = (rid, tgt) {
                    if tgt.contains("slideLayout") {
                        let norm = tgt.trim_start_matches("../");
                        layout_entry = Some(if norm.starts_with("ppt/") { norm.to_string() } else { format!("ppt/{norm}") });
                    }
                    let fname = Path::new(tgt)
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or("");
                    if let Some(du) = media_by_name.get(fname) {
                        rid_to_media.insert(rid.to_string(), du.clone());
                        if !slide_imgs.contains(du) {
                            slide_imgs.push(du.clone());
                        }
                    }
                }
            }
        }

        let (layout_bg, layout_phs) = if let Some(lpath) = &layout_entry {
            if let Some(cached) = layout_cache.get(lpath) {
                cached.clone()
            } else {
                let lxml = read_zip_string(&mut archive, lpath).unwrap_or_default();
                let lbg = extract_ppt_bg_css(&lxml, &theme_colors);
                let lphs = collect_layout_placeholders(&lxml, slide_cx, slide_cy);
                layout_cache.insert(lpath.clone(), (lbg.clone(), lphs.clone()));
                (lbg, lphs)
            }
        } else {
            (None, HashMap::new())
        };

        let bg_css = extract_ppt_bg_css(&xml, &theme_colors)
            .or(layout_bg)
            .or_else(|| master_bg.clone())
            .unwrap_or_else(|| "#ffffff".to_string());
        let slide_bg_dark = is_hex_dark(&bg_css);

        let mut elements = Vec::new();
        if let Some(tree_xml) = sptree_re.captures(&xml).and_then(|c| c.get(1)).map(|m| m.as_str()) {
            for ncap in node_re.captures_iter(tree_xml) {
                let tag = ncap.get(1).map(|m| m.as_str()).unwrap_or("");
                let node_xml = ncap.get(0).map(|m| m.as_str()).unwrap_or("");

                if tag == "pic" {
                    if let Some((x_pct, y_pct, w_pct, h_pct)) = parse_xfrm_pct(node_xml, slide_cx, slide_cy)
                        && let Some(rid) = embed_re.captures(node_xml).and_then(|c| c.get(1)).map(|m| m.as_str())
                        && let Some(url) = rid_to_media.get(rid)
                    {
                        elements.push(PptSlideElement {
                            kind: "image".to_string(),
                            x_pct,
                            y_pct,
                            w_pct,
                            h_pct,
                            fill: None,
                            stroke: None,
                            text_paragraphs: Vec::new(),
                            image_url: Some(url.clone()),
                            table_rows: None,
                            valign: None,
                        });
                    }
                    continue;
                }

                if tag == "graphicFrame" {
                    if node_xml.contains("<a:tbl")
                        && let Some((x_pct, y_pct, w_pct, h_pct)) = parse_xfrm_pct(node_xml, slide_cx, slide_cy)
                    {
                        let mut rows = Vec::new();
                        for tr in tr_re.captures_iter(node_xml) {
                            let row: Vec<String> = tc_re
                                .captures_iter(tr.get(1).map(|m| m.as_str()).unwrap_or(""))
                                .map(|tc| extract_paragraphs_ap(tc.get(1).map(|m| m.as_str()).unwrap_or("")).join(" "))
                                .collect();
                            if !row.is_empty() {
                                rows.push(row);
                            }
                        }
                        if !rows.is_empty() {
                            elements.push(PptSlideElement {
                                kind: "table".to_string(),
                                x_pct,
                                y_pct,
                                w_pct,
                                h_pct,
                                fill: Some("#ffffff".to_string()),
                                stroke: Some("#cbd5e1".to_string()),
                                text_paragraphs: Vec::new(),
                                image_url: None,
                                table_rows: Some(rows),
                                valign: None,
                            });
                        }
                    }
                    continue;
                }

                // <p:sp>
                let ph_attrs = ph_re.captures(node_xml).and_then(|c| c.get(1)).map(|m| m.as_str());
                let ph_type = ph_attrs.and_then(|a| type_re.captures(a).and_then(|c| c.get(1)).map(|m| m.as_str()));
                let ph_idx = ph_attrs.and_then(|a| idx_re.captures(a).and_then(|c| c.get(1)).map(|m| m.as_str()));

                let rect = parse_xfrm_pct(node_xml, slide_cx, slide_cy)
                    .or_else(|| ph_idx.and_then(|i| layout_phs.get(&format!("idx:{i}")).copied()))
                    .or_else(|| ph_type.and_then(|t| layout_phs.get(&format!("type:{t}")).copied()))
                    .or_else(|| match ph_type {
                        Some("ctrTitle") => Some((8.0, 22.0, 84.0, 28.0)),
                        Some("subTitle") => Some((14.0, 53.0, 72.0, 20.0)),
                        Some("title") => Some((5.0, 5.0, 90.0, 14.0)),
                        Some("body") | Some("obj") => Some((5.0, 21.0, 90.0, 68.0)),
                        Some("sldNum") => Some((88.0, 92.0, 8.0, 6.0)),
                        Some("ftr") => Some((32.0, 92.0, 36.0, 6.0)),
                        Some("dt") => Some((5.0, 92.0, 22.0, 6.0)),
                        _ => None,
                    });

                let Some((x_pct, y_pct, w_pct, h_pct)) = rect else { continue; };
                let sp_pr = sppr_re.captures(node_xml).and_then(|c| c.get(1)).map(|m| m.as_str()).unwrap_or("");
                let sp_pr_no_ln = ln_re.replace_all(sp_pr, "");
                let fill = resolve_ppt_color(&sp_pr_no_ln, &theme_colors);
                let stroke = ln_re
                    .captures(sp_pr)
                    .and_then(|c| c.get(1))
                    .and_then(|m| resolve_ppt_color(m.as_str(), &theme_colors));

                let dark_surface = fill.as_deref().map(is_hex_dark).unwrap_or(slide_bg_dark);
                let tx_xml = txbody_re.captures(node_xml).and_then(|c| c.get(1)).map(|m| m.as_str()).unwrap_or("");
                let text_paragraphs = if tx_xml.is_empty() {
                    Vec::new()
                } else {
                    parse_ppt_text_paragraphs(tx_xml, ph_type, &theme_colors, dark_surface)
                };

                if fill.is_none() && stroke.is_none() && text_paragraphs.is_empty() {
                    continue;
                }

                let valign = if tx_xml.contains("anchor=\"ctr\"") || matches!(ph_type, Some("ctrTitle")) {
                    Some("middle".to_string())
                } else if tx_xml.contains("anchor=\"b\"") {
                    Some("bottom".to_string())
                } else {
                    Some("top".to_string())
                };

                elements.push(PptSlideElement {
                    kind: if text_paragraphs.is_empty() { "shape".to_string() } else { "text".to_string() },
                    x_pct,
                    y_pct,
                    w_pct,
                    h_pct,
                    fill,
                    stroke,
                    text_paragraphs,
                    image_url: None,
                    table_rows: None,
                    valign,
                });
            }
        }

        slides.push(PptxSlideData {
            index: pos + 1,
            title,
            paragraphs: body_paras,
            notes: notes_by_idx.get(&slide_num).cloned().unwrap_or_default(),
            images: slide_imgs,
            aspect_ratio: Some(aspect_ratio),
            bg_css: Some(bg_css),
            elements,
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

pub fn read_external_raw_b64(path: &Path) -> Result<String, String> {
    if !path.is_file() {
        return Err("Fichier introuvable.".to_string());
    }
    let len = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    if len > 40 * 1024 * 1024 {
        return Err("Fichier trop volumineux (> 40 Mo).".to_string());
    }
    let bytes = fs::read(path).map_err(|e| format!("Lecture brute impossible : {e}"))?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

fn odp_xml_attr(tag: &str, attr: &str) -> Option<String> {
    let needle_dq = format!(r#"{attr}=""#);
    if let Some(pos) = tag.find(&needle_dq) {
        let rest = &tag[pos + needle_dq.len()..];
        if let Some(end) = rest.find('"') {
            return Some(rest[..end].to_string());
        }
    }
    let needle_sq = format!("{attr}='");
    if let Some(pos) = tag.find(&needle_sq) {
        let rest = &tag[pos + needle_sq.len()..];
        if let Some(end) = rest.find('\'') {
            return Some(rest[..end].to_string());
        }
    }
    None
}

fn odp_set_or_insert_attr(tag: &str, attr: &str, new_val: &str) -> String {
    let needle_dq = format!(r#"{attr}=""#);
    if let Some(pos) = tag.find(&needle_dq) {
        let start = pos + needle_dq.len();
        if let Some(end_rel) = tag[start..].find('"') {
            let mut out = String::with_capacity(tag.len() + new_val.len());
            out.push_str(&tag[..start]);
            out.push_str(new_val);
            out.push_str(&tag[start + end_rel..]);
            return out;
        }
    }
    let needle_sq = format!("{attr}='");
    if let Some(pos) = tag.find(&needle_sq) {
        let start = pos + needle_sq.len();
        if let Some(end_rel) = tag[start..].find('\'') {
            let mut out = String::with_capacity(tag.len() + new_val.len());
            out.push_str(&tag[..start]);
            out.push_str(new_val);
            out.push_str(&tag[start + end_rel..]);
            return out;
        }
    }
    if let Some(idx) = tag.rfind("/>") {
        let mut out = String::with_capacity(tag.len() + attr.len() + new_val.len() + 4);
        out.push_str(&tag[..idx]);
        out.push(' ');
        out.push_str(attr);
        out.push_str("=\"");
        out.push_str(new_val);
        out.push_str("\"/>");
        return out;
    }
    if let Some(idx) = tag.rfind('>') {
        let mut out = String::with_capacity(tag.len() + attr.len() + new_val.len() + 4);
        out.push_str(&tag[..idx]);
        out.push(' ');
        out.push_str(attr);
        out.push_str("=\"");
        out.push_str(new_val);
        out.push_str("\">");
        return out;
    }
    tag.to_string()
}

fn odp_parse_hex_rgb(hex: &str) -> Option<(u8, u8, u8)> {
    let s = hex.trim().trim_start_matches('#');
    if s.len() != 6 {
        return None;
    }
    let r = u8::from_str_radix(&s[0..2], 16).ok()?;
    let g = u8::from_str_radix(&s[2..4], 16).ok()?;
    let b = u8::from_str_radix(&s[4..6], 16).ok()?;
    Some((r, g, b))
}

fn odp_luminance(r: u8, g: u8, b: u8) -> f32 {
    0.2126 * (r as f32 / 255.0) + 0.7152 * (g as f32 / 255.0) + 0.0722 * (b as f32 / 255.0)
}

fn odp_is_pale_or_yellow_on_light(hex: &str) -> bool {
    let Some((r, g, b)) = odp_parse_hex_rgb(hex) else {
        return false;
    };
    let lum = odp_luminance(r, g, b);
    lum > 0.48 || (r >= 165 && g >= 145 && b <= 150 && lum > 0.35)
}

fn odp_parse_pt(val: &str) -> Option<f32> {
    let t = val.trim().to_ascii_lowercase();
    t.strip_suffix("pt")?.trim().parse::<f32>().ok()
}

fn odp_dim_exceeds_cm(val: &str, max_cm: f32) -> bool {
    let t = val.trim().to_ascii_lowercase();
    if let Some(n) = t.strip_suffix("cm").and_then(|s| s.trim().parse::<f32>().ok()) {
        return n > max_cm;
    }
    if let Some(n) = t.strip_suffix("mm").and_then(|s| s.trim().parse::<f32>().ok()) {
        return (n / 10.0) > max_cm;
    }
    if let Some(n) = t.strip_suffix("in").and_then(|s| s.trim().parse::<f32>().ok()) {
        return (n * 2.54) > max_cm;
    }
    if let Some(n) = t.strip_suffix("pt").and_then(|s| s.trim().parse::<f32>().ok()) {
        return (n * 0.0352778) > max_cm;
    }
    false
}

#[derive(Debug, Clone)]
struct OdpStyleEntry {
    family: String,
    parent: Option<String>,
    raw_xml: String,
}

fn odp_collect_styles(xml: &str, out: &mut HashMap<String, OdpStyleEntry>) {
    for (tag_prefix, close_tag, is_default) in [
        ("<style:default-style", "</style:default-style>", true),
        ("<style:style", "</style:style>", false),
    ] {
        let mut cursor = 0usize;
        let plen = tag_prefix.len();
        while let Some(rel_start) = xml[cursor..].find(tag_prefix) {
            let start = cursor + rel_start;
            let after = xml.as_bytes().get(start + plen).copied();
            if !matches!(after, Some(b' ' | b'\t' | b'\r' | b'\n' | b'>')) {
                cursor = start + plen;
                continue;
            }
            let Some(open_end_rel) = xml[start..].find('>') else {
                break;
            };
            let open_end = start + open_end_rel;
            let open_tag = &xml[start..=open_end];
            let full_end = if open_tag.ends_with("/>") {
                open_end + 1
            } else if let Some(close_rel) = xml[open_end + 1..].find(close_tag) {
                open_end + 1 + close_rel + close_tag.len()
            } else {
                cursor = open_end + 1;
                continue;
            };

            let family = odp_xml_attr(open_tag, "style:family").unwrap_or_default();
            if is_default {
                if !family.is_empty() {
                    out.insert(
                        format!("__default:{family}"),
                        OdpStyleEntry {
                            family,
                            parent: None,
                            raw_xml: xml[start..full_end].to_string(),
                        },
                    );
                }
            } else if let Some(name) = odp_xml_attr(open_tag, "style:name") {
                let parent = odp_xml_attr(open_tag, "style:parent-style-name").or_else(|| {
                    if family.is_empty() {
                        None
                    } else {
                        Some(format!("__default:{family}"))
                    }
                });
                out.insert(
                    name,
                    OdpStyleEntry {
                        family,
                        parent,
                        raw_xml: xml[start..full_end].to_string(),
                    },
                );
            }
            cursor = full_end;
        }
    }
}

fn odp_resolve_inherited_attr(
    style_name: &str,
    attr: &str,
    styles: &HashMap<String, OdpStyleEntry>,
) -> Option<String> {
    let mut cur = Some(style_name.to_string());
    for _ in 0..8 {
        let Some(name) = cur else {
            break;
        };
        let entry = styles.get(&name)?;
        if let Some(v) = odp_xml_attr(&entry.raw_xml, attr) {
            return Some(v);
        }
        cur = entry.parent.clone();
    }
    None
}

fn odp_style_has_dark_fill(style_name: &str, styles: &HashMap<String, OdpStyleEntry>) -> bool {
    let fill = odp_resolve_inherited_attr(style_name, "draw:fill", styles);
    if !matches!(fill.as_deref(), Some("solid")) {
        return false;
    }
    let Some(color) = odp_resolve_inherited_attr(style_name, "draw:fill-color", styles) else {
        return false;
    };
    odp_parse_hex_rgb(&color)
        .map(|(r, g, b)| odp_luminance(r, g, b) < 0.45)
        .unwrap_or(false)
}

fn odp_rewrite_child_tag<F>(style_xml: &str, tag_name: &str, mut f: F) -> (String, bool)
where
    F: FnMut(&str) -> String,
{
    let open_prefix = format!("<{tag_name}");
    if let Some(start) = style_xml.find(&open_prefix) {
        let after = style_xml.as_bytes().get(start + open_prefix.len()).copied();
        if matches!(after, Some(b' ' | b'\t' | b'\r' | b'\n' | b'>' | b'/'))
            && let Some(end_rel) = style_xml[start..].find('>')
        {
            let end = start + end_rel + 1;
            let orig_tag = &style_xml[start..end];
            let new_tag = f(orig_tag);
            let mut out = String::with_capacity(style_xml.len() + new_tag.len());
            out.push_str(&style_xml[..start]);
            out.push_str(&new_tag);
            out.push_str(&style_xml[end..]);
            return (out, true);
        }
    }
    (style_xml.to_string(), false)
}

fn odp_insert_before_style_close(style_xml: &str, child_tag: &str) -> String {
    if let Some(idx) = style_xml.rfind("</style:style>") {
        let mut out = String::with_capacity(style_xml.len() + child_tag.len());
        out.push_str(&style_xml[..idx]);
        out.push_str(child_tag);
        out.push_str(&style_xml[idx..]);
        return out;
    }
    if let Some(idx) = style_xml.rfind("/>") {
        let mut out = String::with_capacity(style_xml.len() + child_tag.len() + 16);
        out.push_str(&style_xml[..idx]);
        out.push('>');
        out.push_str(child_tag);
        out.push_str("</style:style>");
        return out;
    }
    style_xml.to_string()
}

fn odp_build_cloned_notes_style(
    orig_name: &str,
    new_name: &str,
    dark_fill: bool,
    styles: &HashMap<String, OdpStyleEntry>,
) -> String {
    let base_entry = styles.get(orig_name);
    let mut xml = base_entry
        .map(|e| e.raw_xml.clone())
        .unwrap_or_else(|| format!(r#"<style:style style:name="{orig_name}" style:family="text"/>"#));

    // Rename style:name on outer <style:style ...> tag
    if let Some(gt) = xml.find('>') {
        let open_renamed = odp_set_or_insert_attr(&xml[..=gt], "style:name", new_name);
        let rest = xml[gt + 1..].to_string();
        xml = format!("{open_renamed}{rest}");
    }

    let family = base_entry.map(|e| e.family.as_str()).unwrap_or("");
    let resolved_color = odp_resolve_inherited_attr(orig_name, "fo:color", styles);
    let fix_pale_color = !dark_fill
        && resolved_color
            .as_deref()
            .is_some_and(odp_is_pale_or_yellow_on_light);
    let resolved_pt = odp_resolve_inherited_attr(orig_name, "fo:font-size", styles)
        .and_then(|v| odp_parse_pt(&v));
    let scaled_pt = resolved_pt
        .filter(|&pt| pt >= 9.5)
        .map(|pt| (pt * 0.82).max(8.2));

    // 1. Text properties: fix pale/yellow color on light surface + scale font size slightly
    if fix_pale_color || scaled_pt.is_some() {
        let scale_tag_fonts = |tag: &str| -> String {
            let mut t = tag.to_string();
            if fix_pale_color {
                t = odp_set_or_insert_attr(&t, "fo:color", "#111827");
                if odp_xml_attr(&t, "style:use-window-font-color").is_some() {
                    t = odp_set_or_insert_attr(&t, "style:use-window-font-color", "false");
                }
            }
            for attr_name in ["fo:font-size", "style:font-size-asian", "style:font-size-complex"] {
                if let Some(cur_sz) = odp_xml_attr(&t, attr_name).and_then(|v| odp_parse_pt(&v)) {
                    if cur_sz >= 9.5 {
                        let next_sz = (cur_sz * 0.82).max(8.2);
                        t = odp_set_or_insert_attr(&t, attr_name, &format!("{next_sz:.1}pt"));
                    }
                } else if attr_name == "fo:font-size"
                    && let Some(next_sz) = scaled_pt
                {
                    t = odp_set_or_insert_attr(&t, "fo:font-size", &format!("{next_sz:.1}pt"));
                }
            }
            t
        };

        let (updated, found_tp) = odp_rewrite_child_tag(&xml, "style:text-properties", scale_tag_fonts);
        if found_tp {
            xml = updated;
        } else {
            let mut tp = "<style:text-properties".to_string();
            if fix_pale_color {
                tp.push_str(r##" fo:color="#111827""##);
            }
            if let Some(next_sz) = scaled_pt {
                tp.push_str(&format!(r#" fo:font-size="{next_sz:.1}pt""#));
            }
            tp.push_str("/>");
            xml = odp_insert_before_style_close(&xml, &tp);
        }
    }

    // 2. Paragraph properties: prevent LibreOffice inflated leading/margins from overflowing onto shapes below
    if matches!(family, "paragraph" | "presentation" | "graphic" | "") {
        let cap_margin_top = odp_resolve_inherited_attr(orig_name, "fo:margin-top", styles)
            .is_some_and(|v| odp_dim_exceeds_cm(&v, 0.01));
        let cap_margin_bottom = odp_resolve_inherited_attr(orig_name, "fo:margin-bottom", styles)
            .is_some_and(|v| odp_dim_exceeds_cm(&v, 0.02));

        let fix_para = |tag: &str| -> String {
            let mut t = tag.to_string();
            if let Some(lh) = odp_xml_attr(&t, "fo:line-height") {
                let is_tall = lh.trim().eq_ignore_ascii_case("normal")
                    || lh
                        .trim()
                        .strip_suffix('%')
                        .and_then(|s| s.trim().parse::<f32>().ok())
                        .is_some_and(|pct| pct > 96.0);
                if is_tall {
                    t = odp_set_or_insert_attr(&t, "fo:line-height", "95%");
                }
            } else {
                t = odp_set_or_insert_attr(&t, "fo:line-height", "95%");
            }
            if cap_margin_top || odp_xml_attr(&t, "fo:margin-top").is_some_and(|v| odp_dim_exceeds_cm(&v, 0.01)) {
                t = odp_set_or_insert_attr(&t, "fo:margin-top", "0cm");
            }
            if cap_margin_bottom || odp_xml_attr(&t, "fo:margin-bottom").is_some_and(|v| odp_dim_exceeds_cm(&v, 0.02)) {
                t = odp_set_or_insert_attr(&t, "fo:margin-bottom", "0.02cm");
            }
            t
        };
        let (updated, found_pp) = odp_rewrite_child_tag(&xml, "style:paragraph-properties", fix_para);
        if found_pp {
            xml = updated;
        } else if matches!(family, "paragraph" | "presentation") {
            let mut pp = r#"<style:paragraph-properties fo:line-height="95%""#.to_string();
            if cap_margin_top {
                pp.push_str(r#" fo:margin-top="0cm""#);
            }
            if cap_margin_bottom {
                pp.push_str(r#" fo:margin-bottom="0.02cm""#);
            }
            pp.push_str("/>");
            xml = odp_insert_before_style_close(&xml, &pp);
        }
    }

    // 3. Graphic properties: remove default Notes box top/bottom padding so lines sit comfortably above lower boxes
    if matches!(family, "graphic" | "presentation") {
        let (updated, found_gp) = odp_rewrite_child_tag(&xml, "style:graphic-properties", |tag| {
            let mut t = odp_set_or_insert_attr(tag, "fo:padding-top", "0cm");
            t = odp_set_or_insert_attr(&t, "fo:padding-bottom", "0.02cm");
            t
        });
        if found_gp {
            xml = updated;
        }
    }

    xml
}

fn sanitize_impress_odp_notes_xml(content_xml: &str, styles_xml: &str) -> String {
    let mut all_styles: HashMap<String, OdpStyleEntry> = HashMap::new();
    odp_collect_styles(styles_xml, &mut all_styles);
    odp_collect_styles(content_xml, &mut all_styles);

    let mut cloned_map: HashMap<(String, bool), String> = HashMap::new();
    let mut generated_styles: Vec<String> = Vec::new();
    let mut style_seq = 0usize;

    let mut get_or_clone_style = |orig: &str, dark_fill: bool| -> String {
        let key = (orig.to_string(), dark_fill);
        if let Some(existing) = cloned_map.get(&key) {
            return existing.clone();
        }
        style_seq += 1;
        let new_name = format!("nbnotes_{style_seq}");
        let built = odp_build_cloned_notes_style(orig, &new_name, dark_fill, &all_styles);
        generated_styles.push(built);
        cloned_map.insert(key, new_name.clone());
        new_name
    };

    // Process only <presentation:notes ...>...</presentation:notes> blocks
    let mut result = String::with_capacity(content_xml.len() + 2048);
    let mut cursor = 0usize;
    while let Some(rel_start) = content_xml[cursor..].find("<presentation:notes") {
        let notes_start = cursor + rel_start;
        let after = content_xml.as_bytes().get(notes_start + 19).copied();
        if !matches!(after, Some(b' ' | b'\t' | b'\r' | b'\n' | b'>')) {
            result.push_str(&content_xml[cursor..notes_start + 19]);
            cursor = notes_start + 19;
            continue;
        }
        let Some(close_rel) = content_xml[notes_start..].find("</presentation:notes>") else {
            break;
        };
        let notes_end = notes_start + close_rel + "</presentation:notes>".len();
        result.push_str(&content_xml[cursor..notes_start]);

        let notes_block = &content_xml[notes_start..notes_end];
        let mut rewritten_notes = String::with_capacity(notes_block.len() + 512);
        let mut nc = 0usize;
        let mut frame_stack: Vec<(String, bool)> = Vec::new();
        let mut in_thumb = false;

        while let Some(lt_rel) = notes_block[nc..].find('<') {
            let lt = nc + lt_rel;
            rewritten_notes.push_str(&notes_block[nc..lt]);
            let Some(gt_rel) = notes_block[lt..].find('>') else {
                rewritten_notes.push_str(&notes_block[lt..]);
                nc = notes_block.len();
                break;
            };
            let gt = lt + gt_rel;
            let raw_tag = &notes_block[lt..=gt];
            let self_closing = raw_tag.ends_with("/>");

            if raw_tag.starts_with("<?") || raw_tag.starts_with("<!") {
                rewritten_notes.push_str(raw_tag);
                nc = gt + 1;
                continue;
            }

            let tag_name = raw_tag
                .trim_start_matches("</")
                .trim_start_matches('<')
                .split(|c: char| c.is_whitespace() || c == '>' || c == '/')
                .next()
                .unwrap_or("");

            if raw_tag.starts_with("</") {
                if tag_name == "draw:page-thumbnail" {
                    in_thumb = false;
                } else if let Some((top_tag, _)) = frame_stack.last()
                    && top_tag == tag_name
                {
                    frame_stack.pop();
                }
                rewritten_notes.push_str(raw_tag);
                nc = gt + 1;
                continue;
            }

            if tag_name == "draw:page-thumbnail" {
                if !self_closing {
                    in_thumb = true;
                }
                rewritten_notes.push_str(raw_tag);
                nc = gt + 1;
                continue;
            }

            if in_thumb {
                rewritten_notes.push_str(raw_tag);
                nc = gt + 1;
                continue;
            }

            let mut container_dark = frame_stack.last().map(|(_, d)| *d).unwrap_or(false);
            let is_container = matches!(
                tag_name,
                "draw:frame" | "draw:custom-shape" | "draw:rect" | "draw:circle" | "draw:ellipse"
            );
            if is_container {
                let st_draw = odp_xml_attr(raw_tag, "draw:style-name");
                let st_pres = odp_xml_attr(raw_tag, "presentation:style-name");
                let has_dark = st_draw
                    .as_deref()
                    .is_some_and(|s| odp_style_has_dark_fill(s, &all_styles))
                    || st_pres
                        .as_deref()
                        .is_some_and(|s| odp_style_has_dark_fill(s, &all_styles));
                container_dark = has_dark;
                if !self_closing {
                    frame_stack.push((tag_name.to_string(), container_dark));
                }
            }

            let mut tag_out = raw_tag.to_string();
            for s_attr in ["text:style-name", "draw:style-name", "presentation:style-name"] {
                if let Some(orig_s) = odp_xml_attr(&tag_out, s_attr) {
                    let cloned_s = get_or_clone_style(&orig_s, container_dark);
                    tag_out = odp_set_or_insert_attr(&tag_out, s_attr, &cloned_s);
                }
            }
            rewritten_notes.push_str(&tag_out);
            nc = gt + 1;
        }
        rewritten_notes.push_str(&notes_block[nc..]);
        result.push_str(&rewritten_notes);
        cursor = notes_end;
    }
    result.push_str(&content_xml[cursor..]);

    if generated_styles.is_empty() {
        return result;
    }

    let extra_styles = generated_styles.join("");
    if let Some(pos) = result.find("</office:automatic-styles>") {
        let mut with_styles = String::with_capacity(result.len() + extra_styles.len());
        with_styles.push_str(&result[..pos]);
        with_styles.push_str(&extra_styles);
        with_styles.push_str(&result[pos..]);
        return with_styles;
    }
    if let Some(pos) = result.find("<office:body>") {
        let mut with_styles = String::with_capacity(result.len() + extra_styles.len() + 64);
        with_styles.push_str(&result[..pos]);
        with_styles.push_str("<office:automatic-styles>");
        with_styles.push_str(&extra_styles);
        with_styles.push_str("</office:automatic-styles>");
        with_styles.push_str(&result[pos..]);
        return with_styles;
    }
    result
}

fn sanitize_impress_odp_notes_file(odp_path: &Path) -> Result<(), String> {
    let raw = fs::read(odp_path).map_err(|e| format!("Lecture ODP impossible : {e}"))?;
    let mut reader = zip::ZipArchive::new(std::io::Cursor::new(&raw))
        .map_err(|e| format!("Archive ODP invalide : {e}"))?;

    let mut content_xml = String::new();
    if let Ok(mut f) = reader.by_name("content.xml") {
        let _ = f.read_to_string(&mut content_xml);
    }
    if content_xml.is_empty() || !content_xml.contains("<presentation:notes") {
        return Ok(());
    }
    let mut styles_xml = String::new();
    if let Ok(mut f) = reader.by_name("styles.xml") {
        let _ = f.read_to_string(&mut styles_xml);
    }

    let sanitized_content = sanitize_impress_odp_notes_xml(&content_xml, &styles_xml);
    if sanitized_content == content_xml {
        return Ok(());
    }

    let tmp_path = odp_path.with_extension("odp.tmp");
    {
        let out_file = fs::File::create(&tmp_path).map_err(|e| format!("Écriture ODP temp impossible : {e}"))?;
        let mut writer = zip::ZipWriter::new(out_file);

        // Preserve mimetype entry uncompressed first per ODF specification
        if let Ok(mut mf) = reader.by_name("mimetype") {
            let mut mbytes = Vec::new();
            let _ = mf.read_to_end(&mut mbytes);
            let opts = zip::write::SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Stored);
            writer
                .start_file("mimetype", opts)
                .map_err(|e| format!("Écriture mimetype ODP : {e}"))?;
            writer
                .write_all(&mbytes)
                .map_err(|e| format!("Écriture mimetype ODP : {e}"))?;
        }

        for i in 0..reader.len() {
            let mut entry = reader.by_index(i).map_err(|e| e.to_string())?;
            let name = entry.name().to_string();
            if name == "mimetype" {
                continue;
            }
            if entry.is_dir() {
                let opts = zip::write::SimpleFileOptions::default();
                let _ = writer.add_directory(name, opts);
                continue;
            }
            let opts = zip::write::SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Deflated);
            writer.start_file(&name, opts).map_err(|e| e.to_string())?;
            if name == "content.xml" {
                writer
                    .write_all(sanitized_content.as_bytes())
                    .map_err(|e| e.to_string())?;
            } else {
                let mut buf = Vec::new();
                entry.read_to_end(&mut buf).map_err(|e| e.to_string())?;
                writer.write_all(&buf).map_err(|e| e.to_string())?;
            }
        }
        writer.finish().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp_path, odp_path).map_err(|e| format!("Remplacement ODP impossible : {e}"))?;
    Ok(())
}

pub fn render_office_file_to_pdf_data_url(
    path: &Path,
    include_notes: Option<bool>,
) -> Result<String, String> {
    if !path.is_file() {
        return Err("Fichier introuvable.".to_string());
    }
    let meta = fs::metadata(path).map_err(|e| e.to_string())?;
    let mtime = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let canonical = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let ext = canonical
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("dat")
        .to_ascii_lowercase();
    let cache_dir = std::env::temp_dir().join("notebook-office-pdf");
    let _ = fs::create_dir_all(&cache_dir);

    use std::hash::{Hash, Hasher};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    canonical.to_string_lossy().hash(&mut hasher);
    mtime.hash(&mut hasher);
    let doc_hash = hasher.finish();
    let notes_tag = match include_notes {
        Some(true) => "n1",
        Some(false) => "n0",
        None => "auto",
    };
    let key = format!("v7_{notes_tag}_{doc_hash:x}");
    let cached_pdf = cache_dir.join(format!("{key}.pdf"));

    static OFFICE_COM_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _com_guard = OFFICE_COM_LOCK.lock().ok();

    if !cached_pdf.is_file() {
        // Copy source to a clean temp ASCII path so Zone.Identifier / long or locked paths never block COM/LibreOffice
        let temp_src = cache_dir.join(format!("{key}_src.{ext}"));
        let work_src = if fs::copy(&canonical, &temp_src).is_ok() {
            temp_src.clone()
        } else {
            canonical.clone()
        };

        let mut converted = false;
        let mut diagnostics: Vec<String> = Vec::new();

        // 1. On Windows, prefer official Microsoft PowerPoint / Word / Excel COM automation
        //    Direct PowerShell COM enum ints avoid slow inline C# JIT compilation and export both slides + notes in one session.
        #[cfg(target_os = "windows")]
        {
            let alt_slides_pdf = cache_dir.join(format!("v7_n0_{doc_hash:x}.pdf"));
            let alt_notes_pdf = cache_dir.join(format!("v7_n1_{doc_hash:x}.pdf"));
            let src_esc = work_src.to_string_lossy().replace('\'', "''");
            let dst_esc = cached_pdf.to_string_lossy().replace('\'', "''");
            let ps_script = if matches!(ext.as_str(), "ppt" | "pptx" | "odp") {
                let (dst_slides_esc, dst_notes_esc, primary_out_type) = match include_notes {
                    Some(true) => (
                        if alt_slides_pdf.is_file() {
                            String::new()
                        } else {
                            alt_slides_pdf.to_string_lossy().replace('\'', "''")
                        },
                        dst_esc.clone(),
                        "5",
                    ),
                    Some(false) => (
                        dst_esc.clone(),
                        if alt_notes_pdf.is_file() {
                            String::new()
                        } else {
                            alt_notes_pdf.to_string_lossy().replace('\'', "''")
                        },
                        "1",
                    ),
                    None => (dst_esc.clone(), String::new(), "1"),
                };
                format!(
                    r#"$ErrorActionPreference='Stop'
$src='{src_esc}'
$dstSlides='{dst_slides_esc}'
$dstNotes='{dst_notes_esc}'
$primaryOutType={primary_out_type}
$app = $null
foreach ($prog in @('PowerPoint.Application', 'KWPP.Application')) {{
  try {{ $app = New-Object -ComObject $prog; break }} catch {{}}
}}
if ($app -eq $null) {{ throw 'Aucun moteur COM PowerPoint/WPS disponible.' }}
try {{ $app.DisplayAlerts = 1 }} catch {{}}
$hadOpen = $false
try {{ $hadOpen = ($app.Presentations.Count -gt 0) }} catch {{}}
$p = $null
try {{
  try {{
    $p = $app.Presentations.Open($src, -1, 0, 0)
  }} catch {{
    try {{ $app.WindowState = 2 }} catch {{}}
    try {{
      $pvw = $app.ProtectedViewWindows.Open($src, "", 0)
      $p = $pvw.Edit()
    }} catch {{
      $p = $app.Presentations.Open($src, -1, 0, -1)
    }}
  }}
  foreach ($sl in $p.Slides) {{
    try {{ $sl.SlideShowTransition.Hidden = 0 }} catch {{}}
  }}
  $r = $null
  try {{
    if ($p.Slides.Count -gt 0) {{
      $r = $p.PrintOptions.Ranges.Add(1, $p.Slides.Count)
    }}
  }} catch {{}}
  if ($dstSlides) {{
    if ($r -ne $null) {{
      try {{
        $p.ExportAsFixedFormat($dstSlides, 2, 1, 0, 1, 1, -1, $r, 1, "", $false, $false, $true, $true, $false)
      }} catch {{
        $p.SaveAs($dstSlides, 32)
      }}
    }} else {{
      $p.SaveAs($dstSlides, 32)
    }}
  }}
  if ($dstNotes) {{
    if ($r -ne $null) {{
      try {{
        $p.ExportAsFixedFormat($dstNotes, 2, 1, 0, 1, 5, -1, $r, 1, "", $false, $false, $true, $true, $false)
      }} catch {{
        if ($primaryOutType -eq 5 -and -not (Test-Path $dstNotes)) {{
          $p.SaveAs($dstNotes, 32)
        }}
      }}
    }} elseif ($primaryOutType -eq 5) {{
      $p.SaveAs($dstNotes, 32)
    }}
  }}
  try {{ $p.Saved = -1 }} catch {{}}
}} finally {{
  if ($p -ne $null) {{ try {{ $p.Close() }} catch {{}} }}
  if (-not $hadOpen) {{ try {{ $app.Quit() }} catch {{}} }}
}}"#
                )
            } else if matches!(ext.as_str(), "doc" | "docx" | "odt" | "rtf") {
                format!(
                    "$ErrorActionPreference='Stop'; $app=New-Object -ComObject Word.Application; $app.Visible=$false; try {{ $app.DisplayAlerts=0 }} catch {{}}; $hadOpen=($app.Documents.Count -gt 0); try {{ $d=$app.Documents.Open('{src_esc}', $false, $true); $d.ExportAsFixedFormat('{dst_esc}', 17); $d.Close($false) }} finally {{ if (-not $hadOpen) {{ $app.Quit() }} }}"
                )
            } else if matches!(ext.as_str(), "xls" | "xlsx" | "xlsm" | "xlsb" | "ods") {
                format!(
                    "$ErrorActionPreference='Stop'; $app=New-Object -ComObject Excel.Application; $app.Visible=$false; $app.DisplayAlerts=$false; try {{ $wb=$app.Workbooks.Open('{src_esc}', 0, $true); $wb.ExportAsFixedFormat(0, '{dst_esc}'); $wb.Close($false) }} finally {{ $app.Quit() }}"
                )
            } else {
                String::new()
            };
            if !ps_script.is_empty() {
                let ps1_path = cache_dir.join(format!("{key}_export.ps1"));
                let mut payload = vec![0xEFu8, 0xBB, 0xBF];
                payload.extend_from_slice(ps_script.as_bytes());
                if fs::write(&ps1_path, &payload).is_ok() {
                    use std::os::windows::process::CommandExt;
                    let out = std::process::Command::new("powershell")
                        .creation_flags(0x08000000) // CREATE_NO_WINDOW
                        .args([
                            "-NoProfile",
                            "-NonInteractive",
                            "-ExecutionPolicy",
                            "Bypass",
                            "-File",
                            &ps1_path.to_string_lossy(),
                        ])
                        .output();
                    let _ = fs::remove_file(&ps1_path);
                    match out {
                        Ok(o) if o.status.success() && cached_pdf.is_file() => {
                            converted = true;
                        }
                        Ok(o) => {
                            let err = String::from_utf8_lossy(&o.stderr).trim().to_string();
                            if !err.is_empty() {
                                diagnostics.push(format!("Office COM: {err}"));
                            } else {
                                diagnostics.push("Office COM n'a pas produit le PDF.".to_string());
                            }
                        }
                        Err(e) => {
                            diagnostics.push(format!("PowerShell COM: {e}"));
                        }
                    }
                }
            }
        }

        // 2. Fallback to Apple Keynote on macOS when present
        #[cfg(target_os = "macos")]
        if !converted && matches!(ext.as_str(), "ppt" | "pptx" | "odp") && Path::new("/Applications/Keynote.app").exists() {
            let src_esc = work_src.to_string_lossy().replace('"', "\\\"");
            let dst_esc = cached_pdf.to_string_lossy().replace('"', "\\\"");
            let osa = format!(
                "tell application \"Keynote\"\nset d to open POSIX file \"{src_esc}\"\nexport d to POSIX file \"{dst_esc}\" as PDF\nclose d saving no\nend tell"
            );
            if std::process::Command::new("osascript")
                .args(["-e", &osa])
                .output()
                .is_ok_and(|o| o.status.success())
                && cached_pdf.is_file()
            {
                converted = true;
            }
        }

        // 3. Fallback to Managed or System LibreOffice (`soffice`) across OSes
        if !converted {
            let mut soffice_candidates: Vec<PathBuf> = Vec::new();
            if let Some(managed) = crate::notes_studio::office_engine::get_managed_soffice_path() {
                soffice_candidates.push(managed);
            }
            for sys in crate::notes_studio::office_engine::find_system_soffice_candidates() {
                if !soffice_candidates.contains(&sys) {
                    soffice_candidates.push(sys);
                }
            }
            if soffice_candidates.is_empty() {
                soffice_candidates.push(PathBuf::from("soffice"));
            }

            let lo_profile = crate::notes_studio::office_engine::isolated_lo_profile_dir();
            let _ = fs::create_dir_all(&lo_profile);
            let profile_arg = format!(
                "-env:UserInstallation=file:///{}",
                lo_profile
                    .to_string_lossy()
                    .trim_start_matches('/')
                    .replace('\\', "/")
            );

            let out_stem = work_src
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("output");
            let is_impress = matches!(
                ext.as_str(),
                "ppt" | "pptx" | "odp" | "pps" | "ppsx" | "pot" | "potx"
            );
            let convert_targets: Vec<&str> = if is_impress {
                if include_notes == Some(true) {
                    vec![
                        r#"pdf:impress_pdf_Export:{"ExportNotesPages":{"type":"boolean","value":"true"},"ExportOnlyNotesPages":{"type":"boolean","value":"true"},"ExportHiddenSlides":{"type":"boolean","value":"true"}}"#,
                        r#"pdf:impress_pdf_Export:{"ExportNotesPages":{"type":"boolean","value":"true"},"ExportHiddenSlides":{"type":"boolean","value":"true"}}"#,
                        "pdf",
                    ]
                } else {
                    vec![
                        r#"pdf:impress_pdf_Export:{"ExportNotesPages":{"type":"boolean","value":"false"},"ExportHiddenSlides":{"type":"boolean","value":"true"}}"#,
                        "pdf",
                    ]
                }
            } else {
                vec!["pdf"]
            };

            'lo_candidates: for bin in soffice_candidates {
                // For Impress Notes Pages, first normalize to ODP and fix pale/yellow text on light boxes + spacing overflow
                let mut pdf_input = work_src.clone();
                let mut sanitized_odp_path: Option<PathBuf> = None;
                if is_impress && include_notes == Some(true) {
                    let odp_out_dir = cache_dir.join(format!("{key}_odp"));
                    let _ = fs::create_dir_all(&odp_out_dir);
                    let produced_odp = odp_out_dir.join(format!("{out_stem}.odp"));
                    let _ = fs::remove_file(&produced_odp);
                    let mut odp_cmd = std::process::Command::new(&bin);
                    #[cfg(target_os = "windows")]
                    {
                        use std::os::windows::process::CommandExt;
                        odp_cmd.creation_flags(0x08000000);
                    }
                    let odp_res = odp_cmd
                        .args([
                            &profile_arg,
                            "--headless",
                            "--norestore",
                            "--convert-to",
                            "odp",
                            "--outdir",
                            &odp_out_dir.to_string_lossy(),
                            &work_src.to_string_lossy(),
                        ])
                        .output();
                    if let Ok(o) = odp_res
                        && o.status.success()
                        && produced_odp.is_file()
                    {
                        let _ = sanitize_impress_odp_notes_file(&produced_odp);
                        pdf_input = produced_odp.clone();
                        sanitized_odp_path = Some(odp_out_dir);
                    }
                }

                let pdf_stem = pdf_input
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or(out_stem);
                for target_spec in &convert_targets {
                    let produced = cache_dir.join(format!("{pdf_stem}.pdf"));
                    let _ = fs::remove_file(&produced);
                    let mut cmd = std::process::Command::new(&bin);
                    #[cfg(target_os = "windows")]
                    {
                        use std::os::windows::process::CommandExt;
                        cmd.creation_flags(0x08000000);
                    }
                    let out = cmd
                        .args([
                            &profile_arg,
                            "--headless",
                            "--norestore",
                            "--convert-to",
                            target_spec,
                            "--outdir",
                            &cache_dir.to_string_lossy(),
                            &pdf_input.to_string_lossy(),
                        ])
                        .output();
                    if let Ok(o) = out {
                        if o.status.success() && produced.is_file() {
                            let _ = fs::rename(&produced, &cached_pdf);
                            converted = cached_pdf.is_file();
                            if converted {
                                if let Some(dir) = sanitized_odp_path.take() {
                                    let _ = fs::remove_dir_all(dir);
                                }
                                break 'lo_candidates;
                            }
                        } else {
                            let err = String::from_utf8_lossy(&o.stderr).trim().to_string();
                            if !err.is_empty() {
                                diagnostics.push(format!("LibreOffice: {err}"));
                            }
                        }
                    }
                }
                if let Some(dir) = sanitized_odp_path.take() {
                    let _ = fs::remove_dir_all(dir);
                }
            }
        }

        if work_src == temp_src {
            let _ = fs::remove_file(&temp_src);
        }

        if !converted {
            let detail = diagnostics
                .first()
                .map(|s| {
                    let line = s.lines().next().unwrap_or(s).trim();
                    format!(" ({line})")
                })
                .unwrap_or_default();
            return Err(format!(
                "Ni Microsoft Office (COM) ni LibreOffice n'est disponible pour le rendu PDF natif sur ce poste{detail}."
            ));
        }
    }

    let bytes = fs::read(&cached_pdf).map_err(|e| format!("Lecture PDF converti impossible : {e}"))?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:application/pdf;base64,{b64}"))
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
        "doc" => {
            let blocks = parse_doc_blocks(path)?;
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
        "rtf" => {
            let raw = fs::read(path).map_err(|e| format!("Lecture RTF impossible : {e}"))?;
            let blocks = parse_rtf_to_blocks(&decode_win1252_bytes(&raw));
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
        "odt" => {
            let blocks = parse_odt_blocks(path)?;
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
        "ppt" => {
            let slides = parse_ppt_slides(path)?;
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
        "odp" => {
            let slides = parse_odp_slides(path)?;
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
        "xls" | "xlsb" | "xlsm" => {
            let sheets = parse_xls_sheets(path, &name)?;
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
        "ods" => {
            let sheets = parse_spreadsheet_via_calamine(path)?;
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

    pub fn search_external_documents(&self, query: &str) -> Vec<ExternalDocSearchHit> {
        let q = query.trim().to_ascii_lowercase();
        if q.len() < 2 {
            return Vec::new();
        }
        let mut all_files: Vec<MountedFileItem> = Vec::new();
        let mut seen = std::collections::HashSet::new();
        let (folders, files) = {
            let guard = self.state.read();
            (guard.mounted_folders.clone(), guard.mounted_files.clone())
        };

        fn collect_node(
            node: &MountedDirNode,
            out: &mut Vec<MountedFileItem>,
            seen: &mut std::collections::HashSet<String>,
        ) {
            for f in &node.files {
                let k = f.path.to_ascii_lowercase();
                if seen.insert(k) {
                    out.push(f.clone());
                }
            }
            for d in &node.dirs {
                collect_node(d, out, seen);
            }
        }

        for folder in &folders {
            let tree = build_mounted_tree(folder);
            collect_node(&tree.root, &mut all_files, &mut seen);
        }
        for fp in &files {
            if let Some(item) = file_item_from_path(Path::new(fp)) {
                let k = item.path.to_ascii_lowercase();
                if seen.insert(k) {
                    all_files.push(item);
                }
            }
        }

        let make_excerpt = |hay: &str, needle: &str| -> String {
            let low = hay.to_ascii_lowercase();
            if let Some(idx) = low.find(needle) {
                let chars: Vec<char> = hay.chars().collect();
                let byte_to_char = hay[..idx].chars().count();
                let start = byte_to_char.saturating_sub(28);
                let end = (byte_to_char + 76).min(chars.len());
                let slice: String = chars[start..end].iter().collect();
                format!(
                    "{}{}{}",
                    if start > 0 { "…" } else { "" },
                    slice.replace(['\r', '\n'], " "),
                    if end < chars.len() { "…" } else { "" }
                )
            } else {
                hay.chars().take(90).collect::<String>().replace(['\r', '\n'], " ")
            }
        };

        let mut hits: Vec<ExternalDocSearchHit> = Vec::new();
        for item in all_files.into_iter().take(60) {
            if hits.len() >= 24 {
                break;
            }
            if item.size_bytes > 18 * 1024 * 1024 {
                continue;
            }
            if item.name.to_ascii_lowercase().contains(&q) {
                hits.push(ExternalDocSearchHit {
                    path: item.path.clone(),
                    name: item.name.clone(),
                    ext: item.ext.clone(),
                    kind: item.kind.clone(),
                    page_or_section: 1,
                    snippet: format!("Nom de fichier : {}", item.name),
                });
            }

            let p = Path::new(&item.path);
            match item.ext.to_ascii_lowercase().as_str() {
                "pdf" => {
                    if let Ok(pages) = crate::pdf_helper::extract_text_per_page(p) {
                        for (pg, txt) in pages {
                            if txt.to_ascii_lowercase().contains(&q) {
                                hits.push(ExternalDocSearchHit {
                                    path: item.path.clone(),
                                    name: item.name.clone(),
                                    ext: item.ext.clone(),
                                    kind: "pdf".into(),
                                    page_or_section: pg,
                                    snippet: make_excerpt(&txt, &q),
                                });
                                break;
                            }
                        }
                    }
                }
                "pptx" => {
                    if let Ok(slides) = parse_pptx_slides(p) {
                        for sl in slides {
                            let joined = format!("{} {} {}", sl.title, sl.paragraphs.join(" "), sl.notes);
                            if joined.to_ascii_lowercase().contains(&q) {
                                hits.push(ExternalDocSearchHit {
                                    path: item.path.clone(),
                                    name: item.name.clone(),
                                    ext: item.ext.clone(),
                                    kind: "ppt".into(),
                                    page_or_section: sl.index as u32,
                                    snippet: make_excerpt(&joined, &q),
                                });
                                break;
                            }
                        }
                    }
                }
                "docx" => {
                    if let Ok(blocks) = parse_docx_blocks(p) {
                        let joined = blocks
                            .iter()
                            .filter_map(|b| match b {
                                DocxBlock::Heading { text, .. } | DocxBlock::Paragraph { text } => Some(text.clone()),
                                DocxBlock::Table { rows } => Some(
                                    rows.iter().map(|r| r.join(" ")).collect::<Vec<_>>().join(" "),
                                ),
                                DocxBlock::Image { .. } => None,
                            })
                            .collect::<Vec<_>>()
                            .join(" ");
                        if joined.to_ascii_lowercase().contains(&q) {
                            hits.push(ExternalDocSearchHit {
                                path: item.path.clone(),
                                name: item.name.clone(),
                                ext: item.ext.clone(),
                                kind: "word".into(),
                                page_or_section: 1,
                                snippet: make_excerpt(&joined, &q),
                            });
                        }
                    }
                }
                "xlsx" | "csv" | "tsv" => {
                    let sheets_res = if item.ext.eq_ignore_ascii_case("xlsx") {
                        parse_xlsx_sheets(p)
                    } else {
                        fs::read_to_string(p).map(|raw| {
                            vec![SheetData {
                                name: item.name.clone(),
                                rows: parse_csv_rows(&raw, if item.ext.eq_ignore_ascii_case("tsv") { '\t' } else { ',' }),
                            }]
                        }).map_err(|e| e.to_string())
                    };
                    if let Ok(sheets) = sheets_res {
                        for (idx, sh) in sheets.into_iter().enumerate() {
                            let joined = sh.rows.iter().map(|r| r.join(" ")).collect::<Vec<_>>().join(" ");
                            if joined.to_ascii_lowercase().contains(&q) {
                                hits.push(ExternalDocSearchHit {
                                    path: item.path.clone(),
                                    name: item.name.clone(),
                                    ext: item.ext.clone(),
                                    kind: "excel".into(),
                                    page_or_section: (idx + 1) as u32,
                                    snippet: make_excerpt(&joined, &q),
                                });
                                break;
                            }
                        }
                    }
                }
                _ if matches!(item.kind.as_str(), "markdown" | "code" | "text") && item.size_bytes <= 512 * 1024 => {
                    if let Ok(txt) = fs::read_to_string(p)
                        && txt.to_ascii_lowercase().contains(&q)
                    {
                        hits.push(ExternalDocSearchHit {
                            path: item.path.clone(),
                            name: item.name.clone(),
                            ext: item.ext.clone(),
                            kind: item.kind.clone(),
                            page_or_section: 1,
                            snippet: make_excerpt(&txt, &q),
                        });
                    }
                }
                _ => {}
            }
        }
        hits
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExternalDocSearchHit {
    pub path: String,
    pub name: String,
    pub ext: String,
    pub kind: String,
    pub page_or_section: u32,
    pub snippet: String,
}

#[cfg(test)]
mod tests {
    use super::sanitize_impress_odp_notes_xml;

    #[test]
    fn notes_sanitizer_fixes_yellow_on_white_and_preserves_slides_and_dark_boxes() {
        let styles_xml = r##"<office:styles>
            <style:style style:name="NotesBase" style:family="paragraph">
                <style:paragraph-properties fo:line-height="120%" fo:margin-bottom="0.30cm"/>
                <style:text-properties fo:color="#ffff99" fo:font-size="12pt"/>
            </style:style>
        </office:styles>"##;

        let content_xml = r##"<office:document-content>
            <office:automatic-styles>
                <style:style style:name="gr_light" style:family="graphic">
                    <style:graphic-properties draw:fill="none" fo:padding-top="0.20cm"/>
                </style:style>
                <style:style style:name="gr_dark" style:family="graphic">
                    <style:graphic-properties draw:fill="solid" draw:fill-color="#001f4d"/>
                </style:style>
                <style:style style:name="P1" style:family="paragraph" style:parent-style-name="NotesBase"/>
                <style:style style:name="T_yellow" style:family="text">
                    <style:text-properties fo:color="#ffffcc" fo:font-size="12pt"/>
                </style:style>
                <style:style style:name="T_slide_yellow" style:family="text">
                    <style:text-properties fo:color="#ffff00" fo:font-size="24pt"/>
                </style:style>
            </office:automatic-styles>
            <office:body><office:presentation>
                <draw:page draw:name="page1">
                    <draw:frame draw:style-name="gr_dark">
                        <draw:text-box><text:p><text:span text:style-name="T_slide_yellow">Slide Title</text:span></text:p></draw:text-box>
                    </draw:frame>
                    <presentation:notes>
                        <draw:page-thumbnail draw:style-name="T_slide_yellow"/>
                        <draw:frame draw:style-name="gr_light" presentation:class="notes">
                            <draw:text-box>
                                <text:p text:style-name="P1"><text:span text:style-name="T_yellow">SQL&gt; SELECT loc FROM dept;</text:span></text:p>
                            </draw:text-box>
                        </draw:frame>
                        <draw:frame draw:style-name="gr_dark">
                            <draw:text-box>
                                <text:p text:style-name="P1"><text:span text:style-name="T_yellow">Dark Box Preserved</text:span></text:p>
                            </draw:text-box>
                        </draw:frame>
                    </presentation:notes>
                </draw:page>
            </office:presentation></office:body>
        </office:document-content>"##;

        let out = sanitize_impress_odp_notes_xml(content_xml, styles_xml);

        // Slide content & thumbnail keep T_slide_yellow untouched
        assert!(out.contains(r##"<text:span text:style-name="T_slide_yellow">Slide Title</text:span>"##));
        assert!(out.contains(r##"<draw:page-thumbnail draw:style-name="T_slide_yellow"/>"##));

        // Cloned styles exist cleanly in automatic-styles
        assert!(out.contains("nbnotes_"));
        // Light box yellow text (#ffffcc / #ffff99) rewritten to readable #111827 and font scaled ~9.8pt
        assert!(out.contains(r##"fo:color="#111827""##));
        assert!(out.contains("9.8pt"));
        // Dark box text keeps #ffffcc preserved inside its separate cloned style!
        assert!(out.contains(r##"fo:color="#ffffcc""##));
        // Paragraph line-height & margin tightened so wrapped text won't spill into boxes below
        assert!(out.contains(r##"fo:line-height="95%""##));
        assert!(out.contains(r##"fo:margin-bottom="0.02cm""##));
        assert!(out.contains(r##"fo:padding-top="0cm""##));
    }
}

//! Dossiers externes montés (PDF, Word, PowerPoint, Excel, etc.) & lecteurs natifs OOXML / PDF / CSV / Texte.

use super::{MountedDocFolder, NotesStudioStore, now_iso};
use base64::Engine;
use calamine::{Data, Reader, open_workbook_auto};
use regex::Regex;
use scraper::{Html, Selector};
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

fn parse_spreadsheet_via_calamine(path: &Path) -> Result<Vec<SheetData>, String> {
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

fn collect_ppt_pictures(comp: &mut cfb::CompoundFile<fs::File>) -> Vec<String> {
    let mut pic_bytes = Vec::new();
    let Ok(mut s) = comp
        .open_stream("Pictures")
        .or_else(|_| comp.open_stream("/Pictures"))
    else {
        return Vec::new();
    };
    if s.read_to_end(&mut pic_bytes).is_err() {
        return Vec::new();
    }
    let mut urls = Vec::new();
    let mut pos = 0usize;
    while pos + 8 <= pic_bytes.len() && urls.len() < 24 {
        let rec_ver_inst = read_u16_le(&pic_bytes, pos).unwrap_or(0);
        let rec_type = read_u16_le(&pic_bytes, pos + 2).unwrap_or(0);
        let rec_len = read_u32_le(&pic_bytes, pos + 4).unwrap_or(0) as usize;
        pos += 8;
        if rec_len == 0 || pos + rec_len > pic_bytes.len() {
            break;
        }
        let rec_inst = rec_ver_inst >> 4;
        // MS-ODRAW BLIPs: 0xF01D JPEG, 0xF01E PNG
        let mime_opt = match rec_type {
            0xF01D | 0xF02A => Some("image/jpeg"),
            0xF01E => Some("image/png"),
            _ => None,
        };
        if let Some(mime) = mime_opt {
            // Header inside BLIP: 16-byte uid (or 32-byte if two uids) + 1-byte tag
            let hdr = match rec_type {
                0xF01D | 0xF02A => {
                    if rec_inst == 0x46B || rec_inst == 0x6E3 { 33 } else { 17 }
                }
                0xF01E => {
                    if rec_inst == 0x6E1 { 33 } else { 17 }
                }
                _ => 17,
            };
            if hdr < rec_len && rec_len - hdr <= 4 * 1024 * 1024 {
                let img_slice = &pic_bytes[pos + hdr..pos + rec_len];
                let b64 = base64::engine::general_purpose::STANDARD.encode(img_slice);
                urls.push(format!("data:{mime};base64,{b64}"));
            }
        }
        pos += rec_len;
    }
    urls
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
                    if in_slide_list.is_some() {
                        cur_bucket.push(t.to_string());
                    } else if in_slide_container {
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
                    if in_slide_list.is_some() {
                        cur_bucket.push(t.to_string());
                    } else if in_slide_container {
                        cur_bucket.push(t.to_string());
                    }
                }
            }
        }
        pos += rec_len;
    }
}

fn parse_ppt_slides(path: &Path) -> Result<Vec<PptxSlideData>, String> {
    let head = fs::read(path).map_err(|e| format!("Lecture .ppt impossible : {e}"))?;
    if head.starts_with(b"PK\x03\x04") {
        if let Ok(s) = parse_pptx_slides(path) {
            return Ok(s);
        }
    }

    let mut comp = cfb::open(path).map_err(|e| format!("Conteneur OLE2 .ppt invalide : {e}"))?;
    let deck_images = collect_ppt_pictures(&mut comp);
    let mut ppt_doc = Vec::new();
    {
        let mut s = comp
            .open_stream("PowerPoint Document")
            .or_else(|_| comp.open_stream("/PowerPoint Document"))
            .map_err(|_| "Flux PowerPoint Document introuvable dans ce fichier .ppt.".to_string())?;
        s.read_to_end(&mut ppt_doc).map_err(|e| e.to_string())?;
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
}

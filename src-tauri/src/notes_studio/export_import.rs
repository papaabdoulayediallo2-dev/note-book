//! Importation (.md, .txt, .html, .textbundle) et Exportation multi-format
//! (.md, .txt, .html, .rtf, .textbundle, .docx, .pdf, .epub) hors-ligne.

use super::{
    compute_note_stats, infer_title_from_content, now_iso, CreateNoteInput, NoteRecord,
    NotesStudioStore,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use lopdf::content::{Content, Operation};
use lopdf::{Dictionary, Document, Object, Stream};
use scraper::{Html, Selector};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

pub fn markdown_to_plain_text(md: &str) -> String {
    let mut out = Vec::new();
    for line in md.lines() {
        let t = line.trim_start();
        if t.starts_with("```") || t.starts_with("~~~") || t.trim() == "===" || t.trim() == "+++" {
            continue;
        }
        let cleaned = t
            .trim_start_matches('#')
            .trim_start()
            .trim_start_matches("+++ ")
            .replace("- [ ] ", "[ ] ")
            .replace("- [x] ", "[x] ")
            .replace("- [X] ", "[x] ")
            .replace("**", "")
            .replace("__", "")
            .replace("~~", "")
            .replace("==", "")
            .replace("<u>", "")
            .replace("</u>", "")
            .replace("<sup>", "^")
            .replace("</sup>", "")
            .replace("<sub>", "_")
            .replace("</sub>", "");
        out.push(cleaned);
    }
    out.join("\n")
}

pub fn markdown_to_standalone_html(
    title: &str,
    md: &str,
    rtl: bool,
    embedded_images: &[(String, String)],
) -> String {
    super::interactive_export::build_interactive_html_with_mermaids(
        title,
        md,
        rtl,
        embedded_images,
        false,
        None,
    )
}

fn inline_md_to_html(line: &str) -> String {
    super::interactive_export::inline_md_to_html(line)
}

pub fn markdown_to_rtf(title: &str, md: &str) -> String {
    fn rtf_escape(text: &str) -> String {
        let mut out = String::new();
        for ch in text.chars() {
            match ch {
                '\\' => out.push_str("\\\\"),
                '{' => out.push_str("\\{"),
                '}' => out.push_str("\\}"),
                '\t' => out.push_str("\\tab "),
                c if (c as u32) < 128 => out.push(c),
                c => out.push_str(&format!("\\u{}?", c as i32)),
            }
        }
        out
    }

    let mut rtf = String::from(
        "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Segoe UI;}{\\f1 Consolas;}}\n\\viewkind4\\uc1\\pard\\sa160\\sl288\\slmult1\\f0\\fs22 ",
    );
    rtf.push_str(&format!("{{\\b\\fs36 {}}}\\par\n", rtf_escape(title)));
    for line in md.lines() {
        let t = line.trim_start();
        if let Some(h1) = t.strip_prefix("# ") {
            rtf.push_str(&format!("{{\\b\\fs32 {}}}\\par\n", rtf_escape(h1)));
        } else if let Some(h2) = t.strip_prefix("## ") {
            rtf.push_str(&format!("{{\\b\\fs28 {}}}\\par\n", rtf_escape(h2)));
        } else if let Some(h3) = t.strip_prefix("### ") {
            rtf.push_str(&format!("{{\\b\\fs24 {}}}\\par\n", rtf_escape(h3)));
        } else if let Some(done) = t.strip_prefix("- [x] ").or_else(|| t.strip_prefix("- [X] ")) {
            rtf.push_str(&format!("[x] {}\\par\n", rtf_escape(done)));
        } else if let Some(todo) = t.strip_prefix("- [ ] ") {
            rtf.push_str(&format!("[ ] {}\\par\n", rtf_escape(todo)));
        } else {
            rtf.push_str(&format!("{}\\par\n", rtf_escape(line)));
        }
    }
    rtf.push('}');
    rtf
}

fn write_fallback_lopdf(title: &str, md: &str, out_path: &Path) -> Result<(), String> {
    let mut doc = Document::with_version("1.5");
    let pages_id = doc.new_object_id();
    let font_id = doc.new_object_id();

    let mut font_dict = Dictionary::new();
    font_dict.set("Type", Object::Name(b"Font".to_vec()));
    font_dict.set("Subtype", Object::Name(b"Type1".to_vec()));
    font_dict.set("BaseFont", Object::Name(b"Helvetica".to_vec()));
    font_dict.set("Encoding", Object::Name(b"WinAnsiEncoding".to_vec()));
    doc.objects.insert(font_id, Object::Dictionary(font_dict));

    let plain = format!("{}\n\n{}", title, markdown_to_plain_text(md));
    let mut wrapped_lines: Vec<String> = Vec::new();
    for para in plain.lines() {
        if para.trim().is_empty() {
            wrapped_lines.push(String::new());
            continue;
        }
        let mut current = String::new();
        for word in para.split_whitespace() {
            if current.chars().count() + word.chars().count() + 1 > 88 {
                wrapped_lines.push(current);
                current = word.to_string();
            } else {
                if !current.is_empty() {
                    current.push(' ');
                }
                current.push_str(word);
            }
        }
        if !current.is_empty() {
            wrapped_lines.push(current);
        }
    }
    if wrapped_lines.is_empty() {
        wrapped_lines.push(title.to_string());
    }

    let mut page_ids = Vec::new();
    for chunk in wrapped_lines.chunks(46) {
        let mut ops = vec![
            Operation::new("BT", vec![]),
            Operation::new("Tf", vec![Object::Name(b"F1".to_vec()), Object::Real(11.0)]),
        ];
        let mut y = 785.0f32;
        for line in chunk {
            let safe_latin: Vec<u8> = line
                .chars()
                .map(|c| {
                    let code = c as u32;
                    if (32..=255).contains(&code) {
                        code as u8
                    } else {
                        b'?'
                    }
                })
                .collect();
            ops.push(Operation::new(
                "Tm",
                vec![
                    Object::Real(1.0),
                    Object::Real(0.0),
                    Object::Real(0.0),
                    Object::Real(1.0),
                    Object::Real(54.0),
                    Object::Real(y),
                ],
            ));
            ops.push(Operation::new(
                "Tj",
                vec![Object::string_literal(safe_latin)],
            ));
            y -= 15.5;
        }
        ops.push(Operation::new("ET", vec![]));

        let content_bytes = Content { operations: ops }
            .encode()
            .map_err(|e| format!("Encodage flux PDF impossible : {}", e))?;
        let content_id = doc.add_object(Stream::new(Dictionary::new(), content_bytes));

        let mut fonts = Dictionary::new();
        fonts.set("F1", Object::Reference(font_id));
        let mut resources = Dictionary::new();
        resources.set("Font", Object::Dictionary(fonts));

        let mut page = Dictionary::new();
        page.set("Type", Object::Name(b"Page".to_vec()));
        page.set("Parent", Object::Reference(pages_id));
        page.set(
            "MediaBox",
            vec![
                Object::Integer(0),
                Object::Integer(0),
                Object::Real(595.28),
                Object::Real(841.89),
            ],
        );
        page.set("Resources", Object::Dictionary(resources));
        page.set("Contents", Object::Reference(content_id));
        let pid = doc.add_object(page);
        page_ids.push(Object::Reference(pid));
    }

    let mut pages_dict = Dictionary::new();
    pages_dict.set("Type", Object::Name(b"Pages".to_vec()));
    pages_dict.set("Count", Object::Integer(page_ids.len() as i64));
    pages_dict.set("Kids", Object::Array(page_ids));
    doc.objects.insert(pages_id, Object::Dictionary(pages_dict));

    let mut catalog = Dictionary::new();
    catalog.set("Type", Object::Name(b"Catalog".to_vec()));
    catalog.set("Pages", Object::Reference(pages_id));
    let cat_id = doc.add_object(catalog);
    doc.trailer.set("Root", Object::Reference(cat_id));
    doc.save(out_path)
        .map_err(|e| format!("Sauvegarde PDF impossible : {}", e))?;
    Ok(())
}

pub fn write_epub_archive(
    id: &str,
    title: &str,
    html_body_content: &str,
    out_path: &Path,
) -> Result<(), String> {
    let f = std::fs::File::create(out_path)
        .map_err(|e| format!("Création fichier EPUB impossible : {}", e))?;
    let mut zw = ZipWriter::new(f);

    let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    // EPUB spec requires `mimetype` as first uncompressed entry
    zw.start_file("mimetype", stored).map_err(|e| e.to_string())?;
    zw.write_all(b"application/epub+zip")
        .map_err(|e| e.to_string())?;

    zw.start_file("META-INF/container.xml", deflated)
        .map_err(|e| e.to_string())?;
    zw.write_all(
        br#"<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>"#,
    )
    .map_err(|e| e.to_string())?;

    let opf = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:notebook:{id}</dc:identifier>
    <dc:title>{title}</dc:title>
    <dc:language>fr</dc:language>
    <dc:creator>Note-Book</dc:creator>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
  </spine>
</package>"#,
        id = xml_escape(id),
        title = xml_escape(title)
    );
    zw.start_file("OEBPS/content.opf", deflated)
        .map_err(|e| e.to_string())?;
    zw.write_all(opf.as_bytes()).map_err(|e| e.to_string())?;

    let nav = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Navigation</title></head>
<body>
<nav epub:type="toc"><ol><li><a href="chapter1.xhtml">{title}</a></li></ol></nav>
</body>
</html>"#,
        title = xml_escape(title)
    );
    zw.start_file("OEBPS/nav.xhtml", deflated)
        .map_err(|e| e.to_string())?;
    zw.write_all(nav.as_bytes()).map_err(|e| e.to_string())?;

    let xhtml = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8"/>
<title>{title}</title>
<style>body {{ font-family: Georgia, serif; line-height: 1.65; margin: 1.5em; }}</style>
</head>
<body>
{body}
</body>
</html>"#,
        title = xml_escape(title),
        body = html_body_content
    );
    zw.start_file("OEBPS/chapter1.xhtml", deflated)
        .map_err(|e| e.to_string())?;
    zw.write_all(xhtml.as_bytes()).map_err(|e| e.to_string())?;
    zw.finish().map_err(|e| e.to_string())?;
    Ok(())
}

impl NotesStudioStore {
    pub fn export_note_to_path(
        &self,
        note_id: &str,
        format: &str,
        output_path: &Path,
        plaintext_override: Option<String>,
        mermaid_svgs: Option<&std::collections::HashMap<String, String>>,
    ) -> Result<String, String> {
        let note = {
            let guard = self.state.read();
            guard
                .notes
                .iter()
                .find(|n| n.id == note_id)
                .cloned()
                .ok_or_else(|| "Note introuvable.".to_string())?
        };

        let content = if note.is_locked {
            plaintext_override.ok_or_else(|| {
                "Note chiffrée : déverrouillez-la avant d'exporter.".to_string()
            })?
        } else {
            plaintext_override.unwrap_or_else(|| note.content.clone())
        };

        if let Some(parent) = output_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }

        let rtl = note.direction == "rtl" || super::has_rtl_chars(&content);
        let fmt = format.trim().to_ascii_lowercase();

        match fmt.as_str() {
            "md" | "markdown" => {
                std::fs::write(output_path, &content)
                    .map_err(|e| format!("Export Markdown impossible : {}", e))?;
            }
            "txt" | "text" => {
                let txt = markdown_to_plain_text(&content);
                std::fs::write(output_path, txt)
                    .map_err(|e| format!("Export TXT impossible : {}", e))?;
            }
            "rtf" => {
                let rtf = markdown_to_rtf(&note.title, &content);
                std::fs::write(output_path, rtf)
                    .map_err(|e| format!("Export RTF impossible : {}", e))?;
            }
            "html" => {
                let imgs = self.collect_embedded_images(&note);
                let html = super::interactive_export::build_interactive_html_with_mermaids(
                    &note.title,
                    &content,
                    rtl,
                    &imgs,
                    false,
                    mermaid_svgs,
                );
                std::fs::write(output_path, html)
                    .map_err(|e| format!("Export HTML impossible : {}", e))?;
            }
            "textbundle" => {
                let f = std::fs::File::create(output_path)
                    .map_err(|e| format!("Création TextBundle impossible : {}", e))?;
                let mut zw = ZipWriter::new(f);
                let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

                let info_json = serde_json::json!({
                    "version": 2,
                    "type": "net.shinyfrog.bear",
                    "creatorIdentifier": "io.github.papaabdoulayediallo2.notebook",
                    "sourceURL": format!("notebook://note/{}", note.id),
                    "tags": note.tags,
                });
                zw.start_file("info.json", opts).map_err(|e| e.to_string())?;
                zw.write_all(serde_json::to_string_pretty(&info_json).unwrap_or_default().as_bytes())
                    .map_err(|e| e.to_string())?;

                zw.start_file("text.markdown", opts).map_err(|e| e.to_string())?;
                zw.write_all(content.as_bytes()).map_err(|e| e.to_string())?;

                for att in &note.attachments {
                    let src = self.resolve_attachment_path(&att.rel_path);
                    if src.is_file() && let Ok(bytes) = std::fs::read(&src) {
                        let entry = format!("assets/{}", att.name);
                        if zw.start_file(entry, opts).is_ok() {
                            let _ = zw.write_all(&bytes);
                        }
                    }
                }
                zw.finish().map_err(|e| e.to_string())?;
            }
            "docx" => {
                write_rich_docx_from_markdown(&note.title, &content, output_path)?;
            }
            "pdf_normal" => {
                let imgs = self.collect_embedded_images(&note);
                let html = super::interactive_export::build_interactive_html_with_mermaids(
                    &note.title,
                    &content,
                    rtl,
                    &imgs,
                    true,
                    mermaid_svgs,
                );
                if crate::pdf_helper::html_to_pdf("code", &html, false, true, output_path)
                    .is_err()
                {
                    write_fallback_lopdf(&note.title, &content, output_path)?;
                }
            }
            "pdf" | "pdf_interactive" => {
                let imgs = self.collect_embedded_images(&note);
                let html = super::interactive_export::build_interactive_html_with_mermaids(
                    &note.title,
                    &content,
                    rtl,
                    &imgs,
                    true,
                    mermaid_svgs,
                );
                if crate::pdf_helper::html_to_pdf("code", &html, false, true, output_path)
                    .is_err()
                {
                    write_fallback_lopdf(&note.title, &content, output_path)?;
                }
                super::interactive_export::enrich_pdf_with_interactivity(
                    output_path,
                    &note.title,
                    &content,
                )?;
            }
            "epub" => {
                let html_body = content
                    .lines()
                    .map(|l| format!("<p>{}</p>", inline_md_to_html(l)))
                    .collect::<Vec<_>>()
                    .join("\n");
                write_epub_archive(&note.id, &note.title, &html_body, output_path)?;
            }
            _ => {
                return Err(format!("Format d'export non pris en charge : {}", format));
            }
        }

        Ok(output_path.to_string_lossy().to_string())
    }

    fn collect_embedded_images(&self, note: &NoteRecord) -> Vec<(String, String)> {
                let mut out = Vec::new();
        for att in &note.attachments {
            if matches!(
                att.kind,
                super::NoteAttachmentKind::Image | super::NoteAttachmentKind::Sketch
            ) {
                let abs = self.resolve_attachment_path(&att.rel_path);
                if abs.is_file() && let Ok(bytes) = std::fs::read(&abs) {
                    out.push((
                        format!("{}|{}", att.id, att.name),
                        format!("data:{};base64,{}", att.mime, B64.encode(&bytes)),
                    ));
                }
            }
        }
        out
    }

    pub fn import_note_from_path(&self, src_path: &Path) -> Result<NoteRecord, String> {
        if !src_path.is_file() {
            return Err(format!("Fichier introuvable : {}", src_path.display()));
        }
        let ext = src_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let stem = src_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Note importée")
            .to_string();

        if ext == "textbundle" || ext == "zip" {
            let f = std::fs::File::open(src_path).map_err(|e| e.to_string())?;
            let mut za = ZipArchive::new(f).map_err(|e| format!("Archive invalide : {}", e))?;
            let mut md_text = String::new();
            let mut extracted_files: Vec<(String, Vec<u8>)> = Vec::new();

            for i in 0..za.len() {
                let mut file = za.by_index(i).map_err(|e| e.to_string())?;
                let name = file.name().to_string();
                if file.is_dir() {
                    continue;
                }
                if name.ends_with("text.markdown") || name.ends_with("text.txt") || name.ends_with(".md") {
                    if md_text.is_empty() {
                        let _ = file.read_to_string(&mut md_text);
                    }
                } else if name.contains("assets/") {
                    let fname = Path::new(&name)
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_else(|| "asset.bin".to_string());
                    let mut buf = Vec::new();
                    if file.read_to_end(&mut buf).is_ok() {
                        extracted_files.push((fname, buf));
                    }
                }
            }

            let created = self.create_note(CreateNoteInput {
                title: Some(infer_title_from_content(&stem, &md_text)),
                content: Some(md_text),
                ..Default::default()
            })?;

            if !extracted_files.is_empty() {
                let note_assets = self.assets_dir().join(&created.id);
                let _ = std::fs::create_dir_all(&note_assets);
                for (fname, buf) in extracted_files {
                    let tmp = note_assets.join(&fname);
                    if std::fs::write(&tmp, &buf).is_ok() {
                        let _ = self.add_attachment_from_path(&created.id, &tmp, false);
                        let _ = std::fs::remove_file(&tmp);
                    }
                }
            }
            let snap = self.snapshot();
            return snap
                .notes
                .into_iter()
                .find(|n| n.id == created.id)
                .ok_or_else(|| "Erreur lecture note importée.".to_string());
        }

        let raw = std::fs::read_to_string(src_path)
            .map_err(|e| format!("Lecture fichier impossible : {}", e))?;

        let (title, body) = if ext == "html" || ext == "htm" {
            let doc = Html::parse_document(&raw);
            let title_sel = Selector::parse("title").ok();
            let html_title = title_sel
                .and_then(|sel| doc.select(&sel).next())
                .map(|el| el.text().collect::<String>().trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or(stem);
            let body_sel = Selector::parse("body").ok();
            let text = body_sel
                .and_then(|sel| doc.select(&sel).next())
                .map(|el| el.text().collect::<Vec<_>>().join(" "))
                .unwrap_or(raw);
            (html_title, text.split_whitespace().collect::<Vec<_>>().join(" "))
        } else {
            (infer_title_from_content(&stem, &raw), raw)
        };

        let mut note = self.create_note(CreateNoteInput {
            title: Some(title),
            content: Some(body),
            ..Default::default()
        })?;
        let mut guard = self.state.write();
        let auto = guard.config.auto_extract_tags;
        if let Some(n) = guard.notes.iter_mut().find(|n| n.id == note.id) {
            compute_note_stats(n, auto);
            n.updated_at = now_iso();
            note = n.clone();
            let _ = self.persist_locked(&guard);
        }
        Ok(note)
    }

    pub fn default_export_filename(title: &str, format: &str) -> PathBuf {
        let safe: String = title
            .chars()
            .map(|c| {
                if c.is_alphanumeric() || matches!(c, ' ' | '-' | '_') {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let trimmed = safe.trim();
        let base = if trimmed.is_empty() { "note" } else { trimmed };
        let ext = match format {
            "markdown" => "md",
            "text" => "txt",
            "pdf_normal" | "pdf_interactive" => "pdf",
            other => other,
        };
        PathBuf::from(format!("{}.{}", base, ext))
    }

    /// Exports the entire workspace (store.json, Markdown copies, and all assets) into a portable ZIP archive.
    /// When `password` is non-empty, wraps the archive payload encrypted with AES-256-GCM + PBKDF2.
    pub fn backup_workspace_zip(
        &self,
        output_path: &Path,
        password: Option<&str>,
    ) -> Result<String, String> {
        let data_clone = {
            let guard = self.state.read();
            guard.clone()
        };
        if let Some(parent) = output_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        let build_inner_zip = |buf: &mut std::io::Cursor<Vec<u8>>| -> Result<(), String> {
            let mut zw = ZipWriter::new(buf);
            let json_bytes = serde_json::to_vec_pretty(&data_clone)
                .map_err(|e| format!("Sérialisation store impossible : {}", e))?;
            zw.start_file("store.json", opts).map_err(|e| e.to_string())?;
            zw.write_all(&json_bytes).map_err(|e| e.to_string())?;

            for note in &data_clone.notes {
                if note.is_trashed || note.is_locked {
                    continue;
                }
                let fname = Self::default_export_filename(&note.title, "md");
                let short_id = note.id.chars().take(6).collect::<String>();
                let stem = fname.file_stem().and_then(|s| s.to_str()).unwrap_or("note");
                let entry_name = format!("notes/{}_{}.md", stem, short_id);
                if zw.start_file(entry_name, opts).is_ok() {
                    let _ = zw.write_all(note.content.as_bytes());
                }
                for att in &note.attachments {
                    let src = self.resolve_attachment_path(&att.rel_path);
                    if src.is_file() && let Ok(bytes) = std::fs::read(&src) {
                        let asset_entry = format!("assets/{}", att.rel_path.replace('\\', "/"));
                        if zw.start_file(asset_entry, opts).is_ok() {
                            let _ = zw.write_all(&bytes);
                        }
                    }
                }
            }
            zw.finish().map_err(|e| e.to_string())?;
            Ok(())
        };

        let clean_pw = password.map(str::trim).filter(|s| !s.is_empty());
        if let Some(pw) = clean_pw {
            let mut inner_cursor = std::io::Cursor::new(Vec::<u8>::new());
            build_inner_zip(&mut inner_cursor)?;
            let inner_b64 = B64.encode(inner_cursor.into_inner());
            let (cipher_b64, nonce_b64, salt_b64) =
                super::crypto::encrypt_note_content(&inner_b64, pw)?;
            let wrapper = serde_json::json!({
                "format": "notebook-encrypted-backup-v1",
                "kdf": "PBKDF2-HMAC-SHA256-100000",
                "cipher": "AES-256-GCM",
                "salt_b64": salt_b64,
                "nonce_b64": nonce_b64,
                "cipher_b64": cipher_b64,
            });
            let f = std::fs::File::create(output_path)
                .map_err(|e| format!("Création sauvegarde ZIP impossible : {}", e))?;
            let mut outer = ZipWriter::new(f);
            outer
                .start_file("NoteBook_Encrypted_Vault.json", opts)
                .map_err(|e| e.to_string())?;
            let w_bytes = serde_json::to_vec_pretty(&wrapper).map_err(|e| e.to_string())?;
            outer.write_all(&w_bytes).map_err(|e| e.to_string())?;
            outer
                .start_file("README_ENCRYPTED.txt", opts)
                .map_err(|e| e.to_string())?;
            outer
                .write_all(b"Archive protegee par chiffrement AES-256-GCM (Note-Book).\n")
                .map_err(|e| e.to_string())?;
            outer.finish().map_err(|e| e.to_string())?;
            return Ok(output_path.to_string_lossy().to_string());
        }

        let f = std::fs::File::create(output_path)
            .map_err(|e| format!("Création sauvegarde ZIP impossible : {}", e))?;
        let mut zw = ZipWriter::new(f);
        let json_bytes = serde_json::to_vec_pretty(&data_clone)
            .map_err(|e| format!("Sérialisation store impossible : {}", e))?;
        zw.start_file("store.json", opts).map_err(|e| e.to_string())?;
        zw.write_all(&json_bytes).map_err(|e| e.to_string())?;

        for note in &data_clone.notes {
            if note.is_trashed || note.is_locked {
                continue;
            }
            let fname = Self::default_export_filename(&note.title, "md");
            let short_id = note.id.chars().take(6).collect::<String>();
            let stem = fname.file_stem().and_then(|s| s.to_str()).unwrap_or("note");
            let entry_name = format!("notes/{}_{}.md", stem, short_id);
            if zw.start_file(entry_name, opts).is_ok() {
                let _ = zw.write_all(note.content.as_bytes());
            }
            for att in &note.attachments {
                let src = self.resolve_attachment_path(&att.rel_path);
                if src.is_file() && let Ok(bytes) = std::fs::read(&src) {
                    let asset_entry = format!("assets/{}", att.rel_path.replace('\\', "/"));
                    if zw.start_file(asset_entry, opts).is_ok() {
                        let _ = zw.write_all(&bytes);
                    }
                }
            }
        }

        zw.finish().map_err(|e| e.to_string())?;
        Ok(output_path.to_string_lossy().to_string())
    }

    /// Exports all matching active notes (filtered by optional #tag) into either a static Wiki HTML site
    /// (`html_book`) with sidebar navigation, search and SVG Knowledge Graph, or a combined PDF book (`pdf_book`).
    pub fn export_wiki_book(
        &self,
        tag_filter: Option<&str>,
        format: &str,
        output_path: &Path,
        mermaid_svgs: Option<&std::collections::HashMap<String, String>>,
    ) -> Result<String, String> {
        let notes: Vec<NoteRecord> = {
            let guard = self.state.read();
            let norm_tag = tag_filter
                .map(super::normalize_tag)
                .filter(|s| !s.is_empty());
            guard
                .notes
                .iter()
                .filter(|n| !n.is_trashed && !n.is_locked)
                .filter(|n| match &norm_tag {
                    None => true,
                    Some(tf) => n
                        .tags
                        .iter()
                        .any(|t| t == tf || t.starts_with(&format!("{}/", tf))),
                })
                .cloned()
                .collect()
        };

        if notes.is_empty() {
            return Err("Aucune note déverrouillée trouvée pour cet export par lot.".to_string());
        }
        if let Some(parent) = output_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }

        let book_title = match tag_filter.map(str::trim).filter(|s| !s.is_empty()) {
            Some(t) => format!("Livre Wiki — #{}", t),
            None => "Livre Wiki Complet — Notes Pro".to_string(),
        };

        if format == "pdf_book" {
            let mut combined = format!(
                "# {}\n\n*{} note(s) exportée(s) le {}*\n\n---\n\n",
                book_title,
                notes.len(),
                now_iso()
            );
            for (idx, n) in notes.iter().enumerate() {
                combined.push_str(&format!("# {}. {}\n\n", idx + 1, n.title));
                if !n.tags.is_empty() {
                    combined.push_str(&format!(
                        "*Tags : {}*\n\n",
                        n.tags.iter().map(|t| format!("#{t}")).collect::<Vec<_>>().join(" ")
                    ));
                }
                combined.push_str(&n.content);
                combined.push_str("\n\n---\n\n");
            }
            let html = super::interactive_export::build_interactive_html_with_mermaids(
                &book_title,
                &combined,
                false,
                &[],
                true,
                mermaid_svgs,
            );
            if crate::pdf_helper::html_to_pdf("code", &html, false, true, output_path).is_err()
            {
                write_fallback_lopdf(&book_title, &combined, output_path)?;
            }
            return Ok(output_path.to_string_lossy().to_string());
        }

        // Static interactive HTML Wiki Book with sidebar, instant search, and embedded SVG Knowledge Graph
        let mut combined_md = String::new();
        for n in &notes {
            combined_md.push_str(&format!(
                "\n<section class=\"wiki-chapter\" data-chapter-id=\"{}\" data-chapter-title=\"{}\">\n\n# {}\n\n{}\n\n</section>\n",
                xml_escape(&n.id),
                xml_escape(&n.title.to_lowercase()),
                n.title,
                n.content
            ));
        }

        // Simple deterministic circular SVG Knowledge Graph of the exported notes
        let mut graph_svg = String::from(
            "<svg viewBox=\"0 0 640 280\" style=\"width:100%;max-height:260px;background:#0f172a;border-radius:12px;margin:12px 0\">",
        );
        let total = notes.len().max(1);
        let mut coords: Vec<(f64, f64)> = Vec::with_capacity(total);
        for i in 0..notes.len() {
            let angle = (i as f64 / total as f64) * std::f64::consts::TAU;
            let cx = 320.0 + angle.cos() * 210.0;
            let cy = 140.0 + angle.sin() * 95.0;
            coords.push((cx, cy));
        }
        for (i, n) in notes.iter().enumerate() {
            let low = n.content.to_lowercase();
            for (j, target) in notes.iter().enumerate() {
                if i == j {
                    continue;
                }
                let pat = format!("[[{}", target.title.trim().to_lowercase());
                if low.contains(&pat) {
                    let (x1, y1) = coords[i];
                    let (x2, y2) = coords[j];
                    graph_svg.push_str(&format!(
                        "<line x1=\"{x1:.1}\" y1=\"{y1:.1}\" x2=\"{x2:.1}\" y2=\"{y2:.1}\" stroke=\"#ef4444\" stroke-opacity=\"0.65\" stroke-width=\"1.5\"/>"
                    ));
                }
            }
        }
        for (i, n) in notes.iter().enumerate() {
            let (x, y) = coords[i];
            graph_svg.push_str(&format!(
                "<circle cx=\"{x:.1}\" cy=\"{y:.1}\" r=\"11\" fill=\"#ef4444\"/><text x=\"{x:.1}\" y=\"{:.1}\" text-anchor=\"middle\" fill=\"#e2e8f0\" font-size=\"10\">{}</text>",
                y + 22.0,
                xml_escape(&n.title.chars().take(18).collect::<String>())
            ));
        }
        graph_svg.push_str("</svg>");

        let sidebar_items = notes
            .iter()
            .map(|n| {
                format!(
                    "<a class=\"wiki-nav-link\" data-filter=\"{}\" href=\"#{}\" style=\"display:block;padding:6px 8px;border-radius:6px;text-decoration:none;color:inherit\">{}</a>",
                    xml_escape(&n.title.to_lowercase()),
                    xml_escape(&n.id),
                    xml_escape(&n.title)
                )
            })
            .collect::<Vec<_>>()
            .join("\n");

        let body_sections = notes
            .iter()
            .map(|n| {
                let inner_html = super::interactive_export::build_interactive_html_with_mermaids(
                    &n.title,
                    &n.content,
                    n.direction == "rtl",
                    &self.collect_embedded_images(n),
                    false,
                    mermaid_svgs,
                );
                let body_extract = inner_html
                    .split("<body>")
                    .nth(1)
                    .and_then(|s| s.split("</body>").next())
                    .unwrap_or(&inner_html);
                format!(
                    "<article id=\"{}\" class=\"wiki-page\" data-page-title=\"{}\" style=\"margin-bottom:36px;padding-bottom:24px;border-bottom:1px solid #e2e8f0\">{}</article>",
                    xml_escape(&n.id),
                    xml_escape(&format!("{} {}", n.title.to_lowercase(), n.tags.join(" "))),
                    body_extract
                )
            })
            .collect::<Vec<_>>()
            .join("\n");

        let full_wiki_html = format!(
            "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\"/><title>{title}</title>\
<style>body{{margin:0;font-family:Inter,Segoe UI,sans-serif;background:#f8fafc;color:#0f172a;display:flex;min-height:100vh}}\
aside{{width:280px;background:#0f172a;color:#e2e8f0;padding:16px;position:sticky;top:0;height:100vh;overflow:auto;box-sizing:border-box}}\
main{{flex:1;max-width:960px;margin:0 auto;padding:28px}}input#wsearch{{width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;margin:8px 0 12px;box-sizing:border-box}}</style>\
</head><body><aside><h2 style=\"margin:0 0 6px;font-size:15px\">{title}</h2>\
<input id=\"wsearch\" type=\"search\" placeholder=\"Filtrer les notes...\"/>\
{nav}</aside><main><h1>{title}</h1><h3>Graphe de Connaissances</h3>{graph}{pages}</main>\
<script>document.getElementById('wsearch').addEventListener('input',function(e){{var q=e.target.value.toLowerCase();\
document.querySelectorAll('.wiki-nav-link').forEach(function(a){{a.style.display=!q||a.dataset.filter.includes(q)?'block':'none';}});\
document.querySelectorAll('.wiki-page').forEach(function(p){{p.style.display=!q||p.dataset.pageTitle.includes(q)||p.innerText.toLowerCase().includes(q)?'block':'none';}});}});</script></body></html>",
            title = xml_escape(&book_title),
            nav = sidebar_items,
            graph = graph_svg,
            pages = body_sections
        );
        std::fs::write(output_path, full_wiki_html).map_err(|e| e.to_string())?;
        let _ = combined_md;
        Ok(output_path.to_string_lossy().to_string())
    }
}

fn docx_inline_runs_xml(text: &str, force_bold: bool) -> String {
    let mut out = String::new();
    let chars: Vec<char> = text.chars().collect();
    let n = chars.len();
    let mut i = 0usize;
    let mut buf = String::new();

    let flush = |buf: &mut String, out: &mut String| {
        if buf.is_empty() {
            return;
        }
        let b_xml = if force_bold { "<w:b/>" } else { "" };
        out.push_str(&format!(
            "<w:r><w:rPr>{b_xml}</w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
            xml_escape(buf)
        ));
        buf.clear();
    };

    while i < n {
        // **bold**
        if i + 1 < n && chars[i] == '*' && chars[i + 1] == '*' {
            if let Some(end) = (i + 2..n.saturating_sub(1)).find(|&k| chars[k] == '*' && chars[k + 1] == '*') {
                flush(&mut buf, &mut out);
                let inner: String = chars[i + 2..end].iter().collect();
                out.push_str(&format!(
                    "<w:r><w:rPr><w:b/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                    xml_escape(&inner)
                ));
                i = end + 2;
                continue;
            }
        }
        // ==highlight==
        if i + 1 < n && chars[i] == '=' && chars[i + 1] == '=' {
            if let Some(end) = (i + 2..n.saturating_sub(1)).find(|&k| chars[k] == '=' && chars[k + 1] == '=') {
                flush(&mut buf, &mut out);
                let inner: String = chars[i + 2..end].iter().collect();
                out.push_str(&format!(
                    "<w:r><w:rPr><w:highlight w:val=\"yellow\"/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                    xml_escape(&inner)
                ));
                i = end + 2;
                continue;
            }
        }
        // ~~strike~~
        if i + 1 < n && chars[i] == '~' && chars[i + 1] == '~' {
            if let Some(end) = (i + 2..n.saturating_sub(1)).find(|&k| chars[k] == '~' && chars[k + 1] == '~') {
                flush(&mut buf, &mut out);
                let inner: String = chars[i + 2..end].iter().collect();
                out.push_str(&format!(
                    "<w:r><w:rPr><w:strike/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                    xml_escape(&inner)
                ));
                i = end + 2;
                continue;
            }
        }
        // `code`
        if chars[i] == '`' {
            if let Some(end) = (i + 1..n).find(|&k| chars[k] == '`') {
                flush(&mut buf, &mut out);
                let inner: String = chars[i + 1..end].iter().collect();
                out.push_str(&format!(
                    "<w:r><w:rPr><w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"F1F5F9\"/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                    xml_escape(&inner)
                ));
                i = end + 1;
                continue;
            }
        }
        // *italic*
        if chars[i] == '*' && (i + 1 >= n || chars[i + 1] != '*') {
            if let Some(end) = (i + 1..n).find(|&k| chars[k] == '*') {
                flush(&mut buf, &mut out);
                let inner: String = chars[i + 1..end].iter().collect();
                out.push_str(&format!(
                    "<w:r><w:rPr><w:i/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r>",
                    xml_escape(&inner)
                ));
                i = end + 1;
                continue;
            }
        }
        buf.push(chars[i]);
        i += 1;
    }
    flush(&mut buf, &mut out);
    out
}

pub fn write_rich_docx_from_markdown(
    title: &str,
    md: &str,
    output_path: &Path,
) -> Result<(), String> {
    let mut body = String::new();
    let doc_title = if title.trim().is_empty() {
        infer_title_from_content("", md)
    } else {
        title.trim().to_string()
    };
    body.push_str(&format!(
        "<w:p><w:pPr><w:pStyle w:val=\"Title\"/></w:pPr>{}</w:p>",
        docx_inline_runs_xml(&doc_title, true)
    ));

    let lines: Vec<&str> = md.lines().collect();
    let mut med_annex_blocks: Vec<(String, Vec<String>)> = Vec::new();
    let mut med_counter = 0usize;
    let mut i = 0usize;
    while i < lines.len() {
        let raw = lines[i];
        let t = raw.trim_start();

        if t.is_empty() {
            i += 1;
            continue;
        }
        if matches!(t.trim(), "---" | "***" | "___") {
            body.push_str("<w:p><w:pPr><w:pBdr><w:bottom w:val=\"single\" w:sz=\"6\" w:space=\"4\" w:color=\"CBD5E1\"/></w:pBdr></w:pPr></w:p>");
            i += 1;
            continue;
        }

        // Fenced code / plot / variation / mermaid block
        if t.starts_with("```") || t.starts_with("~~~") {
            let fence = &t[..3];
            let lang = t[3..].trim();
            i += 1;
            let mut code_lines: Vec<&str> = Vec::new();
            while i < lines.len() && !lines[i].trim_start().starts_with(fence) {
                code_lines.push(lines[i]);
                i += 1;
            }
            if i < lines.len() {
                i += 1;
            }
            let lang_lc = lang.to_ascii_lowercase();
            if matches!(lang_lc.as_str(), "qcm" | "quiz" | "dp" | "dossier" | "occlusion") {
                med_counter += 1;
                let block_body = code_lines.join("\n");
                let (title_lbl, q_lines, corr_lines) =
                    super::interactive_export::extract_medical_export_text(&lang_lc, &block_body, med_counter);
                body.push_str(&format!(
                    "<w:p><w:pPr><w:spacing w:before=\"120\" w:after=\"60\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"EFF6FF\"/></w:pPr>{}</w:p>",
                    docx_inline_runs_xml(&title_lbl, true)
                ));
                for ql in q_lines {
                    body.push_str(&format!(
                        "<w:p><w:pPr><w:ind w:left=\"240\"/><w:spacing w:after=\"40\"/></w:pPr>{}</w:p>",
                        docx_inline_runs_xml(&ql, false)
                    ));
                }
                if !corr_lines.is_empty() {
                    med_annex_blocks.push((title_lbl, corr_lines));
                }
                continue;
            }
            if !lang.is_empty() {
                body.push_str(&format!(
                    "<w:p><w:pPr><w:spacing w:after=\"20\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"E2E8F0\"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val=\"18\"/></w:rPr><w:t>{}</w:t></w:r></w:p>",
                    xml_escape(&format!("[{}]", lang.to_uppercase()))
                ));
            }
            for cl in code_lines {
                body.push_str(&format!(
                    "<w:p><w:pPr><w:spacing w:after=\"20\" w:line=\"240\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"F1F5F9\"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii=\"Consolas\" w:hAnsi=\"Consolas\"/><w:sz w:val=\"19\"/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r></w:p>",
                    xml_escape(cl)
                ));
            }
            continue;
        }

        // Display math block $$ ... $$
        if t.starts_with("$$") {
            let tex = if t.ends_with("$$") && t.len() > 4 {
                i += 1;
                t[2..t.len() - 2].trim().to_string()
            } else {
                i += 1;
                let mut buf = Vec::new();
                while i < lines.len() && !lines[i].trim().starts_with("$$") {
                    buf.push(lines[i]);
                    i += 1;
                }
                if i < lines.len() {
                    i += 1;
                }
                buf.join(" ").trim().to_string()
            };
            body.push_str(&format!(
                "<w:p><w:pPr><w:jc w:val=\"center\"/><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"EFF6FF\"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val=\"1E3A8A\"/></w:rPr><w:t xml:space=\"preserve\">{}</w:t></w:r></w:p>",
                xml_escape(&tex)
            ));
            continue;
        }

        // GFM Markdown table
        if t.contains('|') && i + 1 < lines.len() && lines[i + 1].trim().contains("---") {
            let split_row = |row: &str| -> Vec<String> {
                row.trim()
                    .trim_start_matches('|')
                    .trim_end_matches('|')
                    .split('|')
                    .map(|c| c.trim().to_string())
                    .collect()
            };
            let hdrs = split_row(t);
            i += 2;
            body.push_str("<w:tbl><w:tblPr><w:tblW w:w=\"9000\" w:type=\"dxa\"/><w:tblBorders><w:top w:val=\"single\" w:sz=\"6\" w:color=\"94A3B8\"/><w:left w:val=\"single\" w:sz=\"6\" w:color=\"94A3B8\"/><w:bottom w:val=\"single\" w:sz=\"6\" w:color=\"94A3B8\"/><w:right w:val=\"single\" w:sz=\"6\" w:color=\"94A3B8\"/><w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/><w:insideV w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/></w:tblBorders></w:tblPr>");
            body.push_str("<w:tr>");
            for h in &hdrs {
                body.push_str(&format!(
                    "<w:tc><w:tcPr><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"E2E8F0\"/></w:tcPr><w:p>{}</w:p></w:tc>",
                    docx_inline_runs_xml(h, true)
                ));
            }
            body.push_str("</w:tr>");
            while i < lines.len() && lines[i].contains('|') && !lines[i].trim().is_empty() {
                let row_cells = split_row(lines[i]);
                body.push_str("<w:tr>");
                for col_idx in 0..hdrs.len() {
                    let cell_txt = row_cells.get(col_idx).map(String::as_str).unwrap_or("");
                    body.push_str(&format!(
                        "<w:tc><w:p>{}</w:p></w:tc>",
                        docx_inline_runs_xml(cell_txt, false)
                    ));
                }
                body.push_str("</w:tr>");
                i += 1;
            }
            body.push_str("</w:tbl>");
            continue;
        }

        // Headings H1..H3
        if let Some(rest) = t.strip_prefix("### ") {
            body.push_str(&format!(
                "<w:p><w:pPr><w:pStyle w:val=\"Heading3\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(rest.trim(), true)
            ));
            i += 1;
            continue;
        }
        if let Some(rest) = t.strip_prefix("## ") {
            body.push_str(&format!(
                "<w:p><w:pPr><w:pStyle w:val=\"Heading2\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(rest.trim(), true)
            ));
            i += 1;
            continue;
        }
        if let Some(rest) = t.strip_prefix("# ") {
            body.push_str(&format!(
                "<w:p><w:pPr><w:pStyle w:val=\"Heading1\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(rest.trim(), true)
            ));
            i += 1;
            continue;
        }

        // Blockquote / Callout
        if let Some(rest) = t.strip_prefix('>') {
            let txt = rest.trim();
            body.push_str(&format!(
                "<w:p><w:pPr><w:ind w:left=\"420\"/><w:pBdr><w:left w:val=\"single\" w:sz=\"18\" w:space=\"8\" w:color=\"3B82F6\"/></w:pBdr><w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"F8FAFC\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(txt, false)
            ));
            i += 1;
            continue;
        }

        // Checklists & Bullet lists
        if let Some(rest) = t.strip_prefix("- [x] ").or_else(|| t.strip_prefix("- [X] ")) {
            body.push_str(&format!(
                "<w:p><w:pPr><w:ind w:left=\"360\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(&format!("☑  {}", rest.trim()), false)
            ));
            i += 1;
            continue;
        }
        if let Some(rest) = t.strip_prefix("- [ ] ") {
            body.push_str(&format!(
                "<w:p><w:pPr><w:ind w:left=\"360\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(&format!("☐  {}", rest.trim()), false)
            ));
            i += 1;
            continue;
        }
        if let Some(rest) = t.strip_prefix("- ").or_else(|| t.strip_prefix("* ")) {
            body.push_str(&format!(
                "<w:p><w:pPr><w:ind w:left=\"360\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(&format!("•  {}", rest.trim()), false)
            ));
            i += 1;
            continue;
        }

        // Standard paragraph
        body.push_str(&format!(
            "<w:p>{}</w:p>",
            docx_inline_runs_xml(raw.trim(), false)
        ));
        i += 1;
    }

    if !med_annex_blocks.is_empty() {
        body.push_str("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>");
        body.push_str(&format!(
            "<w:p><w:pPr><w:pStyle w:val=\"Heading1\"/></w:pPr>{}</w:p>",
            docx_inline_runs_xml("Annexe — Corrigés détaillés", true)
        ));
        for (heading, lines_corr) in &med_annex_blocks {
            body.push_str(&format!(
                "<w:p><w:pPr><w:pStyle w:val=\"Heading3\"/></w:pPr>{}</w:p>",
                docx_inline_runs_xml(heading, true)
            ));
            for cl in lines_corr {
                body.push_str(&format!(
                    "<w:p><w:pPr><w:ind w:left=\"300\"/></w:pPr>{}</w:p>",
                    docx_inline_runs_xml(cl, false)
                ));
            }
        }
    }

    let document_xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">\
<w:body>{body}<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/><w:pgMar w:top=\"1134\" w:right=\"1134\" w:bottom=\"1134\" w:left=\"1134\"/></w:sectPr></w:body></w:document>"
    );

    let styles_xml = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">\
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\"/><w:sz w:val=\"22\"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after=\"120\" w:line=\"276\" w:lineRule=\"auto\"/></w:pPr></w:pPrDefault></w:docDefaults>\
<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/></w:style>\
<w:style w:type=\"paragraph\" w:styleId=\"Title\"><w:name w:val=\"Title\"/><w:pPr><w:spacing w:after=\"220\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"1E3A8A\"/><w:sz w:val=\"40\"/></w:rPr></w:style>\
<w:style w:type=\"paragraph\" w:styleId=\"Heading1\"><w:name w:val=\"heading 1\"/><w:pPr><w:spacing w:before=\"240\" w:after=\"100\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"0F172A\"/><w:sz w:val=\"32\"/></w:rPr></w:style>\
<w:style w:type=\"paragraph\" w:styleId=\"Heading2\"><w:name w:val=\"heading 2\"/><w:pPr><w:spacing w:before=\"180\" w:after=\"80\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"2563EB\"/><w:sz w:val=\"26\"/></w:rPr></w:style>\
<w:style w:type=\"paragraph\" w:styleId=\"Heading3\"><w:name w:val=\"heading 3\"/><w:pPr><w:spacing w:before=\"140\" w:after=\"60\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"334155\"/><w:sz w:val=\"24\"/></w:rPr></w:style>\
</w:styles>";

    let content_types = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">\
<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>\
<Default Extension=\"xml\" ContentType=\"application/xml\"/>\
<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>\
<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>\
</Types>";

    let root_rels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\
<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>\
</Relationships>";

    let doc_rels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\
<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">\
<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>\
</Relationships>";

    let file = std::fs::File::create(output_path)
        .map_err(|e| format!("Création DOCX impossible : {e}"))?;
    let mut zw = ZipWriter::new(file);
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    for (entry, content) in [
        ("[Content_Types].xml", content_types),
        ("_rels/.rels", root_rels),
        ("word/_rels/document.xml.rels", doc_rels),
        ("word/styles.xml", styles_xml),
        ("word/document.xml", document_xml.as_str()),
    ] {
        zw.start_file(entry, opts).map_err(|e| e.to_string())?;
        zw.write_all(content.as_bytes()).map_err(|e| e.to_string())?;
    }
    zw.finish().map_err(|e| e.to_string())?;
    Ok(())
}

/// Exports a compiled booklet Markdown document (`folderName` + Table of Contents + chapters)
/// into PDF (`pdf`), Word (`docx`), or standalone interactive HTML (`html`).
pub fn export_folder_booklet_from_markdown(
    title: &str,
    markdown: &str,
    format: &str,
    output_path: &Path,
    mermaid_svgs: Option<&std::collections::HashMap<String, String>>,
) -> Result<String, String> {
    if let Some(parent) = output_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let clean_title = if title.trim().is_empty() {
        "Livret Note-Book"
    } else {
        title.trim()
    };
    let fmt = format.trim().to_ascii_lowercase();
    if fmt == "docx" {
        write_rich_docx_from_markdown(clean_title, markdown, output_path)?;
        return Ok(output_path.to_string_lossy().to_string());
    }
    let html = super::interactive_export::build_interactive_html_with_mermaids(
        clean_title,
        markdown,
        false,
        &[],
        true,
        mermaid_svgs,
    );
    if fmt == "pdf" {
        if crate::pdf_helper::html_to_pdf("code", &html, false, true, output_path).is_err() {
            write_fallback_lopdf(clean_title, markdown, output_path)?;
        }
        return Ok(output_path.to_string_lossy().to_string());
    }
    std::fs::write(output_path, html.as_bytes()).map_err(|e| e.to_string())?;
    Ok(output_path.to_string_lossy().to_string())
}

#[cfg(test)]
mod tests {
    use super::write_rich_docx_from_markdown;
    use std::io::Read;

    #[test]
    fn rich_docx_export_preserves_headings_tables_tasks_and_code() {
        let tmp = std::env::temp_dir().join("notebook_test_rich_export.docx");
        let md = "# Chapitre 1\n\nTexte avec **gras** et `code`.\n\n- [x] Tâche faite\n- [ ] À faire\n\n| Col1 | Col2 |\n| --- | --- |\n| A | B |\n";
        write_rich_docx_from_markdown("Mon Cours", md, &tmp).expect("docx write");
        let f = std::fs::File::open(&tmp).expect("open docx");
        let mut zip = zip::ZipArchive::new(f).expect("valid zip");
        let mut doc_xml = String::new();
        zip.by_name("word/document.xml")
            .expect("word/document.xml")
            .read_to_string(&mut doc_xml)
            .expect("read xml");
        assert!(doc_xml.contains("Heading1"));
        assert!(doc_xml.contains("<w:tbl>"));
        assert!(doc_xml.contains("☑"));
        assert!(doc_xml.contains("<w:b/>"));
        let _ = std::fs::remove_file(&tmp);
    }
}

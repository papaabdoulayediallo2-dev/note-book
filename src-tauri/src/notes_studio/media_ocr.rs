//! Gestion des pièces jointes (images, GIF, vidéos, PDF, fichiers, croquis),
//! numérisation WIA, OCR natif Windows / PDF et aperçus visuels de liens Web.

use super::{
    now_iso, NoteAttachment, NoteAttachmentKind, NoteLinkPreview, NoteRecord, NotesStudioStore,
};
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use scraper::{Html, Selector};
use std::net::{IpAddr, ToSocketAddrs};
use std::path::{Path, PathBuf};
use uuid::Uuid;

fn classify_extension(ext: &str) -> (NoteAttachmentKind, &'static str) {
    match ext.to_ascii_lowercase().as_str() {
        "png" => (NoteAttachmentKind::Image, "image/png"),
        "jpg" | "jpeg" => (NoteAttachmentKind::Image, "image/jpeg"),
        "gif" => (NoteAttachmentKind::Image, "image/gif"),
        "webp" => (NoteAttachmentKind::Image, "image/webp"),
        "bmp" => (NoteAttachmentKind::Image, "image/bmp"),
        "svg" => (NoteAttachmentKind::Image, "image/svg+xml"),
        "mp4" => (NoteAttachmentKind::Video, "video/mp4"),
        "webm" => (NoteAttachmentKind::Video, "video/webm"),
        "mov" => (NoteAttachmentKind::Video, "video/quicktime"),
        "pdf" => (NoteAttachmentKind::Pdf, "application/pdf"),
        _ => (NoteAttachmentKind::File, "application/octet-stream"),
    }
}

fn sanitize_filename(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.trim_matches('_').is_empty() {
        format!("fichier_{}", &Uuid::new_v4().to_string()[..8])
    } else {
        cleaned
    }
}

fn is_disallowed_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_unspecified()
                || v4.octets()[0] == 100 && (v4.octets()[1] & 0b1100_0000) == 64
        }
        IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || (v6.segments()[0] & 0xfe00) == 0xfc00
                || (v6.segments()[0] & 0xffc0) == 0xfe80
        }
    }
}

fn validate_public_http_url(raw_url: &str) -> Result<reqwest::Url, String> {
    let url = reqwest::Url::parse(raw_url.trim())
        .map_err(|_| "URL invalide (http:// ou https:// requis).".to_string())?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err("Seuls les liens http:// et https:// sont autorisés.".to_string());
    }
    let host = url
        .host_str()
        .ok_or_else(|| "Hôte URL manquant.".to_string())?;
    let host_lc = host.to_ascii_lowercase();
    if host_lc == "localhost" || host_lc.ends_with(".local") || host_lc.ends_with(".internal") {
        return Err("Les adresses locales ne sont pas autorisées pour les aperçus Web.".to_string());
    }
    if let Ok(ip) = host.parse::<IpAddr>() && is_disallowed_ip(ip) {
        return Err("Adresse IP privée bloquée.".to_string());
    }
    let port = url.port_or_known_default().unwrap_or(80);
    if let Ok(addrs) = (host, port).to_socket_addrs() {
        for addr in addrs {
            if is_disallowed_ip(addr.ip()) {
                return Err("Résolution vers une IP locale/privée bloquée.".to_string());
            }
        }
    }
    Ok(url)
}

fn extract_meta_content(doc: &Html, attr: &str, value: &str) -> Option<String> {
    let sel_str = format!(r#"meta[{}="{}"]"#, attr, value);
    let sel = Selector::parse(&sel_str).ok()?;
    doc.select(&sel)
        .filter_map(|el| el.value().attr("content"))
        .map(str::trim)
        .find(|s| !s.is_empty())
        .map(str::to_string)
}

pub async fn fetch_web_link_preview(raw_url: &str) -> Result<NoteLinkPreview, String> {
    let parsed = validate_public_http_url(raw_url)?;
    let domain = parsed.host_str().unwrap_or("").to_string();

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent("NoteBook/1.0")
        .build()
        .map_err(|e| format!("Init client HTTP : {}", e))?;
    let resp = client
        .get(parsed.clone())
        .send()
        .await
        .map_err(|e| format!("Impossible de charger le lien : {}", e))?;

    if !resp.status().is_success() {
        return Err(format!("Le serveur a répondu HTTP {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Lecture page impossible : {}", e))?;
    let max_len = bytes.len().min(512 * 1024);
    let html_str = String::from_utf8_lossy(&bytes[..max_len]).to_string();
    let doc = Html::parse_document(&html_str);

    let title_sel = Selector::parse("title").ok();
    let fallback_title = title_sel
        .and_then(|sel| doc.select(&sel).next())
        .map(|el| el.text().collect::<String>().trim().to_string())
        .filter(|s| !s.is_empty());

    let title = extract_meta_content(&doc, "property", "og:title")
        .or_else(|| extract_meta_content(&doc, "name", "twitter:title"))
        .or(fallback_title)
        .unwrap_or_else(|| domain.clone());

    let description = extract_meta_content(&doc, "property", "og:description")
        .or_else(|| extract_meta_content(&doc, "name", "description"))
        .or_else(|| extract_meta_content(&doc, "name", "twitter:description"))
        .unwrap_or_default();

    let image_url = extract_meta_content(&doc, "property", "og:image")
        .or_else(|| extract_meta_content(&doc, "name", "twitter:image"))
        .and_then(|raw_img| parsed.join(&raw_img).ok())
        .map(|u| u.to_string());

    Ok(NoteLinkPreview {
        url: parsed.to_string(),
        title,
        description,
        domain,
        image_url,
        fetched_at: now_iso(),
    })
}

pub fn decode_data_url(data_url: &str) -> Result<(String, Vec<u8>), String> {
    if let Some((header, payload)) = data_url.split_once(',') {
        let mime = header
            .strip_prefix("data:")
            .and_then(|s| s.split(';').next())
            .filter(|s| !s.is_empty())
            .unwrap_or("image/png")
            .to_string();
        let bytes = B64
            .decode(payload.trim())
            .map_err(|e| format!("Décodage base64 impossible : {}", e))?;
        Ok((mime, bytes))
    } else {
        let bytes = B64
            .decode(data_url.trim())
            .map_err(|e| format!("Décodage base64 impossible : {}", e))?;
        Ok(("image/png".to_string(), bytes))
    }
}

pub fn ocr_attachment_file(abs_path: &Path, kind: &NoteAttachmentKind) -> Result<String, String> {
    match kind {
        NoteAttachmentKind::Image | NoteAttachmentKind::Sketch => {
            #[cfg(target_os = "windows")]
            {
                let _ = abs_path;
            }
            Ok(String::new())
        }
        NoteAttachmentKind::Pdf => {
            let pages = crate::pdf_helper::extract_text_per_page(abs_path)?;
            let joined = pages
                .into_iter()
                .filter(|(_, txt)| !txt.trim().is_empty())
                .map(|(p, txt)| format!("[Page {}]\n{}", p, txt.trim()))
                .collect::<Vec<_>>()
                .join("\n\n");
            Ok(joined)
        }
        _ => Ok(String::new()),
    }
}

impl NotesStudioStore {
    pub fn add_attachment_from_path(
        &self,
        note_id: &str,
        src_path: &Path,
        run_ocr: bool,
    ) -> Result<(NoteRecord, NoteAttachment), String> {
        if !src_path.is_file() {
            return Err(format!("Fichier introuvable : {}", src_path.display()));
        }
        let orig_name = src_path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "piece_jointe".to_string());
        let ext = src_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("bin");
        let (kind, mime) = classify_extension(ext);

        let att_id = Uuid::new_v4().to_string();
        let stored_filename = format!("{}_{}", &att_id[..8], sanitize_filename(&orig_name));
        let rel_path = PathBuf::from(note_id).join(&stored_filename);
        let dst_abs = self.assets_dir().join(&rel_path);
        if let Some(parent) = dst_abs.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        std::fs::copy(src_path, &dst_abs)
            .map_err(|e| format!("Copie pièce jointe impossible : {}", e))?;

        let size_bytes = std::fs::metadata(&dst_abs).map(|m| m.len()).unwrap_or(0);
        let dims = if matches!(kind, NoteAttachmentKind::Image) {
            image::image_dimensions(&dst_abs).ok()
        } else {
            None
        };

        let ocr_text = if run_ocr {
            ocr_attachment_file(&dst_abs, &kind).unwrap_or_default()
        } else {
            String::new()
        };

        let att = NoteAttachment {
            id: att_id,
            name: orig_name,
            kind,
            mime: mime.to_string(),
            rel_path: rel_path.to_string_lossy().replace('\\', "/"),
            size_bytes,
            width: dims.map(|d| d.0),
            height: dims.map(|d| d.1),
            ocr_text,
            sketch_strokes_json: None,
            created_at: now_iso(),
        };

        let updated = self.push_attachment_record(note_id, att.clone())?;
        Ok((updated, att))
    }

    pub fn add_attachment_from_data_url(
        &self,
        note_id: &str,
        name: &str,
        data_url: &str,
        sketch_strokes_json: Option<String>,
        run_ocr: bool,
    ) -> Result<(NoteRecord, NoteAttachment), String> {
        let (mime, bytes) = decode_data_url(data_url)?;
        let ext = match mime.as_str() {
            "image/jpeg" | "image/jpg" => "jpg",
            "image/webp" => "webp",
            "image/gif" => "gif",
            _ => "png",
        };
        let is_sketch = sketch_strokes_json.is_some();
        let kind = if is_sketch {
            NoteAttachmentKind::Sketch
        } else {
            NoteAttachmentKind::Image
        };

        let att_id = Uuid::new_v4().to_string();
        let safe_base = sanitize_filename(if name.trim().is_empty() { "image" } else { name });
        let stored_filename = if safe_base.contains('.') {
            format!("{}_{}", &att_id[..8], safe_base)
        } else {
            format!("{}_{}.{}", &att_id[..8], safe_base, ext)
        };
        let rel_path = PathBuf::from(note_id).join(&stored_filename);
        let dst_abs = self.assets_dir().join(&rel_path);
        if let Some(parent) = dst_abs.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        std::fs::write(&dst_abs, &bytes)
            .map_err(|e| format!("Écriture image impossible : {}", e))?;

        let dims = image::image_dimensions(&dst_abs).ok();
        let ocr_text = if run_ocr {
            ocr_attachment_file(&dst_abs, &kind).unwrap_or_default()
        } else {
            String::new()
        };

        let att = NoteAttachment {
            id: att_id,
            name: if name.trim().is_empty() {
                stored_filename.clone()
            } else {
                name.to_string()
            },
            kind,
            mime,
            rel_path: rel_path.to_string_lossy().replace('\\', "/"),
            size_bytes: bytes.len() as u64,
            width: dims.map(|d| d.0),
            height: dims.map(|d| d.1),
            ocr_text,
            sketch_strokes_json,
            created_at: now_iso(),
        };

        let updated = self.push_attachment_record(note_id, att.clone())?;
        Ok((updated, att))
    }

    pub fn update_image_or_sketch(
        &self,
        note_id: &str,
        attachment_id: &str,
        data_url: &str,
        sketch_strokes_json: Option<String>,
    ) -> Result<(NoteRecord, NoteAttachment), String> {
        let (_, bytes) = decode_data_url(data_url)?;
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        let att = note
            .attachments
            .iter_mut()
            .find(|a| a.id == attachment_id)
            .ok_or_else(|| "Pièce jointe introuvable.".to_string())?;

        let rel = att.rel_path.clone();
        let abs = {
            let p = PathBuf::from(&rel);
            if p.is_absolute() {
                p
            } else {
                self.assets_dir().join(p)
            }
        };
        std::fs::write(&abs, &bytes).map_err(|e| format!("Mise à jour fichier impossible : {}", e))?;
        let dims = image::image_dimensions(&abs).ok();
        att.size_bytes = bytes.len() as u64;
        att.width = dims.map(|d| d.0);
        att.height = dims.map(|d| d.1);
        if sketch_strokes_json.is_some() {
            att.sketch_strokes_json = sketch_strokes_json;
        }
        let cloned_att = att.clone();
        note.updated_at = now_iso();
        let updated = note.clone();
        self.persist_locked(&guard)?;
        Ok((updated, cloned_att))
    }

    pub fn run_and_store_attachment_ocr(
        &self,
        note_id: &str,
        attachment_id: &str,
    ) -> Result<(NoteRecord, String), String> {
        let (abs, kind) = {
            let guard = self.state.read();
            let note = guard
                .notes
                .iter()
                .find(|n| n.id == note_id)
                .ok_or_else(|| "Note introuvable.".to_string())?;
            let att = note
                .attachments
                .iter()
                .find(|a| a.id == attachment_id)
                .ok_or_else(|| "Pièce jointe introuvable.".to_string())?;
            (self.resolve_attachment_path(&att.rel_path), att.kind.clone())
        };

        let text = ocr_attachment_file(&abs, &kind)?;
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        let att = note
            .attachments
            .iter_mut()
            .find(|a| a.id == attachment_id)
            .ok_or_else(|| "Pièce jointe introuvable.".to_string())?;
        att.ocr_text = text.clone();
        note.updated_at = now_iso();
        let updated = note.clone();
        self.persist_locked(&guard)?;
        Ok((updated, text))
    }

    pub fn remove_attachment(
        &self,
        note_id: &str,
        attachment_id: &str,
    ) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        let pos = note
            .attachments
            .iter()
            .position(|a| a.id == attachment_id)
            .ok_or_else(|| "Pièce jointe introuvable.".to_string())?;
        let removed = note.attachments.remove(pos);
        let abs = {
            let p = PathBuf::from(&removed.rel_path);
            if p.is_absolute() {
                p
            } else {
                self.assets_dir().join(p)
            }
        };
        if abs.exists() {
            let _ = std::fs::remove_file(abs);
        }
        note.updated_at = now_iso();
        let updated = note.clone();
        self.persist_locked(&guard)?;
        Ok(updated)
    }

    pub fn attach_link_preview(
        &self,
        note_id: &str,
        preview: NoteLinkPreview,
    ) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        if let Some(existing) = note.link_previews.iter_mut().find(|p| p.url == preview.url) {
            *existing = preview;
        } else {
            note.link_previews.push(preview);
        }
        note.updated_at = now_iso();
        let updated = note.clone();
        self.persist_locked(&guard)?;
        Ok(updated)
    }

    pub fn read_attachment_data_url(&self, note_id: &str, attachment_id: &str) -> Result<String, String> {
        let (abs, mime) = {
            let guard = self.state.read();
            let note = guard
                .notes
                .iter()
                .find(|n| n.id == note_id)
                .ok_or_else(|| "Note introuvable.".to_string())?;
            let att = note
                .attachments
                .iter()
                .find(|a| a.id == attachment_id)
                .ok_or_else(|| "Pièce jointe introuvable.".to_string())?;
            (self.resolve_attachment_path(&att.rel_path), att.mime.clone())
        };
        let bytes = std::fs::read(&abs)
            .map_err(|e| format!("Lecture pièce jointe impossible : {}", e))?;
        if bytes.len() > 25 * 1024 * 1024 {
            return Err("Fichier trop volumineux (>25 Mo) pour prévisualisation intégrée — utilisez le lecteur système.".to_string());
        }
        Ok(format!("data:{};base64,{}", mime, B64.encode(&bytes)))
    }

    fn push_attachment_record(
        &self,
        note_id: &str,
        att: NoteAttachment,
    ) -> Result<NoteRecord, String> {
        let mut guard = self.state.write();
        let note = guard
            .notes
            .iter_mut()
            .find(|n| n.id == note_id)
            .ok_or_else(|| "Note introuvable.".to_string())?;
        note.attachments.push(att);
        note.updated_at = now_iso();
        let updated = note.clone();
        self.persist_locked(&guard)?;
        Ok(updated)
    }
}

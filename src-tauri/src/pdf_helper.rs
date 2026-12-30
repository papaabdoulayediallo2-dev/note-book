use lopdf::Document;
use std::io::Write;
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

pub fn extract_text_per_page(path: &Path) -> Result<Vec<(u32, String)>, String> {
    let doc = Document::load(path).map_err(|e| format!("Ouverture PDF impossible : {e}"))?;
    let pages = doc.get_pages();
    let mut out = Vec::with_capacity(pages.len());
    for &pnum in pages.keys() {
        let raw = doc.extract_text(&[pnum]).unwrap_or_default();
        let cleaned = raw.replace("\r\n", "\n").trim().to_string();
        out.push((pnum, cleaned));
    }
    Ok(out)
}

pub fn find_chromium_browser() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    let candidates: &[&str] = &[
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe",
    ];

    #[cfg(target_os = "macos")]
    let candidates: &[&str] = &[
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let candidates: &[&str] = &[
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/microsoft-edge",
        "/usr/bin/brave-browser",
    ];

    for c in candidates {
        let p = PathBuf::from(c);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

pub fn html_to_pdf(
    mode: &str,
    source: &str,
    landscape: bool,
    no_headers: bool,
    output_path: &Path,
) -> Result<(), String> {
    let browser = find_chromium_browser()
        .ok_or_else(|| "Chrome, Edge ou Chromium requis pour le rendu HTML -> PDF.".to_string())?;

    let mut temp_html: Option<PathBuf> = None;
    let target_url = match mode {
        "url" => source.trim().to_string(),
        "file" => {
            let p = PathBuf::from(source.trim());
            let abs = std::fs::canonicalize(&p).unwrap_or(p);
            let s = abs.to_string_lossy().trim_start_matches(r"\\?\").replace('\\', "/");
            format!("file:///{}", s.trim_start_matches('/'))
        }
        _ => {
            let tmp = std::env::temp_dir().join(format!("notebook_html_{}.html", uuid::Uuid::new_v4()));
            let page_css = if landscape {
                "<style>@page { size: A4 landscape; margin: 14mm; }</style>"
            } else {
                "<style>@page { size: A4 portrait; margin: 14mm; }</style>"
            };
            let full = if source.to_ascii_lowercase().contains("<html") {
                source.to_string()
            } else {
                format!(
                    "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\">{page_css}</head><body>{source}</body></html>"
                )
            };
            std::fs::write(&tmp, full).map_err(|e| format!("Écriture HTML temporaire : {e}"))?;
            let s = tmp.to_string_lossy().replace('\\', "/");
            temp_html = Some(tmp);
            format!("file:///{}", s.trim_start_matches('/'))
        }
    };

    if let Some(parent) = output_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let abs_out = if output_path.is_absolute() {
        output_path.to_path_buf()
    } else {
        std::env::current_dir().unwrap_or_default().join(output_path)
    };

    let mut cmd = std::process::Command::new(&browser);
    cmd.arg("--headless=new")
        .arg("--disable-gpu")
        .arg("--no-sandbox")
        .arg("--run-all-compositor-stages-before-draw")
        .arg(format!("--print-to-pdf={}", abs_out.to_string_lossy()));
    if no_headers {
        cmd.arg("--no-pdf-header-footer");
    }
    cmd.arg(target_url);

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("Échec exécution Chromium PDF : {e}"))?;

    if let Some(t) = temp_html {
        let _ = std::fs::remove_file(t);
    }

    if !abs_out.exists() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Conversion HTML -> PDF échouée : {}", stderr.trim()));
    }
    Ok(())
}

pub fn write_docx_from_pages(pages_text: &[(u32, String)], output_path: &Path) -> Result<u64, String> {
    if let Some(parent) = output_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let f = std::fs::File::create(output_path).map_err(|e| format!("Création DOCX impossible : {e}"))?;
    let mut zw = ZipWriter::new(f);
    let opts = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    zw.start_file("[Content_Types].xml", opts).map_err(|e| e.to_string())?;
    zw.write_all(
        br#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"#,
    )
    .map_err(|e| e.to_string())?;

    zw.start_file("_rels/.rels", opts).map_err(|e| e.to_string())?;
    zw.write_all(
        br#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/content-types">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"#,
    )
    .map_err(|e| e.to_string())?;

    zw.start_file("word/_rels/document.xml.rels", opts).map_err(|e| e.to_string())?;
    zw.write_all(br#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>"#)
        .map_err(|e| e.to_string())?;

    let mut body = String::new();
    for (idx, (_pnum, text)) in pages_text.iter().enumerate() {
        if idx > 0 {
            body.push_str("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>");
        }
        for line in text.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                body.push_str("<w:p/>");
                continue;
            }
            body.push_str(&format!(
                "<w:p><w:r><w:t xml:space=\"preserve\">{}</w:t></w:r></w:p>",
                xml_escape(trimmed)
            ));
        }
    }

    let doc_xml = format!(
        r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>{body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body>
</w:document>"#
    );

    zw.start_file("word/document.xml", opts).map_err(|e| e.to_string())?;
    zw.write_all(doc_xml.as_bytes()).map_err(|e| e.to_string())?;
    zw.finish().map_err(|e| e.to_string())?;

    Ok(std::fs::metadata(output_path).map(|m| m.len()).unwrap_or(0))
}

#[cfg(target_os = "windows")]
pub fn scan_from_wia_device() -> Result<String, String> {
    use base64::Engine as _;
    use std::os::windows::process::CommandExt;

    let tmp_jpg = std::env::temp_dir().join(format!("notebook_wia_{}.jpg", uuid::Uuid::new_v4()));
    let out_esc = tmp_jpg.to_string_lossy().replace('\'', "''");
    let ps = format!(
        r#"$ErrorActionPreference='Stop';$dlg=New-Object -ComObject WIA.CommonDialog;$img=$dlg.ShowAcquireImage();if($null -eq $img){{throw 'Scan annulé'}};$ip=New-Object -ComObject WIA.ImageProcess;$ip.Filters.Add($ip.FilterInfos.Item('Convert').FilterID);$ip.Filters.Item(1).Properties.Item('FormatID').Value='{{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}}';$ip.Filters.Item(1).Properties.Item('Quality').Value=90;$img=$ip.Apply($img);$img.SaveFile('{out_esc}')"#
    );

    let out = std::process::Command::new("powershell")
        .args(["-NoProfile", "-STA", "-WindowStyle", "Hidden", "-Command", &ps])
        .creation_flags(0x08000000)
        .output()
        .map_err(|e| format!("Scanner WIA impossible : {e}"))?;

    if !out.status.success() || !tmp_jpg.exists() {
        return Err("Aucun scanner physique détecté ou scan annulé.".to_string());
    }
    let bytes = std::fs::read(&tmp_jpg).map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(&tmp_jpg);
    Ok(format!(
        "data:image/jpeg;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(&bytes)
    ))
}

#[cfg(not(target_os = "windows"))]
pub fn scan_from_wia_device() -> Result<String, String> {
    Err("Le scanner physique WIA est pris en charge uniquement sous Windows. Utilisez l'importation photo ou la webcam.".to_string())
}

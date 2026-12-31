//! Exportation HTML interactive (avec JS embarqué) et post-traitement PDF interactif
//! (Signets /Outlines + formulaire AcroForm /Btn cases à cocher & /Tx zone de notes).

use lopdf::content::{Content, Operation};
use lopdf::{Dictionary, Document, Object, ObjectId, Stream};
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::path::Path;

pub fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;")
}

pub fn sticky_palette_html(color: &str) -> (&'static str, &'static str) {
    match color.trim().to_ascii_lowercase().as_str() {
        "green" | "menthe" | "vert" => ("#bbf7d0", "#16a34a"),
        "blue" | "bleu" => ("#bfdbfe", "#2563eb"),
        "pink" | "rose" => ("#fbcfe8", "#db2777"),
        "orange" | "peche" => ("#fed7aa", "#ea580c"),
        "purple" | "lavande" | "violet" => ("#e9d5ff", "#9333ea"),
        _ => ("#fef08a", "#ca8a04"),
    }
}

fn callout_palette(variant: &str) -> (&'static str, &'static str, &'static str) {
    match variant.trim().to_ascii_uppercase().as_str() {
        "TIP" => ("💡", "#10b981", "rgba(16,185,129,0.10)"),
        "SUCCESS" => ("✅", "#22c55e", "rgba(34,197,94,0.10)"),
        "WARNING" | "IMPORTANT" => ("⚠️", "#f59e0b", "rgba(245,158,11,0.10)"),
        "DANGER" | "CAUTION" => ("🛑", "#ef4444", "rgba(239,68,68,0.10)"),
        "QUESTION" => ("❓", "#a855f7", "rgba(168,85,247,0.10)"),
        _ => ("ℹ️", "#38bdf8", "rgba(56,189,248,0.10)"),
    }
}

fn slugify_heading(text: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in text.chars() {
        let low = ch.to_ascii_lowercase();
        if low.is_ascii_alphanumeric() {
            out.push(low);
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    out.trim_matches('-').to_string()
}

pub fn extract_headings_for_doc(md: &str) -> Vec<(usize, String, String)> {
    let mut out = Vec::new();
    let mut in_fence = false;
    for (idx, line) in md.lines().enumerate() {
        let t = line.trim_start();
        if t.starts_with("```") || t.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence {
            continue;
        }
        for (lvl, prefix) in [(1, "# "), (2, "## "), (3, "### ")] {
            if let Some(rest) = t.strip_prefix(prefix) {
                let label = rest.trim().to_string();
                let slug = slugify_heading(&label);
                let id = if slug.is_empty() {
                    format!("sec-{idx}")
                } else {
                    format!("sec-{slug}-{idx}")
                };
                out.push((lvl, label, id));
                break;
            }
        }
    }
    out
}

pub fn extract_tasks_for_doc(md: &str) -> Vec<(bool, String)> {
    let mut tasks = Vec::new();
    let mut in_fence = false;
    for line in md.lines() {
        let t = line.trim_start();
        if t.starts_with("```") || t.starts_with("~~~") {
            in_fence = !in_fence;
            continue;
        }
        if in_fence {
            continue;
        }
        if let Some(rest) = t.strip_prefix("- [x] ").or_else(|| t.strip_prefix("- [X] ")) {
            tasks.push((true, rest.trim().to_string()));
        } else if let Some(rest) = t.strip_prefix("- [ ] ") {
            tasks.push((false, rest.trim().to_string()));
        }
    }
    tasks
}

pub fn inline_md_to_html(line: &str) -> String {
    let mut math_placeholders: Vec<String> = Vec::new();
    let mut pre = line.to_string();

    // Extract display-style $$...$$ and inline $...$ BEFORE xml_escape & Markdown delimiters
    if let Ok(re_dbl_math) = Regex::new(r"\$\$([^$\n]+)\$\$") {
        pre = re_dbl_math
            .replace_all(&pre, |caps: &regex::Captures<'_>| {
                let idx = math_placeholders.len();
                let rendered = super::math_mermaid_html::render_tex_to_html(caps[1].trim());
                math_placeholders.push(format!("<span class=\"math-inline\">{rendered}</span>"));
                format!("@@CRYMATH{idx}@@")
            })
            .into_owned();
    }
    if let Ok(re_math) = Regex::new(r"\$([^$\n]+)\$") {
        pre = re_math
            .replace_all(&pre, |caps: &regex::Captures<'_>| {
                let inner = caps[1].trim();
                if inner.is_empty() {
                    return caps[0].to_string();
                }
                let idx = math_placeholders.len();
                let rendered = super::math_mermaid_html::render_tex_to_html(inner);
                math_placeholders.push(format!("<span class=\"math-inline\">{rendered}</span>"));
                format!("@@CRYMATH{idx}@@")
            })
            .into_owned();
    }

    let mut s = xml_escape(&pre);

    // [color:#hex]...[/color]
    if let Ok(re_col) = Regex::new(r"\[color:(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))\]([\s\S]*?)\[/color\]") {
        s = re_col
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                format!("<span style=\"color:{}\">{}</span>", &caps[1], &caps[2])
            })
            .into_owned();
    }

    // [badge:Label|tone]
    if let Ok(re_badge) = Regex::new(r"\[badge:([^\]|]+)(?:\|([a-zA-Z]+))?\]") {
        s = re_badge
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                let lbl = caps[1].trim();
                let tone = caps.get(2).map(|m| m.as_str().to_ascii_lowercase()).unwrap_or_default();
                let (bg, fg) = match tone.as_str() {
                    "green" => ("rgba(16,185,129,0.16)", "#059669"),
                    "amber" => ("rgba(245,158,11,0.16)", "#d97706"),
                    "red" => ("rgba(239,68,68,0.16)", "#dc2626"),
                    "blue" => ("rgba(59,130,246,0.16)", "#2563eb"),
                    "purple" => ("rgba(168,85,247,0.16)", "#7c3aed"),
                    _ => ("rgba(100,116,139,0.16)", "#475569"),
                };
                format!(
                    "<span class=\"badge\" style=\"background:{bg};color:{fg};border-color:{fg};\">{lbl}</span>"
                )
            })
            .into_owned();
    }

    // [progress:75|Label]
    if let Ok(re_prog) = Regex::new(r"\[progress:(\d{1,3})%?(?:\|([^\]]*))?\]") {
        s = re_prog
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                let pct = caps[1].parse::<u32>().unwrap_or(0).min(100);
                let lbl = caps.get(2).map(|m| m.as_str().trim()).unwrap_or("");
                format!(
                    "<span class=\"progress-pill\"><span class=\"progress-lbl\">{}</span><span class=\"progress-track\"><span class=\"progress-fill\" style=\"width:{}%\"></span></span><strong>{}%</strong></span>",
                    lbl, pct, pct
                )
            })
            .into_owned();
    }

    // [kbd:Ctrl+S]
    if let Ok(re_kbd) = Regex::new(r"\[kbd:([^\]]+)\]") {
        s = re_kbd
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                caps[1]
                    .split('+')
                    .map(|k| format!("<kbd>{}</kbd>", k.trim()))
                    .collect::<Vec<_>>()
                    .join("+")
            })
            .into_owned();
    }

    // Footnote ref [^id]
    if let Ok(re_fn) = Regex::new(r"\[\^([A-Za-z0-9_-]+)\]") {
        s = re_fn
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                let id = &caps[1];
                format!("<sup><a class=\"fn-ref\" id=\"fnref-{id}\" href=\"#fndef-{id}\">[{id}]</a></sup>")
            })
            .into_owned();
    }

    // Links [label](url)
    if let Ok(re_link) = Regex::new(r"\[([^\]]+)\]\((https?://[^)\s]+)\)") {
        s = re_link
            .replace_all(&s, |caps: &regex::Captures<'_>| {
                format!(
                    "<a href=\"{}\" target=\"_blank\" rel=\"noopener noreferrer\">{}</a>",
                    &caps[2], &caps[1]
                )
            })
            .into_owned();
    }

    for (pat, rep) in [
        ("**", ("<strong>", "</strong>")),
        ("~~", ("<s>", "</s>")),
        ("==", ("<mark>", "</mark>")),
        ("`", ("<code>", "</code>")),
    ] {
        while let Some(a) = s.find(pat) {
            let after = a + pat.len();
            if let Some(b_rel) = s[after..].find(pat) {
                let inner = &s[after..after + b_rel];
                let replaced = format!("{}{}{}", rep.0, inner, rep.1);
                s.replace_range(a..after + b_rel + pat.len(), &replaced);
            } else {
                break;
            }
        }
    }

    let mut out = s
        .replace("&lt;u&gt;", "<u>")
        .replace("&lt;/u&gt;", "</u>")
        .replace("&lt;sup&gt;", "<sup>")
        .replace("&lt;/sup&gt;", "</sup>")
        .replace("&lt;sub&gt;", "<sub>")
        .replace("&lt;/sub&gt;", "</sub>")
        .replace("&lt;kbd&gt;", "<kbd>")
        .replace("&lt;/kbd&gt;", "</kbd>");

    for (idx, html) in math_placeholders.into_iter().enumerate() {
        out = out.replace(&format!("@@CRYMATH{idx}@@"), &html);
    }
    out
}

fn render_sticky_group_html(header_colors: &[String], buf: &str, for_pdf: bool) -> String {
    let mut out = String::from("<div class=\"sticky-row\">");
    for (idx, card_raw) in buf.split("\n===\n").enumerate() {
        let mut trimmed = card_raw.trim();
        let mut col = header_colors
            .get(idx)
            .or_else(|| header_colors.first())
            .map(String::as_str)
            .unwrap_or("yellow");
        if let Some(rest) = trimmed.strip_prefix('[')
            && let Some(close) = rest.find(']')
        {
            col = rest[..close].trim();
            trimmed = rest[close + 1..].trim();
        }
        let (fill, stroke) = sticky_palette_html(col);
        let copy_btn = if for_pdf {
            String::new()
        } else {
            "<button type=\"button\" class=\"copy-btn sticky-copy\" onclick=\"copyParentCard(this)\">Copier</button>".to_string()
        };
        let rendered_text = trimmed
            .lines()
            .map(inline_md_to_html)
            .collect::<Vec<_>>()
            .join("<br/>");
        out.push_str(&format!(
            "<div class=\"sticky-card\" data-searchable=\"1\" style=\"--sticky-fill:{fill};--sticky-stroke:{stroke};\">{copy_btn}<div class=\"sticky-body\">{rendered_text}</div></div>"
        ));
    }
    out.push_str("</div>\n");
    out
}

struct ParsedMdImage {
    alt: String,
    src: String,
    width_pct: Option<u32>,
    height_px: Option<u32>,
    align: String,
    wrap: String,
    x: i32,
    y: i32,
}

fn parse_md_image_line(line: &str) -> Option<ParsedMdImage> {
    let t = line.trim();
    if !t.starts_with("![") || !t.ends_with(')') {
        return None;
    }
    let close_bracket = t.find("](")?;
    let raw_label = &t[2..close_bracket];
    let src = t[close_bracket + 2..t.len() - 1].trim();
    if src.is_empty() || src.contains(char::is_whitespace) {
        return None;
    }
    let (alt_part, opt_part) = raw_label
        .split_once('|')
        .map(|(a, o)| (a, Some(o)))
        .unwrap_or((raw_label, None));
    let mut width_pct: Option<u32> = None;
    let mut height_px: Option<u32> = None;
    let mut align = "center".to_string();
    let mut wrap = "inline".to_string();
    let mut x = 0i32;
    let mut y = 0i32;
    if let Some(opts) = opt_part {
        for kv in opts.split(';') {
            if let Some((k, v)) = kv.split_once('=') {
                let key = k.trim().to_ascii_lowercase();
                let val = v.trim().to_ascii_lowercase();
                match key.as_str() {
                    "w" => {
                        if let Ok(n) = val.parse::<f64>() {
                            width_pct = Some(n.round().clamp(15.0, 100.0) as u32);
                        }
                    }
                    "h" => {
                        if let Ok(n) = val.parse::<f64>() {
                            height_px = Some(n.round().clamp(24.0, 2400.0) as u32);
                        }
                    }
                    "align" if matches!(val.as_str(), "left" | "center" | "right") => {
                        align = val;
                    }
                    "wrap" if matches!(val.as_str(), "inline" | "float-left" | "float-right" | "free") => {
                        wrap = val;
                    }
                    "x" => {
                        if let Ok(n) = val.parse::<f64>() {
                            x = n.round() as i32;
                        }
                    }
                    "y" => {
                        if let Ok(n) = val.parse::<f64>() {
                            y = n.round() as i32;
                        }
                    }
                    _ => {}
                }
            }
        }
    }
    Some(ParsedMdImage {
        alt: alt_part.trim().to_string(),
        src: src.to_string(),
        width_pct,
        height_px,
        align,
        wrap,
        x,
        y,
    })
}

pub fn build_interactive_html(
    title: &str,
    md: &str,
    rtl: bool,
    embedded_images: &[(String, String)],
    for_pdf: bool,
) -> String {
    build_interactive_html_with_mermaids(title, md, rtl, embedded_images, for_pdf, None)
}

pub fn build_interactive_html_with_mermaids(
    title: &str,
    md: &str,
    rtl: bool,
    embedded_images: &[(String, String)],
    for_pdf: bool,
    mermaid_svgs: Option<&HashMap<String, String>>,
) -> String {
    let dir_attr = if rtl { " dir=\"rtl\"" } else { "" };
    let headings = extract_headings_for_doc(md);
    let tasks = extract_tasks_for_doc(md);
    let done_count = tasks.iter().filter(|(done, _)| *done).count();

    let mut img_by_key: HashMap<String, (String, String, String)> = HashMap::new();
    for (raw_key, data_url) in embedded_images {
        let (att_id, disp_name) = raw_key
            .split_once('|')
            .map(|(a, b)| (a.to_string(), b.to_string()))
            .unwrap_or_else(|| (raw_key.clone(), raw_key.clone()));
        img_by_key.insert(
            att_id.clone(),
            (att_id.clone(), disp_name.clone(), data_url.clone()),
        );
        img_by_key
            .entry(disp_name.clone())
            .or_insert_with(|| (att_id, disp_name, data_url.clone()));
    }
    let mut used_inline_att_ids: HashSet<String> = HashSet::new();

    let mut body = String::new();
    let lines: Vec<&str> = md.lines().collect();
    let mut i = 0usize;
    let mut heading_cursor = 0usize;
    let mut task_idx = 0usize;
    let mut open_sections = 0usize;

    let close_all_sections = |buf: &mut String, depth: &mut usize| {
        while *depth > 0 {
            buf.push_str("</div></section>\n");
            *depth -= 1;
        }
    };

    while i < lines.len() {
        let raw = lines[i];
        let t = raw.trim_start();

        if t.trim().is_empty() {
            i += 1;
            continue;
        }

        // Fenced blocks: code, mermaid, sticky, columns, timeline, kpi
        if t.starts_with("```") || t.starts_with("~~~") {
            let fence = &t[..3];
            let info = t[3..].trim();
            let mut parts = info.split_whitespace();
            let lang = parts.next().unwrap_or("").to_ascii_lowercase();
            let rest = parts.collect::<Vec<_>>();
            i += 1;
            let mut buf_lines = Vec::new();
            while i < lines.len() && !lines[i].trim_start().starts_with(fence) {
                buf_lines.push(lines[i]);
                i += 1;
            }
            if i < lines.len() {
                i += 1;
            }
            let block_body = buf_lines.join("\n");

            if lang == "mermaid" {
                let rendered_mmd = mermaid_svgs
                    .and_then(|map| map.get(block_body.trim()))
                    .map(|svg| {
                        super::math_mermaid_html::wrap_rendered_mermaid_svg(
                            &block_body,
                            svg,
                            for_pdf,
                        )
                    })
                    .unwrap_or_else(|| {
                        super::math_mermaid_html::render_mermaid_to_html(&block_body, for_pdf, i)
                    });
                body.push_str(&rendered_mmd);
            } else if matches!(lang.as_str(), "sticky" | "postit" | "post-it" | "note-postit") {
                let cols: Vec<String> = rest
                    .join(",")
                    .split(',')
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect();
                body.push_str(&render_sticky_group_html(&cols, &block_body, for_pdf));
            } else if matches!(lang.as_str(), "columns" | "colonnes" | "cols") {
                body.push_str("<div class=\"cols-grid\" data-searchable=\"1\">");
                for pane in block_body.split("\n===\n") {
                    let html_pane = pane
                        .lines()
                        .map(|l| format!("<p>{}</p>", inline_md_to_html(l)))
                        .collect::<Vec<_>>()
                        .join("");
                    body.push_str(&format!("<div class=\"col-card\">{html_pane}</div>"));
                }
                body.push_str("</div>\n");
            } else if lang == "timeline" {
                body.push_str("<div class=\"timeline\" data-searchable=\"1\">");
                for l in block_body.lines().map(str::trim).filter(|l| !l.is_empty()) {
                    let parts: Vec<&str> = l.split('|').map(str::trim).collect();
                    let date = xml_escape(parts.first().copied().unwrap_or("Étape"));
                    let ttl = xml_escape(parts.get(1).copied().unwrap_or(""));
                    let dtl = xml_escape(&parts.iter().skip(2).copied().collect::<Vec<_>>().join(" | "));
                    body.push_str(&format!(
                        "<div class=\"tl-item\"><div class=\"tl-date\">{date}</div><div class=\"tl-title\">{ttl}</div><div class=\"tl-detail\">{dtl}</div></div>"
                    ));
                }
                body.push_str("</div>\n");
            } else if lang == "kpi" {
                body.push_str("<div class=\"kpi-grid\" data-searchable=\"1\">");
                for l in block_body.lines().map(str::trim).filter(|l| !l.is_empty()) {
                    let parts: Vec<&str> = l.split('|').map(str::trim).collect();
                    let val = xml_escape(parts.first().copied().unwrap_or("0"));
                    let lbl = xml_escape(parts.get(1).copied().unwrap_or("KPI"));
                    let delta = xml_escape(parts.get(2).copied().unwrap_or(""));
                    let d_badge = if delta.is_empty() {
                        String::new()
                    } else {
                        format!("<span class=\"kpi-delta\">{delta}</span>")
                    };
                    body.push_str(&format!(
                        "<div class=\"kpi-card\"><div class=\"kpi-lbl\">{lbl}</div><div class=\"kpi-row\"><strong>{val}</strong>{d_badge}</div></div>"
                    ));
                }
                body.push_str("</div>\n");
            } else {
                let copy_btn = if for_pdf {
                    String::new()
                } else {
                    "<button type=\"button\" class=\"copy-btn\" onclick=\"copyCodeBlock(this)\">Copier</button>".to_string()
                };
                body.push_str(&format!(
                    "<div class=\"code-wrap\" data-searchable=\"1\"><div class=\"code-head\"><span>{}</span>{}</div><pre><code>{}</code></pre></div>\n",
                    xml_escape(if lang.is_empty() { "texte" } else { &lang }),
                    copy_btn,
                    xml_escape(&block_body)
                ));
            }
            continue;
        }

        // Math block $$ ... $$
        if t.starts_with("$$") {
            let tex: String;
            if t.ends_with("$$") && t.len() > 4 {
                tex = t[2..t.len() - 2].trim().to_string();
                i += 1;
            } else {
                i += 1;
                let mut ml = Vec::new();
                while i < lines.len() && !lines[i].trim().starts_with("$$") {
                    ml.push(lines[i]);
                    i += 1;
                }
                if i < lines.len() {
                    i += 1;
                }
                tex = ml.join("\n").trim().to_string();
            }
            body.push_str(&format!(
                "<div class=\"math-block\" data-searchable=\"1\">{}</div>\n",
                tex.lines()
                    .map(super::math_mermaid_html::render_tex_to_html)
                    .collect::<Vec<_>>()
                    .join("<br/>")
            ));
            continue;
        }

        // [TOC] interactive clickable links
        if t.eq_ignore_ascii_case("[TOC]") || t.eq_ignore_ascii_case("[[TOC]]") {
            body.push_str("<nav class=\"toc-box\" data-searchable=\"1\"><div class=\"toc-title\">📑 Sommaire interactif</div><ul>");
            for (lvl, label, id) in &headings {
                let indent = (lvl.saturating_sub(1)) * 16;
                body.push_str(&format!(
                    "<li style=\"margin-left:{indent}px\"><a href=\"#{id}\">{}</a></li>",
                    xml_escape(label)
                ));
            }
            body.push_str("</ul></nav>\n");
            i += 1;
            continue;
        }

        // Collapsible +++ Summary ... +++
        if let Some(rest) = t.strip_prefix("+++") {
            let summary = if rest.trim().is_empty() {
                "Détails"
            } else {
                rest.trim()
            };
            i += 1;
            let mut tg_lines = Vec::new();
            while i < lines.len() && lines[i].trim() != "+++" {
                tg_lines.push(lines[i]);
                i += 1;
            }
            if i < lines.len() {
                i += 1;
            }
            let open_attr = if for_pdf { " open" } else { "" };
            let inner = tg_lines
                .iter()
                .map(|l| format!("<p>{}</p>", inline_md_to_html(l)))
                .collect::<Vec<_>>()
                .join("\n");
            body.push_str(&format!(
                "<details class=\"toggle-card\" data-searchable=\"1\"{open_attr}><summary>{}</summary><div class=\"toggle-body\">{inner}</div></details>\n",
                xml_escape(summary)
            ));
            continue;
        }

        // Headings (collapsible in HTML + anchored for PDF/TOC)
        if t.starts_with("# ") || t.starts_with("## ") || t.starts_with("### ") {
            let (lvl, prefix) = if t.starts_with("### ") {
                (3, "### ")
            } else if t.starts_with("## ") {
                (2, "## ")
            } else {
                (1, "# ")
            };
            close_all_sections(&mut body, &mut open_sections);
            let label = t[prefix.len()..].trim();
            let id = headings
                .get(heading_cursor)
                .map(|h| h.2.clone())
                .unwrap_or_else(|| format!("sec-{i}"));
            heading_cursor += 1;
            let fold_btn = if for_pdf {
                String::new()
            } else {
                "<button type=\"button\" class=\"sec-toggle\" onclick=\"toggleSection(this)\" title=\"Plier / Déplier\">▾</button>".to_string()
            };
            body.push_str(&format!(
                "<section class=\"doc-sec\"><h{lvl} id=\"{id}\">{fold_btn}<span>{}</span></h{lvl}><div class=\"sec-body\">\n",
                inline_md_to_html(label)
            ));
            open_sections += 1;
            i += 1;
            continue;
        }

        // GFM Table
        if t.contains('|') && i + 1 < lines.len() && lines[i + 1].trim().contains("---") {
            let split_row = |r: &str| -> Vec<String> {
                r.trim()
                    .trim_start_matches('|')
                    .trim_end_matches('|')
                    .split('|')
                    .map(|c| inline_md_to_html(c.trim()))
                    .collect()
            };
            let hdrs = split_row(t);
            i += 2;
            body.push_str("<div class=\"table-wrap\" data-searchable=\"1\"><table><thead><tr>");
            for h in hdrs {
                body.push_str(&format!("<th>{h}</th>"));
            }
            body.push_str("</tr></thead><tbody>");
            while i < lines.len() && lines[i].contains('|') && !lines[i].trim().is_empty() {
                body.push_str("<tr>");
                for cell in split_row(lines[i]) {
                    body.push_str(&format!("<td>{cell}</td>"));
                }
                body.push_str("</tr>");
                i += 1;
            }
            body.push_str("</tbody></table></div>\n");
            continue;
        }

        // Blockquotes & Callouts
        if t.starts_with('>') {
            let mut q_lines = Vec::new();
            while i < lines.len() && lines[i].trim_start().starts_with('>') {
                let cleaned = lines[i].trim_start().trim_start_matches('>').trim_start();
                q_lines.push(cleaned);
                i += 1;
            }
            let first = q_lines.first().copied().unwrap_or("").trim();
            if first.starts_with("[!")
                && let Some(close) = first.find(']')
            {
                let variant = &first[2..close];
                let custom_title = first[close + 1..].trim();
                let header = if custom_title.is_empty() {
                    variant.to_string()
                } else {
                    custom_title.to_string()
                };
                let (icon, color, bg) = callout_palette(variant);
                let rest_html = q_lines
                    .iter()
                    .skip(1)
                    .map(|l| format!("<div>{}</div>", inline_md_to_html(l)))
                    .collect::<Vec<_>>()
                    .join("");
                body.push_str(&format!(
                    "<div class=\"callout\" data-searchable=\"1\" style=\"border-left-color:{color};background:{bg};\"><div class=\"callout-title\" style=\"color:{color};\">{icon} {}</div><div>{rest_html}</div></div>\n",
                    xml_escape(&header)
                ));
            } else {
                let inner = q_lines
                    .iter()
                    .map(|l| format!("<div>{}</div>", inline_md_to_html(l)))
                    .collect::<Vec<_>>()
                    .join("");
                body.push_str(&format!("<blockquote data-searchable=\"1\">{inner}</blockquote>\n"));
            }
            continue;
        }

        // Lists & Checklists
        if t.starts_with("- [x] ") || t.starts_with("- [X] ") || t.starts_with("- [ ] ") || t.starts_with("- ") || t.starts_with("* ") {
            body.push_str("<ul class=\"checklist\" data-searchable=\"1\">\n");
            while i < lines.len() {
                let lt = lines[i].trim_start();
                if let Some(rest) = lt.strip_prefix("- [x] ").or_else(|| lt.strip_prefix("- [X] ")) {
                    body.push_str(&format!(
                        "<li class=\"task-item done\"><label><input type=\"checkbox\" checked data-task-idx=\"{task_idx}\" onchange=\"onTaskToggle(this)\" /><span>{}</span></label></li>\n",
                        inline_md_to_html(rest)
                    ));
                    task_idx += 1;
                } else if let Some(rest) = lt.strip_prefix("- [ ] ") {
                    body.push_str(&format!(
                        "<li class=\"task-item\"><label><input type=\"checkbox\" data-task-idx=\"{task_idx}\" onchange=\"onTaskToggle(this)\" /><span>{}</span></label></li>\n",
                        inline_md_to_html(rest)
                    ));
                    task_idx += 1;
                } else if let Some(rest) = lt.strip_prefix("- ").or_else(|| lt.strip_prefix("* ")) {
                    body.push_str(&format!("<li>{}</li>\n", inline_md_to_html(rest)));
                } else {
                    break;
                }
                i += 1;
            }
            body.push_str("</ul>\n");
            continue;
        }

        // Footnote definition [^id]: ...
        if t.starts_with("[^")
            && let Some(pos) = t.find("]:")
        {
            let fid = &t[2..pos];
            let ftext = t[pos + 2..].trim();
            body.push_str(&format!(
                "<div class=\"fn-def\" id=\"fndef-{}\" data-searchable=\"1\"><strong>[^{}]</strong> {} <a href=\"#fnref-{}\">↩</a></div>\n",
                xml_escape(fid),
                xml_escape(fid),
                inline_md_to_html(ftext),
                xml_escape(fid)
            ));
            i += 1;
            continue;
        }

        if t == "---" || t == "***" || t == "___" {
            body.push_str("<hr/>\n");
            i += 1;
            continue;
        }

        // Inline image ![alt|w=..;h=..;align=..;wrap=..;x=..;y=..](src)
        if let Some(img) = parse_md_image_line(t) {
            let resolved_src = if let Some(att_key) = img.src.strip_prefix("attachment:") {
                if let Some((aid, _dname, data_url)) = img_by_key.get(att_key) {
                    used_inline_att_ids.insert(aid.clone());
                    Some(data_url.clone())
                } else {
                    None
                }
            } else if img.src.starts_with("https://")
                || img.src.starts_with("http://")
                || img.src.starts_with("data:image/")
            {
                Some(img.src.clone())
            } else {
                None
            };

            let w_pct = img.width_pct.unwrap_or(65).clamp(15, 100);
            let mut fig_style = format!("width:{w_pct}%;max-width:100%;");
            match img.wrap.as_str() {
                "float-left" => fig_style.push_str("float:left;margin:4px 16px 12px 0;"),
                "float-right" => fig_style.push_str("float:right;margin:4px 0 12px 16px;"),
                "free" if !for_pdf => fig_style.push_str(&format!(
                    "position:relative;z-index:10;transform:translate({}px,{}px);margin:10px auto;",
                    img.x, img.y
                )),
                _ => match img.align.as_str() {
                    "left" => fig_style.push_str("margin:10px auto 10px 0;"),
                    "right" => fig_style.push_str("margin:10px 0 10px auto;"),
                    _ => fig_style.push_str("margin:10px auto;"),
                },
            }

            if let Some(src_url) = resolved_src {
                let h_css = match img.height_px {
                    Some(h_px) => format!("height:{h_px}px;max-height:230mm;object-fit:fill;"),
                    None => "height:auto;max-height:235mm;object-fit:contain;".to_string(),
                };
                let alt_esc = xml_escape(&img.alt);
                body.push_str(&format!(
                    "<figure class=\"note-img-fig\" data-searchable=\"1\" style=\"{fig_style}\"><img src=\"{src_url}\" alt=\"{alt_esc}\" style=\"width:100%;{h_css}display:block;border-radius:8px;\" /></figure>\n"
                ));
            } else {
                body.push_str(&format!(
                    "<p data-searchable=\"1\"><em>🖼 {}</em></p>\n",
                    xml_escape(&img.alt)
                ));
            }
            i += 1;
            continue;
        }

        body.push_str(&format!("<p data-searchable=\"1\">{}</p>\n", inline_md_to_html(raw)));
        i += 1;
    }

    close_all_sections(&mut body, &mut open_sections);

    let remaining_images: Vec<(&str, &str)> = embedded_images
        .iter()
        .filter_map(|(raw_key, data_url)| {
            let (att_id, disp_name) = raw_key
                .split_once('|')
                .unwrap_or((raw_key.as_str(), raw_key.as_str()));
            if used_inline_att_ids.contains(att_id) {
                None
            } else {
                Some((disp_name, data_url.as_str()))
            }
        })
        .collect();

    if !remaining_images.is_empty() {
        body.push_str("<section class=\"attachments\" style=\"clear:both;\"><h2>Pièces jointes</h2>\n");
        for (name, data_url) in remaining_images {
            body.push_str(&format!(
                "<figure class=\"note-img-fig\" style=\"width:65%;max-width:100%;margin:10px auto;\"><img src=\"{}\" alt=\"{}\" style=\"width:100%;height:auto;max-height:230mm;object-fit:contain;display:block;border-radius:8px;\" /><figcaption>{}</figcaption></figure>\n",
                data_url,
                xml_escape(name),
                xml_escape(name)
            ));
        }
        body.push_str("</section>\n");
    }

    let toolbar_html = if for_pdf {
        String::new()
    } else {
        let task_pill = if tasks.is_empty() {
            String::new()
        } else {
            format!(
                "<span class=\"tb-pill\" id=\"taskCounter\">☑ {done_count} / {} tâches</span>",
                tasks.len()
            )
        };
        format!(
            r#"<div class="interactive-toolbar no-print">
  <div class="tb-left">
    <strong class="tb-title">{title_esc}</strong>
    {task_pill}
  </div>
  <div class="tb-right">
    <input id="docSearch" type="search" placeholder="🔍 Rechercher dans la note..." oninput="filterDoc(this.value)" />
    <span id="searchCount" class="tb-count"></span>
    <button type="button" onclick="toggleAllSections(true)">Déplier tout</button>
    <button type="button" onclick="toggleAllSections(false)">Plier tout</button>
    <button type="button" onclick="cycleTheme()">Thème</button>
    <button type="button" class="tb-primary" onclick="window.print()">Imprimer / PDF</button>
  </div>
</div>"#,
            title_esc = xml_escape(title)
        )
    };

    let script_html = if for_pdf {
        String::new()
    } else {
        format!(
            r#"<script>
const STORE_KEY = 'notebook_note_html_' + encodeURIComponent({title_json});
function loadState() {{ try {{ return JSON.parse(localStorage.getItem(STORE_KEY) || '{{}}'); }} catch {{ return {{}}; }} }}
function saveState(st) {{ try {{ localStorage.setItem(STORE_KEY, JSON.stringify(st)); }} catch {{}} }}
function updateTaskCounter() {{
  const cbs = Array.from(document.querySelectorAll('input[data-task-idx]'));
  const el = document.getElementById('taskCounter');
  if (!el || cbs.length === 0) return;
  const done = cbs.filter(c => c.checked).length;
  el.textContent = '☑ ' + done + ' / ' + cbs.length + ' tâches';
}}
function onTaskToggle(cb) {{
  const li = cb.closest('li');
  if (li) li.classList.toggle('done', cb.checked);
  const st = loadState();
  st.tasks = st.tasks || {{}};
  st.tasks[cb.dataset.taskIdx] = cb.checked;
  saveState(st);
  updateTaskCounter();
}}
function toggleSection(btn) {{
  const sec = btn.closest('.doc-sec');
  if (!sec) return;
  const body = sec.querySelector('.sec-body');
  if (!body) return;
  const collapsed = body.style.display === 'none';
  body.style.display = collapsed ? '' : 'none';
  btn.textContent = collapsed ? '▾' : '▸';
}}
function toggleAllSections(expand) {{
  document.querySelectorAll('.doc-sec .sec-body').forEach(b => b.style.display = expand ? '' : 'none');
  document.querySelectorAll('.sec-toggle').forEach(b => b.textContent = expand ? '▾' : '▸');
  document.querySelectorAll('details.toggle-card').forEach(d => {{ if (expand) d.setAttribute('open', ''); else d.removeAttribute('open'); }});
}}
function copyText(txt, btn) {{
  navigator.clipboard?.writeText(txt).then(() => {{
    const prev = btn.textContent;
    btn.textContent = 'Copié ✓';
    setTimeout(() => btn.textContent = prev, 1200);
  }}).catch(() => {{}});
}}
function copyCodeBlock(btn) {{
  const code = btn.closest('.code-wrap')?.querySelector('pre')?.innerText || '';
  copyText(code, btn);
}}
function copyParentCard(btn) {{
  const body = btn.closest('.sticky-card')?.querySelector('.sticky-body')?.innerText || '';
  copyText(body, btn);
}}
function toggleMermaidSource(btn) {{
  const wrap = btn.closest('.mermaid-wrap');
  if (!wrap) return;
  const stage = wrap.querySelector('.mermaid-stage');
  const src = wrap.querySelector('.mermaid-src');
  if (!stage || !src) return;
  const showingSrc = src.style.display !== 'none';
  src.style.display = showingSrc ? 'none' : 'block';
  stage.style.display = showingSrc ? 'block' : 'none';
  btn.textContent = showingSrc ? 'Source' : 'Diagramme';
}}
function filterDoc(q) {{
  const needle = (q || '').trim().toLowerCase();
  let hits = 0;
  document.querySelectorAll('[data-searchable="1"]').forEach(el => {{
    if (!needle) {{ el.style.opacity = ''; el.style.outline = ''; return; }}
    const match = (el.innerText || '').toLowerCase().includes(needle);
    el.style.opacity = match ? '1' : '0.28';
    el.style.outline = match ? '2px solid var(--accent)' : '';
    if (match) hits += 1;
  }});
  const cnt = document.getElementById('searchCount');
  if (cnt) cnt.textContent = needle ? hits + ' bloc(s)' : '';
}}
const THEMES = ['light', 'sepia', 'dark'];
function cycleTheme() {{
  const cur = document.documentElement.dataset.theme || 'light';
  const nxt = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
  document.documentElement.dataset.theme = nxt;
  const st = loadState(); st.theme = nxt; saveState(st);
}}
(function boot() {{
  const st = loadState();
  if (st.theme) document.documentElement.dataset.theme = st.theme;
  if (st.tasks) {{
    document.querySelectorAll('input[data-task-idx]').forEach(cb => {{
      if (typeof st.tasks[cb.dataset.taskIdx] === 'boolean') {{
        cb.checked = st.tasks[cb.dataset.taskIdx];
        const li = cb.closest('li');
        if (li) li.classList.toggle('done', cb.checked);
      }}
    }});
    updateTaskCounter();
  }}
}})();
</script>"#,
            title_json = serde_json::to_string(title).unwrap_or_else(|_| "\"note\"".to_string())
        )
    };

    format!(
        r#"<!DOCTYPE html>
<html lang="fr" data-theme="light"{dir_attr}>
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{title_esc}</title>
<style>
  :root, html[data-theme="light"] {{ --bg: #ffffff; --card: #f8fafc; --border: #e2e8f0; --text: #1f2328; --muted: #64748b; --accent: #dc2626; }}
  html[data-theme="sepia"] {{ --bg: #f4efe6; --card: #faf6ee; --border: #ded3bf; --text: #3b2f24; --muted: #7a6958; --accent: #b45309; }}
  html[data-theme="dark"] {{ --bg: #16171b; --card: #1e2026; --border: #2a2d35; --text: #e8eaed; --muted: #9499a6; --accent: #ef4444; }}
  * {{ box-sizing: border-box; }}
  body {{ font-family: 'Segoe UI', Inter, system-ui, sans-serif; margin: 0; background: var(--bg); color: var(--text); line-height: 1.65; }}
  main {{ max-width: 860px; margin: 28px auto 64px; padding: 0 24px; }}
  .interactive-toolbar {{ position: sticky; top: 0; z-index: 30; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 20px; background: var(--card); border-bottom: 1px solid var(--border); }}
  .tb-left, .tb-right {{ display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }}
  .tb-pill {{ font-size: 12px; font-weight: 700; padding: 2px 10px; border-radius: 999px; background: rgba(220,38,38,0.12); color: var(--accent); }}
  .interactive-toolbar input {{ padding: 5px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 12px; }}
  .interactive-toolbar button {{ padding: 5px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 12px; cursor: pointer; font-weight: 600; }}
  .interactive-toolbar button.tb-primary {{ background: var(--accent); color: #fff; border-color: var(--accent); }}
  h1, h2, h3 {{ margin-top: 1.3em; display: flex; align-items: center; gap: 8px; }}
  h1 {{ border-bottom: 2px solid var(--accent); padding-bottom: 6px; }}
  .sec-toggle {{ background: transparent; border: 1px solid var(--border); color: var(--accent); border-radius: 6px; width: 22px; height: 22px; cursor: pointer; font-size: 12px; }}
  .toc-box {{ background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; margin: 14px 0; }}
  .toc-title {{ font-weight: 700; font-size: 13px; color: var(--accent); margin-bottom: 6px; }}
  .toc-box ul {{ list-style: none; padding: 0; margin: 0; }}
  .toc-box a {{ color: var(--text); text-decoration: none; font-size: 13px; }}
  .toc-box a:hover {{ text-decoration: underline; color: var(--accent); }}
  code {{ background: var(--card); border: 1px solid var(--border); padding: 1px 6px; border-radius: 4px; font-family: Consolas, monospace; font-size: 0.9em; }}
  .code-wrap {{ border-radius: 10px; overflow: hidden; border: 1px solid var(--border); margin: 12px 0; background: #0f172a; color: #e2e8f0; }}
  .code-head {{ display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; font-size: 11px; text-transform: uppercase; background: rgba(255,255,255,0.06); color: #94a3b8; }}
  .copy-btn {{ border: 1px solid rgba(148,163,184,0.35); background: transparent; color: inherit; border-radius: 6px; padding: 2px 8px; font-size: 11px; cursor: pointer; }}
  pre {{ margin: 0; padding: 12px 14px; overflow-x: auto; }}
  pre code {{ border: none; background: none; color: inherit; padding: 0; }}
  blockquote {{ border-left: 4px solid var(--accent); margin: 12px 0; padding: 8px 14px; color: var(--muted); background: var(--card); border-radius: 0 8px 8px 0; }}
  .callout {{ border-left: 4px solid var(--accent); border-radius: 10px; padding: 12px 14px; margin: 12px 0; }}
  .callout-title {{ font-weight: 700; margin-bottom: 4px; }}
  .toggle-card {{ border: 1px solid var(--border); background: var(--card); border-radius: 10px; padding: 10px 14px; margin: 12px 0; }}
  .toggle-card summary {{ cursor: pointer; font-weight: 700; }}
  .sticky-row {{ display: flex; flex-wrap: wrap; gap: 14px; margin: 14px 0; }}
  .sticky-card {{ position: relative; min-width: 205px; max-width: 265px; flex: 1 1 205px; min-height: 135px; padding: 14px 20px 22px 14px; color: #0f172a; font-weight: 500; background: linear-gradient(-45deg, transparent 13px, var(--sticky-stroke) 13px, var(--sticky-stroke) 14.5px, var(--sticky-fill) 14.5px); border-top: 1.5px solid var(--sticky-stroke); border-left: 1.5px solid var(--sticky-stroke); box-shadow: 0 6px 18px rgba(0,0,0,0.16); page-break-inside: avoid; }}
  .sticky-card::after {{ content: ''; position: absolute; right: 0; bottom: 0; width: 0; height: 0; border-style: solid; border-width: 18px 18px 0 0; border-color: rgba(0,0,0,0.16) transparent transparent transparent; }}
  .sticky-copy {{ position: absolute; top: 6px; right: 6px; font-size: 10px; background: rgba(15,23,42,0.1); color: #0f172a; border-color: rgba(15,23,42,0.2); }}
  .cols-grid {{ display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 12px 0; }}
  .col-card {{ border: 1px solid var(--border); background: var(--card); border-radius: 10px; padding: 12px; page-break-inside: avoid; }}
  .timeline {{ border-left: 2px solid var(--accent); padding-left: 18px; margin: 14px 0 14px 8px; }}
  .tl-item {{ margin-bottom: 12px; position: relative; }}
  .tl-item::before {{ content: ''; position: absolute; left: -24px; top: 6px; width: 10px; height: 10px; border-radius: 999px; background: var(--bg); border: 2px solid var(--accent); }}
  .tl-date {{ font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--accent); }}
  .tl-title {{ font-weight: 700; }}
  .tl-detail {{ font-size: 13px; color: var(--muted); }}
  .kpi-grid {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 12px 0; }}
  .kpi-card {{ border: 1px solid var(--border); background: var(--card); border-radius: 10px; padding: 12px; page-break-inside: avoid; }}
  .kpi-lbl {{ font-size: 12px; color: var(--muted); }}
  .kpi-row {{ display: flex; justify-content: space-between; align-items: baseline; margin-top: 4px; font-size: 20px; }}
  .kpi-delta {{ font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: rgba(220,38,38,0.12); color: var(--accent); }}
  .badge {{ display: inline-block; padding: 1px 8px; border-radius: 999px; border: 1px solid; font-size: 11px; font-weight: 700; text-transform: uppercase; }}
  .progress-pill {{ display: inline-flex; align-items: center; gap: 8px; padding: 3px 10px; border: 1px solid var(--border); background: var(--card); border-radius: 8px; font-size: 12px; min-width: 210px; }}
  .progress-track {{ flex: 1; height: 7px; border-radius: 999px; background: var(--border); overflow: hidden; min-width: 60px; }}
  .progress-fill {{ display: block; height: 100%; background: var(--accent); border-radius: 999px; }}
  kbd {{ padding: 1px 6px; border: 1px solid var(--border); border-radius: 4px; font-family: Consolas, monospace; font-size: 0.85em; background: var(--card); box-shadow: 0 1px 0 var(--border); }}
  .math-block {{ padding: 12px 16px; border: 1px solid var(--border); background: var(--card); border-radius: 10px; text-align: center; font-family: 'Cambria Math', Georgia, serif; font-style: italic; font-size: 1.12em; margin: 12px 0; overflow-x: auto; }}
  .math-inline {{ display: inline-flex; align-items: baseline; padding: 1px 6px; border-radius: 6px; background: var(--card); font-family: 'Cambria Math', Georgia, serif; font-style: italic; }}
  .math-frac {{ display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 3px; font-size: 0.85em; line-height: 1.1; }}
  .mf-num {{ padding: 0 3px; border-bottom: 1px solid currentColor; }}
  .mf-den {{ padding: 1px 3px 0; }}
  .math-sqrt {{ display: inline-flex; align-items: baseline; margin: 0 2px; }}
  .math-rad {{ border-top: 1px solid currentColor; padding: 0 2px; }}
  .math-nth {{ font-size: 0.65em; margin-right: -2px; }}
  .math-bar {{ display: inline-block; border-top: 1.3px solid currentColor; line-height: 1; padding-top: 1px; margin: 0 1px; }}
  .math-acc {{ display: inline-flex; flex-direction: column; align-items: center; line-height: 0.95; margin: 0 1px; }}
  .math-acc-mark {{ font-size: 0.68em; font-style: normal; margin-bottom: -2px; }}
  .math-op {{ display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 3px; line-height: 1.05; font-style: normal; }}
  .math-op-lim {{ font-size: 0.65em; font-style: italic; }}
  .math-big-sym {{ font-size: 1.3em; font-style: normal; }}
  .math-lim-sym {{ font-size: 0.95em; font-family: Georgia, serif; }}
  .math-txt, .math-sym, .math-bb {{ font-style: normal; margin: 0 1px; }}
  .math-bb {{ font-weight: 700; }}
  .math-cases, .math-mat {{ display: inline-flex; align-items: center; vertical-align: middle; margin: 0 3px; }}
  .math-brace {{ font-size: 2em; font-weight: 300; line-height: 1; padding: 0 2px; font-style: normal; }}
  .math-cases-rows {{ display: inline-flex; flex-direction: column; gap: 2px; font-size: 0.88em; }}
  .math-grid {{ display: inline-grid; gap: 2px 10px; font-size: 0.88em; text-align: center; padding: 0 4px; }}
  .mermaid-wrap {{ border: 1px solid var(--border); background: var(--card); border-radius: 12px; overflow: hidden; margin: 12px 0; page-break-inside: avoid; }}
  .mermaid-head {{ display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; font-size: 11px; font-weight: 700; color: var(--muted); border-bottom: 1px solid var(--border); }}
  .mermaid-stage {{ padding: 14px; overflow-x: auto; display: flex; justify-content: center; background: #ffffff; color: #111827; }}
  .mermaid-stage svg {{ max-width: 100%; height: auto; }}
  .mermaid-src {{ background: #0f172a; color: #e2e8f0; padding: 12px; margin: 0; }}
  .mmd-pie {{ display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 20px; }}
  .mmd-leg {{ display: flex; flex-direction: column; gap: 6px; font-size: 12px; }}
  .mmd-leg-row {{ display: flex; align-items: center; gap: 8px; }}
  .mmd-dot {{ width: 12px; height: 12px; border-radius: 3px; display: inline-block; }}
  .mmd-pct {{ color: var(--muted); }}
  .table-wrap {{ overflow-x: auto; margin: 12px 0; }}
  table {{ width: 100%; border-collapse: collapse; }}
  th, td {{ border: 1px solid var(--border); padding: 8px 10px; text-align: left; }}
  th {{ background: var(--card); }}
  .checklist {{ list-style: none; padding-left: 4px; }}
  .task-item label {{ display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }}
  .task-item.done span {{ text-decoration: line-through; opacity: 0.6; }}
  .fn-def {{ font-size: 12px; padding: 6px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--card); margin: 6px 0; }}
  figure.note-img-fig {{ display: block; border-radius: 10px; border: 1px solid var(--border); padding: 4px; background: var(--card); break-inside: avoid; page-break-inside: avoid; }}
  figure.note-img-fig figcaption {{ font-size: 11px; color: var(--muted); text-align: center; margin-top: 4px; }}
  .doc-sec::after, main::after {{ content: ""; display: table; clear: both; }}
  h1, h2, h3, hr {{ clear: both; }}
  img {{ max-width: 100%; border-radius: 8px; }}
  @page {{ size: A4 portrait; margin: 14mm; }}
  @media print {{
    .no-print, .copy-btn, .sec-toggle {{ display: none !important; }}
    html, body {{ background: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
    main {{ max-width: 100% !important; margin: 0 auto !important; padding: 0 !important; }}
    h1, h2, h3, h4 {{ break-after: avoid; page-break-after: avoid; }}
    .code-wrap, pre, blockquote, .callout, figure, figure.note-img-fig, .mermaid-wrap, .math-block, .toggle-card, .col-card, .kpi-card, .sticky-card, .tl-item, .fn-def, tr {{
      break-inside: avoid;
      page-break-inside: avoid;
    }}
    thead {{ display: table-header-group; }}
    .table-wrap {{ overflow: visible !important; }}
    table {{ width: 100% !important; table-layout: fixed; border-collapse: collapse; page-break-inside: auto; font-size: 12px; }}
    th, td {{ overflow-wrap: anywhere; word-break: break-word; }}
    .code-wrap {{ overflow: visible !important; }}
    pre {{ white-space: pre-wrap !important; overflow-wrap: anywhere; word-break: break-word; overflow: visible !important; font-size: 11.5px; }}
    .mermaid-stage {{ overflow: visible !important; background: #ffffff !important; }}
    .mermaid-stage svg {{ max-width: 100% !important; max-height: 820px !important; height: auto !important; }}
    figure.note-img-fig {{ transform: none !important; }}
  }}
</style>
</head>
<body>
{toolbar_html}
<main>
{body}
</main>
{script_html}
</body>
</html>"#,
        dir_attr = dir_attr,
        title_esc = xml_escape(title),
        toolbar_html = toolbar_html,
        body = body,
        script_html = script_html
    )
}

fn to_winansi_bytes(s: &str) -> Vec<u8> {
    s.chars()
        .map(|c| {
            let code = c as u32;
            if (32..=255).contains(&code) {
                code as u8
            } else {
                b'?'
            }
        })
        .collect()
}

/// Post-processes any PDF exported from Notes Pro (both Edge/Chrome Print-to-PDF and lopdf fallback)
/// to inject genuine PDF interactivity:
/// 1) Document sidebar Bookmarks (`/Outlines` + `/PageMode /UseOutlines`)
/// 2) An interactive AcroForm page containing clickable `/FT /Btn` task checkboxes and an editable `/FT /Tx` review/notes box.
pub fn enrich_pdf_with_interactivity(pdf_path: &Path, title: &str, md: &str) -> Result<(), String> {
    let mut doc = Document::load(pdf_path)
        .map_err(|e| format!("Lecture PDF pour enrichissement interactif impossible : {e}"))?;

    let pages = doc.get_pages();
    if pages.is_empty() {
        return Ok(());
    }
    let page_ids: Vec<ObjectId> = pages.values().copied().collect();
    let first_page_id = page_ids[0];

    let headings = extract_headings_for_doc(md);
    let tasks = extract_tasks_for_doc(md);

    // 1) Attach Helvetica font + interactive AcroForm widgets on an Interactive Checklist & Notes page
    let catalog_id = doc
        .trailer
        .get(b"Root")
        .map_err(|e| e.to_string())?
        .as_reference()
        .map_err(|e| e.to_string())?;

    let pages_root_id = doc
        .get_dictionary(catalog_id)
        .map_err(|e| e.to_string())?
        .get(b"Pages")
        .map_err(|e| e.to_string())?
        .as_reference()
        .map_err(|e| e.to_string())?;

    let font_id = doc.new_object_id();
    let mut font_dict = Dictionary::new();
    font_dict.set("Type", Object::Name(b"Font".to_vec()));
    font_dict.set("Subtype", Object::Name(b"Type1".to_vec()));
    font_dict.set("BaseFont", Object::Name(b"Helvetica".to_vec()));
    font_dict.set("Encoding", Object::Name(b"WinAnsiEncoding".to_vec()));
    doc.objects.insert(font_id, Object::Dictionary(font_dict));

    let interactive_page_id = doc.new_object_id();
    let mut ops = vec![
        Operation::new("BT", vec![]),
        Operation::new("Tf", vec![Object::Name(b"F1".to_vec()), Object::Real(14.0)]),
        Operation::new(
            "Tm",
            vec![
                Object::Real(1.0),
                Object::Real(0.0),
                Object::Real(0.0),
                Object::Real(1.0),
                Object::Real(54.0),
                Object::Real(790.0),
            ],
        ),
        Operation::new(
            "Tj",
            vec![Object::string_literal(to_winansi_bytes(&format!(
                "{title} - Fiche Interactive PDF (AcroForm)"
            )))],
        ),
        Operation::new("Tf", vec![Object::Name(b"F1".to_vec()), Object::Real(10.5)]),
        Operation::new(
            "Tm",
            vec![
                Object::Real(1.0),
                Object::Real(0.0),
                Object::Real(0.0),
                Object::Real(1.0),
                Object::Real(54.0),
                Object::Real(766.0),
            ],
        ),
        Operation::new(
            "Tj",
            vec![Object::string_literal(to_winansi_bytes(
                "Cases a cocher cliquables & zone de notes modifiable directement dans votre lecteur PDF :",
            ))],
        ),
        Operation::new("ET", vec![]),
    ];

    let mut field_refs: Vec<Object> = Vec::new();
    let mut annot_refs: Vec<Object> = Vec::new();
    let mut y = 735.0f32;

    for (idx, (done, task_text)) in tasks.iter().take(24).enumerate() {
        // Draw crisp checkbox border in page stream
        ops.push(Operation::new(
            "re",
            vec![
                Object::Real(54.0),
                Object::Real(y - 2.0),
                Object::Real(12.0),
                Object::Real(12.0),
            ],
        ));
        ops.push(Operation::new("S", vec![]));

        let truncated: String = task_text.chars().take(78).collect();
        ops.push(Operation::new("BT", vec![]));
        ops.push(Operation::new(
            "Tf",
            vec![Object::Name(b"F1".to_vec()), Object::Real(10.5)],
        ));
        ops.push(Operation::new(
            "Tm",
            vec![
                Object::Real(1.0),
                Object::Real(0.0),
                Object::Real(0.0),
                Object::Real(1.0),
                Object::Real(74.0),
                Object::Real(y + 1.0),
            ],
        ));
        ops.push(Operation::new(
            "Tj",
            vec![Object::string_literal(to_winansi_bytes(&truncated))],
        ));
        ops.push(Operation::new("ET", vec![]));

        let mut mk = Dictionary::new();
        mk.set("BC", vec![Object::Real(0.25), Object::Real(0.25), Object::Real(0.32)]);
        mk.set("BG", vec![Object::Real(0.98), Object::Real(0.98), Object::Real(1.0)]);

        let val = if *done {
            Object::Name(b"Yes".to_vec())
        } else {
            Object::Name(b"Off".to_vec())
        };
        let mut widget = Dictionary::new();
        widget.set("Type", Object::Name(b"Annot".to_vec()));
        widget.set("Subtype", Object::Name(b"Widget".to_vec()));
        widget.set("FT", Object::Name(b"Btn".to_vec()));
        widget.set("T", Object::string_literal(format!("task_{idx}")));
        widget.set("Ff", Object::Integer(0));
        widget.set("V", val.clone());
        widget.set("AS", val);
        widget.set(
            "Rect",
            vec![
                Object::Real(54.0),
                Object::Real(y - 2.0),
                Object::Real(66.0),
                Object::Real(y + 10.0),
            ],
        );
        widget.set("P", Object::Reference(interactive_page_id));
        widget.set("F", Object::Integer(4));
        widget.set("MK", Object::Dictionary(mk));
        let wid_id = doc.add_object(widget);
        field_refs.push(Object::Reference(wid_id));
        annot_refs.push(Object::Reference(wid_id));
        y -= 21.0;
    }

    // Add editable multi-line AcroForm text field ("Annotations & commentaires")
    let box_top = (y - 16.0).max(180.0);
    let box_bottom = (box_top - 110.0).max(60.0);
    ops.push(Operation::new("BT", vec![]));
    ops.push(Operation::new(
        "Tf",
        vec![Object::Name(b"F1".to_vec()), Object::Real(10.5)],
    ));
    ops.push(Operation::new(
        "Tm",
        vec![
            Object::Real(1.0),
            Object::Real(0.0),
            Object::Real(0.0),
            Object::Real(1.0),
            Object::Real(54.0),
            Object::Real(box_top + 6.0),
        ],
    ));
    ops.push(Operation::new(
        "Tj",
        vec![Object::string_literal(to_winansi_bytes(
            "Notes / Commentaires interactifs (saisir ci-dessous) :",
        ))],
    ));
    ops.push(Operation::new("ET", vec![]));
    ops.push(Operation::new(
        "re",
        vec![
            Object::Real(54.0),
            Object::Real(box_bottom),
            Object::Real(487.0),
            Object::Real(box_top - box_bottom),
        ],
    ));
    ops.push(Operation::new("S", vec![]));

    let mut tx_mk = Dictionary::new();
    tx_mk.set("BC", vec![Object::Real(0.45), Object::Real(0.48), Object::Real(0.55)]);
    tx_mk.set("BG", vec![Object::Real(0.98), Object::Real(0.98), Object::Real(0.99)]);

    let mut notes_field = Dictionary::new();
    notes_field.set("Type", Object::Name(b"Annot".to_vec()));
    notes_field.set("Subtype", Object::Name(b"Widget".to_vec()));
    notes_field.set("FT", Object::Name(b"Tx".to_vec()));
    notes_field.set("T", Object::string_literal("interactive_notes"));
    notes_field.set("Ff", Object::Integer(4096)); // Multiline text field
    notes_field.set("V", Object::string_literal(""));
    notes_field.set("DA", Object::string_literal("/F1 10 Tf 0 g"));
    notes_field.set(
        "Rect",
        vec![
            Object::Real(54.0),
            Object::Real(box_bottom),
            Object::Real(541.0),
            Object::Real(box_top),
        ],
    );
    notes_field.set("P", Object::Reference(interactive_page_id));
    notes_field.set("F", Object::Integer(4));
    notes_field.set("MK", Object::Dictionary(tx_mk));
    let notes_field_id = doc.add_object(notes_field);
    field_refs.push(Object::Reference(notes_field_id));
    annot_refs.push(Object::Reference(notes_field_id));

    let content_bytes = Content { operations: ops }
        .encode()
        .map_err(|e| format!("Encodage page interactive PDF impossible : {e}"))?;
    let content_id = doc.add_object(Stream::new(Dictionary::new(), content_bytes));

    let mut fonts = Dictionary::new();
    fonts.set("F1", Object::Reference(font_id));
    let mut resources = Dictionary::new();
    resources.set("Font", Object::Dictionary(fonts));

    let mut new_page = Dictionary::new();
    new_page.set("Type", Object::Name(b"Page".to_vec()));
    new_page.set("Parent", Object::Reference(pages_root_id));
    new_page.set(
        "MediaBox",
        vec![
            Object::Integer(0),
            Object::Integer(0),
            Object::Real(595.28),
            Object::Real(841.89),
        ],
    );
    new_page.set("Resources", Object::Dictionary(resources));
    new_page.set("Contents", Object::Reference(content_id));
    new_page.set("Annots", Object::Array(annot_refs));
    doc.objects.insert(interactive_page_id, Object::Dictionary(new_page));

    if let Some(Object::Dictionary(pages_dict)) = doc.objects.get_mut(&pages_root_id)
        && let Ok(Object::Array(kids)) = pages_dict.get_mut(b"Kids")
    {
        kids.push(Object::Reference(interactive_page_id));
        let count = kids.len() as i64;
        pages_dict.set("Count", Object::Integer(count));
    }

    // Build interactive Sidebar Bookmarks (/Outlines)
    let mut outline_items: Vec<(String, ObjectId)> = headings
        .iter()
        .take(30)
        .enumerate()
        .map(|(idx, (_, label, _))| {
            let page_idx = (idx * page_ids.len()) / headings.len().max(1);
            let target_page = page_ids.get(page_idx).copied().unwrap_or(first_page_id);
            (label.clone(), target_page)
        })
        .collect();
    if outline_items.is_empty() {
        outline_items.push((title.to_string(), first_page_id));
    }
    outline_items.push(("Fiche Interactive (Tâches & Notes)".to_string(), interactive_page_id));

    let outline_root_id = doc.new_object_id();
    let item_ids: Vec<ObjectId> = (0..outline_items.len()).map(|_| doc.new_object_id()).collect();

    for (idx, (label, target_page)) in outline_items.iter().enumerate() {
        let mut item = Dictionary::new();
        item.set("Title", Object::string_literal(to_winansi_bytes(label)));
        item.set("Parent", Object::Reference(outline_root_id));
        item.set(
            "Dest",
            Object::Array(vec![Object::Reference(*target_page), Object::Name(b"Fit".to_vec())]),
        );
        if idx > 0 {
            item.set("Prev", Object::Reference(item_ids[idx - 1]));
        }
        if idx + 1 < item_ids.len() {
            item.set("Next", Object::Reference(item_ids[idx + 1]));
        }
        doc.objects.insert(item_ids[idx], Object::Dictionary(item));
    }

    let mut outline_root = Dictionary::new();
    outline_root.set("Type", Object::Name(b"Outlines".to_vec()));
    outline_root.set("First", Object::Reference(item_ids[0]));
    outline_root.set("Last", Object::Reference(*item_ids.last().unwrap_or(&item_ids[0])));
    outline_root.set("Count", Object::Integer(item_ids.len() as i64));
    doc.objects.insert(outline_root_id, Object::Dictionary(outline_root));

    // Attach /AcroForm, /Outlines & /PageMode /UseOutlines to Catalog
    let mut dr_fonts = Dictionary::new();
    dr_fonts.set("F1", Object::Reference(font_id));
    let mut dr = Dictionary::new();
    dr.set("Font", Object::Dictionary(dr_fonts));

    let mut acroform = Dictionary::new();
    acroform.set("Fields", Object::Array(field_refs));
    acroform.set("NeedAppearances", Object::Boolean(true));
    acroform.set("DR", Object::Dictionary(dr));

    if let Some(Object::Dictionary(cat_dict)) = doc.objects.get_mut(&catalog_id) {
        cat_dict.set("Outlines", Object::Reference(outline_root_id));
        cat_dict.set("PageMode", Object::Name(b"UseOutlines".to_vec()));
        cat_dict.set("AcroForm", Object::Dictionary(acroform));
    }

    doc.save(pdf_path)
        .map_err(|e| format!("Enregistrement PDF interactif impossible : {e}"))?;
    Ok(())
}

//! Rendu HTML/CSS/SVG hors-ligne des formules LaTeX ($...$ / $$...$$)
//! et des diagrammes Mermaid (flowchart, sequenceDiagram, pie) pour les exports HTML et PDF.

use super::interactive_export::xml_escape;
use regex::Regex;

fn tex_macro_symbol(cmd: &str) -> Option<&'static str> {
    Some(match cmd {
        "\\alpha" => "α", "\\beta" => "β", "\\gamma" => "γ", "\\delta" => "δ",
        "\\epsilon" | "\\varepsilon" => "ε", "\\zeta" => "ζ", "\\eta" => "η",
        "\\theta" | "\\vartheta" => "θ", "\\iota" => "ι", "\\kappa" => "κ",
        "\\lambda" => "λ", "\\mu" => "μ", "\\nu" => "ν", "\\xi" => "ξ",
        "\\pi" => "π", "\\rho" | "\\varrho" => "ρ", "\\sigma" => "σ", "\\tau" => "τ",
        "\\upsilon" => "υ", "\\phi" | "\\varphi" => "φ", "\\chi" => "χ", "\\psi" => "ψ",
        "\\omega" => "ω",
        "\\Gamma" => "Γ", "\\Delta" => "Δ", "\\Theta" => "Θ", "\\Lambda" => "Λ",
        "\\Xi" => "Ξ", "\\Pi" => "Π", "\\Sigma" => "Σ", "\\Phi" => "Φ",
        "\\Psi" => "Ψ", "\\Omega" => "Ω",
        "\\dots" => "…", "\\cdots" => "⋯", "\\vdots" => "⋮", "\\ddots" => "⋱",
        "\\infty" => "∞", "\\sum" => "∑", "\\prod" => "∏", "\\int" => "∫",
        "\\iint" => "∬", "\\iiint" => "∭", "\\oint" => "∮", "\\oiint" => "∯",
        "\\partial" => "∂", "\\nabla" => "∇", "\\hbar" => "ℏ", "\\ell" => "ℓ",
        "\\Re" => "ℜ", "\\Im" => "ℑ", "\\aleph" => "ℵ",
        "\\langle" => "⟨", "\\rangle" => "⟩", "\\mid" => "∣",
        "\\pm" => "±", "\\mp" => "∓", "\\times" => "×", "\\div" => "÷", "\\cdot" => "·",
        "\\le" | "\\leq" => "≤", "\\ge" | "\\geq" => "≥",
        "\\ne" | "\\neq" => "≠", "\\approx" => "≈", "\\equiv" => "≡", "\\propto" => "∝",
        "\\sim" => "∼", "\\simeq" => "≃", "\\cong" => "≅", "\\perp" => "⊥", "\\parallel" => "∥",
        "\\angle" => "∠", "\\degree" => "°", "\\therefore" => "∴", "\\because" => "∵",
        "\\to" | "\\rightarrow" => "→", "\\leftarrow" => "←", "\\mapsto" => "↦",
        "\\implies" => "⇒", "\\iff" => "⇔", "\\forall" => "∀", "\\exists" => "∃",
        "\\in" => "∈", "\\notin" => "∉", "\\subset" => "⊂", "\\subseteq" => "⊆",
        "\\setminus" => "∖", "\\cup" => "∪", "\\cap" => "∩", "\\emptyset" => "∅",
        "\\neg" => "¬", "\\land" => "∧", "\\lor" => "∨", "\\circ" => "∘",
        "\\oplus" | "\\bigoplus" => "⊕", "\\otimes" | "\\bigotimes" => "⊗",
        "\\log" => "log", "\\ln" => "ln", "\\exp" => "exp", "\\sin" => "sin",
        "\\cos" => "cos", "\\tan" => "tan", "\\cot" => "cot", "\\sec" => "sec",
        "\\csc" => "csc", "\\arcsin" => "arcsin", "\\arccos" => "arccos", "\\arctan" => "arctan",
        "\\det" => "det", "\\dim" => "dim", "\\deg" => "deg", "\\gcd" => "gcd",
        "\\mod" => "mod", "\\max" => "max", "\\min" => "min", "\\sup" => "sup", "\\inf" => "inf",
        "\\," | "\\;" | "\\:" => " ", "\\quad" => "  ", "\\qquad" => "   ",
        "\\!" | "\\left" | "\\right" | "\\displaystyle" | "\\textstyle" | "\\scriptstyle" | "\\limits" | "\\nolimits" => "",
        "\\{" => "{", "\\}" => "}", "\\|" => "‖", "\\%" => "%",
        _ => return None,
    })
}

fn blackboard_symbol(s: &str) -> &str {
    match s.trim() {
        "R" => "ℝ",
        "N" => "ℕ",
        "Z" => "ℤ",
        "Q" => "ℚ",
        "C" => "ℂ",
        "P" => "ℙ",
        "E" => "𝔼",
        other => other,
    }
}

fn calligraphic_symbol(s: &str) -> &str {
    match s.trim() {
        "L" => "ℒ",
        "H" => "ℋ",
        "F" => "ℱ",
        "O" => "𝒪",
        "N" => "𝒩",
        "P" => "𝒫",
        "B" => "ℬ",
        "E" => "ℰ",
        other => other,
    }
}

fn read_tex_group(chars: &[char], start: usize) -> (String, usize) {
    let mut i = start;
    while i < chars.len() && chars[i] == ' ' {
        i += 1;
    }
    if i >= chars.len() {
        return (String::new(), i);
    }
    if chars[i] == '{' {
        let mut depth = 1usize;
        let mut j = i + 1;
        while j < chars.len() && depth > 0 {
            if chars[j] == '{' {
                depth += 1;
            } else if chars[j] == '}' {
                depth -= 1;
            }
            j += 1;
        }
        let inner: String = chars[i + 1..j.saturating_sub(1)].iter().collect();
        return (inner, j);
    }
    if chars[i] == '\\' {
        let mut j = i + 1;
        while j < chars.len() && chars[j].is_ascii_alphabetic() {
            j += 1;
        }
        if j == i + 1 && j < chars.len() {
            j += 1;
        }
        let tok: String = chars[i..j].iter().collect();
        return (tok, j);
    }
    (chars[i].to_string(), i + 1)
}

pub fn render_tex_to_html(tex: &str) -> String {
    render_tex_inner(tex, 0)
}

fn render_tex_inner(tex: &str, depth: usize) -> String {
    if depth > 10 {
        return xml_escape(tex);
    }
    let chars: Vec<char> = tex.chars().collect();
    let mut out = String::new();
    let mut i = 0usize;

    while i < chars.len() {
        // Explicit line break `\\`
        if i + 1 < chars.len() && chars[i] == '\\' && chars[i + 1] == '\\' {
            out.push_str("<br/>");
            i += 2;
            continue;
        }

        let tail: String = chars[i..].iter().collect();

        // Environments \begin{cases|pmatrix|bmatrix|vmatrix|matrix}
        if tail.starts_with("\\begin{")
            && let Some(end_tag) = tail.find('}')
        {
            let env = tail[7..end_tag].trim().to_string();
            let close_tag = format!("\\end{{{env}}}");
            if let Some(close_idx) = tail[end_tag + 1..].find(&close_tag) {
                let body = tail[end_tag + 1..end_tag + 1 + close_idx].trim();
                let rows: Vec<&str> = body
                    .split("\\\\")
                    .map(str::trim)
                    .filter(|r| !r.is_empty())
                    .collect();
                if env == "cases" {
                    let rows_html = rows
                        .iter()
                        .map(|r| {
                            format!(
                                "<div>{}</div>",
                                render_tex_inner(&r.replace('&', "  "), depth + 1)
                            )
                        })
                        .collect::<String>();
                    out.push_str(&format!(
                        "<span class=\"math-cases\"><span class=\"math-brace\">{{</span><span class=\"math-cases-rows\">{rows_html}</span></span>"
                    ));
                } else {
                    let (lb, rb) = match env.as_str() {
                        "bmatrix" => ("[", "]"),
                        "vmatrix" => ("|", "|"),
                        _ => ("(", ")"),
                    };
                    let grid: Vec<Vec<&str>> = rows
                        .iter()
                        .map(|r| r.split('&').map(str::trim).collect())
                        .collect();
                    let cols = grid.iter().map(|r| r.len()).max().unwrap_or(1).max(1);
                    let cells_html = grid
                        .iter()
                        .flat_map(|r| {
                            r.iter().map(|c| {
                                format!("<span>{}</span>", render_tex_inner(c, depth + 1))
                            })
                        })
                        .collect::<String>();
                    out.push_str(&format!(
                        "<span class=\"math-mat\"><span class=\"math-brace\">{lb}</span><span class=\"math-grid\" style=\"grid-template-columns:repeat({cols},minmax(14px,auto))\">{cells_html}</span><span class=\"math-brace\">{rb}</span></span>"
                    ));
                }
                i += (end_tag + 1 + close_idx + close_tag.len())
                    .min(chars.len() - i);
                continue;
            }
        }

        let frac_cmd = ["\\dfrac", "\\tfrac", "\\cfrac", "\\frac"]
            .into_iter()
            .find(|c| tail.starts_with(c) && !chars.get(i + c.len()).is_some_and(|ch| ch.is_ascii_alphabetic()));
        if let Some(fcmd) = frac_cmd {
            let (num, a1) = read_tex_group(&chars, i + fcmd.len());
            let (den, a2) = read_tex_group(&chars, a1);
            out.push_str(&format!(
                "<span class=\"math-frac\"><span class=\"mf-num\">{}</span><span class=\"mf-den\">{}</span></span>",
                render_tex_inner(&num, depth + 1),
                render_tex_inner(&den, depth + 1)
            ));
            i = a2;
            continue;
        }

        if tail.starts_with("\\binom") && !chars.get(i + 6).is_some_and(|c| c.is_ascii_alphabetic())
        {
            let (top, a1) = read_tex_group(&chars, i + 6);
            let (bot, a2) = read_tex_group(&chars, a1);
            out.push_str(&format!(
                "<span class=\"math-mat\"><span class=\"math-brace\">(</span><span class=\"math-cases-rows\" style=\"align-items:center\"><span>{}</span><span>{}</span></span><span class=\"math-brace\">)</span></span>",
                render_tex_inner(&top, depth + 1),
                render_tex_inner(&bot, depth + 1)
            ));
            i = a2;
            continue;
        }

        if tail.starts_with("\\sqrt") && !chars.get(i + 5).is_some_and(|c| c.is_ascii_alphabetic())
        {
            let mut cursor = i + 5;
            let mut nth_html = String::new();
            if chars.get(cursor) == Some(&'[')
                && let Some(rel_close) = chars[cursor + 1..].iter().position(|&c| c == ']')
            {
                let nth: String = chars[cursor + 1..cursor + 1 + rel_close].iter().collect();
                nth_html = format!("<sup class=\"math-nth\">{}</sup>", render_tex_inner(&nth, depth + 1));
                cursor = cursor + 1 + rel_close + 1;
            }
            let (rad, a1) = read_tex_group(&chars, cursor);
            out.push_str(&format!(
                "<span class=\"math-sqrt\">{nth_html}<span class=\"math-rad-sym\">√</span><span class=\"math-rad\">{}</span></span>",
                render_tex_inner(&rad, depth + 1)
            ));
            i = a1;
            continue;
        }

        let accent_cmd = [
            "\\overrightarrow",
            "\\overleftarrow",
            "\\overline",
            "\\tilde",
            "\\ddot",
            "\\dot",
            "\\vec",
            "\\hat",
            "\\bar",
        ]
        .into_iter()
        .find(|cmd| {
            tail.starts_with(cmd)
                && !chars.get(i + cmd.len()).is_some_and(|c| c.is_ascii_alphabetic())
        });
        if let Some(cmd) = accent_cmd {
            let (inner, a1) = read_tex_group(&chars, i + cmd.len());
            let inner_html = render_tex_inner(&inner, depth + 1);
            if cmd == "\\bar" || cmd == "\\overline" {
                out.push_str(&format!("<span class=\"math-bar\">{inner_html}</span>"));
            } else {
                let mark = match cmd {
                    "\\vec" | "\\overrightarrow" => "→",
                    "\\overleftarrow" => "←",
                    "\\hat" => "^",
                    "\\tilde" => "~",
                    "\\dot" => "˙",
                    _ => "¨",
                };
                out.push_str(&format!(
                    "<span class=\"math-acc\"><span class=\"math-acc-mark\">{mark}</span><span>{inner_html}</span></span>"
                ));
            }
            i = a1;
            continue;
        }

        if chars[i] == '^' || chars[i] == '_' {
            let is_sup = chars[i] == '^';
            let (grp, a1) = read_tex_group(&chars, i + 1);
            let inner_html = render_tex_inner(&grp, depth + 1);
            if is_sup {
                out.push_str(&format!("<sup>{inner_html}</sup>"));
            } else {
                out.push_str(&format!("<sub>{inner_html}</sub>"));
            }
            i = a1;
            continue;
        }

        if chars[i] == '\\' {
            let mut j = i + 1;
            if j < chars.len() && chars[j].is_ascii_alphabetic() {
                while j < chars.len() && chars[j].is_ascii_alphabetic() {
                    j += 1;
                }
            } else if j < chars.len() {
                j += 1;
            }
            let cmd: String = chars[i..j].iter().collect();
            if (cmd == "\\left" || cmd == "\\right") && chars.get(j) == Some(&'.') {
                i = j + 1;
                continue;
            }
            if matches!(
                cmd.as_str(),
                "\\text" | "\\mathrm" | "\\operatorname" | "\\mathsf" | "\\textbf" | "\\mathbf" | "\\boldsymbol"
            ) {
                let (txt, a1) = read_tex_group(&chars, j);
                let style = if matches!(cmd.as_str(), "\\textbf" | "\\mathbf" | "\\boldsymbol") {
                    " font-weight:700"
                } else {
                    ""
                };
                out.push_str(&format!("<span class=\"math-txt\" style=\"{style}\">{}</span>", xml_escape(&txt)));
                i = a1;
                continue;
            }
            if cmd == "\\mathbb" {
                let (sym, a1) = read_tex_group(&chars, j);
                out.push_str(&format!(
                    "<span class=\"math-bb\">{}</span>",
                    xml_escape(blackboard_symbol(&sym))
                ));
                i = a1;
                continue;
            }
            if cmd == "\\mathcal" {
                let (sym, a1) = read_tex_group(&chars, j);
                out.push_str(&format!(
                    "<span class=\"math-cal\">{}</span>",
                    xml_escape(calligraphic_symbol(&sym))
                ));
                i = a1;
                continue;
            }
            if cmd == "\\boxed" {
                let (inner, a1) = read_tex_group(&chars, j);
                out.push_str(&format!(
                    "<span style=\"border:1px solid currentColor;padding:1px 5px;border-radius:3px;\">{}</span>",
                    render_tex_inner(&inner, depth + 1)
                ));
                i = a1;
                continue;
            }
            if cmd == "\\xrightarrow" || cmd == "\\xleftarrow" {
                let mut cursor = j;
                let mut sub_html = String::new();
                if chars.get(cursor) == Some(&'[')
                    && let Some(rel_close) = chars[cursor + 1..].iter().position(|&c| c == ']')
                {
                    let sub_txt: String = chars[cursor + 1..cursor + 1 + rel_close].iter().collect();
                    sub_html = format!("<span class=\"math-op-lim\">{}</span>", render_tex_inner(&sub_txt, depth + 1));
                    cursor = cursor + 1 + rel_close + 1;
                }
                let (sup_txt, a1) = read_tex_group(&chars, cursor);
                let sup_html = if sup_txt.trim().is_empty() {
                    String::new()
                } else {
                    format!("<span class=\"math-op-lim\">{}</span>", render_tex_inner(&sup_txt, depth + 1))
                };
                let arr = if cmd == "\\xleftarrow" { "⟵" } else { "⟶" };
                out.push_str(&format!(
                    "<span class=\"math-op\">{sup_html}<span>{arr}</span>{sub_html}</span>"
                ));
                i = a1;
                continue;
            }
            if cmd == "\\overset" {
                let (top, a1) = read_tex_group(&chars, j);
                let (bot, a2) = read_tex_group(&chars, a1);
                out.push_str(&format!(
                    "<span class=\"math-op\"><span class=\"math-op-lim\">{}</span><span>{}</span></span>",
                    render_tex_inner(&top, depth + 1),
                    render_tex_inner(&bot, depth + 1)
                ));
                i = a2;
                continue;
            }

            let rep = tex_macro_symbol(&cmd).unwrap_or_else(|| cmd.trim_start_matches('\\'));
            let is_big_op = matches!(rep, "∑" | "∫" | "∬" | "∭" | "∮" | "∯" | "∏") || cmd == "\\lim";
            if is_big_op {
                let mut cursor = j;
                let mut sub: Option<String> = None;
                let mut sup: Option<String> = None;
                for _ in 0..2 {
                    while cursor < chars.len() && chars[cursor] == ' ' {
                        cursor += 1;
                    }
                    if chars.get(cursor) == Some(&'_') && sub.is_none() {
                        let (grp, nxt) = read_tex_group(&chars, cursor + 1);
                        sub = Some(grp);
                        cursor = nxt;
                    } else if chars.get(cursor) == Some(&'^') && sup.is_none() {
                        let (grp, nxt) = read_tex_group(&chars, cursor + 1);
                        sup = Some(grp);
                        cursor = nxt;
                    }
                }
                if sub.is_some() || sup.is_some() {
                    let sup_html = sup
                        .map(|s| format!("<span class=\"math-op-lim\">{}</span>", render_tex_inner(&s, depth + 1)))
                        .unwrap_or_default();
                    let sub_html = sub
                        .map(|s| format!("<span class=\"math-op-lim\">{}</span>", render_tex_inner(&s, depth + 1)))
                        .unwrap_or_default();
                    let sym_cls = if cmd == "\\lim" { "math-lim-sym" } else { "math-big-sym" };
                    let sym_txt = if cmd == "\\lim" { "lim" } else { rep };
                    out.push_str(&format!(
                        "<span class=\"math-op\">{sup_html}<span class=\"{sym_cls}\">{sym_txt}</span>{sub_html}</span>"
                    ));
                    i = cursor;
                    continue;
                }
            }
            if is_big_op {
                let sym_txt = if cmd == "\\lim" { "lim" } else { rep };
                out.push_str(&format!("<span class=\"math-big-sym\">{sym_txt}</span>"));
            } else {
                out.push_str(&format!("<span class=\"math-sym\">{}</span>", xml_escape(rep)));
            }
            i = j;
            continue;
        }

        if chars[i] == '{' || chars[i] == '}' {
            i += 1;
            continue;
        }

        let mut j = i + 1;
        while j < chars.len() && !matches!(chars[j], '\\' | '^' | '_' | '{' | '}') {
            j += 1;
        }
        let chunk: String = chars[i..j].iter().collect();
        out.push_str(&xml_escape(&chunk));
        i = j;
    }

    out
}

#[derive(Clone)]
struct FlowNode {
    id: String,
    label: String,
    shape: &'static str,
}

struct FlowEdge {
    from: String,
    to: String,
    label: String,
}

fn upsert_flow_node(
    nodes: &mut Vec<FlowNode>,
    seen: &mut std::collections::HashMap<String, usize>,
    id: &str,
    label: &str,
    shape: &'static str,
    only_if_missing: bool,
) {
    if let Some(&idx) = seen.get(id) {
        if !only_if_missing {
            nodes[idx].label = label.to_string();
            nodes[idx].shape = shape;
        }
    } else {
        seen.insert(id.to_string(), nodes.len());
        nodes.push(FlowNode {
            id: id.to_string(),
            label: label.to_string(),
            shape,
        });
    }
}

fn register_flow_token(
    tok: &str,
    nodes: &mut Vec<FlowNode>,
    seen: &mut std::collections::HashMap<String, usize>,
) -> String {
    let clean = tok.trim();

    if let Ok(re_dia) = Regex::new(r"^([A-Za-z0-9_-]+)\{([^}]+)\}$")
        && let Some(c) = re_dia.captures(clean)
    {
        upsert_flow_node(nodes, seen, &c[1], &c[2], "diamond", false);
        return c[1].to_string();
    }
    if let Ok(re_cir) = Regex::new(r"^([A-Za-z0-9_-]+)\(\(([^)]+)\)\)$")
        && let Some(c) = re_cir.captures(clean)
    {
        upsert_flow_node(nodes, seen, &c[1], &c[2], "circle", false);
        return c[1].to_string();
    }
    if let Ok(re_rnd) = Regex::new(r"^([A-Za-z0-9_-]+)\(([^)]+)\)$")
        && let Some(c) = re_rnd.captures(clean)
    {
        upsert_flow_node(nodes, seen, &c[1], &c[2], "round", false);
        return c[1].to_string();
    }
    if let Ok(re_rec) = Regex::new(r"^([A-Za-z0-9_-]+)\[([^\]]+)\]$")
        && let Some(c) = re_rec.captures(clean)
    {
        upsert_flow_node(nodes, seen, &c[1], &c[2], "rect", false);
        return c[1].to_string();
    }

    let plain: String = clean
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-'))
        .collect();
    if !plain.is_empty() {
        upsert_flow_node(nodes, seen, &plain, &plain, "rect", true);
    }
    plain
}

fn render_mermaid_svg_body(code: &str, uid: usize) -> String {
    let first = code
        .lines()
        .map(str::trim)
        .find(|l| !l.is_empty())
        .unwrap_or("")
        .to_ascii_lowercase();

    // 1) Pie Chart
    if first.starts_with("pie")
        && let Ok(re_slice) = Regex::new(r#""([^"]+)"\s*:\s*([\d.]+)"#)
    {
        let mut slices: Vec<(String, f64)> = Vec::new();
        for l in code.lines() {
            if let Some(c) = re_slice.captures(l)
                && let Ok(v) = c[2].parse::<f64>()
            {
                slices.push((c[1].to_string(), v.max(0.01)));
            }
        }
        if !slices.is_empty() {
            let total: f64 = slices.iter().map(|(_, v)| *v).sum();
            let palette = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];
            let mut angle = -std::f64::consts::FRAC_PI_2;
            let (cx, cy, r) = (86.0f64, 86.0f64, 68.0f64);
            let mut paths = String::new();
            let mut legend = String::new();
            for (idx, (lbl, val)) in slices.iter().enumerate() {
                let span = (val / total) * std::f64::consts::PI * 2.0;
                let x1 = cx + r * angle.cos();
                let y1 = cy + r * angle.sin();
                angle += span;
                let x2 = cx + r * angle.cos();
                let y2 = cy + r * angle.sin();
                let large = if span > std::f64::consts::PI { 1 } else { 0 };
                let color = palette[idx % palette.len()];
                paths.push_str(&format!(
                    "<path d=\"M {cx} {cy} L {x1:.2} {y1:.2} A {r} {r} 0 {large} 1 {x2:.2} {y2:.2} Z\" fill=\"{color}\" stroke=\"var(--card)\" stroke-width=\"2\" />"
                ));
                let pct = ((val / total) * 100.0).round() as i64;
                legend.push_str(&format!(
                    "<div class=\"mmd-leg-row\"><span class=\"mmd-dot\" style=\"background:{color}\"></span><span>{}</span><span class=\"mmd-pct\">({pct}%)</span></div>",
                    xml_escape(lbl)
                ));
            }
            return format!(
                "<div class=\"mmd-pie\"><svg width=\"172\" height=\"172\" viewBox=\"0 0 172 172\">{paths}</svg><div class=\"mmd-leg\">{legend}</div></div>"
            );
        }
    }

    // 2) Sequence Diagram
    if first.starts_with("sequencediagram") {
        let mut participants: Vec<String> = Vec::new();
        let mut msgs: Vec<(String, String, String, bool)> = Vec::new();
        let re_part = Regex::new(r"(?i)^participant\s+(.+)$").ok();
        let re_msg = Regex::new(r"^([^->\s]+)\s*(-->>|->>|-->|->)\s*([^:]+):\s*(.*)$").ok();

        for l in code.lines().map(str::trim) {
            if let Some(re) = &re_part
                && let Some(c) = re.captures(l)
            {
                let p = c[1].trim().to_string();
                if !participants.contains(&p) {
                    participants.push(p);
                }
            } else if let Some(re) = &re_msg
                && let Some(c) = re.captures(l)
            {
                let from = c[1].trim().to_string();
                let to = c[3].trim().to_string();
                if !participants.contains(&from) {
                    participants.push(from.clone());
                }
                if !participants.contains(&to) {
                    participants.push(to.clone());
                }
                msgs.push((from, to, c[4].trim().to_string(), c[2].starts_with("--")));
            }
        }
        if !participants.is_empty() {
            let col_w = 155i32;
            let svg_w = (participants.len() as i32 * col_w + 40).max(320);
            let svg_h = 74 + msgs.len() as i32 * 44;
            let mut els = format!(
                "<defs><marker id=\"seqArrow-{uid}\" markerWidth=\"8\" markerHeight=\"8\" refX=\"7\" refY=\"3.5\" orient=\"auto\"><polygon points=\"0 0, 8 3.5, 0 7\" fill=\"var(--accent)\" /></marker></defs>"
            );
            for (idx, p) in participants.iter().enumerate() {
                let x = 60 + idx as i32 * col_w;
                let short_p: String = p.chars().take(14).collect();
                els.push_str(&format!(
                    "<line x1=\"{x}\" y1=\"42\" x2=\"{x}\" y2=\"{}\" stroke=\"var(--border)\" stroke-dasharray=\"4 4\" /><rect x=\"{}\" y=\"8\" width=\"104\" height=\"30\" rx=\"8\" fill=\"var(--bg)\" stroke=\"var(--accent)\" /><text x=\"{x}\" y=\"27\" text-anchor=\"middle\" fill=\"var(--text)\" font-size=\"12\" font-weight=\"600\">{}</text>",
                    svg_h - 12,
                    x - 52,
                    xml_escape(&short_p)
                ));
            }
            for (idx, (from, to, text, dashed)) in msgs.iter().enumerate() {
                let p1 = participants.iter().position(|x| x == from).unwrap_or(0) as i32;
                let p2 = participants.iter().position(|x| x == to).unwrap_or(0) as i32;
                let x1 = 60 + p1 * col_w;
                let x2 = 60 + p2 * col_w;
                let y = 72 + idx as i32 * 44;
                let dash_attr = if *dashed { " stroke-dasharray=\"5 4\"" } else { "" };
                let short_t: String = text.chars().take(32).collect();
                els.push_str(&format!(
                    "<line x1=\"{x1}\" y1=\"{y}\" x2=\"{x2}\" y2=\"{y}\" stroke=\"var(--accent)\" stroke-width=\"1.7\"{dash_attr} marker-end=\"url(#seqArrow-{uid})\" /><text x=\"{}\" y=\"{}\" text-anchor=\"middle\" fill=\"var(--text)\" font-size=\"11\">{}</text>",
                    (x1 + x2) / 2,
                    y - 7,
                    xml_escape(&short_t)
                ));
            }
            return format!(
                "<svg width=\"{svg_w}\" height=\"{svg_h}\" viewBox=\"0 0 {svg_w} {svg_h}\" style=\"max-width:100%;height:auto;\">{els}</svg>"
            );
        }
    }

    // 3) Flowchart / Graph
    let mut is_lr = false;
    let mut nodes: Vec<FlowNode> = Vec::new();
    let mut seen = std::collections::HashMap::new();
    let mut edges: Vec<FlowEdge> = Vec::new();

    let re_hdr = Regex::new(r"(?i)^(?:flowchart|graph)\s+(LR|RL|TD|TB)").ok();
    let re_edge = Regex::new(r"^(.+?)\s*(?:--+>|==+>|\.-+>)(?:\|([^|]+)\|)?\s*(.+)$").ok();
    let re_solo = Regex::new(r"^[A-Za-z0-9_-]+[\[\(\{]").ok();

    for line in code.lines().map(str::trim).filter(|l| !l.is_empty()) {
        if line.starts_with("%%") {
            continue;
        }
        if let Some(re) = &re_hdr
            && let Some(c) = re.captures(line)
        {
            let dir = c[1].to_ascii_uppercase();
            is_lr = dir == "LR" || dir == "RL";
            continue;
        }
        if let Some(re) = &re_edge
            && let Some(c) = re.captures(line)
        {
            let from_id = register_flow_token(&c[1], &mut nodes, &mut seen);
            let to_id = register_flow_token(&c[3], &mut nodes, &mut seen);
            if !from_id.is_empty() && !to_id.is_empty() {
                edges.push(FlowEdge {
                    from: from_id,
                    to: to_id,
                    label: c.get(2).map(|m| m.as_str().trim().to_string()).unwrap_or_default(),
                });
            }
        } else if let Some(re) = &re_solo
            && re.is_match(line)
        {
            let _ = register_flow_token(line, &mut nodes, &mut seen);
        }
    }

    if nodes.is_empty() {
        return format!("<pre><code>{}</code></pre>", xml_escape(code));
    }

    let (node_w, node_h, gap) = (156i32, 46i32, 44i32);
    let mut positions: std::collections::HashMap<String, (i32, i32)> = std::collections::HashMap::new();
    for (idx, n) in nodes.iter().enumerate() {
        let i32_idx = idx as i32;
        let pos = if is_lr {
            (16 + i32_idx * (node_w + gap), 24)
        } else {
            (24, 16 + i32_idx * (node_h + gap))
        };
        positions.insert(n.id.clone(), pos);
    }

    let svg_w = if is_lr {
        (32 + nodes.len() as i32 * (node_w + gap) - gap).max(300)
    } else {
        240
    };
    let svg_h = if is_lr {
        100
    } else {
        (32 + nodes.len() as i32 * (node_h + gap) - gap).max(120)
    };

    let mut els = format!(
        "<defs><marker id=\"flowArrow-{uid}\" markerWidth=\"8\" markerHeight=\"8\" refX=\"7\" refY=\"3.5\" orient=\"auto\"><polygon points=\"0 0, 8 3.5, 0 7\" fill=\"var(--accent)\" /></marker></defs>"
    );

    for e in &edges {
        if let (Some(&(p1x, p1y)), Some(&(p2x, p2y))) = (positions.get(&e.from), positions.get(&e.to))
        {
            let (x1, y1, x2, y2) = if is_lr {
                (p1x + node_w, p1y + node_h / 2, p2x - 4, p2y + node_h / 2)
            } else {
                (p1x + node_w / 2, p1y + node_h, p2x + node_w / 2, p2y - 4)
            };
            els.push_str(&format!(
                "<line x1=\"{x1}\" y1=\"{y1}\" x2=\"{x2}\" y2=\"{y2}\" stroke=\"var(--accent)\" stroke-width=\"1.8\" marker-end=\"url(#flowArrow-{uid})\" />"
            ));
            if !e.label.is_empty() {
                els.push_str(&format!(
                    "<text x=\"{}\" y=\"{}\" text-anchor=\"middle\" fill=\"var(--muted)\" font-size=\"10\">{}</text>",
                    (x1 + x2) / 2,
                    (y1 + y2) / 2 - 5,
                    xml_escape(&e.label)
                ));
            }
        }
    }

    for n in &nodes {
        if let Some(&(px, py)) = positions.get(&n.id) {
            let rx = match n.shape {
                "round" | "circle" => 20,
                "diamond" => 2,
                _ => 9,
            };
            let lbl = if n.label.chars().count() > 21 {
                let s: String = n.label.chars().take(20).collect();
                format!("{s}…")
            } else {
                n.label.clone()
            };
            els.push_str(&format!(
                "<rect x=\"{px}\" y=\"{py}\" width=\"{node_w}\" height=\"{node_h}\" rx=\"{rx}\" fill=\"var(--bg)\" stroke=\"var(--accent)\" stroke-width=\"1.5\" /><text x=\"{}\" y=\"{}\" text-anchor=\"middle\" fill=\"var(--text)\" font-size=\"12\" font-weight=\"500\">{}</text>",
                px + node_w / 2,
                py + node_h / 2 + 4,
                xml_escape(&lbl)
            ));
        }
    }

    format!(
        "<svg width=\"{svg_w}\" height=\"{svg_h}\" viewBox=\"0 0 {svg_w} {svg_h}\" style=\"max-width:100%;height:auto;\">{els}</svg>"
    )
}

pub fn wrap_rendered_mermaid_svg(code: &str, svg: &str, for_pdf: bool) -> String {
    if for_pdf {
        return format!(
            "<div class=\"mermaid-wrap\" data-searchable=\"1\"><div class=\"mermaid-stage\">{svg}</div></div>\n"
        );
    }
    format!(
        "<div class=\"mermaid-wrap\" data-searchable=\"1\"><div class=\"mermaid-head\"><span>DIAGRAMME MERMAID</span><button type=\"button\" class=\"copy-btn\" onclick=\"toggleMermaidSource(this)\">Source</button></div><div class=\"mermaid-stage\">{svg}</div><pre class=\"mermaid-src\" style=\"display:none\"><code>{}</code></pre></div>\n",
        xml_escape(code)
    )
}

pub fn render_mermaid_to_html(code: &str, for_pdf: bool, uid: usize) -> String {
    let svg = render_mermaid_svg_body(code, uid);
    wrap_rendered_mermaid_svg(code, &svg, for_pdf)
}

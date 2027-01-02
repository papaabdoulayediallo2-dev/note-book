import { parseMarkdownBlocks, type InlineSegment } from './markdownEngine.ts';
import { resolveStickyPreset } from './notePlainHelper.ts';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function latexToVisualPreviewHtml(rawTex: string): string {
  let s = rawTex.trim();
  const symMap: Array<[RegExp, string]> = [
    [/\\int\b/g, '∫'], [/\\iint\b/g, '∬'], [/\\iiint\b/g, '∭'], [/\\oint\b/g, '∮'],
    [/\\sum\b/g, '∑'], [/\\prod\b/g, '∏'], [/\\infty\b/g, '∞'], [/\\partial\b/g, '∂'],
    [/\\nabla\b/g, '∇'], [/\\pm\b/g, '±'], [/\\times\b/g, '×'], [/\\cdot\b/g, '·'],
    [/\\le\b|\\leq\b/g, '≤'], [/\\ge\b|\\geq\b/g, '≥'], [/\\ne\b|\\neq\b/g, '≠'],
    [/\\approx\b/g, '≈'], [/\\equiv\b/g, '≡'], [/\\to\b|\\rightarrow\b/g, '→'],
    [/\\leftarrow\b/g, '←'], [/\\Rightarrow\b|\\implies\b/g, '⇒'], [/\\Leftrightarrow\b|\\iff\b/g, '⇔'],
    [/\\forall\b/g, '∀'], [/\\exists\b/g, '∃'], [/\\in\b/g, '∈'], [/\\notin\b/g, '∉'],
    [/\\subset\b/g, '⊂'], [/\\subseteq\b/g, '⊆'], [/\\cup\b/g, '∪'], [/\\cap\b/g, '∩'],
    [/\\alpha\b/g, 'α'], [/\\beta\b/g, 'β'], [/\\gamma\b/g, 'γ'], [/\\delta\b/g, 'δ'],
    [/\\epsilon\b|\\varepsilon\b/g, 'ε'], [/\\theta\b/g, 'θ'], [/\\lambda\b/g, 'λ'],
    [/\\mu\b/g, 'μ'], [/\\pi\b/g, 'π'], [/\\sigma\b/g, 'σ'], [/\\phi\b/g, 'φ'], [/\\omega\b/g, 'ω'],
    [/\\Delta\b/g, 'Δ'], [/\\Sigma\b/g, 'Σ'], [/\\Omega\b/g, 'Ω'],
    [/\\[,;:!]/g, ' '], [/\\quad\b/g, '  '],
  ];
  s = s.replace(/\\(?:d|c)?frac\{([^{}]+)\}\{([^{}]+)\}/g, '<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.1;margin:0 3px;font-size:0.88em;"><span style="border-bottom:1px solid currentColor;padding:0 3px;">$1</span><span style="padding:0 3px;">$2</span></span>');
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  s = s.replace(/\\bar\{([^{}]+)\}/g, '<span style="text-decoration:overline;">$1</span>');
  s = s.replace(/\\mathbb\{([A-Z])\}/g, '$1');
  for (const [re, rep] of symMap) s = s.replace(re, rep);
  s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>').replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
  return s;
}

export function segmentsToHtml(segs: InlineSegment[]): string {
  return segs
    .map((s) => {
      switch (s.kind) {
        case 'text':
          return escapeHtml(s.text);
        case 'bold':
          return `<strong>${segmentsToHtml(s.children)}</strong>`;
        case 'italic':
          return `<em>${segmentsToHtml(s.children)}</em>`;
        case 'strike':
          return `<s>${segmentsToHtml(s.children)}</s>`;
        case 'underline':
          return `<u>${segmentsToHtml(s.children)}</u>`;
        case 'sup':
          return `<sup>${segmentsToHtml(s.children)}</sup>`;
        case 'sub':
          return `<sub>${segmentsToHtml(s.children)}</sub>`;
        case 'kbd':
          return `<span data-kbd-raw="${escapeHtml(s.keys.join('+'))}">${s.keys
            .map((k) => `<kbd style="padding:1px 6px;border:1px solid currentColor;border-radius:4px;font-family:Consolas,monospace;font-size:0.85em;">${escapeHtml(k)}</kbd>`)
            .join('+')}</span>`;
        case 'footnoteRef':
          return `<sup data-fn-ref="${escapeHtml(s.id)}">[${escapeHtml(s.id)}]</sup>`;
        case 'color':
          return `<span data-color-hex="${escapeHtml(s.hex)}" style="color:${escapeHtml(s.hex)};">${segmentsToHtml(s.children)}</span>`;
        case 'font':
          return `<span data-font-id="${escapeHtml(s.fontId)}" style="font-family:${escapeHtml(s.fontFamily)};">${segmentsToHtml(s.children)}</span>`;
        case 'badge':
          return `<span data-badge-label="${escapeHtml(s.label)}" data-badge-tone="${escapeHtml(s.tone)}" style="display:inline-block;padding:1px 8px;margin:0 2px;border-radius:9999px;font-size:0.78em;font-weight:700;border:1px solid currentColor;">${escapeHtml(s.label)}</span>`;
        case 'progress':
          return `<span data-progress-pct="${s.percent}" data-progress-label="${escapeHtml(s.label)}" contenteditable="false" style="display:inline-flex;align-items:center;gap:6px;padding:2px 8px;border-radius:8px;border:1px solid currentColor;font-size:0.8em;">${s.label ? `${escapeHtml(s.label)} : ` : ''}<strong>${s.percent}%</strong></span>`;
        case 'highlight':
          return `<mark style="padding:1px 4px;border-radius:4px;">${segmentsToHtml(s.children)}</mark>`;
        case 'code':
          return `<code data-inline-code="1" style="padding:1px 5px;border-radius:4px;background:rgba(128,128,128,0.16);font-family:Consolas,monospace;font-size:0.9em;">${escapeHtml(s.text)}</code>`;
        case 'actionButton':
          return `<span data-action-label="${escapeHtml(s.label)}" data-action-type="${escapeHtml(s.actionType)}" data-action-payload="${escapeHtml(s.payload)}" contenteditable="false" style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;margin:0 2px;border-radius:6px;background:rgba(239,68,68,0.2);color:#ef4444;font-weight:600;font-size:0.85em;">▶ ${escapeHtml(s.label)}</span>`;
        case 'reminder':
          return `<span data-remind-raw="${escapeHtml(s.raw)}" contenteditable="false" style="display:inline-flex;align-items:center;gap:4px;padding:1px 8px;margin:0 2px;border-radius:9999px;border:1px solid rgba(239,68,68,0.45);background:rgba(239,68,68,0.14);color:#ef4444;font-size:0.82em;font-weight:600;">⏰ ${escapeHtml(s.dateTime)}</span>`;
        case 'math':
          return `<span data-math-inline="${escapeHtml(s.tex)}" contenteditable="false" style="display:inline-block;padding:2px 7px;margin:0 2px;border-radius:6px;border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.08);font-family:Cambria Math,Georgia,serif;font-style:italic;cursor:pointer;" title="Cliquez pour éditer : ${escapeHtml(s.tex)}">${latexToVisualPreviewHtml(s.tex)}</span>`;
        case 'link':
          return `<a href="${escapeHtml(s.url)}">${escapeHtml(s.label)}</a>`;
        case 'wikilink': {
          const raw = s.alias
            ? `${s.target}${s.section ? `#${s.section}` : ''}|${s.alias}`
            : `${s.target}${s.section ? `#${s.section}` : ''}`;
          return `<span data-wikilink="${escapeHtml(raw)}" style="padding:1px 6px;border-radius:6px;font-weight:600;background:rgba(239,68,68,0.16);color:#f87171;">[[${escapeHtml(raw)}]]</span>`;
        }
        case 'cloze': {
          return `<span data-cloze="1" style="padding:1px 7px;border-radius:6px;border:1px dashed rgba(245,158,11,0.6);background:rgba(245,158,11,0.12);font-weight:500;">${segmentsToHtml(s.children)}</span>`;
        }
        case 'tag': {
          const tagText = s.tag.includes(' ') ? `#${s.tag}#` : `#${s.tag}`;
          return `<span data-tag="${escapeHtml(s.tag)}" style="padding:1px 7px;border-radius:9999px;font-weight:600;background:rgba(239,68,68,0.14);color:#fb7185;">${escapeHtml(tagText)}</span>`;
        }
      }
    })
    .join('');
}

export function markdownToWysiwygHtml(
  md: string,
  attachmentUrls: Record<string, string> = {},
): string {
  const blocks = parseMarkdownBlocks(md);
  if (blocks.length === 0) return '<p><br/></p>';

  const html = blocks
    .map((b) => {
      switch (b.type) {
        case 'heading': {
          const tag = `h${Math.min(6, Math.max(1, b.level))}`;
          return `<${tag}>${segmentsToHtml(b.segments) || '<br/>'}</${tag}>`;
        }
        case 'flashcard':
          return `<div data-flashcard="1" style="border:1px solid rgba(148,163,184,0.35);border-radius:8px;padding:8px 12px;margin:8px 0;background:rgba(248,250,252,0.7);"><div style="font-weight:600;">${segmentsToHtml(b.question)}</div><div style="margin-top:4px;padding-top:4px;border-top:1px dashed rgba(148,163,184,0.35);font-size:0.95em;"><strong>Réponse :</strong> ${segmentsToHtml(b.answer)}</div></div>`;
        case 'paragraph':
          return `<p>${segmentsToHtml(b.segments).replace(/\n/g, '<br/>') || '<br/>'}</p>`;
        case 'spacer':
          return Array.from({ length: Math.max(1, b.lines) }, () => '<p><br/></p>').join('');
        case 'blockquote':
          return `<blockquote>${b.lines.map((l) => `<p>${segmentsToHtml(l) || '<br/>'}</p>`).join('')}</blockquote>`;
        case 'callout':
          return `<div data-callout-block="1" data-callout-variant="${escapeHtml(b.variant)}" data-callout-title="${escapeHtml(b.title)}" style="padding:10px 14px;border-radius:10px;border-left:4px solid #38bdf8;background:rgba(56,189,248,0.1);margin:8px 0;"><strong>${escapeHtml(b.title)}</strong>${b.lines.map((l) => `<p style="margin:4px 0 0;">${segmentsToHtml(l) || '<br/>'}</p>`).join('')}</div>`;
        case 'toggle':
          return `<details data-toggle-block="1" open style="padding:8px 12px;border-radius:10px;border:1px solid currentColor;margin:8px 0;"><summary data-toggle-summary="1" style="cursor:pointer;font-weight:600;">${escapeHtml(b.summary)}</summary><div data-toggle-body="1" style="margin-top:6px;">${escapeHtml(b.body).replace(/\n/g, '<br/>')}</div></details>`;
        case 'toc':
          return `<div data-toc-block="1" contenteditable="false" style="padding:8px 12px;border-radius:10px;border:1px dashed currentColor;margin:8px 0;font-size:12px;"><strong>📑 Sommaire automatique ([TOC])</strong></div>`;
        case 'sticky': {
          const cardsHtml = b.items
            .map((it) => {
              const p = resolveStickyPreset(it.color);
              return `<div data-sticky-card="1" data-sticky-color="${escapeHtml(p.id)}" style="position:relative;min-width:200px;max-width:260px;min-height:135px;padding:12px 18px 20px 14px;color:#0f172a;background:linear-gradient(-45deg, transparent 13px, ${p.stroke} 13px, ${p.stroke} 14.5px, ${p.fill} 14.5px);border-top:1.5px solid ${p.stroke};border-left:1.5px solid ${p.stroke};box-shadow:0 6px 16px rgba(0,0,0,0.22);"><div data-sticky-body="1" contenteditable="true" style="outline:none;font-size:14px;font-weight:500;white-space:pre-wrap;">${escapeHtml(it.text).replace(/\n/g, '<br/>')}</div><span aria-hidden="true" style="position:absolute;right:0;bottom:0;width:0;height:0;border-style:solid;border-width:18px 18px 0 0;border-color:rgba(0,0,0,0.16) transparent transparent transparent;pointer-events:none;"></span></div>`;
            })
            .join('');
          return `<div data-sticky-group="1" contenteditable="false" style="display:flex;flex-wrap:wrap;gap:14px;margin:10px 0;">${cardsHtml}</div>`;
        }
        case 'columns':
          return `<div data-columns-block="1" data-columns-raw="${escapeHtml(b.panes.join('\n===\n'))}" contenteditable="false" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0;">${b.panes.map((p) => `<div style="padding:10px;border-radius:10px;border:1px solid currentColor;font-size:12px;white-space:pre-wrap;">${escapeHtml(p)}</div>`).join('')}</div>`;
        case 'timeline':
          return `<div data-timeline-block="1" data-timeline-raw="${escapeHtml(b.items.map((i) => `${i.date} | ${i.title}${i.detail ? ` | ${i.detail}` : ''}`).join('\n'))}" contenteditable="false" style="padding:8px 12px;border-left:3px solid #ef4444;margin:8px 0;font-size:12px;">${b.items.map((i) => `<div style="margin-bottom:4px;"><strong>${escapeHtml(i.date)}</strong> — ${escapeHtml(i.title)}</div>`).join('')}</div>`;
        case 'kpi':
          return `<div data-kpi-block="1" data-kpi-raw="${escapeHtml(b.items.map((i) => `${i.value} | ${i.label}${i.delta ? ` | ${i.delta}` : ''}`).join('\n'))}" contenteditable="false" style="display:flex;flex-wrap:wrap;gap:10px;margin:8px 0;">${b.items.map((i) => `<div style="padding:8px 12px;border-radius:10px;border:1px solid currentColor;font-size:12px;"><div style="opacity:0.7;">${escapeHtml(i.label)}</div><strong>${escapeHtml(i.value)}</strong> ${escapeHtml(i.delta)}</div>`).join('')}</div>`;
        case 'footnoteDef':
          return `<div data-fn-def="${escapeHtml(b.id)}" style="font-size:12px;padding:4px 8px;border-radius:6px;border:1px solid currentColor;margin:4px 0;"><strong>[^${escapeHtml(b.id)}]:</strong> ${segmentsToHtml(b.segments)}</div>`;
        case 'hr':
          return '<hr/>';
        case 'code': {
          const langLc = (b.lang || '').trim().toLowerCase();
          if (langLc === 'qcm' || langLc === 'quiz') {
            return `<div data-qcm-block="${escapeHtml(b.code)}" contenteditable="false" style="padding:10px 14px;border-radius:10px;border:1px solid rgba(239,68,68,0.35);background:rgba(239,68,68,0.06);margin:8px 0;font-size:12.5px;"><strong style="color:#ef4444;">📝 QCM interactif</strong><pre style="margin:6px 0 0;white-space:pre-wrap;font-family:inherit;">${escapeHtml(b.code)}</pre></div>`;
          }
          if (langLc === 'algo' || langLc === 'algorithme') {
            return `<div data-algo-block="${escapeHtml(b.code)}" contenteditable="false" style="padding:10px 14px;border-radius:10px;border:1px solid rgba(59,130,246,0.35);background:rgba(59,130,246,0.07);margin:8px 0;font-size:12.5px;"><strong style="color:#3b82f6;">🧮 Animation Algorithmique Interactive (Play / Étapes)</strong><div style="opacity:0.75;font-size:11px;margin-top:3px;">Passez en vue Split ou Lecture pour exécuter l’algorithme pas à pas.</div></div>`;
          }
          return `<pre data-code-lang="${escapeHtml(b.lang)}" style="padding:10px 14px;border-radius:10px;background:rgba(128,128,128,0.12);border:1px solid rgba(128,128,128,0.25);margin:8px 0;font-family:Consolas,monospace;font-size:13px;overflow-x:auto;"><code>${escapeHtml(b.code)}</code></pre>`;
        }
        case 'transclusion': {
          const raw = `![[${b.target}${b.section ? `#${b.section}` : ''}]]`;
          return `<div data-transclusion-raw="${escapeHtml(raw)}" contenteditable="false" style="padding:8px 12px;border-radius:10px;border-left:4px solid #ef4444;background:rgba(128,128,128,0.1);margin:8px 0;font-size:12px;"><strong>📎 Transclusion :</strong> ${escapeHtml(raw)}</div>`;
        }
        case 'embed':
          return `<div data-embed-url="${escapeHtml(b.url)}" contenteditable="false" style="padding:8px 12px;border-radius:10px;border:1px solid rgba(128,128,128,0.3);background:rgba(128,128,128,0.08);margin:8px 0;font-size:12px;"><strong>🌐 Embed :</strong> ${escapeHtml(b.url)}</div>`;
        case 'syncedBlock':
          return `<div data-synced-id="${escapeHtml(b.blockId)}" data-synced-title="${escapeHtml(b.title)}" data-synced-body="${escapeHtml(b.fallbackBody)}" style="padding:10px 12px;border-radius:10px;border:2px solid #ef4444;background:rgba(239,68,68,0.06);margin:8px 0;font-size:13px;"><div contenteditable="false" style="font-size:11px;font-weight:700;color:#ef4444;margin-bottom:4px;">🔄 Bloc synchronisé : ${escapeHtml(b.title)}</div><div data-synced-editable="1">${escapeHtml(b.fallbackBody).replace(/\n/g, '<br/>')}</div></div>`;
        case 'linkedDbView': {
          const raw = `[db-view:${b.dbId}${b.viewId ? `|${b.viewId}` : ''}]`;
          return `<div data-dbview-raw="${escapeHtml(raw)}" contenteditable="false" style="padding:8px 12px;border-radius:10px;border:1px dashed currentColor;margin:8px 0;font-size:12px;"><strong>🗂️ Vue liée Base :</strong> ${escapeHtml(raw)}</div>`;
        }
        case 'image': {
          const attId = b.src.startsWith('attachment:') ? b.src.slice('attachment:'.length) : '';
          const resolvedSrc = attId ? attachmentUrls[attId] || '' : b.src;
          const wrapStyle =
            b.wrap === 'float-left'
              ? `float:left;margin:4px 16px 10px 0;`
              : b.wrap === 'float-right'
              ? `float:right;margin:4px 0 10px 16px;`
              : b.wrap === 'free'
              ? `position:relative;z-index:15;transform:translate(${b.x}px, ${b.y}px);margin:8px 0;`
              : b.align === 'left'
              ? `margin:8px auto 8px 0;`
              : b.align === 'right'
              ? `margin:8px 0 8px auto;`
              : `margin:8px auto;`;
          const hVal = b.heightPx != null && b.heightPx >= 24 ? Math.round(b.heightPx) : null;
          const hAttr = hVal != null ? ` data-img-h="${hVal}"` : '';
          const imgHStyle = hVal != null ? `height:${hVal}px;object-fit:fill;` : `height:auto;`;
          const handlesHtml = [
            `<span data-resize-dir="nw" style="position:absolute;top:-5px;left:-5px;width:11px;height:11px;border-radius:3px;background:#fff;border:2px solid #ef4444;cursor:nwse-resize;z-index:25;" title="Redimensionner coin haut-gauche"></span>`,
            `<span data-resize-dir="n" style="position:absolute;top:-4px;left:18px;right:18px;height:8px;cursor:ns-resize;z-index:24;" title="Redimensionner bord haut"></span>`,
            `<span data-resize-dir="ne" style="position:absolute;top:-5px;right:-5px;width:11px;height:11px;border-radius:3px;background:#fff;border:2px solid #ef4444;cursor:nesw-resize;z-index:25;" title="Redimensionner coin haut-droit"></span>`,
            `<span data-resize-dir="e" style="position:absolute;right:-4px;top:18px;bottom:18px;width:8px;cursor:ew-resize;z-index:24;" title="Redimensionner bord droit"></span>`,
            `<span data-resize-dir="se" style="position:absolute;bottom:-5px;right:-5px;width:11px;height:11px;border-radius:3px;background:#fff;border:2px solid #ef4444;cursor:nwse-resize;z-index:25;" title="Redimensionner coin bas-droit"></span>`,
            `<span data-resize-dir="s" style="position:absolute;bottom:-4px;left:18px;right:18px;height:8px;cursor:ns-resize;z-index:24;" title="Redimensionner bord bas"></span>`,
            `<span data-resize-dir="sw" style="position:absolute;bottom:-5px;left:-5px;width:11px;height:11px;border-radius:3px;background:#fff;border:2px solid #ef4444;cursor:nesw-resize;z-index:25;" title="Redimensionner coin bas-gauche"></span>`,
            `<span data-resize-dir="w" style="position:absolute;left:-4px;top:18px;bottom:18px;width:8px;cursor:ew-resize;z-index:24;" title="Redimensionner bord gauche"></span>`,
          ].join('');
          return `<figure class="cry-note-img" data-note-image="1" data-img-src="${escapeHtml(b.src)}" data-img-att-id="${escapeHtml(attId)}" data-img-alt="${escapeHtml(b.alt)}" data-img-w="${b.widthPct}"${hAttr} data-img-align="${b.align}" data-img-wrap="${b.wrap}" data-img-x="${b.x}" data-img-y="${b.y}" contenteditable="false" style="width:${b.widthPct}%;max-width:100%;${wrapStyle}display:block;position:relative;border-radius:10px;border:1.5px solid rgba(128,128,128,0.28);padding:4px;cursor:grab;user-select:none;">${handlesHtml}<img src="${escapeHtml(resolvedSrc)}" alt="${escapeHtml(b.alt)}" draggable="false" style="width:100%;${imgHStyle}border-radius:6px;display:block;pointer-events:none;"/><figcaption style="text-align:center;font-size:11px;opacity:0.65;margin-top:3px;">${escapeHtml(b.alt)} (${b.widthPct}%${hVal != null ? ` × ${hVal}px` : ''} · ${b.wrap})</figcaption></figure>`;
        }
        case 'mermaid':
          return `<div data-mermaid-block="${escapeHtml(b.code)}" contenteditable="false" style="padding:10px 14px;border-radius:10px;border:1px dashed currentColor;margin:8px 0;font-family:Consolas,monospace;font-size:12px;"><strong>Diagramme Mermaid :</strong><pre style="margin:4px 0 0;">${escapeHtml(b.code)}</pre></div>`;
        case 'math':
          return `<div data-math-block="${escapeHtml(b.tex)}" contenteditable="false" style="padding:10px 14px;border-radius:10px;border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.06);margin:8px 0;text-align:center;font-family:Cambria Math,Georgia,serif;font-style:italic;font-size:1.1em;cursor:pointer;" title="Cliquez pour éditer : ${escapeHtml(b.tex)}">${latexToVisualPreviewHtml(b.tex)}</div>`;
        case 'table': {
          const ths = b.headers.map((h) => `<th>${segmentsToHtml(h)}</th>`).join('');
          const trs = b.rows
            .map((r) => `<tr>${r.map((c) => `<td>${segmentsToHtml(c)}</td>`).join('')}</tr>`)
            .join('');
          return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
        }
        case 'list': {
          if (b.isChecklist) {
            return b.items
              .map(
                (it) =>
                  `<div data-task-item="1" data-indent="${it.indent}" style="display:flex;align-items:flex-start;gap:8px;margin:4px 0;padding-left:${it.indent * 20}px;"><input type="checkbox" ${it.checked ? 'checked="checked"' : ''} style="margin-top:4px;cursor:pointer;" /><span style="flex:1;${it.checked ? 'text-decoration:line-through;opacity:0.65;' : ''}">${segmentsToHtml(it.segments) || '<br/>'}</span></div>`,
              )
              .join('');
          }
          const tag = b.ordered ? 'ol' : 'ul';
          const lis = b.items.map((it) => `<li>${segmentsToHtml(it.segments)}</li>`).join('');
          return `<${tag}>${lis}</${tag}>`;
        }
      }
    })
    .join('');

  // Ensure users can always click or arrow-down out of a trailing table or non-paragraph block
  const lastBlock = blocks[blocks.length - 1];
  const needsTrailingParagraph =
    lastBlock &&
    ['table', 'code', 'math', 'mermaid', 'sticky', 'columns', 'embed', 'syncedBlock', 'linkedDbView', 'transclusion', 'image'].includes(
      lastBlock.type,
    );
  return needsTrailingParagraph ? `${html}<p><br/></p>` : html;
}

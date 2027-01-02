import type { NoteRecord } from '../types';
import { markdownToPlainText } from './notePlainHelper';
import { resolveNotesTheme } from './tagIconsCatalog';

/** Renders a note at 2x resolution onto an HTML5 Canvas and returns a JPEG data URL. */
export async function renderNoteToJpgDataUrl(
  note: NoteRecord,
  content: string,
  themeId?: string,
): Promise<string> {
  const theme = resolveNotesTheme(themeId);
  const scale = 2;
  const width = 900;
  const padX = 56;
  const padY = 52;
  const maxTextW = width - padX * 2;

  const tempCanvas = document.createElement('canvas');
  const ctx = tempCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');

  const lines = content.split(/\r?\n/);
  interface DrawLine {
    text: string;
    font: string;
    color: string;
    height: number;
    indent: number;
    isCode?: boolean;
  }

  const prepared: DrawLine[] = [];
  let inCode = false;
  let codeFenceChar = '';

  const wrapPush = (text: string, font: string, color: string, lineH: number, indent = 0, isCode = false) => {
    ctx.font = font;
    const words = text.split(' ');
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(cand).width > maxTextW - indent && cur) {
        prepared.push({ text: cur, font, color, height: lineH, indent, isCode });
        cur = w;
      } else {
        cur = cand;
      }
    }
    prepared.push({ text: cur, font, color, height: lineH, indent, isCode });
  };

  for (const raw of lines) {
    const trimmed = raw.trimStart();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      const fc = trimmed[0];
      if (!inCode) {
        inCode = true;
        codeFenceChar = fc;
        continue;
      }
      if (fc === codeFenceChar && trimmed.trim().split('').every((c) => c === fc)) {
        inCode = false;
        codeFenceChar = '';
        continue;
      }
    }
    if (inCode) {
      wrapPush(raw || ' ', '14px Consolas, monospace', theme.accent, 22, 14, true);
      continue;
    }
    if (!trimmed) {
      prepared.push({ text: '', font: '15px Inter, sans-serif', color: theme.text, height: 14, indent: 0 });
      continue;
    }
    if (trimmed.startsWith('# ')) {
      wrapPush(trimmed.slice(2), 'bold 28px Inter, system-ui, sans-serif', theme.heading, 38, 0);
    } else if (trimmed.startsWith('## ')) {
      wrapPush(trimmed.slice(3), 'bold 22px Inter, system-ui, sans-serif', theme.heading, 32, 0);
    } else if (trimmed.startsWith('### ')) {
      wrapPush(trimmed.slice(4), 'bold 18px Inter, system-ui, sans-serif', theme.heading, 28, 0);
    } else if (trimmed.startsWith('- [x] ') || trimmed.startsWith('- [X] ')) {
      wrapPush(`☑ ${trimmed.slice(6)}`, '16px Inter, system-ui, sans-serif', theme.muted, 25, 10);
    } else if (trimmed.startsWith('- [ ] ')) {
      wrapPush(`☐ ${trimmed.slice(6)}`, '16px Inter, system-ui, sans-serif', theme.text, 25, 10);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      wrapPush(`• ${trimmed.slice(2)}`, '16px Inter, system-ui, sans-serif', theme.text, 25, 12);
    } else if (trimmed.startsWith('> ')) {
      wrapPush(`│ ${trimmed.slice(2)}`, 'italic 16px Georgia, serif', theme.muted, 26, 16);
    } else {
      const cleaned = markdownToPlainText(raw);
      wrapPush(cleaned, '16px Inter, system-ui, sans-serif', theme.text, 26, 0);
    }
  }

  const contentHeight = prepared.reduce((acc, l) => acc + l.height, 0);
  const totalHeight = Math.max(520, Math.min(4800, padY * 2 + 88 + contentHeight + 48));

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas 2D indisponible');

  c.scale(scale, scale);
  c.fillStyle = theme.editorBg;
  c.fillRect(0, 0, width, totalHeight);

  // Header accent strip
  c.fillStyle = theme.accent;
  c.fillRect(0, 0, width, 6);

  // Tags & metadata bar
  c.font = '600 13px Inter, system-ui, sans-serif';
  c.fillStyle = theme.accent;
  const tagsLine = note.tags.map((t) => `#${t}`).join('  ') || 'Notes Pro & Wiki';
  c.fillText(tagsLine.slice(0, 90), padX, padY + 6);

  // Accent divider
  c.strokeStyle = theme.border;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(padX, padY + 24);
  c.lineTo(width - padX, padY + 24);
  c.stroke();

  let y = padY + 56;
  for (const row of prepared) {
    if (y > totalHeight - 54) break;
    if (row.isCode) {
      c.fillStyle = theme.codeBg;
      c.fillRect(padX, y - 16, maxTextW, row.height);
    }
    if (row.text) {
      c.font = row.font;
      c.fillStyle = row.color;
      c.fillText(row.text, padX + row.indent, y);
    }
    y += row.height;
  }

  // Footer
  c.font = '12px Inter, system-ui, sans-serif';
  c.fillStyle = theme.muted;
  c.fillText(
    `Note-Book · ${note.word_count} mots · ${note.updated_at.slice(0, 16).replace('T', ' ')}`,
    padX,
    totalHeight - 24,
  );

  return canvas.toDataURL('image/jpeg', 0.92);
}

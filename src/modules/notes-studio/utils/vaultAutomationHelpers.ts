import type { NoteRecord } from '../types.ts';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Rewrites `[[OldTitle]]`, `[[OldTitle|alias]]`, `[[OldTitle#sec]]`, and `![[OldTitle...]]`
 * inside Markdown outside fenced code blocks.
 */
export function renameWikiLinksInMarkdown(
  content: string,
  oldTitle: string,
  newTitle: string,
): { content: string; replacements: number } {
  const cleanOld = oldTitle.trim();
  const cleanNew = newTitle.trim();
  if (!cleanOld || !cleanNew || cleanOld.toLowerCase() === cleanNew.toLowerCase()) {
    return { content, replacements: 0 };
  }

  const lines = content.split(/\r?\n/);
  const re = new RegExp(
    `(!?\\[\\[)\\s*${escapeRegExp(cleanOld)}\\s*((?:#[^\\]|\\n]+)?(?:\\|[^\\]\\n]+)?)(\\]\\])`,
    'gi',
  );

  let inFence = false;
  let fenceMarker = '';
  let replacements = 0;

  const updated = lines.map((line) => {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      const m = trimmed.slice(0, 3);
      if (!inFence) {
        inFence = true;
        fenceMarker = m;
      } else if (fenceMarker === m) {
        inFence = false;
      }
      return line;
    }
    if (inFence) return line;
    return line.replace(re, (_full, open: string, suffix: string, close: string) => {
      replacements += 1;
      return `${open}${cleanNew}${suffix || ''}${close}`;
    });
  });

  return {
    content: updated.join(content.includes('\r\n') ? '\r\n' : '\n'),
    replacements,
  };
}

/**
 * Returns non-trashed, unlocked notes referencing `oldTitle` via `[[WikiLink]]` or `![[Transclusion]]`.
 */
export function findNotesReferencingWikiTitle(
  notes: NoteRecord[],
  oldTitle: string,
  excludeNoteId?: string,
): NoteRecord[] {
  const cleanOld = oldTitle.trim();
  if (!cleanOld) return [];
  const re = new RegExp(
    `!?\\[\\[\\s*${escapeRegExp(cleanOld)}\\s*(?:#[^\\]|\\n]+)?(?:\\|[^\\]\\n]+)?\\]\\]`,
    'i',
  );
  return notes.filter(
    (n) =>
      !n.is_trashed &&
      !n.is_locked &&
      n.id !== excludeNoteId &&
      re.test(n.content),
  );
}

/**
 * Compiles all unlocked notes from a folder into a single structured booklet Markdown document
 * (cover header + table of contents + separated chapters) ready for PDF / DOCX / HTML export.
 */
export function buildFolderBookletMarkdown(
  folderName: string,
  notes: NoteRecord[],
  includeToc = true,
): string {
  const cleanFolder = folderName.trim() || 'Dossier';
  const eligible = notes.filter((n) => !n.is_trashed && !n.is_locked);
  const dateStr = new Date().toLocaleDateString('fr-FR');

  const out: string[] = [
    `# ${cleanFolder}`,
    '',
    `> **Livret complet exporté depuis Note-Book** · ${eligible.length} note(s) · ${dateStr}`,
    '',
  ];

  if (includeToc && eligible.length > 0) {
    out.push('## Table des matières', '');
    eligible.forEach((n, idx) => {
      const title = (n.title || 'Sans titre').trim();
      out.push(`${idx + 1}. **${title}**`);
    });
    out.push('', '---', '');
  }

  eligible.forEach((n, idx) => {
    const title = (n.title || 'Sans titre').trim();
    const rawBody = (n.content || '').trim();
    // Avoid duplicating top H1 if the note already opens with its exact title
    const firstLine = rawBody.split(/\r?\n/, 1)[0]?.trim() || '';
    const hasMatchingH1 =
      firstLine.toLowerCase() === `# ${title}`.toLowerCase();

    out.push(`## ${idx + 1}. ${title}`, '');
    if (hasMatchingH1) {
      const rest = rawBody.split(/\r?\n/).slice(1).join('\n').trim();
      out.push(rest || '_Note vide._');
    } else {
      out.push(rawBody || '_Note vide._');
    }
    if (idx < eligible.length - 1) {
      out.push('', '---', '');
    }
  });

  return `${out.join('\n')}\n`;
}

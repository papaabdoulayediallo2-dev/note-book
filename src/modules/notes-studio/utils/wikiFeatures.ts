import type { NoteRecord } from '../types';
import { extractNoteSectionMarkdown } from './markdownEngine.ts';

export interface NoteProperties {
  status: string;
  priority: string;
  dueDate: string;
  raw: Record<string, string>;
}

const PROPERTY_SKIP_KEYS = new Set([
  'http',
  'https',
  'ftp',
  'mailto',
  'badge',
  'progress',
  'kbd',
  'color',
]);

export function parseNoteProperties(content: string): NoteProperties {
  const raw: Record<string, string> = {};
  const lines = content.split(/\r?\n/);

  // 1. Optional YAML Frontmatter block at start
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') break;
      const m = lines[i].match(/^([A-Za-z0-9_À-ÿ-]+)\s*:\s*(.+)$/);
      if (m) {
        raw[m[1].trim().toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, '');
      }
    }
  }

  // 2. Inline Bear/Obsidian properties `key:: value` outside code blocks
  let inFence = false;
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('```') || t.startsWith('~~~')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = t.match(/^([A-Za-z0-9_À-ÿ-]+)::\s*(.+)$/);
    if (m) {
      const k = m[1].trim().toLowerCase();
      if (!PROPERTY_SKIP_KEYS.has(k)) {
        raw[k] = m[2].trim();
      }
    }
  }

  const statusRaw = raw['statut'] ?? raw['status'] ?? raw['etat'] ?? raw['état'] ?? 'À faire';
  const priorityRaw = raw['priorite'] ?? raw['priorité'] ?? raw['priority'] ?? 'Moyenne';
  const dueDate = raw['echeance'] ?? raw['échéance'] ?? raw['date'] ?? raw['due'] ?? '';

  return {
    status: normalizeStatusLabel(statusRaw),
    priority: normalizePriorityLabel(priorityRaw),
    dueDate,
    raw,
  };
}

export function normalizeStatusLabel(raw: string): string {
  const low = raw.trim().toLowerCase();
  if (low.includes('cours') || low.includes('progress') || low === 'doing') return 'En cours';
  if (low.includes('revue') || low.includes('review') || low.includes('test')) return 'En revue';
  if (low.includes('term') || low.includes('done') || low.includes('fini') || low.includes('valid')) {
    return 'Terminé';
  }
  if (low.includes('faire') || low.includes('todo') || low === 'open') return 'À faire';
  return raw.trim() || 'À faire';
}

export function normalizePriorityLabel(raw: string): string {
  const low = raw.trim().toLowerCase();
  if (low.includes('haut') || low.includes('high') || low.includes('urg') || low === 'p1') return 'Haute';
  if (low.includes('bass') || low.includes('low') || low === 'p3') return 'Basse';
  return 'Moyenne';
}

export function setNoteProperty(content: string, key: string, value: string): string {
  const lines = content.split(/\r?\n/);
  const keyLower = key.trim().toLowerCase();

  // Check inline `key:: ...` first
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^([A-Za-z0-9_À-ÿ-]+)::\s*(.*)$/);
    if (m && m[1].trim().toLowerCase() === keyLower) {
      lines[i] = `${key}:: ${value}`;
      return lines.join('\n');
    }
  }

  // Check YAML frontmatter if present
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        lines.splice(i, 0, `${key}: ${value}`);
        return lines.join('\n');
      }
      const m = lines[i].match(/^([A-Za-z0-9_À-ÿ-]+)\s*:\s*(.*)$/);
      if (m && m[1].trim().toLowerCase() === keyLower) {
        lines[i] = `${key}: ${value}`;
        return lines.join('\n');
      }
    }
  }

  // Otherwise insert clean inline property at top
  return `${key}:: ${value}\n${content}`.trimEnd();
}

// ── Flashcards & SM-2 Spaced Repetition ─────────────────────────────────────

export interface FlashcardItem {
  id: string;
  noteId: string;
  noteTitle: string;
  question: string;
  answer: string;
}

export interface FlashcardProgress {
  repetitions: number;
  intervalDays: number;
  ease: number;
  dueAt: number;
}

const META_PROP_KEYS = new Set([
  'statut',
  'status',
  'etat',
  'état',
  'priorite',
  'priorité',
  'priority',
  'echeance',
  'échéance',
  'due',
  'date',
  'assignee',
  'auteur',
  'author',
  'tag',
  'tags',
]);

export function extractFlashcards(notes: NoteRecord[], activeNoteId?: string | null): FlashcardItem[] {
  const out: FlashcardItem[] = [];
  for (const n of notes) {
    if (n.is_trashed || n.is_locked) continue;
    if (activeNoteId && n.id !== activeNoteId) continue;

    const lines = n.content.split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      if (raw.startsWith('```') || raw.startsWith('~~~')) {
        inFence = !inFence;
        continue;
      }
      if (inFence || !raw) continue;

      // Syntax 1: Single line `Question :: Réponse`
      const sepIdx = raw.indexOf('::');
      if (sepIdx > 0) {
        const left = raw.slice(0, sepIdx).trim();
        const right = raw.slice(sepIdx + 2).trim();
        if (left && right && !META_PROP_KEYS.has(left.toLowerCase()) && !raw.includes('http://') && !raw.includes('https://')) {
          out.push({
            id: `${n.id}:${i}`,
            noteId: n.id,
            noteTitle: n.title || 'Sans titre',
            question: left,
            answer: right,
          });
          continue;
        }
      }

      // Syntax 2: `Q: ...` followed by `R: ...` / `A: ...`
      const qMatch = raw.match(/^(?:Q|Question)\s*:\s*(.+)$/i);
      if (qMatch && i + 1 < lines.length) {
        const aMatch = lines[i + 1].trim().match(/^(?:R|A|Réponse|Reponse|Answer)\s*:\s*(.+)$/i);
        if (aMatch) {
          out.push({
            id: `${n.id}:${i}`,
            noteId: n.id,
            noteTitle: n.title || 'Sans titre',
            question: qMatch[1].trim(),
            answer: aMatch[1].trim(),
          });
          i += 1;
        }
      }
    }
  }
  return out;
}

/**
 * SM-2 review scheduler.
 * `quality`: 0 = À revoir, 1 = Difficile, 2 = Bien, 3 = Facile
 */
export function scheduleFlashcardReview(
  prev: FlashcardProgress | undefined,
  quality: 0 | 1 | 2 | 3,
  nowMs = Date.now(),
): FlashcardProgress {
  const ease = prev?.ease ?? 2.5;
  const reps = prev?.repetitions ?? 0;
  const prevInt = prev?.intervalDays ?? 1;

  if (quality === 0) {
    return {
      repetitions: 0,
      intervalDays: 0,
      ease: Math.max(1.3, ease - 0.2),
      dueAt: nowMs + 60_000, // retry in 1 minute
    };
  }

  let nextInt = 1;
  if (reps === 0) nextInt = quality === 3 ? 3 : 1;
  else if (reps === 1) nextInt = quality === 1 ? 2 : quality === 3 ? 6 : 4;
  else {
    const mult = quality === 1 ? 1.2 : quality === 3 ? ease * 1.3 : ease;
    nextInt = Math.max(1, Math.round(prevInt * mult));
  }

  const nextEase = Math.max(1.3, ease + (quality === 3 ? 0.15 : quality === 1 ? -0.1 : 0));
  return {
    repetitions: reps + 1,
    intervalDays: nextInt,
    ease: Number(nextEase.toFixed(2)),
    dueAt: nowMs + nextInt * 86_400_000,
  };
}

// ── Slideshow Presentation Splitter ─────────────────────────────────────────

export interface SlideItem {
  index: number;
  title: string;
  markdown: string;
}

export function splitNoteIntoSlides(markdown: string, noteTitle: string): SlideItem[] {
  const lines = markdown.split(/\r?\n/);
  const hrChunks: string[][] = [[]];
  let inFence = false;

  for (const line of lines) {
    const trim = line.trim();
    if (trim.startsWith('```') || trim.startsWith('~~~')) {
      inFence = !inFence;
    }
    if (!inFence && /^(-{3,}|\*{3,}|_{3,})$/.test(trim)) {
      hrChunks.push([]);
    } else {
      hrChunks[hrChunks.length - 1].push(line);
    }
  }

  const nonEmptyHr = hrChunks
    .map((chunk) => chunk.join('\n').trim())
    .filter(Boolean);

  if (nonEmptyHr.length > 1) {
    return nonEmptyHr.map((md, idx) => {
      const hm = md.match(/^#{1,3}\s+(.+)$/m);
      return {
        index: idx,
        title: hm ? hm[1].trim() : idx === 0 ? noteTitle : `Slide ${idx + 1}`,
        markdown: md,
      };
    });
  }

  // Fallback: split by H1/H2 headings
  const headingChunks: string[][] = [[]];
  inFence = false;
  for (const line of lines) {
    const trim = line.trim();
    if (trim.startsWith('```') || trim.startsWith('~~~')) {
      inFence = !inFence;
    }
    if (!inFence && /^#{1,2}\s+/.test(trim) && headingChunks[headingChunks.length - 1].some((l) => l.trim() !== '')) {
      headingChunks.push([line]);
    } else {
      headingChunks[headingChunks.length - 1].push(line);
    }
  }

  const slides = headingChunks
    .map((c) => c.join('\n').trim())
    .filter(Boolean)
    .map((md, idx) => {
      const hm = md.match(/^#{1,3}\s+(.+)$/m);
      return {
        index: idx,
        title: hm ? hm[1].trim() : noteTitle,
        markdown: md,
      };
    });

  return slides.length > 0 ? slides : [{ index: 0, title: noteTitle, markdown }];
}

// ── Boolean + Fuzzy Search & Highlighted Snippets ───────────────────────────

function levenshteinBounded(a: string, b: string, maxDist = 1): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const cur = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = cur;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[b.length];
}

function haystackMatchesToken(haystackLower: string, words: string[], tok: string): boolean {
  if (!tok) return true;
  if (haystackLower.includes(tok)) return true;
  if (tok.length >= 5) {
    return words.some((w) => w.length >= 4 && levenshteinBounded(w, tok, 1) <= 1);
  }
  return false;
}

export interface SearchSnippet {
  before: string;
  match: string;
  after: string;
  source: 'title' | 'body' | 'ocr';
}

export function extractHighlightedSnippet(note: NoteRecord, rawQuery: string): SearchSnippet | null {
  const cleanTokens = rawQuery
    .replace(/"([^"]+)"/g, '$1')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(
      (t) =>
        t &&
        !['AND', 'OR', 'NOT'].includes(t.toUpperCase()) &&
        !t.startsWith('-') &&
        !t.startsWith('@') &&
        !t.startsWith('#'),
    );
  if (cleanTokens.length === 0) return null;

  const findInText = (text: string, source: 'title' | 'body' | 'ocr'): SearchSnippet | null => {
    const low = text.toLowerCase();
    for (const tok of cleanTokens) {
      const idx = low.indexOf(tok.toLowerCase());
      if (idx !== -1) {
        const start = Math.max(0, idx - 34);
        const end = Math.min(text.length, idx + tok.length + 52);
        return {
          before: (start > 0 ? '…' : '') + text.slice(start, idx),
          match: text.slice(idx, idx + tok.length),
          after: text.slice(idx + tok.length, end) + (end < text.length ? '…' : ''),
          source,
        };
      }
    }
    return null;
  };

  if (note.is_locked) return null;
  const inBody = findInText(note.content, 'body');
  if (inBody) return inBody;
  const ocrText = note.attachments.map((a) => a.ocr_text).filter(Boolean).join(' ');
  if (ocrText) {
    const inOcr = findInText(ocrText, 'ocr');
    if (inOcr) return inOcr;
  }
  return findInText(note.title, 'title');
}

export function matchesBooleanFuzzyText(note: NoteRecord, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const ocrJoined = note.attachments.map((a) => `${a.name} ${a.ocr_text}`).join(' ');
  const combined = `${note.title}\n${note.content}\n${ocrJoined}\n${note.tags.map((t) => `#${t}`).join(' ')}`;
  const hayLower = combined.toLowerCase();
  const words = hayLower.split(/[^\p{L}\p{N}_]+/u).filter(Boolean);

  // Split by explicit ` OR ` branches
  const orBranches = q.split(/\s+OR\s+/i);
  return orBranches.some((branch) => {
    const tokens = branch.match(/-?"[^"]+"|\S+/g) ?? [];
    let negateNext = false;
    for (const rawTok of tokens) {
      const up = rawTok.toUpperCase();
      if (up === 'AND') continue;
      if (up === 'NOT') {
        negateNext = true;
        continue;
      }
      if (rawTok.startsWith('@') || rawTok.startsWith('#') || rawTok.startsWith('-#')) {
        negateNext = false;
        continue;
      }
      const isNeg = negateNext || rawTok.startsWith('-');
      negateNext = false;
      const clean = rawTok.replace(/^-/, '').replace(/^"|"$/g, '').trim().toLowerCase();
      if (!clean) continue;
      const hit = haystackMatchesToken(hayLower, words, clean);
      if (isNeg && hit) return false;
      if (!isNeg && !hit) return false;
    }
    return true;
  });
}

// ── Vault Audit & Maintenance ────────────────────────────────────────────────

export interface BrokenWikiLinkIssue {
  sourceId: string;
  sourceTitle: string;
  raw: string;
  target: string;
  section?: string;
  isTransclusion: boolean;
}

export interface UnreferencedAttachmentIssue {
  noteId: string;
  noteTitle: string;
  attachmentId: string;
  name: string;
  sizeBytes: number;
}

export interface DuplicateNoteGroup {
  reason: 'same_title' | 'same_content';
  label: string;
  notes: Array<{ id: string; title: string; updatedAt: string }>;
}

export interface VaultAuditReport {
  brokenLinks: BrokenWikiLinkIssue[];
  unlinkedAttachments: UnreferencedAttachmentIssue[];
  duplicates: DuplicateNoteGroup[];
}

export function auditNotesVault(notes: NoteRecord[]): VaultAuditReport {
  const active = notes.filter((n) => !n.is_trashed);
  const byTitle = new Map<string, NoteRecord>();
  for (const n of active) {
    byTitle.set(n.title.trim().toLowerCase(), n);
    byTitle.set(n.id.toLowerCase(), n);
  }

  const brokenLinks: BrokenWikiLinkIssue[] = [];
  const linkRe = /(!?)\[\[([^\[\]\r\n|]+?)(?:#([^\]\r\n|]+))?(?:\|[^\]\r\n]*)?\]\]/g;

  for (const n of active) {
    if (n.is_locked) continue;
    linkRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = linkRe.exec(n.content)) !== null) {
      const target = m[2].trim();
      const section = m[3]?.trim() || undefined;
      const resolved = byTitle.get(target.toLowerCase());
      if (!resolved) {
        brokenLinks.push({
          sourceId: n.id,
          sourceTitle: n.title || 'Sans titre',
          raw: m[0],
          target,
          section,
          isTransclusion: m[1] === '!',
        });
      } else if (section && !resolved.is_locked && !extractNoteSectionMarkdown(resolved.content, section)) {
        brokenLinks.push({
          sourceId: n.id,
          sourceTitle: n.title || 'Sans titre',
          raw: m[0],
          target,
          section,
          isTransclusion: m[1] === '!',
        });
      }
    }
  }

  const unlinkedAttachments: UnreferencedAttachmentIssue[] = [];
  for (const n of active) {
    if (n.is_locked || n.attachments.length === 0) continue;
    const low = n.content.toLowerCase();
    for (const att of n.attachments) {
      const nameLow = att.name.toLowerCase();
      const idLow = att.id.toLowerCase();
      if (!low.includes(nameLow) && !low.includes(idLow)) {
        unlinkedAttachments.push({
          noteId: n.id,
          noteTitle: n.title || 'Sans titre',
          attachmentId: att.id,
          name: att.name,
          sizeBytes: att.size_bytes,
        });
      }
    }
  }

  const duplicates: DuplicateNoteGroup[] = [];
  const titleBuckets = new Map<string, NoteRecord[]>();
  const contentBuckets = new Map<string, NoteRecord[]>();

  for (const n of active) {
    const tKey = n.title.trim().toLowerCase();
    if (tKey) {
      const arr = titleBuckets.get(tKey) ?? [];
      arr.push(n);
      titleBuckets.set(tKey, arr);
    }
    const cKey = n.content.trim();
    if (!n.is_locked && cKey.length >= 24) {
      const arr = contentBuckets.get(cKey) ?? [];
      arr.push(n);
      contentBuckets.set(cKey, arr);
    }
  }

  for (const [key, list] of titleBuckets.entries()) {
    if (list.length > 1) {
      duplicates.push({
        reason: 'same_title',
        label: `Titre en double : « ${key} »`,
        notes: list.map((x) => ({ id: x.id, title: x.title, updatedAt: x.updated_at })),
      });
    }
  }

  for (const [key, list] of contentBuckets.entries()) {
    if (list.length > 1) {
      duplicates.push({
        reason: 'same_content',
        label: `Contenu identique (${key.slice(0, 42)}…)`,
        notes: list.map((x) => ({ id: x.id, title: x.title, updatedAt: x.updated_at })),
      });
    }
  }

  return { brokenLinks, unlinkedAttachments, duplicates };
}

export interface SlashCommandItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  action: 'insert' | 'modal_math' | 'modal_code' | 'modal_table' | 'modal_sticky';
  snippet?: string;
}

export const SLASH_COMMAND_ITEMS: SlashCommandItem[] = [
  { id: 'h2', label: 'Titre H2', hint: 'Section', keywords: 'titre heading h2', action: 'insert', snippet: '## Titre de section\n' },
  { id: 'todo', label: 'Liste de tâches', hint: '- [ ] ...', keywords: 'tache todo checklist case', action: 'insert', snippet: '- [ ] À faire\n' },
  { id: 'callout', label: 'Bloc Callout Info', hint: '> [!INFO]', keywords: 'callout info note tip warning', action: 'insert', snippet: '> [!INFO] À retenir\n> Contenu important ici.\n' },
  { id: 'table', label: 'Tableau intelligent', hint: 'Colonnes + =SUM()', keywords: 'tableau table grille sum avg', action: 'modal_table' },
  { id: 'math', label: 'Formule LaTeX', hint: '$$ ... $$', keywords: 'math formule latex equation sigma', action: 'modal_math' },
  { id: 'code', label: 'Bloc de code', hint: '68+ langages', keywords: 'code snippet sql python rust plsql', action: 'modal_code' },
  { id: 'mermaid', label: 'Diagramme Mermaid', hint: 'flowchart LR', keywords: 'mermaid graphe diagramme flux', action: 'insert', snippet: '\n```mermaid\nflowchart LR\n  A[Début] --> B[Action]\n```\n' },
  { id: 'transclusion', label: 'Transclusion ![[Note]]', hint: 'Inclure une section', keywords: 'transclusion embed inclure wikilink', action: 'insert', snippet: '![[Titre de la note#Section]]' },
  { id: 'flashcard', label: 'Flashcard Q :: R', hint: 'Révision SM-2', keywords: 'flashcard carte question reponse anki', action: 'insert', snippet: 'Question :: Réponse\n' },
  { id: 'slide', label: 'Séparateur Diapo (---)', hint: 'Nouvelle slide', keywords: 'slide diapo presentation separateur hr', action: 'insert', snippet: '\n---\n\n## Titre de la diapositive\n' },
  { id: 'meta', label: 'Propriété Base/Kanban', hint: 'statut:: En cours', keywords: 'statut priorite yaml propriete base kanban', action: 'insert', snippet: 'statut:: En cours\npriorite:: Normale\n' },
  { id: 'sticky', label: 'Post-it visuel', hint: 'Note adhésive', keywords: 'post-it sticky couleur memo', action: 'modal_sticky' },
  { id: 'synced', label: 'Bloc synchronisé', hint: ':::synced id', keywords: 'synced bloc synchronise notion', action: 'insert', snippet: `:::synced sync_${Math.random().toString(36).slice(2, 7)} Bloc partagé\nContenu synchronisé sur toutes les pages.\n:::\n` },
  { id: 'embed', label: 'Embed interactif', hint: 'YouTube, Figma, Maps...', keywords: 'embed youtube figma loom maps codepen miro', action: 'insert', snippet: '[embed:https://www.youtube.com/watch?v=dQw4w9WgXcQ]\n' },
  { id: 'actionbtn', label: 'Bouton d’automatisation', hint: 'Action cliquable', keywords: 'bouton action automatisation journal tache', action: 'insert', snippet: '[action-btn:+ Ajouter une tâche|add_task|- [ ] Nouvelle action]\n' },
  { id: 'remind', label: 'Rappel programmé @remind', hint: 'Notification desktop', keywords: 'rappel remind alarme notification heure', action: 'insert', snippet: `@remind(${new Date(Date.now() + 3600_000).toISOString().slice(0, 16).replace('T', ' ')}) ` },
];

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMAND_ITEMS;
  return SLASH_COMMAND_ITEMS.filter(
    (item) =>
      item.id.includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.keywords.includes(q),
  );
}

export interface DynamicEmbedInfo {
  provider: string;
  embedUrl: string | null;
  originalUrl: string;
}

export function resolveDynamicEmbed(rawUrl: string): DynamicEmbedInfo {
  const clean = rawUrl.trim();
  if (!/^https?:\/\//i.test(clean)) {
    return { provider: 'Lien', embedUrl: null, originalUrl: clean };
  }
  try {
    const u = new URL(clean);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('youtube.com') || host === 'youtu.be') {
      const vid = host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v');
      if (vid) {
        return {
          provider: 'YouTube',
          embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(vid)}`,
          originalUrl: clean,
        };
      }
    }
    if (host.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return { provider: 'Vimeo', embedUrl: `https://player.vimeo.com/video/${id}`, originalUrl: clean };
    }
    if (host.includes('figma.com')) {
      return {
        provider: 'Figma',
        embedUrl: `https://www.figma.com/embed?embed_host=cryptinel&url=${encodeURIComponent(clean)}`,
        originalUrl: clean,
      };
    }
    if (host.includes('loom.com') && u.pathname.includes('/share/')) {
      const id = u.pathname.split('/share/')[1]?.split('/')[0];
      if (id) return { provider: 'Loom', embedUrl: `https://www.loom.com/embed/${id}`, originalUrl: clean };
    }
    if (host.includes('codepen.io')) {
      return { provider: 'CodePen', embedUrl: clean.replace('/pen/', '/embed/'), originalUrl: clean };
    }
    if (host.includes('miro.com')) {
      return { provider: 'Miro', embedUrl: clean.replace('/board/', '/live-embed/'), originalUrl: clean };
    }
    if (host.includes('google.com') && u.pathname.includes('/maps')) {
      return {
        provider: 'Google Maps',
        embedUrl: clean.includes('output=embed') ? clean : `${clean}${clean.includes('?') ? '&' : '?'}output=embed`,
        originalUrl: clean,
      };
    }
    if (host.includes('drive.google.com') && u.pathname.includes('/file/d/')) {
      const id = u.pathname.split('/file/d/')[1]?.split('/')[0];
      if (id) return { provider: 'Google Drive', embedUrl: `https://drive.google.com/file/d/${id}/preview`, originalUrl: clean };
    }
    if (host === 'x.com' || host.includes('twitter.com')) {
      return {
        provider: 'X / Twitter',
        embedUrl: `https://twitframe.com/show?url=${encodeURIComponent(clean)}`,
        originalUrl: clean,
      };
    }
    return { provider: host, embedUrl: clean, originalUrl: clean };
  } catch {
    return { provider: 'Embed', embedUrl: null, originalUrl: clean };
  }
}

export interface ScheduledReminderItem {
  key: string;
  noteId: string;
  noteTitle: string;
  dateTimeStr: string;
  dueMs: number;
  lineText: string;
}

export function extractDueReminders(notes: NoteRecord[]): ScheduledReminderItem[] {
  const out: ScheduledReminderItem[] = [];
  for (const n of notes) {
    if (n.is_trashed || n.is_locked) continue;
    const lines = n.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/@remind\(([^)\n]{4,32})\)/i);
      if (!m) continue;
      const dtStr = m[1].trim();
      const iso = dtStr.includes(' ') && !dtStr.includes('T') ? dtStr.replace(' ', 'T') : dtStr.length === 10 ? `${dtStr}T09:00:00` : dtStr;
      const ms = Date.parse(iso);
      if (!Number.isFinite(ms)) continue;
      out.push({
        key: `${n.id}:${i}:${dtStr}`,
        noteId: n.id,
        noteTitle: n.title || 'Sans titre',
        dateTimeStr: dtStr,
        dueMs: ms,
        lineText: lines[i].replace(m[0], '').trim() || 'Rappel programmé',
      });
    }
  }
  return out.sort((a, b) => a.dueMs - b.dueMs);
}

export function resolveNoteByTitleOrAlias(notes: NoteRecord[], target: string): NoteRecord | undefined {
  const tLc = target.trim().toLowerCase();
  if (!tLc) return undefined;
  return notes.find(
    (n) =>
      !n.is_trashed &&
      (n.title.toLowerCase() === tLc ||
        n.id.toLowerCase() === tLc ||
        (n.aliases ?? []).some((a) => a.trim().toLowerCase() === tLc)),
  );
}

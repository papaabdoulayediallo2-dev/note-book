import type { NoteRecord } from '../types';
import {
  extractClozeMatchesInLine,
  extractNoteSectionMarkdown,
  parseQcmBlock,
  splitFlashcardLine,
} from './markdownEngine.ts';
import {
  parseDossierProgressifBlock,
  parseOcclusionBlock,
  type OcclusionBox,
  type OcclusionMode,
} from './medicalSuiteEngine.ts';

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
  let fenceChar = '';
  let fenceLen = 0;
  for (const line of lines) {
    const t = line.trim();
    const fm = t.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        continue;
      }
      if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && t.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) continue;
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
  kind?: 'qa' | 'cloze' | 'qcm' | 'occlusion';
  choices?: string[];
  correctChoices?: string[];
  explanation?: string;
  occlusion?: {
    imageSrc: string;
    title: string;
    mode: OcclusionMode;
    boxes: OcclusionBox[];
    targetBoxId: string;
    targetIdx: number;
  };
}

export interface FlashcardProgress {
  repetitions: number;
  intervalDays: number;
  ease: number;
  dueAt: number;
}

export function extractFlashcards(notes: NoteRecord[], activeNoteId?: string | null): FlashcardItem[] {
  const out: FlashcardItem[] = [];
  for (const n of notes) {
    if (n.is_trashed || n.is_locked) continue;
    if (activeNoteId && n.id !== activeNoteId) continue;

    const lines = n.content.split(/\r?\n/);
    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;
    let fenceLang = '';
    let fenceStartLine = 0;
    let fenceBuf: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();
      const fm = raw.match(/^(`{3,}|~{3,})/);
      if (fm) {
        if (!inFence) {
          inFence = true;
          fenceChar = fm[1][0];
          fenceLen = fm[1].length;
          fenceLang = raw.slice(fm[1].length).trim().toLowerCase();
          fenceStartLine = i;
          fenceBuf = [];
          continue;
        } else if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && raw.slice(fm[1].length).trim() === '') {
          if (fenceLang === 'qcm' || fenceLang === 'quiz') {
            const qcmList = parseQcmBlock(fenceBuf.join('\n'));
            qcmList.forEach((q, qIdx) => {
              const correctList = q.options.filter((o) => o.isCorrect).map((o) => o.text);
              const fallbackAns = correctList[0] ?? q.options[0]?.text ?? '';
              out.push({
                id: `${n.id}:${fenceStartLine}:qcm${qIdx}`,
                noteId: n.id,
                noteTitle: n.title || 'Sans titre',
                question: q.question,
                answer: correctList.length > 0 ? correctList.join(' ; ') : fallbackAns,
                kind: 'qcm',
                choices: q.options.map((o) => o.text),
                correctChoices: correctList,
                explanation: q.explanation,
              });
            });
          } else if (fenceLang === 'occlusion') {
            const occ = parseOcclusionBlock(fenceBuf.join('\n'));
            if (occ) {
              const seenGroups = new Set<string>();
              occ.boxes.forEach((box, bIdx) => {
                const grp = box.group?.trim();
                if (grp) {
                  if (seenGroups.has(grp)) return;
                  seenGroups.add(grp);
                  const grpBoxes = occ.boxes.filter((b) => b.group?.trim() === grp);
                  const labels = Array.from(new Set(grpBoxes.map((b, i) => b.label.trim() || `Zone #${i + 1}`)));
                  out.push({
                    id: `${n.id}:${fenceStartLine}:occ:grp:${grp}`,
                    noteId: n.id,
                    noteTitle: n.title || 'Sans titre',
                    question: `${occ.title} — Groupe [${grp}] (${grpBoxes.length} zones)${box.hint ? ` (${box.hint})` : ''}`,
                    answer: labels.join(' / '),
                    kind: 'occlusion',
                    occlusion: {
                      imageSrc: occ.image,
                      title: occ.title,
                      mode: occ.mode,
                      boxes: occ.boxes,
                      targetBoxId: box.id,
                      targetIdx: bIdx,
                    },
                  });
                  return;
                }
                const ans = box.label.trim() || `Zone #${bIdx + 1}`;
                out.push({
                  id: `${n.id}:${fenceStartLine}:occ:${box.id}`,
                  noteId: n.id,
                  noteTitle: n.title || 'Sans titre',
                  question: `${occ.title} — Identifier la zone #${bIdx + 1}${box.hint ? ` (${box.hint})` : ''}`,
                  answer: ans,
                  kind: 'occlusion',
                  occlusion: {
                    imageSrc: occ.image,
                    title: occ.title,
                    mode: occ.mode,
                    boxes: occ.boxes,
                    targetBoxId: box.id,
                    targetIdx: bIdx,
                  },
                });
              });
            }
          } else if (fenceLang === 'dp' || fenceLang === 'dossier') {
            const dp = parseDossierProgressifBlock(fenceBuf.join('\n'));
            if (dp) {
              dp.questions.forEach((q, qIdx) => {
                const correctList = q.options.filter((o) => o.isCorrect).map((o) => o.text);
                const fallbackAns = correctList[0] ?? q.options[0]?.text ?? '';
                out.push({
                  id: `${n.id}:${fenceStartLine}:dp${qIdx}`,
                  noteId: n.id,
                  noteTitle: n.title || 'Sans titre',
                  question: `[${dp.title}] ${q.label ?? `Q${qIdx + 1}`} — ${q.question}`,
                  answer: correctList.length > 0 ? correctList.join(' ; ') : fallbackAns,
                  kind: 'qcm',
                  choices: q.options.map((o) => o.text),
                  correctChoices: correctList,
                  explanation: q.explanation,
                });
              });
            }
          }
          inFence = false;
          fenceChar = '';
          fenceLen = 0;
          fenceLang = '';
          fenceBuf = [];
          continue;
        }
      }
      if (inFence) {
        fenceBuf.push(lines[i]);
        continue;
      }
      if (!raw) continue;

      // Syntax 1: Single line `Question :: Réponse`
      const split = splitFlashcardLine(raw);
      if (split) {
        out.push({
          id: `${n.id}:${i}`,
          noteId: n.id,
          noteTitle: n.title || 'Sans titre',
          question: split.question,
          answer: split.answer,
          kind: 'qa',
        });
        continue;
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
            kind: 'qa',
          });
          i += 1;
          continue;
        }
      }

      // Syntax 3: Cloze deletion `{{réponse}}` or `{{c1::réponse}}` (supports nested `{...}` LaTeX braces)
      const clozes = extractClozeMatchesInLine(raw);
      if (clozes.length > 0) {
        clozes.forEach((cm, cIdx) => {
          const maskedRaw =
            raw.slice(0, cm.start) + '[____]' + raw.slice(cm.end);
          const allOtherClozes = extractClozeMatchesInLine(maskedRaw);
          let masked = maskedRaw;
          for (let k = allOtherClozes.length - 1; k >= 0; k -= 1) {
            const other = allOtherClozes[k];
            masked = masked.slice(0, other.start) + other.answer + masked.slice(other.end);
          }
          out.push({
            id: `${n.id}:${i}:c${cIdx}`,
            noteId: n.id,
            noteTitle: n.title || 'Sans titre',
            question: masked,
            answer: cm.answer,
            kind: 'cloze',
          });
        });
      }
    }
  }
  return out;
}

export function buildFlashcardQuizOptions(
  target: FlashcardItem,
  allCards: FlashcardItem[],
  count = 4,
): string[] {
  if (target.kind === 'qcm' && target.choices && target.choices.length >= 2) {
    return target.choices;
  }
  const pool = Array.from(
    new Set(
      allCards
        .filter((c) => c.id !== target.id && c.answer.trim().toLowerCase() !== target.answer.trim().toLowerCase())
        .map((c) => c.answer.trim()),
    ),
  );
  // Deterministic Fisher-Yates using seed from card id
  let seed = 0;
  for (let i = 0; i < target.id.length; i += 1) seed = (seed * 31 + target.id.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const distractors = pool.slice(0, count - 1);
  const fallbackPool = ['Aucune des réponses', 'Non défini (∅)', 'Propriété fausse', 'Impossible à déterminer'];
  let fIdx = 0;
  while (distractors.length < count - 1 && fIdx < fallbackPool.length) {
    const cand = fallbackPool[fIdx++];
    if (cand.toLowerCase() !== target.answer.trim().toLowerCase() && !distractors.includes(cand)) {
      distractors.push(cand);
    }
  }
  const choices = [target.answer.trim(), ...distractors];
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export function exportFlashcardsToAnkiTsv(cards: FlashcardItem[]): string {
  const escField = (v: string) => v.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  const header = ['#separator:tab', '#html:true', '#tags column:3'];
  const rows = cards.map((c) => {
    const tag = c.noteTitle.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_') || 'NoteBook';
    return `${escField(c.question)}\t${escField(c.answer)}\t${tag}`;
  });
  return [...header, ...rows].join('\n');
}

export function parseAnkiTsvCsvToMarkdown(raw: string): Array<{ question: string; answer: string }> {
  const out: Array<{ question: string; answer: string }> = [];
  let explicitSep: string | null = null;
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const tr = line.trim();
    if (!tr) continue;
    if (tr.startsWith('#separator:')) {
      const val = tr.slice('#separator:'.length).trim().toLowerCase();
      explicitSep = val === 'comma' ? ',' : val === 'semicolon' ? ';' : '\t';
      continue;
    }
    if (tr.startsWith('#')) continue;
    const cols = explicitSep && tr.includes(explicitSep)
      ? tr.split(explicitSep)
      : tr.includes('\t')
        ? tr.split('\t')
        : tr.includes(';')
          ? tr.split(';')
          : tr.split(',');
    if (cols.length < 2) continue;
    const q = cols[0].replace(/^"|"$/g, '').replace(/<br\s*\/?>/gi, ' ').trim();
    const a = cols[1].replace(/^"|"$/g, '').replace(/<br\s*\/?>/gi, ' ').trim();
    if (q && a) out.push({ question: q, answer: a });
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
  speakerNotes?: string;
}

function stripAndExtractSpeakerNotes(rawMd: string): { cleanMd: string; speakerNotes: string } {
  const collected: string[] = [];
  const cleanMd = rawMd
    .replace(/<!--\s*notes?\s*:([\s\S]*?)-->/gi, (_m, body: string) => {
      const tr = body.trim();
      if (tr) collected.push(tr);
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanMd, speakerNotes: collected.join('\n\n') };
}

export function splitNoteIntoSlides(markdown: string, noteTitle: string): SlideItem[] {
  const lines = markdown.split(/\r?\n/);
  const hrChunks: string[][] = [[]];
  let fenceChar = '';
  let fenceLen = 0;

  for (const line of lines) {
    const trim = line.trim();
    const fm = trim.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
      } else if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && trim.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
      }
    }
    if (!fenceChar && /^(-{3,}|\*{3,}|_{3,})$/.test(trim)) {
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
      const { cleanMd, speakerNotes } = stripAndExtractSpeakerNotes(md);
      const hm = cleanMd.match(/^#{1,3}\s+(.+)$/m);
      return {
        index: idx,
        title: hm ? hm[1].trim() : idx === 0 ? noteTitle : `Slide ${idx + 1}`,
        markdown: cleanMd || md,
        speakerNotes: speakerNotes || undefined,
      };
    });
  }

  // Fallback: split by H1/H2 headings
  const headingChunks: string[][] = [[]];
  fenceChar = '';
  fenceLen = 0;
  for (const line of lines) {
    const trim = line.trim();
    const fm = trim.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
      } else if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && trim.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
      }
    }
    if (!fenceChar && /^#{1,2}\s+/.test(trim) && headingChunks[headingChunks.length - 1].some((l) => l.trim() !== '')) {
      headingChunks.push([line]);
    } else {
      headingChunks[headingChunks.length - 1].push(line);
    }
  }

  const slides = headingChunks
    .map((c) => c.join('\n').trim())
    .filter(Boolean)
    .map((md, idx) => {
      const { cleanMd, speakerNotes } = stripAndExtractSpeakerNotes(md);
      const hm = cleanMd.match(/^#{1,3}\s+(.+)$/m);
      return {
        index: idx,
        title: hm ? hm[1].trim() : noteTitle,
        markdown: cleanMd || md,
        speakerNotes: speakerNotes || undefined,
      };
    });

  if (slides.length > 0) return slides;
  const single = stripAndExtractSpeakerNotes(markdown);
  return [{ index: 0, title: noteTitle, markdown: single.cleanMd || markdown, speakerNotes: single.speakerNotes || undefined }];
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
  action: 'insert' | 'modal_math' | 'modal_code' | 'modal_table' | 'modal_sticky' | 'modal_medical' | 'modal_occlusion';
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
  { id: 'plot', label: 'Graphique mathématique', hint: 'plot: sin(x) / polaire', keywords: 'plot courbe fonction graphique math polaire parametrique', action: 'insert', snippet: '\n```plot\nxmin=-6\nxmax=6\nsin(x)\n0.2*x^2 - 1\n```\n' },
  { id: 'plot3d', label: 'Surface 3D z=f(x,y)', hint: 'plot3d: sin(r)', keywords: 'plot3d 3d surface courbe z', action: 'insert', snippet: '\n```plot3d\nxmin=-3\nxmax=3\nymin=-3\nymax=3\nz = sin(sqrt(x^2 + y^2))\n```\n' },
  { id: 'chart', label: 'Graphique TP / Données', hint: 'chart: bar/pie/scatter', keywords: 'chart barres camembert nuage regression tp donnees', action: 'insert', snippet: '\n```chart\ntype=scatter\ntitle=Mesures TP\nregression=true\n1, 2.1\n2, 4.3\n3, 6.2\n4, 8.5\n```\n' },
  { id: 'variation', label: 'Tableau de variations', hint: 'x, f\'(x), f(x)', keywords: 'variation tableau derivee math etude', action: 'insert', snippet: '\n```variation\nx: -∞, 0, +∞\nf\'(x): -, 0, +\nf(x): +∞, ↘, 0, ↗, +∞\n```\n' },
  { id: 'chimie', label: 'Équation chimique', hint: '\\ce{2H2 + O2 -> 2H2O}', keywords: 'chimie mhchem reaction molecule ce', action: 'insert', snippet: '\n$$\\ce{2H2 + O2 -> 2H2O}$$\n' },
  { id: 'circuit', label: 'Schéma circuit / logique', hint: 'V -- R -- LED -- GND', keywords: 'circuit electronique logique and or led resistance', action: 'insert', snippet: '\n```circuit\n[V:5V] -- [R:220Ω] -- [LED] -- [GND]\n```\n' },
  { id: 'transclusion', label: 'Transclusion ![[Note]]', hint: 'Inclure une section', keywords: 'transclusion embed inclure wikilink', action: 'insert', snippet: '![[Titre de la note#Section]]' },
  { id: 'flashcard', label: 'Flashcard Q :: R', hint: 'Révision SM-2', keywords: 'flashcard carte question reponse sm2', action: 'insert', snippet: 'Question :: Réponse\n' },
  { id: 'qcm', label: 'QCM interactif (A–E)', hint: 'Réponses multiples & barème discordances', keywords: 'qcm quiz choix multiples concours medecine', action: 'insert', snippet: '\n```qcm\nQ: Question du QCM ?\n- [x] Proposition A (exacte) :: Justification A\n- [ ] Proposition B (fausse) :: Justification B\n- [x] Proposition C (exacte) :: Justification C\n- [ ] Proposition D (fausse) :: Justification D\n- [ ] Proposition E (fausse) :: Justification E\nExplication: Synthèse de correction.\n```\n' },
  { id: 'dp', label: 'Dossier Progressif (Médecine)', hint: 'Vignette clinique + Q1..Qn verrouillées', keywords: 'dp dossier progressif medecine concours cas clinique', action: 'insert', snippet: '\n```dp\ntitle=DP : Cas clinique\nvignette=Patient de ... ans consultant pour ...\n\n[Q1]\nQuestion: Quel est le diagnostic principal à évoquer ?\n- [x] Proposition A :: Justification A\n- [ ] Proposition B :: Justification B\n- [ ] Proposition C :: Justification C\n- [ ] Proposition D :: Justification D\n- [ ] Proposition E :: Justification E\nExplication: Raisonnement clinique.\n```\n' },
  { id: 'occlusion', label: 'Image Occlusion (Anatomie / Histo)', hint: 'Masquer zones sur schéma', keywords: 'occlusion anatomie histologie schema image cacher', action: 'modal_occlusion' },
  { id: 'clinique', label: 'Atelier Clinique & Constantes Bio', hint: 'Glasgow, DFG, Wells, Gaz du sang', keywords: 'clinique medecine glasgow cockcroft dfg biologique gds', action: 'modal_medical' },
  { id: 'algo', label: 'Algorithme interactif (Tri / Graphe)', hint: 'algo: animation pas à pas', keywords: 'algo algorithme tri quicksort graphe dijkstra animation', action: 'insert', snippet: '\n```algo\n{"kind":"sort","algo":"quicksort","values":[38,27,43,3,9,82,10,55]}\n```\n' },
  { id: 'slide', label: 'Séparateur Diapo (---)', hint: 'Nouvelle slide', keywords: 'slide diapo presentation separateur hr', action: 'insert', snippet: '\n---\n\n## Titre de la diapositive\n' },
  { id: 'page', label: 'Saut de page (Mode Pages)', hint: '<!-- pagebreak -->', keywords: 'page saut feuille a4 pagebreak', action: 'insert', snippet: '\n<!-- pagebreak -->\n\n' },
  { id: 'meta', label: 'Propriété Base/Kanban', hint: 'statut:: En cours', keywords: 'statut priorite yaml propriete base kanban', action: 'insert', snippet: 'statut:: En cours\npriorite:: Normale\n' },
  { id: 'sticky', label: 'Post-it visuel', hint: 'Note adhésive', keywords: 'post-it sticky couleur memo', action: 'modal_sticky' },
  { id: 'synced', label: 'Bloc synchronisé', hint: ':::synced id', keywords: 'synced bloc synchronise notion', action: 'insert', snippet: `:::synced sync_${Math.random().toString(36).slice(2, 7)} Bloc partagé\nContenu synchronisé sur toutes les pages.\n:::\n` },
  { id: 'embed', label: 'Embed interactif', hint: 'YouTube, Figma, Maps...', keywords: 'embed youtube figma loom maps codepen miro', action: 'insert', snippet: '[embed:https://www.youtube.com/watch?v=dQw4w9WgXcQ]\n' },
  { id: 'actionbtn', label: 'Bouton d’automatisation', hint: 'Action cliquable', keywords: 'bouton action automatisation journal tache', action: 'insert', snippet: '[action-btn:+ Ajouter une tâche|add_task|- [ ] Nouvelle action]\n' },
  { id: 'remind', label: 'Rappel programmé @remind', hint: 'Notification desktop', keywords: 'rappel remind alarme notification heure', action: 'insert', snippet: `@remind(${new Date(Date.now() + 3600_000).toISOString().slice(0, 16).replace('T', ' ')}) ` },
];

export interface AutoExtractedFlashcard {
  kind: 'qa' | 'cloze';
  markdown: string;
  previewQ: string;
  previewA: string;
}

/**
 * Repère automatiquement définitions, propriétés, formules encadrées et mots-clés en gras
 * dans une note de cours pour générer des flashcards ou textes à trous prêts à insérer.
 */
export function autoExtractFlashcardsFromCourse(content: string): AutoExtractedFlashcard[] {
  const lines = content.split(/\r?\n/);
  const existingLow = content.toLowerCase();
  const out: AutoExtractedFlashcard[] = [];
  const seen = new Set<string>();
  let fenceChar = '';
  let fenceLen = 0;
  let lastHeading = '';

  const pushCandidate = (cand: AutoExtractedFlashcard) => {
    const key = cand.markdown.trim().toLowerCase();
    if (!cand.previewQ.trim() || !cand.previewA.trim() || seen.has(key)) return;
    if (existingLow.includes(key)) return;
    seen.add(key);
    out.push(cand);
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    const fm = raw.match(/^(`{3,}|~{3,})/);
    if (fm) {
      if (!fenceChar) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        continue;
      }
      if (fm[1][0] === fenceChar && fm[1].length >= fenceLen && raw.slice(fm[1].length).trim() === '') {
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar || !raw) continue;

    const hMatch = raw.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      lastHeading = hMatch[1].replace(/[*`]/g, '').trim();
      continue;
    }

    const defBullet = raw.match(/^(?:[-*+]\s+)?\*\*([^*]{2,90})\*\*\s*[:—–-]\s*(.{8,240})$/);
    if (defBullet && !raw.includes('::')) {
      const term = defBullet[1].trim();
      const body = defBullet[2].trim();
      const q = /^(définition|théorème|propriété|formule|règle|remarque|astuce)/i.test(term) && lastHeading
        ? `${term} (${lastHeading}) ?`
        : `${term} — Définition / Propriété ?`;
      pushCandidate({
        kind: 'qa',
        markdown: `${q} :: ${body}`,
        previewQ: q,
        previewA: body,
      });
      continue;
    }

    const mathMatch = raw.match(/^\$\$(.+)\$\$$/);
    if (mathMatch) {
      const tex = mathMatch[1].replace(/\\boxed\{([^}]*)\}/g, '$1').trim();
      const eqParts = tex.split(/\s*(?:=|\\iff|\\implies)\s*/);
      if (eqParts.length >= 2 && eqParts[0].trim().length >= 2 && eqParts[1].trim().length >= 1) {
        const lhs = eqParts[0].trim();
        const rhs = eqParts.slice(1).join(' = ').trim();
        const q = lastHeading
          ? `Formule (${lastHeading}) — Compléter $${lhs} = \\dots$`
          : `Compléter la formule : $${lhs} = \\dots$`;
        pushCandidate({
          kind: 'qa',
          markdown: `${q} :: $${rhs}$`,
          previewQ: q,
          previewA: `$${rhs}$`,
        });
      }
      continue;
    }

    const boldWord = raw.match(/^([^*\n]{10,120})\*\*([^*]{2,45})\*\*([^*\n]{4,120})$/);
    if (boldWord && !raw.includes('::') && !raw.includes('{{')) {
      const missing = boldWord[2].trim();
      const sentence = `${boldWord[1]}{{${missing}}}${boldWord[3]}`.replace(/^[-*+]\s+/, '').trim();
      pushCandidate({
        kind: 'cloze',
        markdown: sentence,
        previewQ: sentence.replace(`{{${missing}}}`, '[____]'),
        previewA: missing,
      });
    }
  }
  return out.slice(0, 25);
}

/**
 * Remplace les variables dynamiques des modèles ({{date}}, {{date_fr}}, {{heure}}, {{dossier}}, {{titre}}).
 */
export function applyTemplateVariables(
  content: string,
  opts?: { folderName?: string | null; title?: string | null; now?: Date },
): string {
  const now = opts?.now ?? new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const dateIso = `${yyyy}-${mm}-${dd}`;
  const dateFr = `${dd}/${mm}/${yyyy}`;
  const heure = `${hh}:${min}`;
  const dossier = opts?.folderName?.trim() || 'Racine';
  const titre = opts?.title?.trim() || 'Sans titre';

  return content
    .replace(/\{\{\s*date\s*\}\}/gi, dateIso)
    .replace(/\{\{\s*date_fr\s*\}\}/gi, dateFr)
    .replace(/\{\{\s*(?:heure|time)\s*\}\}/gi, heure)
    .replace(/\{\{\s*(?:dossier|folder)\s*\}\}/gi, dossier)
    .replace(/\{\{\s*(?:titre|title)\s*\}\}/gi, titre);
}

/**
 * Extrait les tâches `- [ ] ...` non cochées de la dernière note Journal précédente pour les reporter aujourd'hui.
 */
export function extractUncheckedTasksForCarryover(
  notes: NoteRecord[],
  todayYmd: string,
): { prevDate: string | null; tasks: string[] } {
  const prevJournals = notes
    .filter((n) => n.is_journal && !n.is_trashed && n.journal_date && n.journal_date < todayYmd)
    .sort((a, b) => (b.journal_date || '').localeCompare(a.journal_date || ''));
  const latest = prevJournals[0];
  if (!latest) return { prevDate: null, tasks: [] };

  const seen = new Set<string>();
  const tasks: string[] = [];
  for (const line of latest.content.split(/\r?\n/)) {
    const m = line.trim().match(/^[-*]\s+\[\s\]\s+(.+)$/);
    if (m && m[1].trim()) {
      const normalized = `- [ ] ${m[1].trim()}`;
      const key = normalized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        tasks.push(normalized);
      }
    }
  }
  return { prevDate: latest.journal_date ?? null, tasks };
}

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
        embedUrl: `https://www.figma.com/embed?embed_host=notebook&url=${encodeURIComponent(clean)}`,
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

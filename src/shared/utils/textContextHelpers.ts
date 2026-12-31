import { MEDICAL_WORD_STRINGS } from '../../modules/notes-studio/utils/medicalDictionary.ts';

const WORD_CHAR_RE = /[\p{L}\p{N}'’_-]/u;
const WORD_LETTER_RE = /\p{L}/u;

export interface WordSpanMatch {
  word: string;
  start: number;
  end: number;
}

/**
 * Extracts the whole word surrounding `offset` in a plain string (textarea, input, or DOM text node).
 */
export function extractWordSpanAtOffset(text: string, offset: number): WordSpanMatch | null {
  if (!text) return null;
  const clamped = Math.max(0, Math.min(offset, text.length));

  // If caret sits right after a word char (e.g. end of word), probe `clamped - 1`
  let pivot = clamped;
  if (pivot >= text.length || !WORD_CHAR_RE.test(text[pivot])) {
    if (pivot > 0 && WORD_CHAR_RE.test(text[pivot - 1])) {
      pivot -= 1;
    } else {
      return null;
    }
  }

  let start = pivot;
  while (start > 0 && WORD_CHAR_RE.test(text[start - 1])) {
    start -= 1;
  }
  let end = pivot + 1;
  while (end < text.length && WORD_CHAR_RE.test(text[end])) {
    end += 1;
  }

  const word = text.slice(start, end);
  if (word.length < 2 || !WORD_LETTER_RE.test(word)) return null;
  return { word, start, end };
}

/**
 * Transforms text casing using French locale rules (`MAJUSCULES`, `minuscules`, or `Titre`).
 */
export function transformTextCase(
  input: string,
  mode: 'upper' | 'lower' | 'title',
): string {
  if (!input) return input;
  if (mode === 'upper') return input.toLocaleUpperCase('fr-FR');
  if (mode === 'lower') return input.toLocaleLowerCase('fr-FR');
  return input.replace(
    /[\p{L}\p{N}]+/gu,
    (tok) =>
      tok.charAt(0).toLocaleUpperCase('fr-FR') +
      tok.slice(1).toLocaleLowerCase('fr-FR'),
  );
}

const FR_EN_COMMON_WORDS = [
  'résolution',
  'résolutions',
  'problème',
  'problèmes',
  'méthode',
  'méthodes',
  'donnée',
  'données',
  'étape',
  'étapes',
  'théorème',
  'théorèmes',
  'équation',
  'équations',
  'différentielle',
  'différentielles',
  'général',
  'générale',
  'résumé',
  'résumés',
  'réponse',
  'réponses',
  'référence',
  'références',
  'définition',
  'définitions',
  'démonstration',
  'dérivée',
  'dérivabilité',
  'continuité',
  'intégrale',
  'géométrie',
  'probabilité',
  'probabilités',
  'algèbre',
  'système',
  'systèmes',
  'paramètre',
  'paramètres',
  'numérique',
  'caractère',
  'vérification',
  'événement',
  'création',
  'édition',
  'écriture',
  'écrire',
  'sélection',
  'complétion',
  'modèle',
  'modèles',
  'résultat',
  'résultats',
  'étude',
  'études',
  'expérience',
  'hypothèse',
  'stratégie',
  'catégorie',
  'fenêtre',
  'entête',
  'côté',
  'déjà',
  'après',
  'très',
  'être',
  'même',
  'peut-être',
  'première',
  'deuxième',
  'troisième',
];

function stripAccentsLower(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function matchCasingPattern(templateWord: string, correction: string): string {
  if (!correction) return correction;
  if (templateWord === templateWord.toLocaleUpperCase('fr-FR') && templateWord.length > 1) {
    return correction.toLocaleUpperCase('fr-FR');
  }
  const first = templateWord.charAt(0);
  if (first && first === first.toLocaleUpperCase('fr-FR') && first !== first.toLocaleLowerCase('fr-FR')) {
    return correction.charAt(0).toLocaleUpperCase('fr-FR') + correction.slice(1);
  }
  return correction;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

/**
 * Merges OS native spellcheck suggestions with fast diacritic & close-edit fallbacks.
 */
export function mergeSpellSuggestions(
  nativeSuggestions: string[],
  rawWord: string,
  extraContextWords: string[] = [],
): string[] {
  const cleanWord = rawWord.trim();
  if (cleanWord.length < 2) return [];
  const lowerNoAccent = stripAccentsLower(cleanWord);
  const exactLower = cleanWord.toLowerCase();

  const out: string[] = [];
  const seen = new Set<string>([cleanWord]);

  const pushUnique = (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed || trimmed === cleanWord || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };

  // 1. OS native suggestions always first
  for (const s of nativeSuggestions) {
    pushUnique(s);
  }

  // 2. Diacritic restoration (e.g. "Resolution" -> "Résolution") if not already suggested
  const pool = [...FR_EN_COMMON_WORDS, ...MEDICAL_WORD_STRINGS, ...extraContextWords];
  for (const w of pool) {
    if (!w || w.length < 2) continue;
    if (stripAccentsLower(w) === lowerNoAccent && w.toLowerCase() !== exactLower) {
      pushUnique(matchCasingPattern(cleanWord, w));
    }
  }

  // 3. Close typo fallback only if OS returned very few suggestions
  if (out.length < 3 && cleanWord.length >= 4) {
    const scored: Array<{ w: string; d: number }> = [];
    for (const w of pool) {
      if (!w || w.length < 3) continue;
      const d = damerauLevenshtein(lowerNoAccent, stripAccentsLower(w));
      if (d > 0 && d <= (cleanWord.length >= 7 ? 2 : 1)) {
        scored.push({ w: matchCasingPattern(cleanWord, w), d });
      }
    }
    scored.sort((a, b) => a.d - b.d || a.w.length - b.w.length);
    for (const item of scored.slice(0, 4)) {
      pushUnique(item.w);
    }
  }

  return out.slice(0, 8);
}

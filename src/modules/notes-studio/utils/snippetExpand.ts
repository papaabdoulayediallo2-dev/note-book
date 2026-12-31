import type { Snippet, SnippetFormField } from '../../../types';

export function isValidSnippetPrefixBoundary(keyword: string, before?: string): boolean {
  if (!before) return true;
  const first = keyword[0] ?? 'a';
  if (first === '\\') {
    // Avoid misfiring inside Windows paths (`C:\email`) or UNC (`\\server\email`),
    // while allowing `\email`, `bonjour \email`, `(\email)`.
    return before !== ':' && before !== '\\' && !/[\p{L}\p{N}_]/u.test(before);
  }
  return !/[\p{L}\p{N}_]/u.test(before);
}

export interface SnippetMatchResult {
  snippet: Snippet;
  replaceLen: number;
}

/**
 * Matches an active `auto_expand` Suite Pro snippet immediately before the caret.
 * - `delimiterTriggered === false`: used on normal character input (`instant` mode only).
 * - `delimiterTriggered === true`: used when Space/Tab/Enter is pressed right after a keyword
 *   (in `delimiter` mode, or when a shorter keyword was deferred due to a longer shared prefix).
 */
export function findSnippetTriggerMatch(
  textBeforeCursor: string,
  snippets: Snippet[],
  triggerMode: string,
  delimiterTriggered = false,
): SnippetMatchResult | null {
  if (!textBeforeCursor || snippets.length === 0) return null;
  if (!delimiterTriggered && triggerMode === 'delimiter') return null;

  const lowerBuf = textBeforeCursor.toLowerCase();
  let best: { snippet: Snippet; kwLower: string; kwLen: number } | null = null;

  for (const s of snippets) {
    if (s.auto_expand === false) continue;
    const kw = (s.keyword || '').trim();
    if (kw.length < 2 || kw.length > textBeforeCursor.length) continue;

    const kwLower = kw.toLowerCase();
    if (!lowerBuf.endsWith(kwLower)) continue;

    const beforeIdx = textBeforeCursor.length - kw.length - 1;
    const beforeChar = beforeIdx >= 0 ? textBeforeCursor[beforeIdx] : undefined;
    if (!isValidSnippetPrefixBoundary(kw, beforeChar)) continue;

    if (!best || kw.length > best.kwLen) {
      best = { snippet: s, kwLower, kwLen: kw.length };
    }
  }

  if (!best) return null;

  if (!delimiterTriggered) {
    const hasLongerPrefix = snippets.some((other) => {
      if (other.auto_expand === false || other.id === best!.snippet.id) return false;
      const okw = (other.keyword || '').trim().toLowerCase();
      return okw.length > best!.kwLower.length && okw.startsWith(best!.kwLower);
    });
    if (hasLongerPrefix) return null;
  }

  return {
    snippet: best.snippet,
    replaceLen: best.kwLen,
  };
}

const SIMPLE_BUILTIN_TOKENS = new Set([
  'date',
  'iso_date',
  'heure',
  'time',
  'datetime',
  'timestamp',
  'epoch',
  'jour',
  'mois',
  'annee',
  'année',
  'year',
  'semaine',
  'week',
  'uuid',
  'uuid_short',
  'username',
  'hostname',
  'clipboard',
  'clip_trim',
  'clip_upper',
  'clip_lower',
]);

function isDateDynamicToken(rawInner: string): boolean {
  const trimmed = rawInner.trim();
  const colonIdx = trimmed.indexOf(':');
  const head = (colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed).trim().toLowerCase();
  let rest = '';
  if (head.startsWith('iso_date')) rest = head.slice('iso_date'.length);
  else if (head.startsWith('date')) rest = head.slice('date'.length);
  else return false;
  if (rest === '') return true;
  if (!rest.startsWith('+') && !rest.startsWith('-')) return false;
  const numUnit = rest.slice(1).trim();
  if (numUnit.length < 2) return false;
  const unit = numUnit[numUnit.length - 1];
  const digits = numUnit.slice(0, -1).trim();
  return /^[0-9]+$/.test(digits) && ['j', 'd', 's', 'w', 'm', 'a', 'y'].includes(unit);
}

function isRandomDynamicToken(rawInner: string): boolean {
  const trimmed = rawInner.trim();
  const colonIdx = trimmed.indexOf(':');
  const prefix = (colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed).trim().toLowerCase();
  if (!['rand', 'pin', 'mdp', 'password'].includes(prefix)) return false;
  if (colonIdx < 0) return true;
  return /^[0-9]+$/.test(trimmed.slice(colonIdx + 1).trim());
}

export function isBuiltinSnippetToken(rawInner: string): boolean {
  const trimmed = rawInner.trim();
  const lower = trimmed.toLowerCase();
  return (
    SIMPLE_BUILTIN_TOKENS.has(lower) ||
    isDateDynamicToken(trimmed) ||
    isRandomDynamicToken(trimmed)
  );
}

function parseFormPlaceholder(rawInner: string): { key: string; label: string; defaultValue: string; multiline: boolean } | null {
  const trimmed = rawInner.trim();
  if (!trimmed || isBuiltinSnippetToken(trimmed)) return null;
  const pipeIdx = trimmed.indexOf('|');
  const left = (pipeIdx >= 0 ? trimmed.slice(0, pipeIdx) : trimmed).trim();
  const defaultValue = pipeIdx >= 0 ? trimmed.slice(pipeIdx + 1) : '';
  if (!left) return null;

  let label = left;
  let multiline = false;
  const lowerLeft = left.toLowerCase();
  if (lowerLeft.startsWith('form:')) {
    label = left.slice(5).trim();
  } else if (lowerLeft.startsWith('form_text:') || lowerLeft.startsWith('area:')) {
    const colon = left.indexOf(':');
    label = left.slice(colon + 1).trim();
    multiline = true;
  } else if (lowerLeft.endsWith(':multi') || lowerLeft.endsWith(':multiline') || lowerLeft.endsWith(':area')) {
    const lastColon = left.lastIndexOf(':');
    label = left.slice(0, lastColon).trim();
    multiline = true;
  }
  if (!label) return null;
  const key = label.toLowerCase();
  return { key, label, defaultValue, multiline };
}

/**
 * Extracts interactive form fields (`{{Nom}}`, `{{Champ|défaut}}`, `{{Notes:multi}}`)
 * while preserving built-in dynamic tokens (`{{iso_date}}`, `{{date}}`, `{{uuid}}`, etc.).
 */
export function extractSnippetFormFields(content: string): SnippetFormField[] {
  const fields: SnippetFormField[] = [];
  const seen = new Set<string>();
  const re = /\{\{([^{}]+)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const parsed = parseFormPlaceholder(m[1]);
    if (!parsed || seen.has(parsed.key)) continue;
    seen.add(parsed.key);
    fields.push({
      key: parsed.key,
      label: parsed.label,
      default_value: parsed.defaultValue,
      multiline: parsed.multiline,
    });
  }
  return fields;
}

const FR_DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const FR_MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getIsoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function resolveBuiltinDynamicToken(rawInner: string, clipboardText = ''): string | null {
  const trimmed = rawInner.trim();
  const lower = trimmed.toLowerCase();
  const now = new Date();

  const shiftDate = (head: string): Date | null => {
    let base: string | null = null;
    if (head.startsWith('iso_date')) base = head.slice('iso_date'.length);
    else if (head.startsWith('date')) base = head.slice('date'.length);
    else return null;
    if (!base) return now;
    const sign = base[0] === '-' ? -1 : 1;
    const unit = base[base.length - 1];
    const n = parseInt(base.slice(1, -1), 10) * sign;
    if (!Number.isFinite(n)) return now;
    const d = new Date(now);
    if (unit === 'j' || unit === 'd') d.setDate(d.getDate() + n);
    else if (unit === 's' || unit === 'w') d.setDate(d.getDate() + n * 7);
    else if (unit === 'm') d.setMonth(d.getMonth() + n);
    else if (unit === 'a' || unit === 'y') d.setFullYear(d.getFullYear() + n);
    return d;
  };

  if (isDateDynamicToken(trimmed)) {
    const colonIdx = trimmed.indexOf(':');
    const head = (colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed).trim().toLowerCase();
    const d = shiftDate(head) ?? now;
    if (colonIdx >= 0) {
      const fmt = trimmed.slice(colonIdx + 1).trim();
      return fmt
        .replace(/YYYY/g, String(d.getFullYear()))
        .replace(/MMMM/g, FR_MONTHS[d.getMonth()])
        .replace(/MM/g, pad2(d.getMonth() + 1))
        .replace(/DD/g, pad2(d.getDate()))
        .replace(/dddd/g, FR_DAYS[d.getDay()])
        .replace(/HH/g, pad2(d.getHours()))
        .replace(/mm/g, pad2(d.getMinutes()));
    }
    if (head.startsWith('iso_date')) {
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  if (lower === 'heure' || lower === 'time') return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  if (lower === 'datetime') {
    return `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }
  if (lower === 'timestamp' || lower === 'epoch') return String(Math.floor(now.getTime() / 1000));
  if (lower === 'jour') return FR_DAYS[now.getDay()];
  if (lower === 'mois') return FR_MONTHS[now.getMonth()];
  if (lower === 'annee' || lower === 'année' || lower === 'year') return String(now.getFullYear());
  if (lower === 'semaine' || lower === 'week') return String(getIsoWeek(now));
  if (lower === 'uuid') {
    return typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(16)}-4000-8000-${Math.random().toString(16).slice(2, 14)}`;
  }
  if (lower === 'uuid_short') {
    const u = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2, 10);
    return u.slice(0, 8);
  }
  if (isRandomDynamicToken(trimmed)) {
    const colonIdx = trimmed.indexOf(':');
    const prefix = (colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed).trim().toLowerCase();
    const len = colonIdx >= 0 ? Math.max(1, Math.min(64, parseInt(trimmed.slice(colonIdx + 1).trim(), 10) || 8)) : (prefix === 'pin' ? 6 : prefix === 'mdp' || prefix === 'password' ? 16 : 8);
    const charset =
      prefix === 'pin'
        ? '0123456789'
        : prefix === 'mdp' || prefix === 'password'
          ? 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*'
          : 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    const buf = typeof crypto !== 'undefined' && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(len))
      : Array.from({ length: len }, () => Math.floor(Math.random() * 0xffffffff));
    for (let i = 0; i < len; i += 1) {
      out += charset[Number(buf[i]) % charset.length];
    }
    return out;
  }
  if (lower === 'clipboard') return clipboardText;
  if (lower === 'clip_trim') return clipboardText.trim();
  if (lower === 'clip_upper') return clipboardText.trim().toUpperCase();
  if (lower === 'clip_lower') return clipboardText.trim().toLowerCase();
  if (lower === 'username') return 'Note-Book';
  if (lower === 'hostname') return 'localhost';
  return null;
}

export function expandSnippetTemplate(
  rawContent: string,
  formValues?: Record<string, string> | null,
  clipboardText = '',
): string {
  return rawContent.replace(/\{\{([^{}]+)\}\}/g, (full, inner: string) => {
    const parsed = parseFormPlaceholder(inner);
    if (parsed) {
      if (formValues && Object.prototype.hasOwnProperty.call(formValues, parsed.key)) {
        return formValues[parsed.key] ?? '';
      }
      return parsed.defaultValue;
    }
    const builtin = resolveBuiltinDynamicToken(inner, clipboardText);
    return builtin !== null ? builtin : full;
  });
}

export function formatSnippetLivePreview(
  rawContent: string,
  formValues: Record<string, string>,
): string {
  return rawContent.replace(/\{\{([^{}]+)\}\}/g, (full, inner: string) => {
    const parsed = parseFormPlaceholder(inner);
    if (parsed) {
      const val = formValues[parsed.key];
      return val !== undefined && val !== '' ? val : `[${parsed.label}]`;
    }
    const trimmed = inner.trim();
    if (isBuiltinSnippetToken(trimmed)) {
      const resolved = resolveBuiltinDynamicToken(trimmed, '');
      return resolved ?? `[${trimmed}]`;
    }
    return full;
  });
}

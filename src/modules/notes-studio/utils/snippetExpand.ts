import type { Snippet } from '../../../types';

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

import type { CodeLang } from './algoCodeTemplates.ts';
import type { SortStep } from '../algorithms/algoGridAndSortEngine.ts';
import type { TrackedBarFrame, UnifiedSortAlgo } from '../algorithms/algoSortSyncEngine.ts';

// ── 1. Multi-Language Syntax Tokenizer (Python, JS, C++, Rust) ───────────────

export type SyntaxTokenKind =
  | 'keyword'
  | 'type'
  | 'number'
  | 'string'
  | 'comment'
  | 'fn'
  | 'operator'
  | 'plain';

export interface SyntaxToken {
  text: string;
  kind: SyntaxTokenKind;
}

const KEYWORDS_BY_LANG: Record<CodeLang, Set<string>> = {
  python: new Set([
    'def', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or',
    'None', 'True', 'False', 'is', 'break', 'continue', 'pass', 'import', 'from', 'as', 'class', 'with',
  ]),
  js: new Set([
    'function', 'return', 'if', 'else', 'for', 'while', 'let', 'const', 'var', 'break',
    'continue', 'true', 'false', 'null', 'undefined', 'new', 'of', 'in', 'class', 'throw',
  ]),
  cpp: new Set([
    'void', 'return', 'if', 'else', 'for', 'while', 'auto', 'const', 'break', 'continue',
    'true', 'false', 'nullptr', 'struct', 'class', 'template', 'typename', 'using', 'namespace', 'include',
  ]),
  rust: new Set([
    'fn', 'let', 'mut', 'return', 'if', 'else', 'for', 'while', 'loop', 'in', 'break',
    'continue', 'true', 'false', 'pub', 'struct', 'impl', 'match', 'use', 'as', 'where', 'Some', 'None',
  ]),
};

const TYPES_SET = new Set([
  'int', 'float', 'bool', 'str', 'list', 'dict', 'tuple', 'set', 'size_t', 'vector', 'std',
  'i32', 'i64', 'u32', 'u64', 'usize', 'f64', 'Vec', 'Option', 'Node', 'Box', 'Math', 'Array', 'Number',
]);

export function tokenizeCodeLine(line: string, lang: CodeLang): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const kws = KEYWORDS_BY_LANG[lang] ?? KEYWORDS_BY_LANG.js;
  const n = line.length;
  let i = 0;

  while (i < n) {
    const ch = line[i];

    // Comments (# for Python, // for JS/C++/Rust)
    if ((lang === 'python' && ch === '#') || (lang !== 'python' && ch === '/' && line[i + 1] === '/')) {
      tokens.push({ text: line.slice(i), kind: 'comment' });
      break;
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (line[j] === '\\' && j + 1 < n) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ text: line.slice(i, j), kind: 'string' });
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(line[i - 1]))) {
      let j = i + 1;
      while (j < n && /[0-9._xXa-fA-F]/.test(line[j])) j++;
      tokens.push({ text: line.slice(i, j), kind: 'number' });
      i = j;
      continue;
    }

    // Identifiers / Keywords / Types / Function calls
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      let kind: SyntaxTokenKind = 'plain';
      if (kws.has(word)) {
        kind = 'keyword';
      } else if (TYPES_SET.has(word)) {
        kind = 'type';
      } else if (line[j] === '(') {
        kind = 'fn';
      }
      tokens.push({ text: word, kind });
      i = j;
      continue;
    }

    // Operators & punctuation
    if (/[+\-*/%=<>!&|^~?:]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[+\-*/%=<>!&|^~?:]/.test(line[j])) j++;
      tokens.push({ text: line.slice(i, j), kind: 'operator' });
      i = j;
      continue;
    }

    // Whitespace / brackets
    let j = i + 1;
    while (j < n && !/[A-Za-z0-9_"'`#/+\-*/%=<>!&|^~?:]/.test(line[j])) j++;
    tokens.push({ text: line.slice(i, j), kind: 'plain' });
    i = j;
  }

  return tokens;
}

export function getSyntaxTokenColor(
  kind: SyntaxTokenKind,
  isLight: boolean,
  isActiveLine: boolean,
  fallbackPlain: string,
): string {
  if (isLight) {
    switch (kind) {
      case 'keyword': return '#be123c';
      case 'type': return '#0369a1';
      case 'number': return '#b45309';
      case 'string': return '#0f766e';
      case 'comment': return '#64748b';
      case 'fn': return '#1d4ed8';
      case 'operator': return '#7c3aed';
      default: return isActiveLine ? '#0f172a' : fallbackPlain;
    }
  }
  switch (kind) {
    case 'keyword': return '#ff7b89';
    case 'type': return '#67e8f9';
    case 'number': return '#fcd34d';
    case 'string': return '#5eead4';
    case 'comment': return '#64748b';
    case 'fn': return '#93c5fd';
    case 'operator': return '#c4b5fd';
    default: return isActiveLine ? '#ffffff' : fallbackPlain;
  }
}

// ── 2. Live Variable Inspector for Sorting Algorithms ────────────────────────

export interface LiveVarChip {
  name: string;
  value: string;
  highlight?: boolean;
}

export function extractSortStepVariables(
  algo: UnifiedSortAlgo,
  step: SortStep | undefined,
  trackedFrame?: TrackedBarFrame,
): LiveVarChip[] {
  if (!step) return [];
  const arr = step.array;
  const vars: LiveVarChip[] = [];

  if (step.range) {
    vars.push({ name: 'lo..hi', value: `[${step.range[0]}..${step.range[1]}]` });
  }
  if (step.pivot !== undefined && step.pivot >= 0 && step.pivot < arr.length) {
    vars.push({ name: 'pivot', value: `arr[${step.pivot}]=${arr[step.pivot]}`, highlight: true });
  }
  if (step.comparing.length >= 1) {
    const i0 = step.comparing[0];
    vars.push({ name: 'i', value: `${i0} (${arr[i0] ?? '?'})` });
  }
  if (step.comparing.length >= 2) {
    const i1 = step.comparing[1];
    vars.push({ name: 'j', value: `${i1} (${arr[i1] ?? '?'})` });
  }
  if (step.swapping.length >= 2) {
    const [a, b] = step.swapping;
    vars.push({ name: 'swap', value: `[${a}]↔[${b}]`, highlight: true });
  } else if (step.swapping.length === 1) {
    const idx = step.swapping[0];
    vars.push({ name: 'write', value: `arr[${idx}]←${arr[idx] ?? '?'}`, highlight: true });
  }

  const held = trackedFrame?.items.find((it) => it.isHeld);
  if (held) {
    vars.push({ name: 'key', value: `${held.value}`, highlight: true });
  }

  // Extract gap/digit/minIdx from step.detail when present
  const gapMatch = step.detail.match(/gap\s*=\s*(\d+)/i);
  if (gapMatch) vars.push({ name: 'gap', value: gapMatch[1] });
  const expMatch = step.detail.match(/exp\s*=\s*(\d+)|chiffre\s+(\d+)/i);
  if (expMatch) vars.push({ name: 'digit', value: expMatch[1] ?? expMatch[2] });

  if (algo === 'mergesort' || algo === 'timsort') {
    if (step.range) {
      const mid = Math.floor((step.range[0] + step.range[1]) / 2);
      vars.push({ name: 'mid', value: String(mid) });
    }
  }

  vars.push({ name: 'triés', value: `${step.sortedIndices.length}/${arr.length}` });
  return vars.slice(0, 7);
}

// ── 3. Pedagogical Video Callout Generator ───────────────────────────────────

export function derivePedagogicalCallout(action: string, detail: string): string | null {
  const txt = `${action} ${detail}`.toLowerCase();
  if (txt.includes('rotation') || txt.includes('avl')) return 'ROTATION AUTO-ÉQUILIBRÉE !';
  if (txt.includes('élagage') || txt.includes('coupe α') || txt.includes('coupe β')) return 'COUPE ALPHA-BÊTA (BRANCHE IGNORÉE) !';
  if (txt.includes('pivot')) return 'PIVOT SÉLECTIONNÉ !';
  if (txt.includes('jonction') || txt.includes('rencontre') || txt.includes('bidir')) return 'CONVERGENCE DES 2 FRONTS !';
  if (txt.includes('éclatement') || txt.includes('split')) return 'ÉCLATEMENT DE NŒUD B-TREE !';
  if (txt.includes('éviction') || txt.includes('evict')) return 'ÉVICTION CACHE !';
  if (txt.includes('recolor')) return 'RECOLORATION ROUGE-NOIR !';
  if (txt.includes('cavité') || txt.includes('circonscrit')) return 'RE-TRIANGULATION DELAUNAY !';
  if (txt.includes('virage')) return 'PÉNALITÉ DE VIRAGE APPLIQUÉE';
  if (txt.includes('saut π') || txt.includes('saut sans recul')) return 'SAUT KMP SANS RECUL !';
  if (txt.includes('fusion') && txt.includes('huffman')) return 'FUSION HUFFMAN (2 MIN) !';
  if (txt.includes('compression')) return 'COMPRESSION DE CHEMIN DSU !';
  if (txt.includes('terminé') || txt.includes('trouvé')) return 'SOLUTION OPTIMALE ATTEINTE ✓';
  return null;
}

// ── 4. Pure PCM-16 Stereo WAV Base64 Encoder (for Native FFmpeg Studio) ──────

export function encodeAudioBufferToWavBase64(audioBuffer: AudioBuffer): string {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const numFrames = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = numChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const s0 = Math.max(-1, Math.min(1, ch0[i]));
    view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
    offset += 2;
    if (numChannels > 1) {
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
      offset += 2;
    }
  }

  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

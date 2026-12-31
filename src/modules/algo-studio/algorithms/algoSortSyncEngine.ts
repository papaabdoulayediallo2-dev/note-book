import type { CodeLang } from '../code/algoCodeTemplates.ts';
import type { SortAlgoId, SortStep } from './algoGridAndSortEngine.ts';
import type { AdvSortAlgoId } from './algoStructuresEngine.ts';
import type { ExtendedSortAlgoId } from './algoSortExtendedEngine.ts';

export type UnifiedSortAlgo = SortAlgoId | AdvSortAlgoId | ExtendedSortAlgoId | 'custom';

// ── 1. Persistent Bar Identity Tracker (Real Physical Bar Movement) ──────────

export interface TrackedBarItem {
  id: string;
  /** Immutable physical value of this bar (never mutates into another bar's value). */
  value: number;
  slot: number;
  prevSlot: number;
  moved: boolean;
  /** True when bar is temporarily held in key/temp/merge buffer while another bar slides underneath. */
  isHeld: boolean;
  /** Vertical arc lift in pixels during active crossing/swapping (negative = upward). */
  liftPx: number;
}

export interface BarTransfer {
  from: number;
  to: number;
  value: number;
}

export interface TrackedBarFrame {
  stepIndex: number;
  items: TrackedBarItem[];
  transfers: BarTransfer[];
}

function sameMultiset(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  for (let i = 0; i < sa.length; i++) {
    if (sa[i] !== sb[i]) return false;
  }
  return true;
}

/**
 * Rigid-body persistent bar identity tracker:
 * Every physical bar keeps its IMMUTABLE initial value/height across EVERY frame of the sort.
 * Bars ONLY move horizontally (slot) and vertically (liftPx / isHeld) — never morphing height
 * into another bar's value during swaps, shifts, merges, or bucket/radix passes.
 */
export function buildTrackedSortFrames(steps: SortStep[]): TrackedBarFrame[] {
  if (steps.length === 0) return [];
  const frames: TrackedBarFrame[] = [];

  const initialArr = [...steps[0].array];
  let prevSlots: Array<{ id: string; value: number }> = initialArr.map((v, i) => ({
    id: `bar-${i}`,
    value: v,
  }));

  frames.push({
    stepIndex: 0,
    items: prevSlots.map((it, idx) => ({
      id: it.id,
      value: it.value,
      slot: idx,
      prevSlot: idx,
      moved: false,
      isHeld: false,
      liftPx: 0,
    })),
    transfers: [],
  });

  for (let s = 1; s < steps.length; s++) {
    const step = steps[s];
    const prevStepArr = steps[s - 1].array;
    const curArr = step.array;
    const n = curArr.length;

    if (n !== prevSlots.length) {
      prevSlots = curArr.map((v, i) => ({ id: `bar-${i}`, value: v }));
      frames.push({
        stepIndex: s,
        items: prevSlots.map((it, idx) => ({
          id: it.id,
          value: it.value,
          slot: idx,
          prevSlot: idx,
          moved: false,
          isHeld: false,
          liftPx: 0,
        })),
        transfers: [],
      });
      continue;
    }

    // Track original slot of each immutable bar ID before this step
    const prevSlotById = new Map<string, number>();
    prevSlots.forEach((b, idx) => prevSlotById.set(b.id, idx));

    const working = prevSlots.map((b) => ({ ...b }));
    const heldIds = new Set<string>();

    const isExactSwap =
      step.swapping.length === 2 &&
      step.swapping[0] >= 0 &&
      step.swapping[1] >= 0 &&
      step.swapping[0] < n &&
      step.swapping[1] < n &&
      step.swapping[0] !== step.swapping[1] &&
      prevStepArr[step.swapping[0]] === curArr[step.swapping[1]] &&
      prevStepArr[step.swapping[1]] === curArr[step.swapping[0]];

    if (isExactSwap) {
      // Case 1: Pure rigid 2-bar swap (Bubble, Selection, QuickSort, HeapSort)
      const [a, b] = step.swapping;
      if (working[a].value === curArr[b] && working[b].value === curArr[a]) {
        [working[a], working[b]] = [working[b], working[a]];
      } else {
        // Fallback exact permutation sync if prior transient state differed
        const nextArr: Array<{ id: string; value: number } | null> = Array(n).fill(null);
        const used = new Set<number>();
        for (let i = 0; i < n; i++) {
          if (working[i].value === curArr[i] && i !== a && i !== b) {
            nextArr[i] = working[i];
            used.add(i);
          }
        }
        for (let i = 0; i < n; i++) {
          if (nextArr[i] !== null) continue;
          let best = -1;
          let bestD = Infinity;
          for (let p = 0; p < n; p++) {
            if (!used.has(p) && working[p].value === curArr[i] && Math.abs(p - i) < bestD) {
              bestD = Math.abs(p - i);
              best = p;
            }
          }
          if (best !== -1) {
            nextArr[i] = working[best];
            used.add(best);
          }
        }
        if (nextArr.every((x) => x !== null)) {
          for (let i = 0; i < n; i++) working[i] = nextArr[i]!;
        }
      }
    } else if (sameMultiset(curArr, initialArr)) {
      // Case 2: Exact permutation step (QuickSort "Pivot fixé", Radix pass, Insertion completion, Merge end, Final step)
      const nextArr: Array<{ id: string; value: number } | null> = Array(n).fill(null);
      const used = new Set<number>();

      // Anchor bars already sitting at the right value
      for (let i = 0; i < n; i++) {
        if (working[i].value === curArr[i]) {
          nextArr[i] = working[i];
          used.add(i);
        }
      }

      // Match every remaining changed slot to the closest unused immutable bar of the exact same value
      for (let i = 0; i < n; i++) {
        if (nextArr[i] !== null) continue;
        let best = -1;
        let bestD = Infinity;
        for (let p = 0; p < n; p++) {
          if (used.has(p) || working[p].value !== curArr[i]) continue;
          const rangeBonus = step.range && (p < step.range[0] || p > step.range[1]) ? 1000 : 0;
          const d = rangeBonus + Math.abs(p - i);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        if (best !== -1) {
          nextArr[i] = working[best];
          used.add(best);
        }
      }

      for (let i = 0; i < n; i++) {
        if (nextArr[i] !== null) working[i] = nextArr[i]!;
      }
    } else {
      // Case 3: Transient overwrite step (Insertion/Shell shift, MergeSort/TimSort write, Counting/Bucket write)
      // Pull the real immutable bar matching curArr[k] into slot k and rotate the displaced bar out (lifted, height unchanged!).
      const lockedSlots = new Set<number>();
      const targets: number[] = [];
      for (let k = 0; k < n; k++) {
        if (working[k].value !== curArr[k] && (curArr[k] !== prevStepArr[k] || step.swapping.includes(k))) {
          targets.push(k);
        }
      }
      // Prioritize explicitly written slots
      targets.sort((a, b) => {
        const sa = step.swapping.includes(a) ? 0 : 1;
        const sb = step.swapping.includes(b) ? 0 : 1;
        return sa - sb || a - b;
      });

      const sortedSet = new Set(step.sortedIndices);
      for (const k of targets) {
        if (working[k].value === curArr[k]) {
          lockedSlots.add(k);
          continue;
        }
        let bestP = -1;
        let bestScore = Infinity;
        for (let p = 0; p < n; p++) {
          if (p === k || lockedSlots.has(p)) continue;
          if (working[p].value !== curArr[k]) continue;
          const outOfRangePenalty = step.range && (p < step.range[0] || p > step.range[1]) ? 2000 : 0;
          // Avoid stealing from already finalized sorted prefix/suffix if another match exists
          const certifiedPenalty = sortedSet.has(p) && !step.swapping.includes(p) ? 500 : 0;
          // Prefer matching from a slot that is NOT already matching curArr[p] (displaced buffer bar)
          const mismatchBonus = working[p].value !== curArr[p] ? -100 : 0;
          const score = outOfRangePenalty + certifiedPenalty + mismatchBonus + Math.abs(p - k);
          if (score < bestScore) {
            bestScore = score;
            bestP = p;
          }
        }
        if (bestP !== -1) {
          const displaced = working[k];
          working[k] = working[bestP];
          working[bestP] = displaced;
          lockedSlots.add(k);
          if (displaced.value !== curArr[bestP]) {
            heldIds.add(displaced.id);
          }
        }
      }

      // Mark any bar currently holding a buffered/transient value
      for (let i = 0; i < n; i++) {
        if (working[i].value !== curArr[i]) {
          heldIds.add(working[i].id);
        }
      }
    }

    const transfers: BarTransfer[] = [];
    const itemsBySlot: TrackedBarItem[] = working.map((bar, slotIdx) => {
      const prevSlot = prevSlotById.get(bar.id) ?? slotIdx;
      const moved = prevSlot !== slotIdx;
      const isHeld = heldIds.has(bar.id) || (step.action.toLowerCase().includes('sélection clé') && step.pivot === slotIdx);

      if (moved) {
        transfers.push({ from: prevSlot, to: slotIdx, value: bar.value });
      }

      let liftPx = 0;
      if (isHeld) {
        liftPx = -16;
      } else if (moved) {
        const dist = Math.abs(slotIdx - prevSlot);
        liftPx = slotIdx > prevSlot ? (dist > 1 ? -14 : -8) : dist > 1 ? -5 : -3;
      } else if (step.pivot === slotIdx) {
        liftPx = -6;
      }

      return {
        id: bar.id,
        value: bar.value,
        slot: slotIdx,
        prevSlot,
        moved,
        isHeld,
        liftPx,
      };
    });

    // Keep items in stable immutable ID order (bar-0..bar-(n-1)) so React NEVER reorders DOM nodes
    // via insertBefore (which would abort CSS left/transform transitions in Chromium/WebView2!).
    const items = [...itemsBySlot].sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)));

    frames.push({
      stepIndex: s,
      items,
      transfers,
    });

    prevSlots = working;
  }

  return frames;
}

// ── 2. Exact Line-by-Line Code Synchronization (Python, JS, C++, Rust) ───────

export interface SyncedCodeHighlight {
  /** 1-indexed line numbers in the displayed code snippet. */
  lineNumbers: number[];
  /** Human-readable explanation of the active code line. */
  phaseLabel: string;
  /** Live variable values extracted from the current step. */
  variables: Array<{ name: string; value: string }>;
}

function findLines(lines: string[], matchers: RegExp[], preferLast = false): number[] {
  const hits: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (matchers.some((rx) => rx.test(ln))) {
      hits.push(i + 1);
    }
  }
  if (hits.length === 0) return [];
  return preferLast ? [hits[hits.length - 1]] : [hits[0]];
}

function findRangeLines(lines: string[], matcher: RegExp): number[] {
  const hits: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (matcher.test(lines[i])) hits.push(i + 1);
  }
  return hits;
}

function extractLiveVariables(algo: UnifiedSortAlgo, step: SortStep): Array<{ name: string; value: string }> {
  const vars: Array<{ name: string; value: string }> = [];
  const a = step.array;

  if (step.range) {
    vars.push({ name: '[lo..hi]', value: `[${step.range[0]}..${step.range[1]}]` });
  }
  if (step.pivot !== undefined && step.pivot >= 0 && step.pivot < a.length) {
    vars.push({
      name: algo === 'insertion' ? 'clé' : 'pivot',
      value: `a[${step.pivot}] = ${a[step.pivot]}`,
    });
  }
  if (step.comparing.length === 2) {
    const [i, j] = step.comparing;
    if (i >= 0 && i < a.length) vars.push({ name: 'a[i]', value: `a[${i}] = ${a[i]}` });
    if (j >= 0 && j < a.length) vars.push({ name: 'a[j]', value: `a[${j}] = ${a[j]}` });
  } else if (step.comparing.length === 1) {
    const i = step.comparing[0];
    if (i >= 0 && i < a.length) vars.push({ name: 'i', value: `a[${i}] = ${a[i]}` });
  }
  if (step.swapping.length === 2) {
    const [i, j] = step.swapping;
    if (i >= 0 && j >= 0 && i < a.length && j < a.length) {
      vars.push({ name: 'swap', value: `[${i}]↔[${j}] (${a[i]}, ${a[j]})` });
    }
  } else if (step.swapping.length === 1) {
    const k = step.swapping[0];
    if (k >= 0 && k < a.length) {
      vars.push({ name: 'écrit', value: `a[${k}] ← ${a[k]}` });
    }
  }
  if (algo === 'shell') {
    const m = step.action.match(/gap\s*(\d+)/i);
    if (m) vars.push({ name: 'gap', value: m[1] });
  }
  if (algo === 'radix_lsd') {
    const m = step.action.match(/×(\d+)/);
    if (m) vars.push({ name: 'exp', value: m[1] });
  }
  vars.push({ name: 'comp', value: String(step.comparisons) });
  vars.push({ name: 'écrit.', value: String(step.writes) });

  return vars;
}

/**
 * Resolves the exact 1-indexed active line(s) in the algorithm's Python, JS, C++, or Rust code
 * corresponding to the current sorting step.
 */
export function resolveActiveCodeLine(
  algo: UnifiedSortAlgo,
  _lang: CodeLang,
  step: SortStep,
  codeLines: string[],
): SyncedCodeHighlight {
  const act = step.action.toLowerCase();
  const variables = extractLiveVariables(algo, step);
  const lastLine = Math.max(1, codeLines.length);

  // Common start / end steps across all 11 algorithms
  if (act === 'initial') {
    return {
      lineNumbers: [1],
      phaseLabel: 'Entrée dans la fonction avec le tableau initial',
      variables,
    };
  }
  if (act === 'terminé') {
    const ret = findLines(codeLines, [/^\s*return\b/, /^\s*out\s*$/], true);
    return {
      lineNumbers: ret.length > 0 ? ret : [lastLine],
      phaseLabel: 'Tri terminé — tableau ordonné renvoyé',
      variables,
    };
  }

  let lineNumbers: number[] = [];
  let phaseLabel = step.action;

  switch (algo) {
    case 'quicksort': {
      if (act.includes('partition')) {
        lineNumbers = findLines(codeLines, [/pivot\s*=/]);
        phaseLabel = 'Sélection du pivot de partition (arr[hi])';
      } else if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/<=\s*pivot/]);
        phaseLabel = 'Test arr[j] ≤ pivot dans la boucle de partition';
      } else if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(.*i.*j|\[arr\[i\],\s*arr\[j\]\]|arr\[i\],\s*arr\[j\]/]);
        phaseLabel = 'Échange arr[i] ↔ arr[j] et avancée de la frontière i';
      } else if (act.includes('pivot fixé')) {
        lineNumbers = findLines(codeLines, [/swap\(.*hi|\[arr\[i\],\s*arr\[hi\]\]|arr\[i\],\s*arr\[hi\]/], true);
        phaseLabel = 'Placement définitif du pivot à sa position finale i';
      }
      break;
    }

    case 'mergesort': {
      if (act === 'fusion') {
        lineNumbers = findLines(codeLines, [/mid\s*=|left\s*=\s*mergesort|merge\(/]);
        phaseLabel = 'Préparation de la fusion des deux sous-tableaux triés';
      } else if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/left\[i\]\s*<=\s*right\[j\]/]);
        phaseLabel = 'Comparaison des têtes left[i] et right[j]';
      } else if (act.includes('écrit fusion')) {
        lineNumbers = findLines(codeLines, [/res\.append|a\[k\+\+\]|arr\[k\]\s*=|out\.push/]);
        phaseLabel = 'Écriture du plus petit des deux éléments dans la sortie';
      } else if (act.includes('copie reste g')) {
        lineNumbers = findLines(codeLines, [/while\s*\(?\s*i\s*<\s*left|left\[i:\]|left\.slice\(i\)/], true);
        phaseLabel = 'Recopie des éléments restants du bloc gauche';
      } else if (act.includes('copie reste d')) {
        lineNumbers = findLines(codeLines, [/while\s*\(?\s*j\s*<\s*right|right\[j:\]|right\.slice\(j\)/], true);
        phaseLabel = 'Recopie des éléments restants du bloc droit';
      }
      break;
    }

    case 'heapsort': {
      if (act.includes('sift-down')) {
        lineNumbers = findLines(codeLines, [/swap\(.*root.*largest|arr\[root\],\s*arr\[largest\]|\[arr\[root\],\s*arr\[largest\]\]/]);
        phaseLabel = 'Tamisage descendant (heapify) : échange parent ↔ plus grand enfant';
      } else if (act.includes('tas max prêt')) {
        lineNumbers = findLines(codeLines, [/heapify\(.*n,\s*i\)/]);
        phaseLabel = 'Construction du Max-Heap initial terminée (racine = maximum)';
      } else if (act.includes('extraction')) {
        lineNumbers = findLines(codeLines, [/swap\(.*0,\s*i|arr\[0\],\s*arr\[i\]|\[arr\[0\],\s*arr\[i\]\]/], true);
        phaseLabel = 'Extraction du maximum arr[0] vers la zone finale triée arr[i]';
      }
      break;
    }

    case 'insertion': {
      if (act.includes('sélection')) {
        lineNumbers = findLines(codeLines, [/\bkey\s*=/]);
        phaseLabel = 'Mémorisation de la clé courante arr[i] à insérer';
      } else if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/while\b.*>\s*key/]);
        phaseLabel = 'Comparaison de la clé avec l’élément précédent dans la zone triée';
      } else if (act.includes('décalage')) {
        lineNumbers = findLines(codeLines, [/\[j\s*\+\s*1\]\s*=\s*(arr|a)\[j\]|arr\[j\]\s*=\s*arr\[j\s*-\s*1\]/]);
        phaseLabel = 'Décalage d’un élément plus grand vers la droite';
      } else if (act.includes('insertion')) {
        lineNumbers = findLines(codeLines, [/=\s*key\s*;?\s*$/], true);
        phaseLabel = 'Insertion de la clé à sa position définitive';
      }
      break;
    }

    case 'selection': {
      if (act.includes('cherche min')) {
        lineNumbers = findLines(codeLines, [/<\s*(arr|a)\[min/i]);
        phaseLabel = 'Recherche du minimum dans le suffixe non trié [i..n−1]';
      } else if (act.includes('échange min')) {
        lineNumbers = findLines(codeLines, [/swap\(|min_idx\]|minIdx\]/], true);
        phaseLabel = 'Échange du minimum trouvé avec la position courante i';
      }
      break;
    }

    case 'bubble': {
      if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/>\s*(arr|a)\[j\s*\+\s*1\]/]);
        phaseLabel = 'Comparaison des voisins adjacents arr[j] > arr[j + 1]';
      } else if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(|arr\[j\s*\+\s*1\],\s*arr\[j\]/]);
        phaseLabel = 'Inversion des deux éléments adjacents (bulle vers la droite)';
      } else if (act.includes('arrêt anticipé')) {
        lineNumbers = findLines(codeLines, [/break/]);
        phaseLabel = 'Aucun échange sur la passe → arrêt anticipé O(n)';
      }
      break;
    }

    case 'shell': {
      if (act.includes('décalage')) {
        lineNumbers = findLines(codeLines, [/\[j\]\s*=\s*(arr|a)\[j\s*-\s*gap\]/]);
        phaseLabel = 'Décalage à distance gap (arr[j] ← arr[j − gap])';
      } else if (act.includes('gap')) {
        lineNumbers = findLines(codeLines, [/while\b.*>\s*temp/]);
        phaseLabel = 'Comparaison espacée arr[j − gap] > temp';
      }
      break;
    }

    case 'radix_lsd': {
      lineNumbers = findLines(codeLines, [/buckets\[.*%\s*10|flatten|flat\(\)|buckets\[b\]/]);
      phaseLabel = 'Distribution stable dans les 10 seaux (0..9) selon le chiffre courant';
      break;
    }

    case 'timsort': {
      if (act.includes('run insertion')) {
        lineNumbers = findLines(codeLines, [/start\s*=|for\s+start\b/]);
        phaseLabel = 'Tri par insertion sur un mini-run local';
      } else if (act.includes('décalage run')) {
        lineNumbers = findLines(codeLines, [/\[j\s*\+\s*1\]\s*=\s*(arr|a)\[j\]|arr\[j\]\s*=\s*arr\[j\s*-\s*1\]/]);
        phaseLabel = 'Décalage interne au mini-run d’insertion';
      } else if (act.includes('fusion runs')) {
        lineNumbers = findLines(codeLines, [/mid\s*=.*size/]);
        phaseLabel = 'Fusion équilibrée de deux runs adjacents triés';
      } else if (act.includes('écrit fusion')) {
        lineNumbers = findLines(codeLines, [/L\[i\]\s*<=\s*R\[j\]|l\[i\]\s*<=\s*r\[j\]/]);
        phaseLabel = 'Comparaison et écriture du plus petit élément entre L et R';
      } else if (act.includes('run fusionné')) {
        lineNumbers = findLines(codeLines, [/size\s*\*=\s*2|while\s*\(?\s*j\s*<\s*[Rr]/], true);
        phaseLabel = 'Run fusionné et certifié trié';
      }
      break;
    }

    case 'counting': {
      if (act.includes('comptage')) {
        lineNumbers = findLines(codeLines, [/counts\[|cnt\[/], false);
        const inc = findRangeLines(codeLines, /(\+= 1|\+\+)/);
        if (inc.length > 0) lineNumbers = [inc[0]];
        phaseLabel = 'Incrémentation de l’histogramme des fréquences cnt[x − lo]';
      } else if (act.includes('reconstruction')) {
        lineNumbers = findLines(codeLines, [/extend|insert|push/], true);
        phaseLabel = 'Reconstruction du tableau trié depuis les fréquences comptées';
      }
      break;
    }

    case 'bucket': {
      if (act.includes('distribution')) {
        lineNumbers = findLines(codeLines, [/buckets\[.*(append|push)/]);
        phaseLabel = 'Distribution de l’élément dans son seau proportionnel';
      } else if (act.includes('collecte')) {
        lineNumbers = findLines(codeLines, [/sorted\(b\)|b\.sort|out\.insert|out\.extend|out\.push|flatMap/], true);
        phaseLabel = 'Tri local du seau et collecte ordonnée dans le tableau';
      }
      break;
    }

    case 'introsort': {
      if (act.includes('insertion') || act.includes('décalage') || act.includes('placement')) {
        lineNumbers = findLines(codeLines, [/key\s*=|arr\[j\s*\+\s*1\]|a\[j\s*\+\s*1\]|arr\[j\]\s*=\s*arr\[j\s*-\s*1\]/]);
        phaseLabel = 'Tri par insertion sur petit sous-tableau (seuil ≤ 5)';
      } else if (act.includes('repli heapsort')) {
        lineNumbers = findLines(codeLines, [/heapsort|sort_heap|make_heap|Repli HeapSort/i]);
        phaseLabel = 'Profondeur limite atteinte → bascule HeapSort O(n log n)';
      } else if (act.includes('partition')) {
        lineNumbers = findLines(codeLines, [/pivot\s*=/]);
        phaseLabel = 'Partition QuickSort avec pivot médiane-de-3';
      } else if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/<=\s*pivot/]);
        phaseLabel = 'Comparaison arr[j] ≤ pivot dans Introsort';
      } else if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(.*i.*j|arr\[i\],\s*arr\[j\]|\[arr\[i\],\s*arr\[j\]\]/]);
        phaseLabel = 'Échange arr[i] ↔ arr[j] dans la partition';
      } else if (act.includes('pivot fixé')) {
        lineNumbers = findLines(codeLines, [/swap\(.*hi|arr\[i\],\s*arr\[hi\]|\[arr\[i\],\s*arr\[hi\]\]/], true);
        phaseLabel = 'Placement final du pivot à sa position i';
      }
      break;
    }

    case 'radix_msd': {
      lineNumbers = findLines(codeLines, [/buckets\[.*%\s*10/]);
      phaseLabel = 'Partition récursive par chiffre de poids fort (MSD) dans les 10 seaux';
      break;
    }

    case 'pdqsort': {
      if (act.includes('motif trié')) {
        lineNumbers = findLines(codeLines, [/is_sorted|all\(.*<=|if\s*\(asc\)/]);
        phaseLabel = 'Motif déjà trié détecté → arrêt instantané O(n)';
      } else if (act.includes('motif inversé')) {
        lineNumbers = findLines(codeLines, [/reverse|if\s*\(desc\)/]);
        phaseLabel = 'Suite décroissante détectée → inversion en place O(n)';
      } else if (act.includes('repli heapsort')) {
        lineNumbers = findLines(codeLines, [/bad\s*==\s*0|bad_allowed\s*==\s*0|bad\s*===\s*0/]);
        phaseLabel = 'Trop de pivots déséquilibrés → repli HeapSort garanti';
      } else if (act.includes('partition 3-way') || act.includes('pivot 3-way')) {
        lineNumbers = findLines(codeLines, [/pivot\s*=/]);
        phaseLabel = 'Partition 3 voies (< pivot, == pivot, > pivot)';
      } else if (act.includes('< pivot') || act.includes('compare 3-way')) {
        lineNumbers = findLines(codeLines, [/<\s*pivot/]);
        phaseLabel = 'Traitement branche arr[i] < pivot (zone gauche)';
      } else if (act.includes('> pivot')) {
        lineNumbers = findLines(codeLines, [/>\s*pivot/]);
        phaseLabel = 'Traitement branche arr[i] > pivot (zone droite)';
      } else if (act.includes('insertion') || act.includes('décalage') || act.includes('placement')) {
        lineNumbers = findLines(codeLines, [/pdqsort\(/], true);
        phaseLabel = 'Finition rapide par insertion sur petit bloc';
      }
      break;
    }

    case 'cocktail': {
      if (act.includes('droite') || act.includes('→')) {
        lineNumbers = findLines(codeLines, [/>\s*(arr|a)\[i\s*\+\s*1\]/]);
        phaseLabel = 'Passe aller (gauche → droite) : pousse le maximum';
      } else if (act.includes('gauche') || act.includes('←')) {
        lineNumbers = findLines(codeLines, [/>\s*(arr|a)\[i\]/], true);
        phaseLabel = 'Passe retour (droite → gauche) : remonte les petites valeurs';
      }
      break;
    }

    case 'comb': {
      if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/>\s*(arr|a)\[i\s*\+\s*gap\]/]);
        phaseLabel = 'Comparaison à écart gap (arr[i] > arr[i + gap])';
      } else if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(|arr\[i\s*\+\s*gap\],\s*arr\[i\]/]);
        phaseLabel = 'Échange espacé à distance gap';
      }
      break;
    }

    case 'cycle': {
      if (act.includes('écriture cycle')) {
        lineNumbers = findLines(codeLines, [/swap\(item|arr\[pos\],\s*item|\[arr\[pos\],\s*item\]/]);
        phaseLabel = 'Écriture directe de l’élément à son rang final exact';
      } else if (act.includes('rotation cycle')) {
        lineNumbers = findLines(codeLines, [/swap\(item|arr\[pos\],\s*item|\[arr\[pos\],\s*item\]/], true);
        phaseLabel = 'Rotation du cycle en place (1 écriture par élément)';
      }
      break;
    }

    case 'tree_sort': {
      if (act.includes('insertion avl')) {
        lineNumbers = findLines(codeLines, [/insert\(|entry\(x\)/]);
        phaseLabel = 'Insertion dans l’arbre binaire de recherche équilibré (AVL)';
      } else if (act.includes('parcours infixe')) {
        lineNumbers = findLines(codeLines, [/inorder|out\.push|out\.append/], true);
        phaseLabel = 'Parcours infixe (Gauche → Nœud → Droite) produisant la suite triée';
      }
      break;
    }

    case 'bitonic': {
      if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(|arr\[i\s*\+\s*m\],\s*arr\[i\]/]);
        phaseLabel = 'Échange sur comparateur du réseau bitonique';
      } else {
        lineNumbers = findLines(codeLines, [/>\s*(arr|a)\[i\s*\+\s*m\]/]);
        phaseLabel = 'Comparaison sur le réseau bitonique (sens ↑ ou ↓)';
      }
      break;
    }

    case 'odd_even': {
      if (act.includes('impair')) {
        lineNumbers = findLines(codeLines, [/1,\s*n|i\s*=\s*1|1\.\./]);
        const sw = findLines(codeLines, [/>\s*(arr|a)\[i\s*\+\s*1\]/]);
        if (act.includes('échange') && sw.length > 0) lineNumbers = sw;
        phaseLabel = 'Phase impaire : comparaison/échange des paires (1,2), (3,4)…';
      } else if (act.includes('pair')) {
        lineNumbers = findLines(codeLines, [/0,\s*n|i\s*=\s*0|0\.\./], true);
        const sw = findLines(codeLines, [/>\s*(arr|a)\[i\s*\+\s*1\]/], true);
        if (act.includes('échange') && sw.length > 0) lineNumbers = sw;
        phaseLabel = 'Phase paire : comparaison/échange des paires (0,1), (2,3)…';
      }
      break;
    }

    case 'bogosort': {
      if (act.includes('mélange')) {
        lineNumbers = findLines(codeLines, [/shuffle|swap\(i,\s*j\)|\[arr\[i\],\s*arr\[j\]\]/]);
        phaseLabel = 'Mélange aléatoire complet du tableau (Fisher-Yates)';
      } else if (act.includes('limite')) {
        lineNumbers = findLines(codeLines, [/while\b/]);
        phaseLabel = 'Plafond pédagogique atteint (explosion combinatoire O((n+1)!))';
      }
      break;
    }

    case 'custom': {
      if (act.includes('compare')) {
        lineNumbers = findLines(codeLines, [/compare\(|a\[.*\]\s*[<>]=?/]);
        phaseLabel = 'Comparaison dans votre algorithme personnalisé';
      } else if (act.includes('échange')) {
        lineNumbers = findLines(codeLines, [/swap\(|a\[.*\]\s*=/]);
        phaseLabel = 'Échange dans votre algorithme personnalisé';
      } else if (act.includes('écriture')) {
        lineNumbers = findLines(codeLines, [/set\(|a\[.*\]\s*=/]);
        phaseLabel = 'Écriture directe dans a[i]';
      } else if (act.includes('pivot')) {
        lineNumbers = findLines(codeLines, [/markPivot\(/]);
        phaseLabel = 'Marquage du pivot / clé';
      }
      break;
    }
  }

  // Safe fallback: never return empty or out-of-range line numbers
  if (lineNumbers.length === 0) {
    lineNumbers = [Math.min(2, lastLine)];
  }
  lineNumbers = lineNumbers.filter((n) => n >= 1 && n <= lastLine);
  if (lineNumbers.length === 0) lineNumbers = [1];

  return {
    lineNumbers,
    phaseLabel,
    variables,
  };
}

import type { SortAlgoMeta, SortStep, SortTraceResult } from './algoGridAndSortEngine.ts';

// ── 1. ADVANCED SORTING ALGORITHMS (TimSort, Counting Sort, Bucket Sort) ─────

export type AdvSortAlgoId = 'timsort' | 'counting' | 'bucket';

export const ADV_SORT_META: Record<AdvSortAlgoId, Omit<SortAlgoMeta, 'id'> & { id: AdvSortAlgoId }> = {
  timsort: {
    id: 'timsort',
    name: 'TimSort (Hybride Python/Java)',
    best: 'O(n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    inPlace: false,
    description: 'Découpe en mini-runs triés par insertion, puis fusionne les runs de manière équilibrée (tri natif Python/Java).',
  },
  counting: {
    id: 'counting',
    name: 'Counting Sort (Tri par comptage)',
    best: 'O(n + k)',
    average: 'O(n + k)',
    worst: 'O(n + k)',
    space: 'O(k)',
    stable: true,
    inPlace: false,
    description: 'Compte la fréquence de chaque valeur entière (sans comparaison directe) puis reconstruit le tableau trié.',
  },
  bucket: {
    id: 'bucket',
    name: 'Bucket Sort (Tri par paquets)',
    best: 'O(n + k)',
    average: 'O(n + k)',
    worst: 'O(n²)',
    space: 'O(n + k)',
    stable: true,
    inPlace: false,
    description: 'Distribue les éléments dans K intervalles (seaux), trie chaque seau par insertion puis concatène.',
  },
};

export function runAdvancedSort(
  rawInput: number[],
  algo: AdvSortAlgoId,
): Omit<SortTraceResult, 'algo' | 'meta'> & { algo: AdvSortAlgoId; meta: (typeof ADV_SORT_META)[AdvSortAlgoId] } {
  const arr = [...rawInput];
  const n = arr.length;
  let comparisons = 0;
  let writes = 0;
  const sortedSet = new Set<number>();
  const steps: SortStep[] = [];

  const snap = (
    action: string,
    detail: string,
    comparing: number[] = [],
    swapping: number[] = [],
    range?: [number, number],
    buckets?: number[][],
  ) => {
    if (steps.length >= 1200) return;
    steps.push({
      index: steps.length,
      action,
      detail,
      array: [...arr],
      comparing,
      swapping,
      sortedIndices: Array.from(sortedSet),
      range,
      buckets,
      comparisons,
      writes,
    });
  };

  snap('Initial', `Tableau initial (${n} éléments) : [${arr.join(', ')}]`);

  if (algo === 'timsort') {
    const MIN_RUN = 4;
    for (let start = 0; start < n; start += MIN_RUN) {
      const end = Math.min(start + MIN_RUN - 1, n - 1);
      snap('Run Insertion', `Tri du mini-run [${start}..${end}] par insertion`, [], [], [start, end]);
      for (let i = start + 1; i <= end; i++) {
        const key = arr[i];
        let j = i - 1;
        while (j >= start) {
          comparisons++;
          if (arr[j] > key) {
            arr[j + 1] = arr[j];
            writes++;
            snap('Décalage run', `Décale arr[${j}]=${arr[j]} vers [${j + 1}]`, [j, j + 1], [j + 1], [start, end]);
            j--;
          } else {
            break;
          }
        }
        arr[j + 1] = key;
        writes++;
      }
    }

    for (let size = MIN_RUN; size < n; size *= 2) {
      for (let left = 0; left < n; left += 2 * size) {
        const mid = Math.min(left + size - 1, n - 1);
        const right = Math.min(left + 2 * size - 1, n - 1);
        if (mid >= right) continue;
        const L = arr.slice(left, mid + 1);
        const R = arr.slice(mid + 1, right + 1);
        let i = 0;
        let j = 0;
        let k = left;
        snap('Fusion runs', `Fusionne run [${left}..${mid}] et [${mid + 1}..${right}]`, [], [], [left, right]);
        while (i < L.length && j < R.length) {
          comparisons++;
          arr[k] = L[i] <= R[j] ? L[i++] : R[j++];
          writes++;
          snap('Écrit fusion', `Écrit ${arr[k]} à [${k}]`, [], [k], [left, right]);
          k++;
        }
        while (i < L.length) {
          arr[k++] = L[i++];
          writes++;
        }
        while (j < R.length) {
          arr[k++] = R[j++];
          writes++;
        }
        snap('Run fusionné', `Bloc [${left}..${right}] trié`, [], [], [left, right]);
      }
    }
  } else if (algo === 'counting') {
    if (n > 0) {
      const minV = Math.min(...arr);
      const maxV = Math.max(...arr);
      const span = maxV - minV + 1;
      if (span <= 2000) {
        const counts = new Array<number>(span).fill(0);
        for (let i = 0; i < n; i++) {
          counts[arr[i] - minV]++;
          snap('Comptage', `arr[${i}] = ${arr[i]} → count[${arr[i]}] = ${counts[arr[i] - minV]}`, [i]);
        }
        // Build 10 visual display buckets for histogram
        const nonZeroBuckets: number[][] = [];
        let idx = 0;
        for (let v = 0; v < span; v++) {
          if (counts[v] > 0) {
            nonZeroBuckets.push(Array(counts[v]).fill(v + minV));
            for (let c = 0; c < counts[v]; c++) {
              arr[idx] = v + minV;
              writes++;
              sortedSet.add(idx);
              snap('Reconstruction', `Écrit ${v + minV} à l’indice ${idx}`, [], [idx], undefined, nonZeroBuckets.slice(0, 10));
              idx++;
            }
          }
        }
      } else {
        // Fallback for giant sparse ranges
        arr.sort((a, b) => a - b);
        writes += n;
      }
    }
  } else if (algo === 'bucket') {
    if (n > 0) {
      const minV = Math.min(...arr);
      const maxV = Math.max(...arr);
      const k = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(n))));
      const buckets: number[][] = Array.from({ length: k }, () => []);
      const range = Math.max(1, maxV - minV + 1);

      for (let i = 0; i < n; i++) {
        const bIdx = Math.min(k - 1, Math.floor(((arr[i] - minV) / range) * k));
        buckets[bIdx].push(arr[i]);
        snap(
          'Distribution seau',
          `Place ${arr[i]} dans le seau #${bIdx}`,
          [i],
          [],
          undefined,
          buckets.map((b) => [...b]),
        );
      }

      let idx = 0;
      for (let b = 0; b < k; b++) {
        // Insertion sort inside bucket
        for (let i = 1; i < buckets[b].length; i++) {
          const key = buckets[b][i];
          let j = i - 1;
          while (j >= 0 && buckets[b][j] > key) {
            comparisons++;
            buckets[b][j + 1] = buckets[b][j];
            j--;
          }
          buckets[b][j + 1] = key;
        }
        for (const val of buckets[b]) {
          arr[idx] = val;
          writes++;
          sortedSet.add(idx);
          snap(
            `Collecte seau #${b}`,
            `Récupère ${val} (trié dans le seau #${b}) → arr[${idx}]`,
            [],
            [idx],
            undefined,
            buckets.map((bk) => [...bk]),
          );
          idx++;
        }
      }
    }
  }

  for (let i = 0; i < n; i++) sortedSet.add(i);
  snap('Terminé', `Tableau trié : [${arr.join(', ')}]`);

  return {
    algo,
    meta: ADV_SORT_META[algo],
    input: rawInput,
    output: arr,
    comparisons,
    writes,
    steps,
  };
}

// ── 2. QUICKSELECT (k-th smallest in O(n) average) + EXP & TERNARY SEARCH ────

export interface QuickSelectStep {
  step: number;
  lo: number;
  hi: number;
  pivotIdx: number;
  pivotVal: number;
  array: number[];
  decision: string;
}

export interface QuickSelectResult {
  k: number; // 1-based
  value: number;
  comparisons: number;
  steps: QuickSelectStep[];
}

export function runQuickSelect(rawInput: number[], kOneBased: number): QuickSelectResult {
  const arr = [...rawInput];
  const n = arr.length;
  const k = Math.max(1, Math.min(n, Math.floor(kOneBased)));
  const targetIdx = k - 1;
  let lo = 0;
  let hi = n - 1;
  let comparisons = 0;
  const steps: QuickSelectStep[] = [];

  while (lo <= hi) {
    const pivotVal = arr[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      comparisons++;
      if (arr[j] <= pivotVal) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        i++;
      }
    }
    [arr[i], arr[hi]] = [arr[hi], arr[i]];

    if (i === targetIdx) {
      steps.push({
        step: steps.length + 1,
        lo,
        hi,
        pivotIdx: i,
        pivotVal,
        array: [...arr],
        decision: `Pivot ${pivotVal} placé exactement au rang #${k} (indice ${i}) → TROUVÉ sans trier le reste !`,
      });
      return { k, value: arr[i], comparisons, steps };
    } else if (i < targetIdx) {
      steps.push({
        step: steps.length + 1,
        lo,
        hi,
        pivotIdx: i,
        pivotVal,
        array: [...arr],
        decision: `Pivot ${pivotVal} au rang #${i + 1} < #${k} → on ignore la gauche [${lo}..${i}] et on continue dans [${i + 1}..${hi}]`,
      });
      lo = i + 1;
    } else {
      steps.push({
        step: steps.length + 1,
        lo,
        hi,
        pivotIdx: i,
        pivotVal,
        array: [...arr],
        decision: `Pivot ${pivotVal} au rang #${i + 1} > #${k} → on ignore la droite [${i}..${hi}] et on continue dans [${lo}..${i - 1}]`,
      });
      hi = i - 1;
    }
  }

  return { k, value: arr[targetIdx] ?? 0, comparisons, steps };
}

export interface SearchTraceStep {
  step: number;
  phase: string;
  bounds: string;
  probed: string;
  decision: string;
  found: boolean;
}

export function runExponentialSearch(
  rawInput: number[],
  target: number,
): { sortedArray: number[]; foundIndex: number; steps: SearchTraceStep[] } {
  const arr = [...rawInput].sort((a, b) => a - b);
  const n = arr.length;
  const steps: SearchTraceStep[] = [];
  if (n === 0) return { sortedArray: arr, foundIndex: -1, steps };

  if (arr[0] === target) {
    steps.push({ step: 1, phase: 'Borne 0', bounds: '[0..0]', probed: `arr[0]=${arr[0]}`, decision: 'TROUVÉ immédiatement en 0 !', found: true });
    return { sortedArray: arr, foundIndex: 0, steps };
  }

  let bound = 1;
  while (bound < n && arr[bound] < target) {
    steps.push({
      step: steps.length + 1,
      phase: 'Doublement',
      bounds: `[0..${bound}]`,
      probed: `arr[${bound}]=${arr[bound]}`,
      decision: `${arr[bound]} < ${target} → on double la borne (${bound} → ${bound * 2})`,
      found: false,
    });
    bound *= 2;
  }

  let lo = Math.floor(bound / 2);
  let hi = Math.min(bound, n - 1);
  let foundIndex = -1;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (arr[mid] === target) {
      foundIndex = mid;
      steps.push({
        step: steps.length + 1,
        phase: 'Dichotomie',
        bounds: `[${lo}..${hi}]`,
        probed: `mid=${mid} (${arr[mid]})`,
        decision: `arr[${mid}] == ${target} → TROUVÉ !`,
        found: true,
      });
      break;
    } else if (arr[mid] < target) {
      steps.push({
        step: steps.length + 1,
        phase: 'Dichotomie',
        bounds: `[${lo}..${hi}]`,
        probed: `mid=${mid} (${arr[mid]})`,
        decision: `${arr[mid]} < ${target} → droite [${mid + 1}..${hi}]`,
        found: false,
      });
      lo = mid + 1;
    } else {
      steps.push({
        step: steps.length + 1,
        phase: 'Dichotomie',
        bounds: `[${lo}..${hi}]`,
        probed: `mid=${mid} (${arr[mid]})`,
        decision: `${arr[mid]} > ${target} → gauche [${lo}..${mid - 1}]`,
        found: false,
      });
      hi = mid - 1;
    }
  }

  return { sortedArray: arr, foundIndex, steps };
}

export function runTernarySearch(
  rawInput: number[],
  target: number,
): { sortedArray: number[]; foundIndex: number; steps: SearchTraceStep[] } {
  const arr = [...rawInput].sort((a, b) => a - b);
  const steps: SearchTraceStep[] = [];
  let lo = 0;
  let hi = arr.length - 1;
  let foundIndex = -1;

  while (lo <= hi) {
    const third = Math.floor((hi - lo) / 3);
    const m1 = lo + third;
    const m2 = hi - third;

    if (arr[m1] === target) {
      foundIndex = m1;
      steps.push({
        step: steps.length + 1,
        phase: 'Tiers 1',
        bounds: `[${lo}..${hi}]`,
        probed: `m1=${m1}(${arr[m1]}), m2=${m2}(${arr[m2]})`,
        decision: `arr[${m1}] == ${target} → TROUVÉ sur m1 !`,
        found: true,
      });
      break;
    }
    if (arr[m2] === target) {
      foundIndex = m2;
      steps.push({
        step: steps.length + 1,
        phase: 'Tiers 2',
        bounds: `[${lo}..${hi}]`,
        probed: `m1=${m1}(${arr[m1]}), m2=${m2}(${arr[m2]})`,
        decision: `arr[${m2}] == ${target} → TROUVÉ sur m2 !`,
        found: true,
      });
      break;
    }

    if (target < arr[m1]) {
      steps.push({
        step: steps.length + 1,
        phase: 'Division /3',
        bounds: `[${lo}..${hi}]`,
        probed: `m1=${m1}(${arr[m1]}), m2=${m2}(${arr[m2]})`,
        decision: `${target} < arr[${m1}] → 1er tiers [${lo}..${m1 - 1}]`,
        found: false,
      });
      hi = m1 - 1;
    } else if (target > arr[m2]) {
      steps.push({
        step: steps.length + 1,
        phase: 'Division /3',
        bounds: `[${lo}..${hi}]`,
        probed: `m1=${m1}(${arr[m1]}), m2=${m2}(${arr[m2]})`,
        decision: `${target} > arr[${m2}] → 3e tiers [${m2 + 1}..${hi}]`,
        found: false,
      });
      lo = m2 + 1;
    } else {
      steps.push({
        step: steps.length + 1,
        phase: 'Division /3',
        bounds: `[${lo}..${hi}]`,
        probed: `m1=${m1}(${arr[m1]}), m2=${m2}(${arr[m2]})`,
        decision: `Entre m1 et m2 → tiers central [${m1 + 1}..${m2 - 1}]`,
        found: false,
      });
      lo = m1 + 1;
      hi = m2 - 1;
    }
  }

  return { sortedArray: arr, foundIndex, steps };
}

// ── 3. TRIE (PREFIX TREE) WITH LIVE AUTOCOMPLETE & PREFIX COUNTING ───────────

interface TrieNodeInt {
  id: string;
  char: string;
  prefixCount: number;
  isEnd: boolean;
  children: Map<string, TrieNodeInt>;
}

export interface TrieLayoutNode {
  id: string;
  char: string;
  prefixCount: number;
  isEnd: boolean;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  highlighted: boolean;
}

export interface TrieVisualState {
  words: string[];
  queryPrefix: string;
  matches: string[];
  prefixMatchCount: number;
  nodeCount: number;
  nodes: TrieLayoutNode[];
}

export function buildTrieVisualState(rawWords: string[], queryPrefix: string): TrieVisualState {
  const words = Array.from(
    new Set(
      rawWords
        .map((w) => w.trim().toLowerCase().replace(/[^a-z0-9àéèêëîïôùûç_-]/gi, ''))
        .filter((w) => w.length > 0),
    ),
  ).slice(0, 30);

  const root: TrieNodeInt = { id: 'root', char: '∅', prefixCount: 0, isEnd: false, children: new Map() };
  let nodeCounter = 1;

  for (const w of words) {
    let cur = root;
    cur.prefixCount++;
    for (const ch of w) {
      if (!cur.children.has(ch)) {
        cur.children.set(ch, {
          id: `t${nodeCounter++}`,
          char: ch,
          prefixCount: 0,
          isEnd: false,
          children: new Map(),
        });
      }
      cur = cur.children.get(ch)!;
      cur.prefixCount++;
    }
    cur.isEnd = true;
  }

  // Trace query prefix & collect autocomplete matches
  const cleanPrefix = queryPrefix.trim().toLowerCase();
  const highlightedIds = new Set<string>(['root']);
  let cur: TrieNodeInt | undefined = root;
  let validPrefix = true;
  for (const ch of cleanPrefix) {
    if (cur && cur.children.has(ch)) {
      cur = cur.children.get(ch)!;
      highlightedIds.add(cur.id);
    } else {
      validPrefix = false;
      cur = undefined;
      break;
    }
  }

  const matches: string[] = [];
  const prefixMatchCount = validPrefix && cur ? cur.prefixCount : 0;

  if (validPrefix && cur) {
    const collect = (node: TrieNodeInt, acc: string) => {
      highlightedIds.add(node.id);
      if (node.isEnd) matches.push(acc);
      const keys = Array.from(node.children.keys()).sort();
      for (const k of keys) collect(node.children.get(k)!, acc + k);
    };
    collect(cur, cleanPrefix);
  }

  // Clean leaf-count proportional SVG layout
  const leafWeight = new Map<string, number>();
  const countLeaves = (n: TrieNodeInt): number => {
    if (n.children.size === 0) {
      leafWeight.set(n.id, 1);
      return 1;
    }
    let sum = 0;
    for (const ch of n.children.values()) sum += countLeaves(ch);
    leafWeight.set(n.id, sum);
    return sum;
  };
  const totalLeaves = Math.max(1, countLeaves(root));

  const nodes: TrieLayoutNode[] = [];
  const place = (
    n: TrieNodeInt,
    xMin: number,
    xMax: number,
    depth: number,
    px?: number,
    py?: number,
  ) => {
    const x = Math.round((xMin + xMax) / 2);
    const y = 32 + depth * 56;
    nodes.push({
      id: n.id,
      char: n.char,
      prefixCount: n.prefixCount,
      isEnd: n.isEnd,
      x,
      y,
      parentX: px,
      parentY: py,
      highlighted: cleanPrefix.length > 0 && highlightedIds.has(n.id),
    });
    const keys = Array.from(n.children.keys()).sort();
    const myLeaves = leafWeight.get(n.id) ?? 1;
    let cursor = xMin;
    for (const k of keys) {
      const child = n.children.get(k)!;
      const w = ((leafWeight.get(child.id) ?? 1) / myLeaves) * (xMax - xMin);
      place(child, cursor, cursor + w, depth + 1, x, y);
      cursor += w;
    }
  };
  place(root, 24, Math.max(700, totalLeaves * 55), 0);

  return {
    words,
    queryPrefix: cleanPrefix,
    matches,
    prefixMatchCount,
    nodeCount: nodes.length,
    nodes,
  };
}

// ── 4. UNION-FIND (DSU) WITH PATH COMPRESSION & UNION BY RANK/SIZE ───────────

export type DsuOp =
  | { id: string; type: 'union'; a: number; b: number }
  | { id: string; type: 'find'; x: number };

export interface DsuForestNode {
  id: number;
  parent: number;
  rank: number;
  size: number;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  highlighted: boolean;
}

export interface DsuStep {
  index: number;
  action: string;
  detail: string;
  parent: number[];
  rank: number[];
  size: number[];
  components: number;
  compressedCount: number;
  highlightIds: number[];
  nodes: DsuForestNode[];
}

function layoutDsuForest(parent: number[], rank: number[], size: number[], highlight: number[]): DsuForestNode[] {
  const n = parent.length;
  const children = new Map<number, number[]>();
  const roots: number[] = [];
  for (let i = 0; i < n; i++) children.set(i, []);
  for (let i = 0; i < n; i++) {
    if (parent[i] === i) roots.push(i);
    else children.get(parent[i])!.push(i);
  }

  const subWidth = new Map<number, number>();
  const measure = (u: number): number => {
    const ch = children.get(u) ?? [];
    if (ch.length === 0) {
      subWidth.set(u, 1);
      return 1;
    }
    const s = ch.reduce((acc, c) => acc + measure(c), 0);
    subWidth.set(u, s);
    return s;
  };
  const totalW = Math.max(1, roots.reduce((acc, r) => acc + measure(r), 0));

  const out: DsuForestNode[] = [];
  const hiSet = new Set(highlight);
  const place = (u: number, xMin: number, xMax: number, depth: number, px?: number, py?: number) => {
    const x = Math.round((xMin + xMax) / 2);
    const y = 38 + depth * 64;
    out.push({
      id: u,
      parent: parent[u],
      rank: rank[u],
      size: size[u],
      x,
      y,
      parentX: px,
      parentY: py,
      highlighted: hiSet.has(u),
    });
    const ch = children.get(u) ?? [];
    const myW = subWidth.get(u) ?? 1;
    let curX = xMin;
    for (const c of ch) {
      const w = ((subWidth.get(c) ?? 1) / myW) * (xMax - xMin);
      place(c, curX, curX + w, depth + 1, x, y);
      curX += w;
    }
  };

  let curX = 20;
  const canvasW = 680;
  for (const r of roots) {
    const w = ((subWidth.get(r) ?? 1) / totalW) * canvasW;
    place(r, curX, curX + w, 0);
    curX += w;
  }
  return out;
}

export function runDsuOperations(
  count: number,
  ops: DsuOp[],
  usePathCompression: boolean,
  heuristic: 'rank' | 'size' | 'none',
): DsuStep[] {
  const n = Math.max(2, Math.min(16, count));
  const parent = Array.from({ length: n }, (_, i) => i);
  const rank = new Array<number>(n).fill(0);
  const size = new Array<number>(n).fill(1);
  let components = n;
  let totalCompressed = 0;

  const steps: DsuStep[] = [
    {
      index: 0,
      action: 'Init DSU',
      detail: `${n} ensembles singletons {0}, {1}, …, {${n - 1}}.`,
      parent: [...parent],
      rank: [...rank],
      size: [...size],
      components,
      compressedCount: 0,
      highlightIds: [],
      nodes: layoutDsuForest(parent, rank, size, []),
    },
  ];

  const findRoot = (x: number): { root: number; path: number[]; compressed: number } => {
    const path = [x];
    let cur = x;
    while (parent[cur] !== cur) {
      cur = parent[cur];
      path.push(cur);
    }
    let compressed = 0;
    if (usePathCompression && path.length > 2) {
      for (const node of path.slice(0, -2)) {
        if (parent[node] !== cur) {
          parent[node] = cur;
          compressed++;
        }
      }
      totalCompressed += compressed;
    }
    return { root: cur, path, compressed };
  };

  for (const op of ops) {
    if (op.type === 'find') {
      const x = Math.max(0, Math.min(n - 1, op.x));
      const { root, path, compressed } = findRoot(x);
      steps.push({
        index: steps.length,
        action: `Find(${x}) → racine ${root}`,
        detail:
          compressed > 0
            ? `Chemin ${path.join(' → ')} aplati par Path Compression (${compressed} pointeur(s) rattaché(s) directement à ${root}).`
            : `Chemin suivi : ${path.join(' → ')} (racine = ${root}).`,
        parent: [...parent],
        rank: [...rank],
        size: [...size],
        components,
        compressedCount: totalCompressed,
        highlightIds: path,
        nodes: layoutDsuForest(parent, rank, size, path),
      });
    } else {
      const a = Math.max(0, Math.min(n - 1, op.a));
      const b = Math.max(0, Math.min(n - 1, op.b));
      const fa = findRoot(a);
      const fb = findRoot(b);
      if (fa.root === fb.root) {
        steps.push({
          index: steps.length,
          action: `Union(${a}, ${b}) : déjà liés`,
          detail: `${a} et ${b} partagent déjà la même racine ${fa.root} (aucune fusion).`,
          parent: [...parent],
          rank: [...rank],
          size: [...size],
          components,
          compressedCount: totalCompressed,
          highlightIds: [a, b, fa.root],
          nodes: layoutDsuForest(parent, rank, size, [a, b, fa.root]),
        });
        continue;
      }

      let winner = fa.root;
      let loser = fb.root;
      let reason = 'attachement simple';

      if (heuristic === 'rank') {
        if (rank[fa.root] < rank[fb.root]) {
          winner = fb.root;
          loser = fa.root;
          reason = `rank(${fb.root})=${rank[fb.root]} > rank(${fa.root})=${rank[fa.root]}`;
        } else if (rank[fa.root] > rank[fb.root]) {
          reason = `rank(${fa.root})=${rank[fa.root]} > rank(${fb.root})=${rank[fb.root]}`;
        } else {
          rank[winner]++;
          reason = `rangs égaux → rank(${winner}) incrémenté à ${rank[winner]}`;
        }
      } else if (heuristic === 'size') {
        if (size[fa.root] < size[fb.root]) {
          winner = fb.root;
          loser = fa.root;
          reason = `size(${fb.root})=${size[fb.root]} > size(${fa.root})=${size[fa.root]}`;
        } else {
          reason = `size(${fa.root})=${size[fa.root]} ≥ size(${fb.root})=${size[fb.root]}`;
        }
      }

      parent[loser] = winner;
      size[winner] += size[loser];
      components--;

      steps.push({
        index: steps.length,
        action: `Union(${a}, ${b}) → ${loser} sous ${winner}`,
        detail: `Fusion via ${reason}. Composantes restantes : ${components}.`,
        parent: [...parent],
        rank: [...rank],
        size: [...size],
        components,
        compressedCount: totalCompressed,
        highlightIds: [winner, loser, a, b],
        nodes: layoutDsuForest(parent, rank, size, [winner, loser]),
      });
    }
  }

  return steps;
}

// ── 5. HASH TABLE ENGINE (Chaining, Linear, Quadratic, Double Hashing) ───────

export type HashMode = 'chaining' | 'linear' | 'quadratic' | 'double_hashing';

export interface HashInsertLog {
  step: number;
  key: number;
  h1: number;
  h2?: number;
  probes: number[];
  placedSlot: number | null;
  collisions: number;
  status: string;
}

export interface HashTableState {
  mode: HashMode;
  tableSize: number;
  insertedCount: number;
  loadFactor: number;
  totalCollisions: number;
  avgProbes: number;
  chainingBuckets: number[][];
  openSlots: Array<number | null>;
  logs: HashInsertLog[];
}

export function runHashTableSimulation(
  keys: number[],
  tableSize: number,
  mode: HashMode,
): HashTableState {
  const m = Math.max(5, Math.min(31, Math.floor(tableSize)));
  const chainingBuckets: number[][] = Array.from({ length: m }, () => []);
  const openSlots: Array<number | null> = Array<number | null>(m).fill(null);
  const logs: HashInsertLog[] = [];

  // Largest prime strictly smaller than m for double hashing h2(k) = R - (k mod R)
  const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
  const R = primes.filter((p) => p < m).pop() ?? 3;

  let insertedCount = 0;
  let totalCollisions = 0;
  let totalProbes = 0;

  for (const rawKey of keys) {
    const key = Math.floor(rawKey);
    const absK = Math.abs(key);
    const h1 = absK % m;

    if (mode === 'chaining') {
      const bucket = chainingBuckets[h1];
      const col = bucket.length > 0 ? 1 : 0;
      if (!bucket.includes(key)) {
        bucket.push(key);
        insertedCount++;
        totalCollisions += col;
      }
      totalProbes += bucket.length;
      logs.push({
        step: logs.length + 1,
        key,
        h1,
        probes: [h1],
        placedSlot: h1,
        collisions: col,
        status: col > 0 ? `Chaîné dans seau ${h1} (longueur ${bucket.length})` : `Placé dans seau ${h1}`,
      });
    } else {
      const h2 = R - (absK % R);
      const probes: number[] = [];
      let placed: number | null = null;
      let collisions = 0;

      for (let i = 0; i < m; i++) {
        let slot: number;
        if (mode === 'linear') slot = (h1 + i) % m;
        else if (mode === 'quadratic') slot = (h1 + i * i) % m;
        else slot = (h1 + i * h2) % m;

        probes.push(slot);
        if (openSlots[slot] === null || openSlots[slot] === key) {
          if (openSlots[slot] === null) insertedCount++;
          openSlots[slot] = key;
          placed = slot;
          break;
        }
        collisions++;
      }

      totalCollisions += collisions;
      totalProbes += probes.length;
      logs.push({
        step: logs.length + 1,
        key,
        h1,
        h2: mode === 'double_hashing' ? h2 : undefined,
        probes,
        placedSlot: placed,
        collisions,
        status:
          placed !== null
            ? collisions > 0
              ? `Collision(s) ×${collisions} → placé en [${placed}]`
              : `Direct en [${placed}]`
            : 'Table pleine / cycle de sondage !',
      });
    }
  }

  return {
    mode,
    tableSize: m,
    insertedCount,
    loadFactor: Math.round((insertedCount / m) * 1000) / 1000,
    totalCollisions,
    avgProbes: logs.length > 0 ? Math.round((totalProbes / logs.length) * 100) / 100 : 0,
    chainingBuckets,
    openSlots,
    logs,
  };
}

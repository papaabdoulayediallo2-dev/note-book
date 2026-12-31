// ── 1. 2D GRID PATHFINDING ENGINE (A*, Dijkstra, BFS, Greedy Best-First) ─────

export type GridAlgoId = 'astar' | 'dijkstra' | 'bfs' | 'greedy';
export type GridHeuristicId = 'manhattan' | 'euclidean' | 'chebyshev';
/** 0 = libre (coût 1), 1 = mur (infranchissable), 2 = terrain lourd / boue (coût 5) */
export type GridCellType = 0 | 1 | 2;

export interface GridCoord {
  r: number;
  c: number;
}

export interface GridTraceStep {
  step: number;
  current: GridCoord;
  action: string;
  g: number;
  h: number;
  f: number;
  visitedKeys: string[];
  frontierKeys: string[];
  pathKeys: string[];
}

export interface GridPathResult {
  algo: GridAlgoId;
  heuristic: GridHeuristicId;
  found: boolean;
  totalCost: number;
  pathLength: number;
  visitedCount: number;
  steps: GridTraceStep[];
  finalPath: GridCoord[];
  expandedLog: Array<{ step: number; r: number; c: number; g: number; h: number; f: number; terrain: string }>;
}

export function gridKey(r: number, c: number): string {
  return `${r},${c}`;
}

function calcHeuristic(a: GridCoord, b: GridCoord, mode: GridHeuristicId): number {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  if (mode === 'manhattan') return dr + dc;
  if (mode === 'chebyshev') return Math.max(dr, dc);
  return Math.round(Math.hypot(dr, dc) * 100) / 100;
}

export function runGridPathfinding(
  grid: GridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  algo: GridAlgoId,
  heuristic: GridHeuristicId,
  allowDiagonal: boolean,
): GridPathResult {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const startK = gridKey(start.r, start.c);
  const goalK = gridKey(goal.r, goal.c);

  const gScore = new Map<string, number>([[startK, 0]]);
  const fScore = new Map<string, number>([
    [startK, algo === 'dijkstra' || algo === 'bfs' ? 0 : calcHeuristic(start, goal, heuristic)],
  ]);
  const parent = new Map<string, GridCoord | null>([[startK, null]]);

  const visited = new Set<string>();
  const openSet = new Set<string>([startK]);
  const bfsQueue: GridCoord[] = [start];
  const coordMap = new Map<string, GridCoord>([[startK, start]]);

  const dirs4: Array<[number, number, number]> = [
    [-1, 0, 1],
    [0, 1, 1],
    [1, 0, 1],
    [0, -1, 1],
  ];
  const dirs8: Array<[number, number, number]> = [
    ...dirs4,
    [-1, -1, 1.41],
    [-1, 1, 1.41],
    [1, -1, 1.41],
    [1, 1, 1.41],
  ];
  const dirs = allowDiagonal ? dirs8 : dirs4;

  const steps: GridTraceStep[] = [];
  const expandedLog: GridPathResult['expandedLog'] = [];
  let found = false;

  const reconstruct = (): GridCoord[] => {
    const path: GridCoord[] = [];
    let cur: GridCoord | null = goal;
    const seen = new Set<string>();
    while (cur) {
      const k = gridKey(cur.r, cur.c);
      if (seen.has(k)) break;
      seen.add(k);
      path.unshift(cur);
      if (k === startK) break;
      cur = parent.get(k) ?? null;
    }
    return path.length > 0 && gridKey(path[0].r, path[0].c) === startK ? path : [];
  };

  let guard = 0;
  while (openSet.size > 0 && guard < rows * cols + 50) {
    guard++;
    let curKey = '';
    let cur: GridCoord;

    if (algo === 'bfs') {
      const next = bfsQueue.shift();
      if (!next) break;
      cur = next;
      curKey = gridKey(cur.r, cur.c);
      openSet.delete(curKey);
    } else {
      let bestF = Infinity;
      for (const k of openSet) {
        const f = fScore.get(k) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          curKey = k;
        }
      }
      if (!curKey) break;
      cur = coordMap.get(curKey)!;
      openSet.delete(curKey);
    }

    if (visited.has(curKey)) continue;
    visited.add(curKey);

    const cg = Math.round((gScore.get(curKey) ?? 0) * 100) / 100;
    const ch = algo === 'dijkstra' || algo === 'bfs' ? 0 : calcHeuristic(cur, goal, heuristic);
    const cf = Math.round((algo === 'greedy' ? ch : cg + ch) * 100) / 100;
    const cellKind = grid[cur.r]?.[cur.c] ?? 0;

    expandedLog.push({
      step: visited.size,
      r: cur.r,
      c: cur.c,
      g: cg,
      h: ch,
      f: cf,
      terrain: cellKind === 2 ? 'Lourd (×5)' : 'Normal (×1)',
    });

    if (curKey === goalK) {
      found = true;
      const finalP = reconstruct();
      steps.push({
        step: steps.length,
        current: cur,
        action: `Cible atteinte (${cur.r}, ${cur.c}) · Coût = ${cg}`,
        g: cg,
        h: 0,
        f: cg,
        visitedKeys: Array.from(visited),
        frontierKeys: Array.from(openSet),
        pathKeys: finalP.map((p) => gridKey(p.r, p.c)),
      });
      break;
    }

    for (const [dr, dc, moveCost] of dirs) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const cell = grid[nr][nc];
      if (cell === 1) continue; // wall
      const nk = gridKey(nr, nc);
      if (visited.has(nk)) continue;

      const weightMult = algo === 'bfs' ? 1 : cell === 2 ? 5 : 1;
      const stepCost = algo === 'bfs' ? 1 : moveCost * weightMult;
      const tentativeG = cg + stepCost;

      if (algo === 'bfs') {
        if (!openSet.has(nk) && !parent.has(nk)) {
          parent.set(nk, cur);
          gScore.set(nk, tentativeG);
          fScore.set(nk, tentativeG);
          coordMap.set(nk, { r: nr, c: nc });
          openSet.add(nk);
          bfsQueue.push({ r: nr, c: nc });
        }
      } else if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        parent.set(nk, cur);
        gScore.set(nk, tentativeG);
        const nh = algo === 'dijkstra' ? 0 : calcHeuristic({ r: nr, c: nc }, goal, heuristic);
        fScore.set(nk, algo === 'greedy' ? nh : tentativeG + nh);
        coordMap.set(nk, { r: nr, c: nc });
        openSet.add(nk);
      }
    }

    steps.push({
      step: steps.length,
      current: cur,
      action: `Explore (${cur.r}, ${cur.c}) · g=${cg}, h=${ch}, f=${cf}`,
      g: cg,
      h: ch,
      f: cf,
      visitedKeys: Array.from(visited),
      frontierKeys: Array.from(openSet),
      pathKeys: [],
    });
  }

  const finalPath = found ? reconstruct() : [];
  const totalCost = found ? Math.round((gScore.get(goalK) ?? 0) * 100) / 100 : 0;

  return {
    algo,
    heuristic,
    found,
    totalCost,
    pathLength: Math.max(0, finalPath.length - 1),
    visitedCount: visited.size,
    steps,
    finalPath,
    expandedLog,
  };
}

/** Recursive Backtracker maze generator (guarantees solvable paths on odd dimensions). */
export function generateMazeGrid(rows: number, cols: number, start: GridCoord, goal: GridCoord): GridCellType[][] {
  const grid: GridCellType[][] = Array.from({ length: rows }, () =>
    Array<GridCellType>(cols).fill(1),
  );
  const visited = new Set<string>();
  const carve = (r: number, c: number) => {
    visited.add(gridKey(r, c));
    grid[r][c] = 0;
    const dirs: Array<[number, number]> = [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
    ].sort(() => Math.random() - 0.5) as Array<[number, number]>;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited.has(gridKey(nr, nc))) {
        grid[r + dr / 2][c + dc / 2] = 0;
        carve(nr, nc);
      }
    }
  };
  carve(start.r, start.c);
  // Guarantee start & goal and immediate neighbors open
  grid[start.r][start.c] = 0;
  grid[goal.r][goal.c] = 0;
  if (goal.c > 0) grid[goal.r][goal.c - 1] = 0;
  if (goal.r > 0) grid[goal.r - 1][goal.c] = 0;
  return grid;
}

// ── 2. SORTING ALGORITHMS & BINARY SEARCH ENGINE ─────────────────────────────

export type SortAlgoId =
  | 'quicksort'
  | 'mergesort'
  | 'heapsort'
  | 'insertion'
  | 'selection'
  | 'bubble'
  | 'shell'
  | 'radix_lsd';

export interface SortAlgoMeta {
  id: SortAlgoId;
  name: string;
  best: string;
  average: string;
  worst: string;
  space: string;
  stable: boolean;
  inPlace: boolean;
  description: string;
}

export const SORT_ALGO_META: Record<SortAlgoId, SortAlgoMeta> = {
  quicksort: {
    id: 'quicksort',
    name: 'QuickSort (Tri Rapide)',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n²)',
    space: 'O(log n)',
    stable: false,
    inPlace: true,
    description: 'Diviser pour régner : choisit un pivot, partitionne les éléments < pivot à gauche et > pivot à droite.',
  },
  mergesort: {
    id: 'mergesort',
    name: 'MergeSort (Tri Fusion)',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    inPlace: false,
    description: 'Divise récursivement en deux moitiés puis fusionne de manière stable en O(n log n) garanti.',
  },
  heapsort: {
    id: 'heapsort',
    name: 'HeapSort (Tri par Tas)',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description: 'Construit un tas max en place puis extrait successivement le maximum vers la fin du tableau.',
  },
  insertion: {
    id: 'insertion',
    name: 'Tri par Insertion',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    inPlace: true,
    description: 'Insère chaque élément à sa place dans la partie gauche déjà triée ; excellent sur tableaux presque triés.',
  },
  selection: {
    id: 'selection',
    name: 'Tri par Sélection',
    best: 'O(n²)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description: 'Cherche le minimum du sous-tableau restant et l’échange en tête (minimal en nombre d’échanges).',
  },
  bubble: {
    id: 'bubble',
    name: 'Tri à Bulles (Optimisé)',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    inPlace: true,
    description: 'Compare les paires adjacentes et fait remonter les plus grandes valeurs avec arrêt anticipé.',
  },
  shell: {
    id: 'shell',
    name: 'ShellSort (Séquence de Ciura/Gap)',
    best: 'O(n log n)',
    average: 'O(n^1.3)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description: 'Généralisation du tri par insertion avec pas décroissants (gap) réduisant vite les grandes inversions.',
  },
  radix_lsd: {
    id: 'radix_lsd',
    name: 'Radix Sort LSD (Base 10)',
    best: 'O(d·(n+k))',
    average: 'O(d·(n+k))',
    worst: 'O(d·(n+k))',
    space: 'O(n + k)',
    stable: true,
    inPlace: false,
    description: 'Tri non comparatif par chiffres (unités, dizaines, centaines…) utilisant 10 seaux stables.',
  },
};

export interface SortStep {
  index: number;
  action: string;
  detail: string;
  array: number[];
  comparing: number[];
  swapping: number[];
  pivot?: number;
  sortedIndices: number[];
  range?: [number, number];
  buckets?: number[][];
  comparisons: number;
  writes: number;
}

export interface SortTraceResult {
  algo: SortAlgoId;
  meta: SortAlgoMeta;
  input: number[];
  output: number[];
  comparisons: number;
  writes: number;
  steps: SortStep[];
}

export function runSortAlgorithm(rawInput: number[], algo: SortAlgoId): SortTraceResult {
  const arr = [...rawInput];
  const n = arr.length;
  let comparisons = 0;
  let writes = 0;
  const sortedSet = new Set<number>();
  const steps: SortStep[] = [];
  const MAX_STEPS = 1200;

  const snap = (
    action: string,
    detail: string,
    comparing: number[] = [],
    swapping: number[] = [],
    pivot?: number,
    range?: [number, number],
    buckets?: number[][],
  ) => {
    if (steps.length >= MAX_STEPS) return;
    steps.push({
      index: steps.length,
      action,
      detail,
      array: [...arr],
      comparing,
      swapping,
      pivot,
      sortedIndices: Array.from(sortedSet),
      range,
      buckets,
      comparisons,
      writes,
    });
  };

  snap('Initial', `Tableau initial de ${n} élément(s) : [${arr.join(', ')}]`);

  if (algo === 'bubble') {
    for (let i = 0; i < n; i++) {
      let swapped = false;
      for (let j = 0; j < n - 1 - i; j++) {
        comparisons++;
        snap('Compare', `Compare arr[${j}]=${arr[j]} et arr[${j + 1}]=${arr[j + 1]}`, [j, j + 1]);
        if (arr[j] > arr[j + 1]) {
          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
          writes += 2;
          swapped = true;
          snap('Échange', `Inverse ${arr[j + 1]} et ${arr[j]} (positions ${j} ↔ ${j + 1})`, [], [j, j + 1]);
        }
      }
      sortedSet.add(n - 1 - i);
      if (!swapped) {
        for (let k = 0; k < n - 1 - i; k++) sortedSet.add(k);
        snap('Arrêt anticipé', 'Aucun échange lors de la passe : le tableau est déjà trié.');
        break;
      }
    }
  } else if (algo === 'insertion') {
    if (n > 0) sortedSet.add(0);
    for (let i = 1; i < n; i++) {
      const key = arr[i];
      let j = i - 1;
      snap('Sélection clé', `Clé à insérer : arr[${i}] = ${key}`, [i], [], i);
      while (j >= 0) {
        comparisons++;
        snap('Compare', `Compare clé ${key} avec arr[${j}] = ${arr[j]}`, [j, j + 1], [], i);
        if (arr[j] > key) {
          arr[j + 1] = arr[j];
          writes++;
          snap('Décalage', `Décale ${arr[j]} vers l’indice ${j + 1}`, [], [j, j + 1], i);
          j--;
        } else {
          break;
        }
      }
      arr[j + 1] = key;
      writes++;
      for (let k = 0; k <= i; k++) sortedSet.add(k);
      snap('Insertion', `Place ${key} à l’indice ${j + 1}`, [], [j + 1]);
    }
  } else if (algo === 'selection') {
    for (let i = 0; i < n; i++) {
      let minIdx = i;
      for (let j = i + 1; j < n; j++) {
        comparisons++;
        snap('Cherche min', `Compare arr[${j}]=${arr[j]} avec min actuel arr[${minIdx}]=${arr[minIdx]}`, [minIdx, j]);
        if (arr[j] < arr[minIdx]) minIdx = j;
      }
      if (minIdx !== i) {
        [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
        writes += 2;
        snap('Échange min', `Place le minimum ${arr[i]} à l’indice ${i}`, [], [i, minIdx]);
      }
      sortedSet.add(i);
    }
  } else if (algo === 'shell') {
    let gap = Math.floor(n / 2);
    while (gap > 0) {
      for (let i = gap; i < n; i++) {
        const temp = arr[i];
        let j = i;
        while (j >= gap) {
          comparisons++;
          snap(`Gap ${gap}`, `Compare arr[${j - gap}]=${arr[j - gap]} et clé ${temp}`, [j - gap, j]);
          if (arr[j - gap] > temp) {
            arr[j] = arr[j - gap];
            writes++;
            snap(`Décalage (gap ${gap})`, `Copie ${arr[j]} vers [${j}]`, [], [j - gap, j]);
            j -= gap;
          } else {
            break;
          }
        }
        arr[j] = temp;
        writes++;
      }
      gap = Math.floor(gap / 2);
    }
    for (let k = 0; k < n; k++) sortedSet.add(k);
  } else if (algo === 'quicksort') {
    const qs = (lo: number, hi: number) => {
      if (lo >= hi) {
        if (lo >= 0 && lo < n) sortedSet.add(lo);
        return;
      }
      const pivotVal = arr[hi];
      let i = lo;
      snap('Partition', `Sous-tableau [${lo}..${hi}], pivot = arr[${hi}] = ${pivotVal}`, [], [], hi, [lo, hi]);
      for (let j = lo; j < hi; j++) {
        comparisons++;
        snap('Compare pivot', `arr[${j}]=${arr[j]} ≤ pivot ${pivotVal} ?`, [j, hi], [], hi, [lo, hi]);
        if (arr[j] <= pivotVal) {
          if (i !== j) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            writes += 2;
            snap('Échange', `Place ${arr[i]} à gauche (indices ${i} ↔ ${j})`, [], [i, j], hi, [lo, hi]);
          }
          i++;
        }
      }
      if (i !== hi) {
        [arr[i], arr[hi]] = [arr[hi], arr[i]];
        writes += 2;
      }
      sortedSet.add(i);
      snap('Pivot fixé', `Pivot ${pivotVal} fixé définitivement à l’indice ${i}`, [], [i], i, [lo, hi]);
      qs(lo, i - 1);
      qs(i + 1, hi);
    };
    qs(0, n - 1);
  } else if (algo === 'mergesort') {
    const ms = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      ms(lo, mid);
      ms(mid + 1, hi);

      const left = arr.slice(lo, mid + 1);
      const right = arr.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      let k = lo;
      snap('Fusion', `Fusionne [${lo}..${mid}] et [${mid + 1}..${hi}]`, [], [], undefined, [lo, hi]);
      while (i < left.length && j < right.length) {
        comparisons++;
        snap('Compare fusion', `Compare gauche ${left[i]} et droite ${right[j]}`, [lo + i, mid + 1 + j], [], undefined, [lo, hi]);
        if (left[i] <= right[j]) {
          arr[k] = left[i++];
        } else {
          arr[k] = right[j++];
        }
        writes++;
        snap('Écrit fusion', `Écrit ${arr[k]} à l’indice ${k}`, [], [k], undefined, [lo, hi]);
        k++;
      }
      while (i < left.length) {
        arr[k] = left[i++];
        writes++;
        snap('Copie reste G', `Écrit ${arr[k]} à [${k}]`, [], [k], undefined, [lo, hi]);
        k++;
      }
      while (j < right.length) {
        arr[k] = right[j++];
        writes++;
        snap('Copie reste D', `Écrit ${arr[k]} à [${k}]`, [], [k], undefined, [lo, hi]);
        k++;
      }
    };
    ms(0, n - 1);
    for (let k = 0; k < n; k++) sortedSet.add(k);
  } else if (algo === 'heapsort') {
    const heapify = (size: number, root: number) => {
      let largest = root;
      const l = 2 * root + 1;
      const r = 2 * root + 2;
      if (l < size) {
        comparisons++;
        if (arr[l] > arr[largest]) largest = l;
      }
      if (r < size) {
        comparisons++;
        if (arr[r] > arr[largest]) largest = r;
      }
      if (largest !== root) {
        [arr[root], arr[largest]] = [arr[largest], arr[root]];
        writes += 2;
        snap('Sift-down tas', `Échange parent [${root}] ↔ enfant [${largest}]`, [], [root, largest]);
        heapify(size, largest);
      }
    };
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
      heapify(n, i);
    }
    snap('Tas max prêt', `Racine maximale arr[0] = ${arr[0] ?? '∅'}`);
    for (let i = n - 1; i > 0; i--) {
      [arr[0], arr[i]] = [arr[i], arr[0]];
      writes += 2;
      sortedSet.add(i);
      snap('Extraction max', `Envoie le max ${arr[i]} à l’indice final ${i}`, [], [0, i]);
      heapify(i, 0);
    }
    if (n > 0) sortedSet.add(0);
  } else if (algo === 'radix_lsd') {
    // Support negative numbers cleanly by offsetting with minVal
    const minVal = arr.length > 0 ? Math.min(...arr) : 0;
    const offset = minVal < 0 ? -minVal : 0;
    const shifted = arr.map((v) => v + offset);
    const maxVal = shifted.length > 0 ? Math.max(...shifted) : 0;

    let exp = 1;
    let pass = 1;
    while (Math.floor(maxVal / exp) > 0 || (exp === 1 && n > 0)) {
      const buckets: number[][] = Array.from({ length: 10 }, () => []);
      const displayBuckets: number[][] = Array.from({ length: 10 }, () => []);
      for (let i = 0; i < n; i++) {
        const digit = Math.floor(shifted[i] / exp) % 10;
        buckets[digit].push(shifted[i]);
        displayBuckets[digit].push(shifted[i] - offset);
      }
      let idx = 0;
      for (let b = 0; b < 10; b++) {
        for (const v of buckets[b]) {
          shifted[idx] = v;
          arr[idx] = v - offset;
          writes++;
          idx++;
        }
      }
      snap(
        `Radix passe #${pass} (×${exp})`,
        `Distribution dans 10 seaux selon le chiffre des ${exp === 1 ? 'unités' : exp === 10 ? 'dizaines' : `×${exp}`}`,
        [],
        [],
        undefined,
        undefined,
        displayBuckets,
      );
      if (Math.floor(maxVal / exp) < 10) break;
      exp *= 10;
      pass++;
    }
    for (let k = 0; k < n; k++) sortedSet.add(k);
  }

  for (let k = 0; k < n; k++) sortedSet.add(k);
  snap('Terminé', `Tableau trié : [${arr.join(', ')}] (${comparisons} comparaisons, ${writes} écritures)`);

  return {
    algo,
    meta: SORT_ALGO_META[algo],
    input: rawInput,
    output: arr,
    comparisons,
    writes,
    steps,
  };
}

export interface SortBenchmarkRow {
  algo: SortAlgoId;
  name: string;
  comparisons: number;
  writes: number;
  stepsCount: number;
  sortedOk: boolean;
  average: string;
  worst: string;
  space: string;
  stable: boolean;
  inPlace: boolean;
}

export function benchmarkAllSorts(input: number[]): SortBenchmarkRow[] {
  const expected = [...input].sort((a, b) => a - b);
  const allAlgos: SortAlgoId[] = [
    'quicksort',
    'mergesort',
    'heapsort',
    'shell',
    'insertion',
    'selection',
    'bubble',
    'radix_lsd',
  ];
  return allAlgos.map((id) => {
    const res = runSortAlgorithm(input, id);
    const sortedOk =
      res.output.length === expected.length && res.output.every((v, i) => v === expected[i]);
    return {
      algo: id,
      name: res.meta.name,
      comparisons: res.comparisons,
      writes: res.writes,
      stepsCount: res.steps.length,
      sortedOk,
      average: res.meta.average,
      worst: res.meta.worst,
      space: res.meta.space,
      stable: res.meta.stable,
      inPlace: res.meta.inPlace,
    };
  });
}

export interface BinarySearchStep {
  step: number;
  low: number;
  mid: number;
  high: number;
  midVal: number;
  decision: string;
  found: boolean;
}

export interface BinarySearchResult {
  sortedArray: number[];
  target: number;
  foundIndex: number;
  steps: BinarySearchStep[];
}

export function runBinarySearch(rawInput: number[], target: number): BinarySearchResult {
  const sortedArray = [...rawInput].sort((a, b) => a - b);
  const steps: BinarySearchStep[] = [];
  let lo = 0;
  let hi = sortedArray.length - 1;
  let foundIndex = -1;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const mv = sortedArray[mid];
    if (mv === target) {
      foundIndex = mid;
      steps.push({
        step: steps.length + 1,
        low: lo,
        mid,
        high: hi,
        midVal: mv,
        decision: `arr[${mid}] == ${target} → TROUVÉ !`,
        found: true,
      });
      break;
    } else if (mv < target) {
      steps.push({
        step: steps.length + 1,
        low: lo,
        mid,
        high: hi,
        midVal: mv,
        decision: `arr[${mid}] = ${mv} < ${target} → recherche dans la moitié droite [${mid + 1}..${hi}]`,
        found: false,
      });
      lo = mid + 1;
    } else {
      steps.push({
        step: steps.length + 1,
        low: lo,
        mid,
        high: hi,
        midVal: mv,
        decision: `arr[${mid}] = ${mv} > ${target} → recherche dans la moitié gauche [${lo}..${mid - 1}]`,
        found: false,
      });
      hi = mid - 1;
    }
  }

  return { sortedArray, target, foundIndex, steps };
}

// ── 3. BST / AVL TREES & BINARY HEAP (MIN/MAX) ENGINE ────────────────────────

interface TreeNodeInternal {
  val: number;
  height: number;
  left: TreeNodeInternal | null;
  right: TreeNodeInternal | null;
}

export interface TreeLayoutNode {
  val: number;
  x: number;
  y: number;
  bf: number;
  height: number;
  parentX?: number;
  parentY?: number;
}

export interface TreeTraceStep {
  index: number;
  action: string;
  detail: string;
  highlightVals: number[];
  nodes: TreeLayoutNode[];
  height: number;
  isBalanced: boolean;
  preorder: number[];
  inorder: number[];
  postorder: number[];
  levelorder: number[];
}

function nodeHeight(n: TreeNodeInternal | null): number {
  return n ? n.height : 0;
}

function updateHeight(n: TreeNodeInternal) {
  n.height = 1 + Math.max(nodeHeight(n.left), nodeHeight(n.right));
}

function balanceFactor(n: TreeNodeInternal | null): number {
  return n ? nodeHeight(n.left) - nodeHeight(n.right) : 0;
}

function rotateRightTree(y: TreeNodeInternal): TreeNodeInternal {
  const x = y.left!;
  const t2 = x.right;
  x.right = y;
  y.left = t2;
  updateHeight(y);
  updateHeight(x);
  return x;
}

function rotateLeftTree(x: TreeNodeInternal): TreeNodeInternal {
  const y = x.right!;
  const t2 = y.left;
  y.left = x;
  x.right = t2;
  updateHeight(x);
  updateHeight(y);
  return y;
}

function layoutTree(root: TreeNodeInternal | null): {
  nodes: TreeLayoutNode[];
  isBalanced: boolean;
  preorder: number[];
  inorder: number[];
  postorder: number[];
  levelorder: number[];
} {
  const nodes: TreeLayoutNode[] = [];
  const preorder: number[] = [];
  const inorder: number[] = [];
  const postorder: number[] = [];
  const levelorder: number[] = [];
  let isBalanced = true;

  if (!root) return { nodes, isBalanced, preorder, inorder, postorder, levelorder };

  const walk = (n: TreeNodeInternal | null, x: number, y: number, spread: number, px?: number, py?: number) => {
    if (!n) return;
    const bf = balanceFactor(n);
    if (Math.abs(bf) > 1) isBalanced = false;
    preorder.push(n.val);
    nodes.push({ val: n.val, x, y, bf, height: n.height, parentX: px, parentY: py });
    walk(n.left, x - spread, y + 62, Math.max(26, spread * 0.54), x, y);
    inorder.push(n.val);
    walk(n.right, x + spread, y + 62, Math.max(26, spread * 0.54), x, y);
    postorder.push(n.val);
  };
  walk(root, 360, 40, 155);

  const q: TreeNodeInternal[] = [root];
  while (q.length > 0) {
    const cur = q.shift()!;
    levelorder.push(cur.val);
    if (cur.left) q.push(cur.left);
    if (cur.right) q.push(cur.right);
  }

  return { nodes, isBalanced, preorder, inorder, postorder, levelorder };
}

export function buildTreeTrace(
  values: number[],
  mode: 'bst' | 'avl',
  searchVal?: number | null,
): TreeTraceStep[] {
  let root: TreeNodeInternal | null = null;
  const steps: TreeTraceStep[] = [];

  const pushStep = (action: string, detail: string, highlightVals: number[]) => {
    const lay = layoutTree(root);
    steps.push({
      index: steps.length,
      action,
      detail,
      highlightVals,
      nodes: lay.nodes,
      height: nodeHeight(root),
      isBalanced: lay.isBalanced,
      preorder: lay.preorder,
      inorder: lay.inorder,
      postorder: lay.postorder,
      levelorder: lay.levelorder,
    });
  };

  const insert = (n: TreeNodeInternal | null, val: number, rotNotes: string[]): TreeNodeInternal => {
    if (!n) return { val, height: 1, left: null, right: null };
    if (val < n.val) n.left = insert(n.left, val, rotNotes);
    else if (val > n.val) n.right = insert(n.right, val, rotNotes);
    else return n;

    updateHeight(n);

    if (mode === 'avl') {
      const bf = balanceFactor(n);
      if (bf > 1 && n.left && val < n.left.val) {
        rotNotes.push(`Rotation Droite (LL) sur ${n.val}`);
        return rotateRightTree(n);
      }
      if (bf < -1 && n.right && val > n.right.val) {
        rotNotes.push(`Rotation Gauche (RR) sur ${n.val}`);
        return rotateLeftTree(n);
      }
      if (bf > 1 && n.left && val > n.left.val) {
        rotNotes.push(`Double rotation Gauche-Droite (LR) sur ${n.val}`);
        n.left = rotateLeftTree(n.left);
        return rotateRightTree(n);
      }
      if (bf < -1 && n.right && val < n.right.val) {
        rotNotes.push(`Double rotation Droite-Gauche (RL) sur ${n.val}`);
        n.right = rotateRightTree(n.right);
        return rotateLeftTree(n);
      }
    }
    return n;
  };

  for (const v of values) {
    const rotNotes: string[] = [];
    root = insert(root, v, rotNotes);
    pushStep(
      rotNotes.length > 0 ? `Insert ${v} + AVL` : `Insert ${v}`,
      rotNotes.length > 0
        ? `Insertion de ${v} → déséquilibre détecté : ${rotNotes.join(' ; ')}.`
        : `Insertion de ${v} dans l’arbre ${mode.toUpperCase()} (hauteur = ${nodeHeight(root)}).`,
      [v],
    );
  }

  if (searchVal !== undefined && searchVal !== null && root) {
    const path: number[] = [];
    let cur: TreeNodeInternal | null = root;
    let found = false;
    while (cur) {
      path.push(cur.val);
      if (searchVal === cur.val) {
        found = true;
        break;
      }
      cur = searchVal < cur.val ? cur.left : cur.right;
    }
    pushStep(
      found ? `Recherche ${searchVal} : TROUVÉ` : `Recherche ${searchVal} : ABSENT`,
      `Chemin parcouru : ${path.join(' → ')} (${path.length} comparaison(s)).`,
      path,
    );
  }

  return steps;
}

export interface HeapTraceStep {
  index: number;
  action: string;
  detail: string;
  heap: number[];
  highlightIndices: number[];
  nodes: Array<{ index: number; val: number; x: number; y: number; parentX?: number; parentY?: number }>;
}

function layoutHeapNodes(heap: number[]): HeapTraceStep['nodes'] {
  const nodes: HeapTraceStep['nodes'] = [];
  const coords = new Map<number, { x: number; y: number }>();
  for (let i = 0; i < heap.length; i++) {
    const level = Math.floor(Math.log2(i + 1));
    const levelStart = Math.pow(2, level) - 1;
    const posInLevel = i - levelStart;
    const slots = Math.pow(2, level);
    const x = ((posInLevel + 0.5) / slots) * 700 + 10;
    const y = 36 + level * 62;
    coords.set(i, { x, y });
    const pIdx = i > 0 ? Math.floor((i - 1) / 2) : -1;
    const pCoord = pIdx >= 0 ? coords.get(pIdx) : undefined;
    nodes.push({ index: i, val: heap[i], x, y, parentX: pCoord?.x, parentY: pCoord?.y });
  }
  return nodes;
}

export function buildHeapTrace(values: number[], mode: 'min' | 'max', extractCount = 0): HeapTraceStep[] {
  const heap: number[] = [];
  const steps: HeapTraceStep[] = [];
  const better = (a: number, b: number) => (mode === 'min' ? a < b : a > b);

  const pushSnap = (action: string, detail: string, highlightIndices: number[]) => {
    steps.push({
      index: steps.length,
      action,
      detail,
      heap: [...heap],
      highlightIndices,
      nodes: layoutHeapNodes(heap),
    });
  };

  for (const val of values) {
    heap.push(val);
    let idx = heap.length - 1;
    pushSnap(`Push ${val}`, `Ajoute ${val} à la fin du tableau (indice ${idx}).`, [idx]);
    while (idx > 0) {
      const p = Math.floor((idx - 1) / 2);
      if (better(heap[idx], heap[p])) {
        [heap[idx], heap[p]] = [heap[p], heap[idx]];
        pushSnap(
          `Sift-up [${idx}↔${p}]`,
          `${heap[p]} remonte à la place du parent ${heap[idx]} (tas ${mode}).`,
          [p, idx],
        );
        idx = p;
      } else {
        break;
      }
    }
  }

  for (let ex = 0; ex < extractCount && heap.length > 0; ex++) {
    const rootVal = heap[0];
    const last = heap.pop()!;
    if (heap.length === 0) {
      pushSnap(`Pop racine (${rootVal})`, `Dernier élément ${rootVal} extrait, tas vide.`, []);
      break;
    }
    heap[0] = last;
    pushSnap(`Pop racine (${rootVal})`, `Extrait ${rootVal}, remonte la dernière feuille ${last} en indice 0.`, [0]);

    let idx = 0;
    while (true) {
      const l = 2 * idx + 1;
      const r = 2 * idx + 2;
      let target = idx;
      if (l < heap.length && better(heap[l], heap[target])) target = l;
      if (r < heap.length && better(heap[r], heap[target])) target = r;
      if (target !== idx) {
        [heap[idx], heap[target]] = [heap[target], heap[idx]];
        pushSnap(
          `Sift-down [${idx}↔${target}]`,
          `Descend ${heap[target]} en échangeant avec l’enfant prioritaire ${heap[idx]}.`,
          [idx, target],
        );
        idx = target;
      } else {
        break;
      }
    }
  }

  return steps;
}

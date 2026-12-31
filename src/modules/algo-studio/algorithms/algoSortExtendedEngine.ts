import type { SortAlgoMeta, SortStep, SortTraceResult } from './algoGridAndSortEngine.ts';

export type ExtendedSortAlgoId =
  | 'introsort'
  | 'radix_msd'
  | 'pdqsort'
  | 'cocktail'
  | 'comb'
  | 'cycle'
  | 'tree_sort'
  | 'bitonic'
  | 'odd_even'
  | 'bogosort';

export type ExtSortMetaEntry = Omit<SortAlgoMeta, 'id'> & { id: ExtendedSortAlgoId };

export const EXT_SORT_META: Record<ExtendedSortAlgoId, ExtSortMetaEntry> = {
  introsort: {
    id: 'introsort',
    name: 'Introsort (C++ std::sort)',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(log n)',
    stable: false,
    inPlace: true,
    description:
      'Hybride QuickSort + HeapSort (si profondeur > 2·log₂n) + Tri par insertion sur les petits blocs (≤ 6). Base de std::sort en C++.',
  },
  radix_msd: {
    id: 'radix_msd',
    name: 'Radix Sort MSD (Poids fort)',
    best: 'O(n · d)',
    average: 'O(n · d)',
    worst: 'O(n · d)',
    space: 'O(n + k)',
    stable: true,
    inPlace: false,
    description:
      'Tri radix récursif du chiffre le plus significatif (MSD) vers les unités ; adapté aux clés ou chaînes de longueurs variables.',
  },
  pdqsort: {
    id: 'pdqsort',
    name: 'pdqsort (Pattern-Defeating)',
    best: 'O(n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(log n)',
    stable: false,
    inPlace: true,
    description:
      'Variante moderne (Rust / C++) détectant les suites déjà triées ou inversées, regroupant les doublons (3-way) avec repli HeapSort.',
  },
  cocktail: {
    id: 'cocktail',
    name: 'Cocktail Shaker (Bulles bidir.)',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    inPlace: true,
    description:
      'Variante bidirectionnelle du tri à bulles alternant passes gauche→droite et droite→gauche pour éliminer les « tortues ».',
  },
  comb: {
    id: 'comb',
    name: 'Comb Sort (Tri à peigne)',
    best: 'O(n log n)',
    average: 'O(n² / 2ᵖ)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description:
      'Améliore le tri à bulles avec un écart (gap) décroissant par facteur 1,3 jusqu’à 1, éliminant vite les petites valeurs en fin de tableau.',
  },
  cycle: {
    id: 'cycle',
    name: 'Cycle Sort (Écritures min.)',
    best: 'O(n²)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description:
      'Minimise théoriquement le nombre d’écritures en mémoire (idéal pour Flash / EEPROM) en décomposant la permutation en cycles disjoints.',
  },
  tree_sort: {
    id: 'tree_sort',
    name: 'Tree Sort (AVL + Infixe)',
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    inPlace: false,
    description:
      'Insère chaque élément dans un arbre binaire de recherche auto-équilibré (AVL) puis extrait le tableau trié via un parcours infixe.',
  },
  bitonic: {
    id: 'bitonic',
    name: 'Bitonic Sort (Réseau GPU)',
    best: 'O(n log² n)',
    average: 'O(n log² n)',
    worst: 'O(n log² n)',
    space: 'O(log² n)',
    stable: false,
    inPlace: true,
    description:
      'Réseau de tri data-oblivious conçu pour le calcul parallèle sur GPU et matériel dédié (version Knuth pour toute taille n).',
  },
  odd_even: {
    id: 'odd_even',
    name: 'Odd-Even Sort (Parallèle)',
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stable: true,
    inPlace: true,
    description:
      'Tri pair-impair (Brick Sort) alternant comparaisons parallèles (0,1),(2,3)… et (1,2),(3,4)… adapté aux architectures SIMD/parallèles.',
  },
  bogosort: {
    id: 'bogosort',
    name: 'Bogosort (Aléatoire O((n+1)!))',
    best: 'O(n)',
    average: 'O((n+1)!)',
    worst: '∞ (non borné)',
    space: 'O(1)',
    stable: false,
    inPlace: true,
    description:
      'Mélange aléatoirement jusqu’à obtenir un tableau trié (plafonné à 160 essais pour illustrer l’explosion factorielle sans figer l’interface).',
  },
};

export interface ExtendedSortTraceResult extends Omit<SortTraceResult, 'algo' | 'meta'> {
  algo: ExtendedSortAlgoId;
  meta: ExtSortMetaEntry;
  warning?: string;
}

function factorialApprox(n: number): string {
  if (n <= 1) return '1';
  if (n > 20) return `> 2.4 × 10^18 (${n}!)`;
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f.toLocaleString('fr-FR');
}

export function runExtendedSort(rawInput: number[], algo: ExtendedSortAlgoId): ExtendedSortTraceResult {
  const arr = [...rawInput];
  const n = arr.length;
  let comparisons = 0;
  let writes = 0;
  const sortedSet = new Set<number>();
  const steps: SortStep[] = [];
  const MAX_STEPS = 1200;
  let warning: string | undefined;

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

  // Shared helper: insertion sort on subrange [lo..hi]
  const insertionSubrange = (lo: number, hi: number, labelPrefix = 'Insertion bloc') => {
    for (let i = lo + 1; i <= hi; i++) {
      const key = arr[i];
      let j = i - 1;
      while (j >= lo) {
        comparisons++;
        snap(labelPrefix, `Compare arr[${j}]=${arr[j]} et clé ${key}`, [j, j + 1], [], i, [lo, hi]);
        if (arr[j] > key) {
          arr[j + 1] = arr[j];
          writes++;
          snap('Décalage bloc', `Décale ${arr[j]} vers [${j + 1}]`, [], [j, j + 1], i, [lo, hi]);
          j--;
        } else {
          break;
        }
      }
      arr[j + 1] = key;
      writes++;
      snap('Placement bloc', `Insère clé ${key} à [${j + 1}]`, [], [j + 1], undefined, [lo, hi]);
    }
  };

  // Shared helper: heapsort fallback on subrange [lo..hi]
  const heapsortSubrange = (lo: number, hi: number) => {
    const len = hi - lo + 1;
    const sift = (size: number, root: number) => {
      let largest = root;
      const l = 2 * root + 1;
      const r = 2 * root + 2;
      if (l < size) {
        comparisons++;
        if (arr[lo + l] > arr[lo + largest]) largest = l;
      }
      if (r < size) {
        comparisons++;
        if (arr[lo + r] > arr[lo + largest]) largest = r;
      }
      if (largest !== root) {
        [arr[lo + root], arr[lo + largest]] = [arr[lo + largest], arr[lo + root]];
        writes += 2;
        snap(
          'Repli HeapSort',
          `Tamisage sur [${lo}..${hi}] : échange [${lo + root}] ↔ [${lo + largest}]`,
          [],
          [lo + root, lo + largest],
          undefined,
          [lo, hi],
        );
        sift(size, largest);
      }
    };
    for (let i = Math.floor(len / 2) - 1; i >= 0; i--) sift(len, i);
    for (let i = len - 1; i > 0; i--) {
      [arr[lo], arr[lo + i]] = [arr[lo + i], arr[lo]];
      writes += 2;
      sortedSet.add(lo + i);
      snap('Repli HeapSort', `Extrait max ${arr[lo + i]} vers [${lo + i}]`, [], [lo, lo + i], undefined, [lo, hi]);
      sift(i, 0);
    }
  };

  const medianOfThree = (lo: number, hi: number): number => {
    const mid = Math.floor((lo + hi) / 2);
    if (arr[lo] > arr[mid]) {
      [arr[lo], arr[mid]] = [arr[mid], arr[lo]];
      writes += 2;
    }
    if (arr[lo] > arr[hi]) {
      [arr[lo], arr[hi]] = [arr[hi], arr[lo]];
      writes += 2;
    }
    if (arr[mid] > arr[hi]) {
      [arr[mid], arr[hi]] = [arr[hi], arr[mid]];
      writes += 2;
    }
    [arr[mid], arr[hi]] = [arr[hi], arr[mid]];
    writes += 2;
    return hi;
  };

  snap('Initial', `Tableau initial (${n} élément(s)) : [${arr.join(', ')}]`);

  // ── 1. INTROSORT ───────────────────────────────────────────────────────────
  if (algo === 'introsort') {
    const maxDepth = Math.max(1, 2 * Math.floor(Math.log2(Math.max(2, n))));
    const intro = (lo: number, hi: number, depthLimit: number) => {
      const size = hi - lo + 1;
      if (size <= 1) {
        if (lo >= 0 && lo < n) sortedSet.add(lo);
        return;
      }
      if (size <= 5) {
        insertionSubrange(lo, hi, 'Insertion (seuil)');
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        return;
      }
      if (depthLimit === 0) {
        snap('Repli HeapSort', `Profondeur limite atteinte sur [${lo}..${hi}] → bascule HeapSort O(n log n)`, [], [], undefined, [lo, hi]);
        heapsortSubrange(lo, hi);
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        return;
      }
      const pIdx = medianOfThree(lo, hi);
      const pivotVal = arr[pIdx];
      let i = lo;
      snap('Partition Intro', `Médiane-de-3 pivot=${pivotVal} sur [${lo}..${hi}] (prof. restante ${depthLimit})`, [], [], hi, [lo, hi]);
      for (let j = lo; j < hi; j++) {
        comparisons++;
        snap('Compare pivot', `arr[${j}]=${arr[j]} ≤ pivot ${pivotVal} ?`, [j, hi], [], hi, [lo, hi]);
        if (arr[j] <= pivotVal) {
          if (i !== j) {
            [arr[i], arr[j]] = [arr[j], arr[i]];
            writes += 2;
            snap('Échange', `Inverse [${i}] ↔ [${j}]`, [], [i, j], hi, [lo, hi]);
          }
          i++;
        }
      }
      if (i !== hi) {
        [arr[i], arr[hi]] = [arr[hi], arr[i]];
        writes += 2;
      }
      sortedSet.add(i);
      snap('Pivot fixé', `Pivot ${pivotVal} fixé en [${i}]`, [], [i, hi], i, [lo, hi]);
      intro(lo, i - 1, depthLimit - 1);
      intro(i + 1, hi, depthLimit - 1);
    };
    if (n > 0) intro(0, n - 1, maxDepth);
  }

  // ── 2. RADIX SORT MSD (MOST SIGNIFICANT DIGIT) ─────────────────────────────
  else if (algo === 'radix_msd') {
    if (n > 0) {
      const minVal = Math.min(...arr);
      const offset = minVal < 0 ? -minVal : 0;
      const shifted = arr.map((x) => x + offset);
      const maxVal = Math.max(...shifted);
      let topExp = 1;
      while (Math.floor(maxVal / (topExp * 10)) > 0) topExp *= 10;

      const msd = (lo: number, hi: number, exp: number) => {
        if (lo >= hi || exp < 1) {
          for (let k = lo; k <= hi; k++) sortedSet.add(k);
          return;
        }
        const buckets: number[][] = Array.from({ length: 10 }, () => []);
        const displayBuckets: number[][] = Array.from({ length: 10 }, () => []);
        for (let i = lo; i <= hi; i++) {
          const digit = Math.floor(shifted[i] / exp) % 10;
          buckets[digit].push(shifted[i]);
          displayBuckets[digit].push(shifted[i] - offset);
        }
        let idx = lo;
        const bounds: Array<[number, number]> = [];
        for (let d = 0; d < 10; d++) {
          const bStart = idx;
          for (const v of buckets[d]) {
            shifted[idx] = v;
            arr[idx] = v - offset;
            writes++;
            idx++;
          }
          if (idx > bStart) bounds.push([bStart, idx - 1]);
        }
        snap(
          `MSD (×${exp}) [${lo}..${hi}]`,
          `Partition par chiffre poids fort (×${exp}) sur [${lo}..${hi}] en ${bounds.length} sous-groupe(s)`,
          [],
          [],
          undefined,
          [lo, hi],
          displayBuckets,
        );
        for (const [bLo, bHi] of bounds) {
          if (bHi > bLo && exp >= 10) {
            msd(bLo, bHi, Math.floor(exp / 10));
          } else {
            for (let k = bLo; k <= bHi; k++) sortedSet.add(k);
          }
        }
      };
      msd(0, n - 1, topExp);
    }
  }

  // ── 3. PDQSORT (PATTERN-DEFEATING QUICKSORT) ───────────────────────────────
  else if (algo === 'pdqsort') {
    const maxBad = Math.max(1, Math.floor(Math.log2(Math.max(2, n))));
    const pdq = (lo: number, hi: number, badAllowed: number) => {
      const size = hi - lo + 1;
      if (size <= 1) {
        if (lo >= 0 && lo < n) sortedSet.add(lo);
        return;
      }

      // Pattern detection: check if already sorted or strictly reversed!
      let asc = true;
      let desc = true;
      for (let i = lo; i < hi; i++) {
        comparisons++;
        if (arr[i] > arr[i + 1]) asc = false;
        if (arr[i] < arr[i + 1]) desc = false;
      }
      if (asc) {
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        snap('Motif trié ✓', `Sous-tableau [${lo}..${hi}] déjà trié : arrêt O(n) sans partition !`, [], [], undefined, [lo, hi]);
        return;
      }
      if (desc) {
        let l = lo;
        let r = hi;
        while (l < r) {
          [arr[l], arr[r]] = [arr[r], arr[l]];
          writes += 2;
          snap('Motif inversé ⇄', `Suite décroissante détectée sur [${lo}..${hi}] : inversion [${l}] ↔ [${r}]`, [], [l, r], undefined, [lo, hi]);
          l++;
          r--;
        }
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        return;
      }

      if (size <= 5) {
        insertionSubrange(lo, hi, 'Insertion pdq');
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        return;
      }

      if (badAllowed <= 0) {
        snap('Repli HeapSort', `Trop de pivots déséquilibrés sur [${lo}..${hi}] → HeapSort garanti`, [], [], undefined, [lo, hi]);
        heapsortSubrange(lo, hi);
        for (let k = lo; k <= hi; k++) sortedSet.add(k);
        return;
      }

      // 3-way Dutch National Flag partition (defeats duplicate-heavy inputs in O(n)!)
      medianOfThree(lo, hi);
      const pivotVal = arr[hi];
      let lt = lo;
      let i = lo;
      let gt = hi;
      snap('Partition 3-way', `Pivot=${pivotVal} sur [${lo}..${hi}] (regroupement doublons <, =, >)`, [], [], hi, [lo, hi]);
      while (i <= gt) {
        comparisons++;
        snap('Compare 3-way', `Compare arr[${i}]=${arr[i]} au pivot ${pivotVal}`, [i, gt], [], gt, [lo, hi]);
        if (arr[i] < pivotVal) {
          if (i !== lt) {
            [arr[lt], arr[i]] = [arr[i], arr[lt]];
            writes += 2;
            snap('Échange < pivot', `Place ${arr[lt]} à gauche [${lt}] ↔ [${i}]`, [], [lt, i], gt, [lo, hi]);
          }
          lt++;
          i++;
        } else if (arr[i] > pivotVal) {
          if (i !== gt) {
            [arr[i], arr[gt]] = [arr[gt], arr[i]];
            writes += 2;
            snap('Échange > pivot', `Place ${arr[gt]} à droite [${i}] ↔ [${gt}]`, [], [i, gt], gt, [lo, hi]);
          }
          gt--;
        } else {
          i++;
        }
      }
      for (let k = lt; k <= gt; k++) sortedSet.add(k);
      snap('Pivot 3-way fixé', `Bloc égal au pivot ${pivotVal} fixé sur [${lt}..${gt}]`, [], [lt], lt, [lo, hi]);

      const leftSize = lt - lo;
      const rightSize = hi - gt;
      const highlyUnbalanced = leftSize < Math.floor(size / 8) || rightSize < Math.floor(size / 8);
      const nextBad = highlyUnbalanced ? badAllowed - 1 : badAllowed;

      pdq(lo, lt - 1, nextBad);
      pdq(gt + 1, hi, nextBad);
    };
    if (n > 0) pdq(0, n - 1, maxBad);
  }

  // ── 4. COCKTAIL SHAKER SORT ────────────────────────────────────────────────
  else if (algo === 'cocktail') {
    let start = 0;
    let end = n - 1;
    let swapped = true;
    while (swapped && start < end) {
      swapped = false;
      for (let i = start; i < end; i++) {
        comparisons++;
        snap('Passe droite →', `Compare arr[${i}]=${arr[i]} et arr[${i + 1}]=${arr[i + 1]}`, [i, i + 1], [], undefined, [start, end]);
        if (arr[i] > arr[i + 1]) {
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          writes += 2;
          swapped = true;
          snap('Échange →', `Pousse ${arr[i + 1]} vers la droite [${i}] ↔ [${i + 1}]`, [], [i, i + 1], undefined, [start, end]);
        }
      }
      sortedSet.add(end);
      end--;
      if (!swapped) break;
      swapped = false;
      for (let i = end; i > start; i--) {
        comparisons++;
        snap('Passe gauche ←', `Compare arr[${i - 1}]=${arr[i - 1]} et arr[${i}]=${arr[i]}`, [i - 1, i], [], undefined, [start, end]);
        if (arr[i - 1] > arr[i]) {
          [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
          writes += 2;
          swapped = true;
          snap('Échange ←', `Remonte « tortue » ${arr[i - 1]} vers la gauche [${i - 1}] ↔ [${i}]`, [], [i - 1, i], undefined, [start, end]);
        }
      }
      sortedSet.add(start);
      start++;
    }
  }

  // ── 5. COMB SORT (TRI À PEIGNE) ────────────────────────────────────────────
  else if (algo === 'comb') {
    let gap = n;
    const shrink = 1.3;
    let sorted = false;
    while (!sorted) {
      gap = Math.floor(gap / shrink);
      if (gap <= 1) {
        gap = 1;
        sorted = true;
      }
      for (let i = 0; i + gap < n; i++) {
        comparisons++;
        snap(`Compare (gap ${gap})`, `Compare arr[${i}]=${arr[i]} et arr[${i + gap}]=${arr[i + gap]}`, [i, i + gap]);
        if (arr[i] > arr[i + gap]) {
          [arr[i], arr[i + gap]] = [arr[i + gap], arr[i]];
          writes += 2;
          sorted = false;
          snap(`Échange (gap ${gap})`, `Inverse [${i}] ↔ [${i + gap}] (${arr[i]}, ${arr[i + gap]})`, [], [i, i + gap]);
        }
      }
    }
  }

  // ── 6. CYCLE SORT (MINIMUM MEMORY WRITES) ──────────────────────────────────
  else if (algo === 'cycle') {
    for (let cycleStart = 0; cycleStart < n - 1; cycleStart++) {
      let item = arr[cycleStart];
      let pos = cycleStart;
      for (let i = cycleStart + 1; i < n; i++) {
        comparisons++;
        if (arr[i] < item) pos++;
      }
      if (pos === cycleStart) {
        sortedSet.add(cycleStart);
        continue;
      }
      while (pos < n && item === arr[pos]) pos++;
      if (pos !== cycleStart && pos < n) {
        const tmp = arr[pos];
        arr[pos] = item;
        item = tmp;
        writes++;
        sortedSet.add(pos);
        snap('Écriture cycle', `Place ${arr[pos]} directement à son rang exact [${pos}] (écritures min.)`, [], [pos], pos);
      }
      while (pos !== cycleStart) {
        pos = cycleStart;
        for (let i = cycleStart + 1; i < n; i++) {
          comparisons++;
          if (arr[i] < item) pos++;
        }
        while (pos < n && item === arr[pos]) pos++;
        if (pos < n && item !== arr[pos]) {
          const tmp = arr[pos];
          arr[pos] = item;
          item = tmp;
          writes++;
          sortedSet.add(pos);
          snap('Rotation cycle', `Rotation du cycle : place ${arr[pos]} définitivement en [${pos}]`, [], [pos], pos);
        }
      }
    }
  }

  // ── 7. TREE SORT (SELF-BALANCING AVL + IN-ORDER) ───────────────────────────
  else if (algo === 'tree_sort') {
    interface AvlNode {
      val: number;
      count: number;
      h: number;
      left: AvlNode | null;
      right: AvlNode | null;
    }
    const ht = (nd: AvlNode | null) => (nd ? nd.h : 0);
    const upd = (nd: AvlNode) => {
      nd.h = 1 + Math.max(ht(nd.left), ht(nd.right));
    };
    const rotR = (y: AvlNode): AvlNode => {
      const x = y.left!;
      y.left = x.right;
      x.right = y;
      upd(y);
      upd(x);
      return x;
    };
    const rotL = (x: AvlNode): AvlNode => {
      const y = x.right!;
      x.right = y.left;
      y.left = x;
      upd(x);
      upd(y);
      return y;
    };
    const insert = (nd: AvlNode | null, val: number): AvlNode => {
      if (!nd) return { val, count: 1, h: 1, left: null, right: null };
      comparisons++;
      if (val === nd.val) {
        nd.count++;
        return nd;
      }
      if (val < nd.val) nd.left = insert(nd.left, val);
      else nd.right = insert(nd.right, val);
      upd(nd);
      const bf = ht(nd.left) - ht(nd.right);
      if (bf > 1 && val < nd.left!.val) return rotR(nd);
      if (bf < -1 && val > nd.right!.val) return rotL(nd);
      if (bf > 1 && val > nd.left!.val) {
        nd.left = rotL(nd.left!);
        return rotR(nd);
      }
      if (bf < -1 && val < nd.right!.val) {
        nd.right = rotR(nd.right!);
        return rotL(nd);
      }
      return nd;
    };

    let root: AvlNode | null = null;
    for (let i = 0; i < n; i++) {
      root = insert(root, arr[i]);
      snap('Insertion AVL', `Insère arr[${i}] = ${arr[i]} dans l’arbre AVL (hauteur ${ht(root)})`, [i], [], i);
    }

    const ordered: number[] = [];
    const inorder = (nd: AvlNode | null) => {
      if (!nd) return;
      inorder(nd.left);
      for (let c = 0; c < nd.count; c++) ordered.push(nd.val);
      inorder(nd.right);
    };
    inorder(root);

    for (let i = 0; i < ordered.length; i++) {
      arr[i] = ordered[i];
      writes++;
      sortedSet.add(i);
      snap('Parcours infixe', `Extrait ${ordered[i]} par parcours infixe → arr[${i}]`, [], [i]);
    }
  }

  // ── 8. BITONIC SORT (KNUTH ARBITRARY-LENGTH SORTING NETWORK) ───────────────
  else if (algo === 'bitonic') {
    const greatestPow2LessThan = (x: number): number => {
      let k = 1;
      while (k > 0 && k < x) k <<= 1;
      return k >>> 1;
    };
    const compSwap = (i: number, j: number, asc: boolean) => {
      comparisons++;
      snap(
        asc ? 'Réseau ↑' : 'Réseau ↓',
        `Comparateur bitonique (${asc ? 'croissant' : 'décroissant'}) : [${i}]=${arr[i]} vs [${j}]=${arr[j]}`,
        [i, j],
      );
      if (asc ? arr[i] > arr[j] : arr[i] < arr[j]) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        writes += 2;
        snap(
          asc ? 'Échange réseau ↑' : 'Échange réseau ↓',
          `Inverse [${i}] ↔ [${j}] (${arr[i]}, ${arr[j]})`,
          [],
          [i, j],
        );
      }
    };
    const bitonicMerge = (lo: number, cnt: number, asc: boolean) => {
      if (cnt <= 1) return;
      const m = greatestPow2LessThan(cnt);
      for (let i = lo; i < lo + cnt - m; i++) {
        compSwap(i, i + m, asc);
      }
      bitonicMerge(lo, m, asc);
      bitonicMerge(lo + m, cnt - m, asc);
    };
    const bitonicSort = (lo: number, cnt: number, asc: boolean) => {
      if (cnt <= 1) return;
      const m = Math.floor(cnt / 2);
      bitonicSort(lo, m, !asc);
      bitonicSort(lo + m, cnt - m, asc);
      bitonicMerge(lo, cnt, asc);
    };
    if (n > 1) bitonicSort(0, n, true);
  }

  // ── 9. ODD-EVEN SORT (BRICK SORT PARALLEL) ─────────────────────────────────
  else if (algo === 'odd_even') {
    let isSorted = false;
    while (!isSorted) {
      isSorted = true;
      // Odd phase: (1,2), (3,4), ...
      for (let i = 1; i <= n - 2; i += 2) {
        comparisons++;
        snap('Phase impaire', `Compare paire impaire [${i}]=${arr[i]} et [${i + 1}]=${arr[i + 1]}`, [i, i + 1]);
        if (arr[i] > arr[i + 1]) {
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          writes += 2;
          isSorted = false;
          snap('Échange impair', `Inverse [${i}] ↔ [${i + 1}]`, [], [i, i + 1]);
        }
      }
      // Even phase: (0,1), (2,3), ...
      for (let i = 0; i <= n - 2; i += 2) {
        comparisons++;
        snap('Phase paire', `Compare paire paire [${i}]=${arr[i]} et [${i + 1}]=${arr[i + 1]}`, [i, i + 1]);
        if (arr[i] > arr[i + 1]) {
          [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
          writes += 2;
          isSorted = false;
          snap('Échange pair', `Inverse [${i}] ↔ [${i + 1}]`, [], [i, i + 1]);
        }
      }
    }
  }

  // ── 10. BOGOSORT (PEDAGOGICAL RANDOM SHUFFLE, CAPPED SAFELY) ───────────────
  else if (algo === 'bogosort') {
    const checkSorted = (): boolean => {
      for (let i = 1; i < n; i++) {
        comparisons++;
        if (arr[i] < arr[i - 1]) return false;
      }
      return true;
    };

    // Deterministic seeded PRNG derived from input so results are reproducible
    let seed = 0x9e3779b9;
    for (const v of arr) seed = (Math.imul(seed ^ (v | 0), 2654435761) >>> 0) || 1;
    const nextRand = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const MAX_ATTEMPTS = 160;
    let attempts = 0;
    while (!checkSorted() && attempts < MAX_ATTEMPTS) {
      attempts++;
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        if (i !== j) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          writes += 2;
        }
      }
      snap(
        `Mélange #${attempts}`,
        `Permutation aléatoire #${attempts} (espérance moyenne : ${factorialApprox(n)} essais pour n=${n})`,
        [],
        n >= 2 ? [0, n - 1] : [],
      );
    }

    if (!checkSorted()) {
      warning = `Bogosort arrêté par sécurité après ${MAX_ATTEMPTS} mélanges (n=${n} ⇒ ${factorialApprox(n)} permutations possibles ! Essayez avec 4–5 éléments pour le voir réussir).`;
      snap('Limite atteinte', warning);
      return {
        algo,
        meta: EXT_SORT_META[algo],
        warning,
        input: rawInput,
        output: arr,
        comparisons,
        writes,
        steps,
      };
    }
  }

  for (let k = 0; k < n; k++) sortedSet.add(k);
  snap('Terminé', `Tableau trié : [${arr.join(', ')}] (${comparisons} comparaisons, ${writes} écritures)`);

  return {
    algo,
    meta: EXT_SORT_META[algo],
    warning,
    input: rawInput,
    output: arr,
    comparisons,
    writes,
    steps,
  };
}

// ── 11. CUSTOM USER SORT CODE SANDBOX ("Mon Code") ───────────────────────────

export interface CustomSortTemplate {
  id: string;
  name: string;
  code: string;
}

export const CUSTOM_SORT_TEMPLATES: CustomSortTemplate[] = [
  {
    id: 'bubble_custom',
    name: 'Mon Tri à Bulles',
    code: `// API disponible : a (tableau), compare(i, j), swap(i, j), set(i, val), markPivot(i), markSorted(i)
const n = a.length;
for (let i = 0; i < n; i++) {
  let swapped = false;
  for (let j = 0; j < n - 1 - i; j++) {
    if (compare(j, j + 1) > 0) {
      swap(j, j + 1);
      swapped = true;
    }
  }
  markSorted(n - 1 - i);
  if (!swapped) break;
}`,
  },
  {
    id: 'insertion_custom',
    name: 'Mon Tri Insertion',
    code: `// Vous pouvez utiliser compare/swap/set OU modifier directement a[i] !
for (let i = 1; i < a.length; i++) {
  markPivot(i);
  let j = i;
  while (j > 0 && compare(j - 1, j) > 0) {
    swap(j - 1, j);
    j--;
  }
}`,
  },
  {
    id: 'quicksort_custom',
    name: 'Mon QuickSort',
    code: `function qs(lo, hi) {
  if (lo >= hi) {
    if (lo >= 0 && lo < a.length) markSorted(lo);
    return;
  }
  markPivot(hi);
  let i = lo;
  for (let j = lo; j < hi; j++) {
    if (compare(j, hi) <= 0) {
      if (i !== j) swap(i, j);
      i++;
    }
  }
  if (i !== hi) swap(i, hi);
  markSorted(i);
  qs(lo, i - 1);
  qs(i + 1, hi);
}
qs(0, a.length - 1);`,
  },
  {
    id: 'vanilla_js',
    name: 'JS Pur (sans helpers)',
    code: `// Même du JavaScript pur (a[i] = ...) est automatiquement capturé et animé !
for (let i = 0; i < a.length; i++) {
  let minIdx = i;
  for (let j = i + 1; j < a.length; j++) {
    if (a[j] < a[minIdx]) minIdx = j;
  }
  if (minIdx !== i) {
    const tmp = a[i];
    a[i] = a[minIdx];
    a[minIdx] = tmp;
  }
}`,
  },
];

export interface CustomSortExecutionResult {
  trace: SortTraceResult;
  isSortedOk: boolean;
  error?: string;
  logs: string[];
}

export function runCustomUserSort(rawInput: number[], userCode: string): CustomSortExecutionResult {
  const arr = [...rawInput];
  const n = arr.length;
  let comparisons = 0;
  let writes = 0;
  let opBudget = 0;
  const MAX_OPS = 6000;
  const MAX_STEPS = 900;
  const sortedSet = new Set<number>();
  let currentPivot: number | undefined;
  const steps: SortStep[] = [];
  const logs: string[] = [];

  const meta: SortAlgoMeta = {
    id: 'quicksort',
    name: 'Mon Code (Tri Personnalisé)',
    best: 'Perso',
    average: 'Perso',
    worst: 'Perso',
    space: 'Perso',
    stable: false,
    inPlace: true,
    description: 'Exécution pas-à-pas de votre propre algorithme de tri JavaScript dans un bac à sable sécurisé.',
  };

  const snap = (action: string, detail: string, comparing: number[] = [], swapping: number[] = []) => {
    if (steps.length >= MAX_STEPS) return;
    steps.push({
      index: steps.length,
      action,
      detail,
      array: [...arr],
      comparing,
      swapping,
      pivot: currentPivot,
      sortedIndices: Array.from(sortedSet),
      comparisons,
      writes,
    });
  };

  snap('Initial', `Tableau initial (${n} élément(s)) : [${arr.join(', ')}]`);

  const guardBudget = () => {
    opBudget++;
    if (opBudget > MAX_OPS) {
      throw new Error(`Limite d’exécution dépassée (${MAX_OPS} opérations — vérifiez les boucles infinies).`);
    }
  };

  const compare = (i: number, j: number): number => {
    guardBudget();
    if (i < 0 || j < 0 || i >= arr.length || j >= arr.length) {
      throw new Error(`compare(${i}, ${j}) hors bornes (taille ${arr.length}).`);
    }
    comparisons++;
    snap('Compare', `Compare a[${i}]=${arr[i]} et a[${j}]=${arr[j]}`, [i, j]);
    return arr[i] - arr[j];
  };

  const swap = (i: number, j: number): void => {
    guardBudget();
    if (i < 0 || j < 0 || i >= arr.length || j >= arr.length) {
      throw new Error(`swap(${i}, ${j}) hors bornes (taille ${arr.length}).`);
    }
    [arr[i], arr[j]] = [arr[j], arr[i]];
    writes += 2;
    snap('Échange', `Échange a[${i}] ↔ a[${j}] (${arr[i]}, ${arr[j]})`, [], [i, j]);
  };

  const set = (i: number, val: number): void => {
    guardBudget();
    if (i < 0 || i >= arr.length || !Number.isFinite(val)) {
      throw new Error(`set(${i}, ${val}) invalide.`);
    }
    arr[i] = val;
    writes++;
    snap('Écriture', `Écrit a[${i}] = ${val}`, [], [i]);
  };

  const markPivot = (i: number): void => {
    currentPivot = i >= 0 && i < arr.length ? i : undefined;
    if (currentPivot !== undefined) {
      snap('Pivot / Clé', `Marque a[${i}] = ${arr[i]}`, [], []);
    }
  };

  const markSorted = (i: number): void => {
    if (i >= 0 && i < arr.length) sortedSet.add(i);
  };

  const note = (action: string, detail = ''): void => {
    guardBudget();
    snap(String(action).slice(0, 32), String(detail).slice(0, 140));
  };

  const log = (...args: unknown[]): void => {
    if (logs.length < 40) logs.push(args.map((x) => String(x)).join(' '));
  };

  // Track recent raw writes to automatically coalesce plain `tmp = a[i]; a[i] = a[j]; a[j] = tmp;` into clean swaps!
  let pendingWriteIdx: number | null = null;
  let pendingPrevVal: number | null = null;
  let pendingNewVal: number | null = null;

  const proxiedArr = new Proxy(arr, {
    get(target, prop) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) {
        guardBudget();
        return target[Number(prop)];
      }
      const val = Reflect.get(target, prop);
      return typeof val === 'function' ? val.bind(target) : val;
    },
    set(target, prop, value) {
      guardBudget();
      if (typeof prop === 'string' && /^\d+$/.test(prop)) {
        const idx = Number(prop);
        const num = Number(value);
        if (!Number.isFinite(num)) throw new Error(`Valeur non numérique écrite en a[${idx}].`);
        const prevVal = target[idx];
        target[idx] = num;
        writes++;

        // Detect vanilla 2-step swap pattern: first write a[i] = a[j], second write a[j] = old a[i]!
        if (pendingWriteIdx !== null && pendingWriteIdx !== idx && num === pendingPrevVal && prevVal === pendingNewVal) {
          const other = pendingWriteIdx;
          pendingWriteIdx = null;
          pendingPrevVal = null;
          pendingNewVal = null;
          // Replace previous single-write snapshot with clean atomic 2-bar swap snapshot!
          if (steps.length > 1 && steps[steps.length - 1].action === 'Écriture') {
            steps.pop();
          }
          snap('Échange', `Échange a[${other}] ↔ a[${idx}] (${target[other]}, ${target[idx]})`, [], [other, idx]);
        } else {
          pendingWriteIdx = idx;
          pendingPrevVal = prevVal;
          pendingNewVal = num;
          snap('Écriture', `Écrit a[${idx}] = ${num}`, [], [idx]);
        }
        return true;
      }
      return Reflect.set(target, prop, value);
    },
  });

  let error: string | undefined;
  try {
    if (/\b(__TAURI|__TAURI_INTERNALS__|globalThis|self|window|document|fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|Worker|Function|eval|import)\b/.test(userCode)) {
      throw new Error('Code refusé par la politique de sécurité du bac à sable.');
    }
    // Compile user code safely with shadowed globals so it cannot touch window/globalThis/Tauri
    const runner = new Function(
      'a',
      'compare',
      'swap',
      'set',
      'markPivot',
      'markSorted',
      'note',
      'log',
      'window',
      'document',
      'globalThis',
      'self',
      'fetch',
      'localStorage',
      'sessionStorage',
      '__TAURI__',
      '__TAURI_INTERNALS__',
      'Function',
      `"use strict";\n${userCode}`,
    );
    runner(
      proxiedArr,
      compare,
      swap,
      set,
      markPivot,
      markSorted,
      note,
      log,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    );
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  const expected = [...rawInput].sort((x, y) => x - y);
  const isSortedOk = !error && arr.length === expected.length && arr.every((v, i) => v === expected[i]);

  if (isSortedOk) {
    for (let k = 0; k < arr.length; k++) sortedSet.add(k);
    snap('Terminé', `Votre code a trié le tableau : [${arr.join(', ')}] (${comparisons} comp., ${writes} écrit.)`);
  } else if (error) {
    snap('Erreur', `Erreur d’exécution : ${error}`);
  } else {
    snap('Non trié', `Résultat obtenu [${arr.join(', ')}] ≠ attendu [${expected.join(', ')}]`);
  }

  return {
    trace: {
      algo: 'quicksort',
      meta,
      input: rawInput,
      output: arr,
      comparisons,
      writes,
      steps,
    },
    isSortedOk,
    error,
    logs,
  };
}

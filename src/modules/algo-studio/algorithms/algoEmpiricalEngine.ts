import { type GraphData, runGraphAlgorithm } from './algoGraphEngine.ts';
import { runAdvancedGraphAlgorithm } from './algoGraphAdvancedEngine.ts';
import { runSortAlgorithm, type SortAlgoId } from './algoGridAndSortEngine.ts';
import { type ExtGridCellType, runExtendedGridPathfinding } from './algoGridAdvancedEngine.ts';
import { runAdvancedSort } from './algoStructuresEngine.ts';

export type EmpiricalDomain = 'sorting' | 'graphs' | 'grid2d';

export interface EmpiricalSeries {
  id: string;
  label: string;
  color: string;
  points: Array<{ n: number; ops: number; ms: number }>;
}

export interface EmpiricalBenchmarkResult {
  domain: EmpiricalDomain;
  sizes: number[];
  opsUnit: string;
  series: EmpiricalSeries[];
  referenceCurves: Array<{ label: string; points: Array<{ n: number; y: number }> }>;
}

function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function runEmpiricalGrowthBenchmark(domain: EmpiricalDomain): EmpiricalBenchmarkResult {
  const rng = prng(0x2026cafe);

  if (domain === 'sorting') {
    const sizes = [10, 25, 50, 100, 180];
    const algos: Array<{ id: SortAlgoId | 'timsort'; label: string; color: string }> = [
      { id: 'quicksort', label: 'QuickSort O(n log n)', color: '#e5484d' },
      { id: 'mergesort', label: 'MergeSort O(n log n)', color: '#f8fafc' },
      { id: 'timsort', label: 'TimSort O(n log n)', color: '#94a3b8' },
      { id: 'insertion', label: 'Insertion O(n²)', color: '#fb7185' },
      { id: 'bubble', label: 'Bulles O(n²)', color: '#64748b' },
    ];

    const datasets = sizes.map((n) =>
      Array.from({ length: n }, () => Math.floor(rng() * 1000)),
    );

    const series: EmpiricalSeries[] = algos.map((a) => ({
      id: a.id,
      label: a.label,
      color: a.color,
      points: sizes.map((n, idx) => {
        const t0 = performance.now();
        const r =
          a.id === 'timsort'
            ? runAdvancedSort(datasets[idx], 'timsort')
            : runSortAlgorithm(datasets[idx], a.id);
        const ms = Math.round((performance.now() - t0) * 100) / 100;
        return { n, ops: r.comparisons + r.writes, ms };
      }),
    }));

    const maxOps = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.ops)));
    const maxN = sizes[sizes.length - 1];
    const scaleNLogN = (maxOps * 0.45) / (maxN * Math.log2(maxN));
    const scaleN2 = (maxOps * 0.95) / (maxN * maxN);

    return {
      domain,
      sizes,
      opsUnit: 'Comparaisons + Écritures',
      series,
      referenceCurves: [
        { label: 'Théorique O(n log n)', points: sizes.map((n) => ({ n, y: Math.round(scaleNLogN * n * Math.log2(n)) })) },
        { label: 'Théorique O(n²)', points: sizes.map((n) => ({ n, y: Math.round(scaleN2 * n * n) })) },
      ],
    };
  }

  if (domain === 'graphs') {
    const sizes = [6, 10, 15, 22, 30];
    const graphs: GraphData[] = sizes.map((n) => {
      const nodes = Array.from({ length: n }, (_, i) => ({
        id: `N${i}`,
        label: `N${i}`,
        x: Math.round(40 + rng() * 680),
        y: Math.round(40 + rng() * 290),
      }));
      const edges: GraphData['edges'] = [];
      for (let i = 0; i < n - 1; i++) {
        edges.push({ id: `sp_${i}`, from: `N${i}`, to: `N${i + 1}`, weight: 1 + Math.floor(rng() * 15) });
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 2; j < n; j++) {
          if (rng() < 0.28) {
            edges.push({ id: `e_${i}_${j}`, from: `N${i}`, to: `N${j}`, weight: 1 + Math.floor(rng() * 25) });
          }
        }
      }
      return { nodes, edges, directed: false };
    });

    const configs = [
      { id: 'astar', label: 'A* (heuristique)', color: '#e5484d' },
      { id: 'dijkstra', label: 'Dijkstra O((V+E) log V)', color: '#f8fafc' },
      { id: 'spfa', label: 'SPFA (FIFO)', color: '#94a3b8' },
      { id: 'bellman_ford', label: 'Bellman-Ford O(V·E)', color: '#64748b' },
    ] as const;

    const series: EmpiricalSeries[] = configs.map((cfg) => ({
      id: cfg.id,
      label: cfg.label,
      color: cfg.color,
      points: sizes.map((n, idx) => {
        const g = graphs[idx];
        const t0 = performance.now();
        const r =
          cfg.id === 'spfa'
            ? runAdvancedGraphAlgorithm(g, 'spfa', 'N0', `N${n - 1}`)
            : runGraphAlgorithm(g, cfg.id, 'N0', `N${n - 1}`);
        const ms = Math.round((performance.now() - t0) * 100) / 100;
        return { n, ops: r.steps.length, ms };
      }),
    }));

    const maxOps = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.ops)));
    const maxN = sizes[sizes.length - 1];
    return {
      domain,
      sizes,
      opsUnit: 'Étapes de relâchement tracées',
      series,
      referenceCurves: [
        { label: 'Théorique O(V log V)', points: sizes.map((n) => ({ n, y: Math.round((maxOps * 0.4 / (maxN * Math.log2(maxN))) * n * Math.log2(n)) })) },
        { label: 'Théorique O(V²)', points: sizes.map((n) => ({ n, y: Math.round((maxOps * 0.9 / (maxN * maxN)) * n * n) })) },
      ],
    };
  }

  // Grid 2D domain
  const sizes = [7, 11, 15, 21, 27];
  const grids = sizes.map((n) => {
    const g: ExtGridCellType[][] = Array.from({ length: n }, () => Array<ExtGridCellType>(n).fill(0));
    const mid = Math.floor(n / 2);
    for (let r = 1; r < n - 1; r++) g[r][mid] = 1;
    g[1][mid] = 0;
    return g;
  });

  const configs = [
    { id: 'jps', label: 'JPS (Jump Point Search)', color: '#e5484d' },
    { id: 'astar', label: 'A* (Manhattan)', color: '#f8fafc' },
    { id: 'dijkstra', label: 'Dijkstra (Grille)', color: '#94a3b8' },
  ] as const;

  const series: EmpiricalSeries[] = configs.map((cfg) => ({
    id: cfg.id,
    label: cfg.label,
    color: cfg.color,
    points: sizes.map((n, idx) => {
      const t0 = performance.now();
      const r = runExtendedGridPathfinding(
        grids[idx],
        { r: Math.floor(n / 2), c: 1 },
        { r: Math.floor(n / 2), c: n - 2 },
        cfg.id,
        'manhattan',
        false,
      );
      const ms = Math.round((performance.now() - t0) * 100) / 100;
      return { n: n * n, ops: r.visitedCount, ms };
    }),
  }));

  const cellCounts = sizes.map((n) => n * n);
  const maxOps = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.ops)));
  const maxC = cellCounts[cellCounts.length - 1];

  return {
    domain,
    sizes: cellCounts,
    opsUnit: 'Cases explorées (pour N = côté²)',
    series,
    referenceCurves: [
      { label: 'Théorique O(N)', points: cellCounts.map((c) => ({ n: c, y: Math.round((maxOps * 0.9 / maxC) * c) })) },
    ],
  };
}

// ── Versioned Compact Shareable Payload (JSON v1 & Base64url token) ──────────

export interface CompactAlgoSharePayload {
  schema: 'cryptinel.algo.v1';
  createdAt: string;
  name: string;
  graph?: GraphData;
  array?: number[];
}

export function encodeCompactShareToken(payload: CompactAlgoSharePayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `cryptinel-algo://v1/${b64}`;
}

export function decodeCompactShareToken(raw: string): { payload?: CompactAlgoSharePayload; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { error: 'Jeton ou JSON vide.' };
  try {
    if (trimmed.startsWith('{')) {
      const obj = JSON.parse(trimmed) as CompactAlgoSharePayload;
      if (obj.schema !== 'cryptinel.algo.v1') {
        return { error: 'Schéma JSON non reconnu (attendu : "cryptinel.algo.v1").' };
      }
      return { payload: obj };
    }
    const clean = trimmed.replace(/^cryptinel-algo:\/\/v1\//, '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
    const bin = atob(clean + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const obj = JSON.parse(json) as CompactAlgoSharePayload;
    if (obj.schema !== 'cryptinel.algo.v1') return { error: 'Version de jeton invalide.' };
    return { payload: obj };
  } catch {
    return { error: 'Impossible de décoder ce jeton ou JSON compact.' };
  }
}

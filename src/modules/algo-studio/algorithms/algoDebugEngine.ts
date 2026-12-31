import {
  type AnyGraphAlgoId,
  type GraphData,
  type GraphTraceStep,
  isEdgeDirected,
} from './algoGraphEngine.ts';
import type {
  HeapTraceStep,
  SortStep,
  TreeTraceStep,
} from './algoGridAndSortEngine.ts';
import type { ExtGridCellType } from './algoGridAdvancedEngine.ts';

// ── 1. Edge-Case Generators (Graphs, 2D Grids, Arrays) ───────────────────────

export type GraphEdgeCaseId =
  | 'disconnected'
  | 'complete_k6'
  | 'neg_no_cycle'
  | 'neg_cycle'
  | 'zero_weights'
  | 'chain_degenerate'
  | 'star_hub';

export interface GraphEdgeCaseResult {
  id: GraphEdgeCaseId;
  name: string;
  description: string;
  defaultSource: string;
  defaultTarget: string;
  graph: GraphData;
}

export const GRAPH_EDGE_CASES: Array<{ id: GraphEdgeCaseId; short: string; title: string }> = [
  { id: 'disconnected', short: 'Déconnecté', title: 'Deux composantes isolées (cible inaccessible)' },
  { id: 'complete_k6', short: 'Complet K6', title: 'Graphe dense complet (15 arêtes, tous connectés)' },
  { id: 'neg_no_cycle', short: 'Poids < 0 (ok)', title: 'Poids négatifs sans cycle absorbant (piège Dijkstra)' },
  { id: 'neg_cycle', short: 'Cycle négatif', title: 'Cycle absorbant de somme négative (−∞)' },
  { id: 'zero_weights', short: 'Poids nuls (0)', title: 'Arêtes de poids 0 (chemins multiples égaux)' },
  { id: 'chain_degenerate', short: 'Chaîne linéaire', title: 'Graphe dégénéré en chaîne O(V) profonde' },
  { id: 'star_hub', short: 'Étoile (Hub)', title: 'Point d’articulation unique reliant toutes les feuilles' },
];

export function generateGraphEdgeCase(kind: GraphEdgeCaseId): GraphEdgeCaseResult {
  if (kind === 'disconnected') {
    return {
      id: kind,
      name: 'Cas limite : Graphe Déconnecté (2 îlots)',
      description: 'Deux composantes sans aucune arête entre elles : cible inaccessible (dist = ∞).',
      defaultSource: 'A',
      defaultTarget: 'F',
      graph: {
        directed: false,
        nodes: [
          { id: 'A', label: 'A', x: 110, y: 120 },
          { id: 'B', label: 'B', x: 250, y: 80 },
          { id: 'C', label: 'C', x: 210, y: 260 },
          { id: 'D', label: 'D', x: 520, y: 100 },
          { id: 'E', label: 'E', x: 660, y: 120 },
          { id: 'F', label: 'F', x: 600, y: 270 },
        ],
        edges: [
          { id: 'ec1', from: 'A', to: 'B', weight: 3 },
          { id: 'ec2', from: 'B', to: 'C', weight: 4 },
          { id: 'ec3', from: 'C', to: 'A', weight: 6 },
          { id: 'ec4', from: 'D', to: 'E', weight: 2 },
          { id: 'ec5', from: 'E', to: 'F', weight: 5 },
          { id: 'ec6', from: 'F', to: 'D', weight: 7 },
        ],
      },
    };
  }

  if (kind === 'complete_k6') {
    const labels = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
    const nodes = labels.map((l, i) => {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      return {
        id: l,
        label: l,
        x: Math.round(390 + Math.cos(ang) * 235),
        y: Math.round(185 + Math.sin(ang) * 135),
      };
    });
    const edges: GraphData['edges'] = [];
    let k = 1;
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) {
        edges.push({
          id: `k6-${k++}`,
          from: labels[i],
          to: labels[j],
          weight: ((i * 5 + j * 3) % 11) + 1,
        });
      }
    }
    return {
      id: kind,
      name: 'Cas limite : Graphe Complet Dense K6 (15 arêtes)',
      description: 'Chaque sommet est connecté à tous les autres (nombre chromatique χ = 6, E = V(V-1)/2).',
      defaultSource: 'K1',
      defaultTarget: 'K4',
      graph: { directed: false, nodes, edges },
    };
  }

  if (kind === 'neg_no_cycle') {
    return {
      id: kind,
      name: 'Cas limite : Piège Dijkstra (Poids négatif sans cycle)',
      description: 'Dijkstra échoue sur B→C (−5) après avoir fixé C, tandis que Bellman-Ford / SPFA trouvent le vrai optimum.',
      defaultSource: 'S',
      defaultTarget: 'T',
      graph: {
        directed: true,
        nodes: [
          { id: 'S', label: 'S', x: 100, y: 185 },
          { id: 'A', label: 'A', x: 300, y: 90 },
          { id: 'B', label: 'B', x: 300, y: 280 },
          { id: 'C', label: 'C', x: 500, y: 185 },
          { id: 'T', label: 'T', x: 675, y: 185 },
        ],
        edges: [
          { id: 'ng1', from: 'S', to: 'A', weight: 2 },
          { id: 'ng2', from: 'S', to: 'B', weight: 5 },
          { id: 'ng3', from: 'A', to: 'C', weight: 1 },
          { id: 'ng4', from: 'B', to: 'C', weight: -5 },
          { id: 'ng5', from: 'C', to: 'T', weight: 2 },
        ],
      },
    };
  }

  if (kind === 'neg_cycle') {
    return {
      id: kind,
      name: 'Cas limite : Cycle Absorbant Négatif (−∞)',
      description: 'La boucle B → C → D → B a une somme totale −2 < 0 : aucune distance finie minimale.',
      defaultSource: 'A',
      defaultTarget: 'E',
      graph: {
        directed: true,
        nodes: [
          { id: 'A', label: 'A', x: 95, y: 185 },
          { id: 'B', label: 'B', x: 270, y: 105 },
          { id: 'C', label: 'C', x: 470, y: 105 },
          { id: 'D', label: 'D', x: 370, y: 285 },
          { id: 'E', label: 'E', x: 670, y: 185 },
        ],
        edges: [
          { id: 'nc1', from: 'A', to: 'B', weight: 3 },
          { id: 'nc2', from: 'B', to: 'C', weight: 2 },
          { id: 'nc3', from: 'C', to: 'D', weight: 1 },
          { id: 'nc4', from: 'D', to: 'B', weight: -5 },
          { id: 'nc5', from: 'C', to: 'E', weight: 4 },
        ],
      },
    };
  }

  if (kind === 'zero_weights') {
    return {
      id: kind,
      name: 'Cas limite : Poids Nuls (Coût 0)',
      description: 'Toutes les arêtes valent 0 (ou 0/1) : plusieurs chemins optimaux de même coût.',
      defaultSource: 'S',
      defaultTarget: 'T',
      graph: {
        directed: false,
        nodes: [
          { id: 'S', label: 'S', x: 95, y: 185 },
          { id: 'U1', label: 'U1', x: 290, y: 90 },
          { id: 'U2', label: 'U2', x: 290, y: 280 },
          { id: 'V1', label: 'V1', x: 500, y: 90 },
          { id: 'V2', label: 'V2', x: 500, y: 280 },
          { id: 'T', label: 'T', x: 685, y: 185 },
        ],
        edges: [
          { id: 'zw1', from: 'S', to: 'U1', weight: 0 },
          { id: 'zw2', from: 'S', to: 'U2', weight: 0 },
          { id: 'zw3', from: 'U1', to: 'V1', weight: 0 },
          { id: 'zw4', from: 'U2', to: 'V2', weight: 0 },
          { id: 'zw5', from: 'U1', to: 'V2', weight: 0 },
          { id: 'zw6', from: 'V1', to: 'T', weight: 0 },
          { id: 'zw7', from: 'V2', to: 'T', weight: 0 },
        ],
      },
    };
  }

  if (kind === 'chain_degenerate') {
    const ids = ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'];
    return {
      id: kind,
      name: 'Cas limite : Chaîne Linéaire Dégénérée',
      description: 'Profondeur maximale |V|−1, chaque arête est un pont critique.',
      defaultSource: 'N1',
      defaultTarget: 'N7',
      graph: {
        directed: false,
        nodes: ids.map((id, i) => ({ id, label: id, x: 75 + i * 105, y: 185 + (i % 2 === 0 ? -24 : 24) })),
        edges: ids.slice(0, -1).map((id, i) => ({
          id: `ch-${i + 1}`,
          from: id,
          to: ids[i + 1],
          weight: i + 1,
        })),
      },
    };
  }

  // star_hub
  const leaves = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
  return {
    id: 'star_hub',
    name: 'Cas limite : Étoile (Point d’Articulation Unique)',
    description: 'Le centre HUB est l’unique point d’articulation ; toutes les arêtes sont des ponts (biparti 1 vs 6).',
    defaultSource: 'L1',
    defaultTarget: 'L4',
    graph: {
      directed: false,
      nodes: [
        { id: 'HUB', label: 'HUB', x: 390, y: 185 },
        ...leaves.map((l, i) => {
          const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
          return {
            id: l,
            label: l,
            x: Math.round(390 + Math.cos(ang) * 235),
            y: Math.round(185 + Math.sin(ang) * 135),
          };
        }),
      ],
      edges: leaves.map((l, i) => ({ id: `st-${i + 1}`, from: 'HUB', to: l, weight: i + 2 })),
    },
  };
}

export type GridEdgeCaseId = 'no_path_walled' | 'bottleneck_corridor' | 'spiral_trap' | 'turn_penalty_showcase';

export function generateGridEdgeCase(
  kind: GridEdgeCaseId,
  rows: number,
  cols: number,
): { name: string; grid: ExtGridCellType[][]; start: { r: number; c: number }; goal: { r: number; c: number } } {
  const g: ExtGridCellType[][] = Array.from({ length: rows }, () => Array<ExtGridCellType>(cols).fill(0));
  const midR = Math.floor(rows / 2);

  if (kind === 'no_path_walled') {
    const wallC = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) g[r][wallC] = 1;
    return {
      name: 'Cas limite : Aucun chemin possible (mur étanche)',
      grid: g,
      start: { r: midR, c: 2 },
      goal: { r: midR, c: cols - 3 },
    };
  }

  if (kind === 'bottleneck_corridor') {
    const c1 = Math.floor(cols / 3);
    const c2 = Math.floor((2 * cols) / 3);
    for (let r = 0; r < rows; r++) {
      g[r][c1] = 1;
      g[r][c2] = 1;
    }
    g[1][c1] = 0;
    g[rows - 2][c2] = 0;
    for (let r = 2; r < rows - 2; r++) {
      g[r][Math.floor((c1 + c2) / 2)] = 2; // weighted mud inside chamber
    }
    return {
      name: 'Cas limite : Double Goulot d’Étranglement',
      grid: g,
      start: { r: midR, c: 2 },
      goal: { r: midR, c: cols - 3 },
    };
  }

  if (kind === 'spiral_trap') {
    // Classic concave U-trap that tricks Greedy BFS before escaping
    const trapC = Math.floor(cols * 0.55);
    for (let r = 2; r <= rows - 3; r++) g[r][trapC] = 1;
    for (let c = 5; c <= trapC; c++) {
      g[2][c] = 1;
      g[rows - 3][c] = 1;
    }
    return {
      name: 'Cas limite : Piège Concave (U-Trap pour Greedy)',
      grid: g,
      start: { r: midR, c: 7 },
      goal: { r: midR, c: cols - 3 },
    };
  }

  // turn_penalty_showcase:
  // - Middle 2-row zigzag tunnel: 26 steps, 12 ninety-degree turns (wins when turnPenalty = 0)
  // - Outer top straight highway (r=1): 30 steps, only 2 turns (wins cleanly when turnPenalty >= 1!)
  for (let c = 4; c < cols - 4; c++) {
    g[midR - 2][c] = 1; // ceiling above middle 2-row tunnel (r = midR - 2)
    g[midR + 1][c] = 1; // floor below middle 2-row tunnel (r = midR + 1)
  }
  // Force outer top highway to detour up to row 1 (total 30 steps, 2 turns) & block bottom shortcut
  for (let r = 2; r <= midR - 2; r++) {
    g[r][4] = 1;
    g[r][cols - 5] = 1;
  }
  for (let r = midR + 1; r < rows; r++) {
    g[r][Math.floor(cols / 2)] = 1;
  }
  // Alternating 1-cell baffles inside the 2-row tunnel (r = midR - 1 and r = midR)
  const baffleCols = [6, 9, 12, 15, 18].filter((c) => c < cols - 5);
  baffleCols.forEach((c, idx) => {
    g[idx % 2 === 0 ? midR : midR - 1][c] = 1;
  });
  return {
    name: 'Test Pénalité de Virage : Zig-Zag court (12 virages) vs Autoroute droite (2 virages)',
    grid: g,
    start: { r: midR, c: 2 },
    goal: { r: midR, c: cols - 3 },
  };
}

export type ArrayEdgeCaseId = 'all_equal' | 'empty_0' | 'single_1' | 'two_swapped' | 'sawtooth' | 'organ_pipe';

export function generateArrayEdgeCase(kind: ArrayEdgeCaseId): { name: string; array: number[] } {
  switch (kind) {
    case 'all_equal':
      return { name: 'Tous identiques (12× 42)', array: Array(12).fill(42) };
    case 'empty_0':
      return { name: 'Tableau vide (taille 0)', array: [] };
    case 'single_1':
      return { name: 'Élément unique (taille 1)', array: [42] };
    case 'two_swapped':
      return { name: 'Paire inversée (taille 2)', array: [88, 17] };
    case 'sawtooth':
      return { name: 'Dents de scie (runs alternés)', array: [10, 30, 50, 70, 12, 32, 52, 72, 14, 34, 54, 74] };
    case 'organ_pipe':
      return { name: 'Tuyau d’orgue (montée puis descente)', array: [8, 18, 32, 49, 67, 84, 95, 84, 67, 49, 32, 18, 8] };
  }
}

// ── 2. Live Invariants & Assertions Evaluator ────────────────────────────────

export interface InvariantCheck {
  id: string;
  label: string;
  ok: boolean;
  severity: 'ok' | 'warn' | 'violation';
  detail: string;
}

export function evaluateGraphInvariants(
  graph: GraphData,
  algo: AnyGraphAlgoId,
  steps: GraphTraceStep[],
  stepIdx: number,
  sourceId: string,
  targetId: string,
): InvariantCheck[] {
  const checks: InvariantCheck[] = [];
  const step = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))];
  if (!step || graph.nodes.length === 0) return checks;

  const hasNeg = graph.edges.some((e) => e.weight < 0);

  // 1. Dijkstra invariants
  if (algo === 'dijkstra' || algo === 'astar' || algo === 'bfs01') {
    checks.push({
      id: 'non_neg_weights',
      label: algo === 'bfs01' ? 'Poids binaires w ∈ {0, 1}' : 'Poids non négatifs (w ≥ 0)',
      ok: algo === 'bfs01' ? graph.edges.every((e) => e.weight === 0 || e.weight === 1) : !hasNeg,
      severity:
        algo === 'bfs01'
          ? graph.edges.every((e) => e.weight === 0 || e.weight === 1)
            ? 'ok'
            : 'violation'
          : hasNeg
          ? 'violation'
          : 'ok',
      detail:
        algo === 'bfs01'
          ? graph.edges.every((e) => e.weight === 0 || e.weight === 1)
            ? 'Toutes les arêtes ont un poids 0 ou 1.'
            : 'Poids hors {0, 1} détecté : la deque ne garantit plus la monotonie.'
          : hasNeg
          ? 'Poids négatif détecté : Dijkstra peut fixer un sommet à une distance sous-optimale !'
          : 'Toutes les arêtes vérifient w(u, v) ≥ 0.',
    });

    // Check monotonicity of fixed distances up to stepIdx
    const fixedDistances: Array<{ node: string; d: number }> = [];
    const seenFixed = new Set<string>();
    for (let i = 0; i <= Math.min(stepIdx, steps.length - 1); i++) {
      const st = steps[i];
      for (const v of st.visitedNodes) {
        if (!seenFixed.has(v)) {
          seenFixed.add(v);
          const d = st.distances[v];
          if (typeof d === 'number' && Number.isFinite(d)) {
            fixedDistances.push({ node: v, d });
          }
        }
      }
    }
    let monoOk = true;
    let monoDetail = `${fixedDistances.length} sommet(s) fixé(s) en ordre non décroissant.`;
    for (let i = 1; i < fixedDistances.length; i++) {
      if (fixedDistances[i].d < fixedDistances[i - 1].d - 1e-9) {
        monoOk = false;
        monoDetail = `Violation : ${fixedDistances[i].node} (${fixedDistances[i].d}) < ${fixedDistances[i - 1].node} (${fixedDistances[i - 1].d}).`;
        break;
      }
    }
    checks.push({
      id: 'monotonic_fix',
      label: 'Monotonie des distances fixées',
      ok: monoOk,
      severity: monoOk ? 'ok' : 'violation',
      detail: monoDetail,
    });

    // Source distance = 0
    const srcD = step.distances[sourceId];
    const srcOk = srcD === undefined || srcD === 0;
    checks.push({
      id: 'source_zero',
      label: 'Distance source d(s) = 0',
      ok: srcOk,
      severity: srcOk ? 'ok' : 'violation',
      detail: srcOk ? `d(${sourceId}) = 0 préservé.` : `d(${sourceId}) = ${srcD} ≠ 0 (cycle négatif ou altération).`,
    });
  }

  // 2. Flow invariants (Edmonds-Karp / Push-Relabel)
  if ((algo === 'edmonds_karp' || algo === 'push_relabel') && step.flowMap) {
    let capOk = true;
    let capDetail = 'Toutes les arêtes vérifient 0 ≤ f(e) ≤ c(e).';
    const inFlow: Record<string, number> = {};
    const outFlow: Record<string, number> = {};
    for (const n of graph.nodes) {
      inFlow[n.id] = 0;
      outFlow[n.id] = 0;
    }
    for (const e of graph.edges) {
      const f = step.flowMap[e.id] ?? 0;
      if (f < -1e-9 || f > e.weight + 1e-9) {
        capOk = false;
        capDetail = `Capacité violée sur ${e.from}→${e.to} : f=${f} > c=${e.weight}.`;
      }
      outFlow[e.from] = (outFlow[e.from] ?? 0) + f;
      inFlow[e.to] = (inFlow[e.to] ?? 0) + f;
    }
    checks.push({
      id: 'flow_capacity',
      label: 'Contrainte capacité 0 ≤ f(e) ≤ c(e)',
      ok: capOk,
      severity: capOk ? 'ok' : 'violation',
      detail: capDetail,
    });

    const unbalanced: string[] = [];
    for (const n of graph.nodes) {
      if (n.id === sourceId || n.id === targetId) continue;
      const diff = (inFlow[n.id] ?? 0) - (outFlow[n.id] ?? 0);
      if (Math.abs(diff) > 1e-6) {
        unbalanced.push(`${n.label}(${diff > 0 ? '+' : ''}${diff})`);
      }
    }
    const isFinalStep = stepIdx >= steps.length - 1;
    const consOk = unbalanced.length === 0;
    checks.push({
      id: 'flow_conservation',
      label: algo === 'push_relabel' && !isFinalStep ? 'Préflot (excédent e(v) ≥ 0)' : 'Conservation du flot (Σin = Σout)',
      ok: consOk || (algo === 'push_relabel' && !isFinalStep),
      severity: consOk ? 'ok' : algo === 'push_relabel' && !isFinalStep ? 'warn' : 'violation',
      detail: consOk
        ? 'Tous les sommets intermédiaires équilibrent flot entrant = flot sortant.'
        : algo === 'push_relabel' && !isFinalStep
        ? `Excédents actifs en cours de poussée : ${unbalanced.join(', ')}.`
        : `Déséquilibre de flot détecté sur : ${unbalanced.join(', ')}.`,
    });
  }

  // 3. MST / Arborescence invariants
  if (algo === 'prim' || algo === 'kruskal' || algo === 'chu_liu_edmonds') {
    const edgeCount = step.selectedEdgeIds.length;
    const maxAllowed = Math.max(0, graph.nodes.length - 1);
    const countOk = edgeCount <= maxAllowed;
    checks.push({
      id: 'mst_edge_bound',
      label: `Borne arêtes arbre (|E_T| ≤ |V|−1 = ${maxAllowed})`,
      ok: countOk,
      severity: countOk ? 'ok' : 'violation',
      detail: `${edgeCount} / ${maxAllowed} arête(s) sélectionnée(s).`,
    });
  }

  // 4. Graph Coloring invariant (Welsh-Powell)
  if (algo === 'welsh_powell' && step.sccGroups) {
    let conflict: string | null = null;
    for (const e of graph.edges) {
      const ca = step.sccGroups[e.from];
      const cb = step.sccGroups[e.to];
      if (ca !== undefined && cb !== undefined && ca === cb && e.from !== e.to) {
        conflict = `${e.from}—${e.to} (C${ca})`;
        break;
      }
    }
    checks.push({
      id: 'proper_coloring',
      label: 'Coloration propre (∀(u,v), c(u) ≠ c(v))',
      ok: conflict === null,
      severity: conflict === null ? 'ok' : 'violation',
      detail:
        conflict === null
          ? `${Object.keys(step.sccGroups).length} sommet(s) coloré(s) sans aucun conflit d’adjacence.`
          : `Conflit détecté sur l’arête ${conflict} !`,
    });
  }

  // 5. Bellman-Ford / SPFA / Floyd / Johnson negative-cycle invariant
  if (algo === 'bellman_ford' || algo === 'spfa' || algo === 'floyd_warshall' || algo === 'johnson') {
    const hasNegCycleFlag = step.phase.toLowerCase().includes('cycle négatif') || step.action.toLowerCase().includes('cycle absorbant');
    checks.push({
      id: 'no_neg_cycle',
      label: 'Absence de cycle absorbant négatif',
      ok: !hasNegCycleFlag,
      severity: hasNegCycleFlag ? 'violation' : 'ok',
      detail: hasNegCycleFlag
        ? 'Violation : un cycle de somme strictement négative rend les distances non bornées (−∞).'
        : 'Aucun cycle négatif accessible détecté à cette étape.',
    });
  }

  // Fallback general invariant so panel always gives useful live feedback
  if (checks.length === 0) {
    const visitedBoundOk = step.visitedNodes.length <= graph.nodes.length + 1;
    checks.push({
      id: 'state_consistency',
      label: 'Cohérence d’état du parcours',
      ok: visitedBoundOk,
      severity: visitedBoundOk ? 'ok' : 'violation',
      detail: `${step.visitedNodes.length} sommet(s) traités sur ${graph.nodes.length}, ${step.selectedEdgeIds.length} arête(s) retenues.`,
    });
  }

  return checks;
}

export function evaluateTreeHeapInvariants(
  mode: 'avl' | 'bst' | 'min_heap' | 'max_heap',
  treeStep: TreeTraceStep | null,
  heapStep: HeapTraceStep | null,
): InvariantCheck[] {
  const checks: InvariantCheck[] = [];

  if ((mode === 'avl' || mode === 'bst') && treeStep) {
    // 1. Strict BST In-order invariant
    const inOrder = treeStep.inorder;
    let bstOk = true;
    for (let i = 1; i < inOrder.length; i++) {
      if (inOrder[i] < inOrder[i - 1]) {
        bstOk = false;
        break;
      }
    }
    checks.push({
      id: 'bst_order',
      label: 'Ordre BST (gauche < nœud < droite)',
      ok: bstOk,
      severity: bstOk ? 'ok' : 'violation',
      detail: bstOk
        ? `Parcours infixe croissant vérifié sur ${inOrder.length} nœud(s).`
        : 'Inversion détectée dans le parcours infixe !',
    });

    // 2. AVL Balance factor invariant |bf| <= 1
    const unbalancedNodes = treeStep.nodes.filter((n) => Math.abs(n.bf) > 1);
    const balOk = unbalancedNodes.length === 0;
    checks.push({
      id: 'avl_balance',
      label: 'Équilibre AVL (|bf| ≤ 1 partout)',
      ok: balOk,
      severity: balOk ? 'ok' : mode === 'avl' ? 'warn' : 'violation',
      detail: balOk
        ? `Hauteur h = ${treeStep.height}, tous les facteurs d’équilibre ∈ {−1, 0, +1}.`
        : `Déséquilibre sur : ${unbalancedNodes.map((n) => `${n.val}(bf=${n.bf > 0 ? '+' : ''}${n.bf})`).join(', ')}.`,
    });
  }

  if ((mode === 'min_heap' || mode === 'max_heap') && heapStep) {
    const arr = heapStep.heap;
    const isMin = mode === 'min_heap';
    const violations: string[] = [];
    for (let i = 1; i < arr.length; i++) {
      const p = Math.floor((i - 1) / 2);
      if (isMin ? arr[p] > arr[i] : arr[p] < arr[i]) {
        violations.push(`[${p}]=${arr[p]} ${isMin ? '>' : '<'} [${i}]=${arr[i]}`);
      }
    }
    const heapOk = violations.length === 0;
    checks.push({
      id: 'heap_property',
      label: isMin ? 'Propriété Min-Heap (parent ≤ enfant)' : 'Propriété Max-Heap (parent ≥ enfant)',
      ok: heapOk,
      severity: heapOk ? 'ok' : 'warn',
      detail: heapOk
        ? `Invariant respecté sur les ${arr.length} élément(s) (racine = ${arr[0] ?? '∅'}).`
        : `Violation transitoire (en cours de tamisage) : ${violations.slice(0, 2).join(', ')}.`,
    });
  }

  return checks;
}

export function evaluateSortInvariants(initialArray: number[], step: SortStep | undefined): InvariantCheck[] {
  if (!step) return [];
  const checks: InvariantCheck[] = [];

  // 1. Permutation conservation (multiset equality)
  const a1 = [...initialArray].sort((a, b) => a - b);
  const a2 = [...step.array].sort((a, b) => a - b);
  const permOk = a1.length === a2.length && a1.every((v, i) => v === a2[i]);
  checks.push({
    id: 'sort_permutation',
    label: 'Conservation de la permutation',
    ok: permOk,
    severity: permOk ? 'ok' : 'violation',
    detail: permOk
      ? `Multiset intact : ${step.array.length} élément(s) exacts sans perte ni altération.`
      : 'Anomalie : les éléments courants diffèrent du tableau initial !',
  });

  // 2. Sorted zone monotonicity
  const sortedIdx = [...step.sortedIndices].sort((a, b) => a - b);
  let zoneOk = true;
  for (let i = 1; i < sortedIdx.length; i++) {
    if (sortedIdx[i] === sortedIdx[i - 1] + 1 && step.array[sortedIdx[i]] < step.array[sortedIdx[i - 1]]) {
      zoneOk = false;
      break;
    }
  }
  checks.push({
    id: 'sort_sorted_zone',
    label: 'Monotonie de la zone triée',
    ok: zoneOk,
    severity: zoneOk ? 'ok' : 'violation',
    detail: zoneOk
      ? `${sortedIdx.length} / ${step.array.length} position(s) certifiée(s) en ordre croissant.`
      : 'Ordre décroissant détecté dans la zone marquée triée !',
  });

  // 3. Global sorted check
  let isAllSorted = true;
  for (let i = 1; i < step.array.length; i++) {
    if (step.array[i] < step.array[i - 1]) {
      isAllSorted = false;
      break;
    }
  }
  checks.push({
    id: 'sort_complete',
    label: 'Tableau globalement ordonné (a[i] ≤ a[i+1])',
    ok: isAllSorted,
    severity: isAllSorted ? 'ok' : 'warn',
    detail: isAllSorted ? 'Ordre croissant vérifié de bout en bout.' : 'Tri en cours (inversions restantes).',
  });

  return checks;
}

// ── 3. Visual Recursive Call Stack Tracer ────────────────────────────────────

export interface CallStackFrame {
  id: number;
  fn: string;
  params: string;
  depth: number;
  status: 'active' | 'returning' | 'done';
  returnVal?: string;
}

export interface CallStackSnapshot {
  eventIndex: number;
  eventLabel: string;
  stack: CallStackFrame[];
  historyCount: number;
}

export interface CallStackTrace {
  algoLabel: string;
  totalCalls: number;
  maxDepth: number;
  snapshots: CallStackSnapshot[];
}

export function traceQuickSortCallStack(input: number[]): CallStackTrace {
  const arr = [...input];
  const stack: CallStackFrame[] = [];
  const snapshots: CallStackSnapshot[] = [];
  let nextId = 1;
  let totalCalls = 0;
  let maxDepth = 0;

  const snap = (label: string) => {
    if (snapshots.length < 180) {
      snapshots.push({
        eventIndex: snapshots.length,
        eventLabel: label,
        stack: stack.map((f) => ({ ...f })),
        historyCount: totalCalls,
      });
    }
  };

  const qs = (l: number, r: number, depth: number) => {
    totalCalls++;
    maxDepth = Math.max(maxDepth, depth + 1);
    const frame: CallStackFrame = {
      id: nextId++,
      fn: 'quickSort',
      params: `l=${l}, r=${r} [${arr.slice(l, r + 1).slice(0, 6).join(',')}${r - l >= 6 ? '…' : ''}]`,
      depth,
      status: 'active',
    };
    stack.push(frame);
    snap(`Appel quickSort(${l}, ${r})`);

    if (l >= r) {
      frame.status = 'returning';
      frame.returnVal = 'cas de base';
      snap(`Retour quickSort(${l}, ${r}) → base`);
      stack.pop();
      return;
    }

    const pivot = arr[r];
    let i = l;
    for (let j = l; j < r; j++) {
      if (arr[j] <= pivot) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        i++;
      }
    }
    [arr[i], arr[r]] = [arr[r], arr[i]];
    frame.returnVal = `pivot=${pivot} @ idx ${i}`;
    snap(`Partition [${l}..${r}] → pivot=${pivot} placé en ${i}`);

    qs(l, i - 1, depth + 1);
    qs(i + 1, r, depth + 1);

    frame.status = 'returning';
    frame.returnVal = `trié [${l}..${r}]`;
    snap(`Retour quickSort(${l}, ${r}) ✓`);
    stack.pop();
  };

  if (arr.length > 0) qs(0, arr.length - 1, 0);
  return { algoLabel: 'QuickSort (Diviser pour régner)', totalCalls, maxDepth, snapshots };
}

export function traceMergeSortCallStack(input: number[]): CallStackTrace {
  const arr = [...input];
  const stack: CallStackFrame[] = [];
  const snapshots: CallStackSnapshot[] = [];
  let nextId = 1;
  let totalCalls = 0;
  let maxDepth = 0;

  const snap = (label: string) => {
    if (snapshots.length < 180) {
      snapshots.push({
        eventIndex: snapshots.length,
        eventLabel: label,
        stack: stack.map((f) => ({ ...f })),
        historyCount: totalCalls,
      });
    }
  };

  const ms = (l: number, r: number, depth: number) => {
    totalCalls++;
    maxDepth = Math.max(maxDepth, depth + 1);
    const frame: CallStackFrame = {
      id: nextId++,
      fn: 'mergeSort',
      params: `l=${l}, r=${r} (n=${r - l + 1})`,
      depth,
      status: 'active',
    };
    stack.push(frame);
    snap(`Appel mergeSort(${l}, ${r})`);

    if (l >= r) {
      frame.status = 'returning';
      frame.returnVal = `[${arr[l]}]`;
      snap(`Retour feuille [${arr[l]}]`);
      stack.pop();
      return;
    }
    const mid = Math.floor((l + r) / 2);
    ms(l, mid, depth + 1);
    ms(mid + 1, r, depth + 1);

    const merged: number[] = [];
    let i = l;
    let j = mid + 1;
    while (i <= mid && j <= r) merged.push(arr[i] <= arr[j] ? arr[i++] : arr[j++]);
    while (i <= mid) merged.push(arr[i++]);
    while (j <= r) merged.push(arr[j++]);
    for (let k = 0; k < merged.length; k++) arr[l + k] = merged[k];

    frame.status = 'returning';
    frame.returnVal = `[${merged.slice(0, 5).join(',')}${merged.length > 5 ? '…' : ''}]`;
    snap(`Fusion [${l}..${r}] → ${frame.returnVal}`);
    stack.pop();
  };

  if (arr.length > 0) ms(0, arr.length - 1, 0);
  return { algoLabel: 'MergeSort (Fusion récursive)', totalCalls, maxDepth, snapshots };
}

export function traceGraphRecursiveCallStack(
  graph: GraphData,
  algo: 'dfs' | 'tarjan_scc' | 'hamiltonian',
  sourceId: string,
): CallStackTrace {
  const labelOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const nodeIds = graph.nodes.map((n) => n.id);
  const src = nodeIds.includes(sourceId) ? sourceId : nodeIds[0] ?? '';

  const adj = new Map<string, string[]>();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of graph.edges) {
    adj.get(e.from)?.push(e.to);
    if (!isEdgeDirected(e, graph.directed)) adj.get(e.to)?.push(e.from);
  }

  const stack: CallStackFrame[] = [];
  const snapshots: CallStackSnapshot[] = [];
  let nextId = 1;
  let totalCalls = 0;
  let maxDepth = 0;

  const snap = (label: string) => {
    if (snapshots.length < 180) {
      snapshots.push({
        eventIndex: snapshots.length,
        eventLabel: label,
        stack: stack.map((f) => ({ ...f })),
        historyCount: totalCalls,
      });
    }
  };

  if (algo === 'dfs' && src) {
    const vis = new Set<string>();
    const dfs = (u: string, depth: number) => {
      totalCalls++;
      maxDepth = Math.max(maxDepth, depth + 1);
      vis.add(u);
      const frame: CallStackFrame = {
        id: nextId++,
        fn: 'dfs',
        params: `u=${labelOf(u)}`,
        depth,
        status: 'active',
      };
      stack.push(frame);
      snap(`Entrée dfs(${labelOf(u)})`);
      let children = 0;
      for (const v of adj.get(u) ?? []) {
        if (!vis.has(v)) {
          children++;
          dfs(v, depth + 1);
        }
      }
      frame.status = 'returning';
      frame.returnVal = `${children} branche(s) explorée(s)`;
      snap(`Retour dfs(${labelOf(u)})`);
      stack.pop();
    };
    dfs(src, 0);
    return { algoLabel: 'DFS (Pile d’appels récursive)', totalCalls, maxDepth, snapshots };
  }

  if (algo === 'tarjan_scc') {
    let timer = 0;
    const disc: Record<string, number> = {};
    const low: Record<string, number> = {};
    const onSt = new Set<string>();
    const tStack: string[] = [];

    const sc = (u: string, depth: number) => {
      totalCalls++;
      maxDepth = Math.max(maxDepth, depth + 1);
      disc[u] = low[u] = timer++;
      tStack.push(u);
      onSt.add(u);
      const frame: CallStackFrame = {
        id: nextId++,
        fn: 'strongConnect',
        params: `u=${labelOf(u)}, disc=${disc[u]}`,
        depth,
        status: 'active',
      };
      stack.push(frame);
      snap(`Appel strongConnect(${labelOf(u)})`);

      for (const v of adj.get(u) ?? []) {
        if (disc[v] === undefined) {
          sc(v, depth + 1);
          low[u] = Math.min(low[u], low[v]);
        } else if (onSt.has(v)) {
          low[u] = Math.min(low[u], disc[v]);
        }
      }

      if (low[u] === disc[u]) {
        const comp: string[] = [];
        while (tStack.length > 0) {
          const w = tStack.pop()!;
          onSt.delete(w);
          comp.push(labelOf(w));
          if (w === u) break;
        }
        frame.returnVal = `SCC {${comp.join(',')}} (low=${low[u]})`;
      } else {
        frame.returnVal = `low=${low[u]}`;
      }
      frame.status = 'returning';
      snap(`Retour strongConnect(${labelOf(u)}) → ${frame.returnVal}`);
      stack.pop();
    };

    for (const id of nodeIds) {
      if (disc[id] === undefined) sc(id, 0);
    }
    return { algoLabel: 'Tarjan SCC (Récursion DFS)', totalCalls, maxDepth, snapshots };
  }

  // hamiltonian backtracking
  if (src) {
    const vis = new Set<string>([src]);
    const path = [src];
    let budget = 0;
    const bt = (u: string, depth: number): boolean => {
      budget++;
      if (budget > 220) return false;
      totalCalls++;
      maxDepth = Math.max(maxDepth, depth + 1);
      const frame: CallStackFrame = {
        id: nextId++,
        fn: 'backtrack',
        params: `u=${labelOf(u)}, len=${path.length}/${nodeIds.length}`,
        depth,
        status: 'active',
      };
      stack.push(frame);
      snap(`Essai backtrack(${labelOf(u)}) [${path.length}/${nodeIds.length}]`);

      if (path.length === nodeIds.length) {
        frame.status = 'returning';
        frame.returnVal = 'TROUVÉ ✓';
        snap(`Solution trouvée en ${labelOf(u)} ✓`);
        stack.pop();
        return true;
      }

      for (const v of adj.get(u) ?? []) {
        if (vis.has(v)) continue;
        vis.add(v);
        path.push(v);
        if (bt(v, depth + 1)) {
          frame.status = 'returning';
          frame.returnVal = 'true ✓';
          snap(`Remontée succès depuis ${labelOf(u)}`);
          stack.pop();
          return true;
        }
        vis.delete(v);
        path.pop();
      }
      frame.status = 'returning';
      frame.returnVal = 'false (retour arrière)';
      snap(`Échec / élagage sur ${labelOf(u)}`);
      stack.pop();
      return false;
    };
    bt(src, 0);
  }
  return { algoLabel: 'Backtracking Hamiltonien', totalCalls, maxDepth, snapshots };
}

export function traceKnapsackCallStack(
  items: Array<{ name: string; weight: number; value: number }>,
  capacity: number,
): CallStackTrace {
  const memo = new Map<string, number>();
  const stack: CallStackFrame[] = [];
  const snapshots: CallStackSnapshot[] = [];
  let nextId = 1;
  let totalCalls = 0;
  let maxDepth = 0;

  const snap = (label: string) => {
    if (snapshots.length < 160) {
      snapshots.push({
        eventIndex: snapshots.length,
        eventLabel: label,
        stack: stack.map((f) => ({ ...f })),
        historyCount: totalCalls,
      });
    }
  };

  const solve = (i: number, cap: number, depth: number): number => {
    totalCalls++;
    maxDepth = Math.max(maxDepth, depth + 1);
    const key = `${i}:${cap}`;
    const frame: CallStackFrame = {
      id: nextId++,
      fn: 'knap',
      params: `i=${i}, cap=${cap}`,
      depth,
      status: 'active',
    };
    stack.push(frame);
    snap(`Appel knap(i=${i}, cap=${cap})`);

    if (i === 0 || cap === 0) {
      frame.status = 'returning';
      frame.returnVal = '0 (base)';
      snap(`Base → 0`);
      stack.pop();
      return 0;
    }
    if (memo.has(key)) {
      const cached = memo.get(key)!;
      frame.status = 'returning';
      frame.returnVal = `${cached} (mémo)`;
      snap(`Cache hit knap(${i},${cap}) = ${cached}`);
      stack.pop();
      return cached;
    }

    const it = items[i - 1];
    let best = solve(i - 1, cap, depth + 1);
    if (it.weight <= cap) {
      best = Math.max(best, it.value + solve(i - 1, cap - it.weight, depth + 1));
    }
    memo.set(key, best);
    frame.status = 'returning';
    frame.returnVal = `${best}`;
    snap(`Retour knap(${i}, ${cap}) = ${best}`);
    stack.pop();
    return best;
  };

  solve(Math.min(items.length, 6), Math.min(capacity, 12), 0);
  return { algoLabel: 'Sac à dos 0/1 (Récursion mémoïsée)', totalCalls, maxDepth, snapshots };
}

// ── 4. Standalone Export Helpers (Clean SVG, Runnable Scripts, Multi-Scenario JSON) ──

export function serializeSvgElement(svgEl: SVGSVGElement, title = 'Cryptinel Algo Export'): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  const vb = clone.getAttribute('viewBox') ?? '0 0 780 370';
  const parts = vb.split(/\s+/).map(Number);
  const w = parts[2] || 780;
  const h = parts[3] || 370;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));

  // Inject solid dark canvas background & crisp font styling so exported SVG renders identically standalone
  const doc = svgEl.ownerDocument;
  const style = doc.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }`;
  const bg = doc.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', String(parts[0] || 0));
  bg.setAttribute('y', String(parts[1] || 0));
  bg.setAttribute('width', String(w));
  bg.setAttribute('height', String(h));
  bg.setAttribute('fill', '#0a0c12');
  const titleEl = doc.createElementNS('http://www.w3.org/2000/svg', 'title');
  titleEl.textContent = title;

  clone.insertBefore(bg, clone.firstChild);
  clone.insertBefore(style, clone.firstChild);
  clone.insertBefore(titleEl, clone.firstChild);

  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function generateStandaloneGraphScript(
  graph: GraphData,
  algo: string,
  sourceId: string,
  targetId: string,
  lang: 'python' | 'node',
): string {
  const labelOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const nodesArr = graph.nodes.map((n) => n.label);
  const edgesArr = graph.edges.map((e) => ({
    u: labelOf(e.from),
    v: labelOf(e.to),
    w: e.weight,
    directed: isEdgeDirected(e, graph.directed),
  }));
  const srcLabel = labelOf(sourceId);
  const dstLabel = labelOf(targetId);

  if (lang === 'python') {
    return `#!/usr/bin/env python3
"""
Script autonome généré par Cryptinel Studio — Labo Algorithmes
Algorithme : ${algo} | Source : ${srcLabel} | Cible : ${dstLabel}
Exécution : python3 repro_graph.py
"""
import heapq
from collections import defaultdict

NODES = ${JSON.stringify(nodesArr)}
EDGES = ${JSON.stringify(edgesArr, null, 2)}
SOURCE = ${JSON.stringify(srcLabel)}
TARGET = ${JSON.stringify(dstLabel)}

def build_adj():
    adj = defaultdict(list)
    for e in EDGES:
        adj[e["u"]].append((e["v"], e["w"]))
        if not e["directed"]:
            adj[e["v"]].append((e["u"], e["w"]))
    return adj

def dijkstra(adj, src, dst):
    dist = {n: float("inf") for n in NODES}
    pred = {n: None for n in NODES}
    dist[src] = 0
    pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                pred[v] = u
                heapq.heappush(pq, (dist[v], v))
    path = []
    cur = dst
    while cur is not None:
        path.append(cur)
        cur = pred[cur]
    path.reverse()
    return dist[dst], (path if path and path[0] == src else [])

def bellman_ford(src, dst):
    dist = {n: float("inf") for n in NODES}
    pred = {n: None for n in NODES}
    dist[src] = 0
    dir_edges = []
    for e in EDGES:
        dir_edges.append((e["u"], e["v"], e["w"]))
        if not e["directed"]:
            dir_edges.append((e["v"], e["u"], e["w"]))
    for _ in range(len(NODES) - 1):
        changed = False
        for u, v, w in dir_edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                pred[v] = u
                changed = True
        if not changed:
            break
    neg_cycle = any(dist[u] + w < dist[v] for u, v, w in dir_edges)
    return dist[dst], neg_cycle

if __name__ == "__main__":
    adj = build_adj()
    has_neg = any(e["w"] < 0 for e in EDGES)
    if has_neg:
        cost, neg = bellman_ford(SOURCE, TARGET)
        print(f"Bellman-Ford {SOURCE} -> {TARGET} | coût = {cost} | cycle négatif = {neg}")
    else:
        cost, path = dijkstra(adj, SOURCE, TARGET)
        print(f"Dijkstra {SOURCE} -> {TARGET} | coût = {cost} | chemin = {' -> '.join(path)}")
`;
  }

  return `#!/usr/bin/env node
/**
 * Script autonome généré par Cryptinel Studio — Labo Algorithmes
 * Algorithme : ${algo} | Source : ${srcLabel} | Cible : ${dstLabel}
 * Exécution : node repro_graph.mjs
 */
const NODES = ${JSON.stringify(nodesArr)};
const EDGES = ${JSON.stringify(edgesArr, null, 2)};
const SOURCE = ${JSON.stringify(srcLabel)};
const TARGET = ${JSON.stringify(dstLabel)};

function runShortestPath() {
  const dist = Object.fromEntries(NODES.map((n) => [n, Infinity]));
  const pred = Object.fromEntries(NODES.map((n) => [n, null]));
  dist[SOURCE] = 0;

  const dirEdges = [];
  for (const e of EDGES) {
    dirEdges.push([e.u, e.v, e.w]);
    if (!e.directed) dirEdges.push([e.v, e.u, e.w]);
  }

  for (let i = 0; i < NODES.length - 1; i++) {
    let changed = false;
    for (const [u, v, w] of dirEdges) {
      if (Number.isFinite(dist[u]) && dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        pred[v] = u;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const negCycle = dirEdges.some(([u, v, w]) => Number.isFinite(dist[u]) && dist[u] + w < dist[v]);
  const path = [];
  if (!negCycle && Number.isFinite(dist[TARGET])) {
    let cur = TARGET;
    while (cur !== null) {
      path.unshift(cur);
      cur = pred[cur];
    }
  }
  console.log({ algo: ${JSON.stringify(algo)}, source: SOURCE, target: TARGET, cost: dist[TARGET], negCycle, path });
}

runShortestPath();
`;
}

export function generateStandaloneSortScript(
  array: number[],
  algo: string,
  lang: 'python' | 'node',
): string {
  if (lang === 'python') {
    return `#!/usr/bin/env python3
"""
Script de tri autonome généré par Cryptinel Studio (${algo})
Exécution : python3 repro_sort.py
"""
DATA = ${JSON.stringify(array)}

def quick_sort(a):
    if len(a) <= 1:
        return a
    p = a[len(a) // 2]
    return quick_sort([x for x in a if x < p]) + [x for x in a if x == p] + quick_sort([x for x in a if x > p])

if __name__ == "__main__":
    res = quick_sort(DATA)
    assert res == sorted(DATA)
    print(f"Algo: ${algo} | n={len(DATA)} | résultat = {res}")
`;
  }

  return `#!/usr/bin/env node
/**
 * Script de tri autonome généré par Cryptinel Studio (${algo})
 * Exécution : node repro_sort.mjs
 */
const DATA = ${JSON.stringify(array)};
const sorted = [...DATA].sort((a, b) => a - b);
console.log({ algo: ${JSON.stringify(algo)}, n: DATA.length, input: DATA, sorted });
`;
}

export function generateMultiScenarioTestDataset(opts: {
  activeGraph?: GraphData;
  activeArray?: number[];
}): string {
  const graphEdgeCases = GRAPH_EDGE_CASES.map((meta) => {
    const g = generateGraphEdgeCase(meta.id);
    return {
      scenarioId: `graph_${meta.id}`,
      category: 'graph',
      name: g.name,
      description: g.description,
      source: g.defaultSource,
      target: g.defaultTarget,
      graph: g.graph,
    };
  });

  const arrayEdgeCases: ArrayEdgeCaseId[] = ['all_equal', 'empty_0', 'single_1', 'two_swapped', 'sawtooth', 'organ_pipe'];
  const arrayScenarios = arrayEdgeCases.map((id) => {
    const a = generateArrayEdgeCase(id);
    return {
      scenarioId: `array_${id}`,
      category: 'sorting',
      name: a.name,
      input: a.array,
      expectedSorted: [...a.array].sort((x, y) => x - y),
    };
  });

  const payload = {
    schema: 'cryptinel.algo.multi-scenario.v1',
    generatedAt: new Date().toISOString(),
    activeCase: {
      graph: opts.activeGraph ?? null,
      array: opts.activeArray ?? null,
    },
    scenarios: [...graphEdgeCases, ...arrayScenarios],
  };
  return JSON.stringify(payload, null, 2);
}

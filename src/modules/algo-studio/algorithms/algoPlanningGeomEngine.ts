import type { CallStackFrame } from './algoDebugEngine.ts';
import type { GridCoord } from './algoGridAndSortEngine.ts';
import type { ExtGridCellType } from './algoGridAdvancedEngine.ts';

// ── 1. MINIMAX + ALPHA-BETA PRUNING ──────────────────────────────────────────

export interface GameTreeNode {
  id: string;
  label: string;
  depth: number;
  kind: 'MAX' | 'MIN' | 'LEAF';
  x: number;
  y: number;
  parentId: string | null;
  children: string[];
  leafValue?: number;
}

export interface MinimaxStep {
  index: number;
  phase: string;
  action: string;
  detail: string;
  activeNodeId: string;
  values: Record<string, number>;
  alphas: Record<string, number>;
  betas: Record<string, number>;
  visitedNodeIds: string[];
  prunedNodeIds: string[];
  prunedEdgeIds: string[];
  callStack: CallStackFrame[];
}

export interface MinimaxResult {
  nodes: GameTreeNode[];
  edges: Array<{ id: string; from: string; to: string }>;
  steps: MinimaxStep[];
  optimalValue: number;
  pureMinimaxValue: number;
  principalVariation: string[];
  nodesVisitedAlphaBeta: number;
  nodesVisitedPureMinimax: number;
  prunedNodeIds: string[];
  prunedCount: number;
}

export const MINIMAX_PRESETS: Array<{ id: string; name: string; leaves: number[] }> = [
  { id: 'classic_prune', name: 'Élagage classique (α & β)', leaves: [3, 5, 6, 9, 1, 2, 0, -1] },
  { id: 'max_prune', name: 'Ordre optimal (Coupes max)', leaves: [8, 7, 3, 9, 4, 2, 5, 1] },
  { id: 'zero_prune', name: 'Pire ordre (0 coupe)', leaves: [1, 2, 3, 4, 5, 6, 7, 8] },
  { id: 'tactical', name: 'Piège tactique (±10)', leaves: [-4, 10, 6, -8, 7, 3, 9, -2] },
];

function buildBinaryGameTree(leavesInput: number[]): {
  nodes: GameTreeNode[];
  edges: Array<{ id: string; from: string; to: string }>;
} {
  const leaves = Array.from({ length: 8 }, (_, i) => (Number.isFinite(leavesInput[i]) ? leavesInput[i] : 0));
  const nodes: GameTreeNode[] = [
    // Depth 0 (MAX)
    { id: 'R', label: 'MAX₀', depth: 0, kind: 'MAX', x: 390, y: 42, parentId: null, children: ['M1', 'M2'] },
    // Depth 1 (MIN)
    { id: 'M1', label: 'MIN₁', depth: 1, kind: 'MIN', x: 205, y: 128, parentId: 'R', children: ['X1', 'X2'] },
    { id: 'M2', label: 'MIN₂', depth: 1, kind: 'MIN', x: 575, y: 128, parentId: 'R', children: ['X3', 'X4'] },
    // Depth 2 (MAX)
    { id: 'X1', label: 'MAX₁', depth: 2, kind: 'MAX', x: 112, y: 222, parentId: 'M1', children: ['L0', 'L1'] },
    { id: 'X2', label: 'MAX₂', depth: 2, kind: 'MAX', x: 298, y: 222, parentId: 'M1', children: ['L2', 'L3'] },
    { id: 'X3', label: 'MAX₃', depth: 2, kind: 'MAX', x: 482, y: 222, parentId: 'M2', children: ['L4', 'L5'] },
    { id: 'X4', label: 'MAX₄', depth: 2, kind: 'MAX', x: 668, y: 222, parentId: 'M2', children: ['L6', 'L7'] },
    // Depth 3 (Leaves)
    ...leaves.map((val, i) => ({
      id: `L${i}`,
      label: `F${i + 1}`,
      depth: 3,
      kind: 'LEAF' as const,
      x: 65 + i * 93,
      y: 320,
      parentId: `X${Math.floor(i / 2) + 1}`,
      children: [],
      leafValue: val,
    })),
  ];

  const edges: Array<{ id: string; from: string; to: string }> = [];
  for (const n of nodes) {
    for (const c of n.children) {
      edges.push({ id: `${n.id}-${c}`, from: n.id, to: c });
    }
  }
  return { nodes, edges };
}

export function runMinimaxAlphaBeta(leavesInput: number[], enablePruning = true): MinimaxResult {
  const { nodes, edges } = buildBinaryGameTree(leavesInput);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Pure Minimax reference value (guaranteed equal to Alpha-Beta!)
  const pureEval = (id: string): number => {
    const n = nodeMap.get(id)!;
    if (n.kind === 'LEAF') return n.leafValue ?? 0;
    const childVals = n.children.map(pureEval);
    return n.kind === 'MAX' ? Math.max(...childVals) : Math.min(...childVals);
  };
  const pureMinimaxValue = pureEval('R');

  const values: Record<string, number> = {};
  const alphas: Record<string, number> = {};
  const betas: Record<string, number> = {};
  const visited = new Set<string>();
  const prunedNodes = new Set<string>();
  const prunedEdges = new Set<string>();
  const bestChild: Record<string, string> = {};
  const callStack: CallStackFrame[] = [];
  const steps: MinimaxStep[] = [];
  let frameSeq = 1;

  const fmtBound = (v: number) => (v === Infinity ? '+∞' : v === -Infinity ? '−∞' : String(v));

  const markSubtreePruned = (id: string, parentId: string) => {
    prunedNodes.add(id);
    prunedEdges.add(`${parentId}-${id}`);
    const n = nodeMap.get(id);
    if (!n) return;
    for (const c of n.children) markSubtreePruned(c, id);
  };

  const snap = (phase: string, action: string, detail: string, activeNodeId: string) => {
    steps.push({
      index: steps.length,
      phase,
      action,
      detail,
      activeNodeId,
      values: { ...values },
      alphas: { ...alphas },
      betas: { ...betas },
      visitedNodeIds: Array.from(visited),
      prunedNodeIds: Array.from(prunedNodes),
      prunedEdgeIds: Array.from(prunedEdges),
      callStack: callStack.map((f) => ({ ...f })),
    });
  };

  const ab = (id: string, alpha: number, beta: number, depth: number): number => {
    const n = nodeMap.get(id)!;
    visited.add(id);
    alphas[id] = alpha;
    betas[id] = beta;

    const frame: CallStackFrame = {
      id: frameSeq++,
      fn: n.kind === 'LEAF' ? 'evalLeaf' : `alphaBeta(${n.kind})`,
      params: `${n.label}, α=${fmtBound(alpha)}, β=${fmtBound(beta)}`,
      depth,
      status: 'active',
    };
    callStack.push(frame);

    if (n.kind === 'LEAF') {
      const val = n.leafValue ?? 0;
      values[id] = val;
      frame.status = 'returning';
      frame.returnVal = `${val}`;
      snap('Feuille', `Évaluation ${n.label} = ${val}`, `Feuille atteinte : score statique ${val}.`, id);
      callStack.pop();
      return val;
    }

    snap(
      `Descente ${n.kind}`,
      `Entrée ${n.label} [α=${fmtBound(alpha)}, β=${fmtBound(beta)}]`,
      `Exploration du nœud ${n.kind} ${n.label} avec fenêtre [${fmtBound(alpha)}, ${fmtBound(beta)}].`,
      id,
    );

    if (n.kind === 'MAX') {
      let best = -Infinity;
      for (let i = 0; i < n.children.length; i++) {
        const cId = n.children[i];
        const v = ab(cId, alpha, beta, depth + 1);
        if (v > best) {
          best = v;
          bestChild[id] = cId;
        }
        values[id] = best;
        alpha = Math.max(alpha, best);
        alphas[id] = alpha;
        snap(
          'MAJ MAX',
          `${n.label} ← max = ${best}, α = ${fmtBound(alpha)}`,
          `Retour de ${nodeMap.get(cId)!.label} (${v}) : valeur provisoire ${best}, borne α mise à jour à ${fmtBound(alpha)}.`,
          id,
        );
        if (enablePruning && alpha >= beta && i + 1 < n.children.length) {
          for (let j = i + 1; j < n.children.length; j++) {
            markSubtreePruned(n.children[j], id);
          }
          snap(
            'Élagage β !',
            `Coupe β sur ${n.label} (α=${fmtBound(alpha)} ≥ β=${fmtBound(beta)})`,
            `MIN parent dispose déjà d’une option ≤ ${fmtBound(beta)} : sous-arbre restant élagué !`,
            id,
          );
          break;
        }
      }
      frame.status = 'returning';
      frame.returnVal = `${best}`;
      callStack.pop();
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < n.children.length; i++) {
        const cId = n.children[i];
        const v = ab(cId, alpha, beta, depth + 1);
        if (v < best) {
          best = v;
          bestChild[id] = cId;
        }
        values[id] = best;
        beta = Math.min(beta, best);
        betas[id] = beta;
        snap(
          'MAJ MIN',
          `${n.label} ← min = ${best}, β = ${fmtBound(beta)}`,
          `Retour de ${nodeMap.get(cId)!.label} (${v}) : valeur provisoire ${best}, borne β mise à jour à ${fmtBound(beta)}.`,
          id,
        );
        if (enablePruning && beta <= alpha && i + 1 < n.children.length) {
          for (let j = i + 1; j < n.children.length; j++) {
            markSubtreePruned(n.children[j], id);
          }
          snap(
            'Élagage α !',
            `Coupe α sur ${n.label} (β=${fmtBound(beta)} ≤ α=${fmtBound(alpha)})`,
            `MAX parent dispose déjà d’une option ≥ ${fmtBound(alpha)} : sous-arbre restant élagué !`,
            id,
          );
          break;
        }
      }
      frame.status = 'returning';
      frame.returnVal = `${best}`;
      callStack.pop();
      return best;
    }
  };

  const optimalValue = ab('R', -Infinity, Infinity, 0);

  // Reconstruct principal variation (optimal strategy line)
  const principalVariation: string[] = ['R'];
  let cur: string | undefined = bestChild['R'];
  while (cur) {
    principalVariation.push(cur);
    cur = bestChild[cur];
  }

  snap(
    'Résultat final',
    `Score optimal = ${optimalValue} (${prunedNodes.size} nœud(s) élagués)`,
    `Variante principale : ${principalVariation.map((id) => nodeMap.get(id)!.label).join(' → ')} · Nœuds évalués : ${visited.size} / ${nodes.length}.`,
    'R',
  );

  return {
    nodes,
    edges,
    steps,
    optimalValue,
    pureMinimaxValue,
    principalVariation,
    nodesVisitedAlphaBeta: visited.size,
    nodesVisitedPureMinimax: nodes.length,
    prunedNodeIds: Array.from(prunedNodes),
    prunedCount: prunedNodes.size,
  };
}

// ── 2. BEAM SEARCH (WIDTH k) ─────────────────────────────────────────────────

export interface BeamNode {
  id: string;
  label: string;
  layer: number;
  h: number;
  x: number;
  y: number;
}

export interface BeamEdge {
  id: string;
  from: string;
  to: string;
  cost: number;
}

export interface BeamStep {
  index: number;
  layer: number;
  action: string;
  detail: string;
  retainedIds: string[];
  prunedIds: string[];
  visitedIds: string[];
  candidates: Array<{ nodeId: string; g: number; h: number; f: number; kept: boolean; path: string[] }>;
  activeEdgeIds: string[];
}

export interface BeamSearchResult {
  nodes: BeamNode[];
  edges: BeamEdge[];
  beamWidth: number;
  steps: BeamStep[];
  foundPath: string[];
  foundCost: number | null;
  optimalPath: string[];
  optimalCost: number;
  isOptimal: boolean;
}

export const BEAM_GRAPH_DATA: { nodes: BeamNode[]; edges: BeamEdge[] } = {
  // Deceptive heuristic trap: k=1 follows A1 (low h=3) into expensive bridge (cost 14);
  // k>=2 keeps A2 (slightly higher h=5) which unlocks cheap express corridor (total cost 10)!
  nodes: [
    { id: 'S', label: 'Start', layer: 0, h: 9, x: 75, y: 185 },
    { id: 'A1', label: 'A1', layer: 1, h: 3, x: 225, y: 75 },
    { id: 'A2', label: 'A2', layer: 1, h: 5, x: 225, y: 185 },
    { id: 'A3', label: 'A3', layer: 1, h: 6, x: 225, y: 295 },
    { id: 'B1', label: 'B1', layer: 2, h: 5, x: 390, y: 55 },
    { id: 'B2', label: 'B2', layer: 2, h: 4, x: 390, y: 145 },
    { id: 'B3', label: 'B3', layer: 2, h: 3, x: 390, y: 235 },
    { id: 'B4', label: 'B4', layer: 2, h: 7, x: 390, y: 315 },
    { id: 'C1', label: 'C1', layer: 3, h: 4, x: 555, y: 80 },
    { id: 'C2', label: 'C2', layer: 3, h: 2, x: 555, y: 185 },
    { id: 'C3', label: 'C3', layer: 3, h: 3, x: 555, y: 290 },
    { id: 'G', label: 'Goal', layer: 4, h: 0, x: 705, y: 185 },
  ],
  edges: [
    { id: 'be1', from: 'S', to: 'A1', cost: 2 },
    { id: 'be2', from: 'S', to: 'A2', cost: 3 },
    { id: 'be3', from: 'S', to: 'A3', cost: 4 },
    { id: 'be4', from: 'A1', to: 'B1', cost: 6 },
    { id: 'be5', from: 'A1', to: 'B2', cost: 7 },
    { id: 'be6', from: 'A2', to: 'B2', cost: 4 },
    { id: 'be7', from: 'A2', to: 'B3', cost: 2 },
    { id: 'be8', from: 'A3', to: 'B3', cost: 3 },
    { id: 'be9', from: 'A3', to: 'B4', cost: 2 },
    { id: 'be10', from: 'B1', to: 'C1', cost: 4 },
    { id: 'be11', from: 'B2', to: 'C1', cost: 5 },
    { id: 'be12', from: 'B2', to: 'C2', cost: 4 },
    { id: 'be13', from: 'B3', to: 'C2', cost: 2 },
    { id: 'be14', from: 'B3', to: 'C3', cost: 5 },
    { id: 'be15', from: 'B4', to: 'C3', cost: 3 },
    { id: 'be16', from: 'C1', to: 'G', cost: 3 },
    { id: 'be17', from: 'C2', to: 'G', cost: 2 },
    { id: 'be18', from: 'C3', to: 'G', cost: 3 },
  ],
};

export function runBeamSearch(beamWidth: number): BeamSearchResult {
  const k = Math.max(1, Math.min(5, Math.round(beamWidth)));
  const { nodes, edges } = BEAM_GRAPH_DATA;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, BeamEdge[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of edges) adj.get(e.from)!.push(e);

  // Exact optimal shortest path via DP over DAG layers for comparison
  const optDist: Record<string, number> = Object.fromEntries(nodes.map((n) => [n.id, Infinity]));
  const optPred: Record<string, string | null> = Object.fromEntries(nodes.map((n) => [n.id, null]));
  optDist['S'] = 0;
  for (const n of nodes) {
    if (!Number.isFinite(optDist[n.id])) continue;
    for (const e of adj.get(n.id) ?? []) {
      if (optDist[n.id] + e.cost < optDist[e.to]) {
        optDist[e.to] = optDist[n.id] + e.cost;
        optPred[e.to] = n.id;
      }
    }
  }
  const optimalPath: string[] = [];
  let oc: string | null = 'G';
  while (oc) {
    optimalPath.unshift(oc);
    oc = optPred[oc];
  }
  const optimalCost = optDist['G'];

  // Run Beam Search layer by layer
  let beam: Array<{ nodeId: string; g: number; f: number; path: string[] }> = [
    { nodeId: 'S', g: 0, f: nodeMap.get('S')!.h, path: ['S'] },
  ];
  const visited = new Set<string>(['S']);
  const allPruned = new Set<string>();
  const steps: BeamStep[] = [
    {
      index: 0,
      layer: 0,
      action: `Initialisation Faisceau (k = ${k})`,
      detail: `Faisceau initial = {Start (f = g(0) + h(9) = 9)}. À chaque niveau, seuls les ${k} meilleurs candidats sont conservés.`,
      retainedIds: ['S'],
      prunedIds: [],
      visitedIds: ['S'],
      candidates: [{ nodeId: 'S', g: 0, h: 9, f: 9, kept: true, path: ['S'] }],
      activeEdgeIds: [],
    },
  ];

  for (let layer = 1; layer <= 4; layer++) {
    const rawCands = new Map<string, { nodeId: string; g: number; h: number; f: number; path: string[]; edgeId: string }>();
    const expandedEdges: string[] = [];
    for (const item of beam) {
      for (const e of adj.get(item.nodeId) ?? []) {
        expandedEdges.push(e.id);
        const target = nodeMap.get(e.to)!;
        const g = item.g + e.cost;
        const f = g + target.h;
        const prev = rawCands.get(e.to);
        if (!prev || f < prev.f || (f === prev.f && g < prev.g)) {
          rawCands.set(e.to, { nodeId: e.to, g, h: target.h, f, path: [...item.path, e.to], edgeId: e.id });
        }
      }
    }

    const sorted = Array.from(rawCands.values()).sort((a, b) => a.f - b.f || a.g - b.g);
    const kept = sorted.slice(0, k);
    const dropped = sorted.slice(k);
    for (const x of kept) visited.add(x.nodeId);
    for (const x of dropped) allPruned.add(x.nodeId);

    beam = kept.map((x) => ({ nodeId: x.nodeId, g: x.g, f: x.f, path: x.path }));

    steps.push({
      index: steps.length,
      layer,
      action: `Niveau ${layer} : Top-${k} retenus → [${kept.map((x) => `${x.nodeId}(f=${x.f})`).join(', ')}]`,
      detail:
        dropped.length > 0
          ? `Candidats élagués (hors faisceau k=${k}) : ${dropped.map((x) => `${x.nodeId}(f=${x.f})`).join(', ')}.`
          : `Tous les candidats (${kept.length}) tiennent dans le faisceau k=${k}.`,
      retainedIds: kept.map((x) => x.nodeId),
      prunedIds: Array.from(allPruned),
      visitedIds: Array.from(visited),
      candidates: sorted.map((x, idx) => ({
        nodeId: x.nodeId,
        g: x.g,
        h: x.h,
        f: x.f,
        kept: idx < k,
        path: x.path,
      })),
      activeEdgeIds: expandedEdges,
    });
  }

  const goalEntry = beam.find((b) => b.nodeId === 'G');
  const foundPath = goalEntry?.path ?? [];
  const foundCost = goalEntry ? goalEntry.g : null;

  return {
    nodes,
    edges,
    beamWidth: k,
    steps,
    foundPath,
    foundCost,
    optimalPath,
    optimalCost,
    isOptimal: foundCost === optimalCost,
  };
}

// ── 3. PERT / CPM & RESOURCE-CONSTRAINED SCHEDULING (m MACHINES) ─────────────

export interface ScheduleTaskInput {
  id: string;
  name: string;
  duration: number;
  deps: string[];
  resources: number;
}

export interface ComputedTaskSchedule {
  id: string;
  name: string;
  duration: number;
  deps: string[];
  resources: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  totalFloat: number;
  isCritical: boolean;
  // Resource-constrained Gantt placement
  rcStart: number;
  rcEnd: number;
  lane: number;
}

export interface ResourceScheduleResult {
  error?: string;
  topoOrder: string[];
  tasks: ComputedTaskSchedule[];
  cpmMakespan: number;
  rcMakespan: number;
  criticalPathIds: string[];
  machineCapacity: number;
  utilizationTimeline: number[];
}

export const DEFAULT_SCHEDULE_TASKS: ScheduleTaskInput[] = [
  { id: 'T1', name: 'Spec & Architecture', duration: 3, deps: [], resources: 1 },
  { id: 'T2', name: 'Base de données', duration: 4, deps: ['T1'], resources: 1 },
  { id: 'T3', name: 'API Backend', duration: 5, deps: ['T1'], resources: 2 },
  { id: 'T4', name: 'Design UI', duration: 3, deps: ['T1'], resources: 1 },
  { id: 'T5', name: 'Intégration Front', duration: 4, deps: ['T3', 'T4'], resources: 1 },
  { id: 'T6', name: 'Tests Charge & Sécu', duration: 3, deps: ['T2', 'T3'], resources: 1 },
  { id: 'T7', name: 'Déploiement Prod', duration: 2, deps: ['T5', 'T6'], resources: 1 },
];

export function runResourceScheduling(
  inputs: ScheduleTaskInput[],
  machineCapacity: number,
): ResourceScheduleResult {
  const cap = Math.max(1, Math.min(6, Math.round(machineCapacity)));
  const taskMap = new Map(inputs.map((t) => [t.id, t]));

  // 1. Kahn Topological Sort
  const inDeg = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const t of inputs) {
    inDeg.set(t.id, 0);
    children.set(t.id, []);
  }
  for (const t of inputs) {
    for (const d of t.deps) {
      if (!taskMap.has(d)) continue;
      inDeg.set(t.id, (inDeg.get(t.id) ?? 0) + 1);
      children.get(d)!.push(t.id);
    }
  }
  const queue = inputs.filter((t) => (inDeg.get(t.id) ?? 0) === 0).map((t) => t.id);
  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    topoOrder.push(u);
    for (const v of children.get(u) ?? []) {
      const nd = (inDeg.get(v) ?? 1) - 1;
      inDeg.set(v, nd);
      if (nd === 0) queue.push(v);
    }
  }
  if (topoOrder.length !== inputs.length) {
    return {
      error: 'Dépendance circulaire détectée dans les tâches : impossible d’ordonnancer (graphe non DAG).',
      topoOrder: [],
      tasks: [],
      cpmMakespan: 0,
      rcMakespan: 0,
      criticalPathIds: [],
      machineCapacity: cap,
      utilizationTimeline: [],
    };
  }

  // 2. Forward Pass (ES / EF)
  const es: Record<string, number> = {};
  const ef: Record<string, number> = {};
  for (const id of topoOrder) {
    const t = taskMap.get(id)!;
    const validDeps = t.deps.filter((d) => taskMap.has(d));
    es[id] = validDeps.length === 0 ? 0 : Math.max(...validDeps.map((d) => ef[d]));
    ef[id] = es[id] + Math.max(1, t.duration);
  }
  const cpmMakespan = Math.max(0, ...topoOrder.map((id) => ef[id]));

  // 3. Backward Pass (LS / LF)
  const ls: Record<string, number> = {};
  const lf: Record<string, number> = {};
  for (const id of [...topoOrder].reverse()) {
    const t = taskMap.get(id)!;
    const ch = children.get(id) ?? [];
    lf[id] = ch.length === 0 ? cpmMakespan : Math.min(...ch.map((c) => ls[c]));
    ls[id] = lf[id] - Math.max(1, t.duration);
  }

  const criticalPathIds = topoOrder.filter((id) => ls[id] - es[id] === 0);

  // 4. Resource-Constrained Parallel List Scheduling (priority: earliest LS, then longest duration)
  const usage: number[] = Array(Math.max(1, cpmMakespan * 4 + 20)).fill(0);
  const rcStart: Record<string, number> = {};
  const rcEnd: Record<string, number> = {};
  const lane: Record<string, number> = {};
  const scheduled = new Set<string>();
  const laneOccupied: boolean[][] = Array.from({ length: cap }, () => Array(usage.length).fill(false));

  // Priority order: ready tasks ordered by (ls asc, duration desc)
  while (scheduled.size < inputs.length) {
    const ready = inputs
      .filter((t) => !scheduled.has(t.id) && t.deps.filter((d) => taskMap.has(d)).every((d) => scheduled.has(d)))
      .sort((a, b) => ls[a.id] - ls[b.id] || b.duration - a.duration);

    const t = ready[0];
    if (!t) break;
    const dur = Math.max(1, t.duration);
    const req = Math.min(cap, Math.max(1, t.resources));
    const depEnd = t.deps
      .filter((d) => taskMap.has(d))
      .reduce((mx, d) => Math.max(mx, rcEnd[d] ?? 0), 0);

    let startSlot = depEnd;
    while (startSlot + dur < usage.length) {
      let fits = true;
      for (let s = startSlot; s < startSlot + dur; s++) {
        if (usage[s] + req > cap) {
          fits = false;
          break;
        }
      }
      if (fits) break;
      startSlot++;
    }

    for (let s = startSlot; s < startSlot + dur; s++) usage[s] += req;
    // Pick visual lane
    let chosenLane = 0;
    for (let l = 0; l < cap; l++) {
      let free = true;
      for (let s = startSlot; s < startSlot + dur; s++) {
        if (laneOccupied[l][s]) {
          free = false;
          break;
        }
      }
      if (free) {
        chosenLane = l;
        for (let s = startSlot; s < startSlot + dur; s++) laneOccupied[l][s] = true;
        break;
      }
    }

    rcStart[t.id] = startSlot;
    rcEnd[t.id] = startSlot + dur;
    lane[t.id] = chosenLane;
    scheduled.add(t.id);
  }

  const rcMakespan = Math.max(0, ...inputs.map((t) => rcEnd[t.id] ?? 0));

  const tasks: ComputedTaskSchedule[] = topoOrder.map((id) => {
    const t = taskMap.get(id)!;
    const totalFloat = ls[id] - es[id];
    return {
      id: t.id,
      name: t.name,
      duration: Math.max(1, t.duration),
      deps: t.deps,
      resources: Math.min(cap, Math.max(1, t.resources)),
      es: es[id],
      ef: ef[id],
      ls: ls[id],
      lf: lf[id],
      totalFloat,
      isCritical: totalFloat === 0,
      rcStart: rcStart[id] ?? 0,
      rcEnd: rcEnd[id] ?? t.duration,
      lane: lane[id] ?? 0,
    };
  });

  return {
    topoOrder,
    tasks,
    cpmMakespan,
    rcMakespan,
    criticalPathIds,
    machineCapacity: cap,
    utilizationTimeline: usage.slice(0, rcMakespan),
  };
}

// ── 4. CLOSEST PAIR OF POINTS 2D (DIVIDE & CONQUER O(n log n)) ───────────────

export interface Point2D {
  id: string;
  x: number;
  y: number;
}

export interface ClosestPairStep {
  index: number;
  phase: string;
  action: string;
  detail: string;
  splitX: number | null;
  stripLeft: number | null;
  stripRight: number | null;
  activeIds: string[];
  testingPair: [string, string] | null;
  bestPair: [string, string] | null;
  bestDist: number;
  callStack: CallStackFrame[];
}

export interface ClosestPairResult {
  points: Point2D[];
  bestPair: [Point2D, Point2D] | null;
  minDistance: number;
  dcComparisons: number;
  bruteForceComparisons: number;
  steps: ClosestPairStep[];
}

function euclid(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function runClosestPair2D(rawPoints: Point2D[]): ClosestPairResult {
  const pts = rawPoints.map((p) => ({ ...p }));
  const n = pts.length;
  const bruteForceComparisons = Math.floor((n * (n - 1)) / 2);

  if (n < 2) {
    return {
      points: pts,
      bestPair: null,
      minDistance: Infinity,
      dcComparisons: 0,
      bruteForceComparisons: 0,
      steps: [],
    };
  }

  const sortedX = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  let dcComparisons = 0;
  let globalBestDist = Infinity;
  let globalBestPair: [Point2D, Point2D] | null = null;
  const callStack: CallStackFrame[] = [];
  const steps: ClosestPairStep[] = [];
  let frameId = 1;

  const snap = (
    phase: string,
    action: string,
    detail: string,
    splitX: number | null,
    delta: number | null,
    activeIds: string[],
    testingPair: [string, string] | null,
  ) => {
    if (steps.length < 180) {
      steps.push({
        index: steps.length,
        phase,
        action,
        detail,
        splitX,
        stripLeft: splitX !== null && delta !== null && Number.isFinite(delta) ? splitX - delta : null,
        stripRight: splitX !== null && delta !== null && Number.isFinite(delta) ? splitX + delta : null,
        activeIds,
        testingPair,
        bestPair: globalBestPair ? [globalBestPair[0].id, globalBestPair[1].id] : null,
        bestDist: Number.isFinite(globalBestDist) ? Math.round(globalBestDist * 100) / 100 : Infinity,
        callStack: callStack.map((f) => ({ ...f })),
      });
    }
  };

  const solve = (sub: Point2D[], depth: number): { dist: number; pair: [Point2D, Point2D] | null } => {
    const frame: CallStackFrame = {
      id: frameId++,
      fn: 'closestPair',
      params: `n=${sub.length} [${sub[0].id}..${sub[sub.length - 1].id}]`,
      depth,
      status: 'active',
    };
    callStack.push(frame);

    if (sub.length <= 3) {
      let bestD = Infinity;
      let bestP: [Point2D, Point2D] | null = null;
      for (let i = 0; i < sub.length; i++) {
        for (let j = i + 1; j < sub.length; j++) {
          dcComparisons++;
          const d = euclid(sub[i], sub[j]);
          if (d < bestD) {
            bestD = d;
            bestP = [sub[i], sub[j]];
          }
          if (d < globalBestDist) {
            globalBestDist = d;
            globalBestPair = [sub[i], sub[j]];
          }
          snap(
            'Cas de base (≤ 3)',
            `Test ${sub[i].id}—${sub[j].id} = ${d.toFixed(1)}`,
            `Sous-ensemble de taille ${sub.length} : distance euclidienne = ${d.toFixed(2)} (meilleur global = ${globalBestDist.toFixed(2)}).`,
            null,
            null,
            sub.map((p) => p.id),
            [sub[i].id, sub[j].id],
          );
        }
      }
      frame.status = 'returning';
      frame.returnVal = `δ=${bestD.toFixed(1)}`;
      callStack.pop();
      return { dist: bestD, pair: bestP };
    }

    const mid = Math.floor(sub.length / 2);
    const midX = (sub[mid - 1].x + sub[mid].x) / 2;
    const left = sub.slice(0, mid);
    const right = sub.slice(mid);

    snap(
      'Division médiane',
      `Coupe verticale x = ${midX.toFixed(0)} (${left.length}G / ${right.length}D)`,
      `Partition des ${sub.length} points en deux moitiés équilibrées autour de x = ${midX.toFixed(1)}.`,
      midX,
      null,
      sub.map((p) => p.id),
      null,
    );

    const resL = solve(left, depth + 1);
    const resR = solve(right, depth + 1);

    let delta = resL.dist <= resR.dist ? resL.dist : resR.dist;
    let bestP = resL.dist <= resR.dist ? resL.pair : resR.pair;

    const strip = sub.filter((p) => Math.abs(p.x - midX) < delta).sort((a, b) => a.y - b.y);
    snap(
      'Bande centrale δ',
      `Bande [x=${midX.toFixed(0)} ± ${delta.toFixed(1)}] (${strip.length} pts)`,
      `Seuls les points à moins de δ = ${delta.toFixed(1)} de la ligne médiane peuvent améliorer le minimum.`,
      midX,
      delta,
      strip.map((p) => p.id),
      null,
    );

    for (let i = 0; i < strip.length; i++) {
      for (let j = i + 1; j < strip.length && strip[j].y - strip[i].y < delta; j++) {
        dcComparisons++;
        const d = euclid(strip[i], strip[j]);
        if (d < delta) {
          delta = d;
          bestP = [strip[i], strip[j]];
        }
        if (d < globalBestDist) {
          globalBestDist = d;
          globalBestPair = [strip[i], strip[j]];
        }
        snap(
          'Fusion bande δ',
          `Test bande ${strip[i].id}—${strip[j].id} = ${d.toFixed(1)}`,
          `Comparaison dans la bande triée par y (au plus 7 voisins/point) : d = ${d.toFixed(2)}.`,
          midX,
          delta,
          strip.map((p) => p.id),
          [strip[i].id, strip[j].id],
        );
      }
    }

    frame.status = 'returning';
    frame.returnVal = `δ=${delta.toFixed(1)}`;
    callStack.pop();
    return { dist: delta, pair: bestP };
  };

  solve(sortedX, 0);

  const finalBestPair = globalBestPair as [Point2D, Point2D] | null;

  snap(
    'Résultat final',
    finalBestPair
      ? `Plus proche paire : ${finalBestPair[0].id} — ${finalBestPair[1].id} (d = ${globalBestDist.toFixed(2)})`
      : 'Terminé',
    `Divide & Conquer : ${dcComparisons} comparaisons vs ${bruteForceComparisons} en force brute O(n²).`,
    null,
    null,
    pts.map((p) => p.id),
    finalBestPair ? [finalBestPair[0].id, finalBestPair[1].id] : null,
  );

  return {
    points: pts,
    bestPair: finalBestPair,
    minDistance: Math.round(globalBestDist * 100) / 100,
    dcComparisons,
    bruteForceComparisons,
    steps,
  };
}

// ── 5. DELAUNAY TRIANGULATION (BOWYER-WATSON INCREMENTAL) ────────────────────

export interface DelaunayTriangle {
  a: Point2D;
  b: Point2D;
  c: Point2D;
  cx: number;
  cy: number;
  r: number;
}

export interface DelaunayStep {
  index: number;
  phase: string;
  action: string;
  detail: string;
  insertedPointId: string | null;
  triangles: DelaunayTriangle[];
  badTriangles: DelaunayTriangle[];
  cavityEdges: Array<[Point2D, Point2D]>;
}

export interface DelaunayResult {
  points: Point2D[];
  triangles: DelaunayTriangle[];
  edges: Array<[Point2D, Point2D]>;
  emptyCircleInvariantOk: boolean;
  violationCount: number;
  steps: DelaunayStep[];
}

function makeCircumcircle(a: Point2D, b: Point2D, c: Point2D): DelaunayTriangle | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const r = Math.hypot(a.x - cx, a.y - cy);
  return { a, b, c, cx, cy, r };
}

function inCircumcircle(t: DelaunayTriangle, p: Point2D): boolean {
  return Math.hypot(p.x - t.cx, p.y - t.cy) < t.r - 1e-4;
}

function edgeKey2D(u: Point2D, v: Point2D): string {
  return u.id < v.id ? `${u.id}|${v.id}` : `${v.id}|${u.id}`;
}

export function runDelaunayBowyerWatson(rawPoints: Point2D[]): DelaunayResult {
  // Deduplicate nearly identical coordinates
  const pts: Point2D[] = [];
  for (const p of rawPoints) {
    if (!pts.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-3)) pts.push({ ...p });
  }
  if (pts.length < 3) {
    return { points: pts, triangles: [], edges: [], emptyCircleInvariantOk: true, violationCount: 0, steps: [] };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const dx = Math.max(100, maxX - minX);
  const dy = Math.max(100, maxY - minY);
  const deltaMax = Math.max(dx, dy);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  const s1: Point2D = { id: '__S1', x: midX - 20 * deltaMax, y: midY - deltaMax };
  const s2: Point2D = { id: '__S2', x: midX, y: midY + 20 * deltaMax };
  const s3: Point2D = { id: '__S3', x: midX + 20 * deltaMax, y: midY - deltaMax };
  const superIds = new Set([s1.id, s2.id, s3.id]);

  const superTri = makeCircumcircle(s1, s2, s3)!;
  let triangles: DelaunayTriangle[] = [superTri];
  const steps: DelaunayStep[] = [];

  const filterVisible = (tris: DelaunayTriangle[]) =>
    tris.filter((t) => !superIds.has(t.a.id) && !superIds.has(t.b.id) && !superIds.has(t.c.id));

  for (let idx = 0; idx < pts.length; idx++) {
    const p = pts[idx];
    const bad = triangles.filter((t) => inCircumcircle(t, p));
    const badSet = new Set(bad);

    // Polygonal hole boundary = edges appearing exactly once among bad triangles
    const edgeCounts = new Map<string, { edge: [Point2D, Point2D]; count: number }>();
    for (const t of bad) {
      const triEdges: Array<[Point2D, Point2D]> = [
        [t.a, t.b],
        [t.b, t.c],
        [t.c, t.a],
      ];
      for (const [u, v] of triEdges) {
        const k = edgeKey2D(u, v);
        const cur = edgeCounts.get(k);
        if (cur) cur.count++;
        else edgeCounts.set(k, { edge: [u, v], count: 1 });
      }
    }
    const boundary = Array.from(edgeCounts.values())
      .filter((x) => x.count === 1)
      .map((x) => x.edge);

    const visibleBad = filterVisible(bad);
    const visibleBoundary = boundary.filter(([u, v]) => !superIds.has(u.id) && !superIds.has(v.id));

    steps.push({
      index: steps.length,
      phase: `Insertion ${p.id} (${idx + 1}/${pts.length})`,
      action: `${bad.length} triangle(s) violant le cercle circonscrit → cavité`,
      detail: `Le point ${p.id} (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) tombe dans ${visibleBad.length} cercle(s) circonscrit(s) visibles ; re-triangulation de la cavité.`,
      insertedPointId: p.id,
      triangles: filterVisible(triangles),
      badTriangles: visibleBad,
      cavityEdges: visibleBoundary,
    });

    triangles = triangles.filter((t) => !badSet.has(t));
    for (const [u, v] of boundary) {
      const nt = makeCircumcircle(u, v, p);
      if (nt) triangles.push(nt);
    }

    steps.push({
      index: steps.length,
      phase: `Re-triangulation ${p.id}`,
      action: `${filterVisible(triangles).length} triangle(s) Delaunay actifs`,
      detail: `Cavité refermée en connectant ${p.id} aux arêtes frontières.`,
      insertedPointId: p.id,
      triangles: filterVisible(triangles),
      badTriangles: [],
      cavityEdges: [],
    });
  }

  // Remove any triangle touching the super-triangle
  const finalTris = filterVisible(triangles);

  // Extract unique edges
  const uniqueEdgesMap = new Map<string, [Point2D, Point2D]>();
  for (const t of finalTris) {
    for (const [u, v] of [
      [t.a, t.b],
      [t.b, t.c],
      [t.c, t.a],
    ] as Array<[Point2D, Point2D]>) {
      uniqueEdgesMap.set(edgeKey2D(u, v), [u, v]);
    }
  }

  // Verify strict Delaunay Empty-Circumcircle Invariant on every final triangle!
  let violationCount = 0;
  for (const t of finalTris) {
    for (const p of pts) {
      if (p.id === t.a.id || p.id === t.b.id || p.id === t.c.id) continue;
      if (inCircumcircle(t, p)) violationCount++;
    }
  }

  steps.push({
    index: steps.length,
    phase: 'Triangulation finale',
    action: `${finalTris.length} triangles · ${uniqueEdgesMap.size} arêtes`,
    detail:
      violationCount === 0
        ? 'Invariant de Delaunay vérifié : aucun point à l’intérieur d’un cercle circonscrit.'
        : `${violationCount} quasi-cocyclicité(s) numérique(s) détectée(s).`,
    insertedPointId: null,
    triangles: finalTris,
    badTriangles: [],
    cavityEdges: [],
  });

  return {
    points: pts,
    triangles: finalTris,
    edges: Array.from(uniqueEdgesMap.values()),
    emptyCircleInvariantOk: violationCount === 0,
    violationCount,
    steps,
  };
}

// ── 5b. VORONOI DIAGRAM (EXACT DUAL OF DELAUNAY TRIANGULATION) ──────────────

export interface VoronoiEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isRay: boolean;
}

export interface VoronoiResult {
  vertices: Array<{ x: number; y: number }>;
  edges: VoronoiEdge[];
}

export function computeVoronoiFromDelaunay(
  delaunay: DelaunayResult,
  bounds: { minX: number; minY: number; maxX: number; maxY: number } = {
    minX: 10,
    minY: 10,
    maxX: 770,
    maxY: 360,
  },
): VoronoiResult {
  const tris = delaunay.triangles;
  if (tris.length === 0) return { vertices: [], edges: [] };

  const vertices = tris.map((t) => ({ x: t.cx, y: t.cy }));
  const edgeToTris = new Map<string, Array<{ triIdx: number; u: Point2D; v: Point2D; opp: Point2D }>>();

  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const triples: Array<[Point2D, Point2D, Point2D]> = [
      [t.a, t.b, t.c],
      [t.b, t.c, t.a],
      [t.c, t.a, t.b],
    ];
    for (const [u, v, opp] of triples) {
      const k = edgeKey2D(u, v);
      const list = edgeToTris.get(k);
      if (list) list.push({ triIdx: i, u, v, opp });
      else edgeToTris.set(k, [{ triIdx: i, u, v, opp }]);
    }
  }

  const edges: VoronoiEdge[] = [];
  const rayLen = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 1.4;

  for (const entries of edgeToTris.values()) {
    if (entries.length === 2) {
      const t1 = tris[entries[0].triIdx];
      const t2 = tris[entries[1].triIdx];
      edges.push({ x1: t1.cx, y1: t1.cy, x2: t2.cx, y2: t2.cy, isRay: false });
    } else if (entries.length === 1) {
      // Convex hull boundary edge -> cast outward perpendicular Voronoi ray from circumcenter
      const { triIdx, u, v, opp } = entries[0];
      const t = tris[triIdx];
      const mx = (u.x + v.x) / 2;
      const my = (u.y + v.y) / 2;
      const dx = v.x - u.x;
      const dy = v.y - u.y;
      const len = Math.max(1e-6, Math.hypot(dx, dy));
      let nx = -dy / len;
      let ny = dx / len;
      // Ensure normal points AWAY from the interior opposite vertex `opp`
      const toOppX = opp.x - mx;
      const toOppY = opp.y - my;
      if (nx * toOppX + ny * toOppY > 0) {
        nx = -nx;
        ny = -ny;
      }
      edges.push({
        x1: t.cx,
        y1: t.cy,
        x2: t.cx + nx * rayLen,
        y2: t.cy + ny * rayLen,
        isRay: true,
      });
    }
  }

  return { vertices, edges };
}

// ── 6. 2D GRID PATHFINDING WITH TURN PENALTY (STATE-SPACE (r, c, dir)) ───────

export interface TurnGridStep {
  index: number;
  current: string;
  currentDir: number;
  visited: string[];
  frontier: string[];
  path: string[];
  turnCells: string[];
  action: string;
}

export interface TurnPenaltyGridResult {
  found: boolean;
  turnPenalty: number;
  totalCost: number;
  stepCount: number;
  turnCount: number;
  path: string[];
  turnCells: string[];
  visitedCount: number;
  baselineTurns: number;
  baselineSteps: number;
  turnsSaved: number;
  steps: TurnGridStep[];
}

const DIRS_4: Array<{ dr: number; dc: number; dir: number; name: string }> = [
  { dr: -1, dc: 0, dir: 0, name: 'Nord' },
  { dr: 0, dc: 1, dir: 1, name: 'Est' },
  { dr: 1, dc: 0, dir: 2, name: 'Sud' },
  { dr: 0, dc: -1, dir: 3, name: 'Ouest' },
];

function solveTurnPenaltyOnce(
  grid: ExtGridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  turnPenalty: number,
  recordSteps: boolean,
): {
  found: boolean;
  totalCost: number;
  stepCount: number;
  turnCount: number;
  path: string[];
  turnCells: string[];
  visitedCount: number;
  steps: TurnGridStep[];
} {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const ck = (r: number, c: number) => `${r},${c}`;
  const sk = (r: number, c: number, d: number) => `${r},${c},${d}`;

  // Portal locations
  const portalA: GridCoord[] = [];
  const portalB: GridCoord[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 7) portalA.push({ r, c });
      if (grid[r][c] === 8) portalB.push({ r, c });
    }
  }

  const dist = new Map<string, number>();
  const pred = new Map<string, { prevState: string | null; r: number; c: number; dir: number; turned: boolean }>();
  const pq: Array<{ r: number; c: number; dir: number; cost: number }> = [];

  // Initial state dir = -1 (heading not fixed yet, first move has 0 turn cost)
  const startState = sk(start.r, start.c, -1);
  dist.set(startState, 0);
  pred.set(startState, { prevState: null, r: start.r, c: start.c, dir: -1, turned: false });
  pq.push({ r: start.r, c: start.c, dir: -1, cost: 0 });

  const closedStates = new Set<string>();
  const visitedCells = new Set<string>();
  const steps: TurnGridStep[] = [];
  let goalState: string | null = null;
  let bestGoalCost = Infinity;

  const isOneWayAllowed = (cell: ExtGridCellType, dr: number, dc: number): boolean => {
    if (cell === 3) return dr === 0 && dc === 1;
    if (cell === 4) return dr === 0 && dc === -1;
    if (cell === 5) return dr === 1 && dc === 0;
    if (cell === 6) return dr === -1 && dc === 0;
    return true;
  };

  while (pq.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < pq.length; i++) {
      if (pq[i].cost < pq[bestIdx].cost) bestIdx = i;
    }
    const cur = pq.splice(bestIdx, 1)[0];
    const curState = sk(cur.r, cur.c, cur.dir);
    if (closedStates.has(curState)) continue;
    closedStates.add(curState);
    visitedCells.add(ck(cur.r, cur.c));

    if (cur.r === goal.r && cur.c === goal.c) {
      goalState = curState;
      bestGoalCost = cur.cost;
      break;
    }

    if (recordSteps && (steps.length < 180 || steps.length % 4 === 0)) {
      steps.push({
        index: steps.length,
        current: ck(cur.r, cur.c),
        currentDir: cur.dir,
        visited: Array.from(visitedCells),
        frontier: pq.slice(0, 60).map((x) => ck(x.r, x.c)),
        path: [],
        turnCells: [],
        action: `État (${cur.r},${cur.c}) cap=${cur.dir === -1 ? 'Départ' : DIRS_4[cur.dir].name} · coût=${cur.cost}`,
      });
    }

    const curCell = grid[cur.r][cur.c];
    for (const d of DIRS_4) {
      if (!isOneWayAllowed(curCell, d.dr, d.dc)) continue;
      const nr = cur.r + d.dr;
      const nc = cur.c + d.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] === 1) continue;

      const moveCost = grid[nr][nc] === 2 ? 5 : 1;
      let extraTurn = 0;
      let turned = false;
      if (cur.dir !== -1 && cur.dir !== d.dir) {
        const diff = Math.abs(cur.dir - d.dir);
        extraTurn = diff === 2 ? turnPenalty * 2 : turnPenalty;
        turned = true;
      }

      const nextCost = cur.cost + moveCost + extraTurn;
      const nState = sk(nr, nc, d.dir);
      if (nextCost < (dist.get(nState) ?? Infinity)) {
        dist.set(nState, nextCost);
        pred.set(nState, { prevState: curState, r: nr, c: nc, dir: d.dir, turned });
        pq.push({ r: nr, c: nc, dir: d.dir, cost: nextCost });
      }
    }

    // Support portal teleport (0 turn penalty, cost 1)
    if (curCell === 7 && portalA.length >= 2) {
      for (const p of portalA) {
        if (p.r === cur.r && p.c === cur.c) continue;
        const nState = sk(p.r, p.c, -1);
        const nextCost = cur.cost + 1;
        if (nextCost < (dist.get(nState) ?? Infinity)) {
          dist.set(nState, nextCost);
          pred.set(nState, { prevState: curState, r: p.r, c: p.c, dir: -1, turned: false });
          pq.push({ r: p.r, c: p.c, dir: -1, cost: nextCost });
        }
      }
    } else if (curCell === 8 && portalB.length >= 2) {
      for (const p of portalB) {
        if (p.r === cur.r && p.c === cur.c) continue;
        const nState = sk(p.r, p.c, -1);
        const nextCost = cur.cost + 1;
        if (nextCost < (dist.get(nState) ?? Infinity)) {
          dist.set(nState, nextCost);
          pred.set(nState, { prevState: curState, r: p.r, c: p.c, dir: -1, turned: false });
          pq.push({ r: p.r, c: p.c, dir: -1, cost: nextCost });
        }
      }
    }
  }

  const path: string[] = [];
  const turnCells: string[] = [];
  let turnCount = 0;

  if (goalState) {
    const chain: Array<{ r: number; c: number; turned: boolean }> = [];
    let s: string | null = goalState;
    while (s) {
      const info = pred.get(s);
      if (!info) break;
      chain.unshift({ r: info.r, c: info.c, turned: info.turned });
      s = info.prevState;
    }
    for (let i = 0; i < chain.length; i++) {
      path.push(ck(chain[i].r, chain[i].c));
      if (chain[i].turned && i > 0) {
        turnCount++;
        // The pivot cell where the 90° turn happened is chain[i - 1]
        turnCells.push(ck(chain[i - 1].r, chain[i - 1].c));
      }
    }
  }

  if (recordSteps) {
    steps.push({
      index: steps.length,
      current: ck(goal.r, goal.c),
      currentDir: -1,
      visited: Array.from(visitedCells),
      frontier: [],
      path,
      turnCells,
      action: goalState
        ? `Chemin trouvé : ${Math.max(0, path.length - 1)} pas · ${turnCount} virage(s) · coût total ${bestGoalCost} (pénalité ${turnPenalty}/virage)`
        : 'Aucun chemin possible vers la cible.',
    });
  }

  return {
    found: goalState !== null,
    totalCost: goalState ? bestGoalCost : 0,
    stepCount: Math.max(0, path.length - 1),
    turnCount,
    path,
    turnCells,
    visitedCount: visitedCells.size,
    steps,
  };
}

export function runTurnPenaltyGridPathfinding(
  grid: ExtGridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  turnPenalty: number,
): TurnPenaltyGridResult {
  const pen = Math.max(0, turnPenalty);
  const main = solveTurnPenaltyOnce(grid, start, goal, pen, true);
  const base = pen > 0 ? solveTurnPenaltyOnce(grid, start, goal, 0, false) : main;

  return {
    ...main,
    turnPenalty: pen,
    baselineTurns: base.turnCount,
    baselineSteps: base.stepCount,
    turnsSaved: Math.max(0, base.turnCount - main.turnCount),
  };
}

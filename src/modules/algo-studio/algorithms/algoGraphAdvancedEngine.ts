import {
  type GraphAlgoMeta,
  type GraphData,
  type GraphEdge,
  type GraphTraceResult,
  type GraphTraceStep,
  isEdgeDirected,
  type IterationTableRow,
  runGraphAlgorithm,
} from './algoGraphEngine.ts';

export type AdvancedGraphAlgoId =
  | 'johnson'
  | 'spfa'
  | 'bfs01'
  | 'yen_k'
  | 'bridges_articulation'
  | 'kosaraju_scc'
  | 'min_cut';

export const ADV_GRAPH_ALGO_META: Record<AdvancedGraphAlgoId, Omit<GraphAlgoMeta, 'id'> & { id: AdvancedGraphAlgoId }> = {
  johnson: {
    id: 'johnson',
    name: 'Johnson (Toutes paires, poids négatifs)',
    short: 'Johnson',
    category: 'shortest',
    complexityTime: 'O(V·E + V² log V)',
    complexitySpace: 'O(V²)',
    supportsNegative: true,
    needsTarget: true,
    description: 'Repondère le graphe via Bellman-Ford (h(v)) pour éliminer les poids négatifs, puis exécute Dijkstra depuis chaque sommet.',
  },
  spfa: {
    id: 'spfa',
    name: 'SPFA (Bellman-Ford avec file FIFO)',
    short: 'SPFA',
    category: 'shortest',
    complexityTime: 'O(E) moy. / O(V·E) pire',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: true,
    description: 'Shortest Path Faster Algorithm : ne relâche que les voisins des sommets récemment améliorés via une file FIFO.',
  },
  bfs01: {
    id: 'bfs01',
    name: '0-1 BFS (Deque · poids 0 ou 1)',
    short: '0-1 BFS',
    category: 'shortest',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Plus court chemin en temps linéaire O(V + E) sur poids 0/1 : arête 0 en tête de deque, arête 1 en queue.',
  },
  yen_k: {
    id: 'yen_k',
    name: 'Yen (K-Plus Courts Chemins alternatifs)',
    short: 'Yen Top-K',
    category: 'shortest',
    complexityTime: 'O(K·V·(E + V log V))',
    complexitySpace: 'O(K·V)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Calcule les K (Top 3) meilleurs chemins simples distincts entre source et destination sans boucle.',
  },
  bridges_articulation: {
    id: 'bridges_articulation',
    name: 'Ponts & Points d’Articulation (Tarjan)',
    short: 'Ponts / Artic.',
    category: 'structure',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Identifie en un DFS les arêtes critiques (ponts) et sommets critiques (points d’articulation) dont la suppression déconnecte le graphe.',
  },
  kosaraju_scc: {
    id: 'kosaraju_scc',
    name: 'Kosaraju (SCC en 2 passes DFS)',
    short: 'Kosaraju SCC',
    category: 'structure',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V + E)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Trouve les Composantes Fortement Connexes par 1er DFS (ordre de fin) puis 2e DFS sur le graphe transposé Gᵀ.',
  },
  min_cut: {
    id: 'min_cut',
    name: 'Coupe Minimale (s-t Min-Cut & Stoer-Wagner)',
    short: 'Coupe Min',
    category: 'structure',
    complexityTime: 'O(V·E²) / O(V³)',
    complexitySpace: 'O(V²)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Détermine la coupe minimale s-t (ensembles S/T du résiduel = Flot Max) et la coupe minimale globale (Stoer-Wagner).',
  },
};

export interface ExtendedGraphTraceResult extends Omit<GraphTraceResult, 'algo' | 'meta'> {
  algo: string;
  meta: Omit<GraphAlgoMeta, 'id'> & { id: string };
  kShortestPaths?: Array<{ rank: number; path: string[]; edgeIds: string[]; cost: number }>;
  bridges?: string[];
  articulationPoints?: string[];
  minCutST?: { capacity: number; setS: string[]; setT: string[]; cutEdgeIds: string[] };
  globalMinCut?: { capacity: number; setA: string[]; setB: string[]; cutEdgeIds: string[] };
  johnsonPotentials?: Record<string, number>;
}

export interface GraphPropertiesReport {
  nodeCount: number;
  edgeCount: number;
  hasDirectedEdges: boolean;
  hasUndirectedEdges: boolean;
  isDag: boolean;
  isBipartite: boolean;
  bipartiteColors: Record<string, 0 | 1>;
  isWeaklyConnected: boolean;
  connectedComponentsCount: number;
  isStronglyConnected: boolean;
  sccCount: number;
  isComplete: boolean;
  eulerianStatus: 'circuit' | 'path' | 'none';
  eulerianDetail: string;
  hasNegativeWeights: boolean;
  isBinary01Weights: boolean;
}

// ── Helper: build adjacency respecting per-edge directed ─────────────────────

interface EdgeAdj {
  edgeId: string;
  to: string;
  weight: number;
}

function buildAdj(graph: GraphData, forceUndirected = false): Map<string, EdgeAdj[]> {
  const adj = new Map<string, EdgeAdj[]>();
  for (const n of graph.nodes) adj.set(n.id, []);
  for (const e of graph.edges) {
    if (!adj.has(e.from) || !adj.has(e.to)) continue;
    adj.get(e.from)!.push({ edgeId: e.id, to: e.to, weight: e.weight });
    if (forceUndirected || !isEdgeDirected(e, graph.directed)) {
      adj.get(e.to)!.push({ edgeId: e.id, to: e.from, weight: e.weight });
    }
  }
  return adj;
}

function buildMatrixAndListLocal(graph: GraphData) {
  const nodeIds = graph.nodes.map((n) => n.id);
  const labels = graph.nodes.map((n) => n.label);
  const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
  const labelMap = new Map(graph.nodes.map((n) => [n.id, n.label]));
  const matrix: (number | null)[][] = Array.from({ length: nodeIds.length }, () =>
    Array<number | null>(nodeIds.length).fill(null),
  );
  const adj = buildAdj(graph);
  for (const [fromId, list] of adj.entries()) {
    const i = idxMap.get(fromId);
    if (i === undefined) continue;
    for (const item of list) {
      const j = idxMap.get(item.to);
      if (j === undefined) continue;
      if (matrix[i][j] === null || item.weight < matrix[i][j]!) matrix[i][j] = item.weight;
    }
  }
  const adjacencyList = graph.nodes.map((n) => ({
    nodeId: n.id,
    label: n.label,
    neighbors: (adj.get(n.id) ?? []).map((x) => ({
      toId: x.to,
      toLabel: labelMap.get(x.to) ?? x.to,
      weight: x.weight,
    })),
  }));
  return { adjacencyMatrix: { labels, nodeIds, matrix }, adjacencyList };
}

function buildPathFromPreds(
  src: string,
  dst: string,
  preds: Record<string, string | null>,
  edges: GraphEdge[],
  graphDirected: boolean,
): { nodeIds: string[]; edgeIds: string[] } {
  if (!dst || (dst !== src && preds[dst] === null)) return { nodeIds: [], edgeIds: [] };
  const nodeIds: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = dst;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    nodeIds.unshift(cur);
    if (cur === src) break;
    cur = preds[cur] ?? null;
  }
  if (nodeIds[0] !== src) return { nodeIds: [], edgeIds: [] };
  const edgeIds: string[] = [];
  for (let i = 0; i < nodeIds.length - 1; i++) {
    const u = nodeIds[i];
    const v = nodeIds[i + 1];
    const match = edges
      .filter((e) => (e.from === u && e.to === v) || (!isEdgeDirected(e, graphDirected) && e.from === v && e.to === u))
      .sort((a, b) => a.weight - b.weight)[0];
    if (match) edgeIds.push(match.id);
  }
  return { nodeIds, edgeIds };
}

// ── 1. Graph Properties Analyzer (DAG, Bipartite, Connected, Complete, Euler) ─

export function analyzeGraphProperties(graph: GraphData): GraphPropertiesReport {
  const nodeIds = graph.nodes.map((n) => n.id);
  const n = nodeIds.length;
  const hasDirectedEdges = graph.edges.some((e) => isEdgeDirected(e, graph.directed));
  const hasUndirectedEdges = graph.edges.some((e) => !isEdgeDirected(e, graph.directed));
  const hasNegativeWeights = graph.edges.some((e) => e.weight < 0);
  const isBinary01Weights = graph.edges.every((e) => e.weight === 0 || e.weight === 1);

  // Weak connectivity via undirected BFS
  const undirAdj = buildAdj(graph, true);
  const seen = new Set<string>();
  let connectedComponentsCount = 0;
  for (const id of nodeIds) {
    if (!seen.has(id)) {
      connectedComponentsCount++;
      const q = [id];
      seen.add(id);
      while (q.length > 0) {
        const u = q.shift()!;
        for (const e of undirAdj.get(u) ?? []) {
          if (!seen.has(e.to)) {
            seen.add(e.to);
            q.push(e.to);
          }
        }
      }
    }
  }
  const isWeaklyConnected = n > 0 && connectedComponentsCount === 1;

  // Bipartite 2-coloring test on undirected view
  const bipartiteColors: Record<string, 0 | 1> = {};
  let isBipartite = true;
  for (const id of nodeIds) {
    if (bipartiteColors[id] !== undefined) continue;
    bipartiteColors[id] = 0;
    const q = [id];
    while (q.length > 0) {
      const u = q.shift()!;
      for (const e of undirAdj.get(u) ?? []) {
        if (e.to === u) {
          isBipartite = false;
        } else if (bipartiteColors[e.to] === undefined) {
          bipartiteColors[e.to] = bipartiteColors[u] === 0 ? 1 : 0;
          q.push(e.to);
        } else if (bipartiteColors[e.to] === bipartiteColors[u]) {
          isBipartite = false;
        }
      }
    }
  }

  // DAG check (requires directed edges & Kahn ordering == n)
  let isDag = false;
  if (n > 0 && hasDirectedEdges && !hasUndirectedEdges) {
    const dirAdj = buildAdj(graph, false);
    const inDeg: Record<string, number> = {};
    for (const id of nodeIds) inDeg[id] = 0;
    for (const e of graph.edges) {
      if (inDeg[e.to] !== undefined) inDeg[e.to]++;
    }
    const q = nodeIds.filter((id) => inDeg[id] === 0);
    let visitedCnt = 0;
    while (q.length > 0) {
      const u = q.shift()!;
      visitedCnt++;
      for (const e of dirAdj.get(u) ?? []) {
        inDeg[e.to]--;
        if (inDeg[e.to] === 0) q.push(e.to);
      }
    }
    isDag = visitedCnt === n;
  }

  // Strong connectivity via Kosaraju
  let sccCount = connectedComponentsCount;
  let isStronglyConnected = isWeaklyConnected;
  if (n > 0 && hasDirectedEdges) {
    const kRes = runAdvancedGraphAlgorithm(graph, 'kosaraju_scc', nodeIds[0], nodeIds[n - 1]);
    sccCount = kRes.sccList?.length ?? 0;
    isStronglyConnected = sccCount === 1;
  }

  // Complete graph check (every distinct pair has edge(s))
  let isComplete = n > 0;
  if (n > 1) {
    const dirAdj = buildAdj(graph, false);
    for (const u of nodeIds) {
      const neigh = new Set((dirAdj.get(u) ?? []).map((x) => x.to).filter((v) => v !== u));
      if (neigh.size < n - 1) {
        isComplete = false;
        break;
      }
    }
  }

  // Eulerian check
  let eulerianStatus: GraphPropertiesReport['eulerianStatus'] = 'none';
  let eulerianDetail = 'Non eulérien';
  if (n > 0 && graph.edges.length > 0) {
    if (hasDirectedEdges && !hasUndirectedEdges) {
      const inD: Record<string, number> = {};
      const outD: Record<string, number> = {};
      for (const id of nodeIds) {
        inD[id] = 0;
        outD[id] = 0;
      }
      for (const e of graph.edges) {
        outD[e.from]++;
        inD[e.to]++;
      }
      const nonIso = nodeIds.filter((id) => inD[id] + outD[id] > 0);
      let startNodes = 0;
      let endNodes = 0;
      let bad = false;
      for (const id of nonIso) {
        const diff = outD[id] - inD[id];
        if (diff === 1) startNodes++;
        else if (diff === -1) endNodes++;
        else if (diff !== 0) bad = true;
      }
      if (!bad && startNodes === 0 && endNodes === 0 && isWeaklyConnected) {
        eulerianStatus = 'circuit';
        eulerianDetail = 'Circuit eulérien orienté (∀v, deg⁺ = deg⁻)';
      } else if (!bad && startNodes === 1 && endNodes === 1 && isWeaklyConnected) {
        eulerianStatus = 'path';
        eulerianDetail = 'Chemin eulérien orienté (1 départ, 1 arrivée)';
      } else {
        eulerianDetail = 'Non eulérien (degrés entrants/sortants déséquilibrés)';
      }
    } else {
      const deg: Record<string, number> = {};
      for (const id of nodeIds) deg[id] = 0;
      for (const e of graph.edges) {
        deg[e.from]++;
        deg[e.to]++;
      }
      const oddNodes = nodeIds.filter((id) => deg[id] % 2 === 1);
      if (isWeaklyConnected && oddNodes.length === 0) {
        eulerianStatus = 'circuit';
        eulerianDetail = 'Circuit eulérien (tous les degrés sont pairs)';
      } else if (isWeaklyConnected && oddNodes.length === 2) {
        eulerianStatus = 'path';
        eulerianDetail = `Chemin eulérien (exactement 2 sommets impairs : ${oddNodes.join(', ')})`;
      } else {
        eulerianDetail = `Non eulérien (${oddNodes.length} sommet(s) de degré impair)`;
      }
    }
  }

  return {
    nodeCount: n,
    edgeCount: graph.edges.length,
    hasDirectedEdges,
    hasUndirectedEdges,
    isDag,
    isBipartite,
    bipartiteColors,
    isWeaklyConnected,
    connectedComponentsCount,
    isStronglyConnected,
    sccCount,
    isComplete,
    eulerianStatus,
    eulerianDetail,
    hasNegativeWeights,
    isBinary01Weights,
  };
}

// ── 2. Advanced Graph Algorithms Runner ──────────────────────────────────────

export function runAdvancedGraphAlgorithm(
  graph: GraphData,
  algo: AdvancedGraphAlgoId,
  sourceId: string,
  targetId: string,
  kPaths = 3,
): ExtendedGraphTraceResult {
  const meta = ADV_GRAPH_ALGO_META[algo];
  const { adjacencyMatrix, adjacencyList } = buildMatrixAndListLocal(graph);
  const nodeIds = graph.nodes.map((n) => n.id);
  const nodeLabels: Record<string, string> = {};
  graph.nodes.forEach((n) => (nodeLabels[n.id] = n.label));

  const empty = (error: string): ExtendedGraphTraceResult => ({
    algo,
    meta,
    error,
    steps: [],
    iterationTable: { nodeIds, nodeLabels, rows: [] },
    finalPath: [],
    finalCost: null,
    adjacencyMatrix,
    adjacencyList,
  });

  if (nodeIds.length === 0) return empty('Ajoutez au moins un sommet pour lancer l’algorithme.');
  const src = nodeLabels[sourceId] ? sourceId : nodeIds[0];
  const dst = nodeLabels[targetId] ? targetId : nodeIds[nodeIds.length - 1];

  // ── A. SPFA (Shortest Path Faster Algorithm) ───────────────────────────────
  if (algo === 'spfa') {
    const adj = buildAdj(graph);
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    const relaxCnt: Record<string, number> = {};
    const inQueue = new Set<string>([src]);
    for (const id of nodeIds) {
      dist[id] = id === src ? 0 : Infinity;
      preds[id] = null;
      relaxCnt[id] = 0;
    }

    const queue: string[] = [src];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const makeRow = (step: string, chosen: string) => {
      const vals: Record<string, string> = {};
      for (const id of nodeIds) {
        vals[id] = Number.isFinite(dist[id])
          ? `${dist[id]} (${preds[id] ? nodeLabels[preds[id]!] : '—'})`
          : '∞';
      }
      rows.push({ step, chosen, values: vals });
    };

    makeRow('Init', nodeLabels[src]);
    steps.push({
      index: 0,
      phase: 'Init SPFA',
      action: `Enfiler ${nodeLabels[src]}`,
      detail: 'SPFA place uniquement la source dans la file FIFO. Seuls les sommets améliorés y retournent.',
      currentNode: src,
      visitedNodes: [src],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'File FIFO SPFA',
      structureItems: [nodeLabels[src]],
    });

    let hasNegativeCycle = false;
    let iter = 0;

    while (queue.length > 0 && iter < nodeIds.length * nodeIds.length + 30) {
      const u = queue.shift()!;
      inQueue.delete(u);
      iter++;
      const updated: string[] = [];

      for (const e of adj.get(u) ?? []) {
        const alt = dist[u] + e.weight;
        if (alt < dist[e.to]) {
          dist[e.to] = alt;
          preds[e.to] = u;
          updated.push(`${nodeLabels[e.to]}=${alt}`);
          if (!inQueue.has(e.to)) {
            relaxCnt[e.to]++;
            if (relaxCnt[e.to] >= nodeIds.length) {
              hasNegativeCycle = true;
              break;
            }
            queue.push(e.to);
            inQueue.add(e.to);
          }
        }
      }

      makeRow(`It. ${iter}`, `${nodeLabels[u]} (${updated.length} MAJ)`);
      steps.push({
        index: steps.length,
        phase: hasNegativeCycle ? 'Cycle négatif !' : `Défilement #${iter}`,
        action: hasNegativeCycle
          ? `Cycle absorbant détecté (≥ ${nodeIds.length} passages)`
          : `Traite ${nodeLabels[u]} → MAJ [${updated.join(', ') || 'aucune'}]`,
        detail: hasNegativeCycle
          ? 'Un sommet a été ré-enfilé |V| fois : preuve formelle d’un cycle négatif accessible.'
          : `Relâchement des arcs sortants de ${nodeLabels[u]}. File restante : [${queue.map((id) => nodeLabels[id]).join(', ') || '∅'}].`,
        currentNode: u,
        visitedNodes: nodeIds.filter((id) => Number.isFinite(dist[id])),
        frontierNodes: [...queue],
        activeEdgeIds: (adj.get(u) ?? []).map((x) => x.edgeId),
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'File FIFO SPFA',
        structureItems: queue.map((id) => `${nodeLabels[id]}(${dist[id]})`),
      });
      if (hasNegativeCycle) break;
    }

    const finalP = hasNegativeCycle ? { nodeIds: [], edgeIds: [] } : buildPathFromPreds(src, dst, preds, graph.edges, graph.directed);
    const finalCost = hasNegativeCycle || !Number.isFinite(dist[dst]) ? null : dist[dst];
    if (steps.length > 0 && !hasNegativeCycle) {
      steps.push({
        index: steps.length,
        phase: 'Terminé',
        action: finalCost !== null ? `Chemin optimal : ${finalP.nodeIds.join(' → ')} (coût ${finalCost})` : 'Inaccessible',
        detail: `File SPFA vide après ${iter} défilement(s).`,
        visitedNodes: nodeIds.filter((id) => Number.isFinite(dist[id])),
        frontierNodes: [],
        activeEdgeIds: [],
        selectedEdgeIds: finalP.edgeIds,
        pathNodeIds: finalP.nodeIds,
        pathEdgeIds: finalP.edgeIds,
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'Chemin SPFA',
        structureItems: finalP.nodeIds,
      });
    }

    return {
      algo,
      meta,
      warning: hasNegativeCycle ? 'Cycle absorbant négatif détecté par SPFA.' : undefined,
      hasNegativeCycle,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: finalP.nodeIds,
      finalCost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── B. 0-1 BFS (Deque O(V + E)) ────────────────────────────────────────────
  if (algo === 'bfs01') {
    const nonBinary = graph.edges.some((e) => e.weight !== 0 && e.weight !== 1);
    const warning = nonBinary
      ? 'Note : 0-1 BFS suppose des poids 0 ou 1 ; les poids > 0 sont traités comme coût 1 (et ≤ 0 comme coût 0) pour illustrer la deque.'
      : undefined;
    const adj = buildAdj(graph);
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    for (const id of nodeIds) {
      dist[id] = id === src ? 0 : Infinity;
      preds[id] = null;
    }
    const deque: string[] = [src];
    const visited = new Set<string>();
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const snapRow = (step: string, chosen: string) => {
      const vals: Record<string, string> = {};
      for (const id of nodeIds) vals[id] = Number.isFinite(dist[id]) ? String(dist[id]) : '∞';
      rows.push({ step, chosen, values: vals });
    };

    snapRow('Init', nodeLabels[src]);
    steps.push({
      index: 0,
      phase: 'Init Deque',
      action: `Deque = [${nodeLabels[src]}]`,
      detail: 'Arête de poids 0 → ajout en TÊTE (push_front) ; arête de poids 1 → ajout en QUEUE (push_back).',
      currentNode: src,
      visitedNodes: [],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Deque [Tête … Queue]',
      structureItems: [`${nodeLabels[src]}:0`],
    });

    let iter = 0;
    while (deque.length > 0 && iter < nodeIds.length * 4 + 20) {
      const u = deque.shift()!;
      if (visited.has(u)) continue;
      visited.add(u);
      iter++;
      const ops: string[] = [];

      for (const e of adj.get(u) ?? []) {
        const w = e.weight <= 0 ? 0 : 1;
        if (dist[u] + w < dist[e.to]) {
          dist[e.to] = dist[u] + w;
          preds[e.to] = u;
          if (w === 0) {
            deque.unshift(e.to);
            ops.push(`push_front(${nodeLabels[e.to]}, w=0)`);
          } else {
            deque.push(e.to);
            ops.push(`push_back(${nodeLabels[e.to]}, w=1)`);
          }
        }
      }

      snapRow(`It. ${iter}`, `${nodeLabels[u]} (d=${dist[u]})`);
      steps.push({
        index: steps.length,
        phase: `Itération ${iter}`,
        action: `Pop front ${nodeLabels[u]} (d=${dist[u]})`,
        detail: ops.length > 0 ? ops.join(' · ') : `Aucune amélioration depuis ${nodeLabels[u]}.`,
        currentNode: u,
        visitedNodes: Array.from(visited),
        frontierNodes: [...deque],
        activeEdgeIds: (adj.get(u) ?? []).map((x) => x.edgeId),
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'Deque [Tête … Queue]',
        structureItems: deque.map((id) => `${nodeLabels[id]}:${dist[id]}`),
      });
    }

    const finalP = buildPathFromPreds(src, dst, preds, graph.edges, graph.directed);
    const finalCost = Number.isFinite(dist[dst]) ? dist[dst] : null;
    steps.push({
      index: steps.length,
      phase: 'Résultat 0-1 BFS',
      action: finalCost !== null ? `Chemin 0-1 : ${finalP.nodeIds.join(' → ')} (coût ${finalCost})` : 'Inaccessible',
      detail: 'Terminé en O(V + E) sans tas binaire grâce à la deque.',
      visitedNodes: Array.from(visited),
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: finalP.edgeIds,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Chemin optimal 0-1',
      structureItems: finalP.nodeIds,
    });

    return {
      algo,
      meta,
      warning,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: finalP.nodeIds,
      finalCost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── C. JOHNSON (All-Pairs Shortest Paths with Reweighting) ─────────────────
  if (algo === 'johnson') {
    // Step 1: Virtual super-source Q connected with weight 0 to all nodes -> Bellman-Ford
    const h: Record<string, number> = {};
    for (const id of nodeIds) h[id] = 0;

    const dirEdges: Array<{ from: string; to: string; weight: number }> = [];
    for (const e of graph.edges) {
      dirEdges.push({ from: e.from, to: e.to, weight: e.weight });
      if (!isEdgeDirected(e, graph.directed)) dirEdges.push({ from: e.to, to: e.from, weight: e.weight });
    }

    for (let pass = 0; pass < nodeIds.length - 1; pass++) {
      let changed = false;
      for (const e of dirEdges) {
        if (h[e.from] + e.weight < h[e.to]) {
          h[e.to] = h[e.from] + e.weight;
          changed = true;
        }
      }
      if (!changed) break;
    }

    let hasNegCycle = false;
    for (const e of dirEdges) {
      if (h[e.from] + e.weight < h[e.to]) {
        hasNegCycle = true;
        break;
      }
    }
    if (hasNegCycle) {
      return {
        ...empty('Cycle absorbant négatif détecté lors de la phase Bellman-Ford de Johnson.'),
        hasNegativeCycle: true,
      };
    }

    // Reweighted graph w'(u,v) = w(u,v) + h(u) - h(v) >= 0
    const reweightedEdges: GraphEdge[] = graph.edges.map((e) => ({
      ...e,
      weight: e.weight + h[e.from] - h[e.to],
    }));

    const n = nodeIds.length;
    const labelsArr = nodeIds.map((id) => nodeLabels[id]);
    const distM: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(Infinity));
    const nextM: (string | null)[][] = Array.from({ length: n }, () => Array<string | null>(n).fill(null));
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Phase 1 · Potentiels h(v)',
      action: 'Repondération Bellman-Ford terminée (w’ ≥ 0)',
      detail: `Potentiels : ${nodeIds.map((id) => `h(${nodeLabels[id]})=${h[id]}`).join(', ')}. Toutes les arêtes repondérées w’(u,v) = w + h(u) − h(v) sont ≥ 0.`,
      visitedNodes: [],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...h },
      predecessors: {},
      structureLabel: 'Potentiels h(v)',
      structureItems: nodeIds.map((id) => `${nodeLabels[id]}:${h[id]}`),
    });

    // Step 2: Run Dijkstra from every vertex on reweighted edges, then restore real distances
    let bestSrcPath: string[] = [];
    let bestSrcEdges: string[] = [];
    let bestSrcCost: number | null = null;

    // Build reweighted directed adjacency carefully (note: reverse of undirected edge has its own w'(v,u)!)
    const rwAdj = new Map<string, Array<{ to: string; weight: number; edgeId: string }>>();
    for (const id of nodeIds) rwAdj.set(id, []);
    for (const e of graph.edges) {
      rwAdj.get(e.from)!.push({ to: e.to, weight: e.weight + h[e.from] - h[e.to], edgeId: e.id });
      if (!isEdgeDirected(e, graph.directed)) {
        rwAdj.get(e.to)!.push({ to: e.from, weight: e.weight + h[e.to] - h[e.from], edgeId: e.id });
      }
    }
    void reweightedEdges;

    for (let si = 0; si < n; si++) {
      const sId = nodeIds[si];
      const dRw: Record<string, number> = {};
      const pr: Record<string, string | null> = {};
      for (const id of nodeIds) {
        dRw[id] = id === sId ? 0 : Infinity;
        pr[id] = null;
      }
      const unv = new Set<string>(nodeIds);
      while (unv.size > 0) {
        let u: string | null = null;
        let b = Infinity;
        for (const c of unv) {
          if (dRw[c] < b) {
            b = dRw[c];
            u = c;
          }
        }
        if (!u || !Number.isFinite(b)) break;
        unv.delete(u);
        for (const e of rwAdj.get(u) ?? []) {
          if (dRw[u] + e.weight < dRw[e.to]) {
            dRw[e.to] = dRw[u] + e.weight;
            pr[e.to] = u;
          }
        }
      }

      const realD: Record<string, number> = {};
      const rowVals: Record<string, string> = {};
      for (let ti = 0; ti < n; ti++) {
        const tId = nodeIds[ti];
        const trueVal = Number.isFinite(dRw[tId]) ? dRw[tId] - h[sId] + h[tId] : Infinity;
        distM[si][ti] = trueVal;
        realD[tId] = trueVal;
        rowVals[tId] = Number.isFinite(trueVal) ? String(trueVal) : '∞';
      }
      rows.push({ step: `Dijkstra ${nodeLabels[sId]}`, chosen: nodeLabels[sId], values: rowVals });

      if (sId === src) {
        const p = buildPathFromPreds(src, dst, pr, graph.edges, graph.directed);
        bestSrcPath = p.nodeIds;
        bestSrcEdges = p.edgeIds;
        bestSrcCost = Number.isFinite(realD[dst]) ? realD[dst] : null;
      }

      steps.push({
        index: steps.length,
        phase: `Phase 2 · Dijkstra(${nodeLabels[sId]})`,
        action: `Toutes distances depuis ${nodeLabels[sId]} restaurées`,
        detail: `d_réel(${nodeLabels[sId]}, v) = d’(${nodeLabels[sId]}, v) − h(${nodeLabels[sId]}) + h(v).`,
        currentNode: sId,
        visitedNodes: nodeIds.slice(0, si + 1),
        frontierNodes: [],
        activeEdgeIds: [],
        selectedEdgeIds: sId === src ? bestSrcEdges : [],
        pathNodeIds: sId === src ? bestSrcPath : [],
        pathEdgeIds: sId === src ? bestSrcEdges : [],
        distances: realD,
        predecessors: pr,
        structureLabel: `Ligne ${nodeLabels[sId]}`,
        structureItems: nodeIds.map((id) => `${nodeLabels[id]}:${rowVals[id]}`),
        floydMatrix: {
          kIndex: si,
          kLabel: `Dijkstra(${nodeLabels[sId]})`,
          labels: labelsArr,
          dist: distM.map((r) => [...r]),
          next: nextM.map((r) => [...r]),
        },
      });
    }

    const last = steps[steps.length - 1];
    if (last) {
      last.pathNodeIds = bestSrcPath;
      last.pathEdgeIds = bestSrcEdges;
    }

    return {
      algo,
      meta,
      johnsonPotentials: h,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: bestSrcPath,
      finalCost: bestSrcCost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── D. YEN'S K-SHORTEST LOOPLESS PATHS ─────────────────────────────────────
  if (algo === 'yen_k') {
    if (graph.edges.some((e) => e.weight < 0)) {
      return empty('L’algorithme de Yen (K-plus courts chemins) requiert des poids ≥ 0.');
    }
    const maxK = Math.max(1, Math.min(5, kPaths));

    const runRestrictedDijkstra = (
      s: string,
      t: string,
      bannedNodes: Set<string>,
      bannedEdges: Set<string>,
    ): { path: string[]; edgeIds: string[]; cost: number } | null => {
      const subGraph: GraphData = {
        directed: graph.directed,
        nodes: graph.nodes.filter((n) => !bannedNodes.has(n.id)),
        edges: graph.edges.filter(
          (e) => !bannedEdges.has(e.id) && !bannedNodes.has(e.from) && !bannedNodes.has(e.to),
        ),
      };
      if (!subGraph.nodes.some((n) => n.id === s) || !subGraph.nodes.some((n) => n.id === t)) return null;
      const res = runGraphAlgorithm(subGraph, 'dijkstra', s, t);
      if (res.finalCost === null || res.finalPath.length === 0) return null;
      const last = res.steps[res.steps.length - 1];
      return { path: res.finalPath, edgeIds: last?.pathEdgeIds ?? [], cost: res.finalCost };
    };

    const first = runRestrictedDijkstra(src, dst, new Set(), new Set());
    if (!first) return empty(`Aucun chemin entre ${nodeLabels[src]} et ${nodeLabels[dst]}.`);

    const accepted: Array<{ path: string[]; edgeIds: string[]; cost: number }> = [first];
    const candidates: Array<{ path: string[]; edgeIds: string[]; cost: number }> = [];
    const seenPathKeys = new Set<string>([first.path.join('>')]);

    const steps: GraphTraceStep[] = [
      {
        index: 0,
        phase: 'Chemin #1 (Optimal)',
        action: `#1 : ${first.path.map((id) => nodeLabels[id]).join(' → ')} (coût ${first.cost})`,
        detail: 'Premier plus court chemin trouvé par Dijkstra standard.',
        visitedNodes: first.path,
        frontierNodes: [],
        activeEdgeIds: [],
        selectedEdgeIds: first.edgeIds,
        pathNodeIds: first.path,
        pathEdgeIds: first.edgeIds,
        distances: {},
        predecessors: {},
        structureLabel: 'Top-K chemins trouvés',
        structureItems: [`#1: ${first.path.join('→')} (${first.cost})`],
      },
    ];
    const rows: IterationTableRow[] = [
      {
        step: 'Top #1',
        chosen: `Coût ${first.cost}`,
        values: Object.fromEntries(nodeIds.map((id) => [id, first.path.includes(id) ? `#${first.path.indexOf(id) + 1}` : '·'])),
      },
    ];

    for (let k = 1; k < maxK; k++) {
      const prevPath = accepted[k - 1];
      for (let i = 0; i < prevPath.path.length - 1; i++) {
        const spurNode = prevPath.path[i];
        const rootPath = prevPath.path.slice(0, i + 1);
        const rootEdgeIds = prevPath.edgeIds.slice(0, i);
        const rootCost = rootEdgeIds.reduce((acc, eid) => {
          const e = graph.edges.find((x) => x.id === eid);
          return acc + (e?.weight ?? 0);
        }, 0);

        const bannedEdges = new Set<string>();
        for (const p of accepted) {
          if (
            p.path.length > i + 1 &&
            rootPath.every((rn, idx) => p.path[idx] === rn)
          ) {
            if (p.edgeIds[i]) bannedEdges.add(p.edgeIds[i]);
          }
        }
        const bannedNodes = new Set<string>(rootPath.slice(0, -1));

        const spur = runRestrictedDijkstra(spurNode, dst, bannedNodes, bannedEdges);
        if (spur) {
          const totalPath = [...rootPath.slice(0, -1), ...spur.path];
          const totalEdgeIds = [...rootEdgeIds, ...spur.edgeIds];
          const totalCost = rootCost + spur.cost;
          const key = totalPath.join('>');
          if (!seenPathKeys.has(key)) {
            seenPathKeys.add(key);
            candidates.push({ path: totalPath, edgeIds: totalEdgeIds, cost: totalCost });
          }
        }
      }

      if (candidates.length === 0) break;
      candidates.sort((a, b) => a.cost - b.cost || a.path.length - b.path.length);
      const nextBest = candidates.shift()!;
      accepted.push(nextBest);

      rows.push({
        step: `Top #${accepted.length}`,
        chosen: `Coût ${nextBest.cost}`,
        values: Object.fromEntries(
          nodeIds.map((id) => [id, nextBest.path.includes(id) ? `#${nextBest.path.indexOf(id) + 1}` : '·']),
        ),
      });

      steps.push({
        index: steps.length,
        phase: `Chemin #${accepted.length}`,
        action: `#${accepted.length} : ${nextBest.path.map((id) => nodeLabels[id]).join(' → ')} (coût ${nextBest.cost})`,
        detail: `Itinéraire alternatif sans boucle trouvé par déviation (spur node) de Yen (+${nextBest.cost - first.cost} par rapport à l’optimal).`,
        visitedNodes: nextBest.path,
        frontierNodes: [],
        activeEdgeIds: nextBest.edgeIds,
        selectedEdgeIds: nextBest.edgeIds,
        pathNodeIds: nextBest.path,
        pathEdgeIds: nextBest.edgeIds,
        distances: {},
        predecessors: {},
        structureLabel: 'Top-K chemins trouvés',
        structureItems: accepted.map((p, idx) => `#${idx + 1}: ${p.path.join('→')} (${p.cost})`),
      });
    }

    return {
      algo,
      meta,
      kShortestPaths: accepted.map((p, i) => ({ rank: i + 1, ...p })),
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: accepted[0].path,
      finalCost: accepted[0].cost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── E. BRIDGES & ARTICULATION POINTS (TARJAN) ──────────────────────────────
  if (algo === 'bridges_articulation') {
    const adj = buildAdj(graph, true);
    let timer = 0;
    const disc: Record<string, number> = {};
    const low: Record<string, number> = {};
    const bridges: string[] = [];
    const articSet = new Set<string>();
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const dfs = (u: string, parentEdgeId: string | null) => {
      disc[u] = timer;
      low[u] = timer;
      timer++;
      let children = 0;

      steps.push({
        index: steps.length,
        phase: 'DFS Tarjan',
        action: `Visite ${nodeLabels[u]} (disc=${disc[u]}, low=${low[u]})`,
        detail: `Découverte du sommet ${nodeLabels[u]}.`,
        currentNode: u,
        visitedNodes: Object.keys(disc),
        frontierNodes: Array.from(articSet),
        activeEdgeIds: parentEdgeId ? [parentEdgeId] : [],
        selectedEdgeIds: [...bridges],
        pathNodeIds: Array.from(articSet),
        pathEdgeIds: [...bridges],
        distances: { ...low },
        predecessors: {},
        structureLabel: 'Ponts & Articulations',
        structureItems: [
          `Ponts: ${bridges.length}`,
          `Articulations: ${Array.from(articSet).map((id) => nodeLabels[id]).join(', ') || 'aucune'}`,
        ],
      });

      for (const e of adj.get(u) ?? []) {
        if (e.edgeId === parentEdgeId) continue;
        if (disc[e.to] === undefined) {
          children++;
          dfs(e.to, e.edgeId);
          low[u] = Math.min(low[u], low[e.to]);

          if (low[e.to] > disc[u]) {
            bridges.push(e.edgeId);
            steps.push({
              index: steps.length,
              phase: 'PONT détecté',
              action: `Pont ${nodeLabels[u]}—${nodeLabels[e.to]} (low[${nodeLabels[e.to]}]=${low[e.to]} > disc[${nodeLabels[u]}]=${disc[u]})`,
              detail: `Supprimer l’arête ${nodeLabels[u]}—${nodeLabels[e.to]} augmente le nombre de composantes connexes !`,
              currentNode: u,
              visitedNodes: Object.keys(disc),
              frontierNodes: Array.from(articSet),
              activeEdgeIds: [e.edgeId],
              selectedEdgeIds: [...bridges],
              pathNodeIds: Array.from(articSet),
              pathEdgeIds: [...bridges],
              distances: { ...low },
              predecessors: {},
              structureLabel: 'Critiques détectés',
              structureItems: [`Pont: ${nodeLabels[u]}—${nodeLabels[e.to]}`],
            });
          }

          if (parentEdgeId !== null && low[e.to] >= disc[u]) {
            articSet.add(u);
          }
        } else {
          low[u] = Math.min(low[u], disc[e.to]);
        }
      }

      if (parentEdgeId === null && children > 1) {
        articSet.add(u);
      }
    };

    for (const id of nodeIds) {
      if (disc[id] === undefined) dfs(id, null);
    }

    const articulationPoints = Array.from(articSet);
    rows.push({
      step: 'disc / low',
      chosen: `${bridges.length} pont(s), ${articulationPoints.length} artic.`,
      values: Object.fromEntries(
        nodeIds.map((id) => [
          id,
          `${disc[id]}/${low[id]}${articSet.has(id) ? ' ★' : ''}`,
        ]),
      ),
    });

    steps.push({
      index: steps.length,
      phase: 'Bilan Résilience',
      action: `${bridges.length} pont(s) · ${articulationPoints.length} point(s) d’articulation`,
      detail: `Points d’articulation (surlignés en rouge) : ${articulationPoints.map((id) => nodeLabels[id]).join(', ') || 'aucun'}.`,
      visitedNodes: nodeIds,
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: bridges,
      pathNodeIds: articulationPoints,
      pathEdgeIds: bridges,
      distances: { ...low },
      predecessors: {},
      structureLabel: 'Éléments critiques',
      structureItems: [
        ...articulationPoints.map((id) => `Artic:${nodeLabels[id]}`),
        `${bridges.length} pont(s)`,
      ],
    });

    return {
      algo,
      meta,
      bridges,
      articulationPoints,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: articulationPoints,
      finalCost: bridges.length + articulationPoints.length,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── F. KOSARAJU (SCC in 2 DFS passes) ──────────────────────────────────────
  if (algo === 'kosaraju_scc') {
    const anyDir = graph.directed || graph.edges.some((e) => isEdgeDirected(e, graph.directed));
    if (!anyDir) return empty('Kosaraju s’applique aux graphes orientés.');

    const adj = buildAdj(graph, false);
    const revAdj = new Map<string, string[]>();
    for (const id of nodeIds) revAdj.set(id, []);
    for (const [u, list] of adj.entries()) {
      for (const e of list) revAdj.get(e.to)!.push(u);
    }

    const vis1 = new Set<string>();
    const finishOrder: string[] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const dfs1 = (u: string) => {
      vis1.add(u);
      for (const e of adj.get(u) ?? []) {
        if (!vis1.has(e.to)) dfs1(e.to);
      }
      finishOrder.push(u);
    };
    for (const id of nodeIds) {
      if (!vis1.has(id)) dfs1(id);
    }

    steps.push({
      index: 0,
      phase: 'Passe 1 · DFS sur G',
      action: `Pile d’ordre de fin : [${finishOrder.map((id) => nodeLabels[id]).join(', ')}]`,
      detail: 'Premier DFS sur G pour empiler les sommets par ordre croissant de fin de visite.',
      visitedNodes: [...finishOrder],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: 'Pile de fin (sommet à droite)',
      structureItems: finishOrder.map((id) => nodeLabels[id]),
    });

    const vis2 = new Set<string>();
    const sccGroups: Record<string, number> = {};
    const sccList: string[][] = [];

    for (let i = finishOrder.length - 1; i >= 0; i--) {
      const start = finishOrder[i];
      if (vis2.has(start)) continue;
      const comp: string[] = [];
      const groupId = sccList.length + 1;
      const stack = [start];
      vis2.add(start);
      while (stack.length > 0) {
        const u = stack.pop()!;
        comp.push(u);
        sccGroups[u] = groupId;
        for (const v of revAdj.get(u) ?? []) {
          if (!vis2.has(v)) {
            vis2.add(v);
            stack.push(v);
          }
        }
      }
      sccList.push(comp);
      rows.push({
        step: `SCC #${groupId}`,
        chosen: `{${comp.map((id) => nodeLabels[id]).join(', ')}}`,
        values: Object.fromEntries(nodeIds.map((id) => [id, sccGroups[id] ? `SCC#${sccGroups[id]}` : '—'])),
      });

      steps.push({
        index: steps.length,
        phase: `Passe 2 · Gᵀ (SCC #${groupId})`,
        action: `Composante #${groupId} : {${comp.map((id) => nodeLabels[id]).join(', ')}}`,
        detail: `DFS sur le graphe transposé Gᵀ depuis ${nodeLabels[start]} extrait la composante fortement connexe #${groupId}.`,
        currentNode: start,
        visitedNodes: Array.from(vis2),
        frontierNodes: [],
        activeEdgeIds: [],
        selectedEdgeIds: [],
        pathNodeIds: comp,
        pathEdgeIds: [],
        distances: {},
        predecessors: {},
        structureLabel: `SCC Kosaraju (${sccList.length})`,
        structureItems: sccList.map((c, idx) => `#${idx + 1}:{${c.map((id) => nodeLabels[id]).join(',')}}`),
        sccGroups: { ...sccGroups },
      });
    }

    return {
      algo,
      meta,
      sccList,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: [],
      finalCost: sccList.length,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── G. MIN-CUT (s-t Min-Cut via Edmonds-Karp + Global Stoer-Wagner) ────────
  if (src === dst) return empty('La source et le puits doivent être distincts pour la coupe minimale s-t.');
  if (graph.edges.some((e) => e.weight < 0)) return empty('Les capacités pour la coupe minimale doivent être ≥ 0.');

  const cap: Record<string, Record<string, number>> = {};
  const flow: Record<string, Record<string, number>> = {};
  for (const u of nodeIds) {
    cap[u] = {};
    flow[u] = {};
    for (const v of nodeIds) {
      cap[u][v] = 0;
      flow[u][v] = 0;
    }
  }
  for (const e of graph.edges) {
    cap[e.from][e.to] += e.weight;
    if (!isEdgeDirected(e, graph.directed)) cap[e.to][e.from] += e.weight;
  }

  let maxFlow = 0;
  let guard = 0;
  while (guard < 120) {
    guard++;
    const parent: Record<string, string | null> = Object.fromEntries(nodeIds.map((id) => [id, null]));
    const vis = new Set<string>([src]);
    const q = [src];
    while (q.length > 0 && !vis.has(dst)) {
      const u = q.shift()!;
      for (const v of nodeIds) {
        if (!vis.has(v) && cap[u][v] - flow[u][v] > 0) {
          vis.add(v);
          parent[v] = u;
          q.push(v);
        }
      }
    }
    if (!vis.has(dst)) break;
    let bn = Infinity;
    let cur: string | null = dst;
    while (cur && cur !== src) {
      const p: string | null = parent[cur] ?? null;
      if (!p) break;
      bn = Math.min(bn, cap[p][cur] - flow[p][cur]);
      cur = p;
    }
    cur = dst;
    while (cur && cur !== src) {
      const p: string | null = parent[cur] ?? null;
      if (!p) break;
      flow[p][cur] += bn;
      flow[cur][p] -= bn;
      cur = p;
    }
    maxFlow += bn;
  }

  // Reachable set S from src in final residual graph
  const setS = new Set<string>([src]);
  const rq = [src];
  while (rq.length > 0) {
    const u = rq.shift()!;
    for (const v of nodeIds) {
      if (!setS.has(v) && cap[u][v] - flow[u][v] > 0) {
        setS.add(v);
        rq.push(v);
      }
    }
  }
  const setT = nodeIds.filter((id) => !setS.has(id));
  const cutEdgeIds = graph.edges
    .filter(
      (e) =>
        (setS.has(e.from) && !setS.has(e.to)) ||
        (!isEdgeDirected(e, graph.directed) && setS.has(e.to) && !setS.has(e.from)),
    )
    .map((e) => e.id);

  // Also compute global undirected Min-Cut (Stoer-Wagner)
  let globalMinCut: ExtendedGraphTraceResult['globalMinCut'];
  if (nodeIds.length >= 2) {
    const n = nodeIds.length;
    const wMat: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
    const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
    for (const e of graph.edges) {
      const u = idxMap.get(e.from);
      const v = idxMap.get(e.to);
      if (u !== undefined && v !== undefined && u !== v) {
        wMat[u][v] += e.weight;
        wMat[v][u] += e.weight;
      }
    }
    const merged: number[][] = Array.from({ length: n }, (_, i) => [i]);
    const active = new Set<number>(Array.from({ length: n }, (_, i) => i));
    let bestCut = Infinity;
    let bestSetA: number[] = [];

    while (active.size > 1) {
      const added = new Set<number>();
      const weights = new Map<number, number>();
      for (const a of active) weights.set(a, 0);
      let prev = -1;
      let last = -1;
      for (let step = 0; step < active.size; step++) {
        let pick = -1;
        let maxW = -1;
        for (const a of active) {
          if (!added.has(a) && (weights.get(a) ?? 0) > maxW) {
            maxW = weights.get(a) ?? 0;
            pick = a;
          }
        }
        added.add(pick);
        prev = last;
        last = pick;
        for (const a of active) {
          if (!added.has(a)) weights.set(a, (weights.get(a) ?? 0) + wMat[pick][a]);
        }
      }
      const cutOfPhase = weights.get(last) ?? 0;
      if (cutOfPhase < bestCut) {
        bestCut = cutOfPhase;
        bestSetA = [...merged[last]];
      }
      // Merge last into prev
      for (const a of active) {
        if (a !== prev && a !== last) {
          wMat[prev][a] += wMat[last][a];
          wMat[a][prev] += wMat[a][last];
        }
      }
      merged[prev].push(...merged[last]);
      active.delete(last);
    }

    const setAIds = bestSetA.map((i) => nodeIds[i]);
    const setASet = new Set(setAIds);
    const setBIds = nodeIds.filter((id) => !setASet.has(id));
    const gCutEdges = graph.edges
      .filter((e) => (setASet.has(e.from) && !setASet.has(e.to)) || (setASet.has(e.to) && !setASet.has(e.from)))
      .map((e) => e.id);
    globalMinCut = {
      capacity: Number.isFinite(bestCut) ? bestCut : 0,
      setA: setAIds,
      setB: setBIds,
      cutEdgeIds: gCutEdges,
    };
  }

  const sArr = Array.from(setS);
  const rows: IterationTableRow[] = [
    {
      step: 'Coupe s-t',
      chosen: `Cap = ${maxFlow}`,
      values: Object.fromEntries(nodeIds.map((id) => [id, setS.has(id) ? 'S (source)' : 'T (puits)'])),
    },
    ...(globalMinCut
      ? [
          {
            step: 'Stoer-Wagner',
            chosen: `Min global = ${globalMinCut.capacity}`,
            values: Object.fromEntries(
              nodeIds.map((id) => [id, globalMinCut!.setA.includes(id) ? 'Partition A' : 'Partition B']),
            ),
          },
        ]
      : []),
  ];

  const steps: GraphTraceStep[] = [
    {
      index: 0,
      phase: 'Coupe Minimale s-t',
      action: `Capacité de coupe s-t = ${maxFlow} (${cutEdgeIds.length} arête(s) saturée(s))`,
      detail: `S = {${sArr.map((id) => nodeLabels[id]).join(', ')}} | T = {${setT.map((id) => nodeLabels[id]).join(', ')}} · Théorème Flot-Max = Coupe-Min.`,
      visitedNodes: sArr,
      frontierNodes: setT,
      activeEdgeIds: cutEdgeIds,
      selectedEdgeIds: cutEdgeIds,
      pathNodeIds: sArr,
      pathEdgeIds: cutEdgeIds,
      distances: {},
      predecessors: {},
      structureLabel: 'Coupe s-t (arêtes rouges)',
      structureItems: [`Flot Max = Coupe Min = ${maxFlow}`, `${cutEdgeIds.length} arête(s) coupée(s)`],
    },
    ...(globalMinCut
      ? [
          {
            index: 1,
            phase: 'Stoer-Wagner (Globale)',
            action: `Coupe minimale globale non orientée = ${globalMinCut.capacity}`,
            detail: `Partition A = {${globalMinCut.setA.map((id) => nodeLabels[id]).join(', ')}} | B = {${globalMinCut.setB.map((id) => nodeLabels[id]).join(', ')}}.`,
            visitedNodes: globalMinCut.setA,
            frontierNodes: globalMinCut.setB,
            activeEdgeIds: globalMinCut.cutEdgeIds,
            selectedEdgeIds: globalMinCut.cutEdgeIds,
            pathNodeIds: globalMinCut.setA,
            pathEdgeIds: globalMinCut.cutEdgeIds,
            distances: {},
            predecessors: {},
            structureLabel: 'Stoer-Wagner',
            structureItems: [`Coupe globale = ${globalMinCut.capacity}`],
          },
        ]
      : []),
  ];

  return {
    algo,
    meta,
    minCutST: { capacity: maxFlow, setS: sArr, setT, cutEdgeIds },
    globalMinCut,
    maxFlow,
    steps,
    iterationTable: { nodeIds, nodeLabels, rows },
    finalPath: sArr,
    finalCost: maxFlow,
    adjacencyMatrix,
    adjacencyList,
  };
}

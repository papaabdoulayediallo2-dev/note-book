import {
  type GraphAlgoMeta,
  type GraphData,
  type GraphTraceStep,
  isEdgeDirected,
  type IterationTableRow,
} from './algoGraphEngine.ts';
import {
  analyzeGraphProperties,
  type ExtendedGraphTraceResult,
} from './algoGraphAdvancedEngine.ts';

export type ExpertGraphAlgoId =
  | 'push_relabel'
  | 'bipartite_matching'
  | 'chu_liu_edmonds'
  | 'welsh_powell'
  | 'hierholzer'
  | 'hamiltonian'
  | 'bi_astar'
  | 'pagerank';

export const EXPERT_GRAPH_ALGO_META: Record<
  ExpertGraphAlgoId,
  Omit<GraphAlgoMeta, 'id'> & { id: ExpertGraphAlgoId }
> = {
  push_relabel: {
    id: 'push_relabel',
    name: 'Push-Relabel (Préflot-Poussée)',
    short: 'Push-Relabel',
    category: 'structure',
    complexityTime: 'O(V² · E)',
    complexitySpace: 'O(V²)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Calcule le flot maximal en maintenant un préflot et des étiquettes de hauteur h(u), via opérations locales PUSH et RELABEL.',
  },
  bipartite_matching: {
    id: 'bipartite_matching',
    name: 'Couplage Biparti Maximum (Kuhn)',
    short: 'Couplage Biparti',
    category: 'structure',
    complexityTime: 'O(V · E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Trouve le couplage de cardinalité maximale dans un graphe biparti par chemins augmentants alternants.',
  },
  chu_liu_edmonds: {
    id: 'chu_liu_edmonds',
    name: 'Chu-Liu / Edmonds (Arborescence MST orienté)',
    short: 'Chu-Liu MST→',
    category: 'mst',
    complexityTime: 'O(V · E)',
    complexitySpace: 'O(V + E)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Trouve l’arborescence couvrante orientée de poids minimal enracinée à la source par contraction de cycles.',
  },
  welsh_powell: {
    id: 'welsh_powell',
    name: 'Coloration de Graphe (Welsh-Powell)',
    short: 'Coloration',
    category: 'structure',
    complexityTime: 'O(V² + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Trie les sommets par degré décroissant et attribue un minimum de couleurs sans que deux sommets adjacents partagent la même.',
  },
  hierholzer: {
    id: 'hierholzer',
    name: 'Hierholzer (Circuit / Chemin Eulérien)',
    short: 'Eulérien',
    category: 'traversal',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V + E)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Construit pas-à-pas un circuit ou chemin passant exactement une fois par chaque arête du graphe.',
  },
  hamiltonian: {
    id: 'hamiltonian',
    name: 'Chemin / Cycle Hamiltonien (Élagage)',
    short: 'Hamiltonien',
    category: 'traversal',
    complexityTime: 'O(V!) élagué',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Recherche par retour sur trace avec élagage un chemin (ou cycle) passant exactement une fois par chaque sommet.',
  },
  bi_astar: {
    id: 'bi_astar',
    name: 'A* Bidirectionnel (2 Fronts)',
    short: 'A* Bidir.',
    category: 'shortest',
    complexityTime: 'O(b^(d/2))',
    complexitySpace: 'O(V)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Lance simultanément A* depuis la source et la destination jusqu’à la jonction centrale, réduisant drastiquement l’espace exploré.',
  },
  pagerank: {
    id: 'pagerank',
    name: 'PageRank (Convergence Web d=0.85)',
    short: 'PageRank',
    category: 'structure',
    complexityTime: 'O(k · (V + E))',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Calcule itérativement le score d’autorité de chaque sommet par marche aléatoire avec facteur d’amortissement d = 0.85.',
  },
};

export interface ExpertGraphTraceResult extends ExtendedGraphTraceResult {
  coloringMap?: Record<string, number>;
  chromaticBound?: number;
  matchingPairs?: Array<[string, string]>;
  eulerTrail?: string[];
  hamiltonianPath?: string[];
  isHamiltonianCycle?: boolean;
}

function buildMatrixListSimple(graph: GraphData) {
  const nodeIds = graph.nodes.map((n) => n.id);
  const labels = graph.nodes.map((n) => n.label);
  const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
  const labelMap = new Map(graph.nodes.map((n) => [n.id, n.label]));
  const matrix: (number | null)[][] = Array.from({ length: nodeIds.length }, () =>
    Array<number | null>(nodeIds.length).fill(null),
  );
  const adj = new Map<string, Array<{ toId: string; toLabel: string; weight: number }>>();
  for (const n of graph.nodes) adj.set(n.id, []);
  for (const e of graph.edges) {
    const i = idxMap.get(e.from);
    const j = idxMap.get(e.to);
    if (i === undefined || j === undefined) continue;
    if (matrix[i][j] === null || e.weight < matrix[i][j]!) matrix[i][j] = e.weight;
    adj.get(e.from)!.push({ toId: e.to, toLabel: labelMap.get(e.to) ?? e.to, weight: e.weight });
    if (!isEdgeDirected(e, graph.directed)) {
      if (matrix[j][i] === null || e.weight < matrix[j][i]!) matrix[j][i] = e.weight;
      adj.get(e.to)!.push({ toId: e.from, toLabel: labelMap.get(e.from) ?? e.from, weight: e.weight });
    }
  }
  return {
    adjacencyMatrix: { labels, nodeIds, matrix },
    adjacencyList: graph.nodes.map((n) => ({
      nodeId: n.id,
      label: n.label,
      neighbors: adj.get(n.id) ?? [],
    })),
  };
}

export function runExpertGraphAlgorithm(
  graph: GraphData,
  algo: ExpertGraphAlgoId,
  sourceId: string,
  targetId: string,
): ExpertGraphTraceResult {
  const meta = EXPERT_GRAPH_ALGO_META[algo];
  const { adjacencyMatrix, adjacencyList } = buildMatrixListSimple(graph);
  const nodeIds = graph.nodes.map((n) => n.id);
  const nodeLabels: Record<string, string> = {};
  graph.nodes.forEach((n) => (nodeLabels[n.id] = n.label));

  const empty = (error: string): ExpertGraphTraceResult => ({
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

  if (nodeIds.length === 0) return empty('Ajoutez au moins un sommet pour lancer cet algorithme.');
  const src = nodeLabels[sourceId] ? sourceId : nodeIds[0];
  const dst = nodeLabels[targetId] ? targetId : nodeIds[nodeIds.length - 1];

  // ── 1. PUSH-RELABEL (PREFLOW-PUSH MAX FLOW) ────────────────────────────────
  if (algo === 'push_relabel') {
    if (src === dst) return empty('Source et puits doivent être distincts pour Push-Relabel.');
    if (graph.edges.some((e) => e.weight < 0)) return empty('Les capacités doivent être positives ou nulles.');

    const n = nodeIds.length;
    const cap: Record<string, Record<string, number>> = {};
    const flow: Record<string, Record<string, number>> = {};
    const height: Record<string, number> = {};
    const excess: Record<string, number> = {};

    for (const u of nodeIds) {
      cap[u] = {};
      flow[u] = {};
      height[u] = u === src ? n : 0;
      excess[u] = 0;
      for (const v of nodeIds) {
        cap[u][v] = 0;
        flow[u][v] = 0;
      }
    }
    for (const e of graph.edges) {
      cap[e.from][e.to] += e.weight;
      if (!isEdgeDirected(e, graph.directed)) cap[e.to][e.from] += e.weight;
    }

    const edgeFlowMap = () => {
      const m: Record<string, number> = {};
      for (const e of graph.edges) m[e.id] = Math.max(0, flow[e.from][e.to]);
      return m;
    };

    // Saturate all outgoing edges from source
    for (const v of nodeIds) {
      if (cap[src][v] > 0) {
        const c = cap[src][v];
        flow[src][v] = c;
        flow[v][src] = -c;
        excess[v] += c;
        excess[src] -= c;
      }
    }

    const steps: GraphTraceStep[] = [
      {
        index: 0,
        phase: 'Préflot initial',
        action: `h(${nodeLabels[src]}) = ${n} · Saturation des arcs sortants`,
        detail: `Tous les arcs sortants de ${nodeLabels[src]} sont saturés. Excédents initiaux prêts à être poussés vers ${nodeLabels[dst]}.`,
        currentNode: src,
        visitedNodes: [src],
        frontierNodes: nodeIds.filter((u) => u !== src && u !== dst && excess[u] > 0),
        activeEdgeIds: [],
        selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...height },
        predecessors: {},
        structureLabel: 'Hauteurs h / Excédents e',
        structureItems: nodeIds.map((u) => `${nodeLabels[u]}(h=${height[u]},e=${excess[u]})`),
        flowMap: edgeFlowMap(),
      },
    ];
    const rows: IterationTableRow[] = [];

    let iter = 0;
    while (iter < 350) {
      // Highest-label active vertex selection (excluding src and dst)
      const active = nodeIds
        .filter((u) => u !== src && u !== dst && excess[u] > 0)
        .sort((a, b) => height[b] - height[a]);
      if (active.length === 0) break;
      const u = active[0];
      iter++;

      // Try PUSH to an admissible neighbor (resCap > 0 && height[u] == height[v] + 1)
      let pushed = false;
      for (const v of nodeIds) {
        const res = cap[u][v] - flow[u][v];
        if (res > 0 && height[u] === height[v] + 1) {
          const delta = Math.min(excess[u], res);
          flow[u][v] += delta;
          flow[v][u] -= delta;
          excess[u] -= delta;
          excess[v] += delta;
          pushed = true;

          const eid = graph.edges.find(
            (e) => (e.from === u && e.to === v) || (e.from === v && e.to === u),
          )?.id;
          if (steps.length < 180) {
            steps.push({
              index: steps.length,
              phase: `PUSH #${iter}`,
              action: `PUSH +${delta} : ${nodeLabels[u]} → ${nodeLabels[v]}`,
              detail: `h(${nodeLabels[u]})=${height[u]} == h(${nodeLabels[v]})+1 : poussée de ${delta} unités (excédent restant sur ${nodeLabels[u]} = ${excess[u]}).`,
              currentNode: u,
              visitedNodes: [u, v],
              frontierNodes: nodeIds.filter((x) => x !== src && x !== dst && excess[x] > 0),
              activeEdgeIds: eid ? [eid] : [],
              selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
              pathNodeIds: [],
              pathEdgeIds: [],
              distances: { ...height },
              predecessors: {},
              structureLabel: `Flot au puits = ${excess[dst]}`,
              structureItems: nodeIds.map((x) => `${nodeLabels[x]}(h=${height[x]},e=${excess[x]})`),
              flowMap: edgeFlowMap(),
            });
          }
          break;
        }
      }

      if (!pushed) {
        // RELABEL u
        let minH = Infinity;
        for (const v of nodeIds) {
          if (cap[u][v] - flow[u][v] > 0) minH = Math.min(minH, height[v]);
        }
        if (!Number.isFinite(minH)) break;
        const oldH = height[u];
        height[u] = minH + 1;
        if (steps.length < 180) {
          steps.push({
            index: steps.length,
            phase: `RELABEL #${iter}`,
            action: `RELABEL ${nodeLabels[u]} : h ${oldH} → ${height[u]}`,
            detail: `Aucun voisin admissible pour ${nodeLabels[u]} (e=${excess[u]}) : élévation de hauteur à 1 + min(h(voisins)) = ${height[u]}.`,
            currentNode: u,
            visitedNodes: [u],
            frontierNodes: nodeIds.filter((x) => x !== src && x !== dst && excess[x] > 0),
            activeEdgeIds: [],
            selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
            pathNodeIds: [],
            pathEdgeIds: [],
            distances: { ...height },
            predecessors: {},
            structureLabel: `Flot au puits = ${excess[dst]}`,
            structureItems: nodeIds.map((x) => `${nodeLabels[x]}(h=${height[x]},e=${excess[x]})`),
            flowMap: edgeFlowMap(),
          });
        }
      }

      if (rows.length < 40) {
        rows.push({
          step: `#${iter}`,
          chosen: pushed ? `PUSH (${nodeLabels[u]})` : `RELABEL ${nodeLabels[u]}→h${height[u]}`,
          values: Object.fromEntries(nodeIds.map((x) => [x, `h${height[x]}/e${excess[x]}`])),
        });
      }
    }

    const maxFlow = excess[dst];
    steps.push({
      index: steps.length,
      phase: 'Flot Maximal atteint',
      action: `Push-Relabel terminé : Flot Max = ${maxFlow}`,
      detail: `Aucun sommet actif avec excédent > 0 (en ${iter} opérations Push/Relabel).`,
      visitedNodes: [src, dst],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...height },
      predecessors: {},
      structureLabel: `Flot Maximal = ${maxFlow}`,
      structureItems: [`Total = ${maxFlow}`, `${iter} op. Push/Relabel`],
      flowMap: edgeFlowMap(),
    });

    return {
      algo,
      meta,
      maxFlow,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: [],
      finalCost: maxFlow,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 2. MAXIMUM BIPARTITE MATCHING (KUHN AUGMENTING PATHS) ──────────────────
  if (algo === 'bipartite_matching') {
    const props = analyzeGraphProperties(graph);
    if (!props.isBipartite) {
      return empty('Ce graphe contient un cycle impair (non biparti) : le couplage biparti nécessite un graphe 2-colorable.');
    }

    const leftNodes = nodeIds.filter((id) => props.bipartiteColors[id] === 0);
    const undirAdj = new Map<string, Array<{ to: string; edgeId: string }>>();
    for (const id of nodeIds) undirAdj.set(id, []);
    for (const e of graph.edges) {
      undirAdj.get(e.from)?.push({ to: e.to, edgeId: e.id });
      undirAdj.get(e.to)?.push({ to: e.from, edgeId: e.id });
    }

    const matchR: Record<string, string | null> = {};
    for (const id of nodeIds) matchR[id] = null;

    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const currentMatchedEdgeIds = () => {
      const ids: string[] = [];
      for (const [r, l] of Object.entries(matchR)) {
        if (!l) continue;
        const ed = graph.edges.find((e) => (e.from === l && e.to === r) || (e.from === r && e.to === l));
        if (ed) ids.push(ed.id);
      }
      return ids;
    };

    const tryAugment = (u: string, seen: Set<string>): boolean => {
      for (const nb of undirAdj.get(u) ?? []) {
        if (seen.has(nb.to)) continue;
        seen.add(nb.to);
        if (matchR[nb.to] === null || tryAugment(matchR[nb.to]!, seen)) {
          matchR[nb.to] = u;
          return true;
        }
      }
      return false;
    };

    let matchedCount = 0;
    for (const u of leftNodes) {
      const seen = new Set<string>();
      const ok = tryAugment(u, seen);
      if (ok) matchedCount++;
      const matchedEdges = currentMatchedEdgeIds();
      const pairs = Object.entries(matchR)
        .filter(([, l]) => l !== null)
        .map(([r, l]) => `${nodeLabels[l!]}↔${nodeLabels[r]}`);

      rows.push({
        step: `Essai ${nodeLabels[u]}`,
        chosen: ok ? `Apparié (total ${matchedCount})` : 'Aucun chemin augmentant',
        values: Object.fromEntries(
          nodeIds.map((id) => {
            if (props.bipartiteColors[id] === 0) {
              const partner = Object.entries(matchR).find(([, l]) => l === id)?.[0];
              return [id, partner ? `↔${nodeLabels[partner]}` : 'libre (U)'];
            }
            return [id, matchR[id] ? `↔${nodeLabels[matchR[id]!]}` : 'libre (V)'];
          }),
        ),
      });

      steps.push({
        index: steps.length,
        phase: ok ? `Couplage #${matchedCount}` : 'Échec augmentation',
        action: ok ? `Chemin augmentant depuis ${nodeLabels[u]} → ${matchedCount} paire(s)` : `${nodeLabels[u]} non appariable`,
        detail: `Partitions U = {${leftNodes.map((id) => nodeLabels[id]).join(', ')}} | Couplage courant : ${pairs.join(', ') || '∅'}.`,
        currentNode: u,
        visitedNodes: leftNodes,
        frontierNodes: nodeIds.filter((id) => props.bipartiteColors[id] === 1),
        activeEdgeIds: [],
        selectedEdgeIds: matchedEdges,
        pathNodeIds: Object.entries(matchR).flatMap(([r, l]) => (l ? [l, r] : [])),
        pathEdgeIds: matchedEdges,
        distances: {},
        predecessors: {},
        structureLabel: `Couplage (${matchedCount} arêtes)`,
        structureItems: pairs,
      });
    }

    const matchingPairs: Array<[string, string]> = Object.entries(matchR)
      .filter(([, l]) => l !== null)
      .map(([r, l]) => [l!, r]);

    return {
      algo,
      meta,
      matchingPairs,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: matchingPairs.flat(),
      finalCost: matchedCount,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 3. CHU-LIU / EDMONDS (MINIMUM SPANNING ARBORESCENCE — DIRECTED MST) ────
  if (algo === 'chu_liu_edmonds') {
    // Prepare directed edges (if undirected edge exists, include both orientations)
    interface DirE {
      origId: string;
      u: number;
      v: number;
      w: number;
    }
    const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
    const rootIdx = idxMap.get(src) ?? 0;

    const initialEdges: DirE[] = [];
    for (const e of graph.edges) {
      const u = idxMap.get(e.from);
      const v = idxMap.get(e.to);
      if (u === undefined || v === undefined || u === v) continue;
      initialEdges.push({ origId: e.id, u, v, w: e.weight });
      if (!isEdgeDirected(e, graph.directed)) {
        initialEdges.push({ origId: e.id, u: v, v: u, w: e.weight });
      }
    }

    // Recursive Chu-Liu / Edmonds returning chosen original edge IDs and total weight
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const solve = (
      numV: number,
      root: number,
      edges: DirE[],
      depth: number,
    ): { ok: boolean; chosenOrigIds: string[]; totalWeight: number } => {
      const minIn: Array<DirE | null> = Array(numV).fill(null);
      for (const e of edges) {
        if (e.v === root || e.u === e.v) continue;
        if (minIn[e.v] === null || e.w < minIn[e.v]!.w) minIn[e.v] = e;
      }

      for (let v = 0; v < numV; v++) {
        if (v !== root && minIn[v] === null) return { ok: false, chosenOrigIds: [], totalWeight: 0 };
      }

      // Detect cycles in chosen incoming edges
      const comp = Array<number>(numV).fill(-1);
      const vis = Array<number>(numV).fill(-1);
      let cycleCount = 0;

      for (let v = 0; v < numV; v++) {
        if (v === root) continue;
        let cur = v;
        while (vis[cur] !== v && comp[cur] === -1 && cur !== root) {
          vis[cur] = v;
          cur = minIn[cur]!.u;
        }
        if (cur !== root && comp[cur] === -1) {
          let x = cur;
          do {
            comp[x] = cycleCount;
            x = minIn[x]!.u;
          } while (x !== cur);
          cycleCount++;
        }
      }

      if (depth === 0) {
        const chosen0 = minIn.filter((x): x is DirE => x !== null).map((x) => x.origId);
        rows.push({
          step: 'Entrantes min',
          chosen: cycleCount === 0 ? 'Aucun cycle !' : `${cycleCount} cycle(s) à contracter`,
          values: Object.fromEntries(
            nodeIds.map((id, i) => [
              id,
              i === root ? 'Racine' : minIn[i] ? `${nodeLabels[nodeIds[minIn[i]!.u]]}→(${minIn[i]!.w})` : '∅',
            ]),
          ),
        });
        steps.push({
          index: steps.length,
          phase: 'Sélection entrantes min',
          action:
            cycleCount === 0
              ? 'Arborescence valide sans cycle !'
              : `${cycleCount} cycle(s) orienté(s) détecté(s) → contraction`,
          detail: 'Pour chaque sommet ≠ racine, sélection de l’arc entrant de poids minimal.',
          currentNode: src,
          visitedNodes: [src],
          frontierNodes: [],
          activeEdgeIds: chosen0,
          selectedEdgeIds: chosen0,
          pathNodeIds: [],
          pathEdgeIds: chosen0,
          distances: {},
          predecessors: {},
          structureLabel: 'Chu-Liu / Edmonds',
          structureItems: [cycleCount === 0 ? 'Optimal direct' : `Contraction de ${cycleCount} cycle(s)`],
        });
      }

      if (cycleCount === 0) {
        const chosen = minIn.filter((x): x is DirE => x !== null);
        return {
          ok: true,
          chosenOrigIds: chosen.map((x) => x.origId),
          totalWeight: chosen.reduce((acc, x) => acc + x.w, 0),
        };
      }

      // Assign new contracted vertex indices
      let nextId = cycleCount;
      for (let v = 0; v < numV; v++) {
        if (comp[v] === -1) comp[v] = nextId++;
      }

      // Build contracted graph with adjusted weights w'(u,v) = w(u,v) - minIn[v].w
      const newEdges: Array<DirE & { rawEdge: DirE }> = [];
      for (const e of edges) {
        const cu = comp[e.u];
        const cv = comp[e.v];
        if (cu === cv) continue;
        const adjW = e.v !== root && minIn[e.v] ? e.w - minIn[e.v]!.w : e.w;
        newEdges.push({ origId: e.origId, u: cu, v: cv, w: adjW, rawEdge: e });
      }

      const sub = solve(nextId, comp[root], newEdges, depth + 1);
      if (!sub.ok) return sub;

      // Expand: keep all edges from sub, plus cycle edges except the one entering the same vertex as the chosen incoming edge to that cycle
      const chosenOrigSet = new Set(sub.chosenOrigIds);
      const replacedVertices = new Set<number>();
      for (const ne of newEdges) {
        if (chosenOrigSet.has(ne.origId) && comp[ne.rawEdge.v] < cycleCount) {
          replacedVertices.add(ne.rawEdge.v);
        }
      }

      const finalIds = [...sub.chosenOrigIds];
      for (let v = 0; v < numV; v++) {
        if (v !== root && comp[v] < cycleCount && !replacedVertices.has(v) && minIn[v]) {
          finalIds.push(minIn[v]!.origId);
        }
      }

      const totalWeight = finalIds.reduce((acc, eid) => {
        const orig = graph.edges.find((x) => x.id === eid);
        return acc + (orig?.weight ?? 0);
      }, 0);

      return { ok: true, chosenOrigIds: finalIds, totalWeight };
    };

    const res = solve(nodeIds.length, rootIdx, initialEdges, 0);
    if (!res.ok) {
      return empty(`Tous les sommets ne sont pas accessibles depuis la racine ${nodeLabels[src]} pour former une arborescence couvrante.`);
    }

    steps.push({
      index: steps.length,
      phase: 'Arborescence Minimale',
      action: `Poids total MST orienté = ${res.totalWeight} (${res.chosenOrigIds.length} arcs)`,
      detail: `Arborescence optimale enracinée en ${nodeLabels[src]} reconstruite après expansion des cycles.`,
      visitedNodes: nodeIds,
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: res.chosenOrigIds,
      pathNodeIds: nodeIds,
      pathEdgeIds: res.chosenOrigIds,
      distances: {},
      predecessors: {},
      structureLabel: `MST Orienté = ${res.totalWeight}`,
      structureItems: [`Coût = ${res.totalWeight}`, `${res.chosenOrigIds.length} arcs`],
    });

    return {
      algo,
      meta,
      totalMstWeight: res.totalWeight,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: nodeIds,
      finalCost: res.totalWeight,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 4. GRAPH COLORING (WELSH-POWELL) ───────────────────────────────────────
  if (algo === 'welsh_powell') {
    const undirAdj = new Map<string, Set<string>>();
    for (const id of nodeIds) undirAdj.set(id, new Set());
    for (const e of graph.edges) {
      if (e.from !== e.to) {
        undirAdj.get(e.from)?.add(e.to);
        undirAdj.get(e.to)?.add(e.from);
      }
    }

    // Sort vertices by descending degree (Welsh-Powell heuristic)
    const sorted = [...nodeIds].sort(
      (a, b) => (undirAdj.get(b)?.size ?? 0) - (undirAdj.get(a)?.size ?? 0),
    );
    const colors: Record<string, number> = {};
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];
    let maxColor = 0;

    sorted.forEach((u, idx) => {
      const forbidden = new Set<number>();
      for (const v of undirAdj.get(u) ?? []) {
        if (colors[v] !== undefined) forbidden.add(colors[v]);
      }
      let c = 1;
      while (forbidden.has(c)) c++;
      colors[u] = c;
      maxColor = Math.max(maxColor, c);

      rows.push({
        step: `#${idx + 1}`,
        chosen: `${nodeLabels[u]} (deg=${undirAdj.get(u)?.size ?? 0}) → C${c}`,
        values: Object.fromEntries(nodeIds.map((id) => [id, colors[id] ? `C${colors[id]}` : '—'])),
      });

      steps.push({
        index: steps.length,
        phase: `Coloration #${idx + 1}`,
        action: `${nodeLabels[u]} (degré ${undirAdj.get(u)?.size ?? 0}) ← Couleur C${c}`,
        detail: `Couleurs interdites par les voisins déjà colorés : {${Array.from(forbidden).map((x) => `C${x}`).join(', ') || '∅'}} → choix minimal C${c}.`,
        currentNode: u,
        visitedNodes: Object.keys(colors),
        frontierNodes: sorted.slice(idx + 1),
        activeEdgeIds: [],
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: {},
        predecessors: {},
        structureLabel: `Borne chromatique = ${maxColor} couleur(s)`,
        structureItems: sorted.map((id) => `${nodeLabels[id]}:${colors[id] ? `C${colors[id]}` : '?'}`),
        sccGroups: { ...colors }, // Reuses distinct palette rendering directly on SVG nodes!
      });
    });

    return {
      algo,
      meta,
      coloringMap: colors,
      chromaticBound: maxColor,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: sorted,
      finalCost: maxColor,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 5. EULERIAN CIRCUIT / TRAIL (HIERHOLZER) ───────────────────────────────
  if (algo === 'hierholzer') {
    const props = analyzeGraphProperties(graph);
    if (props.eulerianStatus === 'none') {
      return empty(`Pas de chemin ni circuit eulérien : ${props.eulerianDetail}.`);
    }

    const isAllDirected = props.hasDirectedEdges && !props.hasUndirectedEdges;
    const adj = new Map<string, Array<{ to: string; edgeId: string }>>();
    for (const id of nodeIds) adj.set(id, []);
    const inD: Record<string, number> = Object.fromEntries(nodeIds.map((id) => [id, 0]));
    const outD: Record<string, number> = Object.fromEntries(nodeIds.map((id) => [id, 0]));

    for (const e of graph.edges) {
      adj.get(e.from)?.push({ to: e.to, edgeId: e.id });
      outD[e.from]++;
      inD[e.to]++;
      if (!isAllDirected) {
        adj.get(e.to)?.push({ to: e.from, edgeId: e.id });
      }
    }

    // Choose valid starting vertex
    let startNode = src;
    if (props.eulerianStatus === 'path') {
      if (isAllDirected) {
        startNode = nodeIds.find((id) => outD[id] - inD[id] === 1) ?? src;
      } else {
        startNode = nodeIds.find((id) => (adj.get(id)?.length ?? 0) % 2 === 1) ?? src;
      }
    } else if ((adj.get(startNode)?.length ?? 0) === 0) {
      startNode = nodeIds.find((id) => (adj.get(id)?.length ?? 0) > 0) ?? src;
    }

    const usedEdges = new Set<string>();
    const stack: Array<{ node: string; viaEdge?: string }> = [{ node: startNode }];
    const trailNodes: string[] = [];
    const trailEdges: string[] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const list = adj.get(top.node) ?? [];
      let next: { to: string; edgeId: string } | undefined;
      while (list.length > 0) {
        const cand = list.pop()!;
        if (!usedEdges.has(cand.edgeId)) {
          next = cand;
          break;
        }
      }
      if (next) {
        usedEdges.add(next.edgeId);
        stack.push({ node: next.to, viaEdge: next.edgeId });
      } else {
        const popped = stack.pop()!;
        trailNodes.unshift(popped.node);
        if (popped.viaEdge) trailEdges.unshift(popped.viaEdge);
      }
    }

    // Emit clean step-by-step playback along the discovered Eulerian trail!
    for (let i = 0; i < trailNodes.length; i++) {
      const u = trailNodes[i];
      const edgesSoFar = trailEdges.slice(0, i);
      const nodesSoFar = trailNodes.slice(0, i + 1);
      steps.push({
        index: i,
        phase: `Hierholzer #${i + 1}/${trailNodes.length}`,
        action: i === 0 ? `Départ ${nodeLabels[u]}` : `${nodeLabels[trailNodes[i - 1]]} → ${nodeLabels[u]} (arête #${i})`,
        detail: `Arêtes consommées : ${i} / ${graph.edges.length} · Parcours : ${nodesSoFar.map((x) => nodeLabels[x]).join(' → ')}.`,
        currentNode: u,
        visitedNodes: nodesSoFar,
        frontierNodes: [],
        activeEdgeIds: i > 0 ? [trailEdges[i - 1]] : [],
        selectedEdgeIds: edgesSoFar,
        pathNodeIds: nodesSoFar,
        pathEdgeIds: edgesSoFar,
        distances: {},
        predecessors: {},
        structureLabel: props.eulerianStatus === 'circuit' ? 'Circuit Eulérien' : 'Chemin Eulérien',
        structureItems: nodesSoFar.map((x) => nodeLabels[x]),
      });
    }
    rows.push({
      step: props.eulerianStatus === 'circuit' ? 'Circuit' : 'Chemin',
      chosen: `${trailEdges.length} arêtes parcourues`,
      values: Object.fromEntries(
        nodeIds.map((id) => [
          id,
          trailNodes
            .map((x, idx) => (x === id ? `#${idx + 1}` : null))
            .filter(Boolean)
            .join(','),
        ]),
      ),
    });

    return {
      algo,
      meta,
      eulerTrail: trailNodes,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: trailNodes,
      finalCost: trailEdges.length,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  if (algo === 'bi_astar') {
    if (graph.edges.some((e) => e.weight < 0)) {
      return empty('A* Bidirectionnel requiert des poids d’arêtes positifs ou nuls.');
    }
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const minRatio = graph.edges.reduce((mn, e) => {
      const u = nodeMap.get(e.from);
      const v = nodeMap.get(e.to);
      if (!u || !v) return mn;
      const d = Math.hypot(u.x - v.x, u.y - v.y);
      return d > 1 ? Math.min(mn, e.weight / d) : mn;
    }, Infinity);
    const scaleH = Number.isFinite(minRatio) ? minRatio * 0.85 : 0;
    const hCoord = (aId: string, bId: string) => {
      const a = nodeMap.get(aId);
      const b = nodeMap.get(bId);
      return a && b ? Math.round(Math.hypot(a.x - b.x, a.y - b.y) * scaleH * 100) / 100 : 0;
    };

    const fwdAdj = new Map<string, Array<{ to: string; w: number; edgeId: string }>>();
    const bwdAdj = new Map<string, Array<{ to: string; w: number; edgeId: string }>>();
    for (const id of nodeIds) {
      fwdAdj.set(id, []);
      bwdAdj.set(id, []);
    }
    for (const e of graph.edges) {
      fwdAdj.get(e.from)?.push({ to: e.to, w: e.weight, edgeId: e.id });
      bwdAdj.get(e.to)?.push({ to: e.from, w: e.weight, edgeId: e.id });
      if (!isEdgeDirected(e, graph.directed)) {
        fwdAdj.get(e.to)?.push({ to: e.from, w: e.weight, edgeId: e.id });
        bwdAdj.get(e.from)?.push({ to: e.to, w: e.weight, edgeId: e.id });
      }
    }

    const gF: Record<string, number> = Object.fromEntries(nodeIds.map((id) => [id, Infinity]));
    const gB: Record<string, number> = Object.fromEntries(nodeIds.map((id) => [id, Infinity]));
    const parF: Record<string, string | null> = Object.fromEntries(nodeIds.map((id) => [id, null]));
    const parB: Record<string, string | null> = Object.fromEntries(nodeIds.map((id) => [id, null]));
    const parEdgeF: Record<string, string | null> = {};
    const parEdgeB: Record<string, string | null> = {};

    gF[src] = 0;
    gB[dst] = 0;
    const openF = new Set<string>([src]);
    const openB = new Set<string>([dst]);
    const closedF = new Set<string>();
    const closedB = new Set<string>();
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    let bestCost = Infinity;
    let meetNode: string | null = null;
    let forwardTurn = true;
    let iter = 0;

    while (openF.size > 0 && openB.size > 0 && iter < nodeIds.length * 4) {
      iter++;
      const minFF = Math.min(...Array.from(openF).map((id) => gF[id] + hCoord(id, dst)));
      const minFB = Math.min(...Array.from(openB).map((id) => gB[id] + hCoord(id, src)));
      if (meetNode && Math.min(minFF, minFB) >= bestCost) break;

      const isFwd = forwardTurn;
      forwardTurn = !forwardTurn;
      const open = isFwd ? openF : openB;
      const closed = isFwd ? closedF : closedB;
      const gCur = isFwd ? gF : gB;
      const gOther = isFwd ? gB : gF;
      const goalRef = isFwd ? dst : src;
      const adjUse = isFwd ? fwdAdj : bwdAdj;
      const parUse = isFwd ? parF : parB;
      const parEdgeUse = isFwd ? parEdgeF : parEdgeB;

      let u: string | null = null;
      let bestF = Infinity;
      for (const id of open) {
        const f = gCur[id] + hCoord(id, goalRef);
        if (f < bestF) {
          bestF = f;
          u = id;
        }
      }
      if (!u) break;
      open.delete(u);
      closed.add(u);

      if (Number.isFinite(gOther[u]) && gCur[u] + gOther[u] < bestCost) {
        bestCost = Math.round((gCur[u] + gOther[u]) * 100) / 100;
        meetNode = u;
      }

      const activeEdges: string[] = [];
      for (const nb of adjUse.get(u) ?? []) {
        activeEdges.push(nb.edgeId);
        const cand = Math.round((gCur[u] + nb.w) * 100) / 100;
        if (cand < gCur[nb.to]) {
          gCur[nb.to] = cand;
          parUse[nb.to] = u;
          parEdgeUse[nb.to] = nb.edgeId;
          open.add(nb.to);
          if (Number.isFinite(gOther[nb.to]) && cand + gOther[nb.to] < bestCost) {
            bestCost = Math.round((cand + gOther[nb.to]) * 100) / 100;
            meetNode = nb.to;
          }
        }
      }

      const mergedDist: Record<string, number> = {};
      for (const id of nodeIds) {
        mergedDist[id] = Math.min(gF[id], gB[id]);
      }

      steps.push({
        index: steps.length,
        phase: isFwd ? `Front Avant #${iter}` : `Front Arrière #${iter}`,
        action: `${isFwd ? '→ Avant' : '← Arrière'} fixe ${nodeLabels[u]} (g=${gCur[u]})`,
        detail: meetNode
          ? `Jonction bidirectionnelle sur ${nodeLabels[meetNode]} (coût provisoire = ${bestCost}).`
          : `Expansion depuis ${isFwd ? 'Source' : 'Cible'} : f=${bestF.toFixed(1)}.`,
        currentNode: u,
        visitedNodes: Array.from(new Set([...closedF, ...closedB])),
        frontierNodes: Array.from(new Set([...openF, ...openB])),
        activeEdgeIds: activeEdges,
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: mergedDist,
        predecessors: parF,
        sccGroups: Object.fromEntries([
          ...Array.from(closedF).map((id) => [id, 0]),
          ...Array.from(closedB).map((id) => [id, 4]),
          ...(meetNode ? [[meetNode, 2]] : []),
        ]),
        structureLabel: 'Fronts Avant / Arrière',
        structureItems: [
          ...Array.from(openF).map((id) => `→${nodeLabels[id]}`),
          ...Array.from(openB).map((id) => `←${nodeLabels[id]}`),
        ],
      });

      rows.push({
        step: `#${iter}`,
        chosen: `${isFwd ? '→' : '←'} ${nodeLabels[u]}`,
        fixedNodeId: u,
        stepIndex: steps.length - 1,
        values: Object.fromEntries(
          nodeIds.map((id) => [
            id,
            Number.isFinite(gF[id]) && Number.isFinite(gB[id])
              ? `${gF[id]}+${gB[id]}`
              : Number.isFinite(gF[id])
              ? `→${gF[id]}`
              : Number.isFinite(gB[id])
              ? `←${gB[id]}`
              : '∞',
          ]),
        ),
      });
    }

    const finalPath: string[] = [];
    const finalEdges: string[] = [];
    if (meetNode) {
      let cur: string | null = meetNode;
      while (cur) {
        finalPath.unshift(cur);
        if (parEdgeF[cur]) finalEdges.unshift(parEdgeF[cur]!);
        cur = parF[cur];
      }
      let curB: string = meetNode;
      while (parB[curB]) {
        const nxt: string = parB[curB]!;
        if (parEdgeB[curB]) finalEdges.push(parEdgeB[curB]!);
        finalPath.push(nxt);
        curB = nxt;
      }
    }

    steps.push({
      index: steps.length,
      phase: meetNode ? 'Convergence A* Bidirectionnel !' : 'Aucun chemin',
      action: meetNode
        ? `Chemin optimal (jonction ${nodeLabels[meetNode]}) · coût = ${bestCost}`
        : 'Source et Cible non connectées.',
      detail: meetNode
        ? `Parcours : ${finalPath.map((id) => nodeLabels[id]).join(' → ')} · Front Avant (${closedF.size}) + Arrière (${closedB.size}).`
        : 'Aucune rencontre entre les deux fronts.',
      currentNode: meetNode ?? undefined,
      visitedNodes: Array.from(new Set([...closedF, ...closedB])),
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: finalEdges,
      pathNodeIds: finalPath,
      pathEdgeIds: finalEdges,
      distances: Object.fromEntries(nodeIds.map((id) => [id, Math.min(gF[id], gB[id])])),
      predecessors: parF,
      structureLabel: 'Chemin optimal',
      structureItems: finalPath.map((id) => nodeLabels[id]),
    });

    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath,
      finalCost: meetNode ? bestCost : null,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  if (algo === 'pagerank') {
    const N = nodeIds.length;
    const d = 0.85;
    const outAdj = new Map<string, string[]>();
    const inAdj = new Map<string, string[]>();
    for (const id of nodeIds) {
      outAdj.set(id, []);
      inAdj.set(id, []);
    }
    for (const e of graph.edges) {
      outAdj.get(e.from)?.push(e.to);
      inAdj.get(e.to)?.push(e.from);
      if (!isEdgeDirected(e, graph.directed)) {
        outAdj.get(e.to)?.push(e.from);
        inAdj.get(e.from)?.push(e.to);
      }
    }

    let pr: Record<string, number> = Object.fromEntries(nodeIds.map((id) => [id, 1 / N]));
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const toPctMap = (scores: Record<string, number>) =>
      Object.fromEntries(nodeIds.map((id) => [id, Math.round(scores[id] * 1000) / 10]));

    const sortedRanking = (scores: Record<string, number>) =>
      [...nodeIds]
        .sort((a, b) => scores[b] - scores[a])
        .map((id, idx) => `#${idx + 1} ${nodeLabels[id]} (${(scores[id] * 100).toFixed(1)}%)`);

    steps.push({
      index: 0,
      phase: 'Init PageRank',
      action: `Distribution uniforme 1/${N} = ${(100 / N).toFixed(1)}%`,
      detail: `Facteur d'amortissement d = 0.85 · ${N} pages web.`,
      visitedNodes: [],
      frontierNodes: nodeIds,
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: toPctMap(pr),
      predecessors: {},
      structureLabel: 'Classement PageRank (%)',
      structureItems: sortedRanking(pr),
    });

    for (let it = 1; it <= 12; it++) {
      const next: Record<string, number> = {};
      let danglingSum = 0;
      for (const id of nodeIds) {
        if ((outAdj.get(id)?.length ?? 0) === 0) danglingSum += pr[id];
      }
      let delta = 0;
      for (const id of nodeIds) {
        let sumIn = 0;
        for (const u of inAdj.get(id) ?? []) {
          const deg = outAdj.get(u)?.length ?? 1;
          sumIn += pr[u] / deg;
        }
        next[id] = (1 - d) / N + d * (sumIn + danglingSum / N);
        delta += Math.abs(next[id] - pr[id]);
      }
      pr = next;
      const topId = [...nodeIds].sort((a, b) => pr[b] - pr[a])[0];
      const topEdges = graph.edges.filter((e) => e.to === topId).map((e) => e.id);

      steps.push({
        index: steps.length,
        phase: `Itération #${it}/12`,
        action: `Leader : ${nodeLabels[topId]} (${(pr[topId] * 100).toFixed(1)}%) · Δ=${delta.toFixed(4)}`,
        detail: `PR(u) = (1-d)/N + d·Σ PR(v)/deg⁺(v) · Résidu L1 = ${delta.toFixed(5)}.`,
        currentNode: topId,
        visitedNodes: nodeIds,
        frontierNodes: [],
        activeEdgeIds: topEdges,
        selectedEdgeIds: topEdges,
        pathNodeIds: [topId],
        pathEdgeIds: [],
        distances: toPctMap(pr),
        predecessors: {},
        structureLabel: 'Top PageRank (%)',
        structureItems: sortedRanking(pr),
      });

      rows.push({
        step: `It.${it}`,
        chosen: `${nodeLabels[topId]} (Δ=${delta.toFixed(3)})`,
        fixedNodeId: topId,
        stepIndex: steps.length - 1,
        values: Object.fromEntries(nodeIds.map((id) => [id, `${(pr[id] * 100).toFixed(1)}%`])),
      });
    }

    const ranked = [...nodeIds].sort((a, b) => pr[b] - pr[a]);
    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: ranked,
      finalCost: Math.round(pr[ranked[0]] * 1000) / 10,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 6. HAMILTONIAN PATH / CYCLE (BACKTRACKING WITH PRUNING) ────────────────
  const adj = new Map<string, Array<{ to: string; edgeId: string }>>();
  for (const id of nodeIds) adj.set(id, []);
  for (const e of graph.edges) {
    adj.get(e.from)?.push({ to: e.to, edgeId: e.id });
    if (!isEdgeDirected(e, graph.directed)) adj.get(e.to)?.push({ to: e.from, edgeId: e.id });
  }
  // Heuristic: explore lower-degree neighbors first (Warnsdorff-style pruning)
  for (const list of adj.values()) {
    list.sort((a, b) => (adj.get(a.to)?.length ?? 0) - (adj.get(b.to)?.length ?? 0));
  }

  const visited = new Set<string>([src]);
  const pathNodes: string[] = [src];
  const pathEdges: string[] = [];
  const steps: GraphTraceStep[] = [];
  const rows: IterationTableRow[] = [];
  let backtracks = 0;
  let foundPath: string[] | null = null;
  let foundEdges: string[] | null = null;
  let isCycle = false;
  let budget = 0;

  const bt = (u: string): boolean => {
    budget++;
    if (budget > 3500) return false;

    if (pathNodes.length === nodeIds.length) {
      foundPath = [...pathNodes];
      foundEdges = [...pathEdges];
      const closing = (adj.get(u) ?? []).find((e) => e.to === src);
      if (closing) {
        isCycle = true;
        foundPath.push(src);
        foundEdges.push(closing.edgeId);
      }
      return true;
    }

    for (const e of adj.get(u) ?? []) {
      if (visited.has(e.to)) continue;
      visited.add(e.to);
      pathNodes.push(e.to);
      pathEdges.push(e.edgeId);
      if (steps.length < 100) {
        steps.push({
          index: steps.length,
          phase: `Profondeur ${pathNodes.length}/${nodeIds.length}`,
          action: `Avance → ${nodeLabels[e.to]}`,
          detail: `Chemin candidat : ${pathNodes.map((id) => nodeLabels[id]).join(' → ')}.`,
          currentNode: e.to,
          visitedNodes: [...pathNodes],
          frontierNodes: [],
          activeEdgeIds: [e.edgeId],
          selectedEdgeIds: [...pathEdges],
          pathNodeIds: [...pathNodes],
          pathEdgeIds: [...pathEdges],
          distances: {},
          predecessors: {},
          structureLabel: `Pile Hamilton (${backtracks} retours)`,
          structureItems: pathNodes.map((id) => nodeLabels[id]),
        });
      }
      if (bt(e.to)) return true;
      visited.delete(e.to);
      pathNodes.pop();
      pathEdges.pop();
      backtracks++;
    }
    return false;
  };

  bt(src);

  if (!foundPath || !foundEdges) {
    return empty(`Aucun chemin hamiltonien trouvé depuis ${nodeLabels[src]} (${backtracks} retours sur trace).`);
  }

  const fPath: string[] = foundPath;
  const fEdges: string[] = foundEdges;

  steps.push({
    index: steps.length,
    phase: isCycle ? 'Cycle Hamiltonien trouvé !' : 'Chemin Hamiltonien trouvé !',
    action: `${fPath.map((id) => nodeLabels[id]).join(' → ')}`,
    detail: `Visite chaque sommet exactement une fois (${backtracks} retour(s) sur trace avec élagage).`,
    visitedNodes: fPath,
    frontierNodes: [],
    activeEdgeIds: [],
    selectedEdgeIds: fEdges,
    pathNodeIds: fPath,
    pathEdgeIds: fEdges,
    distances: {},
    predecessors: {},
    structureLabel: isCycle ? 'Cycle Hamiltonien' : 'Chemin Hamiltonien',
    structureItems: fPath.map((id) => nodeLabels[id]),
  });

  rows.push({
    step: isCycle ? 'Cycle' : 'Chemin',
    chosen: `${backtracks} backtrack(s)`,
    values: Object.fromEntries(nodeIds.map((id) => [id, `#${fPath.indexOf(id) + 1}`])),
  });

  return {
    algo,
    meta,
    hamiltonianPath: fPath,
    isHamiltonianCycle: isCycle,
    steps,
    iterationTable: { nodeIds, nodeLabels, rows },
    finalPath: fPath,
    finalCost: fEdges.length,
    adjacencyMatrix,
    adjacencyList,
  };
}

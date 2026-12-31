export interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  weight: number;
  /** Optional per-edge orientation override: true = directed (from -> to), false = bidirectional (from <-> to). */
  directed?: boolean;
}

export function isEdgeDirected(edge: GraphEdge, graphDirected: boolean): boolean {
  return edge.directed !== undefined ? edge.directed : graphDirected;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  directed: boolean;
}

export type GraphAlgoId =
  | 'dijkstra'
  | 'bellman_ford'
  | 'astar'
  | 'bfs'
  | 'dfs'
  | 'prim'
  | 'kruskal'
  | 'topo_kahn'
  | 'tarjan_scc'
  | 'edmonds_karp'
  | 'floyd_warshall';

export interface GraphAlgoMeta {
  id: GraphAlgoId;
  name: string;
  short: string;
  category: 'shortest' | 'traversal' | 'mst' | 'structure';
  complexityTime: string;
  complexitySpace: string;
  supportsNegative: boolean;
  needsTarget: boolean;
  description: string;
}

export const GRAPH_ALGO_META: Record<GraphAlgoId, GraphAlgoMeta> = {
  dijkstra: {
    id: 'dijkstra',
    name: 'Dijkstra (Plus court chemin)',
    short: 'Dijkstra',
    category: 'shortest',
    complexityTime: 'O((V + E) log V)',
    complexitySpace: 'O(V)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Plus court chemin depuis une source dans un graphe à poids positifs ou nuls via file de priorité.',
  },
  bellman_ford: {
    id: 'bellman_ford',
    name: 'Bellman-Ford (Poids négatifs)',
    short: 'Bellman-Ford',
    category: 'shortest',
    complexityTime: 'O(V · E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: true,
    description: 'Plus court chemin acceptant des poids négatifs et détectant les cycles absorbants négatifs.',
  },
  astar: {
    id: 'astar',
    name: 'A* (Heuristique admissible)',
    short: 'A*',
    category: 'shortest',
    complexityTime: 'O(E log V)',
    complexitySpace: 'O(V)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Recherche guidée par f(n) = g(n) + h(n) avec heuristique géométrique admissible sur les coordonnées.',
  },
  floyd_warshall: {
    id: 'floyd_warshall',
    name: 'Floyd-Warshall (Toutes paires)',
    short: 'Floyd-Warshall',
    category: 'shortest',
    complexityTime: 'O(V³)',
    complexitySpace: 'O(V²)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Calcule simultanément les plus courts chemins entre toutes les paires de sommets (programmation dynamique).',
  },
  bfs: {
    id: 'bfs',
    name: 'BFS (Parcours en largeur)',
    short: 'BFS',
    category: 'traversal',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: true,
    description: 'Explore le graphe niveau par niveau avec une file FIFO ; trouve le plus court chemin en nombre d’arêtes.',
  },
  dfs: {
    id: 'dfs',
    name: 'DFS (Parcours en profondeur)',
    short: 'DFS',
    category: 'traversal',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: true,
    description: 'Explore le plus loin possible le long de chaque branche via une pile LIFO avant de revenir en arrière.',
  },
  prim: {
    id: 'prim',
    name: 'Prim (Arbre Couvrant Minimal)',
    short: 'Prim MST',
    category: 'mst',
    complexityTime: 'O((V + E) log V)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Fait croître un Arbre Couvrant Minimal (MST) à partir d’un sommet source en ajoutant l’arête de poids minimal.',
  },
  kruskal: {
    id: 'kruskal',
    name: 'Kruskal (MST + Union-Find)',
    short: 'Kruskal MST',
    category: 'mst',
    complexityTime: 'O(E log E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Trie toutes les arêtes par poids croissant et les fusionne via Union-Find sans créer de cycle.',
  },
  topo_kahn: {
    id: 'topo_kahn',
    name: 'Tri Topologique (Kahn)',
    short: 'Tri Topo.',
    category: 'structure',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Ordonne les sommets d’un graphe orienté acyclique (DAG) par degrés entrants et détecte les cycles.',
  },
  tarjan_scc: {
    id: 'tarjan_scc',
    name: 'Tarjan (Composantes Fort. Connexes)',
    short: 'Tarjan SCC',
    category: 'structure',
    complexityTime: 'O(V + E)',
    complexitySpace: 'O(V)',
    supportsNegative: true,
    needsTarget: false,
    description: 'Identifie toutes les Composantes Fortement Connexes (SCC) d’un graphe orienté en un seul parcours DFS.',
  },
  edmonds_karp: {
    id: 'edmonds_karp',
    name: 'Edmonds-Karp (Flux Maximal)',
    short: 'Flux Max',
    category: 'structure',
    complexityTime: 'O(V · E²)',
    complexitySpace: 'O(V²)',
    supportsNegative: false,
    needsTarget: true,
    description: 'Algorithme de Ford-Fulkerson avec BFS trouvant le flot maximal entre une source et un puits.',
  },
};

export interface FloydSnapshot {
  kIndex: number;
  kLabel: string;
  labels: string[];
  dist: number[][];
  next: (string | null)[][];
}

export interface GraphTraceStep {
  index: number;
  phase: string;
  action: string;
  detail: string;
  currentNode?: string;
  visitedNodes: string[];
  frontierNodes: string[];
  activeEdgeIds: string[];
  selectedEdgeIds: string[];
  pathNodeIds: string[];
  pathEdgeIds: string[];
  distances: Record<string, number>;
  predecessors: Record<string, string | null>;
  heuristicG?: Record<string, number>;
  heuristicH?: Record<string, number>;
  heuristicF?: Record<string, number>;
  structureLabel: string;
  structureItems: string[];
  flowMap?: Record<string, number>;
  sccGroups?: Record<string, number>;
  floydMatrix?: FloydSnapshot;
}

export type AnyGraphAlgoId =
  | GraphAlgoId
  | 'johnson'
  | 'spfa'
  | 'bfs01'
  | 'yen_k'
  | 'bridges_articulation'
  | 'kosaraju_scc'
  | 'min_cut'
  | 'push_relabel'
  | 'bipartite_matching'
  | 'chu_liu_edmonds'
  | 'welsh_powell'
  | 'hierholzer'
  | 'hamiltonian'
  | 'bi_astar'
  | 'pagerank';

export interface IterationTableRow {
  step: string;
  chosen: string;
  /** ID of the vertex permanently fixed at this iteration (highlighted in bold). */
  fixedNodeId?: string;
  /** IDs of vertices already fixed in earlier rows (left blank in cascade mode). */
  alreadyFixedIds?: string[];
  /** Optional full values snapshot including already-fixed vertices (for "Complet" toggle). */
  fullValues?: Record<string, string>;
  /** Optional index into trace.steps so clicking the row jumps directly to this iteration. */
  stepIndex?: number;
  values: Record<string, string>;
}

export interface GraphTraceResult {
  algo: GraphAlgoId;
  meta: GraphAlgoMeta;
  error?: string;
  warning?: string;
  steps: GraphTraceStep[];
  iterationTable: {
    nodeIds: string[];
    nodeLabels: Record<string, string>;
    rows: IterationTableRow[];
  };
  finalPath: string[];
  finalCost: number | null;
  totalMstWeight?: number;
  maxFlow?: number;
  topoOrder?: string[];
  sccList?: string[][];
  hasNegativeCycle?: boolean;
  adjacencyMatrix: { labels: string[]; nodeIds: string[]; matrix: (number | null)[][] };
  adjacencyList: Array<{ nodeId: string; label: string; neighbors: Array<{ toId: string; toLabel: string; weight: number }> }>;
}

export interface GraphPreset {
  id: string;
  name: string;
  category: 'shortest' | 'traversal' | 'mst' | 'structure';
  recommendedAlgo: AnyGraphAlgoId;
  defaultSource: string;
  defaultTarget: string;
  graph: GraphData;
}

export const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: 'classic_dijkstra',
    name: 'Cours Classique (Dijkstra / A*)',
    category: 'shortest',
    recommendedAlgo: 'dijkstra',
    defaultSource: 'A',
    defaultTarget: 'G',
    graph: {
      directed: false,
      nodes: [
        { id: 'A', label: 'A', x: 90, y: 185 },
        { id: 'B', label: 'B', x: 230, y: 80 },
        { id: 'C', label: 'C', x: 230, y: 290 },
        { id: 'D', label: 'D', x: 390, y: 185 },
        { id: 'E', label: 'E', x: 540, y: 80 },
        { id: 'F', label: 'F', x: 540, y: 290 },
        { id: 'G', label: 'G', x: 690, y: 185 },
      ],
      edges: [
        { id: 'e1', from: 'A', to: 'B', weight: 4 },
        { id: 'e2', from: 'A', to: 'C', weight: 2 },
        { id: 'e3', from: 'B', to: 'C', weight: 1 },
        { id: 'e4', from: 'B', to: 'D', weight: 5 },
        { id: 'e5', from: 'C', to: 'D', weight: 8 },
        { id: 'e6', from: 'C', to: 'F', weight: 10 },
        { id: 'e7', from: 'D', to: 'E', weight: 2 },
        { id: 'e8', from: 'D', to: 'F', weight: 3 },
        { id: 'e9', from: 'E', to: 'G', weight: 6 },
        { id: 'e10', from: 'F', to: 'G', weight: 2 },
        { id: 'e11', from: 'B', to: 'E', weight: 9 },
      ],
    },
  },
  {
    id: 'bellman_negative',
    name: 'Poids Négatifs (Bellman-Ford)',
    category: 'shortest',
    recommendedAlgo: 'bellman_ford',
    defaultSource: 'S',
    defaultTarget: 'E',
    graph: {
      directed: true,
      nodes: [
        { id: 'S', label: 'S', x: 85, y: 185 },
        { id: 'A', label: 'A', x: 245, y: 80 },
        { id: 'B', label: 'B', x: 245, y: 290 },
        { id: 'C', label: 'C', x: 455, y: 80 },
        { id: 'D', label: 'D', x: 455, y: 290 },
        { id: 'E', label: 'E', x: 660, y: 185 },
      ],
      edges: [
        { id: 'n1', from: 'S', to: 'A', weight: 6 },
        { id: 'n2', from: 'S', to: 'B', weight: 7 },
        { id: 'n3', from: 'A', to: 'C', weight: 5 },
        { id: 'n4', from: 'A', to: 'D', weight: -4 },
        { id: 'n5', from: 'A', to: 'B', weight: 8 },
        { id: 'n6', from: 'B', to: 'C', weight: -3 },
        { id: 'n7', from: 'B', to: 'D', weight: 9 },
        { id: 'n8', from: 'C', to: 'A', weight: -2 },
        { id: 'n9', from: 'D', to: 'E', weight: 7 },
        { id: 'n10', from: 'C', to: 'E', weight: 4 },
      ],
    },
  },
  {
    id: 'neg_cycle',
    name: 'Cycle Absorbant Négatif',
    category: 'shortest',
    recommendedAlgo: 'bellman_ford',
    defaultSource: 'A',
    defaultTarget: 'D',
    graph: {
      directed: true,
      nodes: [
        { id: 'A', label: 'A', x: 110, y: 185 },
        { id: 'B', label: 'B', x: 310, y: 90 },
        { id: 'C', label: 'C', x: 470, y: 270 },
        { id: 'D', label: 'D', x: 660, y: 185 },
      ],
      edges: [
        { id: 'c1', from: 'A', to: 'B', weight: 4 },
        { id: 'c2', from: 'B', to: 'C', weight: 3 },
        { id: 'c3', from: 'C', to: 'B', weight: -7 },
        { id: 'c4', from: 'C', to: 'D', weight: 2 },
      ],
    },
  },
  {
    id: 'mst_network',
    name: 'Réseau Fibre / MST (Kruskal & Prim)',
    category: 'mst',
    recommendedAlgo: 'kruskal',
    defaultSource: 'N1',
    defaultTarget: 'N8',
    graph: {
      directed: false,
      nodes: [
        { id: 'N1', label: 'N1', x: 90, y: 185 },
        { id: 'N2', label: 'N2', x: 220, y: 75 },
        { id: 'N3', label: 'N3', x: 220, y: 295 },
        { id: 'N4', label: 'N4', x: 380, y: 75 },
        { id: 'N5', label: 'N5', x: 380, y: 185 },
        { id: 'N6', label: 'N6', x: 380, y: 295 },
        { id: 'N7', label: 'N7', x: 560, y: 115 },
        { id: 'N8', label: 'N8', x: 675, y: 235 },
      ],
      edges: [
        { id: 'm1', from: 'N1', to: 'N2', weight: 4 },
        { id: 'm2', from: 'N1', to: 'N3', weight: 8 },
        { id: 'm3', from: 'N2', to: 'N3', weight: 11 },
        { id: 'm4', from: 'N2', to: 'N4', weight: 8 },
        { id: 'm5', from: 'N3', to: 'N5', weight: 7 },
        { id: 'm6', from: 'N3', to: 'N6', weight: 1 },
        { id: 'm7', from: 'N4', to: 'N5', weight: 2 },
        { id: 'm8', from: 'N5', to: 'N6', weight: 6 },
        { id: 'm9', from: 'N4', to: 'N7', weight: 7 },
        { id: 'm10', from: 'N6', to: 'N8', weight: 2 },
        { id: 'm11', from: 'N7', to: 'N8', weight: 9 },
        { id: 'm12', from: 'N4', to: 'N8', weight: 14 },
      ],
    },
  },
  {
    id: 'dag_tasks',
    name: 'DAG Ordonnancement (Tri Topo)',
    category: 'structure',
    recommendedAlgo: 'topo_kahn',
    defaultSource: 'T1',
    defaultTarget: 'T7',
    graph: {
      directed: true,
      nodes: [
        { id: 'T1', label: 'T1', x: 95, y: 105 },
        { id: 'T2', label: 'T2', x: 95, y: 265 },
        { id: 'T3', label: 'T3', x: 265, y: 105 },
        { id: 'T4', label: 'T4', x: 265, y: 265 },
        { id: 'T5', label: 'T5', x: 455, y: 185 },
        { id: 'T6', label: 'T6', x: 605, y: 105 },
        { id: 'T7', label: 'T7', x: 670, y: 245 },
      ],
      edges: [
        { id: 'd1', from: 'T1', to: 'T3', weight: 1 },
        { id: 'd2', from: 'T2', to: 'T3', weight: 1 },
        { id: 'd3', from: 'T2', to: 'T4', weight: 1 },
        { id: 'd4', from: 'T3', to: 'T5', weight: 1 },
        { id: 'd5', from: 'T4', to: 'T5', weight: 1 },
        { id: 'd6', from: 'T5', to: 'T6', weight: 1 },
        { id: 'd7', from: 'T5', to: 'T7', weight: 1 },
        { id: 'd8', from: 'T6', to: 'T7', weight: 1 },
      ],
    },
  },
  {
    id: 'flow_clrs',
    name: 'Réseau de Flux (CLRS Max=23)',
    category: 'structure',
    recommendedAlgo: 'edmonds_karp',
    defaultSource: 'S',
    defaultTarget: 'T',
    graph: {
      directed: true,
      nodes: [
        { id: 'S', label: 'S', x: 85, y: 185 },
        { id: 'V1', label: 'V1', x: 260, y: 85 },
        { id: 'V2', label: 'V2', x: 260, y: 285 },
        { id: 'V3', label: 'V3', x: 485, y: 85 },
        { id: 'V4', label: 'V4', x: 485, y: 285 },
        { id: 'T', label: 'T', x: 675, y: 185 },
      ],
      edges: [
        { id: 'fl1', from: 'S', to: 'V1', weight: 16 },
        { id: 'fl2', from: 'S', to: 'V2', weight: 13 },
        { id: 'fl3', from: 'V1', to: 'V3', weight: 12 },
        { id: 'fl4', from: 'V2', to: 'V1', weight: 4 },
        { id: 'fl5', from: 'V2', to: 'V4', weight: 14 },
        { id: 'fl6', from: 'V3', to: 'V2', weight: 9 },
        { id: 'fl7', from: 'V3', to: 'T', weight: 20 },
        { id: 'fl8', from: 'V4', to: 'V3', weight: 7 },
        { id: 'fl9', from: 'V4', to: 'T', weight: 4 },
      ],
    },
  },
  {
    id: 'scc_tarjan',
    name: 'Composantes Fort. Connexes (Tarjan)',
    category: 'structure',
    recommendedAlgo: 'tarjan_scc',
    defaultSource: 'A',
    defaultTarget: 'H',
    graph: {
      directed: true,
      nodes: [
        { id: 'A', label: 'A', x: 95, y: 110 },
        { id: 'B', label: 'B', x: 235, y: 75 },
        { id: 'C', label: 'C', x: 180, y: 255 },
        { id: 'D', label: 'D', x: 375, y: 120 },
        { id: 'E', label: 'E', x: 495, y: 85 },
        { id: 'F', label: 'F', x: 455, y: 265 },
        { id: 'G', label: 'G', x: 645, y: 125 },
        { id: 'H', label: 'H', x: 645, y: 265 },
      ],
      edges: [
        { id: 's1', from: 'A', to: 'B', weight: 1 },
        { id: 's2', from: 'B', to: 'C', weight: 1 },
        { id: 's3', from: 'C', to: 'A', weight: 1 },
        { id: 's4', from: 'B', to: 'D', weight: 1 },
        { id: 's5', from: 'D', to: 'E', weight: 1 },
        { id: 's6', from: 'E', to: 'F', weight: 1 },
        { id: 's7', from: 'F', to: 'D', weight: 1 },
        { id: 's8', from: 'E', to: 'G', weight: 1 },
        { id: 's9', from: 'G', to: 'H', weight: 1 },
        { id: 's10', from: 'H', to: 'G', weight: 1 },
      ],
    },
  },
  // ── Additional presets covering ALL 24 graph algorithms ───────────────────
  {
    id: 'microservices_dijkstra',
    name: 'Microservices API (Dijkstra GW → Pay)',
    category: 'shortest',
    recommendedAlgo: 'dijkstra',
    defaultSource: 'GW',
    defaultTarget: 'Pay',
    graph: {
      directed: true,
      nodes: [
        { id: 'GW', label: 'GW', x: 85, y: 185 },
        { id: 'Auth', label: 'Auth', x: 215, y: 80 },
        { id: 'Cat', label: 'Cat', x: 215, y: 290 },
        { id: 'Users', label: 'Users', x: 385, y: 115 },
        { id: 'Cache', label: 'Cache', x: 385, y: 265 },
        { id: 'DB', label: 'DB', x: 555, y: 185 },
        { id: 'Pay', label: 'Pay', x: 695, y: 185 },
      ],
      edges: [
        { id: 'ms1', from: 'GW', to: 'Auth', weight: 4 },
        { id: 'ms2', from: 'GW', to: 'Cat', weight: 8 },
        { id: 'ms3', from: 'GW', to: 'Users', weight: 15 },
        { id: 'ms4', from: 'Auth', to: 'Users', weight: 5 },
        { id: 'ms5', from: 'Auth', to: 'Cache', weight: 12 },
        { id: 'ms6', from: 'Cat', to: 'Cache', weight: 2 },
        { id: 'ms7', from: 'Cat', to: 'DB', weight: 14 },
        { id: 'ms8', from: 'Users', to: 'DB', weight: 6 },
        { id: 'ms9', from: 'Users', to: 'Pay', weight: 20 },
        { id: 'ms10', from: 'Cache', to: 'DB', weight: 4 },
        { id: 'ms11', from: 'Cache', to: 'Pay', weight: 10 },
        { id: 'ms12', from: 'DB', to: 'Pay', weight: 3 },
      ],
    },
  },
  {
    id: 'astar_cities',
    name: 'Carte Routière (A* Paris → Nice)',
    category: 'shortest',
    recommendedAlgo: 'astar',
    defaultSource: 'Paris',
    defaultTarget: 'Nice',
    graph: {
      directed: false,
      nodes: [
        { id: 'Paris', label: 'Paris', x: 105, y: 105 },
        { id: 'Lille', label: 'Lille', x: 215, y: 42 },
        { id: 'Orleans', label: 'Orléans', x: 170, y: 215 },
        { id: 'Dijon', label: 'Dijon', x: 345, y: 125 },
        { id: 'Limoges', label: 'Limoges', x: 255, y: 310 },
        { id: 'Lyon', label: 'Lyon', x: 470, y: 195 },
        { id: 'Toulouse', label: 'Toulouse', x: 415, y: 325 },
        { id: 'Marseille', label: 'Marseille', x: 585, y: 295 },
        { id: 'Nice', label: 'Nice', x: 695, y: 235 },
      ],
      edges: [
        { id: 'as1', from: 'Paris', to: 'Lille', weight: 3 },
        { id: 'as2', from: 'Paris', to: 'Orleans', weight: 3 },
        { id: 'as3', from: 'Paris', to: 'Dijon', weight: 5 },
        { id: 'as4', from: 'Lille', to: 'Dijon', weight: 6 },
        { id: 'as5', from: 'Orleans', to: 'Limoges', weight: 4 },
        { id: 'as6', from: 'Orleans', to: 'Dijon', weight: 5 },
        { id: 'as7', from: 'Dijon', to: 'Lyon', weight: 4 },
        { id: 'as8', from: 'Limoges', to: 'Toulouse', weight: 5 },
        { id: 'as9', from: 'Limoges', to: 'Lyon', weight: 6 },
        { id: 'as10', from: 'Lyon', to: 'Marseille', weight: 5 },
        { id: 'as11', from: 'Toulouse', to: 'Marseille', weight: 6 },
        { id: 'as12', from: 'Lyon', to: 'Nice', weight: 7 },
        { id: 'as13', from: 'Marseille', to: 'Nice', weight: 3 },
      ],
    },
  },
  {
    id: 'spfa_shortcut',
    name: 'Réseau Creux à Remises (SPFA)',
    category: 'shortest',
    recommendedAlgo: 'spfa',
    defaultSource: 'S',
    defaultTarget: 'F',
    graph: {
      directed: true,
      nodes: [
        { id: 'S', label: 'S', x: 85, y: 185 },
        { id: 'A', label: 'A', x: 225, y: 85 },
        { id: 'B', label: 'B', x: 225, y: 285 },
        { id: 'C', label: 'C', x: 405, y: 85 },
        { id: 'D', label: 'D', x: 405, y: 285 },
        { id: 'E', label: 'E', x: 555, y: 185 },
        { id: 'F', label: 'F', x: 695, y: 185 },
      ],
      edges: [
        { id: 'sp1', from: 'S', to: 'A', weight: 5 },
        { id: 'sp2', from: 'S', to: 'B', weight: 2 },
        { id: 'sp3', from: 'B', to: 'A', weight: -1 },
        { id: 'sp4', from: 'A', to: 'C', weight: 4 },
        { id: 'sp5', from: 'B', to: 'D', weight: 6 },
        { id: 'sp6', from: 'C', to: 'D', weight: -3 },
        { id: 'sp7', from: 'C', to: 'E', weight: 5 },
        { id: 'sp8', from: 'D', to: 'E', weight: 2 },
        { id: 'sp9', from: 'E', to: 'F', weight: 3 },
        { id: 'sp10', from: 'A', to: 'E', weight: 9 },
      ],
    },
  },
  {
    id: 'bfs01_metro',
    name: 'Métro Express 0 / Transfert 1 (0-1 BFS)',
    category: 'shortest',
    recommendedAlgo: 'bfs01',
    defaultSource: 'Gare',
    defaultTarget: 'Aero',
    graph: {
      directed: false,
      nodes: [
        { id: 'Gare', label: 'Gare', x: 85, y: 185 },
        { id: 'Nord', label: 'Nord', x: 220, y: 75 },
        { id: 'Centre', label: 'Centre', x: 235, y: 205 },
        { id: 'Sud', label: 'Sud', x: 220, y: 315 },
        { id: 'Est', label: 'Est', x: 410, y: 85 },
        { id: 'Hub', label: 'Hub', x: 420, y: 215 },
        { id: 'Parc', label: 'Parc', x: 575, y: 105 },
        { id: 'Port', label: 'Port', x: 565, y: 300 },
        { id: 'Aero', label: 'Aéro', x: 695, y: 195 },
      ],
      edges: [
        { id: 'b01', from: 'Gare', to: 'Nord', weight: 0 },
        { id: 'b02', from: 'Gare', to: 'Centre', weight: 1 },
        { id: 'b03', from: 'Gare', to: 'Sud', weight: 1 },
        { id: 'b04', from: 'Nord', to: 'Est', weight: 1 },
        { id: 'b05', from: 'Nord', to: 'Centre', weight: 1 },
        { id: 'b06', from: 'Centre', to: 'Hub', weight: 0 },
        { id: 'b07', from: 'Sud', to: 'Port', weight: 0 },
        { id: 'b08', from: 'Est', to: 'Parc', weight: 0 },
        { id: 'b09', from: 'Est', to: 'Hub', weight: 1 },
        { id: 'b10', from: 'Hub', to: 'Parc', weight: 1 },
        { id: 'b11', from: 'Hub', to: 'Port', weight: 1 },
        { id: 'b12', from: 'Parc', to: 'Aero', weight: 0 },
        { id: 'b13', from: 'Port', to: 'Aero', weight: 1 },
      ],
    },
  },
  {
    id: 'yen_routes',
    name: 'Itinéraires Multi-Ponts (Yen Top-K)',
    category: 'shortest',
    recommendedAlgo: 'yen_k',
    defaultSource: 'HubA',
    defaultTarget: 'HubB',
    graph: {
      directed: false,
      nodes: [
        { id: 'HubA', label: 'HubA', x: 85, y: 185 },
        { id: 'P1', label: 'P1', x: 255, y: 75 },
        { id: 'P2', label: 'P2', x: 255, y: 185 },
        { id: 'P3', label: 'P3', x: 255, y: 295 },
        { id: 'Q1', label: 'Q1', x: 515, y: 75 },
        { id: 'Q2', label: 'Q2', x: 515, y: 185 },
        { id: 'Q3', label: 'Q3', x: 515, y: 295 },
        { id: 'HubB', label: 'HubB', x: 695, y: 185 },
      ],
      edges: [
        { id: 'y1', from: 'HubA', to: 'P1', weight: 3 },
        { id: 'y2', from: 'HubA', to: 'P2', weight: 2 },
        { id: 'y3', from: 'HubA', to: 'P3', weight: 4 },
        { id: 'y4', from: 'P1', to: 'Q1', weight: 4 },
        { id: 'y5', from: 'P2', to: 'Q2', weight: 5 },
        { id: 'y6', from: 'P3', to: 'Q3', weight: 3 },
        { id: 'y7', from: 'P1', to: 'P2', weight: 2 },
        { id: 'y8', from: 'P2', to: 'P3', weight: 2 },
        { id: 'y9', from: 'Q1', to: 'Q2', weight: 2 },
        { id: 'y10', from: 'Q2', to: 'Q3', weight: 2 },
        { id: 'y11', from: 'P2', to: 'Q1', weight: 4 },
        { id: 'y12', from: 'P2', to: 'Q3', weight: 4 },
        { id: 'y13', from: 'Q1', to: 'HubB', weight: 3 },
        { id: 'y14', from: 'Q2', to: 'HubB', weight: 2 },
        { id: 'y15', from: 'Q3', to: 'HubB', weight: 4 },
      ],
    },
  },
  {
    id: 'floyd_matrix',
    name: 'Matrice Toutes Paires CLRS (Floyd-Warshall)',
    category: 'shortest',
    recommendedAlgo: 'floyd_warshall',
    defaultSource: 'V1',
    defaultTarget: 'V3',
    graph: {
      directed: true,
      nodes: [
        { id: 'V1', label: 'V1', x: 130, y: 185 },
        { id: 'V2', label: 'V2', x: 300, y: 75 },
        { id: 'V3', label: 'V3', x: 545, y: 75 },
        { id: 'V4', label: 'V4', x: 545, y: 295 },
        { id: 'V5', label: 'V5', x: 300, y: 295 },
      ],
      edges: [
        { id: 'fw1', from: 'V1', to: 'V2', weight: 3 },
        { id: 'fw2', from: 'V1', to: 'V3', weight: 8 },
        { id: 'fw3', from: 'V1', to: 'V5', weight: -4 },
        { id: 'fw4', from: 'V2', to: 'V4', weight: 1 },
        { id: 'fw5', from: 'V2', to: 'V5', weight: 7 },
        { id: 'fw6', from: 'V3', to: 'V2', weight: 4 },
        { id: 'fw7', from: 'V4', to: 'V1', weight: 2 },
        { id: 'fw8', from: 'V4', to: 'V3', weight: -5 },
        { id: 'fw9', from: 'V5', to: 'V4', weight: 6 },
      ],
    },
  },
  {
    id: 'johnson_reweight',
    name: 'Repondération Potentiels h(v) (Johnson)',
    category: 'shortest',
    recommendedAlgo: 'johnson',
    defaultSource: 'N1',
    defaultTarget: 'N6',
    graph: {
      directed: true,
      nodes: [
        { id: 'N1', label: 'N1', x: 95, y: 185 },
        { id: 'N2', label: 'N2', x: 265, y: 80 },
        { id: 'N3', label: 'N3', x: 265, y: 290 },
        { id: 'N4', label: 'N4', x: 485, y: 80 },
        { id: 'N5', label: 'N5', x: 485, y: 290 },
        { id: 'N6', label: 'N6', x: 675, y: 185 },
      ],
      edges: [
        { id: 'jn1', from: 'N1', to: 'N2', weight: 4 },
        { id: 'jn2', from: 'N1', to: 'N3', weight: 9 },
        { id: 'jn3', from: 'N2', to: 'N4', weight: -2 },
        { id: 'jn4', from: 'N3', to: 'N2', weight: -3 },
        { id: 'jn5', from: 'N3', to: 'N5', weight: 5 },
        { id: 'jn6', from: 'N4', to: 'N5', weight: 2 },
        { id: 'jn7', from: 'N4', to: 'N6', weight: 6 },
        { id: 'jn8', from: 'N5', to: 'N6', weight: -1 },
        { id: 'jn9', from: 'N2', to: 'N5', weight: 8 },
      ],
    },
  },
  {
    id: 'bfs_levels',
    name: 'Ondes par Niveaux 0→3 (BFS)',
    category: 'traversal',
    recommendedAlgo: 'bfs',
    defaultSource: 'Root',
    defaultTarget: 'L3c',
    graph: {
      directed: false,
      nodes: [
        { id: 'Root', label: 'Root', x: 90, y: 185 },
        { id: 'L1a', label: 'L1a', x: 250, y: 105 },
        { id: 'L1b', label: 'L1b', x: 250, y: 265 },
        { id: 'L2a', label: 'L2a', x: 445, y: 65 },
        { id: 'L2b', label: 'L2b', x: 445, y: 185 },
        { id: 'L2c', label: 'L2c', x: 445, y: 305 },
        { id: 'L3a', label: 'L3a', x: 660, y: 80 },
        { id: 'L3b', label: 'L3b', x: 660, y: 185 },
        { id: 'L3c', label: 'L3c', x: 660, y: 295 },
      ],
      edges: [
        { id: 'bf1', from: 'Root', to: 'L1a', weight: 1 },
        { id: 'bf2', from: 'Root', to: 'L1b', weight: 1 },
        { id: 'bf3', from: 'L1a', to: 'L2a', weight: 1 },
        { id: 'bf4', from: 'L1a', to: 'L2b', weight: 1 },
        { id: 'bf5', from: 'L1b', to: 'L2b', weight: 1 },
        { id: 'bf6', from: 'L1b', to: 'L2c', weight: 1 },
        { id: 'bf7', from: 'L2a', to: 'L3a', weight: 1 },
        { id: 'bf8', from: 'L2b', to: 'L3b', weight: 1 },
        { id: 'bf9', from: 'L2c', to: 'L3c', weight: 1 },
        { id: 'bf10', from: 'L3a', to: 'L3b', weight: 1 },
        { id: 'bf11', from: 'L3b', to: 'L3c', weight: 1 },
      ],
    },
  },
  {
    id: 'dfs_branches',
    name: 'Branches & Backtracking (DFS)',
    category: 'traversal',
    recommendedAlgo: 'dfs',
    defaultSource: 'Start',
    defaultTarget: 'Goal',
    graph: {
      directed: false,
      nodes: [
        { id: 'Start', label: 'Start', x: 85, y: 185 },
        { id: 'B1', label: 'B1', x: 230, y: 85 },
        { id: 'B2', label: 'B2', x: 230, y: 285 },
        { id: 'C1', label: 'C1', x: 395, y: 55 },
        { id: 'C2', label: 'C2', x: 395, y: 145 },
        { id: 'C3', label: 'C3', x: 395, y: 285 },
        { id: 'D1', label: 'D1', x: 575, y: 95 },
        { id: 'Goal', label: 'Goal', x: 680, y: 285 },
      ],
      edges: [
        { id: 'df1', from: 'Start', to: 'B1', weight: 1 },
        { id: 'df2', from: 'Start', to: 'B2', weight: 1 },
        { id: 'df3', from: 'B1', to: 'C1', weight: 1 },
        { id: 'df4', from: 'B1', to: 'C2', weight: 1 },
        { id: 'df5', from: 'C1', to: 'D1', weight: 1 },
        { id: 'df6', from: 'C2', to: 'D1', weight: 1 },
        { id: 'df7', from: 'B2', to: 'C3', weight: 1 },
        { id: 'df8', from: 'C3', to: 'Goal', weight: 1 },
        { id: 'df9', from: 'C2', to: 'C3', weight: 1 },
      ],
    },
  },
  {
    id: 'prim_backbone',
    name: 'Dorsale Datacenters (Prim MST)',
    category: 'mst',
    recommendedAlgo: 'prim',
    defaultSource: 'Core',
    defaultTarget: 'Edge2',
    graph: {
      directed: false,
      nodes: [
        { id: 'Core', label: 'Core', x: 95, y: 185 },
        { id: 'DC1', label: 'DC1', x: 265, y: 80 },
        { id: 'DC2', label: 'DC2', x: 265, y: 290 },
        { id: 'POP1', label: 'POP1', x: 465, y: 80 },
        { id: 'POP2', label: 'POP2', x: 465, y: 290 },
        { id: 'Edge1', label: 'Edge1', x: 665, y: 115 },
        { id: 'Edge2', label: 'Edge2', x: 665, y: 260 },
      ],
      edges: [
        { id: 'pm1', from: 'Core', to: 'DC1', weight: 3 },
        { id: 'pm2', from: 'Core', to: 'DC2', weight: 7 },
        { id: 'pm3', from: 'DC1', to: 'DC2', weight: 2 },
        { id: 'pm4', from: 'DC1', to: 'POP1', weight: 6 },
        { id: 'pm5', from: 'DC2', to: 'POP2', weight: 4 },
        { id: 'pm6', from: 'DC1', to: 'POP2', weight: 8 },
        { id: 'pm7', from: 'POP1', to: 'POP2', weight: 3 },
        { id: 'pm8', from: 'POP1', to: 'Edge1', weight: 5 },
        { id: 'pm9', from: 'POP2', to: 'Edge2', weight: 6 },
        { id: 'pm10', from: 'Edge1', to: 'Edge2', weight: 2 },
      ],
    },
  },
  {
    id: 'chu_liu_cycle',
    name: 'Arborescence Orientée avec Cycle (Chu-Liu / Edmonds)',
    category: 'mst',
    recommendedAlgo: 'chu_liu_edmonds',
    defaultSource: 'R',
    defaultTarget: 'E',
    graph: {
      directed: true,
      nodes: [
        { id: 'R', label: 'R', x: 95, y: 185 },
        { id: 'A', label: 'A', x: 285, y: 85 },
        { id: 'B', label: 'B', x: 485, y: 85 },
        { id: 'C', label: 'C', x: 485, y: 285 },
        { id: 'D', label: 'D', x: 285, y: 285 },
        { id: 'E', label: 'E', x: 675, y: 185 },
      ],
      edges: [
        { id: 'cl1', from: 'R', to: 'A', weight: 10 },
        { id: 'cl2', from: 'R', to: 'D', weight: 12 },
        { id: 'cl3', from: 'A', to: 'B', weight: 2 },
        { id: 'cl4', from: 'B', to: 'C', weight: 2 },
        { id: 'cl5', from: 'C', to: 'D', weight: 2 },
        { id: 'cl6', from: 'D', to: 'A', weight: 2 },
        { id: 'cl7', from: 'B', to: 'E', weight: 5 },
        { id: 'cl8', from: 'C', to: 'E', weight: 3 },
      ],
    },
  },
  {
    id: 'scc_kosaraju',
    name: '4 Composantes & Transposé Gᵀ (Kosaraju SCC)',
    category: 'structure',
    recommendedAlgo: 'kosaraju_scc',
    defaultSource: 'A',
    defaultTarget: 'I',
    graph: {
      directed: true,
      nodes: [
        { id: 'A', label: 'A', x: 85, y: 105 },
        { id: 'B', label: 'B', x: 205, y: 65 },
        { id: 'C', label: 'C', x: 155, y: 245 },
        { id: 'D', label: 'D', x: 335, y: 110 },
        { id: 'E', label: 'E', x: 335, y: 260 },
        { id: 'F', label: 'F', x: 495, y: 85 },
        { id: 'G', label: 'G', x: 605, y: 165 },
        { id: 'H', label: 'H', x: 495, y: 275 },
        { id: 'I', label: 'I', x: 705, y: 260 },
      ],
      edges: [
        { id: 'ks1', from: 'A', to: 'B', weight: 1 },
        { id: 'ks2', from: 'B', to: 'C', weight: 1 },
        { id: 'ks3', from: 'C', to: 'A', weight: 1 },
        { id: 'ks4', from: 'B', to: 'D', weight: 1 },
        { id: 'ks5', from: 'D', to: 'E', weight: 1 },
        { id: 'ks6', from: 'E', to: 'D', weight: 1 },
        { id: 'ks7', from: 'D', to: 'F', weight: 1 },
        { id: 'ks8', from: 'F', to: 'G', weight: 1 },
        { id: 'ks9', from: 'G', to: 'H', weight: 1 },
        { id: 'ks10', from: 'H', to: 'F', weight: 1 },
        { id: 'ks11', from: 'G', to: 'I', weight: 1 },
      ],
    },
  },
  {
    id: 'bridges_resilience',
    name: 'Ponts & Points d’Articulation (Résilience)',
    category: 'structure',
    recommendedAlgo: 'bridges_articulation',
    defaultSource: 'A',
    defaultTarget: 'H',
    graph: {
      directed: false,
      nodes: [
        { id: 'A', label: 'A', x: 90, y: 115 },
        { id: 'B', label: 'B', x: 90, y: 265 },
        { id: 'C', label: 'C', x: 235, y: 185 },
        { id: 'D', label: 'D', x: 385, y: 185 },
        { id: 'E', label: 'E', x: 515, y: 85 },
        { id: 'F', label: 'F', x: 605, y: 185 },
        { id: 'G', label: 'G', x: 515, y: 290 },
        { id: 'H', label: 'H', x: 710, y: 185 },
      ],
      edges: [
        { id: 'br1', from: 'A', to: 'B', weight: 1 },
        { id: 'br2', from: 'B', to: 'C', weight: 1 },
        { id: 'br3', from: 'C', to: 'A', weight: 1 },
        { id: 'br4', from: 'C', to: 'D', weight: 1 },
        { id: 'br5', from: 'D', to: 'E', weight: 1 },
        { id: 'br6', from: 'E', to: 'F', weight: 1 },
        { id: 'br7', from: 'F', to: 'G', weight: 1 },
        { id: 'br8', from: 'G', to: 'D', weight: 1 },
        { id: 'br9', from: 'F', to: 'H', weight: 1 },
      ],
    },
  },
  {
    id: 'push_relabel_pipes',
    name: 'Conduites Multi-Goulets (Push-Relabel)',
    category: 'structure',
    recommendedAlgo: 'push_relabel',
    defaultSource: 'S',
    defaultTarget: 'T',
    graph: {
      directed: true,
      nodes: [
        { id: 'S', label: 'S', x: 85, y: 185 },
        { id: 'A', label: 'A', x: 265, y: 85 },
        { id: 'B', label: 'B', x: 265, y: 285 },
        { id: 'C', label: 'C', x: 495, y: 85 },
        { id: 'D', label: 'D', x: 495, y: 285 },
        { id: 'T', label: 'T', x: 685, y: 185 },
      ],
      edges: [
        { id: 'pr1', from: 'S', to: 'A', weight: 15 },
        { id: 'pr2', from: 'S', to: 'B', weight: 12 },
        { id: 'pr3', from: 'A', to: 'C', weight: 6 },
        { id: 'pr4', from: 'A', to: 'B', weight: 4 },
        { id: 'pr5', from: 'B', to: 'D', weight: 8 },
        { id: 'pr6', from: 'C', to: 'D', weight: 5 },
        { id: 'pr7', from: 'C', to: 'T', weight: 10 },
        { id: 'pr8', from: 'D', to: 'T', weight: 7 },
        { id: 'pr9', from: 'D', to: 'A', weight: 3 },
      ],
    },
  },
  {
    id: 'min_cut_bottleneck',
    name: 'Goulet d’Étranglement (Coupe Min s-t & Globale)',
    category: 'structure',
    recommendedAlgo: 'min_cut',
    defaultSource: 'S',
    defaultTarget: 'T',
    graph: {
      directed: false,
      nodes: [
        { id: 'S', label: 'S', x: 85, y: 185 },
        { id: 'A', label: 'A', x: 240, y: 90 },
        { id: 'B', label: 'B', x: 240, y: 280 },
        { id: 'C', label: 'C', x: 525, y: 90 },
        { id: 'D', label: 'D', x: 525, y: 280 },
        { id: 'T', label: 'T', x: 690, y: 185 },
      ],
      edges: [
        { id: 'mc1', from: 'S', to: 'A', weight: 12 },
        { id: 'mc2', from: 'S', to: 'B', weight: 10 },
        { id: 'mc3', from: 'A', to: 'B', weight: 11 },
        { id: 'mc4', from: 'A', to: 'C', weight: 2 },
        { id: 'mc5', from: 'B', to: 'D', weight: 3 },
        { id: 'mc6', from: 'C', to: 'D', weight: 11 },
        { id: 'mc7', from: 'C', to: 'T', weight: 12 },
        { id: 'mc8', from: 'D', to: 'T', weight: 10 },
      ],
    },
  },
  {
    id: 'bipartite_jobs',
    name: 'Candidats ↔ Postes (Couplage Biparti Kuhn)',
    category: 'structure',
    recommendedAlgo: 'bipartite_matching',
    defaultSource: 'Dev1',
    defaultTarget: 'Sec',
    graph: {
      directed: false,
      nodes: [
        { id: 'Dev1', label: 'Dev1', x: 185, y: 65 },
        { id: 'Dev2', label: 'Dev2', x: 185, y: 145 },
        { id: 'Dev3', label: 'Dev3', x: 185, y: 225 },
        { id: 'Dev4', label: 'Dev4', x: 185, y: 305 },
        { id: 'API', label: 'API', x: 585, y: 65 },
        { id: 'UI', label: 'UI', x: 585, y: 145 },
        { id: 'Data', label: 'Data', x: 585, y: 225 },
        { id: 'Sec', label: 'Sec', x: 585, y: 305 },
      ],
      edges: [
        { id: 'bp1', from: 'Dev1', to: 'API', weight: 1 },
        { id: 'bp2', from: 'Dev1', to: 'UI', weight: 1 },
        { id: 'bp3', from: 'Dev2', to: 'API', weight: 1 },
        { id: 'bp4', from: 'Dev3', to: 'UI', weight: 1 },
        { id: 'bp5', from: 'Dev3', to: 'Data', weight: 1 },
        { id: 'bp6', from: 'Dev3', to: 'Sec', weight: 1 },
        { id: 'bp7', from: 'Dev4', to: 'Data', weight: 1 },
      ],
    },
  },
  {
    id: 'coloring_conflicts',
    name: 'Conflits d’Examens (Coloration Welsh-Powell)',
    category: 'structure',
    recommendedAlgo: 'welsh_powell',
    defaultSource: 'Math',
    defaultTarget: 'Art',
    graph: {
      directed: false,
      nodes: [
        { id: 'Math', label: 'Math', x: 255, y: 95 },
        { id: 'Info', label: 'Info', x: 470, y: 95 },
        { id: 'Phys', label: 'Phys', x: 255, y: 270 },
        { id: 'Chim', label: 'Chim', x: 470, y: 270 },
        { id: 'Bio', label: 'Bio', x: 645, y: 270 },
        { id: 'Eco', label: 'Eco', x: 105, y: 185 },
        { id: 'Droit', label: 'Droit', x: 645, y: 95 },
        { id: 'Art', label: 'Art', x: 360, y: 330 },
      ],
      edges: [
        { id: 'wp1', from: 'Math', to: 'Info', weight: 1 },
        { id: 'wp2', from: 'Math', to: 'Phys', weight: 1 },
        { id: 'wp3', from: 'Math', to: 'Chim', weight: 1 },
        { id: 'wp4', from: 'Info', to: 'Phys', weight: 1 },
        { id: 'wp5', from: 'Info', to: 'Chim', weight: 1 },
        { id: 'wp6', from: 'Phys', to: 'Chim', weight: 1 },
        { id: 'wp7', from: 'Eco', to: 'Math', weight: 1 },
        { id: 'wp8', from: 'Eco', to: 'Phys', weight: 1 },
        { id: 'wp9', from: 'Info', to: 'Droit', weight: 1 },
        { id: 'wp10', from: 'Chim', to: 'Bio', weight: 1 },
        { id: 'wp11', from: 'Droit', to: 'Bio', weight: 1 },
        { id: 'wp12', from: 'Phys', to: 'Art', weight: 1 },
        { id: 'wp13', from: 'Chim', to: 'Art', weight: 1 },
      ],
    },
  },
  {
    id: 'euler_circuit',
    name: 'Circuit Eulérien Double-Boucle (Hierholzer)',
    category: 'traversal',
    recommendedAlgo: 'hierholzer',
    defaultSource: 'A',
    defaultTarget: 'G',
    graph: {
      directed: false,
      nodes: [
        { id: 'A', label: 'A', x: 100, y: 185 },
        { id: 'B', label: 'B', x: 255, y: 75 },
        { id: 'C', label: 'C', x: 255, y: 295 },
        { id: 'D', label: 'D', x: 400, y: 185 },
        { id: 'E', label: 'E', x: 545, y: 75 },
        { id: 'F', label: 'F', x: 545, y: 295 },
        { id: 'G', label: 'G', x: 690, y: 185 },
      ],
      edges: [
        { id: 'eu1', from: 'A', to: 'B', weight: 1 },
        { id: 'eu2', from: 'B', to: 'D', weight: 1 },
        { id: 'eu3', from: 'D', to: 'C', weight: 1 },
        { id: 'eu4', from: 'C', to: 'A', weight: 1 },
        { id: 'eu5', from: 'D', to: 'E', weight: 1 },
        { id: 'eu6', from: 'E', to: 'G', weight: 1 },
        { id: 'eu7', from: 'G', to: 'F', weight: 1 },
        { id: 'eu8', from: 'F', to: 'D', weight: 1 },
        { id: 'eu9', from: 'B', to: 'E', weight: 1 },
        { id: 'eu10', from: 'E', to: 'F', weight: 1 },
        { id: 'eu11', from: 'F', to: 'C', weight: 1 },
        { id: 'eu12', from: 'C', to: 'B', weight: 1 },
      ],
    },
  },
  {
    id: 'hamilton_tour',
    name: 'Tournée de Livraison (Cycle Hamiltonien)',
    category: 'traversal',
    recommendedAlgo: 'hamiltonian',
    defaultSource: 'V1',
    defaultTarget: 'V7',
    graph: {
      directed: false,
      nodes: [
        { id: 'V1', label: 'V1', x: 110, y: 185 },
        { id: 'V2', label: 'V2', x: 235, y: 75 },
        { id: 'V3', label: 'V3', x: 445, y: 65 },
        { id: 'V4', label: 'V4', x: 645, y: 120 },
        { id: 'V5', label: 'V5', x: 645, y: 265 },
        { id: 'V6', label: 'V6', x: 445, y: 310 },
        { id: 'V7', label: 'V7', x: 235, y: 295 },
      ],
      edges: [
        { id: 'hm1', from: 'V1', to: 'V2', weight: 1 },
        { id: 'hm2', from: 'V2', to: 'V3', weight: 1 },
        { id: 'hm3', from: 'V3', to: 'V4', weight: 1 },
        { id: 'hm4', from: 'V4', to: 'V5', weight: 1 },
        { id: 'hm5', from: 'V5', to: 'V6', weight: 1 },
        { id: 'hm6', from: 'V6', to: 'V7', weight: 1 },
        { id: 'hm7', from: 'V7', to: 'V1', weight: 1 },
        { id: 'hm8', from: 'V1', to: 'V4', weight: 1 },
        { id: 'hm9', from: 'V2', to: 'V5', weight: 1 },
        { id: 'hm10', from: 'V3', to: 'V6', weight: 1 },
        { id: 'hm11', from: 'V2', to: 'V6', weight: 1 },
      ],
    },
  },
  {
    id: 'pagerank_web',
    name: 'Graphe Web (PageRank — Autorités)',
    category: 'structure',
    recommendedAlgo: 'pagerank',
    defaultSource: 'Home',
    defaultTarget: 'Docs',
    graph: {
      directed: true,
      nodes: [
        { id: 'Home', label: 'Home', x: 110, y: 185 },
        { id: 'Blog', label: 'Blog', x: 280, y: 75 },
        { id: 'News', label: 'News', x: 280, y: 295 },
        { id: 'Hub', label: 'Hub', x: 455, y: 185 },
        { id: 'Docs', label: 'Docs', x: 645, y: 95 },
        { id: 'Wiki', label: 'Wiki', x: 645, y: 275 },
      ],
      edges: [
        { id: 'pr1', from: 'Home', to: 'Blog', weight: 1, directed: true },
        { id: 'pr2', from: 'Home', to: 'News', weight: 1, directed: true },
        { id: 'pr3', from: 'Home', to: 'Hub', weight: 1, directed: true },
        { id: 'pr4', from: 'Blog', to: 'Docs', weight: 1, directed: true },
        { id: 'pr5', from: 'Blog', to: 'Hub', weight: 1, directed: true },
        { id: 'pr6', from: 'News', to: 'Hub', weight: 1, directed: true },
        { id: 'pr7', from: 'News', to: 'Wiki', weight: 1, directed: true },
        { id: 'pr8', from: 'Hub', to: 'Docs', weight: 1, directed: true },
        { id: 'pr9', from: 'Hub', to: 'Wiki', weight: 1, directed: true },
        { id: 'pr10', from: 'Docs', to: 'Home', weight: 1, directed: true },
        { id: 'pr11', from: 'Wiki', to: 'Docs', weight: 1, directed: true },
        { id: 'pr12', from: 'Wiki', to: 'Hub', weight: 1, directed: true },
      ],
    },
  },
];

export const RECOMMENDED_PRESET_BY_ALGO: Record<AnyGraphAlgoId, string> = {
  dijkstra: 'microservices_dijkstra',
  bellman_ford: 'bellman_negative',
  spfa: 'spfa_shortcut',
  astar: 'astar_cities',
  bi_astar: 'astar_cities',
  bfs01: 'bfs01_metro',
  yen_k: 'yen_routes',
  floyd_warshall: 'floyd_matrix',
  johnson: 'johnson_reweight',
  bfs: 'bfs_levels',
  dfs: 'dfs_branches',
  prim: 'prim_backbone',
  kruskal: 'mst_network',
  chu_liu_edmonds: 'chu_liu_cycle',
  topo_kahn: 'dag_tasks',
  tarjan_scc: 'scc_tarjan',
  kosaraju_scc: 'scc_kosaraju',
  bridges_articulation: 'bridges_resilience',
  edmonds_karp: 'flow_clrs',
  push_relabel: 'push_relabel_pipes',
  min_cut: 'min_cut_bottleneck',
  bipartite_matching: 'bipartite_jobs',
  welsh_powell: 'coloring_conflicts',
  hierholzer: 'euler_circuit',
  hamiltonian: 'hamilton_tour',
  pagerank: 'pagerank_web',
};

// ── Internal helpers ─────────────────────────────────────────────────────────

interface AdjEntry {
  edgeId: string;
  to: string;
  weight: number;
}

function buildAdjacency(graph: GraphData, forceUndirected = false): Map<string, AdjEntry[]> {
  const map = new Map<string, AdjEntry[]>();
  for (const n of graph.nodes) map.set(n.id, []);
  for (const e of graph.edges) {
    if (!map.has(e.from) || !map.has(e.to)) continue;
    map.get(e.from)!.push({ edgeId: e.id, to: e.to, weight: e.weight });
    if (!isEdgeDirected(e, graph.directed) || forceUndirected) {
      map.get(e.to)!.push({ edgeId: e.id, to: e.from, weight: e.weight });
    }
  }
  return map;
}

function buildMatrixAndList(graph: GraphData) {
  const nodeIds = graph.nodes.map((n) => n.id);
  const labels = graph.nodes.map((n) => n.label);
  const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
  const labelMap = new Map(graph.nodes.map((n) => [n.id, n.label]));

  const matrix: (number | null)[][] = Array.from({ length: nodeIds.length }, () =>
    Array<number | null>(nodeIds.length).fill(null),
  );
  const adj = buildAdjacency(graph);

  for (const [fromId, list] of adj.entries()) {
    const i = idxMap.get(fromId);
    if (i === undefined) continue;
    for (const item of list) {
      const j = idxMap.get(item.to);
      if (j === undefined) continue;
      if (matrix[i][j] === null || item.weight < matrix[i][j]!) {
        matrix[i][j] = item.weight;
      }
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

  return {
    adjacencyMatrix: { labels, nodeIds, matrix },
    adjacencyList,
  };
}

function reconstructPath(
  source: string,
  target: string,
  preds: Record<string, string | null>,
  edges: GraphEdge[],
  directed: boolean,
): { nodeIds: string[]; edgeIds: string[] } {
  if (!target || (target !== source && preds[target] === null)) {
    return { nodeIds: [], edgeIds: [] };
  }
  const nodes: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = target;
  while (cur !== null && !seen.has(cur)) {
    seen.add(cur);
    nodes.unshift(cur);
    if (cur === source) break;
    cur = preds[cur] ?? null;
  }
  if (nodes[0] !== source) return { nodeIds: [], edgeIds: [] };

  const edgeIds: string[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const u = nodes[i];
    const v = nodes[i + 1];
    const match = edges
      .filter((e) => (e.from === u && e.to === v) || (!isEdgeDirected(e, directed) && e.from === v && e.to === u))
      .sort((a, b) => a.weight - b.weight)[0];
    if (match) edgeIds.push(match.id);
  }
  return { nodeIds: nodes, edgeIds };
}

function fmtDistCell(d: number, pred: string | null, labelMap: Record<string, string>): string {
  if (!Number.isFinite(d)) return '∞';
  const num = Number.isInteger(d) ? String(d) : d.toFixed(1);
  return pred ? `${num} (${labelMap[pred] ?? pred})` : num;
}

function snapshotRow(
  stepLabel: string,
  chosen: string,
  nodeIds: string[],
  dist: Record<string, number>,
  preds: Record<string, string | null>,
  labelMap: Record<string, string>,
  opts?: { fixedNodeId?: string; alreadyFixedIds?: string[]; stepIndex?: number },
): IterationTableRow {
  const alreadySet = new Set(opts?.alreadyFixedIds ?? []);
  const values: Record<string, string> = {};
  const fullValues: Record<string, string> = {};
  for (const id of nodeIds) {
    const formatted = fmtDistCell(dist[id], preds[id], labelMap);
    fullValues[id] = formatted;
    values[id] = alreadySet.has(id) ? '' : formatted;
  }
  return {
    step: stepLabel,
    chosen,
    fixedNodeId: opts?.fixedNodeId,
    alreadyFixedIds: opts?.alreadyFixedIds,
    fullValues,
    stepIndex: opts?.stepIndex,
    values,
  };
}

// ── Main Graph Algorithm Runner ──────────────────────────────────────────────

export function runGraphAlgorithm(
  graph: GraphData,
  algo: GraphAlgoId,
  sourceId: string,
  targetId: string,
): GraphTraceResult {
  const meta = GRAPH_ALGO_META[algo];
  const { adjacencyMatrix, adjacencyList } = buildMatrixAndList(graph);
  const nodeIds = graph.nodes.map((n) => n.id);
  const nodeLabels: Record<string, string> = {};
  graph.nodes.forEach((n) => (nodeLabels[n.id] = n.label));

  const emptyBase = (error: string): GraphTraceResult => ({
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

  if (graph.nodes.length === 0) {
    return emptyBase('Ajoutez au moins un sommet pour exécuter un algorithme.');
  }

  const src = nodeLabels[sourceId] ? sourceId : graph.nodes[0].id;
  const dst = nodeLabels[targetId] ? targetId : graph.nodes[graph.nodes.length - 1].id;
  const hasNegativeEdge = graph.edges.some((e) => e.weight < 0);

  // ── 1. DIJKSTRA ────────────────────────────────────────────────────────────
  if (algo === 'dijkstra') {
    const warning = hasNegativeEdge
      ? 'Attention : ce graphe contient un poids négatif. Dijkstra suppose des poids ≥ 0 (utilisez Bellman-Ford pour garantir l’optimalité).'
      : undefined;
    const adj = buildAdjacency(graph);
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    for (const id of nodeIds) {
      dist[id] = id === src ? 0 : Infinity;
      preds[id] = null;
    }

    const visited = new Set<string>();
    const unvisited = new Set<string>(nodeIds);
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const pqString = () =>
      Array.from(unvisited)
        .filter((id) => Number.isFinite(dist[id]))
        .sort((a, b) => dist[a] - dist[b])
        .map((id) => `${nodeLabels[id]}:${dist[id]}`);

    steps.push({
      index: 0,
      phase: 'Initialisation',
      action: `d(${nodeLabels[src]}) = 0`,
      detail: `Distance source ${nodeLabels[src]} = 0, tous les autres sommets à +∞.`,
      currentNode: src,
      visitedNodes: [],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'File de priorité (Min-Heap)',
      structureItems: pqString(),
    });
    rows.push(snapshotRow('Initialisation', '—', nodeIds, dist, preds, nodeLabels, { stepIndex: 0 }));

    let iter = 0;
    while (unvisited.size > 0) {
      // Pick closest unvisited node
      let u: string | null = null;
      let best = Infinity;
      for (const cand of unvisited) {
        if (dist[cand] < best) {
          best = dist[cand];
          u = cand;
        }
      }
      if (u === null || !Number.isFinite(best)) break;

      const previouslyFixed = Array.from(visited);
      unvisited.delete(u);
      visited.add(u);
      iter++;

      const selectedEdges = nodeIds
        .filter((id) => preds[id] !== null)
        .map((id) => {
          const p = preds[id]!;
          return graph.edges.find(
            (e) => (e.from === p && e.to === id) || (!isEdgeDirected(e, graph.directed) && e.from === id && e.to === p),
          )?.id;
        })
        .filter((x): x is string => Boolean(x));

      steps.push({
        index: steps.length,
        phase: `Itération ${iter}`,
        action: `Extraction min : ${nodeLabels[u]} (d = ${dist[u]})`,
        detail: `Le sommet ${nodeLabels[u]} a la plus petite distance provisoire (${dist[u]}) : sa distance est définitivement fixée.`,
        currentNode: u,
        visitedNodes: Array.from(visited),
        frontierNodes: Array.from(unvisited).filter((id) => Number.isFinite(dist[id])),
        activeEdgeIds: [],
        selectedEdgeIds: selectedEdges,
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'File de priorité (Min-Heap)',
        structureItems: pqString(),
      });

      for (const edge of adj.get(u) ?? []) {
        if (visited.has(edge.to)) continue;
        const alt = dist[u] + edge.weight;
        const improved = alt < dist[edge.to];
        const prevD = dist[edge.to];
        if (improved) {
          dist[edge.to] = alt;
          preds[edge.to] = u;
        }
        const curSelected = nodeIds
          .filter((id) => preds[id] !== null)
          .map((id) => {
            const p = preds[id]!;
            return graph.edges.find(
              (e) => (e.from === p && e.to === id) || (!isEdgeDirected(e, graph.directed) && e.from === id && e.to === p),
            )?.id;
          })
          .filter((x): x is string => Boolean(x));

        steps.push({
          index: steps.length,
          phase: `Relâchement`,
          action: improved
            ? `${nodeLabels[u]}→${nodeLabels[edge.to]} : MAJ ${alt}`
            : `${nodeLabels[u]}→${nodeLabels[edge.to]} : inchangé`,
          detail: improved
            ? `d(${nodeLabels[u]}) + w(${edge.weight}) = ${alt} < ${Number.isFinite(prevD) ? prevD : '∞'} → mise à jour d(${nodeLabels[edge.to]}) = ${alt}, pred = ${nodeLabels[u]}.`
            : `d(${nodeLabels[u]}) + w(${edge.weight}) = ${alt} ≥ ${prevD} → pas d’amélioration.`,
          currentNode: u,
          visitedNodes: Array.from(visited),
          frontierNodes: Array.from(unvisited).filter((id) => Number.isFinite(dist[id])),
          activeEdgeIds: [edge.edgeId],
          selectedEdgeIds: curSelected,
          pathNodeIds: [],
          pathEdgeIds: [],
          distances: { ...dist },
          predecessors: { ...preds },
          structureLabel: 'File de priorité (Min-Heap)',
          structureItems: pqString(),
        });
      }

      rows.push(
        snapshotRow(`Étape ${iter}`, nodeLabels[u], nodeIds, dist, preds, nodeLabels, {
          fixedNodeId: u,
          alreadyFixedIds: previouslyFixed,
          stepIndex: steps.length - 1,
        }),
      );
    }

    const finalP = reconstructPath(src, dst, preds, graph.edges, graph.directed);
    const finalCost = Number.isFinite(dist[dst]) ? dist[dst] : null;
    steps.push({
      index: steps.length,
      phase: 'Résultat final',
      action:
        finalCost !== null
          ? `Chemin optimal ${finalP.nodeIds.map((id) => nodeLabels[id]).join(' → ')} (coût ${finalCost})`
          : `Sommet ${nodeLabels[dst]} inaccessible depuis ${nodeLabels[src]}`,
      detail:
        finalCost !== null
          ? `Plus court chemin reconstruit par remontée des prédécesseurs de ${nodeLabels[dst]} jusqu’à ${nodeLabels[src]}.`
          : `Aucun chemin n’existe entre ${nodeLabels[src]} et ${nodeLabels[dst]}.`,
      visitedNodes: Array.from(visited),
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: finalP.edgeIds,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Chemin optimal',
      structureItems: finalP.nodeIds.map((id) => `${nodeLabels[id]}(${dist[id]})`),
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

  // ── 2. BELLMAN-FORD ────────────────────────────────────────────────────────
  if (algo === 'bellman_ford') {
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    for (const id of nodeIds) {
      dist[id] = id === src ? 0 : Infinity;
      preds[id] = null;
    }

    // Build directed edge list (duplicate reverse if undirected)
    const dirEdges: Array<{ id: string; from: string; to: string; weight: number }> = [];
    for (const e of graph.edges) {
      dirEdges.push({ id: e.id, from: e.from, to: e.to, weight: e.weight });
      if (!isEdgeDirected(e, graph.directed)) dirEdges.push({ id: e.id, from: e.to, to: e.from, weight: e.weight });
    }

    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Initialisation',
      action: `d(${nodeLabels[src]}) = 0`,
      detail: `Bellman-Ford va effectuer jusqu’à |V| − 1 = ${Math.max(0, nodeIds.length - 1)} passes de relâchement sur ${dirEdges.length} arcs.`,
      currentNode: src,
      visitedNodes: [src],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Passes Bellman-Ford',
      structureItems: [`Passe 0 / ${Math.max(0, nodeIds.length - 1)}`],
    });
    rows.push(snapshotRow('Init', '—', nodeIds, dist, preds, nodeLabels));

    for (let pass = 1; pass <= nodeIds.length - 1; pass++) {
      let changedInPass = false;
      const updatedInPass: string[] = [];

      for (const e of dirEdges) {
        if (!Number.isFinite(dist[e.from])) continue;
        const alt = dist[e.from] + e.weight;
        if (alt < dist[e.to]) {
          const prev = dist[e.to];
          dist[e.to] = alt;
          preds[e.to] = e.from;
          changedInPass = true;
          updatedInPass.push(`${nodeLabels[e.from]}→${nodeLabels[e.to]} (${alt})`);

          steps.push({
            index: steps.length,
            phase: `Passe ${pass}/${nodeIds.length - 1}`,
            action: `Relâchement ${nodeLabels[e.from]}→${nodeLabels[e.to]}`,
            detail: `d(${nodeLabels[e.from]}) + (${e.weight}) = ${alt} < ${Number.isFinite(prev) ? prev : '∞'} → d(${nodeLabels[e.to]}) = ${alt}.`,
            currentNode: e.to,
            visitedNodes: nodeIds.filter((id) => Number.isFinite(dist[id])),
            frontierNodes: [e.to],
            activeEdgeIds: [e.id],
            selectedEdgeIds: [],
            pathNodeIds: [],
            pathEdgeIds: [],
            distances: { ...dist },
            predecessors: { ...preds },
            structureLabel: `Mises à jour passe ${pass}`,
            structureItems: [...updatedInPass],
          });
        }
      }

      rows.push(
        snapshotRow(
          `Passe ${pass}`,
          changedInPass ? `${updatedInPass.length} MAJ` : 'Stable (arrêt)',
          nodeIds,
          dist,
          preds,
          nodeLabels,
        ),
      );
      if (!changedInPass) break;
    }

    // Negative cycle check
    let hasNegativeCycle = false;
    const negCycleEdges: string[] = [];
    for (const e of dirEdges) {
      if (Number.isFinite(dist[e.from]) && dist[e.from] + e.weight < dist[e.to]) {
        hasNegativeCycle = true;
        negCycleEdges.push(e.id);
      }
    }

    const finalP = hasNegativeCycle ? { nodeIds: [], edgeIds: [] } : reconstructPath(src, dst, preds, graph.edges, graph.directed);
    const finalCost = hasNegativeCycle || !Number.isFinite(dist[dst]) ? null : dist[dst];

    steps.push({
      index: steps.length,
      phase: hasNegativeCycle ? 'Cycle négatif !' : 'Résultat final',
      action: hasNegativeCycle
        ? 'Cycle absorbant négatif détecté !'
        : finalCost !== null
        ? `Chemin optimal : ${finalP.nodeIds.map((id) => nodeLabels[id]).join(' → ')} (coût ${finalCost})`
        : `Sommet ${nodeLabels[dst]} inaccessible`,
      detail: hasNegativeCycle
        ? 'La passe de vérification |V| relâche encore au moins une arête : un cycle de poids total strictement négatif existe (pas de plus court chemin fini).'
        : 'Aucune amélioration à la passe |V| : absence de cycle négatif accessible, distances optimales garanties.',
      visitedNodes: nodeIds.filter((id) => Number.isFinite(dist[id])),
      frontierNodes: [],
      activeEdgeIds: negCycleEdges,
      selectedEdgeIds: finalP.edgeIds,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: hasNegativeCycle ? 'Alerte cycle négatif' : 'Chemin optimal',
      structureItems: hasNegativeCycle
        ? ['Cycle absorbant détecté']
        : finalP.nodeIds.map((id) => `${nodeLabels[id]}(${dist[id]})`),
    });

    return {
      algo,
      meta,
      warning: hasNegativeCycle
        ? 'Cycle absorbant négatif détecté : les distances peuvent décroître vers −∞.'
        : undefined,
      hasNegativeCycle,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: finalP.nodeIds,
      finalCost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 3. A* (A-STAR) ON WEIGHTED GRAPH ───────────────────────────────────────
  if (algo === 'astar') {
    const warning = hasNegativeEdge
      ? 'A* requiert des poids positifs pour garantir l’admissibilité de l’heuristique.'
      : undefined;
    const adj = buildAdjacency(graph);
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const goalNode = nodeMap.get(dst)!;

    // Admissible pixel-to-weight scaling factor so h(u) <= real shortest distance
    let maxPxPerWeight = 50;
    for (const e of graph.edges) {
      if (e.weight > 0) {
        const na = nodeMap.get(e.from);
        const nb = nodeMap.get(e.to);
        if (na && nb) {
          const px = Math.hypot(na.x - nb.x, na.y - nb.y);
          maxPxPerWeight = Math.max(maxPxPerWeight, px / e.weight);
        }
      }
    }

    const hScore: Record<string, number> = {};
    const gScore: Record<string, number> = {};
    const fScore: Record<string, number> = {};
    const preds: Record<string, string | null> = {};

    for (const n of graph.nodes) {
      const h = Math.round((Math.hypot(n.x - goalNode.x, n.y - goalNode.y) / maxPxPerWeight) * 10) / 10;
      hScore[n.id] = n.id === dst ? 0 : h;
      gScore[n.id] = n.id === src ? 0 : Infinity;
      fScore[n.id] = n.id === src ? hScore[n.id] : Infinity;
      preds[n.id] = null;
    }

    const openSet = new Set<string>([src]);
    const closedSet = new Set<string>();
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const openListStr = () =>
      Array.from(openSet)
        .sort((a, b) => fScore[a] - fScore[b])
        .map((id) => `${nodeLabels[id]}[g=${gScore[id]},h=${hScore[id]},f=${fScore[id].toFixed(1)}]`);

    steps.push({
      index: 0,
      phase: 'Initialisation A*',
      action: `Open = {${nodeLabels[src]}}, f = ${fScore[src].toFixed(1)}`,
      detail: `Heuristique euclidienne admissible h(n) calculée vers ${nodeLabels[dst]} (échelle 1 unité / ${maxPxPerWeight.toFixed(0)} px).`,
      currentNode: src,
      visitedNodes: [],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...gScore },
      predecessors: { ...preds },
      heuristicG: { ...gScore },
      heuristicH: { ...hScore },
      heuristicF: { ...fScore },
      structureLabel: 'Open Set (trié par f = g + h)',
      structureItems: openListStr(),
    });
    rows.push(snapshotRow('Initialisation', '—', nodeIds, gScore, preds, nodeLabels, { stepIndex: 0 }));

    let iter = 0;
    while (openSet.size > 0) {
      let cur = '';
      let bestF = Infinity;
      for (const id of openSet) {
        if (fScore[id] < bestF) {
          bestF = fScore[id];
          cur = id;
        }
      }
      if (!cur) break;
      const previouslyFixed = Array.from(closedSet);
      iter++;

      if (cur === dst) {
        closedSet.add(cur);
        openSet.delete(cur);
        rows.push(
          snapshotRow(`Étape ${iter}`, nodeLabels[cur], nodeIds, gScore, preds, nodeLabels, {
            fixedNodeId: cur,
            alreadyFixedIds: previouslyFixed,
            stepIndex: steps.length,
          }),
        );
        break;
      }

      openSet.delete(cur);
      closedSet.add(cur);

      steps.push({
        index: steps.length,
        phase: `Itération ${iter}`,
        action: `Expansion ${nodeLabels[cur]} (f = ${fScore[cur].toFixed(1)})`,
        detail: `${nodeLabels[cur]} a le plus petit score f = g(${gScore[cur]}) + h(${hScore[cur]}) = ${fScore[cur].toFixed(1)}.`,
        currentNode: cur,
        visitedNodes: Array.from(closedSet),
        frontierNodes: Array.from(openSet),
        activeEdgeIds: [],
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...gScore },
        predecessors: { ...preds },
        heuristicG: { ...gScore },
        heuristicH: { ...hScore },
        heuristicF: { ...fScore },
        structureLabel: 'Open Set (trié par f = g + h)',
        structureItems: openListStr(),
      });

      for (const edge of adj.get(cur) ?? []) {
        if (closedSet.has(edge.to)) continue;
        const tentativeG = gScore[cur] + edge.weight;
        const improved = tentativeG < gScore[edge.to];
        if (improved) {
          preds[edge.to] = cur;
          gScore[edge.to] = tentativeG;
          fScore[edge.to] = Math.round((tentativeG + hScore[edge.to]) * 10) / 10;
          openSet.add(edge.to);
        }
        steps.push({
          index: steps.length,
          phase: 'Évaluation voisin',
          action: improved
            ? `${nodeLabels[cur]}→${nodeLabels[edge.to]} : g=${tentativeG}, f=${fScore[edge.to].toFixed(1)}`
            : `${nodeLabels[cur]}→${nodeLabels[edge.to]} : non retenu`,
          detail: improved
            ? `Nouveau meilleur g(${nodeLabels[edge.to]}) = ${tentativeG} + h(${hScore[edge.to]}) = f(${fScore[edge.to].toFixed(1)}).`
            : `g candidat (${tentativeG}) ≥ g actuel (${gScore[edge.to]}).`,
          currentNode: cur,
          visitedNodes: Array.from(closedSet),
          frontierNodes: Array.from(openSet),
          activeEdgeIds: [edge.edgeId],
          selectedEdgeIds: [],
          pathNodeIds: [],
          pathEdgeIds: [],
          distances: { ...gScore },
          predecessors: { ...preds },
          heuristicG: { ...gScore },
          heuristicH: { ...hScore },
          heuristicF: { ...fScore },
          structureLabel: 'Open Set (trié par f = g + h)',
          structureItems: openListStr(),
        });
      }

      rows.push(
        snapshotRow(`Étape ${iter}`, nodeLabels[cur], nodeIds, gScore, preds, nodeLabels, {
          fixedNodeId: cur,
          alreadyFixedIds: previouslyFixed,
          stepIndex: steps.length - 1,
        }),
      );
    }

    const finalP = reconstructPath(src, dst, preds, graph.edges, graph.directed);
    const finalCost = Number.isFinite(gScore[dst]) ? gScore[dst] : null;
    steps.push({
      index: steps.length,
      phase: 'Cible atteinte',
      action:
        finalCost !== null
          ? `Chemin A* : ${finalP.nodeIds.map((id) => nodeLabels[id]).join(' → ')} (coût ${finalCost})`
          : `Cible ${nodeLabels[dst]} inaccessible`,
      detail:
        finalCost !== null
          ? `Arrêt immédiat dès l’extraction de ${nodeLabels[dst]} (${closedSet.size} sommet(s) développés sur ${nodeIds.length}).`
          : `Open Set vide sans atteindre ${nodeLabels[dst]}.`,
      visitedNodes: Array.from(closedSet),
      frontierNodes: Array.from(openSet),
      activeEdgeIds: [],
      selectedEdgeIds: finalP.edgeIds,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...gScore },
      predecessors: { ...preds },
      heuristicG: { ...gScore },
      heuristicH: { ...hScore },
      heuristicF: { ...fScore },
      structureLabel: 'Chemin A* optimal',
      structureItems: finalP.nodeIds.map((id) => `${nodeLabels[id]}(g=${gScore[id]})`),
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

  // ── 4. BFS (BREADTH-FIRST SEARCH) ──────────────────────────────────────────
  if (algo === 'bfs') {
    const adj = buildAdjacency(graph);
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    for (const id of nodeIds) {
      dist[id] = Infinity;
      preds[id] = null;
    }
    dist[src] = 0;
    const queue: string[] = [src];
    const visited = new Set<string>([src]);
    const treeEdges: string[] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Initialisation BFS',
      action: `Enfiler ${nodeLabels[src]}`,
      detail: `Niveau 0 : ${nodeLabels[src]} ajouté à la file FIFO.`,
      currentNode: src,
      visitedNodes: [src],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'File FIFO (Queue)',
      structureItems: queue.map((id) => nodeLabels[id]),
    });
    rows.push(snapshotRow('Init', nodeLabels[src], nodeIds, dist, preds, nodeLabels));

    let iter = 0;
    while (queue.length > 0) {
      const u = queue.shift()!;
      iter++;
      const newlyDiscovered: string[] = [];

      for (const edge of adj.get(u) ?? []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          dist[edge.to] = dist[u] + 1;
          preds[edge.to] = u;
          queue.push(edge.to);
          treeEdges.push(edge.edgeId);
          newlyDiscovered.push(nodeLabels[edge.to]);
        }
      }

      steps.push({
        index: steps.length,
        phase: `Niveau ${dist[u]}`,
        action: `Défiler ${nodeLabels[u]} → +[${newlyDiscovered.join(', ') || '∅'}]`,
        detail:
          newlyDiscovered.length > 0
            ? `Voisins non visités de ${nodeLabels[u]} enfilés au niveau ${dist[u] + 1} : ${newlyDiscovered.join(', ')}.`
            : `Tous les voisins de ${nodeLabels[u]} sont déjà découverts.`,
        currentNode: u,
        visitedNodes: Array.from(visited),
        frontierNodes: [...queue],
        activeEdgeIds: (adj.get(u) ?? []).map((x) => x.edgeId),
        selectedEdgeIds: [...treeEdges],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'File FIFO (Queue)',
        structureItems: queue.map((id) => `${nodeLabels[id]}(niv.${dist[id]})`),
      });
      rows.push(snapshotRow(`Étape ${iter}`, nodeLabels[u], nodeIds, dist, preds, nodeLabels));
    }

    const finalP = reconstructPath(src, dst, preds, graph.edges, graph.directed);
    const finalCost = Number.isFinite(dist[dst]) ? dist[dst] : null;
    steps.push({
      index: steps.length,
      phase: 'Parcours terminé',
      action:
        finalCost !== null
          ? `Plus court chemin (sauts) : ${finalP.nodeIds.map((id) => nodeLabels[id]).join(' → ')} (${finalCost} sauts)`
          : `${nodeLabels[dst]} inaccessible`,
      detail: `Arbre BFS complet (${visited.size} / ${nodeIds.length} sommets atteints).`,
      visitedNodes: Array.from(visited),
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: finalP.edgeIds,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Ordre BFS',
      structureItems: Array.from(visited).map((id) => nodeLabels[id]),
    });

    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: finalP.nodeIds,
      finalCost,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 5. DFS (DEPTH-FIRST SEARCH) ────────────────────────────────────────────
  if (algo === 'dfs') {
    const adj = buildAdjacency(graph);
    const dist: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    for (const id of nodeIds) {
      dist[id] = Infinity;
      preds[id] = null;
    }

    const stack: Array<{ node: string; fromEdge?: string; parent: string | null; depth: number }> = [
      { node: src, parent: null, depth: 0 },
    ];
    const visited = new Set<string>();
    const order: string[] = [];
    const treeEdges: string[] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Initialisation DFS',
      action: `Empiler ${nodeLabels[src]}`,
      detail: `Départ sur ${nodeLabels[src]} dans la pile LIFO.`,
      currentNode: src,
      visitedNodes: [],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Pile LIFO (Stack)',
      structureItems: [nodeLabels[src]],
    });

    let iter = 0;
    while (stack.length > 0) {
      const top = stack.pop()!;
      if (visited.has(top.node)) continue;
      visited.add(top.node);
      order.push(top.node);
      dist[top.node] = top.depth;
      preds[top.node] = top.parent;
      if (top.fromEdge) treeEdges.push(top.fromEdge);
      iter++;

      const neighbors = [...(adj.get(top.node) ?? [])].reverse();
      for (const e of neighbors) {
        if (!visited.has(e.to)) {
          stack.push({ node: e.to, fromEdge: e.edgeId, parent: top.node, depth: top.depth + 1 });
        }
      }

      steps.push({
        index: steps.length,
        phase: `Profondeur ${top.depth}`,
        action: `Visite ${nodeLabels[top.node]} (#${order.length})`,
        detail: `Dépilement de ${nodeLabels[top.node]} (profondeur ${top.depth}), empilement des voisins non visités.`,
        currentNode: top.node,
        visitedNodes: [...order],
        frontierNodes: stack.map((x) => x.node),
        activeEdgeIds: top.fromEdge ? [top.fromEdge] : [],
        selectedEdgeIds: [...treeEdges],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...dist },
        predecessors: { ...preds },
        structureLabel: 'Pile LIFO (sommet à droite)',
        structureItems: stack.map((x) => nodeLabels[x.node]),
      });
      rows.push(snapshotRow(`Visite ${iter}`, nodeLabels[top.node], nodeIds, dist, preds, nodeLabels));
    }

    const finalP = reconstructPath(src, dst, preds, graph.edges, graph.directed);
    steps.push({
      index: steps.length,
      phase: 'Parcours terminé',
      action: `Ordre DFS : ${order.map((id) => nodeLabels[id]).join(' → ')}`,
      detail: `${order.length} sommet(s) visités en profondeur.`,
      visitedNodes: order,
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: treeEdges,
      pathNodeIds: finalP.nodeIds,
      pathEdgeIds: finalP.edgeIds,
      distances: { ...dist },
      predecessors: { ...preds },
      structureLabel: 'Ordre de découverte DFS',
      structureItems: order.map((id) => nodeLabels[id]),
    });

    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: finalP.nodeIds,
      finalCost: Number.isFinite(dist[dst]) ? dist[dst] : null,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 6. PRIM (MINIMUM SPANNING TREE) ────────────────────────────────────────
  if (algo === 'prim') {
    const adj = buildAdjacency(graph, true);
    const key: Record<string, number> = {};
    const preds: Record<string, string | null> = {};
    const predEdge: Record<string, string | null> = {};
    for (const id of nodeIds) {
      key[id] = id === src ? 0 : Infinity;
      preds[id] = null;
      predEdge[id] = null;
    }

    const inMst = new Set<string>();
    const mstEdges: string[] = [];
    let totalWeight = 0;
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Initialisation Prim',
      action: `Départ ${nodeLabels[src]}`,
      detail: `Arbre couvrant minimal (graphe sous-jacent non orienté) initialisé au sommet ${nodeLabels[src]}.`,
      currentNode: src,
      visitedNodes: [],
      frontierNodes: [src],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...key },
      predecessors: { ...preds },
      structureLabel: 'Clés Prim (coût d’attache)',
      structureItems: [`${nodeLabels[src]}:0`],
    });
    rows.push(snapshotRow('Initialisation', '—', nodeIds, key, preds, nodeLabels, { stepIndex: 0 }));

    let iter = 0;
    while (inMst.size < nodeIds.length) {
      let u: string | null = null;
      let best = Infinity;
      for (const id of nodeIds) {
        if (!inMst.has(id) && key[id] < best) {
          best = key[id];
          u = id;
        }
      }
      if (u === null) break;

      const previouslyFixed = Array.from(inMst);
      inMst.add(u);
      iter++;
      if (predEdge[u]) {
        mstEdges.push(predEdge[u]!);
        totalWeight += key[u];
      }

      for (const e of adj.get(u) ?? []) {
        if (!inMst.has(e.to) && e.weight < key[e.to]) {
          key[e.to] = e.weight;
          preds[e.to] = u;
          predEdge[e.to] = e.edgeId;
        }
      }

      steps.push({
        index: steps.length,
        phase: `Ajout MST #${iter}`,
        action: preds[u]
          ? `Arête ${nodeLabels[preds[u]!]}—${nodeLabels[u]} (w=${key[u]})`
          : `Racine ${nodeLabels[u]}`,
        detail: preds[u]
          ? `Sommet ${nodeLabels[u]} rattaché au MST via ${nodeLabels[preds[u]!]} (poids cumulé = ${totalWeight}).`
          : `Sommet de départ ${nodeLabels[u]} ajouté au MST.`,
        currentNode: u,
        visitedNodes: Array.from(inMst),
        frontierNodes: nodeIds.filter((id) => !inMst.has(id) && Number.isFinite(key[id])),
        activeEdgeIds: predEdge[u] ? [predEdge[u]!] : [],
        selectedEdgeIds: [...mstEdges],
        pathNodeIds: Array.from(inMst),
        pathEdgeIds: [...mstEdges],
        distances: { ...key },
        predecessors: { ...preds },
        structureLabel: `MST (${mstEdges.length} arêtes · total ${totalWeight})`,
        structureItems: nodeIds
          .filter((id) => !inMst.has(id) && Number.isFinite(key[id]))
          .sort((a, b) => key[a] - key[b])
          .map((id) => `${nodeLabels[id]}:${key[id]}`),
      });
      rows.push(
        snapshotRow(`Étape ${iter}`, nodeLabels[u], nodeIds, key, preds, nodeLabels, {
          fixedNodeId: u,
          alreadyFixedIds: previouslyFixed,
          stepIndex: steps.length - 1,
        }),
      );
    }

    return {
      algo,
      meta,
      warning: graph.directed ? 'Prim opère sur le graphe non orienté sous-jacent.' : undefined,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: Array.from(inMst),
      finalCost: totalWeight,
      totalMstWeight: totalWeight,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 7. KRUSKAL (MST + UNION-FIND) ──────────────────────────────────────────
  if (algo === 'kruskal') {
    const parent: Record<string, string> = {};
    const rank: Record<string, number> = {};
    for (const id of nodeIds) {
      parent[id] = id;
      rank[id] = 0;
    }
    const find = (x: string): string => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a: string, b: string): boolean => {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return false;
      if (rank[ra] < rank[rb]) parent[ra] = rb;
      else if (rank[ra] > rank[rb]) parent[rb] = ra;
      else {
        parent[rb] = ra;
        rank[ra]++;
      }
      return true;
    };

    const sortedEdges = [...graph.edges].sort((a, b) => a.weight - b.weight);
    const mstEdges: string[] = [];
    const touchedNodes = new Set<string>();
    let totalWeight = 0;
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const setsSummary = () => {
      const groups = new Map<string, string[]>();
      for (const id of nodeIds) {
        const r = find(id);
        if (!groups.has(r)) groups.set(r, []);
        groups.get(r)!.push(nodeLabels[id]);
      }
      return Array.from(groups.values()).map((g) => `{${g.join(',')}}`);
    };

    steps.push({
      index: 0,
      phase: 'Tri des arêtes',
      action: `${sortedEdges.length} arêtes triées par poids croissant`,
      detail: `Chaque sommet forme son propre ensemble disjoint Union-Find (${nodeIds.length} composantes).`,
      visitedNodes: [],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: 'Ensembles Union-Find',
      structureItems: setsSummary(),
    });

    sortedEdges.forEach((e, idx) => {
      const accepted = union(e.from, e.to);
      if (accepted) {
        mstEdges.push(e.id);
        touchedNodes.add(e.from);
        touchedNodes.add(e.to);
        totalWeight += e.weight;
      }

      const rootValues: Record<string, string> = {};
      for (const id of nodeIds) rootValues[id] = nodeLabels[find(id)];
      rows.push({
        step: `E${idx + 1}`,
        chosen: `${nodeLabels[e.from]}—${nodeLabels[e.to]} (${e.weight}) ${accepted ? '✓' : '✗'}`,
        values: rootValues,
      });

      steps.push({
        index: steps.length,
        phase: accepted ? 'Arête retenue' : 'Rejet (cycle)',
        action: `${nodeLabels[e.from]}—${nodeLabels[e.to]} (w=${e.weight}) : ${accepted ? 'ACCEPTÉE' : 'CYCLE'}`,
        detail: accepted
          ? `Composantes distinctes fusionnées → poids MST total = ${totalWeight} (${mstEdges.length}/${nodeIds.length - 1} arêtes).`
          : `${nodeLabels[e.from]} et ${nodeLabels[e.to]} ont déjà la même racine (${nodeLabels[find(e.from)]}) : ajouter cette arête créerait un cycle.`,
        visitedNodes: Array.from(touchedNodes),
        frontierNodes: [e.from, e.to],
        activeEdgeIds: [e.id],
        selectedEdgeIds: [...mstEdges],
        pathNodeIds: Array.from(touchedNodes),
        pathEdgeIds: [...mstEdges],
        distances: {},
        predecessors: {},
        structureLabel: `Union-Find (MST = ${totalWeight})`,
        structureItems: setsSummary(),
      });
    });

    return {
      algo,
      meta,
      warning: graph.directed ? 'Kruskal opère sur le graphe non orienté sous-jacent.' : undefined,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: Array.from(touchedNodes),
      finalCost: totalWeight,
      totalMstWeight: totalWeight,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 8. TOPOLOGICAL SORT (KAHN) ─────────────────────────────────────────────
  if (algo === 'topo_kahn') {
    const anyDirected = graph.directed || graph.edges.some((e) => isEdgeDirected(e, graph.directed));
    if (!anyDirected) {
      return emptyBase('Le tri topologique nécessite des arêtes orientées (activez « Orienté » ou orientez vos arêtes).');
    }
    const adj = buildAdjacency(graph);
    const inDeg: Record<string, number> = {};
    for (const id of nodeIds) inDeg[id] = 0;
    for (const e of graph.edges) {
      if (inDeg[e.to] !== undefined) inDeg[e.to]++;
      if (!isEdgeDirected(e, graph.directed) && inDeg[e.from] !== undefined) inDeg[e.from]++;
    }

    const queue = nodeIds.filter((id) => inDeg[id] === 0);
    const order: string[] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const degRow = (step: string, chosen: string) => {
      const values: Record<string, string> = {};
      for (const id of nodeIds) values[id] = order.includes(id) ? '✓' : `deg=${inDeg[id]}`;
      rows.push({ step, chosen, values });
    };

    degRow('Init', '—');
    steps.push({
      index: 0,
      phase: 'Degrés entrants',
      action: `File initiale (deg=0) : [${queue.map((id) => nodeLabels[id]).join(', ')}]`,
      detail: 'Tous les sommets sans prédécesseur (degré entrant = 0) entrent dans la file de Kahn.',
      visitedNodes: [],
      frontierNodes: [...queue],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: { ...inDeg },
      predecessors: {},
      structureLabel: 'File Kahn (deg = 0)',
      structureItems: queue.map((id) => nodeLabels[id]),
    });

    while (queue.length > 0) {
      const u = queue.shift()!;
      order.push(u);
      const outEdges = adj.get(u) ?? [];
      const unlocked: string[] = [];

      for (const e of outEdges) {
        inDeg[e.to]--;
        if (inDeg[e.to] === 0) {
          queue.push(e.to);
          unlocked.push(nodeLabels[e.to]);
        }
      }
      degRow(`#${order.length}`, nodeLabels[u]);

      steps.push({
        index: steps.length,
        phase: `Position #${order.length}`,
        action: `Placer ${nodeLabels[u]} → débloque [${unlocked.join(', ') || '∅'}]`,
        detail: `Suppression logique de ${nodeLabels[u]} : décrémentation du degré entrant de ses ${outEdges.length} successeur(s).`,
        currentNode: u,
        visitedNodes: [...order],
        frontierNodes: [...queue],
        activeEdgeIds: outEdges.map((x) => x.edgeId),
        selectedEdgeIds: [],
        pathNodeIds: [...order],
        pathEdgeIds: [],
        distances: { ...inDeg },
        predecessors: {},
        structureLabel: 'Ordre topologique courant',
        structureItems: order.map((id, idx) => `${idx + 1}.${nodeLabels[id]}`),
      });
    }

    const hasCycle = order.length < nodeIds.length;
    return {
      algo,
      meta,
      warning: hasCycle
        ? `Cycle détecté ! Seuls ${order.length}/${nodeIds.length} sommets ont pu être ordonnés.`
        : undefined,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: order,
      finalCost: order.length,
      topoOrder: order,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 9. TARJAN STRONGLY CONNECTED COMPONENTS (SCC) ──────────────────────────
  if (algo === 'tarjan_scc') {
    const anyDirected = graph.directed || graph.edges.some((e) => isEdgeDirected(e, graph.directed));
    if (!anyDirected) {
      return emptyBase('L’algorithme de Tarjan (SCC) s’applique aux graphes orientés (activez « Orienté » ou orientez vos arêtes).');
    }
    const adj = buildAdjacency(graph);
    let currentIndex = 0;
    const indices: Record<string, number> = {};
    const lowlink: Record<string, number> = {};
    const onStack = new Set<string>();
    const stack: string[] = [];
    const sccGroups: Record<string, number> = {};
    const sccList: string[][] = [];
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    const recordState = (phase: string, action: string, detail: string, currentNode: string, activeEdges: string[]) => {
      steps.push({
        index: steps.length,
        phase,
        action,
        detail,
        currentNode,
        visitedNodes: Object.keys(indices),
        frontierNodes: [...stack],
        activeEdgeIds: activeEdges,
        selectedEdgeIds: [],
        pathNodeIds: [],
        pathEdgeIds: [],
        distances: { ...lowlink },
        predecessors: {},
        structureLabel: `Pile Tarjan (${sccList.length} SCC)`,
        structureItems: stack.map((id) => `${nodeLabels[id]}(${indices[id]}/${lowlink[id]})`),
        sccGroups: { ...sccGroups },
      });
    };

    const strongConnect = (v: string) => {
      indices[v] = currentIndex;
      lowlink[v] = currentIndex;
      currentIndex++;
      stack.push(v);
      onStack.add(v);

      recordState(
        'Découverte',
        `Visite ${nodeLabels[v]} (idx=${indices[v]}, low=${lowlink[v]})`,
        `Empilement de ${nodeLabels[v]} sur la pile Tarjan.`,
        v,
        [],
      );

      for (const e of adj.get(v) ?? []) {
        const w = e.to;
        if (indices[w] === undefined) {
          strongConnect(w);
          lowlink[v] = Math.min(lowlink[v], lowlink[w]);
        } else if (onStack.has(w)) {
          lowlink[v] = Math.min(lowlink[v], indices[w]);
          recordState(
            'Arc retour',
            `${nodeLabels[v]}→${nodeLabels[w]} : low(${nodeLabels[v]}) = ${lowlink[v]}`,
            `${nodeLabels[w]} est sur la pile → cycle détecté, mise à jour de lowlink.`,
            v,
            [e.edgeId],
          );
        }
      }

      if (lowlink[v] === indices[v]) {
        const comp: string[] = [];
        const groupId = sccList.length + 1;
        while (stack.length > 0) {
          const w = stack.pop()!;
          onStack.delete(w);
          sccGroups[w] = groupId;
          comp.push(w);
          if (w === v) break;
        }
        sccList.push(comp);
        const rowVals: Record<string, string> = {};
        for (const id of nodeIds) {
          rowVals[id] = sccGroups[id]
            ? `SCC#${sccGroups[id]}`
            : indices[id] !== undefined
            ? `${indices[id]}/${lowlink[id]}`
            : '—';
        }
        rows.push({
          step: `SCC #${groupId}`,
          chosen: `{${comp.map((id) => nodeLabels[id]).join(', ')}}`,
          values: rowVals,
        });
        recordState(
          `SCC #${groupId}`,
          `Racine ${nodeLabels[v]} → {${comp.map((id) => nodeLabels[id]).join(', ')}}`,
          `lowlink == index (${indices[v]}) : dépilement complet de la composante fortement connexe #${groupId}.`,
          v,
          [],
        );
      }
    };

    for (const id of nodeIds) {
      if (indices[id] === undefined) strongConnect(id);
    }

    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: [],
      finalCost: sccList.length,
      sccList,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 10. EDMONDS-KARP (MAX FLOW) ────────────────────────────────────────────
  if (algo === 'edmonds_karp') {
    if (src === dst) return emptyBase('La source et le puits doivent être distincts pour le flux maximal.');
    if (hasNegativeEdge) return emptyBase('Les capacités d’un réseau de flux doivent être positives ou nulles.');

    // Build residual capacity matrix by nodeId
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
      cap[e.from][e.to] += Math.max(0, e.weight);
      if (!isEdgeDirected(e, graph.directed)) cap[e.to][e.from] += Math.max(0, e.weight);
    }

    const buildEdgeFlowMap = (): Record<string, number> => {
      const m: Record<string, number> = {};
      for (const e of graph.edges) {
        m[e.id] = Math.max(0, flow[e.from][e.to]);
      }
      return m;
    };

    let maxFlow = 0;
    const steps: GraphTraceStep[] = [];
    const rows: IterationTableRow[] = [];

    steps.push({
      index: 0,
      phase: 'Initialisation Flux',
      action: `Flot initial = 0 (${nodeLabels[src]} → ${nodeLabels[dst]})`,
      detail: 'Recherche de chemins augmentants les plus courts (BFS) dans le graphe résiduel.',
      currentNode: src,
      visitedNodes: [src],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: 'Chemins augmentants',
      structureItems: ['Flot total = 0'],
      flowMap: buildEdgeFlowMap(),
    });

    const augLog: string[] = [];
    let iter = 0;

    while (iter < 100) {
      // BFS on residual capacities
      const parent: Record<string, string | null> = {};
      for (const id of nodeIds) parent[id] = null;
      const visited = new Set<string>([src]);
      const queue: string[] = [src];

      while (queue.length > 0 && !visited.has(dst)) {
        const u = queue.shift()!;
        for (const v of nodeIds) {
          if (!visited.has(v) && cap[u][v] - flow[u][v] > 0) {
            visited.add(v);
            parent[v] = u;
            queue.push(v);
          }
        }
      }

      if (!visited.has(dst)) break;
      iter++;

      // Find bottleneck capacity
      let bottleneck = Infinity;
      const pathNodes: string[] = [];
      let cur: string | null = dst;
      while (cur && cur !== src) {
        pathNodes.unshift(cur);
        const p: string | null = parent[cur] ?? null;
        if (!p) break;
        bottleneck = Math.min(bottleneck, cap[p][cur] - flow[p][cur]);
        cur = p;
      }
      pathNodes.unshift(src);

      // Augment flow
      const pathEdgeIds: string[] = [];
      for (let i = 0; i < pathNodes.length - 1; i++) {
        const u = pathNodes[i];
        const v = pathNodes[i + 1];
        flow[u][v] += bottleneck;
        flow[v][u] -= bottleneck;
        const match = graph.edges.find(
          (e) => (e.from === u && e.to === v) || (e.from === v && e.to === u),
        );
        if (match) pathEdgeIds.push(match.id);
      }

      maxFlow += bottleneck;
      const pathLabel = pathNodes.map((id) => nodeLabels[id]).join('→');
      augLog.push(`+${bottleneck} via ${pathLabel}`);

      const rowVals: Record<string, string> = {};
      for (const id of nodeIds) {
        const outSum = nodeIds.reduce((acc, v) => acc + Math.max(0, flow[id][v]), 0);
        rowVals[id] = `out=${outSum}`;
      }
      rows.push({
        step: `Aug #${iter}`,
        chosen: `+${bottleneck} (${pathLabel})`,
        values: rowVals,
      });

      steps.push({
        index: steps.length,
        phase: `Augmentation #${iter}`,
        action: `+${bottleneck} sur ${pathLabel} (Total = ${maxFlow})`,
        detail: `Goulot d’étranglement résiduel = ${bottleneck}. Flot cumulé porté à ${maxFlow}.`,
        visitedNodes: pathNodes,
        frontierNodes: [],
        activeEdgeIds: pathEdgeIds,
        selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
        pathNodeIds: pathNodes,
        pathEdgeIds,
        distances: {},
        predecessors: parent,
        structureLabel: `Flot max = ${maxFlow}`,
        structureItems: [...augLog],
        flowMap: buildEdgeFlowMap(),
      });
    }

    steps.push({
      index: steps.length,
      phase: 'Flot maximal atteint',
      action: `Flot maximal (${nodeLabels[src]} → ${nodeLabels[dst]}) = ${maxFlow}`,
      detail: `Aucun chemin augmentant supplémentaire dans le graphe résiduel (théorème Flot-Max / Coupe-Min).`,
      visitedNodes: [src, dst],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: graph.edges.filter((e) => flow[e.from][e.to] > 0).map((e) => e.id),
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: `Flot maximal = ${maxFlow}`,
      structureItems: augLog.length > 0 ? augLog : ['Aucun chemin vers le puits'],
      flowMap: buildEdgeFlowMap(),
    });

    return {
      algo,
      meta,
      steps,
      iterationTable: { nodeIds, nodeLabels, rows },
      finalPath: [],
      finalCost: maxFlow,
      maxFlow,
      adjacencyMatrix,
      adjacencyList,
    };
  }

  // ── 11. FLOYD-WARSHALL (ALL-PAIRS SHORTEST PATHS) ──────────────────────────
  const n = nodeIds.length;
  const idxMap = new Map(nodeIds.map((id, i) => [id, i]));
  const distM: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  );
  const nextM: (string | null)[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? nodeIds[j] : null)),
  );

  for (const e of graph.edges) {
    const i = idxMap.get(e.from);
    const j = idxMap.get(e.to);
    if (i === undefined || j === undefined) continue;
    if (e.weight < distM[i][j]) {
      distM[i][j] = e.weight;
      nextM[i][j] = e.to;
    }
    if (!isEdgeDirected(e, graph.directed) && e.weight < distM[j][i]) {
      distM[j][i] = e.weight;
      nextM[j][i] = e.from;
    }
  }

  const cloneMat = (m: number[][]) => m.map((r) => [...r]);
  const cloneNext = (m: (string | null)[][]) => m.map((r) => [...r]);
  const labelsArr = nodeIds.map((id) => nodeLabels[id]);

  const steps: GraphTraceStep[] = [
    {
      index: 0,
      phase: 'Matrice D(0)',
      action: 'Arêtes directes (aucun intermédiaire)',
      detail: 'D(0)[i][j] = poids direct de l’arête (i, j), 0 sur la diagonale, ∞ sinon.',
      visitedNodes: [],
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: 'Pivot k',
      structureItems: ['k = 0 (initial)'],
      floydMatrix: { kIndex: -1, kLabel: 'Init', labels: labelsArr, dist: cloneMat(distM), next: cloneNext(nextM) },
    },
  ];

  const rows: IterationTableRow[] = [];

  for (let k = 0; k < n; k++) {
    let updates = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (Number.isFinite(distM[i][k]) && Number.isFinite(distM[k][j])) {
          const throughK = distM[i][k] + distM[k][j];
          if (throughK < distM[i][j]) {
            distM[i][j] = throughK;
            nextM[i][j] = nextM[i][k];
            updates++;
          }
        }
      }
    }

    const srcIdx = idxMap.get(src) ?? 0;
    const rowVals: Record<string, string> = {};
    for (let j = 0; j < n; j++) {
      const d = distM[srcIdx][j];
      rowVals[nodeIds[j]] = Number.isFinite(d) ? String(d) : '∞';
    }
    rows.push({
      step: `k=${k + 1}`,
      chosen: `Pivot ${labelsArr[k]} (${updates} MAJ)`,
      values: rowVals,
    });

    steps.push({
      index: steps.length,
      phase: `Pivot k = ${labelsArr[k]}`,
      action: `Matrice D(${k + 1}) : ${updates} raccourci(s) via ${labelsArr[k]}`,
      detail: `Pour chaque paire (i, j), test de D[i][${labelsArr[k]}] + D[${labelsArr[k]}][j] < D[i][j].`,
      currentNode: nodeIds[k],
      visitedNodes: nodeIds.slice(0, k + 1),
      frontierNodes: [],
      activeEdgeIds: [],
      selectedEdgeIds: [],
      pathNodeIds: [],
      pathEdgeIds: [],
      distances: {},
      predecessors: {},
      structureLabel: `Pivot k = ${labelsArr[k]}`,
      structureItems: [`${updates} cellule(s) améliorée(s)`],
      floydMatrix: {
        kIndex: k,
        kLabel: labelsArr[k],
        labels: labelsArr,
        dist: cloneMat(distM),
        next: cloneNext(nextM),
      },
    });
  }

  const hasNegativeCycle = distM.some((r, i) => r[i] < 0);
  const srcIdx = idxMap.get(src) ?? 0;
  const dstIdx = idxMap.get(dst) ?? n - 1;
  const finalPath: string[] = [];
  const finalEdgeIds: string[] = [];
  if (!hasNegativeCycle && nextM[srcIdx][dstIdx] !== null) {
    let curId: string | null = src;
    const guard = new Set<string>();
    while (curId && !guard.has(curId)) {
      guard.add(curId);
      finalPath.push(curId);
      if (curId === dst) break;
      const ci: number | undefined = idxMap.get(curId);
      if (ci === undefined) break;
      curId = nextM[ci][dstIdx];
    }
    for (let i = 0; i < finalPath.length - 1; i++) {
      const u = finalPath[i];
      const v = finalPath[i + 1];
      const match = graph.edges.find(
        (e) => (e.from === u && e.to === v) || (!isEdgeDirected(e, graph.directed) && e.from === v && e.to === u),
      );
      if (match) finalEdgeIds.push(match.id);
    }
  }

  const lastStep = steps[steps.length - 1];
  if (lastStep) {
    lastStep.pathNodeIds = finalPath;
    lastStep.pathEdgeIds = finalEdgeIds;
  }

  return {
    algo,
    meta,
    warning: hasNegativeCycle ? 'Diagonale négative détectée : présence d’un cycle absorbant négatif.' : undefined,
    hasNegativeCycle,
    steps,
    iterationTable: { nodeIds, nodeLabels, rows },
    finalPath,
    finalCost: !hasNegativeCycle && Number.isFinite(distM[srcIdx][dstIdx]) ? distM[srcIdx][dstIdx] : null,
    adjacencyMatrix,
    adjacencyList,
  };
}

// ── Export Helpers (Mermaid / JSON / Reference Code) ─────────────────────────

export function exportGraphToMermaid(graph: GraphData, highlightPath: string[] = []): string {
  const lines = ['graph LR'];
  for (const n of graph.nodes) {
    if (n.label !== n.id) {
      lines.push(`    ${n.id}["${n.label.replace(/"/g, "'")}"]`);
    }
  }
  for (const e of graph.edges) {
    const arrow = isEdgeDirected(e, graph.directed) ? '-->' : '---';
    lines.push(`    ${e.from} ${arrow}|${e.weight}| ${e.to}`);
  }
  if (highlightPath.length > 0) {
    lines.push(`    classDef optimal fill:#e5484d,stroke:#fff,color:#fff;`);
    lines.push(`    class ${highlightPath.join(',')} optimal;`);
  }
  return lines.join('\n');
}

export function exportGraphAlgoCode(
  algo: GraphAlgoId,
  lang: 'python' | 'cpp' | 'rust',
): string {
  if (algo === 'dijkstra' || algo === 'astar') {
    if (lang === 'python') {
      return `import heapq

def dijkstra(adj: dict[str, list[tuple[str, float]]], start: str):
    dist = {node: float('inf') for node in adj}
    pred = {node: None for node in adj}
    dist[start] = 0.0
    pq = [(0.0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in adj[u]:
            if d + w < dist[v]:
                dist[v] = d + w
                pred[v] = u
                heapq.heappush(pq, (dist[v], v))
    return dist, pred`;
    }
    if (lang === 'cpp') {
      return `#include <queue>
#include <vector>
#include <limits>
using namespace std;

vector<double> dijkstra(int n, const vector<vector<pair<int,double>>>& adj, int src) {
    const double INF = numeric_limits<double>::infinity();
    vector<double> dist(n, INF);
    priority_queue<pair<double,int>, vector<pair<double,int>>, greater<>> pq;
    dist[src] = 0.0;
    pq.push({0.0, src});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (d + w < dist[v]) {
                dist[v] = d + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}`;
    }
    return `use std::collections::BinaryHeap;
use std::cmp::Reverse;

pub fn dijkstra(adj: &[Vec<(usize, u64)>], start: usize) -> Vec<u64> {
    let mut dist = vec![u64::MAX; adj.len()];
    let mut heap = BinaryHeap::new();
    dist[start] = 0;
    heap.push(Reverse((0u64, start)));
    while let Some(Reverse((d, u))) = heap.pop() {
        if d > dist[u] { continue; }
        for &(v, w) in &adj[u] {
            if d.saturating_add(w) < dist[v] {
                dist[v] = d + w;
                heap.push(Reverse((dist[v], v)));
            }
        }
    }
    dist
}`;
  }

  if (algo === 'bellman_ford') {
    if (lang === 'python') {
      return `def bellman_ford(nodes, edges, start):
    dist = {u: float('inf') for u in nodes}
    dist[start] = 0
    for _ in range(len(nodes) - 1):
        changed = False
        for u, v, w in edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                changed = True
        if not changed:
            break
    has_neg_cycle = any(dist[u] + w < dist[v] for u, v, w in edges)
    return dist, has_neg_cycle`;
    }
    return `// Bellman-Ford O(V * E) — détection de cycle absorbant négatif
// Effectue |V|-1 passes de relâchement sur la liste des arcs (u, v, w),
// puis une |V|-ième passe : toute amélioration signale un cycle négatif.`;
  }

  if (algo === 'kruskal' || algo === 'prim') {
    return lang === 'python'
      ? `def kruskal(nodes, edges):
    parent = {u: u for u in nodes}
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    mst = []
    for u, v, w in sorted(edges, key=lambda e: e[2]):
        ru, rv = find(u), find(v)
        if ru != rv:
            parent[ru] = rv
            mst.append((u, v, w))
    return mst`
      : `// Arbre Couvrant Minimal (${algo.toUpperCase()})
// Complexité : ${GRAPH_ALGO_META[algo].complexityTime} | Mémoire : ${GRAPH_ALGO_META[algo].complexitySpace}`;
  }

  return `// ${GRAPH_ALGO_META[algo].name} (${lang.toUpperCase()})
// Complexité temps : ${GRAPH_ALGO_META[algo].complexityTime}
// Complexité espace : ${GRAPH_ALGO_META[algo].complexitySpace}
// ${GRAPH_ALGO_META[algo].description}`;
}

import { type GraphData, type GraphTraceStep, isEdgeDirected } from './algoGraphEngine.ts';
import type { ExtGridCellType, ExtGridTraceStep } from './algoGridAdvancedEngine.ts';
import { type GridCoord, gridKey, type TreeTraceStep } from './algoGridAndSortEngine.ts';

// ── 1. Personal Sandbox Snippet Library (localStorage) ───────────────────────

export type SandboxDomain = 'sort' | 'graph' | 'grid';

export interface SavedSandboxSnippet {
  id: string;
  domain: SandboxDomain;
  name: string;
  code: string;
  savedAt: number;
}

const SNIPPETS_KEY = 'cryptinel.algoStudio.customSnippets.v1';

export function loadSavedSnippets(domain?: SandboxDomain): SavedSandboxSnippet[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SNIPPETS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedSandboxSnippet[];
    if (!Array.isArray(list)) return [];
    return domain ? list.filter((s) => s.domain === domain) : list;
  } catch {
    return [];
  }
}

export function saveSandboxSnippet(domain: SandboxDomain, name: string, code: string): SavedSandboxSnippet[] {
  if (typeof window === 'undefined') return [];
  const all = loadSavedSnippets();
  const cleanName = name.trim() || `Mon algo ${domain} (${all.length + 1})`;
  const entry: SavedSandboxSnippet = {
    id: `sn-${Date.now()}`,
    domain,
    name: cleanName.slice(0, 48),
    code,
    savedAt: Date.now(),
  };
  const next = [entry, ...all.filter((s) => !(s.domain === domain && s.name === entry.name))].slice(0, 60);
  try {
    window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
  } catch {}
  return next.filter((s) => s.domain === domain);
}

export function deleteSandboxSnippet(id: string, domain: SandboxDomain): SavedSandboxSnippet[] {
  if (typeof window === 'undefined') return [];
  const next = loadSavedSnippets().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
  } catch {}
  return next.filter((s) => s.domain === domain);
}

// ── 2. Custom Graph JS Sandbox ───────────────────────────────────────────────

export const CUSTOM_GRAPH_TEMPLATES: Array<{ id: string; name: string; code: string }> = [
  {
    id: 'bfs_custom',
    name: 'Mon BFS (File FIFO)',
    code: `// API : source, target, neighbors(u) -> [{to, weight, edgeId}],
// visit(u, note?), frontier(u), selectEdge(edgeId), setDist(u, d), setPath(ids)
const queue = [source];
const seen = new Set([source]);
const parent = { [source]: null };
setDist(source, 0);
frontier(source);

while (queue.length > 0) {
  const u = queue.shift();
  visit(u, 'Exploration BFS de ' + u);
  if (u === target) break;
  for (const nb of neighbors(u)) {
    if (!seen.has(nb.to)) {
      seen.add(nb.to);
      parent[nb.to] = u;
      selectEdge(nb.edgeId);
      setDist(nb.to, (getDist(u) ?? 0) + 1);
      frontier(nb.to);
      queue.push(nb.to);
    }
  }
}

// Reconstruction du chemin
if (seen.has(target)) {
  const path = [];
  for (let cur = target; cur; cur = parent[cur]) path.unshift(cur);
  setPath(path);
}`,
  },
  {
    id: 'dijkstra_custom',
    name: 'Mon Dijkstra (Poids +)',
    code: `// Dijkstra personnalisé sur le graphe actif
const dist = {};
const parent = {};
const fixed = new Set();
dist[source] = 0;
setDist(source, 0);
frontier(source);

while (fixed.size < nodes.length) {
  let u = null;
  let best = Infinity;
  for (const nd of nodes) {
    const d = dist[nd.id] ?? Infinity;
    if (!fixed.has(nd.id) && d < best) { best = d; u = nd.id; }
  }
  if (!u || !Number.isFinite(best)) break;
  fixed.add(u);
  visit(u, 'Sommet fixé : ' + u + ' (d=' + best + ')');
  if (u === target) break;

  for (const nb of neighbors(u)) {
    const cand = best + nb.weight;
    if (cand < (dist[nb.to] ?? Infinity)) {
      dist[nb.to] = cand;
      parent[nb.to] = u;
      setDist(nb.to, cand);
      selectEdge(nb.edgeId);
      frontier(nb.to);
    }
  }
}

if (Number.isFinite(dist[target])) {
  const path = [];
  for (let cur = target; cur; cur = parent[cur]) path.unshift(cur);
  setPath(path);
}`,
  },
];

export interface CustomGraphRunResult {
  steps: GraphTraceStep[];
  finalPath: string[];
  error?: string;
  errorLine?: number;
}

export function runCustomGraphSandbox(
  graph: GraphData,
  sourceId: string,
  targetId: string,
  code: string,
): CustomGraphRunResult {
  const visited = new Set<string>();
  const front = new Set<string>();
  const selectedEdges = new Set<string>();
  const distances: Record<string, number> = {};
  for (const n of graph.nodes) distances[n.id] = Infinity;
  let pathNodeIds: string[] = [];
  let pathEdgeIds: string[] = [];
  const steps: GraphTraceStep[] = [];
  let ops = 0;
  const MAX_OPS = 4000;

  const adj = new Map<string, Array<{ to: string; weight: number; edgeId: string }>>();
  for (const n of graph.nodes) adj.set(n.id, []);
  for (const e of graph.edges) {
    adj.get(e.from)?.push({ to: e.to, weight: e.weight, edgeId: e.id });
    if (!isEdgeDirected(e, graph.directed)) {
      adj.get(e.to)?.push({ to: e.from, weight: e.weight, edgeId: e.id });
    }
  }

  const snap = (phase: string, action: string, detail: string, currentNode?: string, activeEdgeIds: string[] = []) => {
    if (steps.length >= 260) return;
    steps.push({
      index: steps.length,
      phase,
      action,
      detail,
      currentNode,
      visitedNodes: Array.from(visited),
      frontierNodes: Array.from(front),
      activeEdgeIds,
      selectedEdgeIds: Array.from(selectedEdges),
      pathNodeIds: [...pathNodeIds],
      pathEdgeIds: [...pathEdgeIds],
      distances: { ...distances },
      predecessors: {},
      structureLabel: 'Frontière (Perso)',
      structureItems: Array.from(front).slice(0, 12),
    });
  };

  const t0 = performance.now();
  const guard = () => {
    ops++;
    if (ops > MAX_OPS || performance.now() - t0 > 1200) {
      throw new Error(`Limite de sécurité atteinte (${MAX_OPS} opérations / 1.2s — boucle infinie ?).`);
    }
  };

  if (/\b(__TAURI|__TAURI_INTERNALS__|globalThis|self|window|document|fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|Worker|Function|eval|import)\b/.test(code)) {
    throw new Error('Code refusé par la politique de sécurité du bac à sable.');
  }

  snap('Init Perso', `Départ ${sourceId} → Cible ${targetId}`, 'Exécution du script personnalisé.');

  try {
    const fn = new Function(
      'nodes',
      'edges',
      'source',
      'target',
      'neighbors',
      'visit',
      'frontier',
      'selectEdge',
      'setDist',
      'getDist',
      'setPath',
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
      `"use strict";\n${code}`,
    );

    fn(
      graph.nodes.map((n) => ({ ...n })),
      graph.edges.map((e) => ({ ...e })),
      sourceId,
      targetId,
      (u: string) => {
        guard();
        return [...(adj.get(u) ?? [])];
      },
      (u: string, note?: string) => {
        guard();
        visited.add(u);
        front.delete(u);
        snap('Visite', `Visite ${u}`, note || `Sommet ${u} visité.`, u);
      },
      (u: string) => {
        guard();
        if (!visited.has(u)) front.add(u);
      },
      (edgeId: string) => {
        guard();
        selectedEdges.add(edgeId);
        snap('Arête', `Arête ${edgeId}`, `Arête ${edgeId} retenue.`, undefined, [edgeId]);
      },
      (u: string, d: number) => {
        guard();
        distances[u] = d;
      },
      (u: string) => {
        guard();
        return distances[u];
      },
      (ids: string[]) => {
        guard();
        pathNodeIds = Array.isArray(ids) ? ids.map(String) : [];
        pathEdgeIds = [];
        for (let i = 0; i + 1 < pathNodeIds.length; i++) {
          const a = pathNodeIds[i];
          const b = pathNodeIds[i + 1];
          const hit = graph.edges.find(
            (e) => (e.from === a && e.to === b) || (!isEdgeDirected(e, graph.directed) && e.from === b && e.to === a),
          );
          if (hit) pathEdgeIds.push(hit.id);
        }
        snap('Chemin trouvé', `Chemin (${pathNodeIds.length} sommets)`, pathNodeIds.join(' → '), pathNodeIds[pathNodeIds.length - 1]);
      },
      (msg: string) => {
        guard();
        snap('Log', String(msg).slice(0, 42), String(msg));
      },
    );

    return { steps, finalPath: pathNodeIds };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lineMatch = err instanceof Error && err.stack ? err.stack.match(/<anonymous>:(\d+):/) : null;
    const errorLine = lineMatch ? Math.max(1, Number(lineMatch[1]) - 2) : undefined;
    return { steps, finalPath: [], error: msg, errorLine };
  }
}

// ── 3. Custom 2D Grid JS Sandbox ─────────────────────────────────────────────

export const CUSTOM_GRID_TEMPLATES: Array<{ id: string; name: string; code: string }> = [
  {
    id: 'grid_bfs_custom',
    name: 'Mon BFS Grille 2D',
    code: `// API : rows, cols, start, goal, isWall(r,c), cost(r,c),
// neighbors(r,c) -> [{r,c,cost}], visit(r,c), frontier(r,c), setPath(cells)
const key = (p) => p.r + ',' + p.c;
const q = [start];
const seen = new Set([key(start)]);
const parent = { [key(start)]: null };
frontier(start.r, start.c);

while (q.length > 0) {
  const cur = q.shift();
  visit(cur.r, cur.c);
  if (cur.r === goal.r && cur.c === goal.c) break;
  for (const nb of neighbors(cur.r, cur.c)) {
    const k = key(nb);
    if (!seen.has(k)) {
      seen.add(k);
      parent[k] = cur;
      frontier(nb.r, nb.c);
      q.push(nb);
    }
  }
}

if (seen.has(key(goal))) {
  const path = [];
  for (let cur = goal; cur; cur = parent[key(cur)]) path.unshift(cur);
  setPath(path);
}`,
  },
  {
    id: 'grid_greedy_custom',
    name: 'Mon Greedy Manhattan',
    code: `// Recherche Gloutonne guidée par la distance de Manhattan
const key = (p) => p.r + ',' + p.c;
const h = (p) => Math.abs(p.r - goal.r) + Math.abs(p.c - goal.c);
const open = [{ ...start, score: h(start) }];
const seen = new Set([key(start)]);
const parent = { [key(start)]: null };

while (open.length > 0) {
  open.sort((a, b) => a.score - b.score);
  const cur = open.shift();
  visit(cur.r, cur.c);
  if (cur.r === goal.r && cur.c === goal.c) break;
  for (const nb of neighbors(cur.r, cur.c)) {
    const k = key(nb);
    if (!seen.has(k)) {
      seen.add(k);
      parent[k] = cur;
      frontier(nb.r, nb.c);
      open.push({ ...nb, score: h(nb) });
    }
  }
}

if (seen.has(key(goal))) {
  const path = [];
  for (let cur = goal; cur; cur = parent[key(cur)]) path.unshift(cur);
  setPath(path);
}`,
  },
];

export interface CustomGridRunResult {
  steps: ExtGridTraceStep[];
  finalPath: GridCoord[];
  error?: string;
  errorLine?: number;
}

export function runCustomGridSandbox(
  grid: ExtGridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  code: string,
): CustomGridRunResult {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const visited = new Set<string>();
  const front = new Set<string>();
  let pathKeys: string[] = [];
  let finalPath: GridCoord[] = [];
  const steps: ExtGridTraceStep[] = [];
  let ops = 0;
  const MAX_OPS = 12000;

  const t0 = performance.now();
  const guard = () => {
    ops++;
    if (ops > MAX_OPS || performance.now() - t0 > 1200) {
      throw new Error(`Limite de sécurité atteinte (${MAX_OPS} opérations / 1.2s).`);
    }
  };

  if (/\b(__TAURI|__TAURI_INTERNALS__|globalThis|self|window|document|fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|Worker|Function|eval|import)\b/.test(code)) {
    throw new Error('Code refusé par la politique de sécurité du bac à sable.');
  }

  const snap = (cur: GridCoord, action: string) => {
    if (steps.length >= 320) return;
    steps.push({
      step: steps.length + 1,
      current: cur,
      action,
      g: visited.size,
      h: Math.abs(cur.r - goal.r) + Math.abs(cur.c - goal.c),
      f: visited.size + Math.abs(cur.r - goal.r) + Math.abs(cur.c - goal.c),
      visitedKeys: Array.from(visited),
      frontierKeys: Array.from(front),
      pathKeys: [...pathKeys],
    });
  };

  const isWall = (r: number, c: number) => r < 0 || r >= rows || c < 0 || c >= cols || grid[r][c] === 1;
  const cellCost = (r: number, c: number) => (isWall(r, c) ? Infinity : grid[r][c] === 2 ? 5 : 1);

  try {
    const fn = new Function(
      'rows',
      'cols',
      'start',
      'goal',
      'isWall',
      'cost',
      'neighbors',
      'visit',
      'frontier',
      'setPath',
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
      `"use strict";\n${code}`,
    );

    fn(
      rows,
      cols,
      { ...start },
      { ...goal },
      (r: number, c: number) => {
        guard();
        return isWall(r, c);
      },
      (r: number, c: number) => {
        guard();
        return cellCost(r, c);
      },
      (r: number, c: number) => {
        guard();
        const out: Array<{ r: number; c: number; cost: number }> = [];
        for (const [dr, dc] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!isWall(nr, nc)) out.push({ r: nr, c: nc, cost: cellCost(nr, nc) });
        }
        return out;
      },
      (r: number, c: number) => {
        guard();
        const k = gridKey(r, c);
        visited.add(k);
        front.delete(k);
        snap({ r, c }, `Visite (${r}, ${c})`);
      },
      (r: number, c: number) => {
        guard();
        const k = gridKey(r, c);
        if (!visited.has(k)) front.add(k);
      },
      (cells: GridCoord[]) => {
        guard();
        finalPath = Array.isArray(cells) ? cells.map((p) => ({ r: Number(p.r), c: Number(p.c) })) : [];
        pathKeys = finalPath.map((p) => gridKey(p.r, p.c));
        snap(goal, `Chemin Perso (${finalPath.length} cases)`);
      },
    );

    return { steps, finalPath };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lineMatch = err instanceof Error && err.stack ? err.stack.match(/<anonymous>:(\d+):/) : null;
    const errorLine = lineMatch ? Math.max(1, Number(lineMatch[1]) - 2) : undefined;
    return { steps, finalPath: [], error: msg, errorLine };
  }
}

// ── 4. Interactive "Prédis la prochaine étape" Pedagogy Engine ───────────────

export interface GraphPredictPrompt {
  targetType: 'node' | 'edge';
  expectedId: string;
  nextStepIdx: number;
  question: string;
  explanation: string;
}

export function getNextGraphPredictPrompt(
  algo: string,
  steps: GraphTraceStep[],
  currentIdx: number,
): GraphPredictPrompt | null {
  if (algo === 'dijkstra' || algo === 'astar') {
    const curVis = new Set(steps[currentIdx]?.visitedNodes ?? []);
    for (let i = currentIdx + 1; i < steps.length; i++) {
      const st = steps[i];
      if (st.currentNode && !curVis.has(st.currentNode)) {
        return {
          targetType: 'node',
          expectedId: st.currentNode,
          nextStepIdx: i,
          question: `Cliquez sur le PROCHAIN sommet définitivement fixé par ${algo === 'astar' ? 'A*' : 'Dijkstra'} :`,
          explanation: `${st.currentNode} possède la plus petite distance (${st.distances[st.currentNode] ?? '?'}) parmi les sommets non fixés.`,
        };
      }
    }
    return null;
  }

  if (algo === 'kruskal' || algo === 'prim') {
    const curSel = new Set(steps[currentIdx]?.selectedEdgeIds ?? []);
    for (let i = currentIdx + 1; i < steps.length; i++) {
      const st = steps[i];
      const added = st.selectedEdgeIds.find((eid) => !curSel.has(eid));
      if (added) {
        return {
          targetType: 'edge',
          expectedId: added,
          nextStepIdx: i,
          question: `Cliquez sur la PROCHAINE arête acceptée dans l'arbre couvrant (${algo.toUpperCase()}) :`,
          explanation: `L'arête choisie (${st.action}) est l'arête de poids minimal ne formant aucun cycle.`,
        };
      }
    }
    return null;
  }
  return null;
}

export type AvlRotationAnswer = 'none' | 'LL' | 'RR' | 'LR' | 'RL';

export interface AvlPredictPrompt {
  nextStepIdx: number;
  expected: AvlRotationAnswer;
  question: string;
  explanation: string;
}

export function getNextAvlPredictPrompt(
  steps: TreeTraceStep[],
  currentIdx: number,
): AvlPredictPrompt | null {
  if (currentIdx + 1 >= steps.length) return null;
  const next = steps[currentIdx + 1];
  const txt = `${next.action} ${next.detail}`;
  let expected: AvlRotationAnswer = 'none';
  if (txt.includes('(LL)')) expected = 'LL';
  else if (txt.includes('(RR)')) expected = 'RR';
  else if (txt.includes('(LR)')) expected = 'LR';
  else if (txt.includes('(RL)')) expected = 'RL';

  return {
    nextStepIdx: currentIdx + 1,
    expected,
    question: `Prochaine étape (« ${next.action.replace(' + AVL', '')} ») : quelle rotation AVL va se déclencher ?`,
    explanation: next.detail,
  };
}

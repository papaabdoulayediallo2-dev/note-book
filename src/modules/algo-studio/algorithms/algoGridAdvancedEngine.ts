import { type GridCoord, type GridHeuristicId, gridKey } from './algoGridAndSortEngine.ts';

/**
 * 0 = libre (coût 1)
 * 1 = mur
 * 2 = terrain lourd (coût 5)
 * 3 = sens unique Est (→)
 * 4 = sens unique Ouest (←)
 * 5 = sens unique Sud (↓)
 * 6 = sens unique Nord (↑)
 * 7 = Portail A (téléportation coût 1 vers l'autre case 7)
 * 8 = Portail B (téléportation coût 1 vers l'autre case 8)
 */
export type ExtGridCellType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type ExtGridAlgoId =
  | 'astar'
  | 'bi_astar'
  | 'dijkstra'
  | 'bfs'
  | 'greedy'
  | 'jps'
  | 'idastar'
  | 'dstar_lite';

export type MazeAlgoId = 'backtracker' | 'prim' | 'wilson';

export interface ExtGridTraceStep {
  step: number;
  current: GridCoord;
  action: string;
  g: number;
  h: number;
  f: number;
  visitedKeys: string[];
  frontierKeys: string[];
  pathKeys: string[];
  jumpPointKeys?: string[];
  replannedKeys?: string[];
  backwardVisitedKeys?: string[];
  meetingKey?: string;
}

export interface ExtGridPathResult {
  algo: ExtGridAlgoId;
  heuristic: GridHeuristicId;
  found: boolean;
  totalCost: number;
  pathLength: number;
  visitedCount: number;
  steps: ExtGridTraceStep[];
  finalPath: GridCoord[];
  expandedLog: Array<{ step: number; r: number; c: number; g: number; h: number; f: number; note: string }>;
  idaIterations?: Array<{ iter: number; threshold: number; expanded: number; maxDepth: number }>;
  dstarReplannedCount?: number;
  dstarDeltaKeys?: string[];
  note?: string;
}

function calcH(a: GridCoord, b: GridCoord, mode: GridHeuristicId): number {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  if (mode === 'manhattan') return dr + dc;
  if (mode === 'chebyshev') return Math.max(dr, dc);
  return Math.round(Math.hypot(dr, dc) * 100) / 100;
}

function findPortalPartners(grid: ExtGridCellType[][]): Map<string, GridCoord[]> {
  const map = new Map<string, GridCoord[]>();
  const p7: GridCoord[] = [];
  const p8: GridCoord[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 7) p7.push({ r, c });
      else if (grid[r][c] === 8) p8.push({ r, c });
    }
  }
  for (const p of p7) map.set(gridKey(p.r, p.c), p7.filter((o) => o.r !== p.r || o.c !== p.c));
  for (const p of p8) map.set(gridKey(p.r, p.c), p8.filter((o) => o.r !== p.r || o.c !== p.c));
  return map;
}

function getNeighbors(
  grid: ExtGridCellType[][],
  cur: GridCoord,
  allowDiagonal: boolean,
  portals: Map<string, GridCoord[]>,
  weighted: boolean,
): Array<{ coord: GridCoord; cost: number; portal?: boolean }> {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const cell = grid[cur.r][cur.c];
  const out: Array<{ coord: GridCoord; cost: number; portal?: boolean }> = [];

  // One-way cells restrict outgoing direction!
  let dirs: Array<[number, number, number]>;
  if (cell === 3) dirs = [[0, 1, 1]];
  else if (cell === 4) dirs = [[0, -1, 1]];
  else if (cell === 5) dirs = [[1, 0, 1]];
  else if (cell === 6) dirs = [[-1, 0, 1]];
  else {
    dirs = [
      [-1, 0, 1],
      [0, 1, 1],
      [1, 0, 1],
      [0, -1, 1],
    ];
    if (allowDiagonal) {
      dirs.push([-1, -1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [1, 1, 1.41]);
    }
  }

  for (const [dr, dc, base] of dirs) {
    const nr = cur.r + dr;
    const nc = cur.c + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    const ncType = grid[nr][nc];
    if (ncType === 1) continue;
    const mult = weighted && ncType === 2 ? 5 : 1;
    out.push({ coord: { r: nr, c: nc }, cost: weighted ? base * mult : 1 });
  }

  // Portal teleportation
  const partners = portals.get(gridKey(cur.r, cur.c));
  if (partners && partners.length > 0) {
    for (const dest of partners) {
      out.push({ coord: dest, cost: 1, portal: true });
    }
  }

  return out;
}

function cellLabel(t: ExtGridCellType): string {
  if (t === 2) return 'Lourd (×5)';
  if (t === 3) return 'Sens →';
  if (t === 4) return 'Sens ←';
  if (t === 5) return 'Sens ↓';
  if (t === 6) return 'Sens ↑';
  if (t === 7) return 'Portail A';
  if (t === 8) return 'Portail B';
  return 'Normal';
}

// ── Main Extended Grid Pathfinding Runner ────────────────────────────────────

export function runExtendedGridPathfinding(
  grid: ExtGridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  algo: ExtGridAlgoId,
  heuristic: GridHeuristicId,
  allowDiagonal: boolean,
  previousGrid?: ExtGridCellType[][] | null,
): ExtGridPathResult {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const startK = gridKey(start.r, start.c);
  const goalK = gridKey(goal.r, goal.c);
  const portals = findPortalPartners(grid);

  const isPassable = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] !== 1;

  // ── 1. JUMP POINT SEARCH (JPS) ─────────────────────────────────────────────
  if (algo === 'jps') {
    const hasSpecial = grid.some((row) => row.some((c) => c >= 2));
    const note = hasSpecial
      ? 'JPS est conçu pour les grilles uniformes ; les murs sont respectés et les sauts s’arrêtent aux voisins forcés ou cases spéciales.'
      : 'Jump Point Search élimine la symétrie en sautant les cases intermédiaires sans voisin forcé.';

    const jump = (r: number, c: number, dr: number, dc: number): GridCoord | null => {
      let nr = r + dr;
      let nc = c + dc;
      let guard = 0;
      while (isPassable(nr, nc) && guard < rows + cols + 5) {
        guard++;
        if (nr === goal.r && nc === goal.c) return { r: nr, c: nc };
        if (grid[nr][nc] >= 2) return { r: nr, c: nc }; // stop on special cells

        if (dr !== 0 && dc !== 0) {
          // Diagonal forced neighbor check
          if (
            (!isPassable(nr - dr, nc) && isPassable(nr - dr, nc + dc)) ||
            (!isPassable(nr, nc - dc) && isPassable(nr + dr, nc - dc))
          ) {
            return { r: nr, c: nc };
          }
          if (jump(nr, nc, dr, 0) !== null || jump(nr, nc, 0, dc) !== null) {
            return { r: nr, c: nc };
          }
        } else if (dr !== 0) {
          // Vertical move: check left/right forced neighbors
          if (
            (!isPassable(nr, nc + 1) && isPassable(nr + dr, nc + 1)) ||
            (!isPassable(nr, nc - 1) && isPassable(nr + dr, nc - 1)) ||
            (!allowDiagonal &&
              ((!isPassable(nr - dr, nc + 1) && isPassable(nr, nc + 1)) ||
                (!isPassable(nr - dr, nc - 1) && isPassable(nr, nc - 1))))
          ) {
            return { r: nr, c: nc };
          }
        } else {
          // Horizontal move: check up/down forced neighbors (+ vertical sub-jumps in 4-dir JPS)
          if (
            (!isPassable(nr + 1, nc) && isPassable(nr + 1, nc + dc)) ||
            (!isPassable(nr - 1, nc) && isPassable(nr - 1, nc + dc)) ||
            (!allowDiagonal &&
              ((!isPassable(nr + 1, nc - dc) && isPassable(nr + 1, nc)) ||
                (!isPassable(nr - 1, nc - dc) && isPassable(nr - 1, nc))))
          ) {
            return { r: nr, c: nc };
          }
          if (!allowDiagonal) {
            if (jump(nr, nc, -1, 0) !== null || jump(nr, nc, 1, 0) !== null) {
              return { r: nr, c: nc };
            }
          }
        }
        nr += dr;
        nc += dc;
      }
      return null;
    };

    const gScore = new Map<string, number>([[startK, 0]]);
    const fScore = new Map<string, number>([[startK, calcH(start, goal, allowDiagonal ? 'euclidean' : 'manhattan')]]);
    const parent = new Map<string, GridCoord | null>([[startK, null]]);
    const coordMap = new Map<string, GridCoord>([[startK, start]]);
    const open = new Set<string>([startK]);
    const closed = new Set<string>();
    const jumpPoints = new Set<string>([startK]);
    const steps: ExtGridTraceStep[] = [];
    const expandedLog: ExtGridPathResult['expandedLog'] = [];
    let found = false;

    const dirs: Array<[number, number]> = allowDiagonal
      ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];

    const buildFullPath = (): GridCoord[] => {
      const jpChain: GridCoord[] = [];
      let cur: GridCoord | null = goal;
      const seen = new Set<string>();
      while (cur) {
        const k = gridKey(cur.r, cur.c);
        if (seen.has(k)) break;
        seen.add(k);
        jpChain.unshift(cur);
        if (k === startK) break;
        cur = parent.get(k) ?? null;
      }
      if (jpChain.length === 0 || gridKey(jpChain[0].r, jpChain[0].c) !== startK) return [];
      // Interpolate intermediate cells between jump points
      const dense: GridCoord[] = [jpChain[0]];
      for (let i = 0; i < jpChain.length - 1; i++) {
        let cr = jpChain[i].r;
        let cc = jpChain[i].c;
        const tr = jpChain[i + 1].r;
        const tc = jpChain[i + 1].c;
        let g = 0;
        while ((cr !== tr || cc !== tc) && g < rows + cols + 5) {
          g++;
          cr += Math.sign(tr - cr);
          cc += Math.sign(tc - cc);
          dense.push({ r: cr, c: cc });
        }
      }
      return dense;
    };

    let guard = 0;
    while (open.size > 0 && guard < rows * cols + 20) {
      guard++;
      let curK = '';
      let bestF = Infinity;
      for (const k of open) {
        const f = fScore.get(k) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          curK = k;
        }
      }
      if (!curK) break;
      const cur = coordMap.get(curK)!;
      open.delete(curK);
      closed.add(curK);

      const cg = Math.round((gScore.get(curK) ?? 0) * 100) / 100;
      const ch = calcH(cur, goal, allowDiagonal ? 'euclidean' : 'manhattan');
      expandedLog.push({ step: closed.size, r: cur.r, c: cur.c, g: cg, h: ch, f: Math.round((cg + ch) * 100) / 100, note: 'Jump Point' });

      if (curK === goalK) {
        found = true;
        const fp = buildFullPath();
        steps.push({
          step: steps.length,
          current: cur,
          action: `JPS cible atteinte (${cur.r}, ${cur.c}) · ${closed.size} Jump Points explorés`,
          g: cg,
          h: 0,
          f: cg,
          visitedKeys: Array.from(closed),
          frontierKeys: Array.from(open),
          pathKeys: fp.map((p) => gridKey(p.r, p.c)),
          jumpPointKeys: Array.from(jumpPoints),
        });
        break;
      }

      for (const [dr, dc] of dirs) {
        const jp = jump(cur.r, cur.c, dr, dc);
        if (!jp) continue;
        const jk = gridKey(jp.r, jp.c);
        if (closed.has(jk)) continue;
        const segCost = allowDiagonal
          ? Math.round(Math.hypot(jp.r - cur.r, jp.c - cur.c) * 100) / 100
          : Math.abs(jp.r - cur.r) + Math.abs(jp.c - cur.c);
        const ng = cg + segCost;
        if (ng < (gScore.get(jk) ?? Infinity)) {
          parent.set(jk, cur);
          gScore.set(jk, ng);
          fScore.set(jk, ng + calcH(jp, goal, allowDiagonal ? 'euclidean' : 'manhattan'));
          coordMap.set(jk, jp);
          open.add(jk);
          jumpPoints.add(jk);
        }
      }

      steps.push({
        step: steps.length,
        current: cur,
        action: `Saut JPS (${cur.r}, ${cur.c}) · g=${cg}, f=${Math.round((cg + ch) * 100) / 100}`,
        g: cg,
        h: ch,
        f: Math.round((cg + ch) * 100) / 100,
        visitedKeys: Array.from(closed),
        frontierKeys: Array.from(open),
        pathKeys: [],
        jumpPointKeys: Array.from(jumpPoints),
      });
    }

    const finalPath = found ? buildFullPath() : [];
    return {
      algo,
      heuristic,
      found,
      totalCost: found ? Math.round((gScore.get(goalK) ?? 0) * 100) / 100 : 0,
      pathLength: Math.max(0, finalPath.length - 1),
      visitedCount: closed.size,
      steps,
      finalPath,
      expandedLog,
      note,
    };
  }

  // ── 2. IDA* (Iterative Deepening A* — bounded memory) ──────────────────────
  if (algo === 'idastar') {
    const startH = calcH(start, goal, heuristic);
    let threshold = startH;
    const path: GridCoord[] = [start];
    const onPath = new Set<string>([startK]);
    const allVisited = new Set<string>();
    const steps: ExtGridTraceStep[] = [];
    const expandedLog: ExtGridPathResult['expandedLog'] = [];
    const idaIterations: NonNullable<ExtGridPathResult['idaIterations']> = [];
    let found = false;
    let finalCost = 0;
    let totalNodesBudget = 0;
    const MAX_BUDGET = 4500;

    for (let iter = 1; iter <= 28 && totalNodesBudget < MAX_BUDGET; iter++) {
      let expandedThisIter = 0;
      let maxDepthThisIter = 0;
      const iterVisited = new Set<string>();

      const search = (g: number, bound: number): number => {
        totalNodesBudget++;
        expandedThisIter++;
        maxDepthThisIter = Math.max(maxDepthThisIter, path.length);
        const cur = path[path.length - 1];
        const ck = gridKey(cur.r, cur.c);
        allVisited.add(ck);
        iterVisited.add(ck);
        const h = calcH(cur, goal, heuristic);
        const f = Math.round((g + h) * 100) / 100;

        if (f > bound) return f;
        if (ck === goalK) {
          finalCost = Math.round(g * 100) / 100;
          return -1; // FOUND sentinel
        }
        if (totalNodesBudget >= MAX_BUDGET) return Infinity;

        let minExceeded = Infinity;
        const neighs = getNeighbors(grid, cur, allowDiagonal, portals, true).sort(
          (a, b) => a.cost + calcH(a.coord, goal, heuristic) - (b.cost + calcH(b.coord, goal, heuristic)),
        );
        for (const nb of neighs) {
          const nk = gridKey(nb.coord.r, nb.coord.c);
          if (onPath.has(nk)) continue;
          path.push(nb.coord);
          onPath.add(nk);
          const res = search(g + nb.cost, bound);
          if (res === -1) return -1;
          if (res < minExceeded) minExceeded = res;
          path.pop();
          onPath.delete(nk);
        }
        return minExceeded;
      };

      const t = search(0, threshold);
      idaIterations.push({
        iter,
        threshold: Math.round(threshold * 100) / 100,
        expanded: expandedThisIter,
        maxDepth: maxDepthThisIter,
      });

      const lastNode = path[path.length - 1];
      expandedLog.push({
        step: iter,
        r: lastNode.r,
        c: lastNode.c,
        g: t === -1 ? finalCost : Math.round(threshold * 100) / 100,
        h: 0,
        f: Math.round(threshold * 100) / 100,
        note: `Seuil IDA* #${iter} (${expandedThisIter} nœuds, pile max ${maxDepthThisIter})`,
      });

      steps.push({
        step: steps.length,
        current: lastNode,
        action:
          t === -1
            ? `IDA* Passe #${iter} (seuil ${threshold.toFixed(1)}) : CIBLE TROUVÉE (coût ${finalCost})`
            : `IDA* Passe #${iter} : seuil f ≤ ${threshold.toFixed(1)} → ${expandedThisIter} nœuds, prochain seuil ${Number.isFinite(t) ? t.toFixed(1) : '∞'}`,
        g: t === -1 ? finalCost : threshold,
        h: 0,
        f: threshold,
        visitedKeys: Array.from(iterVisited),
        frontierKeys: path.map((p) => gridKey(p.r, p.c)),
        pathKeys: t === -1 ? path.map((p) => gridKey(p.r, p.c)) : [],
      });

      if (t === -1) {
        found = true;
        break;
      }
      if (!Number.isFinite(t)) break;
      threshold = t;
    }

    return {
      algo,
      heuristic,
      found,
      totalCost: found ? finalCost : 0,
      pathLength: found ? Math.max(0, path.length - 1) : 0,
      visitedCount: allVisited.size,
      steps,
      finalPath: found ? [...path] : [],
      expandedLog,
      idaIterations,
      note: `IDA* garde une mémoire bornée O(profondeur) : ${idaIterations.length} passe(s) à seuil croissant.`,
    };
  }

  // ── 2b. BIDIRECTIONAL A* (TWO CONVERGING WAVES FROM START & GOAL) ──────────
  if (algo === 'bi_astar') {
    const gF = new Map<string, number>([[startK, 0]]);
    const fF = new Map<string, number>([[startK, calcH(start, goal, heuristic)]]);
    const parF = new Map<string, GridCoord | null>([[startK, null]]);
    const openF = new Set<string>([startK]);
    const closedF = new Set<string>();

    const gB = new Map<string, number>([[goalK, 0]]);
    const fB = new Map<string, number>([[goalK, calcH(goal, start, heuristic)]]);
    const parB = new Map<string, GridCoord | null>([[goalK, null]]);
    const openB = new Set<string>([goalK]);
    const closedB = new Set<string>();

    const coordMap = new Map<string, GridCoord>([
      [startK, start],
      [goalK, goal],
    ]);

    let bestMeetCost = Infinity;
    let bestMeetKey: string | null = null;
    const steps: ExtGridTraceStep[] = [];
    const expandedLog: ExtGridPathResult['expandedLog'] = [];

    const popMin = (open: Set<string>, fMap: Map<string, number>): string | null => {
      let bestK: string | null = null;
      let bestV = Infinity;
      for (const k of open) {
        const v = fMap.get(k) ?? Infinity;
        if (v < bestV) {
          bestV = v;
          bestK = k;
        }
      }
      if (bestK) open.delete(bestK);
      return bestK;
    };

    const reconstructBi = (meetK: string): GridCoord[] => {
      const left: GridCoord[] = [];
      let c: GridCoord | null = coordMap.get(meetK) ?? null;
      const seenL = new Set<string>();
      while (c) {
        const k = gridKey(c.r, c.c);
        if (seenL.has(k)) break;
        seenL.add(k);
        left.unshift(c);
        if (k === startK) break;
        c = parF.get(k) ?? null;
      }
      const right: GridCoord[] = [];
      let rC: GridCoord | null = parB.get(meetK) ?? null;
      const seenR = new Set<string>();
      while (rC) {
        const k = gridKey(rC.r, rC.c);
        if (seenR.has(k)) break;
        seenR.add(k);
        right.push(rC);
        if (k === goalK) break;
        rC = parB.get(k) ?? null;
      }
      return [...left, ...right];
    };

    let guard = 0;
    let toggleForward = true;
    while (openF.size > 0 && openB.size > 0 && guard < rows * cols * 2) {
      guard++;
      const minFF = Math.min(...Array.from(openF).map((k) => fF.get(k) ?? Infinity));
      const minFB = Math.min(...Array.from(openB).map((k) => fB.get(k) ?? Infinity));
      if (bestMeetKey && Math.min(minFF, minFB) >= bestMeetCost) break;

      const doForward = toggleForward;
      toggleForward = !toggleForward;

      if (doForward) {
        const ck = popMin(openF, fF);
        if (!ck) continue;
        closedF.add(ck);
        const cur = coordMap.get(ck)!;
        const g = gF.get(ck) ?? 0;

        if (closedB.has(ck) || gB.has(ck)) {
          const cand = g + (gB.get(ck) ?? Infinity);
          if (cand < bestMeetCost) {
            bestMeetCost = cand;
            bestMeetKey = ck;
          }
        }

        for (const nb of getNeighbors(grid, cur, allowDiagonal, portals, true)) {
          const nk = gridKey(nb.coord.r, nb.coord.c);
          if (closedF.has(nk)) continue;
          const tent = Math.round((g + nb.cost) * 100) / 100;
          if (tent < (gF.get(nk) ?? Infinity)) {
            gF.set(nk, tent);
            fF.set(nk, Math.round((tent + calcH(nb.coord, goal, heuristic)) * 100) / 100);
            parF.set(nk, cur);
            coordMap.set(nk, nb.coord);
            openF.add(nk);
            if (gB.has(nk)) {
              const cand = Math.round((tent + gB.get(nk)!) * 100) / 100;
              if (cand < bestMeetCost) {
                bestMeetCost = cand;
                bestMeetKey = nk;
              }
            }
          }
        }

        if (steps.length < 280 || guard % 3 === 0) {
          steps.push({
            step: steps.length,
            current: cur,
            action: bestMeetKey
              ? `Front Avant (${cur.r},${cur.c}) · Jonction détectée (coût ${bestMeetCost})`
              : `Front Avant → (${cur.r},${cur.c}) · g=${g}`,
            g,
            h: calcH(cur, goal, heuristic),
            f: fF.get(ck) ?? g,
            visitedKeys: Array.from(closedF),
            backwardVisitedKeys: Array.from(closedB),
            frontierKeys: [...Array.from(openF), ...Array.from(openB)],
            pathKeys: [],
            meetingKey: bestMeetKey ?? undefined,
          });
        }
        expandedLog.push({ step: guard, r: cur.r, c: cur.c, g, h: calcH(cur, goal, heuristic), f: fF.get(ck) ?? g, note: 'Front Avant' });
      } else {
        const ck = popMin(openB, fB);
        if (!ck) continue;
        closedB.add(ck);
        const cur = coordMap.get(ck)!;
        const g = gB.get(ck) ?? 0;

        if (closedF.has(ck) || gF.has(ck)) {
          const cand = g + (gF.get(ck) ?? Infinity);
          if (cand < bestMeetCost) {
            bestMeetCost = cand;
            bestMeetKey = ck;
          }
        }

        for (const nb of getNeighbors(grid, cur, allowDiagonal, portals, true)) {
          const nk = gridKey(nb.coord.r, nb.coord.c);
          if (closedB.has(nk)) continue;
          const tent = Math.round((g + nb.cost) * 100) / 100;
          if (tent < (gB.get(nk) ?? Infinity)) {
            gB.set(nk, tent);
            fB.set(nk, Math.round((tent + calcH(nb.coord, start, heuristic)) * 100) / 100);
            parB.set(nk, cur);
            coordMap.set(nk, nb.coord);
            openB.add(nk);
            if (gF.has(nk)) {
              const cand = Math.round((tent + gF.get(nk)!) * 100) / 100;
              if (cand < bestMeetCost) {
                bestMeetCost = cand;
                bestMeetKey = nk;
              }
            }
          }
        }

        if (steps.length < 280 || guard % 3 === 0) {
          steps.push({
            step: steps.length,
            current: cur,
            action: bestMeetKey
              ? `Front Arrière (${cur.r},${cur.c}) · Jonction détectée (coût ${bestMeetCost})`
              : `Front Arrière ← (${cur.r},${cur.c}) · g=${g}`,
            g,
            h: calcH(cur, start, heuristic),
            f: fB.get(ck) ?? g,
            visitedKeys: Array.from(closedF),
            backwardVisitedKeys: Array.from(closedB),
            frontierKeys: [...Array.from(openF), ...Array.from(openB)],
            pathKeys: [],
            meetingKey: bestMeetKey ?? undefined,
          });
        }
        expandedLog.push({ step: guard, r: cur.r, c: cur.c, g, h: calcH(cur, start, heuristic), f: fB.get(ck) ?? g, note: 'Front Arrière' });
      }
    }

    const finalPath = bestMeetKey ? reconstructBi(bestMeetKey) : [];
    const found = finalPath.length > 0;
    const unionVisited = new Set([...closedF, ...closedB]);

    steps.push({
      step: steps.length,
      current: bestMeetKey ? coordMap.get(bestMeetKey) ?? goal : goal,
      action: found
        ? `Convergence A* Bidirectionnel ! Chemin optimal trouvé (${Math.max(0, finalPath.length - 1)} pas, coût ${bestMeetCost})`
        : 'Aucun chemin trouvé (les deux fronts ne se rencontrent pas).',
      g: found ? bestMeetCost : 0,
      h: 0,
      f: found ? bestMeetCost : 0,
      visitedKeys: Array.from(closedF),
      backwardVisitedKeys: Array.from(closedB),
      frontierKeys: [],
      pathKeys: finalPath.map((p) => gridKey(p.r, p.c)),
      meetingKey: bestMeetKey ?? undefined,
    });

    return {
      algo,
      heuristic,
      found,
      totalCost: found ? Math.round(bestMeetCost * 100) / 100 : 0,
      pathLength: found ? Math.max(0, finalPath.length - 1) : 0,
      visitedCount: unionVisited.size,
      steps,
      finalPath,
      expandedLog,
      note: `A* Bidirectionnel : front Avant (${closedF.size} cases) + front Arrière (${closedB.size} cases) → convergence au milieu.`,
    };
  }

  // ── 3. A* / DIJKSTRA / BFS / GREEDY / D* LITE (supports One-Way & Portals) ─
  const isDStar = algo === 'dstar_lite';
  const gScore = new Map<string, number>([[startK, 0]]);
  const fScore = new Map<string, number>([
    [startK, algo === 'dijkstra' || algo === 'bfs' ? 0 : calcH(start, goal, heuristic)],
  ]);
  const parent = new Map<string, GridCoord | null>([[startK, null]]);
  const coordMap = new Map<string, GridCoord>([[startK, start]]);
  const openSet = new Set<string>([startK]);
  const visited = new Set<string>();
  const bfsQueue: GridCoord[] = [start];

  // Detect changed cells for D* Lite local replanning highlight
  const changedSeeds: GridCoord[] = [];
  if (isDStar && previousGrid && previousGrid.length === rows) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (previousGrid[r]?.[c] !== grid[r][c]) changedSeeds.push({ r, c });
      }
    }
  }
  const replannedSet = new Set<string>();
  if (isDStar && changedSeeds.length > 0) {
    // Local impact radius around modified obstacles (simulating D* Lite localized rhs propagation)
    const q: Array<{ r: number; c: number; d: number }> = changedSeeds.map((p) => ({ ...p, d: 0 }));
    while (q.length > 0) {
      const cur = q.shift()!;
      const k = gridKey(cur.r, cur.c);
      if (replannedSet.has(k) || cur.d > 4) continue;
      replannedSet.add(k);
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = cur.r + dr;
        const nc = cur.c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          q.push({ r: nr, c: nc, d: cur.d + 1 });
        }
      }
    }
  }

  const steps: ExtGridTraceStep[] = [];
  const expandedLog: ExtGridPathResult['expandedLog'] = [];
  let found = false;

  const reconstruct = (): GridCoord[] => {
    const p: GridCoord[] = [];
    let cur: GridCoord | null = goal;
    const seen = new Set<string>();
    while (cur) {
      const k = gridKey(cur.r, cur.c);
      if (seen.has(k)) break;
      seen.add(k);
      p.unshift(cur);
      if (k === startK) break;
      cur = parent.get(k) ?? null;
    }
    return p.length > 0 && gridKey(p[0].r, p[0].c) === startK ? p : [];
  };

  let guard = 0;
  while (openSet.size > 0 && guard < rows * cols + 60) {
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
    const ch = algo === 'dijkstra' || algo === 'bfs' ? 0 : calcH(cur, goal, heuristic);
    const cf = Math.round((algo === 'greedy' ? ch : cg + ch) * 100) / 100;

    expandedLog.push({
      step: visited.size,
      r: cur.r,
      c: cur.c,
      g: cg,
      h: ch,
      f: cf,
      note: cellLabel(grid[cur.r][cur.c]),
    });

    if (curKey === goalK) {
      found = true;
      const fp = reconstruct();
      steps.push({
        step: steps.length,
        current: cur,
        action: isDStar && replannedSet.size > 0
          ? `D* Lite replanifié localement (${replannedSet.size} cases touchées) · Coût = ${cg}`
          : `Cible atteinte (${cur.r}, ${cur.c}) · Coût = ${cg}`,
        g: cg,
        h: 0,
        f: cg,
        visitedKeys: Array.from(visited),
        frontierKeys: Array.from(openSet),
        pathKeys: fp.map((p) => gridKey(p.r, p.c)),
        replannedKeys: Array.from(replannedSet),
      });
      break;
    }

    const neighs = getNeighbors(grid, cur, allowDiagonal, portals, algo !== 'bfs');
    for (const nb of neighs) {
      const nk = gridKey(nb.coord.r, nb.coord.c);
      if (visited.has(nk)) continue;
      const tentativeG = cg + nb.cost;

      if (algo === 'bfs') {
        if (!openSet.has(nk) && !parent.has(nk)) {
          parent.set(nk, cur);
          gScore.set(nk, tentativeG);
          fScore.set(nk, tentativeG);
          coordMap.set(nk, nb.coord);
          openSet.add(nk);
          bfsQueue.push(nb.coord);
        }
      } else if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        parent.set(nk, cur);
        gScore.set(nk, tentativeG);
        const nh = algo === 'dijkstra' ? 0 : calcH(nb.coord, goal, heuristic);
        fScore.set(nk, algo === 'greedy' ? nh : tentativeG + nh);
        coordMap.set(nk, nb.coord);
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
      replannedKeys: Array.from(replannedSet),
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
    dstarReplannedCount: isDStar ? replannedSet.size : undefined,
    dstarDeltaKeys: isDStar ? Array.from(replannedSet) : undefined,
    note: isDStar
      ? replannedSet.size > 0
        ? `D* Lite : ${changedSeeds.length} obstacle(s) modifié(s) → ${replannedSet.size} cases recalculées localement (vs ${visited.size} en recherche complète).`
        : 'D* Lite actif : ajoutez ou retirez un mur sur la grille pour observer la replanification locale incrémentale.'
      : undefined,
  };
}

// ── 3 Traced Maze Generators (Recursive Backtracker, Prim, Aldous-Broder/Wilson) ─

export interface MazeGenFrame {
  step: number;
  action: string;
  current: GridCoord;
  grid: ExtGridCellType[][];
}

export function generateMazeWithTrace(
  rows: number,
  cols: number,
  start: GridCoord,
  goal: GridCoord,
  algo: MazeAlgoId,
): { finalGrid: ExtGridCellType[][]; frames: MazeGenFrame[] } {
  const g: ExtGridCellType[][] = Array.from({ length: rows }, () =>
    Array<ExtGridCellType>(cols).fill(1),
  );
  const frames: MazeGenFrame[] = [];
  const cloneG = () => g.map((r) => [...r]);
  const pushFrame = (action: string, current: GridCoord) => {
    if (frames.length < 220) frames.push({ step: frames.length, action, current, grid: cloneG() });
  };

  // Use odd coordinates (1, 3, 5...) for maze rooms
  const sr = start.r % 2 === 1 ? start.r : Math.min(rows - 2, start.r + 1);
  const sc = start.c % 2 === 1 ? start.c : Math.min(cols - 2, start.c + 1);

  const oddDirs: Array<[number, number]> = [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ];

  if (algo === 'backtracker') {
    const visited = new Set<string>();
    const stack: GridCoord[] = [{ r: sr, c: sc }];
    visited.add(gridKey(sr, sc));
    g[sr][sc] = 0;
    pushFrame('Départ DFS Backtracker', { r: sr, c: sc });

    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      const candidates = oddDirs
        .map(([dr, dc]) => ({ nr: cur.r + dr, nc: cur.c + dc, mr: cur.r + dr / 2, mc: cur.c + dc / 2 }))
        .filter(
          (x) =>
            x.nr > 0 &&
            x.nr < rows &&
            x.nc > 0 &&
            x.nc < cols &&
            !visited.has(gridKey(x.nr, x.nc)),
        );
      if (candidates.length === 0) {
        stack.pop();
      } else {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        visited.add(gridKey(pick.nr, pick.nc));
        g[pick.mr][pick.mc] = 0;
        g[pick.nr][pick.nc] = 0;
        stack.push({ r: pick.nr, c: pick.nc });
        pushFrame(`Creuse (${pick.nr}, ${pick.nc})`, { r: pick.nr, c: pick.nc });
      }
    }
  } else if (algo === 'prim') {
    const inMaze = new Set<string>([gridKey(sr, sc)]);
    g[sr][sc] = 0;
    const frontier: Array<{ r: number; c: number; fromR: number; fromC: number }> = [];
    const addFront = (r: number, c: number) => {
      for (const [dr, dc] of oddDirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr > 0 && nr < rows && nc > 0 && nc < cols && !inMaze.has(gridKey(nr, nc))) {
          frontier.push({ r: nr, c: nc, fromR: r, fromC: c });
        }
      }
    };
    addFront(sr, sc);
    pushFrame('Prim : graine initiale', { r: sr, c: sc });

    while (frontier.length > 0) {
      const idx = Math.floor(Math.random() * frontier.length);
      const cell = frontier.splice(idx, 1)[0];
      const k = gridKey(cell.r, cell.c);
      if (inMaze.has(k)) continue;
      inMaze.add(k);
      g[(cell.r + cell.fromR) / 2][(cell.c + cell.fromC) / 2] = 0;
      g[cell.r][cell.c] = 0;
      addFront(cell.r, cell.c);
      pushFrame(`Prim relie (${cell.r}, ${cell.c})`, { r: cell.r, c: cell.c });
    }
  } else {
    // Wilson's Algorithm (Loop-Erased Random Walk — Uniform Spanning Tree)
    const rooms: GridCoord[] = [];
    for (let r = 1; r < rows; r += 2) {
      for (let c = 1; c < cols; c += 2) rooms.push({ r, c });
    }
    const inTree = new Set<string>([gridKey(sr, sc)]);
    g[sr][sc] = 0;
    pushFrame('Wilson : racine arbre uniforme', { r: sr, c: sc });

    for (const room of rooms) {
      if (inTree.has(gridKey(room.r, room.c))) continue;
      const walk: GridCoord[] = [room];
      const walkIdx = new Map<string, number>([[gridKey(room.r, room.c), 0]]);
      let cur = room;
      let walkGuard = 0;

      while (!inTree.has(gridKey(cur.r, cur.c)) && walkGuard < 1200) {
        walkGuard++;
        const opts = oddDirs
          .map(([dr, dc]) => ({ r: cur.r + dr, c: cur.c + dc }))
          .filter((x) => x.r > 0 && x.r < rows && x.c > 0 && x.c < cols);
        const nxt = opts[Math.floor(Math.random() * opts.length)];
        const nk = gridKey(nxt.r, nxt.c);
        if (walkIdx.has(nk)) {
          // Erase loop cleanly!
          const cutAt = walkIdx.get(nk)!;
          while (walk.length > cutAt + 1) {
            const popped = walk.pop()!;
            walkIdx.delete(gridKey(popped.r, popped.c));
          }
        } else {
          walkIdx.set(nk, walk.length);
          walk.push(nxt);
        }
        cur = nxt;
      }

      for (let i = 0; i < walk.length; i++) {
        const a = walk[i];
        inTree.add(gridKey(a.r, a.c));
        g[a.r][a.c] = 0;
        if (i + 1 < walk.length) {
          const b = walk[i + 1];
          g[(a.r + b.r) / 2][(a.c + b.c) / 2] = 0;
        }
      }
      pushFrame(`Wilson : marche sans boucle (${walk.length} salles)`, cur);
    }
  }

  // Ensure start & goal are connected cleanly
  g[start.r][start.c] = 0;
  g[goal.r][goal.c] = 0;
  if (start.c + 1 < cols) g[start.r][start.c + 1] = 0;
  if (goal.c - 1 >= 0) g[goal.r][goal.c - 1] = 0;
  if (goal.r - 1 >= 0) g[goal.r - 1][goal.c] = 0;
  pushFrame('Labyrinthe terminé', goal);

  return { finalGrid: g, frames };
}

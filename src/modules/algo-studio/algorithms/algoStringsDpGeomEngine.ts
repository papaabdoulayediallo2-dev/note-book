// ── 1. STRING PATTERN MATCHING & EDIT DISTANCE (KMP, Rabin-Karp, Levenshtein) ─

export interface KmpStep {
  step: number;
  textIdx: number;
  patIdx: number;
  action: string;
  matched: boolean;
  foundAt?: number;
}

export interface KmpResult {
  text: string;
  pattern: string;
  lps: number[];
  matches: number[];
  comparisons: number;
  steps: KmpStep[];
}

export function runKmpSearch(text: string, pattern: string): KmpResult {
  const n = text.length;
  const m = pattern.length;
  if (m === 0) return { text, pattern, lps: [], matches: [], comparisons: 0, steps: [] };

  // Build prefix-function / LPS array π
  const lps = new Array<number>(m).fill(0);
  for (let i = 1, len = 0; i < m; ) {
    if (pattern[i] === pattern[len]) {
      lps[i++] = ++len;
    } else if (len > 0) {
      len = lps[len - 1];
    } else {
      lps[i++] = 0;
    }
  }

  const matches: number[] = [];
  const steps: KmpStep[] = [];
  let comparisons = 0;

  let i = 0;
  let j = 0;
  while (i < n) {
    comparisons++;
    if (text[i] === pattern[j]) {
      if (steps.length < 300) {
        steps.push({
          step: steps.length,
          textIdx: i,
          patIdx: j,
          action: `Match T[${i}]='${text[i]}' == P[${j}]`,
          matched: true,
        });
      }
      i++;
      j++;
      if (j === m) {
        const startPos = i - j;
        matches.push(startPos);
        if (steps.length < 300) {
          steps.push({
            step: steps.length,
            textIdx: i - 1,
            patIdx: j - 1,
            action: `OCCURRENCE trouvée à l’indice ${startPos} → saut j = π[${j - 1}] = ${lps[j - 1]}`,
            matched: true,
            foundAt: startPos,
          });
        }
        j = lps[j - 1];
      }
    } else if (j > 0) {
      const nextJ = lps[j - 1];
      if (steps.length < 300) {
        steps.push({
          step: steps.length,
          textIdx: i,
          patIdx: j,
          action: `Échec T[${i}]='${text[i]}' ≠ P[${j}]='${pattern[j]}' → saut sans recul j: ${j} → π[${j - 1}]=${nextJ}`,
          matched: false,
        });
      }
      j = nextJ;
    } else {
      if (steps.length < 300) {
        steps.push({
          step: steps.length,
          textIdx: i,
          patIdx: 0,
          action: `Échec T[${i}]='${text[i]}' ≠ P[0]='${pattern[0]}' → avance i`,
          matched: false,
        });
      }
      i++;
    }
  }

  return { text, pattern, lps, matches, comparisons, steps };
}

export interface RabinKarpStep {
  step: number;
  windowStart: number;
  windowText: string;
  windowHash: number;
  patternHash: number;
  hashEqual: boolean;
  verifiedMatch: boolean;
  spuriousHit: boolean;
}

export interface RabinKarpResult {
  text: string;
  pattern: string;
  base: number;
  mod: number;
  patternHash: number;
  matches: number[];
  spuriousHits: number;
  steps: RabinKarpStep[];
}

export function runRabinKarp(text: string, pattern: string, mod = 101, base = 256): RabinKarpResult {
  const n = text.length;
  const m = pattern.length;
  if (m === 0 || m > n) {
    return { text, pattern, base, mod, patternHash: 0, matches: [], spuriousHits: 0, steps: [] };
  }

  let h = 1;
  for (let i = 0; i < m - 1; i++) h = (h * base) % mod;

  let pHash = 0;
  let tHash = 0;
  for (let i = 0; i < m; i++) {
    pHash = (base * pHash + pattern.charCodeAt(i)) % mod;
    tHash = (base * tHash + text.charCodeAt(i)) % mod;
  }

  const matches: number[] = [];
  const steps: RabinKarpStep[] = [];
  let spuriousHits = 0;

  for (let i = 0; i <= n - m; i++) {
    const win = text.slice(i, i + m);
    const hashEqual = pHash === tHash;
    const verifiedMatch = hashEqual && win === pattern;
    const spuriousHit = hashEqual && !verifiedMatch;
    if (verifiedMatch) matches.push(i);
    if (spuriousHit) spuriousHits++;

    if (steps.length < 250) {
      steps.push({
        step: i,
        windowStart: i,
        windowText: win,
        windowHash: tHash,
        patternHash: pHash,
        hashEqual,
        verifiedMatch,
        spuriousHit,
      });
    }

    if (i < n - m) {
      tHash = (base * (tHash - text.charCodeAt(i) * h) + text.charCodeAt(i + m)) % mod;
      if (tHash < 0) tHash += mod;
    }
  }

  return { text, pattern, base, mod, patternHash: pHash, matches, spuriousHits, steps };
}

export interface LevenshteinOp {
  op: 'match' | 'sub' | 'ins' | 'del';
  fromChar: string;
  toChar: string;
  i: number;
  j: number;
}

export interface LevenshteinResult {
  a: string;
  b: string;
  distance: number;
  matrix: number[][];
  pathCells: Array<[number, number]>;
  operations: LevenshteinOp[];
}

export function runLevenshtein(a: string, b: string): LevenshteinResult {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  // Backtrack optimal edit script
  const pathCells: Array<[number, number]> = [[m, n]];
  const operations: LevenshteinOp[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      operations.unshift({ op: 'match', fromChar: a[i - 1], toChar: b[j - 1], i, j });
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      operations.unshift({ op: 'sub', fromChar: a[i - 1], toChar: b[j - 1], i, j });
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      operations.unshift({ op: 'del', fromChar: a[i - 1], toChar: '—', i, j });
      i--;
    } else {
      operations.unshift({ op: 'ins', fromChar: '—', toChar: b[j - 1], i, j });
      j--;
    }
    pathCells.unshift([i, j]);
  }

  return { a, b, distance: dp[m][n], matrix: dp, pathCells, operations };
}

// ── 2. VISUAL DYNAMIC PROGRAMMING (0/1 Knapsack & LCS / Sequence Alignment) ──

export interface KnapsackItem {
  id: string;
  name: string;
  weight: number;
  value: number;
}

export interface KnapsackResult {
  capacity: number;
  maxValue: number;
  totalWeightUsed: number;
  matrix: number[][];
  selectedIds: string[];
  pathCells: Array<[number, number]>;
}

export function solveKnapsack01(items: KnapsackItem[], rawCap: number): KnapsackResult {
  const W = Math.max(1, Math.min(25, Math.floor(rawCap)));
  const n = items.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array<number>(W + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const it = items[i - 1];
    const wt = Math.max(1, Math.floor(it.weight));
    const val = Math.max(0, Math.floor(it.value));
    for (let w = 0; w <= W; w++) {
      dp[i][w] = dp[i - 1][w];
      if (wt <= w && dp[i - 1][w - wt] + val > dp[i][w]) {
        dp[i][w] = dp[i - 1][w - wt] + val;
      }
    }
  }

  // Backtracking
  const selectedIds: string[] = [];
  const pathCells: Array<[number, number]> = [[n, W]];
  let w = W;
  let totalWeightUsed = 0;
  for (let i = n; i >= 1; i--) {
    if (dp[i][w] !== dp[i - 1][w]) {
      const it = items[i - 1];
      selectedIds.unshift(it.id);
      const wt = Math.max(1, Math.floor(it.weight));
      totalWeightUsed += wt;
      w -= wt;
    }
    pathCells.unshift([i - 1, w]);
  }

  return {
    capacity: W,
    maxValue: dp[n][W],
    totalWeightUsed,
    matrix: dp,
    selectedIds,
    pathCells,
  };
}

export interface LcsResult {
  a: string;
  b: string;
  length: number;
  lcsString: string;
  alignedA: string;
  alignedB: string;
  matrix: number[][];
  arrows: string[][];
  pathCells: Array<[number, number]>;
}

export function solveLcs(a: string, b: string): LcsResult {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  const arrows: string[][] = Array.from({ length: m + 1 }, () => Array<string>(n + 1).fill(''));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
        arrows[i][j] = '↖';
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        dp[i][j] = dp[i - 1][j];
        arrows[i][j] = '↑';
      } else {
        dp[i][j] = dp[i][j - 1];
        arrows[i][j] = '←';
      }
    }
  }

  const pathCells: Array<[number, number]> = [[m, n]];
  let lcsString = '';
  let alignedA = '';
  let alignedB = '';
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      lcsString = a[i - 1] + lcsString;
      alignedA = a[i - 1] + alignedA;
      alignedB = b[j - 1] + alignedB;
      i--;
      j--;
    } else if (i > 0 && (j === 0 || dp[i - 1][j] >= dp[i][j - 1])) {
      alignedA = a[i - 1] + alignedA;
      alignedB = '-' + alignedB;
      i--;
    } else {
      alignedA = '-' + alignedA;
      alignedB = b[j - 1] + alignedB;
      j--;
    }
    pathCells.unshift([i, j]);
  }

  return { a, b, length: dp[m][n], lcsString, alignedA, alignedB, matrix: dp, arrows, pathCells };
}

// ── 3. 2D COMPUTATIONAL GEOMETRY — CONVEX HULL (Graham Scan & Jarvis March) ──

export interface Point2D {
  id: string;
  x: number;
  y: number;
}

export interface HullStep {
  step: number;
  action: string;
  detail: string;
  hull: Point2D[];
  testing?: Point2D;
  rejected?: Point2D;
}

export interface ConvexHullResult {
  algo: 'graham' | 'jarvis';
  hull: Point2D[];
  perimeter: number;
  area: number;
  steps: HullStep[];
}

/** Cross product OA × OB (> 0 counter-clockwise in standard math, < 0 clockwise). */
function cross(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function polygonStats(pts: Point2D[]): { perimeter: number; area: number } {
  if (pts.length < 2) return { perimeter: 0, area: 0 };
  let perim = 0;
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    perim += Math.hypot(b.x - a.x, b.y - a.y);
    area2 += a.x * b.y - b.x * a.y;
  }
  return {
    perimeter: Math.round(perim * 10) / 10,
    area: Math.round(Math.abs(area2) * 5) / 10,
  };
}

export function computeConvexHull(points: Point2D[], algo: 'graham' | 'jarvis'): ConvexHullResult {
  const unique: Point2D[] = [];
  const seen = new Set<string>();
  for (const p of points) {
    const k = `${p.x},${p.y}`;
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(p);
    }
  }

  if (unique.length < 3) {
    const st = polygonStats(unique);
    return {
      algo,
      hull: unique,
      perimeter: st.perimeter,
      area: st.area,
      steps: [{ step: 0, action: 'Points insuffisants', detail: 'Ajoutez au moins 3 points non alignés.', hull: unique }],
    };
  }

  const steps: HullStep[] = [];

  if (algo === 'graham') {
    // Anchor: lowest Y (largest Y in SVG or smallest Y; using smallest Y then smallest X gives consistent CCW hull)
    const sorted0 = [...unique].sort((a, b) => a.y - b.y || a.x - b.x);
    const pivot = sorted0[0];
    const rest = sorted0.slice(1).sort((a, b) => {
      const angA = Math.atan2(a.y - pivot.y, a.x - pivot.x);
      const angB = Math.atan2(b.y - pivot.y, b.x - pivot.x);
      if (Math.abs(angA - angB) > 1e-9) return angA - angB;
      return Math.hypot(a.x - pivot.x, a.y - pivot.y) - Math.hypot(b.x - pivot.x, b.y - pivot.y);
    });

    const stack: Point2D[] = [pivot, rest[0]];
    steps.push({
      step: 0,
      action: `Pivot ${pivot.id} + tri polaire`,
      detail: `Pivot extrême (${pivot.x}, ${pivot.y}) choisi ; ${rest.length} points triés par angle polaire.`,
      hull: [...stack],
    });

    for (let i = 1; i < rest.length; i++) {
      const cand = rest[i];
      while (stack.length >= 2 && cross(stack[stack.length - 2], stack[stack.length - 1], cand) <= 0) {
        const popped = stack.pop()!;
        steps.push({
          step: steps.length,
          action: `Rejet ${popped.id} (virage droit / aligné)`,
          detail: `Produit vectoriel ≤ 0 avant ${cand.id} → on dépile ${popped.id}.`,
          hull: [...stack],
          testing: cand,
          rejected: popped,
        });
      }
      stack.push(cand);
      steps.push({
        step: steps.length,
        action: `Empile ${cand.id}`,
        detail: `Virage convexe accepté → pile de ${stack.length} sommet(s).`,
        hull: [...stack],
        testing: cand,
      });
    }

    const st = polygonStats(stack);
    steps.push({
      step: steps.length,
      action: `Enveloppe Graham (${stack.length} sommets)`,
      detail: `Périmètre = ${st.perimeter} px · Aire = ${st.area} px².`,
      hull: [...stack],
    });
    return { algo, hull: stack, perimeter: st.perimeter, area: st.area, steps };
  }

  // Jarvis March (Gift Wrapping)
  let leftmost = unique[0];
  for (const p of unique) {
    if (p.x < leftmost.x || (p.x === leftmost.x && p.y < leftmost.y)) leftmost = p;
  }

  const hull: Point2D[] = [];
  let cur = leftmost;
  let guard = 0;

  while (guard <= unique.length) {
    guard++;
    hull.push(cur);
    let next = unique[0] === cur ? unique[1] : unique[0];
    for (const cand of unique) {
      if (cand === cur) continue;
      const cr = cross(cur, next, cand);
      if (
        cr < 0 ||
        (cr === 0 &&
          Math.hypot(cand.x - cur.x, cand.y - cur.y) > Math.hypot(next.x - cur.x, next.y - cur.y))
      ) {
        next = cand;
      }
    }
    steps.push({
      step: steps.length,
      action: `Jarvis : ${cur.id} → ${next.id}`,
      detail: `${next.id} est le point le plus extérieur vu depuis ${cur.id}.`,
      hull: [...hull, next],
      testing: next,
    });
    cur = next;
    if (cur === leftmost) break;
  }

  const st = polygonStats(hull);
  steps.push({
    step: steps.length,
    action: `Enveloppe Jarvis (${hull.length} sommets)`,
    detail: `Périmètre = ${st.perimeter} px · Aire = ${st.area} px².`,
    hull: [...hull],
  });
  return { algo, hull, perimeter: st.perimeter, area: st.area, steps };
}

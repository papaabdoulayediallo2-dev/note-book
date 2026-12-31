// ── 1. RED-BLACK TREE (CLRS FULL INSERTION FIXUP) ────────────────────────────

interface RbNodeInt {
  val: number;
  color: 'R' | 'B';
  left: RbNodeInt | null;
  right: RbNodeInt | null;
  parent: RbNodeInt | null;
}

export interface RbLayoutNode {
  val: number;
  color: 'R' | 'B';
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
}

export interface RbTraceStep {
  index: number;
  action: string;
  detail: string;
  highlightVals: number[];
  nodes: RbLayoutNode[];
  blackHeight: number;
  invariantsOk: boolean;
}

function layoutRbTree(root: RbNodeInt | null): { nodes: RbLayoutNode[]; blackHeight: number; invariantsOk: boolean } {
  const nodes: RbLayoutNode[] = [];
  if (!root) return { nodes, blackHeight: 0, invariantsOk: true };

  let ok = root.color === 'B';
  const checkBh = (n: RbNodeInt | null): number => {
    if (!n) return 1;
    if (n.color === 'R') {
      if (n.left?.color === 'R' || n.right?.color === 'R') ok = false;
    }
    const lb = checkBh(n.left);
    const rb = checkBh(n.right);
    if (lb !== rb) ok = false;
    return lb + (n.color === 'B' ? 1 : 0);
  };
  const blackHeight = checkBh(root) - 1;

  const walk = (n: RbNodeInt | null, x: number, y: number, spread: number, px?: number, py?: number) => {
    if (!n) return;
    nodes.push({ val: n.val, color: n.color, x: Math.round(x), y: Math.round(y), parentX: px, parentY: py });
    walk(n.left, x - spread, y + 60, Math.max(24, spread * 0.54), Math.round(x), Math.round(y));
    walk(n.right, x + spread, y + 60, Math.max(24, spread * 0.54), Math.round(x), Math.round(y));
  };
  walk(root, 370, 38, 160);
  return { nodes, blackHeight, invariantsOk: ok };
}

export function buildRedBlackTrace(values: number[]): RbTraceStep[] {
  let root: RbNodeInt | null = null;
  const steps: RbTraceStep[] = [];

  const snap = (action: string, detail: string, highlightVals: number[]) => {
    const lay = layoutRbTree(root);
    steps.push({
      index: steps.length,
      action,
      detail,
      highlightVals,
      nodes: lay.nodes,
      blackHeight: lay.blackHeight,
      invariantsOk: lay.invariantsOk,
    });
  };

  const rotateLeft = (x: RbNodeInt) => {
    const y = x.right!;
    x.right = y.left;
    if (y.left) y.left.parent = x;
    y.parent = x.parent;
    if (!x.parent) root = y;
    else if (x === x.parent.left) x.parent.left = y;
    else x.parent.right = y;
    y.left = x;
    x.parent = y;
  };

  const rotateRight = (y: RbNodeInt) => {
    const x = y.left!;
    y.left = x.right;
    if (x.right) x.right.parent = y;
    x.parent = y.parent;
    if (!y.parent) root = x;
    else if (y === y.parent.right) y.parent.right = x;
    else y.parent.left = x;
    x.right = y;
    y.parent = x;
  };

  const seen = new Set<number>();
  for (const val of values) {
    if (seen.has(val)) continue;
    seen.add(val);
    const z: RbNodeInt = { val, color: 'R', left: null, right: null, parent: null };
    let y: RbNodeInt | null = null;
    let x = root;
    while (x) {
      y = x;
      x = z.val < x.val ? x.left : x.right;
    }
    z.parent = y;
    if (!y) root = z;
    else if (z.val < y.val) y.left = z;
    else y.right = z;

    const fixNotes: string[] = [];
    let cur: RbNodeInt = z;
    while (cur.parent && cur.parent.color === 'R') {
      const gp = cur.parent.parent;
      if (!gp) break;
      if (cur.parent === gp.left) {
        const uncle = gp.right;
        if (uncle && uncle.color === 'R') {
          cur.parent.color = 'B';
          uncle.color = 'B';
          gp.color = 'R';
          fixNotes.push(`Recoloration (oncle ${uncle.val} rouge)`);
          cur = gp;
        } else {
          if (cur === cur.parent.right) {
            cur = cur.parent;
            rotateLeft(cur);
            fixNotes.push(`Rotation Gauche sur ${cur.val}`);
          }
          cur.parent!.color = 'B';
          gp.color = 'R';
          rotateRight(gp);
          fixNotes.push(`Rotation Droite + Recoloration sur ${gp.val}`);
        }
      } else {
        const uncle = gp.left;
        if (uncle && uncle.color === 'R') {
          cur.parent.color = 'B';
          uncle.color = 'B';
          gp.color = 'R';
          fixNotes.push(`Recoloration (oncle ${uncle.val} rouge)`);
          cur = gp;
        } else {
          if (cur === cur.parent.left) {
            cur = cur.parent;
            rotateRight(cur);
            fixNotes.push(`Rotation Droite sur ${cur.val}`);
          }
          cur.parent!.color = 'B';
          gp.color = 'R';
          rotateLeft(gp);
          fixNotes.push(`Rotation Gauche + Recoloration sur ${gp.val}`);
        }
      }
    }
    if (root) root.color = 'B';

    snap(
      fixNotes.length > 0 ? `Insert ${val} + Fixup RB` : `Insert ${val}`,
      fixNotes.length > 0
        ? `Insertion ${val} → ${fixNotes.join(' ; ')}.`
        : `Insertion ${val} sans conflit Rouge-Rouge.`,
      [val],
    );
  }

  return steps;
}

// ── 2. B-TREE (ORDER t = 2 / 2-3-4 SQL INDEX WITH NODE SPLITTING) ───────────

interface BTreeNodeInt {
  id: string;
  keys: number[];
  children: BTreeNodeInt[];
  leaf: boolean;
}

export interface BTreeLayoutNode {
  id: string;
  keys: number[];
  x: number;
  y: number;
  width: number;
  parentX?: number;
  parentY?: number;
  highlighted: boolean;
}

export interface BTreeTraceStep {
  index: number;
  action: string;
  detail: string;
  nodes: BTreeLayoutNode[];
  height: number;
  splitCount: number;
}

function layoutBTree(root: BTreeNodeInt, highlightId: string | null): { nodes: BTreeLayoutNode[]; height: number } {
  const weights = new Map<string, number>();
  const measure = (n: BTreeNodeInt): number => {
    if (n.leaf || n.children.length === 0) {
      const w = Math.max(1, n.keys.length * 0.7);
      weights.set(n.id, w);
      return w;
    }
    const s = n.children.reduce((acc, c) => acc + measure(c), 0);
    weights.set(n.id, s);
    return s;
  };
  measure(root);

  const out: BTreeLayoutNode[] = [];
  let maxDepth = 1;
  const place = (n: BTreeNodeInt, xMin: number, xMax: number, depth: number, px?: number, py?: number) => {
    maxDepth = Math.max(maxDepth, depth);
    const x = Math.round((xMin + xMax) / 2);
    const y = 38 + (depth - 1) * 76;
    const width = Math.max(46, n.keys.length * 34 + 14);
    out.push({ id: n.id, keys: [...n.keys], x, y, width, parentX: px, parentY: py, highlighted: n.id === highlightId });
    const myW = weights.get(n.id) ?? 1;
    let cur = xMin;
    for (const c of n.children) {
      const w = ((weights.get(c.id) ?? 1) / myW) * (xMax - xMin);
      place(c, cur, cur + w, depth + 1, x, y);
      cur += w;
    }
  };
  place(root, 20, 740, 1);
  return { nodes: out, height: maxDepth };
}

export function buildBTreeTrace(values: number[], t = 2): BTreeTraceStep[] {
  let seq = 1;
  const makeNode = (leaf: boolean): BTreeNodeInt => ({ id: `b${seq++}`, keys: [], children: [], leaf });
  let root = makeNode(true);
  const steps: BTreeTraceStep[] = [];
  let splitCount = 0;

  const snap = (action: string, detail: string, hiId: string | null) => {
    const lay = layoutBTree(root, hiId);
    steps.push({
      index: steps.length,
      action,
      detail,
      nodes: lay.nodes,
      height: lay.height,
      splitCount,
    });
  };

  const splitChild = (parent: BTreeNodeInt, i: number) => {
    const full = parent.children[i];
    const right = makeNode(full.leaf);
    const midKey = full.keys[t - 1];
    right.keys = full.keys.splice(t);
    full.keys.pop(); // remove midKey
    if (!full.leaf) {
      right.children = full.children.splice(t);
    }
    parent.children.splice(i + 1, 0, right);
    parent.keys.splice(i, 0, midKey);
    splitCount++;
    snap(
      `Éclatement (Split → ${midKey})`,
      `Nœud saturé (${2 * t - 1} clés) éclaté : la médiane ${midKey} remonte au parent.`,
      parent.id,
    );
  };

  const insertNonFull = (node: BTreeNodeInt, k: number) => {
    let i = node.keys.length - 1;
    if (node.leaf) {
      node.keys.push(k);
      while (i >= 0 && k < node.keys[i]) {
        node.keys[i + 1] = node.keys[i];
        i--;
      }
      node.keys[i + 1] = k;
      snap(`Insert ${k}`, `Clé ${k} insérée dans la feuille [${node.keys.join(' | ')}].`, node.id);
    } else {
      while (i >= 0 && k < node.keys[i]) i--;
      i++;
      if (node.children[i].keys.length === 2 * t - 1) {
        splitChild(node, i);
        if (k > node.keys[i]) i++;
      }
      insertNonFull(node.children[i], k);
    }
  };

  const seen = new Set<number>();
  for (const v of values) {
    if (seen.has(v)) continue;
    seen.add(v);
    if (root.keys.length === 2 * t - 1) {
      const s = makeNode(false);
      s.children.push(root);
      root = s;
      splitChild(s, 0);
      insertNonFull(s, v);
    } else {
      insertNonFull(root, v);
    }
  }

  return steps;
}

// ── 3. SEGMENT TREE & FENWICK TREE (BINARY INDEXED TREE) ─────────────────────

export interface SegTreeNodeLayout {
  idx: number;
  lo: number;
  hi: number;
  val: number;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  state: 'idle' | 'covered' | 'partial';
}

export interface SegFenwickStep {
  index: number;
  action: string;
  detail: string;
  array: number[];
  segNodes: SegTreeNodeLayout[];
  fenwickBits: number[];
  fenwickHighlight: number[];
  queryResult: number | null;
}

export function buildSegmentFenwickTrace(
  rawArr: number[],
  queryL: number,
  queryR: number,
  updateIdx: number,
  updateVal: number,
): SegFenwickStep[] {
  const arr = rawArr.slice(0, 8);
  const n = Math.max(1, arr.length);
  const L = Math.max(0, Math.min(n - 1, Math.min(queryL, queryR)));
  const R = Math.max(0, Math.min(n - 1, Math.max(queryL, queryR)));
  const uIdx = Math.max(0, Math.min(n - 1, updateIdx));

  const tree = new Array<number>(4 * n).fill(0);
  const buildSeg = (node: number, lo: number, hi: number, curArr: number[]) => {
    if (lo === hi) {
      tree[node] = curArr[lo];
      return;
    }
    const mid = Math.floor((lo + hi) / 2);
    buildSeg(2 * node, lo, mid, curArr);
    buildSeg(2 * node + 1, mid + 1, hi, curArr);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
  };

  const buildFenwick = (curArr: number[]): number[] => {
    const bit = new Array<number>(n + 1).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j <= n; j += j & -j) bit[j] += curArr[i];
    }
    return bit;
  };

  const layoutSeg = (covered: Set<number>, partial: Set<number>): SegTreeNodeLayout[] => {
    const out: SegTreeNodeLayout[] = [];
    const walk = (node: number, lo: number, hi: number, xMin: number, xMax: number, depth: number, px?: number, py?: number) => {
      const x = Math.round((xMin + xMax) / 2);
      const y = 34 + depth * 64;
      out.push({
        idx: node,
        lo,
        hi,
        val: tree[node],
        x,
        y,
        parentX: px,
        parentY: py,
        state: covered.has(node) ? 'covered' : partial.has(node) ? 'partial' : 'idle',
      });
      if (lo === hi) return;
      const mid = Math.floor((lo + hi) / 2);
      const mx = (xMin + xMax) / 2;
      walk(2 * node, lo, mid, xMin, mx, depth + 1, x, y);
      walk(2 * node + 1, mid + 1, hi, mx, xMax, depth + 1, x, y);
    };
    walk(1, 0, n - 1, 20, 740, 0);
    return out;
  };

  const curArr = [...arr];
  buildSeg(1, 0, n - 1, curArr);
  let bit = buildFenwick(curArr);
  const steps: SegFenwickStep[] = [];

  steps.push({
    index: 0,
    action: 'Construction O(n)',
    detail: `Segment Tree + Fenwick BIT construits sur [${curArr.join(', ')}] (somme totale = ${tree[1]}).`,
    array: [...curArr],
    segNodes: layoutSeg(new Set(), new Set()),
    fenwickBits: [...bit],
    fenwickHighlight: [],
    queryResult: null,
  });

  // Traced Range Query [L..R]
  const covered = new Set<number>();
  const partial = new Set<number>();
  const querySeg = (node: number, lo: number, hi: number): number => {
    if (R < lo || hi < L) return 0;
    if (L <= lo && hi <= R) {
      covered.add(node);
      return tree[node];
    }
    partial.add(node);
    const mid = Math.floor((lo + hi) / 2);
    return querySeg(2 * node, lo, mid) + querySeg(2 * node + 1, mid + 1, hi);
  };
  const qSum = querySeg(1, 0, n - 1);

  // Fenwick prefix jumps for R+1
  const bitPath: number[] = [];
  for (let i = R + 1; i > 0; i -= i & -i) bitPath.push(i);

  steps.push({
    index: steps.length,
    action: `Query Sum[${L}..${R}] = ${qSum}`,
    detail: `Segments complets retenus (${covered.size} nœuds en O(log n)) · Sauts BIT(R+1) : [${bitPath.join(' → ')}].`,
    array: [...curArr],
    segNodes: layoutSeg(covered, partial),
    fenwickBits: [...bit],
    fenwickHighlight: bitPath,
    queryResult: qSum,
  });

  // Point Update
  const oldVal = curArr[uIdx];
  curArr[uIdx] = updateVal;
  const updSeg = new Set<number>();
  const updateNode = (node: number, lo: number, hi: number) => {
    updSeg.add(node);
    if (lo === hi) {
      tree[node] = updateVal;
      return;
    }
    const mid = Math.floor((lo + hi) / 2);
    if (uIdx <= mid) updateNode(2 * node, lo, mid);
    else updateNode(2 * node + 1, mid + 1, hi);
    tree[node] = tree[2 * node] + tree[2 * node + 1];
  };
  updateNode(1, 0, n - 1);
  bit = buildFenwick(curArr);
  const bitUpd: number[] = [];
  for (let i = uIdx + 1; i <= n; i += i & -i) bitUpd.push(i);

  steps.push({
    index: steps.length,
    action: `Update arr[${uIdx}]: ${oldVal} → ${updateVal}`,
    detail: `Remontée O(log n) sur ${updSeg.size} nœuds Segment Tree · BIT mis à jour aux indices [${bitUpd.join(', ')}].`,
    array: [...curArr],
    segNodes: layoutSeg(updSeg, new Set()),
    fenwickBits: [...bit],
    fenwickHighlight: bitUpd,
    queryResult: null,
  });

  // Re-run query after update
  const cov2 = new Set<number>();
  const part2 = new Set<number>();
  const querySeg2 = (node: number, lo: number, hi: number): number => {
    if (R < lo || hi < L) return 0;
    if (L <= lo && hi <= R) {
      cov2.add(node);
      return tree[node];
    }
    part2.add(node);
    const mid = Math.floor((lo + hi) / 2);
    return querySeg2(2 * node, lo, mid) + querySeg2(2 * node + 1, mid + 1, hi);
  };
  const qSum2 = querySeg2(1, 0, n - 1);
  steps.push({
    index: steps.length,
    action: `Re-Query Sum[${L}..${R}] = ${qSum2}`,
    detail: `Nouvelle somme sur [${L}..${R}] après mise à jour : ${qSum2} (variation ${qSum2 - qSum >= 0 ? '+' : ''}${qSum2 - qSum}).`,
    array: [...curArr],
    segNodes: layoutSeg(cov2, part2),
    fenwickBits: [...bit],
    fenwickHighlight: bitPath,
    queryResult: qSum2,
  });

  return steps;
}

// ── 4. LRU & LFU CACHE SIMULATOR ─────────────────────────────────────────────

export type CachePolicy = 'lru' | 'lfu';

export type CacheOp =
  | { type: 'put'; key: string; value: number }
  | { type: 'get'; key: string };

export interface CacheEntrySnap {
  key: string;
  value: number;
  freq: number;
  recency: number;
}

export interface CacheTraceStep {
  index: number;
  action: string;
  detail: string;
  outcome: 'hit' | 'miss' | 'evict' | 'insert';
  activeKey: string;
  evictedKey?: string;
  entries: CacheEntrySnap[];
  hits: number;
  misses: number;
  hitRatePct: number;
}

export const DEFAULT_CACHE_OPS: CacheOp[] = [
  { type: 'put', key: 'A', value: 10 },
  { type: 'put', key: 'B', value: 20 },
  { type: 'put', key: 'C', value: 30 },
  { type: 'get', key: 'A' },
  { type: 'get', key: 'A' },
  { type: 'put', key: 'D', value: 40 },
  { type: 'get', key: 'B' },
  { type: 'put', key: 'E', value: 50 },
  { type: 'get', key: 'C' },
  { type: 'get', key: 'D' },
];

export function runCacheSimulation(
  policy: CachePolicy,
  rawCap: number,
  ops: CacheOp[],
): CacheTraceStep[] {
  const cap = Math.max(2, Math.min(6, Math.floor(rawCap)));
  const map = new Map<string, { key: string; value: number; freq: number; recency: number }>();
  let clock = 0;
  let hits = 0;
  let misses = 0;
  const steps: CacheTraceStep[] = [];

  const sortedEntries = (): CacheEntrySnap[] => {
    const list = Array.from(map.values()).map((e) => ({ ...e }));
    if (policy === 'lru') return list.sort((a, b) => b.recency - a.recency);
    return list.sort((a, b) => b.freq - a.freq || b.recency - a.recency);
  };

  const snap = (
    action: string,
    detail: string,
    outcome: CacheTraceStep['outcome'],
    activeKey: string,
    evictedKey?: string,
  ) => {
    const total = hits + misses;
    steps.push({
      index: steps.length,
      action,
      detail,
      outcome,
      activeKey,
      evictedKey,
      entries: sortedEntries(),
      hits,
      misses,
      hitRatePct: total > 0 ? Math.round((hits / total) * 100) : 0,
    });
  };

  for (const op of ops) {
    clock++;
    if (op.type === 'get') {
      const existing = map.get(op.key);
      if (existing) {
        hits++;
        existing.freq++;
        existing.recency = clock;
        snap(
          `GET(${op.key}) → HIT (${existing.value})`,
          `Trouvé en O(1) dans la table de hachage ! ${policy === 'lru' ? 'Remonté en tête MRU' : `Fréquence incrémentée à ${existing.freq}`}.`,
          'hit',
          op.key,
        );
      } else {
        misses++;
        snap(
          `GET(${op.key}) → MISS`,
          `Clé ${op.key} absente du cache (${hits} hits / ${misses} misses).`,
          'miss',
          op.key,
        );
      }
    } else {
      const existing = map.get(op.key);
      if (existing) {
        existing.value = op.value;
        existing.freq++;
        existing.recency = clock;
        snap(`PUT(${op.key}=${op.value}) → MAJ`, `Valeur de ${op.key} mise à jour en O(1).`, 'hit', op.key);
      } else {
        let evictedKey: string | undefined;
        if (map.size >= cap) {
          const all = Array.from(map.values());
          all.sort((a, b) =>
            policy === 'lru'
              ? a.recency - b.recency
              : a.freq - b.freq || a.recency - b.recency,
          );
          const victim = all[0];
          evictedKey = victim.key;
          map.delete(victim.key);
        }
        map.set(op.key, { key: op.key, value: op.value, freq: 1, recency: clock });
        snap(
          evictedKey
            ? `PUT(${op.key}=${op.value}) · ÉVICTION ${evictedKey}`
            : `PUT(${op.key}=${op.value})`,
          evictedKey
            ? `Cache plein (${cap}/${cap}) → éviction ${policy.toUpperCase()} de ${evictedKey}, insertion de ${op.key}.`
            : `Insertion de ${op.key}=${op.value} (${map.size}/${cap} utilisés).`,
          evictedKey ? 'evict' : 'insert',
          op.key,
          evictedKey,
        );
      }
    }
  }

  return steps;
}

// ── 5. HUFFMAN CODING (VISUAL BINARY TREE & LIVE BITSTREAM COMPRESSION) ──────

interface HuffNodeInt {
  id: string;
  label: string;
  freq: number;
  char?: string;
  left?: HuffNodeInt;
  right?: HuffNodeInt;
}

export interface HuffLayoutNode {
  id: string;
  label: string;
  freq: number;
  isLeaf: boolean;
  edgeBit?: '0' | '1';
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  highlighted: boolean;
}

export interface HuffmanStep {
  index: number;
  action: string;
  detail: string;
  queueSummary: string[];
  nodes: HuffLayoutNode[];
}

export interface HuffmanResult {
  input: string;
  codes: Record<string, string>;
  encodedBits: string;
  originalBits: number;
  compressedBits: number;
  savingsPct: number;
  steps: HuffmanStep[];
}

function layoutHuffmanForest(roots: HuffNodeInt[], highlightIds: Set<string>): HuffLayoutNode[] {
  const leafCount = new Map<string, number>();
  const count = (n: HuffNodeInt): number => {
    if (!n.left && !n.right) {
      leafCount.set(n.id, 1);
      return 1;
    }
    const s = (n.left ? count(n.left) : 0) + (n.right ? count(n.right) : 0);
    leafCount.set(n.id, Math.max(1, s));
    return Math.max(1, s);
  };
  const totalLeaves = Math.max(1, roots.reduce((acc, r) => acc + count(r), 0));
  const out: HuffLayoutNode[] = [];

  const place = (
    n: HuffNodeInt,
    xMin: number,
    xMax: number,
    depth: number,
    px?: number,
    py?: number,
    edgeBit?: '0' | '1',
  ) => {
    const x = Math.round((xMin + xMax) / 2);
    const y = 36 + depth * 58;
    out.push({
      id: n.id,
      label: n.label,
      freq: n.freq,
      isLeaf: !n.left && !n.right,
      edgeBit,
      x,
      y,
      parentX: px,
      parentY: py,
      highlighted: highlightIds.has(n.id),
    });
    const myL = leafCount.get(n.id) ?? 1;
    let cur = xMin;
    if (n.left) {
      const w = ((leafCount.get(n.left.id) ?? 1) / myL) * (xMax - xMin);
      place(n.left, cur, cur + w, depth + 1, x, y, '0');
      cur += w;
    }
    if (n.right) {
      const w = ((leafCount.get(n.right.id) ?? 1) / myL) * (xMax - xMin);
      place(n.right, cur, cur + w, depth + 1, x, y, '1');
    }
  };

  let curX = 18;
  const fullW = 724;
  for (const r of roots) {
    const w = ((leafCount.get(r.id) ?? 1) / totalLeaves) * fullW;
    place(r, curX, curX + w, 0);
    curX += w;
  }
  return out;
}

export function buildHuffmanTrace(rawInput: string): HuffmanResult {
  const input = (rawInput || 'ALGORITHME HUFFMAN').slice(0, 64);
  const freqMap = new Map<string, number>();
  for (const ch of input) freqMap.set(ch, (freqMap.get(ch) ?? 0) + 1);

  let seq = 1;
  const pq: HuffNodeInt[] = Array.from(freqMap.entries())
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .map(([ch, freq]) => ({
      id: `h${seq++}`,
      label: ch === ' ' ? '␣' : ch,
      freq,
      char: ch,
    }));

  const steps: HuffmanStep[] = [
    {
      index: 0,
      action: `Fréquences (${pq.length} symboles)`,
      detail: `File de priorité min initialisée sur "${input}" (${input.length} caractères).`,
      queueSummary: pq.map((n) => `${n.label}:${n.freq}`),
      nodes: layoutHuffmanForest(pq, new Set()),
    },
  ];

  while (pq.length > 1) {
    pq.sort((a, b) => a.freq - b.freq || a.id.localeCompare(b.id));
    const left = pq.shift()!;
    const right = pq.shift()!;
    const merged: HuffNodeInt = {
      id: `h${seq++}`,
      label: `${left.freq + right.freq}`,
      freq: left.freq + right.freq,
      left,
      right,
    };
    pq.push(merged);
    pq.sort((a, b) => a.freq - b.freq || a.id.localeCompare(b.id));

    steps.push({
      index: steps.length,
      action: `Fusion Huffman : (${left.label}:${left.freq}) + (${right.label}:${right.freq}) → ${merged.freq}`,
      detail: `Extraction des 2 fréquences minimales et création du nœud interne de poids ${merged.freq}.`,
      queueSummary: pq.map((n) => `${n.label}:${n.freq}`),
      nodes: layoutHuffmanForest(pq, new Set([merged.id, left.id, right.id])),
    });
  }

  const codes: Record<string, string> = {};
  const root = pq[0];
  if (root) {
    if (!root.left && !root.right && root.char !== undefined) {
      codes[root.char] = '0';
    } else {
      const assign = (n: HuffNodeInt, prefix: string) => {
        if (!n.left && !n.right && n.char !== undefined) {
          codes[n.char] = prefix;
          return;
        }
        if (n.left) assign(n.left, `${prefix}0`);
        if (n.right) assign(n.right, `${prefix}1`);
      };
      assign(root, '');
    }
  }

  const encodedBits = Array.from(input)
    .map((ch) => codes[ch] ?? '')
    .join('');
  const originalBits = input.length * 8;
  const compressedBits = encodedBits.length;
  const savingsPct = originalBits > 0 ? Math.round(((originalBits - compressedBits) / originalBits) * 1000) / 10 : 0;

  return {
    input,
    codes,
    encodedBits,
    originalBits,
    compressedBits,
    savingsPct,
    steps,
  };
}

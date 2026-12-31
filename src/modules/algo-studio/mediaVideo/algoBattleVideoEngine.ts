import {
  type ExtGridAlgoId,
  type ExtGridCellType,
  type ExtGridPathResult,
  runExtendedGridPathfinding,
} from '../algorithms/algoGridAdvancedEngine.ts';
import {
  buildTreeTrace,
  type GridCoord,
  runSortAlgorithm,
  SORT_ALGO_META,
  type SortAlgoId,
  type SortStep,
  type TreeTraceStep,
} from '../algorithms/algoGridAndSortEngine.ts';
import {
  type ExtendedSortAlgoId,
  runExtendedSort,
} from '../algorithms/algoSortExtendedEngine.ts';
import {
  ADV_SORT_META,
  type AdvSortAlgoId,
  runAdvancedSort,
} from '../algorithms/algoStructuresEngine.ts';
import {
  type BaseVideoExportOptions,
  drawRoundedRect,
  drawVideoShell,
  type VideoPalette,
} from './algoVideoExporter.ts';

export type BattleKind = 'sort' | 'grid' | 'tree';
export type BattleSortId = SortAlgoId | AdvSortAlgoId | ExtendedSortAlgoId;

export const BATTLE_SORT_CHOICES: Array<{ id: BattleSortId; label: string }> = [
  { id: 'quicksort', label: 'QuickSort' },
  { id: 'mergesort', label: 'MergeSort' },
  { id: 'heapsort', label: 'HeapSort' },
  { id: 'timsort', label: 'TimSort' },
  { id: 'introsort', label: 'Introsort (C++)' },
  { id: 'pdqsort', label: 'pdqsort (Rust)' },
  { id: 'radix_lsd', label: 'Radix LSD' },
  { id: 'shell', label: 'ShellSort' },
  { id: 'comb', label: 'Comb Sort' },
  { id: 'insertion', label: 'Insertion' },
  { id: 'selection', label: 'Selection' },
  { id: 'cocktail', label: 'Cocktail' },
  { id: 'bubble', label: 'BubbleSort' },
];

export const BATTLE_GRID_CHOICES: Array<{ id: ExtGridAlgoId; label: string }> = [
  { id: 'astar', label: 'A* (Heuristique)' },
  { id: 'dijkstra', label: 'Dijkstra' },
  { id: 'jps', label: 'Jump Point Search' },
  { id: 'bfs', label: 'BFS (Largeur)' },
  { id: 'greedy', label: 'Greedy Best-First' },
];

export interface BattleTraceBundle {
  kind: BattleKind;
  leftName: string;
  rightName: string;
  totalSteps: number;
  winnerSide: 'left' | 'right' | 'tie';
  winnerBanner: string;
  summaryLines: string[];
  // Sort battle data
  sortLeft?: SortStep[];
  sortRight?: SortStep[];
  maxAbs?: number;
  // Grid battle data
  grid?: ExtGridCellType[][];
  start?: GridCoord;
  goal?: GridCoord;
  gridLeft?: ExtGridPathResult;
  gridRight?: ExtGridPathResult;
  // Tree battle data
  treeLeft?: TreeTraceStep[];
  treeRight?: TreeTraceStep[];
}

function runAnySortSteps(arr: number[], id: BattleSortId): { name: string; steps: SortStep[] } {
  if (id in SORT_ALGO_META) {
    const r = runSortAlgorithm(arr, id as SortAlgoId);
    return { name: r.meta.name.split('(')[0].trim(), steps: r.steps };
  }
  if (id in ADV_SORT_META) {
    const r = runAdvancedSort(arr, id as AdvSortAlgoId);
    return { name: r.meta.name.split('(')[0].trim(), steps: r.steps };
  }
  const r = runExtendedSort(arr, id as ExtendedSortAlgoId);
  return { name: r.meta.name.split('(')[0].trim(), steps: r.steps };
}

function makeBattleGrid(): { grid: ExtGridCellType[][]; start: GridCoord; goal: GridCoord } {
  const rows = 13;
  const cols = 21;
  const g: ExtGridCellType[][] = Array.from({ length: rows }, () => Array<ExtGridCellType>(cols).fill(0));
  for (let r = 1; r <= 10; r++) g[r][6] = 1;
  g[2][6] = 0;
  for (let r = 2; r <= 11; r++) g[r][13] = 1;
  g[10][13] = 0;
  for (let r = 4; r <= 8; r++) {
    for (let c = 9; c <= 10; c++) g[r][c] = 2;
  }
  return { grid: g, start: { r: 6, c: 1 }, goal: { r: 6, c: 19 } };
}

export function buildBattleTrace(params: {
  kind: BattleKind;
  sortA?: BattleSortId;
  sortB?: BattleSortId;
  sortInput?: number[];
  gridA?: ExtGridAlgoId;
  gridB?: ExtGridAlgoId;
  treeValues?: number[];
}): BattleTraceBundle {
  if (params.kind === 'sort') {
    const arr = params.sortInput && params.sortInput.length >= 4
      ? params.sortInput
      : [42, 17, 8, 23, 99, 5, 64, 12, 31, 77, 19, 53, 3, 88, 29, 46];
    const a = runAnySortSteps(arr, params.sortA ?? 'quicksort');
    const b = runAnySortSteps(arr, params.sortB ?? 'bubble');
    const totalSteps = Math.max(a.steps.length, b.steps.length);
    const aLast = a.steps[a.steps.length - 1];
    const bLast = b.steps[b.steps.length - 1];
    const winnerSide: 'left' | 'right' | 'tie' =
      a.steps.length < b.steps.length ? 'left' : b.steps.length < a.steps.length ? 'right' : 'tie';
    const winnerName = winnerSide === 'left' ? a.name : winnerSide === 'right' ? b.name : 'Égalité';
    const ratio = (Math.max(a.steps.length, b.steps.length) / Math.max(1, Math.min(a.steps.length, b.steps.length))).toFixed(1);

    return {
      kind: 'sort',
      leftName: a.name,
      rightName: b.name,
      totalSteps,
      winnerSide,
      winnerBanner: winnerSide === 'tie' ? `ÉGALITÉ PARFAITE (${a.steps.length} étapes)` : `GAGNANT : ${winnerName} (${ratio}× plus rapide !)`,
      summaryLines: [
        `${a.name} : ${a.steps.length} étapes · ${aLast?.comparisons ?? 0} comp. · ${aLast?.writes ?? 0} écrit.`,
        `${b.name} : ${b.steps.length} étapes · ${bLast?.comparisons ?? 0} comp. · ${bLast?.writes ?? 0} écrit.`,
        winnerSide === 'tie' ? 'Match nul sur ce tableau.' : `Vainqueur : ${winnerName} (${ratio}× moins d'étapes)`,
      ],
      sortLeft: a.steps,
      sortRight: b.steps,
      maxAbs: Math.max(1, ...arr.map((v) => Math.abs(v))),
    };
  }

  if (params.kind === 'grid') {
    const { grid, start, goal } = makeBattleGrid();
    const idA = params.gridA ?? 'astar';
    const idB = params.gridB ?? 'dijkstra';
    const resA = runExtendedGridPathfinding(grid, start, goal, idA, 'manhattan', false);
    const resB = runExtendedGridPathfinding(grid, start, goal, idB, 'manhattan', false);
    const nameA = BATTLE_GRID_CHOICES.find((x) => x.id === idA)?.label ?? idA.toUpperCase();
    const nameB = BATTLE_GRID_CHOICES.find((x) => x.id === idB)?.label ?? idB.toUpperCase();
    const totalSteps = Math.max(resA.steps.length, resB.steps.length);
    const winnerSide: 'left' | 'right' | 'tie' =
      resA.visitedCount < resB.visitedCount ? 'left' : resB.visitedCount < resA.visitedCount ? 'right' : 'tie';
    const winnerName = winnerSide === 'left' ? nameA : winnerSide === 'right' ? nameB : 'Égalité';
    return {
      kind: 'grid',
      leftName: nameA,
      rightName: nameB,
      totalSteps,
      winnerSide,
      winnerBanner:
        winnerSide === 'tie'
          ? `ÉGALITÉ (${resA.visitedCount} cases)`
          : `GAGNANT : ${winnerName} (${Math.min(resA.visitedCount, resB.visitedCount)} vs ${Math.max(resA.visitedCount, resB.visitedCount)} cases)`,
      summaryLines: [
        `${nameA} : ${resA.visitedCount} cases explorées · coût ${resA.totalCost}`,
        `${nameB} : ${resB.visitedCount} cases explorées · coût ${resB.totalCost}`,
        `Vainqueur : ${winnerName}`,
      ],
      grid,
      start,
      goal,
      gridLeft: resA,
      gridRight: resB,
    };
  }

  // Tree Battle: Unbalanced BST vs Self-Balancing AVL on ascending sequence
  const vals = params.treeValues && params.treeValues.length >= 4 ? params.treeValues : [10, 20, 30, 40, 50, 60, 70, 80];
  const bstSteps = buildTreeTrace(vals, 'bst', 70);
  const avlSteps = buildTreeTrace(vals, 'avl', 70);
  const bstFinal = bstSteps[bstSteps.length - 1];
  const avlFinal = avlSteps[avlSteps.length - 1];
  return {
    kind: 'tree',
    leftName: 'BST Classique (Dégénéré)',
    rightName: 'AVL Auto-Équilibré',
    totalSteps: Math.max(bstSteps.length, avlSteps.length),
    winnerSide: 'right',
    winnerBanner: `GAGNANT : AVL (Hauteur ${avlFinal.height} vs ${bstFinal.height} — O(log n) garanti !)`,
    summaryLines: [
      `BST : Hauteur ${bstFinal.height} · ${bstFinal.isBalanced ? 'Équilibré' : 'Déséquilibré O(n) !'}`,
      `AVL : Hauteur ${avlFinal.height} · Équilibré (|bf| ≤ 1) ✓`,
      `Gain de profondeur : ${(bstFinal.height / Math.max(1, avlFinal.height)).toFixed(1)}× moins profond`,
    ],
    treeLeft: bstSteps,
    treeRight: avlSteps,
  };
}

function drawMiniSortPane(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  scale: number,
  palette: VideoPalette,
  label: string,
  step: SortStep,
  curIdx: number,
  total: number,
  maxAbs: number,
  finished: boolean,
  accentColor: string,
): void {
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, Math.round(18 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = finished ? accentColor : palette.border;
  ctx.lineWidth = Math.max(2, Math.round((finished ? 3 : 2) * scale));
  ctx.stroke();

  const headH = Math.round(52 * scale);
  drawRoundedRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, headH, Math.round(16 * scale));
  ctx.fillStyle = palette.headerBg;
  ctx.fill();

  ctx.font = `800 ${Math.round(23 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 22), rect.x + Math.round(18 * scale), rect.y + headH / 2 + 1);

  ctx.font = `700 ${Math.round(17 * scale)}px "Cascadia Mono", Consolas, monospace`;
  ctx.fillStyle = finished ? accentColor : palette.codeText;
  ctx.textAlign = 'right';
  const statsTxt = finished
    ? `TERMINÉ ✓ (${total} ét. · ${step.comparisons}c)`
    : `Ét. ${curIdx + 1}/${total} · ${step.comparisons}c · ${step.writes}w`;
  ctx.fillText(statsTxt, rect.x + rect.w - Math.round(18 * scale), rect.y + headH / 2 + 1);

  const padX = Math.round(20 * scale);
  const stageX = rect.x + padX;
  const stageY = rect.y + headH + Math.round(26 * scale);
  const stageW = rect.w - padX * 2;
  const stageH = Math.max(60, rect.h - headH - Math.round(46 * scale));

  const n = step.array.length;
  if (n === 0) return;
  const slotW = stageW / n;
  const barGap = Math.max(2, Math.round(slotW * 0.14));
  const barW = Math.max(5, Math.round(slotW - barGap));

  for (let i = 0; i < n; i++) {
    const val = step.array[i];
    const bh = Math.round(Math.max(0.1, Math.abs(val) / Math.max(1, maxAbs)) * (stageH - Math.round(22 * scale)));
    const bx = Math.round(stageX + i * slotW + barGap / 2);
    const by = Math.round(stageY + stageH - bh);

    const isSwap = step.swapping.includes(i);
    const isCmp = step.comparing.includes(i);
    const isSorted = finished || step.sortedIndices.includes(i);

    ctx.fillStyle = isSwap
      ? accentColor
      : isCmp
      ? palette.barCompare
      : isSorted
      ? palette.barSorted
      : palette.barIdle;
    drawRoundedRect(ctx, bx, by, barW, bh, Math.round(5 * scale));
    ctx.fill();
    if (isSwap || finished) {
      ctx.strokeStyle = finished ? accentColor : '#ffffff';
      ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
      ctx.stroke();
    }
  }
}

function drawMiniGridPane(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  scale: number,
  palette: VideoPalette,
  label: string,
  grid: ExtGridCellType[][],
  start: GridCoord,
  goal: GridCoord,
  res: ExtGridPathResult,
  curIdx: number,
  finished: boolean,
  accentColor: string,
): void {
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, Math.round(18 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = finished ? accentColor : palette.border;
  ctx.lineWidth = Math.max(2, Math.round((finished ? 3 : 2) * scale));
  ctx.stroke();

  const headH = Math.round(50 * scale);
  drawRoundedRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, headH, Math.round(16 * scale));
  ctx.fillStyle = palette.headerBg;
  ctx.fill();

  const step = res.steps[Math.min(res.steps.length - 1, curIdx)];
  ctx.font = `800 ${Math.round(22 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 22), rect.x + Math.round(18 * scale), rect.y + headH / 2 + 1);

  ctx.font = `700 ${Math.round(17 * scale)}px "Cascadia Mono", Consolas, monospace`;
  ctx.fillStyle = finished ? accentColor : palette.codeText;
  ctx.textAlign = 'right';
  ctx.fillText(
    finished ? `TROUVÉ ✓ · ${res.visitedCount} cases · coût ${res.totalCost}` : `Explorées : ${step?.visitedKeys.length ?? 0}`,
    rect.x + rect.w - Math.round(18 * scale),
    rect.y + headH / 2 + 1,
  );

  const rows = grid.length;
  const cols = grid[0]?.length ?? 1;
  const pad = Math.round(16 * scale);
  const availW = rect.w - pad * 2;
  const availH = rect.h - headH - pad * 2;
  const cell = Math.max(6, Math.floor(Math.min(availW / cols, availH / rows)));
  const ox = Math.round(rect.x + (rect.w - cell * cols) / 2);
  const oy = Math.round(rect.y + headH + (rect.h - headH - cell * rows) / 2);

  const vis = new Set(step?.visitedKeys ?? []);
  const front = new Set(step?.frontierKeys ?? []);
  const path = new Set(step?.pathKeys ?? []);
  const sK = `${start.r},${start.c}`;
  const gK = `${goal.r},${goal.c}`;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = `${r},${c}`;
      const v = grid[r][c];
      let fill = palette.isLight ? '#e2e8f0' : '#161f30';
      if (v === 1) fill = palette.isLight ? '#1e293b' : '#05070c';
      else if (v === 2) fill = palette.isLight ? '#fde68a' : '#452b10';
      if (v !== 1) {
        if (vis.has(k)) fill = palette.accentBg;
        if (front.has(k)) fill = palette.secondaryBg;
        if (path.has(k)) fill = accentColor;
        if (k === sK) fill = palette.secondary;
        if (k === gK) fill = accentColor;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(ox + c * cell, oy + r * cell, Math.max(3, cell - 1), Math.max(3, cell - 1));
    }
  }
}

function drawMiniTreePane(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  scale: number,
  palette: VideoPalette,
  label: string,
  step: TreeTraceStep,
  accentColor: string,
): void {
  drawRoundedRect(ctx, rect.x, rect.y, rect.w, rect.h, Math.round(18 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = step.isBalanced ? accentColor : palette.border;
  ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
  ctx.stroke();

  const headH = Math.round(50 * scale);
  drawRoundedRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, headH, Math.round(16 * scale));
  ctx.fillStyle = palette.headerBg;
  ctx.fill();

  ctx.font = `800 ${Math.round(21 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.slice(0, 26), rect.x + Math.round(18 * scale), rect.y + headH / 2 + 1);

  ctx.font = `700 ${Math.round(17 * scale)}px "Cascadia Mono", Consolas, monospace`;
  ctx.fillStyle = step.isBalanced ? accentColor : '#ff8a8a';
  ctx.textAlign = 'right';
  ctx.fillText(
    `Hauteur: ${step.height} · ${step.isBalanced ? 'ÉQUILIBRÉ ✓' : 'DÉSÉQUILIBRÉ !'}`,
    rect.x + rect.w - Math.round(18 * scale),
    rect.y + headH / 2 + 1,
  );

  if (step.nodes.length === 0) return;
  const xs = step.nodes.map((n) => n.x);
  const ys = step.nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.round(42 * scale);
  const availW = Math.max(40, rect.w - pad * 2);
  const availH = Math.max(40, rect.h - headH - pad * 2);
  const k = Math.min(availW / Math.max(1, maxX - minX), availH / Math.max(1, maxY - minY));
  const ox = rect.x + (rect.w - (maxX - minX) * k) / 2 - minX * k;
  const oy = rect.y + headH + (rect.h - headH - (maxY - minY) * k) / 2 - minY * k;
  const rad = Math.round(Math.max(13, Math.min(24, 19 * scale)));
  const hi = new Set(step.highlightVals);

  ctx.strokeStyle = palette.barIdleBorder;
  ctx.lineWidth = Math.max(1.5, Math.round(2.4 * scale));
  for (const n of step.nodes) {
    if (n.parentX !== undefined && n.parentY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(ox + n.parentX * k, oy + n.parentY * k);
      ctx.lineTo(ox + n.x * k, oy + n.y * k);
      ctx.stroke();
    }
  }

  for (const n of step.nodes) {
    const cx = Math.round(ox + n.x * k);
    const cy = Math.round(oy + n.y * k);
    const isHi = hi.has(n.val);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = isHi ? accentColor : Math.abs(n.bf) > 1 ? palette.barHeld : palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = isHi ? '#ffffff' : palette.border;
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();

    ctx.font = `800 ${Math.round(14 * scale)}px "Cascadia Mono", Consolas, monospace`;
    ctx.fillStyle = isHi || Math.abs(n.bf) > 1 ? '#ffffff' : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n.val), cx, cy + 1);
  }
}

export function drawBattleVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  bundle: BattleTraceBundle,
  stepIdx: number,
  subProgress: number,
  finaleRatio: number,
  options: BaseVideoExportOptions,
): void {
  const progress = bundle.totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (bundle.totalSteps - 1)) : 1;
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `BATTLE 1v1` },
      { lbl: `TICK ${stepIdx + 1}/${bundle.totalSteps}` },
      { lbl: `${bundle.leftName} VS ${bundle.rightName}`, primary: true },
    ],
    footerText: finaleRatio >= 0 ? bundle.winnerBanner : `Course en direct : ${bundle.leftName} vs ${bundle.rightName}`,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH, isLandscape } = shell;
  const gap = Math.round(26 * scale);
  let rectA: { x: number; y: number; w: number; h: number };
  let rectB: { x: number; y: number; w: number; h: number };

  if (isLandscape) {
    const halfW = Math.floor((contentW - gap) / 2);
    rectA = { x: contentX, y: contentY, w: halfW, h: contentH };
    rectB = { x: contentX + halfW + gap, y: contentY, w: contentW - halfW - gap, h: contentH };
  } else {
    const halfH = Math.floor((contentH - gap) / 2);
    rectA = { x: contentX, y: contentY, w: contentW, h: halfH };
    rectB = { x: contentX, y: contentY + halfH + gap, w: contentW, h: contentH - halfH - gap };
  }

  if (bundle.kind === 'sort' && bundle.sortLeft && bundle.sortRight) {
    const idxA = Math.min(bundle.sortLeft.length - 1, stepIdx);
    const idxB = Math.min(bundle.sortRight.length - 1, stepIdx);
    drawMiniSortPane(
      ctx, rectA, scale, palette, bundle.leftName, bundle.sortLeft[idxA], idxA, bundle.sortLeft.length,
      bundle.maxAbs ?? 100, stepIdx >= bundle.sortLeft.length - 1, palette.accent,
    );
    drawMiniSortPane(
      ctx, rectB, scale, palette, bundle.rightName, bundle.sortRight[idxB], idxB, bundle.sortRight.length,
      bundle.maxAbs ?? 100, stepIdx >= bundle.sortRight.length - 1, palette.secondary,
    );
  } else if (bundle.kind === 'grid' && bundle.grid && bundle.start && bundle.goal && bundle.gridLeft && bundle.gridRight) {
    const idxA = Math.min(bundle.gridLeft.steps.length - 1, stepIdx);
    const idxB = Math.min(bundle.gridRight.steps.length - 1, stepIdx);
    drawMiniGridPane(
      ctx, rectA, scale, palette, bundle.leftName, bundle.grid, bundle.start, bundle.goal,
      bundle.gridLeft, idxA, stepIdx >= bundle.gridLeft.steps.length - 1, palette.accent,
    );
    drawMiniGridPane(
      ctx, rectB, scale, palette, bundle.rightName, bundle.grid, bundle.start, bundle.goal,
      bundle.gridRight, idxB, stepIdx >= bundle.gridRight.steps.length - 1, palette.secondary,
    );
  } else if (bundle.kind === 'tree' && bundle.treeLeft && bundle.treeRight) {
    const idxA = Math.min(bundle.treeLeft.length - 1, stepIdx);
    const idxB = Math.min(bundle.treeRight.length - 1, stepIdx);
    drawMiniTreePane(ctx, rectA, scale, palette, bundle.leftName, bundle.treeLeft[idxA], palette.accent);
    drawMiniTreePane(ctx, rectB, scale, palette, bundle.rightName, bundle.treeRight[idxB], palette.secondary);
  }

  // Center VS badge
  const vsCx = isLandscape ? Math.round(rectA.x + rectA.w + gap / 2) : Math.round(contentX + contentW / 2);
  const vsCy = isLandscape ? Math.round(contentY + contentH / 2) : Math.round(rectA.y + rectA.h + gap / 2);
  const vsR = Math.round(28 * scale);
  ctx.beginPath();
  ctx.arc(vsCx, vsCy, vsR, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, Math.round(3 * scale));
  ctx.stroke();

  ctx.font = `900 ${Math.round(22 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VS', vsCx, vsCy + 1);

  // Winner Banner at Finale
  if (finaleRatio >= 0) {
    const bw = Math.round(Math.min(contentW - 24, 780 * scale));
    const bh = Math.round(68 * scale);
    const bx = Math.round(contentX + (contentW - bw) / 2);
    const by = Math.round(contentY + contentH / 2 - bh / 2);
    drawRoundedRect(ctx, bx, by, bw, bh, Math.round(16 * scale));
    ctx.fillStyle = palette.accent;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.5, Math.round(3.5 * scale));
    ctx.stroke();

    ctx.font = `900 ${Math.round(26 * scale)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bundle.winnerBanner.slice(0, 48), bx + bw / 2, by + bh / 2 + 1);
  }
}

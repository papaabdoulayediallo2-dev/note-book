import type {
  BTreeTraceStep,
  CacheTraceStep,
  HuffmanResult,
  RbTraceStep,
  SegFenwickStep,
} from '../algorithms/algoAdvancedStructuresEngine.ts';
import {
  type GraphData,
  type GraphTraceResult,
  type GraphTraceStep,
  isEdgeDirected,
  type IterationTableRow,
} from '../algorithms/algoGraphEngine.ts';
import type { ExtGridCellType } from '../algorithms/algoGridAdvancedEngine.ts';
import type {
  GridCoord,
  HeapTraceStep,
  TreeTraceStep,
} from '../algorithms/algoGridAndSortEngine.ts';
import type {
  BeamSearchResult,
  ClosestPairResult,
  DelaunayResult,
  MinimaxResult,
  ResourceScheduleResult,
  VoronoiResult,
} from '../algorithms/algoPlanningGeomEngine.ts';
import {
  playSortTone,
  type SortSoundProfile,
  stopSortVictorySweep,
  valueToSortFreq,
} from './algoSortAudio.ts';
import type {
  ConvexHullResult,
  KmpResult,
  Point2D,
  RabinKarpResult,
} from '../algorithms/algoStringsDpGeomEngine.ts';
import type {
  DsuStep,
  HashTableState,
  TrieVisualState,
} from '../algorithms/algoStructuresEngine.ts';
import {
  type BaseVideoExportOptions,
  drawRoundedRect,
  drawVideoShell,
  easeOutCubic,
  type VideoPalette,
} from './algoVideoExporter.ts';

// ── 0. Shared Audio & Coordinate Fit Helpers ─────────────────────────────────

export function playGenericStepChime(
  stepIdx: number,
  totalSteps: number,
  profile: SortSoundProfile,
  stepDurMs: number,
  accentRatio?: number,
): void {
  const ratio =
    accentRatio !== undefined && Number.isFinite(accentRatio)
      ? Math.max(0, Math.min(1, accentRatio))
      : totalSteps > 1
      ? stepIdx / (totalSteps - 1)
      : 0.5;
  const freq = valueToSortFreq(ratio * 100, 0, 100);
  const dur = Math.max(30, Math.min(95, Math.round(stepDurMs * 0.55)));
  playSortTone(freq, dur, 0.72, profile, 0);
}

export function playGenericVictoryChime(profile: SortSoundProfile): void {
  stopSortVictorySweep();
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((hz, i) => {
    playSortTone(hz, 140, 0.82, profile, i * 65);
  });
}

interface FitTransform {
  toX: (x: number) => number;
  toY: (y: number) => number;
  k: number;
}

function fitWorldBox(
  xs: number[],
  ys: number[],
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  padPx: number,
): FitTransform {
  if (xs.length === 0 || ys.length === 0) {
    return { toX: () => boxX + boxW / 2, toY: () => boxY + boxH / 2, k: 1 };
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const availW = Math.max(40, boxW - padPx * 2);
  const availH = Math.max(40, boxH - padPx * 2);
  const k = Math.min(availW / spanX, availH / spanY);
  const usedW = spanX * k;
  const usedH = spanY * k;
  const ox = boxX + (boxW - usedW) / 2 - minX * k;
  const oy = boxY + (boxH - usedH) / 2 - minY * k;
  return {
    toX: (x) => ox + x * k,
    toY: (y) => oy + y * k,
    k,
  };
}

function drawStageCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
  palette: VideoPalette,
): void {
  drawRoundedRect(ctx, x, y, w, h, Math.round(20 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
  ctx.stroke();
}

const SCC_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];

// ── 1. GRAPH STUDIO RENDERER (ALL 24 GRAPH ALGORITHMS) ───────────────────────

export interface GraphVideoRenderInput {
  graph: GraphData;
  step: GraphTraceStep;
  stepIdx: number;
  totalSteps: number;
  subProgress: number;
  finaleRatio: number;
  sourceId?: string;
  targetId?: string;
  iterationTable?: GraphTraceResult['iterationTable'];
  hideAlreadyFixed?: boolean;
  options: BaseVideoExportOptions;
}

export interface ProgressiveGraphTableSlice {
  rows: IterationTableRow[];
  totalRows: number;
  /** Index inside `rows` of the row currently being filled/animated (-1 if none). */
  activeRowIdx: number;
  /** True when the active row just appeared on this exact stepIdx (triggers cell-by-cell fill). */
  isFreshRow: boolean;
}

/**
 * Resolves which rows of `iterationTable` have been revealed up to `stepIdx` so the bottom table
 * fills progressively row-by-row during video playback.
 */
export function resolveProgressiveGraphTableRows(
  iterationTable: GraphTraceResult['iterationTable'] | undefined,
  stepIdx: number,
  totalSteps: number,
): ProgressiveGraphTableSlice {
  if (!iterationTable || iterationTable.rows.length === 0) {
    return { rows: [], totalRows: 0, activeRowIdx: -1, isFreshRow: false };
  }
  const all = iterationTable.rows;
  const maxStep = Math.max(1, totalSteps - 1);
  const revealed: Array<{ row: IterationTableRow; effectiveStep: number }> = [];

  for (let i = 0; i < all.length; i++) {
    const r = all[i];
    const effStep =
      r.stepIndex !== undefined
        ? r.stepIndex
        : all.length === 1
        ? 0
        : Math.round((i / (all.length - 1)) * maxStep);
    if (effStep <= stepIdx || i === 0) {
      revealed.push({ row: r, effectiveStep: effStep });
    }
  }

  const rows = revealed.map((x) => x.row);
  const activeRowIdx = rows.length - 1;
  const lastEff = revealed[activeRowIdx]?.effectiveStep ?? -1;
  const isFreshRow = activeRowIdx >= 0 && lastEff === stepIdx;
  return { rows, totalRows: all.length, activeRowIdx, isFreshRow };
}

function drawFittedTableCell(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  align: CanvasTextAlign,
  basePx: number,
  minPx: number,
  weight: number,
): void {
  const clean = text.trim();
  if (!clean) return;
  let px = Math.max(minPx, Math.round(basePx));
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${px}px ui-monospace, Consolas, monospace`;
  let tw = ctx.measureText(clean).width;
  while (tw > maxW && px > minPx) {
    px -= 1;
    ctx.font = `${weight} ${px}px ui-monospace, Consolas, monospace`;
    tw = ctx.measureText(clean).width;
  }
  let out = clean;
  if (tw > maxW) {
    let end = clean.length;
    while (end > 2 && ctx.measureText(`${clean.slice(0, end)}…`).width > maxW) end -= 1;
    out = `${clean.slice(0, end)}…`;
  }
  ctx.fillText(out, x, y);
}

function drawAnimatedGraphBottomTable(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  scale: number,
  isLandscape: boolean,
  palette: VideoPalette,
  input: GraphVideoRenderInput,
): void {
  const { step, stepIdx, totalSteps, subProgress, finaleRatio, iterationTable, hideAlreadyFixed = true } = input;
  drawStageCard(ctx, rect.x, rect.y, rect.w, rect.h, scale, palette);

  const pad = Math.round(16 * scale);
  const innerX = rect.x + pad;
  const innerW = Math.max(120, rect.w - pad * 2);

  // Compact header bar above the table: live action + progress badge
  const titleH = Math.round((isLandscape ? 32 : 36) * scale);
  const titleY = rect.y + Math.round(12 * scale);
  ctx.fillStyle = palette.accentSoft;
  drawFittedTableCell(
    ctx,
    step.floydMatrix
      ? `MATRICE FLOYD — PIVOT k = ${step.floydMatrix.kLabel}`
      : `TABLEAU D’ITÉRATIONS · ${step.action}`,
    innerX,
    titleY + titleH / 2,
    innerW * 0.72,
    'left',
    Math.round((isLandscape ? 16 : 19) * scale),
    Math.round(11 * scale),
    800,
  );

  // Special Case: Floyd-Warshall / Johnson Live Distance Matrix
  if (step.floydMatrix) {
    const fm = step.floydMatrix;
    const n = Math.min(fm.labels.length, 9);
    const tableTop = titleY + titleH + Math.round(8 * scale);
    const tableH = Math.max(80, rect.y + rect.h - pad - tableTop);
    const totalCols = n + 1;
    const totalRows = n + 1;
    const colW = innerW / totalCols;
    const rowH = Math.min(Math.round(44 * scale), Math.floor(tableH / totalRows));
    const cellPx = Math.round(Math.min(18 * scale, Math.max(11 * scale, rowH * 0.44)));

    // Header row
    drawRoundedRect(ctx, innerX, tableTop, innerW, rowH, Math.round(8 * scale));
    ctx.fillStyle = palette.headerBg;
    ctx.fill();

    ctx.fillStyle = palette.mutedText;
    drawFittedTableCell(ctx, 'De\\Vers', innerX + colW / 2, tableTop + rowH / 2, colW - 8 * scale, 'center', cellPx * 0.88, 9, 700);
    for (let j = 0; j < n; j++) {
      const isPivotCol = j === fm.kIndex;
      if (isPivotCol) {
        ctx.fillStyle = palette.accentBg;
        ctx.fillRect(innerX + (j + 1) * colW, tableTop, colW, rowH);
      }
      ctx.fillStyle = isPivotCol ? palette.accentSoft : palette.text;
      drawFittedTableCell(
        ctx,
        fm.labels[j],
        innerX + (j + 1) * colW + colW / 2,
        tableTop + rowH / 2,
        colW - 6 * scale,
        'center',
        cellPx,
        9,
        800,
      );
    }

    const revealFrac = finaleRatio >= 0 ? 1 : easeOutCubic(Math.min(1, subProgress * 1.4));
    for (let i = 0; i < n; i++) {
      const ry = tableTop + (i + 1) * rowH;
      const isPivotRow = i === fm.kIndex;
      ctx.fillStyle = isPivotRow ? palette.accentBg : i % 2 === 1 ? 'rgba(148,163,184,0.04)' : 'transparent';
      if (ctx.fillStyle !== 'transparent') {
        ctx.fillRect(innerX, ry, innerW, rowH);
      }
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = Math.max(1, Math.round(1 * scale));
      ctx.beginPath();
      ctx.moveTo(innerX, ry);
      ctx.lineTo(innerX + innerW, ry);
      ctx.stroke();

      ctx.fillStyle = isPivotRow ? palette.accentSoft : palette.text;
      drawFittedTableCell(ctx, fm.labels[i], innerX + colW / 2, ry + rowH / 2, colW - 8 * scale, 'center', cellPx, 9, 800);

      for (let j = 0; j < n; j++) {
        const cx = innerX + (j + 1) * colW;
        if (j === fm.kIndex && !isPivotRow) {
          ctx.fillStyle = palette.rangeBg;
          ctx.fillRect(cx, ry, colW, rowH);
        }
        const val = fm.dist[i]?.[j];
        const txt = val !== undefined && Number.isFinite(val) ? String(Math.round(val * 10) / 10) : '∞';
        ctx.save();
        if (isPivotRow || j === fm.kIndex) {
          ctx.globalAlpha = 0.55 + 0.45 * revealFrac;
        }
        ctx.fillStyle =
          i === j
            ? palette.mutedText
            : val !== undefined && Number.isFinite(val)
            ? palette.text
            : palette.mutedText;
        drawFittedTableCell(ctx, txt, cx + colW / 2, ry + rowH / 2, colW - 6 * scale, 'center', cellPx, 9, i === j ? 600 : 700);
        ctx.restore();
      }
    }
    return;
  }

  // Standard Progressive Textbook Iteration Table (Dijkstra cascade, Bellman-Ford, A*, BFS, DFS, Prim, Kruskal, etc.)
  const slice = resolveProgressiveGraphTableRows(iterationTable, stepIdx, totalSteps);
  if (!iterationTable || slice.rows.length === 0) {
    // Graceful fallback when custom sandbox has no iterationTable rows
    ctx.fillStyle = palette.mutedText;
    drawFittedTableCell(
      ctx,
      `${step.structureLabel}: ${step.structureItems.join(', ') || '(vide)'}`,
      innerX,
      titleY + titleH + Math.round(28 * scale),
      innerW,
      'left',
      Math.round(16 * scale),
      11,
      600,
    );
    return;
  }

  // Right-aligned revealed row counter ("3 / 7 lignes")
  ctx.fillStyle = palette.mutedText;
  drawFittedTableCell(
    ctx,
    `${slice.rows.length}/${slice.totalRows} lignes`,
    innerX + innerW,
    titleY + titleH / 2,
    innerW * 0.28,
    'right',
    Math.round((isLandscape ? 14 : 16) * scale),
    Math.round(10 * scale),
    700,
  );

  const hasCascade = iterationTable.rows.some((r) => r.fixedNodeId !== undefined);
  // Show up to 10 vertex columns cleanly (prioritize source/active/visited nodes if graph is huge)
  const visibleNodeIds = iterationTable.nodeIds.slice(0, isLandscape ? 8 : 10);
  const tableTop = titleY + titleH + Math.round(8 * scale);
  const availH = Math.max(90, rect.y + rect.h - pad - tableTop);

  const headerH = Math.round((isLandscape ? 32 : 36) * scale);
  const minRowH = Math.round((isLandscape ? 28 : 34) * scale);
  const maxRowH = Math.round((isLandscape ? 40 : 48) * scale);
  const targetVisibleSlots = Math.max(3, Math.min(10, Math.floor((availH - headerH) / minRowH)));
  const rowCountTotal = Math.max(slice.rows.length, Math.min(slice.totalRows, targetVisibleSlots));
  const rowH = Math.max(
    minRowH,
    Math.min(maxRowH, Math.floor((availH - headerH) / Math.max(1, Math.min(targetVisibleSlots, rowCountTotal)))),
  );
  const maxVisibleRows = Math.max(2, Math.floor((availH - headerH) / rowH));

  // Sliding window so the newest filling row is ALWAYS visible at the bottom
  const startRow = Math.max(0, slice.rows.length - maxVisibleRows);
  const visibleRows = slice.rows.slice(startRow);

  // Column widths: [Étape] [Fixé/Choix] [Node 1 ... Node K]
  const stepColW = Math.round(Math.min(innerW * 0.12, (isLandscape ? 66 : 82) * scale));
  const chosenColW = Math.round(Math.min(innerW * 0.2, (isLandscape ? 112 : 140) * scale));
  const nodesAreaW = Math.max(80, innerW - stepColW - chosenColW);
  const nodeColW = nodesAreaW / Math.max(1, visibleNodeIds.length);
  const headerPx = Math.round(Math.min(17 * scale, Math.max(11 * scale, nodeColW * 0.24)));
  const cellPx = Math.round(Math.min(16 * scale, Math.max(10 * scale, nodeColW * 0.22)));

  // Draw Table Header
  drawRoundedRect(ctx, innerX, tableTop, innerW, headerH, Math.round(8 * scale));
  ctx.fillStyle = palette.headerBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = Math.max(1, Math.round(1.4 * scale));
  ctx.stroke();

  ctx.fillStyle = palette.mutedText;
  drawFittedTableCell(ctx, 'Ét.', innerX + stepColW / 2, tableTop + headerH / 2, stepColW - 6 * scale, 'center', headerPx * 0.92, 9, 800);
  drawFittedTableCell(
    ctx,
    hasCascade ? 'Fixé' : 'Choix',
    innerX + stepColW + chosenColW / 2,
    tableTop + headerH / 2,
    chosenColW - 8 * scale,
    'center',
    headerPx * 0.92,
    9,
    800,
  );
  visibleNodeIds.forEach((nid, ci) => {
    const cx = innerX + stepColW + chosenColW + ci * nodeColW;
    const isCurCol = step.currentNode === nid;
    if (isCurCol) {
      ctx.fillStyle = palette.accentBg;
      ctx.fillRect(cx, tableTop, nodeColW, headerH);
    }
    ctx.fillStyle = isCurCol ? palette.accentSoft : palette.text;
    const lbl = iterationTable.nodeLabels[nid] || nid;
    drawFittedTableCell(ctx, lbl, cx + nodeColW / 2, tableTop + headerH / 2, nodeColW - 6 * scale, 'center', headerPx, 9, 800);
  });

  // Draw subtle placeholder grid lines for upcoming unrevealed rows (visual "table filling up" feel!)
  const ghostCount = Math.min(maxVisibleRows - visibleRows.length, Math.max(0, slice.totalRows - slice.rows.length));
  for (let g = 0; g < ghostCount; g++) {
    const gy = tableTop + headerH + (visibleRows.length + g) * rowH;
    ctx.strokeStyle = palette.border;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(innerX, gy + rowH);
    ctx.lineTo(innerX + innerW, gy + rowH);
    ctx.stroke();
    ctx.restore();
  }

  // Draw Revealed Rows (newest active row animates in cell-by-cell from left to right!)
  const animT = finaleRatio >= 0 ? 1 : subProgress;
  visibleRows.forEach((row, localIdx) => {
    const globalRowIdx = startRow + localIdx;
    const prevRow = globalRowIdx > 0 ? slice.rows[globalRowIdx - 1] : undefined;
    const isActiveRow = globalRowIdx === slice.activeRowIdx;
    const isFresh = isActiveRow && slice.isFreshRow && finaleRatio < 0;
    const rowEnter = isFresh ? easeOutCubic(Math.min(1, animT * 3.0)) : 1;
    const ry = tableTop + headerH + localIdx * rowH;
    const slideOffY = isFresh ? Math.round((1 - rowEnter) * 10 * scale) : 0;

    ctx.save();
    ctx.globalAlpha = rowEnter;

    // Row background
    if (isActiveRow) {
      drawRoundedRect(ctx, innerX + 1, ry + slideOffY + 1, innerW - 2, rowH - 2, Math.round(6 * scale));
      ctx.fillStyle = palette.rangeBg;
      ctx.fill();
      ctx.strokeStyle = palette.rangeBorder;
      ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
      ctx.stroke();
    } else if (localIdx % 2 === 1) {
      ctx.fillStyle = palette.isLight ? 'rgba(15,23,42,0.03)' : 'rgba(148,163,184,0.04)';
      ctx.fillRect(innerX, ry, innerW, rowH);
    }

    // Bottom divider
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = Math.max(1, Math.round(1 * scale));
    ctx.beginPath();
    ctx.moveTo(innerX, ry + rowH);
    ctx.lineTo(innerX + innerW, ry + rowH);
    ctx.stroke();

    const textY = ry + slideOffY + rowH / 2 + 1;

    // Col 0: Step label
    ctx.fillStyle = isActiveRow ? palette.text : palette.mutedText;
    drawFittedTableCell(ctx, row.step, innerX + stepColW / 2, textY, stepColW - 8 * scale, 'center', cellPx, 9, 800);

    // Col 1: Chosen / Fixed vertex badge
    ctx.fillStyle = isActiveRow ? palette.accentSoft : palette.text;
    drawFittedTableCell(
      ctx,
      row.chosen,
      innerX + stepColW + chosenColW / 2,
      textY,
      chosenColW - 8 * scale,
      'center',
      cellPx,
      9,
      800,
    );

    // Cols 2..K: Vertex distance/state cells (progressive left-to-right fill on fresh active row!)
    const alreadySet = new Set(row.alreadyFixedIds ?? []);
    const numCols = Math.max(1, visibleNodeIds.length);
    visibleNodeIds.forEach((nid, ci) => {
      const cx = innerX + stepColW + chosenColW + ci * nodeColW;
      const isAlreadyFixed = alreadySet.has(nid);
      if (hideAlreadyFixed && isAlreadyFixed) return;

      const rawVal =
        hideAlreadyFixed || !row.fullValues
          ? row.values[nid] ?? ''
          : row.fullValues[nid] ?? row.values[nid] ?? '';
      if (!rawVal) return;

      const prevVal = prevRow
        ? hideAlreadyFixed || !prevRow.fullValues
          ? prevRow.values[nid] ?? ''
          : prevRow.fullValues[nid] ?? prevRow.values[nid] ?? ''
        : '';
      const didImprove = prevRow !== undefined && rawVal !== prevVal && rawVal !== '∞';
      const isFixedNow = row.fixedNodeId === nid;
      const isInf = rawVal === '∞';

      // Staggered left-to-right reveal for the active newly-added row
      let cellAlpha = 1;
      if (isFresh) {
        const cellStart = 0.06 + (ci / numCols) * 0.56;
        const cellLocal = Math.max(0, Math.min(1, (animT - cellStart) / 0.22));
        cellAlpha = easeOutCubic(cellLocal);
        if (cellAlpha <= 0.02) return;
      }

      ctx.save();
      ctx.globalAlpha = rowEnter * cellAlpha;

      // Cell highlight box for Fixed Vertex OR Newly Relaxed Value!
      if (isFixedNow) {
        drawRoundedRect(
          ctx,
          cx + Math.round(3 * scale),
          ry + slideOffY + Math.round(3 * scale),
          nodeColW - Math.round(6 * scale),
          rowH - Math.round(6 * scale),
          Math.round(6 * scale),
        );
        ctx.fillStyle = isActiveRow ? palette.accent : palette.accentBg;
        ctx.fill();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
        ctx.stroke();
      } else if (isActiveRow && didImprove) {
        drawRoundedRect(
          ctx,
          cx + Math.round(3 * scale),
          ry + slideOffY + Math.round(4 * scale),
          nodeColW - Math.round(6 * scale),
          rowH - Math.round(8 * scale),
          Math.round(6 * scale),
        );
        ctx.fillStyle = palette.secondaryBg;
        ctx.fill();
        ctx.strokeStyle = palette.secondary;
        ctx.lineWidth = Math.max(1, Math.round(1.3 * scale));
        ctx.stroke();
      }

      ctx.fillStyle = isFixedNow
        ? isActiveRow
          ? '#ffffff'
          : palette.accentSoft
        : isActiveRow && didImprove
        ? palette.text
        : isInf || isAlreadyFixed
        ? palette.mutedText
        : palette.text;

      drawFittedTableCell(
        ctx,
        rawVal,
        cx + nodeColW / 2,
        textY,
        nodeColW - Math.round(8 * scale),
        'center',
        cellPx,
        9,
        isFixedNow || (isActiveRow && didImprove) ? 800 : 600,
      );
      ctx.restore();
    });

    ctx.restore();
  });
}

export function drawGraphVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: GraphVideoRenderInput,
): void {
  const { graph, step, stepIdx, totalSteps, subProgress, finaleRatio, sourceId, targetId, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `VISITÉS: ${step.visitedNodes.length}/${graph.nodes.length}` },
      { lbl: `FRONT: ${step.frontierNodes.length}`, accent: true },
      { lbl: step.phase.toUpperCase(), primary: true },
    ],
    footerText: step.detail || step.action,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH, isLandscape } = shell;
  const gap = Math.round(22 * scale);

  const hasTableData = Boolean(
    options.includeAnimatedTable &&
      (step.floydMatrix || (input.iterationTable && input.iterationTable.rows.length > 0)),
  );

  let graphRect = { x: contentX, y: contentY, w: contentW, h: contentH };
  let infoRect: { x: number; y: number; w: number; h: number };

  if (isLandscape) {
    const leftW = Math.round(contentW * (hasTableData ? 0.54 : 0.67));
    graphRect = { x: contentX, y: contentY, w: leftW, h: contentH };
    infoRect = { x: contentX + leftW + gap, y: contentY, w: contentW - leftW - gap, h: contentH };
  } else {
    const topRatio = hasTableData
      ? height / width > 1.45
        ? 0.53
        : 0.55
      : height / width > 1.45
      ? 0.64
      : 0.66;
    const topH = Math.round(contentH * topRatio);
    graphRect = { x: contentX, y: contentY, w: contentW, h: topH };
    infoRect = { x: contentX, y: contentY + topH + gap, w: contentW, h: contentH - topH - gap };
  }

  drawStageCard(ctx, graphRect.x, graphRect.y, graphRect.w, graphRect.h, scale, palette);

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const fit = fitWorldBox(
    graph.nodes.map((n) => n.x),
    graph.nodes.map((n) => n.y),
    graphRect.x,
    graphRect.y,
    graphRect.w,
    graphRect.h,
    Math.round(74 * scale),
  );

  const activeEdges = new Set(step.activeEdgeIds);
  const selectedEdges = new Set(step.selectedEdgeIds);
  const pathEdges = new Set(step.pathEdgeIds);
  const visitedSet = new Set(step.visitedNodes);
  const frontierSet = new Set(step.frontierNodes);
  const pathNodes = new Set(step.pathNodeIds);

  // Detect reverse pairs so curved bidirectional edges never overlap
  const edgePairSet = new Set(graph.edges.map((e) => `${e.from}->${e.to}`));
  const baseRadius = Math.round(Math.max(20, Math.min(34, 28 * scale)));

  // Draw edges
  for (const e of graph.edges) {
    const u = nodeMap.get(e.from);
    const v = nodeMap.get(e.to);
    if (!u || !v) continue;

    const x1 = fit.toX(u.x);
    const y1 = fit.toY(u.y);
    const x2 = fit.toX(v.x);
    const y2 = fit.toY(v.y);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;

    const isDir = isEdgeDirected(e, graph.directed);
    const hasReverse = edgePairSet.has(`${e.to}->${e.from}`);
    const curveOffset = isDir && hasReverse ? 24 * scale : 0;
    const nx = -uy;
    const ny = ux;
    const mx = (x1 + x2) / 2 + nx * curveOffset;
    const my = (y1 + y2) / 2 + ny * curveOffset;

    const isPath = pathEdges.has(e.id);
    const isAct = activeEdges.has(e.id);
    const isSel = selectedEdges.has(e.id);

    ctx.save();
    ctx.beginPath();
    const startX = x1 + ux * baseRadius;
    const startY = y1 + uy * baseRadius;
    const endPad = baseRadius + (isDir ? 8 * scale : 2 * scale);
    const endX = x2 - ux * endPad;
    const endY = y2 - uy * endPad;

    if (curveOffset !== 0) {
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(mx, my, endX, endY);
    } else {
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
    }

    ctx.strokeStyle = isPath
      ? palette.accent
      : isAct
      ? palette.secondary
      : isSel
      ? palette.accentSoft
      : palette.barIdleBorder;
    ctx.lineWidth = Math.max(
      2,
      Math.round((isPath ? 5.5 : isAct ? 4.5 : isSel ? 4 : 2.2) * scale),
    );
    ctx.stroke();

    // Directed arrowhead
    if (isDir) {
      const tangentX = curveOffset !== 0 ? endX - mx : dx;
      const tangentY = curveOffset !== 0 ? endY - my : dy;
      const ang = Math.atan2(tangentY, tangentX);
      const headLen = Math.round(13 * scale);
      ctx.beginPath();
      ctx.moveTo(endX + Math.cos(ang) * (5 * scale), endY + Math.sin(ang) * (5 * scale));
      ctx.lineTo(endX - headLen * Math.cos(ang - 0.45), endY - headLen * Math.sin(ang - 0.45));
      ctx.lineTo(endX - headLen * Math.cos(ang + 0.45), endY - headLen * Math.sin(ang + 0.45));
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }

    // Edge weight or flow badge
    const flowVal = step.flowMap ? step.flowMap[e.id] : undefined;
    const badgeTxt = flowVal !== undefined ? `${flowVal}/${e.weight}` : String(e.weight);
    const bx = curveOffset !== 0 ? (x1 + 2 * mx + x2) / 4 : (x1 + x2) / 2;
    const by = curveOffset !== 0 ? (y1 + 2 * my + y2) / 4 : (y1 + y2) / 2;

    ctx.font = `700 ${Math.round(16 * scale)}px ui-monospace, Consolas, monospace`;
    const tw = ctx.measureText(badgeTxt).width;
    const bw = Math.round(tw + 14 * scale);
    const bh = Math.round(24 * scale);
    drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, Math.round(6 * scale));
    ctx.fillStyle = isPath ? palette.accent : palette.bg;
    ctx.fill();
    ctx.strokeStyle = isPath ? palette.accent : isAct ? palette.secondary : palette.border;
    ctx.lineWidth = Math.max(1.2, Math.round(1.5 * scale));
    ctx.stroke();

    ctx.fillStyle = isPath ? '#ffffff' : isAct ? palette.secondary : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeTxt, bx, by + 1);
    ctx.restore();
  }

  // Draw nodes
  const pulse = easeOutCubic(subProgress);
  for (const n of graph.nodes) {
    const cx = Math.round(fit.toX(n.x));
    const cy = Math.round(fit.toY(n.y));
    const isCur = step.currentNode === n.id;
    const isPath = pathNodes.has(n.id);
    const isVis = visitedSet.has(n.id);
    const isFront = frontierSet.has(n.id);
    const sccGroup = step.sccGroups?.[n.id];

    const labelStr = n.label || n.id;
    const isWide = labelStr.length > 3;
    const pillW = isWide ? Math.round(Math.max(baseRadius * 2.2, labelStr.length * 13 * scale + 22 * scale)) : baseRadius * 2;
    const pillH = baseRadius * 2;

    // Active pulse halo
    if (isCur || (finaleRatio >= 0 && isPath)) {
      const haloExpand = Math.round((6 + (isCur ? Math.sin(pulse * Math.PI) * 8 : finaleRatio * 6)) * scale);
      drawRoundedRect(
        ctx,
        cx - pillW / 2 - haloExpand,
        cy - pillH / 2 - haloExpand,
        pillW + haloExpand * 2,
        pillH + haloExpand * 2,
        Math.round((pillH / 2) + haloExpand),
      );
      ctx.strokeStyle = isPath ? palette.accent : palette.secondary;
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.stroke();
    }

    let fill = palette.headerBg;
    let stroke = palette.border;
    let txtColor = palette.text;

    if (sccGroup !== undefined) {
      fill = SCC_COLORS[sccGroup % SCC_COLORS.length];
      stroke = '#ffffff';
      txtColor = '#ffffff';
    } else if (isCur) {
      fill = palette.accent;
      stroke = palette.isLight ? palette.text : '#ffffff';
      txtColor = '#ffffff';
    } else if (isPath) {
      fill = palette.accent;
      stroke = palette.accentSoft;
      txtColor = '#ffffff';
    } else if (isFront) {
      fill = palette.secondaryBg;
      stroke = palette.secondary;
      txtColor = palette.text;
    } else if (isVis) {
      fill = palette.barSorted;
      stroke = palette.mutedText;
      txtColor = palette.isLight ? '#ffffff' : palette.text;
    }

    drawRoundedRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, Math.round(pillH / 2));
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(2, Math.round(2.6 * scale));
    ctx.stroke();

    ctx.font = `800 ${Math.round((isWide ? 17 : 21) * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = txtColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelStr.slice(0, 10), cx, cy + 1);

    // Source / Target mini crown tag
    if (sourceId === n.id || targetId === n.id) {
      const tag = sourceId === n.id ? 'SRC' : 'DST';
      ctx.font = `700 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.accentSoft;
      ctx.fillText(tag, cx, cy - pillH / 2 - Math.round(11 * scale));
    }

    // Distance / f-score badge below node
    const dVal = step.distances[n.id];
    if (dVal !== undefined) {
      const fVal = step.heuristicF?.[n.id];
      const dTxt =
        fVal !== undefined && Number.isFinite(fVal)
          ? `f=${Math.round(fVal * 10) / 10}`
          : Number.isFinite(dVal)
          ? `d=${Math.round(dVal * 10) / 10}`
          : '∞';
      ctx.font = `700 ${Math.round(15 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = Number.isFinite(dVal) ? palette.accentSoft : palette.mutedText;
      ctx.fillText(dTxt, cx, cy + pillH / 2 + Math.round(15 * scale));
    }
  }

  // Bottom / Side Panel: Animated Progressive Table OR Classic Structure Chips
  if (hasTableData) {
    drawAnimatedGraphBottomTable(ctx, infoRect, scale, isLandscape, palette, input);
    return;
  }

  // Info / Data-structure Panel
  drawStageCard(ctx, infoRect.x, infoRect.y, infoRect.w, infoRect.h, scale, palette);
  const ip = Math.round(22 * scale);

  ctx.font = `800 ${Math.round(22 * scale)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = palette.accentSoft;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(step.action.slice(0, isLandscape ? 32 : 52), infoRect.x + ip, infoRect.y + ip);

  ctx.font = `600 ${Math.round(17 * scale)}px ui-monospace, Consolas, monospace`;
  ctx.fillStyle = palette.mutedText;
  ctx.fillText(step.structureLabel.slice(0, 42), infoRect.x + ip, infoRect.y + ip + Math.round(34 * scale));

  // Structure items chips (PQ / Queue / Stack)
  let cxChip = infoRect.x + ip;
  let cyChip = infoRect.y + ip + Math.round(68 * scale);
  const chipH = Math.round(32 * scale);
  ctx.font = `700 ${Math.round(16 * scale)}px ui-monospace, Consolas, monospace`;

  const items = step.structureItems.length > 0 ? step.structureItems.slice(0, 14) : ['(vide)'];
  for (const it of items) {
    const lbl = it.slice(0, 18);
    const tw = ctx.measureText(lbl).width;
    const bw = Math.round(tw + 20 * scale);
    if (cxChip + bw > infoRect.x + infoRect.w - ip) {
      cxChip = infoRect.x + ip;
      cyChip += chipH + Math.round(10 * scale);
    }
    if (cyChip + chipH > infoRect.y + infoRect.h - ip) break;
    drawRoundedRect(ctx, cxChip, cyChip, bw, chipH, Math.round(8 * scale));
    ctx.fillStyle = palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = Math.max(1, Math.round(1.4 * scale));
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, cxChip + Math.round(10 * scale), cyChip + chipH / 2 + 1);
    cxChip += bw + Math.round(10 * scale);
  }
}

// ── 2. 2D GRID PATHFINDING + TURN PENALTY RENDERER ───────────────────────────

export interface NormalizedGridVideoStep {
  currentKey: string;
  visitedKeys: string[];
  backwardVisitedKeys?: string[];
  meetingKey?: string;
  frontierKeys: string[];
  pathKeys: string[];
  jumpPointKeys?: string[];
  turnCells?: string[];
  action: string;
  detail?: string;
}

export interface GridVideoRenderInput {
  grid: ExtGridCellType[][];
  start: GridCoord;
  goal: GridCoord;
  step: NormalizedGridVideoStep;
  stepIdx: number;
  totalSteps: number;
  subProgress: number;
  finaleRatio: number;
  options: BaseVideoExportOptions;
}

export function drawGridVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: GridVideoRenderInput,
): void {
  const { grid, start, goal, step, stepIdx, totalSteps, subProgress, finaleRatio, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `EXPLORÉES: ${step.visitedKeys.length}` },
      { lbl: `FRONT: ${step.frontierKeys.length}`, accent: true },
      { lbl: step.pathKeys.length > 0 ? `CHEMIN: ${step.pathKeys.length}` : 'EXPLORATION', primary: true },
    ],
    footerText: step.detail || step.action,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH } = shell;
  drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (rows === 0 || cols === 0) return;

  const pad = Math.round(28 * scale);
  const availW = contentW - pad * 2;
  const availH = contentH - pad * 2;
  const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
  const gridW = cellSize * cols;
  const gridH = cellSize * rows;
  const ox = Math.round(contentX + (contentW - gridW) / 2);
  const oy = Math.round(contentY + (contentH - gridH) / 2);

  const visitedSet = new Set(step.visitedKeys);
  const bwdVisitedSet = new Set(step.backwardVisitedKeys ?? []);
  const frontierSet = new Set(step.frontierKeys);
  const pathSet = new Set(step.pathKeys);
  const jpSet = new Set(step.jumpPointKeys ?? []);
  const turnSet = new Set(step.turnCells ?? []);
  const startKey = `${start.r},${start.c}`;
  const goalKey = `${goal.r},${goal.c}`;
  const cellGap = Math.max(1, Math.round(cellSize * 0.08));
  const inner = Math.max(4, cellSize - cellGap);

  const finaleLimit = finaleRatio >= 0 ? Math.floor(finaleRatio * step.pathKeys.length) : step.pathKeys.length;
  const litPathKeys = new Set(step.pathKeys.slice(0, Math.max(0, finaleLimit)));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = `${r},${c}`;
      const cell = grid[r][c];
      const cx = ox + c * cellSize;
      const cy = oy + r * cellSize;

      let fill = palette.isLight ? '#e2e8f0' : '#161f30';
      let stroke = palette.border;
      let glyph = '';
      let glyphColor = palette.text;

      if (cell === 1) {
        fill = palette.isLight ? '#1e293b' : '#05070c';
        stroke = palette.isLight ? '#0f172a' : '#1e293b';
      } else if (cell === 2) {
        fill = palette.isLight ? '#fde68a' : '#452b10';
        glyph = '5';
        glyphColor = palette.isLight ? '#92400e' : '#fcd34d';
      } else if (cell >= 3 && cell <= 6) {
        fill = palette.headerBg;
        glyph = cell === 3 ? '→' : cell === 4 ? '←' : cell === 5 ? '↓' : '↑';
        glyphColor = palette.secondary;
      } else if (cell === 7 || cell === 8) {
        fill = palette.secondaryBg;
        stroke = palette.secondary;
        glyph = cell === 7 ? 'P1' : 'P2';
        glyphColor = palette.secondary;
      }

      if (cell !== 1) {
        if (visitedSet.has(k)) {
          fill = palette.accentBg;
        }
        if (bwdVisitedSet.has(k)) {
          fill = palette.secondaryBg;
          stroke = palette.secondary;
        }
        if (step.meetingKey && k === step.meetingKey) {
          fill = palette.barHeld;
          stroke = '#ffffff';
          glyph = '✦';
          glyphColor = '#ffffff';
        }
        if (frontierSet.has(k)) {
          fill = palette.secondaryBg;
          stroke = palette.secondary;
        }
        if (jpSet.has(k)) {
          fill = palette.barHeld;
          glyph = '◆';
          glyphColor = '#ffffff';
        }
        if (pathSet.has(k) && (finaleRatio < 0 || litPathKeys.has(k))) {
          fill = palette.accent;
          stroke = palette.isLight ? palette.text : '#ffffff';
          glyphColor = '#ffffff';
        }
        if (turnSet.has(k)) {
          fill = palette.barHeld;
          stroke = '#ffffff';
          glyph = '↰';
          glyphColor = '#ffffff';
        }
        if (k === step.currentKey) {
          fill = palette.barCompare;
          stroke = palette.accent;
        }
        if (k === startKey) {
          fill = palette.secondary;
          stroke = '#ffffff';
          glyph = 'S';
          glyphColor = '#ffffff';
        }
        if (k === goalKey) {
          fill = palette.accent;
          stroke = '#ffffff';
          glyph = 'G';
          glyphColor = '#ffffff';
        }
      }

      drawRoundedRect(ctx, cx, cy, inner, inner, Math.max(2, Math.round(inner * 0.16)));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1, Math.round(scale));
      ctx.stroke();

      if (glyph && inner >= 14) {
        ctx.font = `800 ${Math.round(inner * 0.48)}px ui-monospace, Consolas, monospace`;
        ctx.fillStyle = glyphColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, cx + inner / 2, cy + inner / 2 + 1);
      }
    }
  }

  // Smooth connected path polyline overlay
  if (step.pathKeys.length >= 2) {
    const drawCount = finaleRatio >= 0 ? Math.max(2, Math.floor(finaleRatio * step.pathKeys.length)) : step.pathKeys.length;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < Math.min(drawCount, step.pathKeys.length); i++) {
      const [rs, cs] = step.pathKeys[i].split(',').map(Number);
      const px = ox + cs * cellSize + inner / 2;
      const py = oy + rs * cellSize + inner / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = palette.isLight ? '#0f172a' : '#ffffff';
    ctx.lineWidth = Math.max(2.5, Math.round(inner * 0.18));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

// ── 3. BST / AVL TREES & BINARY HEAP RENDERER ────────────────────────────────

export type TreeHeapVideoInput =
  | {
      kind: 'tree';
      mode: 'bst' | 'avl';
      step: TreeTraceStep;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'heap';
      mode: 'min' | 'max';
      step: HeapTraceStep;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    };

export function drawTreeHeapVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: TreeHeapVideoInput,
): void {
  const { stepIdx, totalSteps, subProgress, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  if (input.kind === 'tree') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `HAUTEUR: ${st.height}` },
        { lbl: st.isBalanced ? 'ÉQUILIBRÉ (|bf|≤1)' : 'DÉSÉQUILIBRÉ !', accent: !st.isBalanced },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    const gap = Math.round(20 * scale);
    const bottomH = Math.round(118 * scale);
    const treeH = Math.max(200, contentH - bottomH - gap);

    drawStageCard(ctx, contentX, contentY, contentW, treeH, scale, palette);

    const fit = fitWorldBox(
      st.nodes.map((n) => n.x),
      st.nodes.map((n) => n.y),
      contentX,
      contentY,
      contentW,
      treeH,
      Math.round(70 * scale),
    );
    const hiSet = new Set(st.highlightVals);
    const rad = Math.round(Math.max(20, Math.min(34, 28 * scale)));

    // Edges
    ctx.strokeStyle = palette.barIdleBorder;
    ctx.lineWidth = Math.max(2, Math.round(3 * scale));
    for (const n of st.nodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.stroke();
      }
    }

    // Nodes
    for (const n of st.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const isHi = hiSet.has(n.val);
      const badBf = Math.abs(n.bf) > 1;

      if (isHi) {
        ctx.beginPath();
        ctx.arc(cx, cy, rad + Math.round(7 * scale), 0, Math.PI * 2);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = Math.max(2, Math.round(3 * scale));
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = isHi ? palette.accent : badBf ? palette.barHeld : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isHi ? '#ffffff' : badBf ? palette.accentSoft : palette.border;
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(21 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isHi || badBf ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n.val), cx, cy + 1);

      // BF badge
      ctx.font = `700 ${Math.round(14 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = badBf ? palette.accentSoft : palette.mutedText;
      ctx.fillText(`bf=${n.bf > 0 ? `+${n.bf}` : n.bf}`, cx, cy + rad + Math.round(15 * scale));
    }

    // Traversal summary strip
    const botY = contentY + treeH + gap;
    drawStageCard(ctx, contentX, botY, contentW, bottomH, scale, palette);
    ctx.font = `700 ${Math.round(18 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accentSoft;
    ctx.fillText(
      `INFIXE (trié) : [${st.inorder.slice(0, 16).join(', ')}]`,
      contentX + Math.round(24 * scale),
      botY + Math.round(36 * scale),
    );
    ctx.fillStyle = palette.mutedText;
    ctx.fillText(
      `BFS (niveaux) : [${st.levelorder.slice(0, 16).join(', ')}]`,
      contentX + Math.round(24 * scale),
      botY + Math.round(78 * scale),
    );
    return;
  }

  // HEAP RENDERER (Tree + Flat Indexed Array)
  const st = input.step;
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `TAILLE: ${st.heap.length}` },
      { lbl: input.mode === 'min' ? 'MIN-HEAP' : 'MAX-HEAP', accent: true },
      { lbl: st.action.toUpperCase(), primary: true },
    ],
    footerText: st.detail,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH } = shell;
  const gap = Math.round(20 * scale);
  const arrH = Math.round(134 * scale);
  const treeH = Math.max(200, contentH - arrH - gap);

  drawStageCard(ctx, contentX, contentY, contentW, treeH, scale, palette);

  const fit = fitWorldBox(
    st.nodes.map((n) => n.x),
    st.nodes.map((n) => n.y),
    contentX,
    contentY,
    contentW,
    treeH,
    Math.round(68 * scale),
  );
  const hiSet = new Set(st.highlightIndices);
  const rad = Math.round(Math.max(20, Math.min(34, 27 * scale)));

  ctx.strokeStyle = palette.barIdleBorder;
  ctx.lineWidth = Math.max(2, Math.round(3 * scale));
  for (const n of st.nodes) {
    if (n.parentX !== undefined && n.parentY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
      ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
      ctx.stroke();
    }
  }

  for (const n of st.nodes) {
    const cx = Math.round(fit.toX(n.x));
    const cy = Math.round(fit.toY(n.y));
    const isHi = hiSet.has(n.index);

    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = isHi ? palette.accent : n.index === 0 ? palette.secondaryBg : palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = isHi ? '#ffffff' : n.index === 0 ? palette.secondary : palette.border;
    ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
    ctx.stroke();

    ctx.font = `800 ${Math.round(20 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = isHi ? '#ffffff' : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n.val), cx, cy + 1);

    ctx.font = `600 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = palette.mutedText;
    ctx.fillText(`[${n.index}]`, cx, cy + rad + Math.round(14 * scale));
  }

  // Flat Heap Array Bar
  const arrY = contentY + treeH + gap;
  drawStageCard(ctx, contentX, arrY, contentW, arrH, scale, palette);

  const count = Math.max(1, st.heap.length);
  const padX = Math.round(24 * scale);
  const slotW = Math.min(Math.round(78 * scale), Math.floor((contentW - padX * 2) / count));
  const totalRowW = slotW * st.heap.length;
  const startX = Math.round(contentX + (contentW - totalRowW) / 2);
  const boxH = Math.round(54 * scale);
  const boxY = arrY + Math.round(30 * scale);

  for (let i = 0; i < st.heap.length; i++) {
    const isHi = hiSet.has(i);
    const bx = startX + i * slotW + Math.round(3 * scale);
    const bw = Math.max(14, slotW - Math.round(6 * scale));
    drawRoundedRect(ctx, bx, boxY, bw, boxH, Math.round(8 * scale));
    ctx.fillStyle = isHi ? palette.accent : palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = isHi ? '#ffffff' : palette.border;
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();

    ctx.font = `800 ${Math.round(Math.min(20 * scale, bw * 0.45))}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = isHi ? '#ffffff' : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(st.heap[i]), bx + bw / 2, boxY + boxH / 2 + 1);

    ctx.font = `600 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = isHi ? palette.accentSoft : palette.mutedText;
    ctx.fillText(String(i), bx + bw / 2, boxY + boxH + Math.round(16 * scale));
  }
}

// ── 4. TRIE, UNION-FIND (DSU) & HASH TABLE RENDERER ──────────────────────────

export type DataStructureVideoInput =
  | {
      kind: 'trie';
      state: TrieVisualState;
      activeWord: string;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'dsu';
      step: DsuStep;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'hash';
      state: HashTableState;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    };

export function drawDataStructureVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: DataStructureVideoInput,
): void {
  const { stepIdx, totalSteps, subProgress, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  if (input.kind === 'trie') {
    const st = input.state;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `MOTS: ${st.words.length}` },
        { lbl: `NŒUDS: ${st.nodeCount}`, accent: true },
        { lbl: input.activeWord ? `MOT: ${input.activeWord.toUpperCase()}` : `PRÉFIXE: "${st.queryPrefix}"`, primary: true },
      ],
      footerText:
        st.matches.length > 0
          ? `Correspondances (${st.matches.length}) : ${st.matches.slice(0, 8).join(', ')}`
          : `Arbre préfixe — ${st.nodeCount} nœuds actifs.`,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      st.nodes.map((n) => n.x),
      st.nodes.map((n) => n.y),
      contentX,
      contentY,
      contentW,
      contentH,
      Math.round(64 * scale),
    );
    const rad = Math.round(Math.max(16, Math.min(28, 23 * scale)));

    for (const n of st.nodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.strokeStyle = n.highlighted ? palette.accent : palette.barIdleBorder;
        ctx.lineWidth = Math.max(1.8, Math.round((n.highlighted ? 3.5 : 2) * scale));
        ctx.stroke();
      }
    }

    for (const n of st.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = n.highlighted ? palette.accent : n.isEnd ? palette.secondaryBg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = n.highlighted ? '#ffffff' : n.isEnd ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(2, Math.round(2.4 * scale));
      ctx.stroke();

      if (n.isEnd) {
        ctx.beginPath();
        ctx.arc(cx, cy, rad + Math.round(5 * scale), 0, Math.PI * 2);
        ctx.strokeStyle = n.highlighted ? palette.accentSoft : palette.secondary;
        ctx.lineWidth = Math.max(1.4, Math.round(1.6 * scale));
        ctx.stroke();
      }

      ctx.font = `800 ${Math.round(19 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = n.highlighted ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.char.toUpperCase(), cx, cy + 1);
    }
    return;
  }

  if (input.kind === 'dsu') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `COMPOSANTES: ${st.components}` },
        { lbl: `COMPRESSIONS: ${st.compressedCount}`, accent: true },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    const gap = Math.round(20 * scale);
    const arrH = Math.round(124 * scale);
    const forestH = Math.max(200, contentH - arrH - gap);

    drawStageCard(ctx, contentX, contentY, contentW, forestH, scale, palette);

    const fit = fitWorldBox(
      st.nodes.map((n) => n.x),
      st.nodes.map((n) => n.y),
      contentX,
      contentY,
      contentW,
      forestH,
      Math.round(68 * scale),
    );
    const rad = Math.round(Math.max(20, Math.min(32, 26 * scale)));

    for (const n of st.nodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.strokeStyle = n.highlighted ? palette.accent : palette.barIdleBorder;
        ctx.lineWidth = Math.max(2, Math.round((n.highlighted ? 3.8 : 2.4) * scale));
        ctx.stroke();
      }
    }

    for (const n of st.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const isRoot = n.parent === n.id;

      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = n.highlighted ? palette.accent : isRoot ? palette.secondaryBg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = n.highlighted ? '#ffffff' : isRoot ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(20 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = n.highlighted ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n.id), cx, cy + 1);

      if (isRoot) {
        ctx.font = `700 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
        ctx.fillStyle = palette.secondary;
        ctx.fillText(`r=${n.rank} sz=${n.size}`, cx, cy - rad - Math.round(13 * scale));
      }
    }

    // parent[] array
    const arrY = contentY + forestH + gap;
    drawStageCard(ctx, contentX, arrY, contentW, arrH, scale, palette);
    const hiSet = new Set(st.highlightIds);
    const count = Math.max(1, st.parent.length);
    const slotW = Math.min(Math.round(74 * scale), Math.floor((contentW - Math.round(44 * scale)) / count));
    const startX = Math.round(contentX + (contentW - slotW * count) / 2);
    const boxY = arrY + Math.round(26 * scale);
    const boxH = Math.round(50 * scale);

    for (let i = 0; i < st.parent.length; i++) {
      const isHi = hiSet.has(i);
      const bx = startX + i * slotW + Math.round(3 * scale);
      const bw = Math.max(14, slotW - Math.round(6 * scale));
      drawRoundedRect(ctx, bx, boxY, bw, boxH, Math.round(7 * scale));
      ctx.fillStyle = isHi ? palette.accent : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isHi ? '#ffffff' : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(18 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isHi ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(st.parent[i]), bx + bw / 2, boxY + boxH / 2 + 1);

      ctx.font = `600 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.mutedText;
      ctx.fillText(`p[${i}]`, bx + bw / 2, boxY + boxH + Math.round(16 * scale));
    }
    return;
  }

  // HASH TABLE RENDERER
  const st = input.state;
  const lastLog = st.logs[st.logs.length - 1];
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `CLÉ ${st.logs.length}/${Math.max(1, totalSteps)}` },
      { lbl: `α = ${st.loadFactor.toFixed(2)}` },
      { lbl: `COLLISIONS: ${st.totalCollisions}`, accent: true },
      { lbl: lastLog ? `KEY ${lastLog.key} → [${lastLog.placedSlot ?? '✗'}]` : 'TABLE VIDE', primary: true },
    ],
    footerText: lastLog ? `h₁(${lastLog.key}) = ${lastLog.h1} · ${lastLog.status}` : 'Table de hachage initialisée.',
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH } = shell;
  drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

  const m = st.tableSize;
  const pad = Math.round(28 * scale);
  const probesSet = new Set(lastLog?.probes ?? []);
  const placed = lastLog?.placedSlot ?? -1;

  if (st.mode === 'chaining') {
    const rowH = Math.min(Math.round(52 * scale), Math.floor((contentH - pad * 2) / Math.max(1, m)));
    const idxW = Math.round(78 * scale);
    const startY = Math.round(contentY + (contentH - rowH * m) / 2);

    for (let i = 0; i < m; i++) {
      const y = startY + i * rowH;
      const isPlaced = i === placed;
      drawRoundedRect(ctx, contentX + pad, y + 3, idxW, rowH - 6, Math.round(8 * scale));
      ctx.fillStyle = isPlaced ? palette.accent : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isPlaced ? '#ffffff' : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(Math.min(20 * scale, rowH * 0.48))}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isPlaced ? '#ffffff' : palette.mutedText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`[${i}]`, contentX + pad + idxW / 2, y + rowH / 2);

      const bucket = st.chainingBuckets[i] ?? [];
      let cx = contentX + pad + idxW + Math.round(24 * scale);
      const itemW = Math.round(84 * scale);
      for (let j = 0; j < bucket.length; j++) {
        // Link arrow
        ctx.beginPath();
        ctx.moveTo(cx - Math.round(18 * scale), y + rowH / 2);
        ctx.lineTo(cx - Math.round(4 * scale), y + rowH / 2);
        ctx.strokeStyle = palette.mutedText;
        ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
        ctx.stroke();

        const isLatest = isPlaced && j === bucket.length - 1;
        drawRoundedRect(ctx, cx, y + 4, itemW, rowH - 8, Math.round(8 * scale));
        ctx.fillStyle = isLatest ? palette.accent : palette.secondaryBg;
        ctx.fill();
        ctx.strokeStyle = isLatest ? '#ffffff' : palette.secondary;
        ctx.stroke();

        ctx.fillStyle = isLatest ? '#ffffff' : palette.text;
        ctx.fillText(String(bucket[j]), cx + itemW / 2, y + rowH / 2);
        cx += itemW + Math.round(22 * scale);
        if (cx + itemW > contentX + contentW - pad) break;
      }
    }
  } else {
    // Open addressing grid of slots
    const cols = Math.min(m, contentW > contentH ? 6 : 4);
    const rows = Math.ceil(m / cols);
    const cellW = Math.floor((contentW - pad * 2 - (cols - 1) * Math.round(14 * scale)) / cols);
    const cellH = Math.min(Math.round(120 * scale), Math.floor((contentH - pad * 2 - (rows - 1) * Math.round(14 * scale)) / rows));
    const gridW = cols * cellW + (cols - 1) * Math.round(14 * scale);
    const gridH = rows * cellH + (rows - 1) * Math.round(14 * scale);
    const ox = Math.round(contentX + (contentW - gridW) / 2);
    const oy = Math.round(contentY + (contentH - gridH) / 2);

    for (let i = 0; i < m; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = ox + c * (cellW + Math.round(14 * scale));
      const y = oy + r * (cellH + Math.round(14 * scale));
      const val = st.openSlots[i];
      const isPlaced = i === placed;
      const isProbed = probesSet.has(i) && !isPlaced;

      drawRoundedRect(ctx, x, y, cellW, cellH, Math.round(12 * scale));
      ctx.fillStyle = isPlaced
        ? palette.accent
        : isProbed
        ? palette.barHeld
        : val !== null
        ? palette.secondaryBg
        : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isPlaced || isProbed ? '#ffffff' : val !== null ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
      ctx.stroke();

      ctx.font = `700 ${Math.round(15 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isPlaced || isProbed ? '#ffffff' : palette.mutedText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`[${i}]`, x + Math.round(10 * scale), y + Math.round(8 * scale));

      ctx.font = `800 ${Math.round(26 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isPlaced || isProbed ? '#ffffff' : val !== null ? palette.text : palette.mutedText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(val !== null ? String(val) : '∅', x + cellW / 2, y + cellH / 2 + Math.round(6 * scale));
    }
  }
}

// ── 5. STRINGS (KMP / RABIN-KARP), DP MATRICES & CONVEX HULL RENDERER ────────

export type StringsDpGeomVideoInput =
  | {
      kind: 'kmp';
      result: KmpResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'rabin_karp';
      result: RabinKarpResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'dp_matrix';
      rowLabels: string[];
      colLabels: string[];
      matrix: number[][];
      arrows?: string[][];
      pathCells: Array<[number, number]>;
      summaryLine: string;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'hull';
      points: Point2D[];
      result: ConvexHullResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    };

export function drawStringsDpGeomVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: StringsDpGeomVideoInput,
): void {
  const { stepIdx, totalSteps, subProgress, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  if (input.kind === 'kmp') {
    const res = input.result;
    const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `OCCURRENCES: ${res.matches.length}` },
        { lbl: `COMP: ${res.comparisons}`, accent: true },
        { lbl: st?.foundAt !== undefined ? `TROUVÉ @ ${st.foundAt}` : st?.matched ? 'MATCH ✓' : 'SAUT π', primary: true },
      ],
      footerText: st?.action ?? 'Recherche KMP',
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const chars = res.text.split('');
    const patChars = res.pattern.split('');
    const n = Math.max(1, chars.length);
    const pad = Math.round(28 * scale);
    const cellW = Math.min(Math.round(54 * scale), Math.floor((contentW - pad * 2) / n));
    const cellH = Math.round(cellW * 1.15);
    const ox = Math.round(contentX + (contentW - cellW * n) / 2);
    const textY = contentY + Math.round(contentH * 0.24);
    const patY = textY + cellH + Math.round(26 * scale);
    const alignStart = st ? Math.max(0, st.textIdx - st.patIdx) : 0;

    // Draw Text row
    for (let i = 0; i < chars.length; i++) {
      const isCur = st && i === st.textIdx;
      const inFound = st?.foundAt !== undefined && i >= st.foundAt && i < st.foundAt + patChars.length;
      const x = ox + i * cellW;
      drawRoundedRect(ctx, x + 2, textY, cellW - 4, cellH, Math.round(7 * scale));
      ctx.fillStyle = inFound ? palette.accent : isCur ? (st.matched ? palette.secondary : palette.barHeld) : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isCur || inFound ? '#ffffff' : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(Math.min(24 * scale, cellW * 0.55))}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isCur || inFound ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chars[i], x + cellW / 2, textY + cellH / 2 + 1);

      ctx.font = `600 ${Math.round(Math.min(13 * scale, cellW * 0.32))}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.mutedText;
      ctx.fillText(String(i), x + cellW / 2, textY - Math.round(14 * scale));
    }

    // Draw aligned Pattern row
    for (let j = 0; j < patChars.length; j++) {
      const col = alignStart + j;
      if (col >= n) break;
      const isCur = st && j === st.patIdx;
      const isMatchedPrefix = st && j < st.patIdx;
      const x = ox + col * cellW;
      drawRoundedRect(ctx, x + 2, patY, cellW - 4, cellH, Math.round(7 * scale));
      ctx.fillStyle = isCur ? palette.accent : isMatchedPrefix ? palette.secondaryBg : palette.bg;
      ctx.fill();
      ctx.strokeStyle = isCur ? '#ffffff' : isMatchedPrefix ? palette.secondary : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(Math.min(24 * scale, cellW * 0.55))}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isCur ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(patChars[j], x + cellW / 2, patY + cellH / 2 + 1);
    }

    // LPS π table at bottom of stage card
    const lpsY = patY + cellH + Math.round(68 * scale);
    const lpsW = Math.min(Math.round(64 * scale), Math.floor((contentW - pad * 2) / Math.max(1, res.lps.length)));
    const lpsOx = Math.round(contentX + (contentW - lpsW * res.lps.length) / 2);
    ctx.font = `700 ${Math.round(18 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = palette.accentSoft;
    ctx.textAlign = 'center';
    ctx.fillText('TABLE DES PRÉFIXES π (LPS)', contentX + contentW / 2, lpsY - Math.round(22 * scale));

    for (let j = 0; j < res.lps.length; j++) {
      const x = lpsOx + j * lpsW;
      drawRoundedRect(ctx, x + 2, lpsY, lpsW - 4, Math.round(52 * scale), Math.round(7 * scale));
      ctx.fillStyle = st && j === st.patIdx ? palette.accentBg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = st && j === st.patIdx ? palette.accent : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(20 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.text;
      ctx.fillText(String(res.lps[j]), x + lpsW / 2, lpsY + Math.round(26 * scale));
      ctx.font = `600 ${Math.round(14 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.mutedText;
      ctx.fillText(patChars[j], x + lpsW / 2, lpsY + Math.round(68 * scale));
    }
    return;
  }

  if (input.kind === 'rabin_karp') {
    const res = input.result;
    const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `FENÊTRE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `H(P)=${res.patternHash}` },
        { lbl: `H(W)=${st?.windowHash ?? 0}`, accent: true },
        {
          lbl: st?.verifiedMatch ? 'MATCH VÉRIFIÉ ✓' : st?.spuriousHit ? 'FAUSSE ALERTE !' : 'HASH ≠',
          primary: true,
        },
      ],
      footerText: `Fenêtre "${st?.windowText ?? ''}" @ [${st?.windowStart ?? 0}] · mod ${res.mod} · base ${res.base}`,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const chars = res.text.split('');
    const m = res.pattern.length;
    const n = Math.max(1, chars.length);
    const pad = Math.round(28 * scale);
    const cellW = Math.min(Math.round(54 * scale), Math.floor((contentW - pad * 2) / n));
    const cellH = Math.round(cellW * 1.15);
    const ox = Math.round(contentX + (contentW - cellW * n) / 2);
    const textY = contentY + Math.round(contentH * 0.34);

    if (st) {
      const wx = ox + st.windowStart * cellW - Math.round(4 * scale);
      const ww = m * cellW + Math.round(8 * scale);
      drawRoundedRect(ctx, wx, textY - Math.round(8 * scale), ww, cellH + Math.round(16 * scale), Math.round(12 * scale));
      ctx.fillStyle = st.verifiedMatch ? palette.accentBg : palette.secondaryBg;
      ctx.fill();
      ctx.strokeStyle = st.verifiedMatch ? palette.accent : st.spuriousHit ? palette.barHeld : palette.secondary;
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.stroke();
    }

    for (let i = 0; i < chars.length; i++) {
      const inWin = st && i >= st.windowStart && i < st.windowStart + m;
      const x = ox + i * cellW;
      drawRoundedRect(ctx, x + 2, textY, cellW - 4, cellH, Math.round(7 * scale));
      ctx.fillStyle = inWin ? (st.verifiedMatch ? palette.accent : palette.headerBg) : palette.bg;
      ctx.fill();
      ctx.strokeStyle = inWin ? '#ffffff' : palette.border;
      ctx.lineWidth = Math.max(1.2, Math.round(1.5 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(Math.min(24 * scale, cellW * 0.55))}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = inWin && st.verifiedMatch ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chars[i], x + cellW / 2, textY + cellH / 2 + 1);
    }

    // Rolling Hash Comparison Card
    const cardY = textY + cellH + Math.round(64 * scale);
    ctx.font = `800 ${Math.round(30 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = st?.hashEqual ? palette.accentSoft : palette.text;
    ctx.textAlign = 'center';
    ctx.fillText(
      `H("${st?.windowText ?? ''}") = ${st?.windowHash ?? 0}   ${st?.hashEqual ? '==' : '≠'}   H("${res.pattern}") = ${res.patternHash}`,
      contentX + contentW / 2,
      cardY,
    );
    return;
  }

  if (input.kind === 'dp_matrix') {
    const { rowLabels, colLabels, matrix, arrows, pathCells, summaryLine } = input;
    const rows = matrix.length;
    const cols = matrix[0]?.length ?? 0;
    const totalCells = rows * cols;
    const revealCells = Math.min(totalCells, Math.max(1, Math.round(((stepIdx + 1) / Math.max(1, totalSteps)) * (totalCells + pathCells.length))));
    const backtrackCount = Math.max(0, revealCells - totalCells);

    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `GRILLE ${rows}×${cols}` },
        { lbl: backtrackCount > 0 ? 'BACKTRACKING OPTIMAL' : 'REMPLISSAGE DP', primary: true },
      ],
      footerText: summaryLine,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const pad = Math.round(28 * scale);
    const cellW = Math.min(Math.round(72 * scale), Math.floor((contentW - pad * 2) / (cols + 1)));
    const cellH = Math.min(Math.round(64 * scale), Math.floor((contentH - pad * 2) / (rows + 1)));
    const gridW = cellW * (cols + 1);
    const gridH = cellH * (rows + 1);
    const ox = Math.round(contentX + (contentW - gridW) / 2);
    const oy = Math.round(contentY + (contentH - gridH) / 2);

    const activePathSet = new Set(
      pathCells.slice(0, Math.min(pathCells.length, backtrackCount)).map(([r, c]) => `${r},${c}`),
    );

    // Column headers
    ctx.font = `700 ${Math.round(Math.min(18 * scale, cellW * 0.42))}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = palette.accentSoft;
      ctx.fillText((colLabels[c] ?? String(c)).slice(0, 5), ox + (c + 1) * cellW + cellW / 2, oy + cellH / 2);
    }

    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = palette.accentSoft;
      ctx.fillText((rowLabels[r] ?? String(r)).slice(0, 6), ox + cellW / 2, oy + (r + 1) * cellH + cellH / 2);

      for (let c = 0; c < cols; c++) {
        const flatIdx = r * cols + c;
        const isRevealed = flatIdx < revealCells;
        const isCur = flatIdx === revealCells - 1 && backtrackCount === 0;
        const isPath = activePathSet.has(`${r},${c}`);
        const x = ox + (c + 1) * cellW + 2;
        const y = oy + (r + 1) * cellH + 2;

        drawRoundedRect(ctx, x, y, cellW - 4, cellH - 4, Math.round(6 * scale));
        ctx.fillStyle = isPath
          ? palette.accent
          : isCur
          ? palette.secondary
          : isRevealed
          ? palette.headerBg
          : palette.bg;
        ctx.fill();
        ctx.strokeStyle = isPath || isCur ? '#ffffff' : palette.border;
        ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
        ctx.stroke();

        if (isRevealed) {
          const arr = arrows?.[r]?.[c] ?? '';
          ctx.font = `800 ${Math.round(Math.min(20 * scale, cellH * 0.44))}px ui-monospace, Consolas, monospace`;
          ctx.fillStyle = isPath || isCur ? '#ffffff' : palette.text;
          ctx.fillText(`${arr}${matrix[r][c]}`, x + (cellW - 4) / 2, y + (cellH - 4) / 2 + 1);
        }
      }
    }
    return;
  }

  // CONVEX HULL RENDERER
  const res = input.result;
  const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `SOMMETS: ${st?.hull.length ?? 0}` },
      { lbl: `PÉRIM: ${res.perimeter}`, accent: true },
      { lbl: (st?.action ?? 'HULL').toUpperCase().slice(0, 22), primary: true },
    ],
    footerText: st?.detail ?? '',
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH } = shell;
  drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

  const fit = fitWorldBox(
    input.points.map((p) => p.x),
    input.points.map((p) => p.y),
    contentX,
    contentY,
    contentW,
    contentH,
    Math.round(68 * scale),
  );

  // Hull polygon / chain
  if (st && st.hull.length >= 2) {
    ctx.save();
    ctx.beginPath();
    st.hull.forEach((p, idx) => {
      const px = fit.toX(p.x);
      const py = fit.toY(p.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    if (stepIdx === totalSteps - 1) ctx.closePath();
    ctx.fillStyle = palette.accentBg;
    if (stepIdx === totalSteps - 1) ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(2.5, Math.round(4 * scale));
    ctx.stroke();
    ctx.restore();
  }

  const hullIds = new Set(st?.hull.map((p) => p.id) ?? []);
  for (const p of input.points) {
    const px = Math.round(fit.toX(p.x));
    const py = Math.round(fit.toY(p.y));
    const isTest = st?.testing?.id === p.id;
    const isRej = st?.rejected?.id === p.id;
    const isHull = hullIds.has(p.id);
    const r = Math.round((isTest || isRej ? 13 : isHull ? 11 : 8) * scale);

    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = isRej ? palette.barHeld : isTest ? palette.secondary : isHull ? palette.accent : palette.mutedText;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();

    ctx.font = `700 ${Math.round(15 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = palette.text;
    ctx.textAlign = 'center';
    ctx.fillText(p.id, px, py - r - Math.round(10 * scale));
  }
}

// ── 6. PLANNING, AI & SPATIAL GEOMETRY RENDERER (TAB 8) ──────────────────────

export type PlanningGeomVideoInput =
  | {
      kind: 'minimax';
      result: MinimaxResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'beam';
      result: BeamSearchResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'gantt';
      result: ResourceScheduleResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'closest_pair';
      result: ClosestPairResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    }
  | {
      kind: 'delaunay';
      result: DelaunayResult;
      voronoi?: VoronoiResult;
      stepIdx: number;
      totalSteps: number;
      subProgress: number;
      options: BaseVideoExportOptions;
    };

export function drawPlanningGeomVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: PlanningGeomVideoInput,
): void {
  const { stepIdx, totalSteps, subProgress, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  if (input.kind === 'minimax') {
    const res = input.result;
    const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `ÉVALUÉS: ${st.visitedNodeIds.length}/${res.nodes.length}` },
        { lbl: `ÉLAGUÉS: ${st.prunedNodeIds.length}`, accent: true },
        { lbl: st.phase.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      res.nodes.map((n) => n.x),
      res.nodes.map((n) => n.y),
      contentX,
      contentY,
      contentW,
      contentH,
      Math.round(74 * scale),
    );
    const nodeMap = new Map(res.nodes.map((n) => [n.id, n]));
    const prunedEdges = new Set(st.prunedEdgeIds);
    const prunedNodes = new Set(st.prunedNodeIds);
    const visitedNodes = new Set(st.visitedNodeIds);
    const pvSet = new Set(stepIdx === totalSteps - 1 ? res.principalVariation : []);

    // Edges
    for (const e of res.edges) {
      const u = nodeMap.get(e.from);
      const v = nodeMap.get(e.to);
      if (!u || !v) continue;
      const isPruned = prunedEdges.has(e.id);
      const isPv = pvSet.has(e.from) && pvSet.has(e.to);
      ctx.save();
      ctx.beginPath();
      if (isPruned) ctx.setLineDash([8 * scale, 6 * scale]);
      ctx.moveTo(fit.toX(u.x), fit.toY(u.y));
      ctx.lineTo(fit.toX(v.x), fit.toY(v.y));
      ctx.strokeStyle = isPv ? palette.accent : isPruned ? palette.barHeld : palette.barIdleBorder;
      ctx.lineWidth = Math.max(2, Math.round((isPv ? 4.5 : 2.4) * scale));
      ctx.stroke();
      ctx.restore();
    }

    // Nodes
    const bw = Math.round(76 * scale);
    const bh = Math.round(44 * scale);
    for (const n of res.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const isAct = st.activeNodeId === n.id;
      const isPruned = prunedNodes.has(n.id);
      const isPv = pvSet.has(n.id);
      const val = st.values[n.id];

      drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, Math.round(10 * scale));
      ctx.fillStyle = isAct || isPv ? palette.accent : isPruned ? palette.bg : visitedNodes.has(n.id) ? palette.secondaryBg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isAct || isPv ? '#ffffff' : isPruned ? palette.barHeld : visitedNodes.has(n.id) ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(1.8, Math.round(2.4 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(17 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isAct || isPv ? '#ffffff' : isPruned ? palette.mutedText : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const txt = isPruned ? '✂' : val !== undefined ? `${n.kind === 'LEAF' ? val : `${n.label}:${val}`}` : n.kind === 'LEAF' ? String(n.leafValue) : n.label;
      ctx.fillText(txt, cx, cy + 1);
    }
    return;
  }

  if (input.kind === 'beam') {
    const res = input.result;
    const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `NIVEAU ${st.layer}/4` },
        { lbl: `LARGEUR k=${res.beamWidth}` },
        { lbl: `ÉLAGUÉS: ${st.prunedIds.length}`, accent: true },
        { lbl: res.isOptimal ? `OPTIMAL (${res.foundCost})` : `TROUVÉ: ${res.foundCost ?? '—'}`, primary: true },
      ],
      footerText: st.detail,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      res.nodes.map((n) => n.x),
      res.nodes.map((n) => n.y),
      contentX,
      contentY,
      contentW,
      contentH,
      Math.round(74 * scale),
    );
    const nodeMap = new Map(res.nodes.map((n) => [n.id, n]));
    const retained = new Set(st.retainedIds);
    const pruned = new Set(st.prunedIds);
    const activeEdges = new Set(st.activeEdgeIds);
    const rad = Math.round(28 * scale);

    for (const e of res.edges) {
      const u = nodeMap.get(e.from);
      const v = nodeMap.get(e.to);
      if (!u || !v) continue;
      const isAct = activeEdges.has(e.id);
      ctx.beginPath();
      ctx.moveTo(fit.toX(u.x), fit.toY(u.y));
      ctx.lineTo(fit.toX(v.x), fit.toY(v.y));
      ctx.strokeStyle = isAct ? palette.accent : palette.barIdleBorder;
      ctx.lineWidth = Math.max(1.8, Math.round((isAct ? 3.8 : 2) * scale));
      ctx.stroke();
    }

    for (const n of res.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const isRet = retained.has(n.id);
      const isPr = pruned.has(n.id);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = isRet ? palette.accent : isPr ? palette.bg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isRet ? '#ffffff' : isPr ? palette.barHeld : palette.border;
      ctx.lineWidth = Math.max(2, Math.round(2.4 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(18 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = isRet ? '#ffffff' : isPr ? palette.mutedText : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.label, cx, cy + 1);

      ctx.font = `600 ${Math.round(13 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.accentSoft;
      ctx.fillText(`h=${n.h}`, cx, cy + rad + Math.round(14 * scale));
    }
    return;
  }

  if (input.kind === 'gantt') {
    const res = input.result;
    const shownCount = Math.min(res.tasks.length, stepIdx + 1);
    const curTask = res.tasks[Math.max(0, shownCount - 1)];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `TÂCHE ${shownCount}/${res.tasks.length}` },
        { lbl: `CPM: ${res.cpmMakespan}u` },
        { lbl: `RC (${res.machineCapacity}M): ${res.rcMakespan}u`, accent: true },
        { lbl: curTask ? `${curTask.id} [${curTask.rcStart}..${curTask.rcEnd}]` : 'PERT/CPM', primary: true },
      ],
      footerText: curTask
        ? `${curTask.id} (${curTask.name}) · Durée ${curTask.duration} · Marge ${curTask.totalFloat}${curTask.isCritical ? ' · CRITIQUE' : ''}`
        : 'Ordonnancement PERT/CPM',
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const pad = Math.round(32 * scale);
    const lanes = Math.max(1, res.machineCapacity);
    const makespan = Math.max(1, res.rcMakespan);
    const labelW = Math.round(115 * scale);
    const chartW = contentW - pad * 2 - labelW;
    const laneH = Math.min(Math.round(94 * scale), Math.floor((contentH - pad * 2 - Math.round(50 * scale)) / lanes));
    const startY = contentY + pad + Math.round(36 * scale);

    // Time ruler
    ctx.font = `600 ${Math.round(15 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = palette.mutedText;
    ctx.textAlign = 'center';
    for (let t = 0; t <= makespan; t += Math.max(1, Math.ceil(makespan / 12))) {
      const tx = contentX + pad + labelW + (t / makespan) * chartW;
      ctx.fillText(String(t), tx, contentY + pad + Math.round(10 * scale));
      ctx.beginPath();
      ctx.moveTo(tx, startY);
      ctx.lineTo(tx, startY + lanes * laneH);
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    for (let l = 0; l < lanes; l++) {
      const y = startY + l * laneH;
      ctx.font = `700 ${Math.round(18 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`M${l + 1}`, contentX + pad, y + laneH / 2);
    }

    for (let i = 0; i < shownCount; i++) {
      const t = res.tasks[i];
      const bx = contentX + pad + labelW + (t.rcStart / makespan) * chartW;
      const bw = Math.max(24, ((t.rcEnd - t.rcStart) / makespan) * chartW - 4);
      const by = startY + t.lane * laneH + Math.round(10 * scale);
      const bh = laneH - Math.round(20 * scale);

      drawRoundedRect(ctx, bx, by, bw, bh, Math.round(10 * scale));
      ctx.fillStyle = t.isCritical ? palette.accent : palette.secondary;
      ctx.fill();
      ctx.strokeStyle = i === shownCount - 1 ? '#ffffff' : palette.border;
      ctx.lineWidth = Math.max(1.5, Math.round((i === shownCount - 1 ? 3 : 1.5) * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(17 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${t.id} (${t.duration}u)`, bx + bw / 2, by + bh / 2);
    }
    return;
  }

  if (input.kind === 'closest_pair') {
    const res = input.result;
    const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `BEST δ: ${Number.isFinite(st.bestDist) ? st.bestDist.toFixed(1) : '∞'}`, accent: true },
        { lbl: st.phase.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });

    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      res.points.map((p) => p.x),
      res.points.map((p) => p.y),
      contentX,
      contentY,
      contentW,
      contentH,
      Math.round(68 * scale),
    );
    const ptMap = new Map(res.points.map((p) => [p.id, p]));

    // δ strip & median split line
    if (st.stripLeft !== null && st.stripRight !== null) {
      const lx = Math.max(contentX + 8, fit.toX(st.stripLeft));
      const rx = Math.min(contentX + contentW - 8, fit.toX(st.stripRight));
      ctx.fillStyle = palette.accentBg;
      ctx.fillRect(lx, contentY + 8, Math.max(2, rx - lx), contentH - 16);
    }
    if (st.splitX !== null) {
      const sx = fit.toX(st.splitX);
      ctx.save();
      ctx.setLineDash([8 * scale, 6 * scale]);
      ctx.beginPath();
      ctx.moveTo(sx, contentY + 12);
      ctx.lineTo(sx, contentY + contentH - 12);
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.stroke();
      ctx.restore();
    }

    // Best pair line
    if (st.bestPair) {
      const a = ptMap.get(st.bestPair[0]);
      const b = ptMap.get(st.bestPair[1]);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(a.x), fit.toY(a.y));
        ctx.lineTo(fit.toX(b.x), fit.toY(b.y));
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = Math.max(3, Math.round(4.5 * scale));
        ctx.stroke();
      }
    }

    // Testing pair line
    if (st.testingPair) {
      const a = ptMap.get(st.testingPair[0]);
      const b = ptMap.get(st.testingPair[1]);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(a.x), fit.toY(a.y));
        ctx.lineTo(fit.toX(b.x), fit.toY(b.y));
        ctx.strokeStyle = palette.secondary;
        ctx.lineWidth = Math.max(2, Math.round(3 * scale));
        ctx.stroke();
      }
    }

    const activeSet = new Set(st.activeIds);
    const bestSet = new Set(st.bestPair ?? []);
    for (const p of res.points) {
      const px = Math.round(fit.toX(p.x));
      const py = Math.round(fit.toY(p.y));
      const isBest = bestSet.has(p.id);
      const isAct = activeSet.has(p.id);
      const r = Math.round((isBest ? 12 : isAct ? 9 : 7) * scale);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = isBest ? palette.accent : isAct ? palette.secondary : palette.mutedText;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
      ctx.stroke();

      ctx.font = `700 ${Math.round(14 * scale)}px ui-monospace, Consolas, monospace`;
      ctx.fillStyle = palette.text;
      ctx.textAlign = 'center';
      ctx.fillText(p.id, px, py - r - Math.round(9 * scale));
    }
    return;
  }

  // DELAUNAY TRIANGULATION (BOWYER-WATSON)
  const res = input.result;
  const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `TRIANGLES: ${st.triangles.length}` },
      { lbl: res.emptyCircleInvariantOk ? 'CERCLE VIDE ✓' : 'VIOLATION', accent: true },
      { lbl: st.phase.toUpperCase().slice(0, 22), primary: true },
    ],
    footerText: st.detail,
    progress,
  });

  const { scale, contentX, contentY, contentW, contentH } = shell;
  drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

  const fit = fitWorldBox(
    res.points.map((p) => p.x),
    res.points.map((p) => p.y),
    contentX,
    contentY,
    contentW,
    contentH,
    Math.round(68 * scale),
  );

  // Clip inside stage card so huge circumcircles never overflow!
  ctx.save();
  drawRoundedRect(ctx, contentX + 4, contentY + 4, contentW - 8, contentH - 8, Math.round(18 * scale));
  ctx.clip();

  for (const t of st.triangles) {
    ctx.beginPath();
    ctx.moveTo(fit.toX(t.a.x), fit.toY(t.a.y));
    ctx.lineTo(fit.toX(t.b.x), fit.toY(t.b.y));
    ctx.lineTo(fit.toX(t.c.x), fit.toY(t.c.y));
    ctx.closePath();
    ctx.fillStyle = palette.secondaryBg;
    ctx.fill();
    ctx.strokeStyle = palette.secondary;
    ctx.lineWidth = Math.max(1.8, Math.round(2.4 * scale));
    ctx.stroke();
  }

  // Bad triangles & circumcircles
  for (const t of st.badTriangles) {
    ctx.beginPath();
    ctx.moveTo(fit.toX(t.a.x), fit.toY(t.a.y));
    ctx.lineTo(fit.toX(t.b.x), fit.toY(t.b.y));
    ctx.lineTo(fit.toX(t.c.x), fit.toY(t.c.y));
    ctx.closePath();
    ctx.fillStyle = palette.accentBg;
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(2, Math.round(2.8 * scale));
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([7 * scale, 5 * scale]);
    ctx.beginPath();
    ctx.arc(fit.toX(t.cx), fit.toY(t.cy), t.r * fit.k, 0, Math.PI * 2);
    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
    ctx.stroke();
    ctx.restore();
  }

  // Cavity boundary edges
  for (const [u, v] of st.cavityEdges) {
    ctx.beginPath();
    ctx.moveTo(fit.toX(u.x), fit.toY(u.y));
    ctx.lineTo(fit.toX(v.x), fit.toY(v.y));
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(3, Math.round(4.5 * scale));
    ctx.stroke();
  }

  // Optional Voronoi Dual overlay
  if (input.voronoi && stepIdx === totalSteps - 1) {
    ctx.save();
    for (const ve of input.voronoi.edges) {
      ctx.beginPath();
      if (ve.isRay) ctx.setLineDash([8 * scale, 6 * scale]);
      else ctx.setLineDash([]);
      ctx.moveTo(fit.toX(ve.x1), fit.toY(ve.y1));
      ctx.lineTo(fit.toX(ve.x2), fit.toY(ve.y2));
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Points
  for (const p of res.points) {
    const px = Math.round(fit.toX(p.x));
    const py = Math.round(fit.toY(p.y));
    const isIns = st.insertedPointId === p.id;
    const r = Math.round((isIns ? 13 : 8) * scale);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = isIns ? palette.accent : palette.text;
    ctx.fill();
    ctx.strokeStyle = isIns ? '#ffffff' : palette.bg;
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();

    ctx.font = `700 ${Math.round(14 * scale)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = isIns ? palette.accentSoft : palette.text;
    ctx.textAlign = 'center';
    ctx.fillText(p.id, px, py - r - Math.round(9 * scale));
  }

  ctx.restore();
}

// ── 7. ADVANCED STRUCTURES & COMPRESSION RENDERER (TAB 9) ────────────────────

export type AdvancedStructVideoInput =
  | { kind: 'rb_tree'; step: RbTraceStep; stepIdx: number; totalSteps: number; subProgress: number; options: BaseVideoExportOptions }
  | { kind: 'b_tree'; step: BTreeTraceStep; stepIdx: number; totalSteps: number; subProgress: number; options: BaseVideoExportOptions }
  | { kind: 'seg_fenwick'; step: SegFenwickStep; stepIdx: number; totalSteps: number; subProgress: number; options: BaseVideoExportOptions }
  | { kind: 'cache'; policy: 'lru' | 'lfu'; capacity: number; step: CacheTraceStep; stepIdx: number; totalSteps: number; subProgress: number; options: BaseVideoExportOptions }
  | { kind: 'huffman'; result: HuffmanResult; stepIdx: number; totalSteps: number; subProgress: number; options: BaseVideoExportOptions };

export function drawAdvancedStructuresVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  input: AdvancedStructVideoInput,
): void {
  const { stepIdx, totalSteps, subProgress, options } = input;
  const progress = totalSteps > 1 ? Math.min(1, (stepIdx + subProgress) / (totalSteps - 1)) : 1;

  if (input.kind === 'rb_tree') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `BH NOIRE: ${st.blackHeight}` },
        { lbl: st.invariantsOk ? 'INVARIANTS RB ✓' : 'CONFLIT RB', accent: true },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });
    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      st.nodes.map((n) => n.x),
      st.nodes.map((n) => n.y),
      contentX, contentY, contentW, contentH, Math.round(70 * scale),
    );
    const rad = Math.round(28 * scale);
    const hi = new Set(st.highlightVals);

    ctx.strokeStyle = palette.barIdleBorder;
    ctx.lineWidth = Math.max(2, Math.round(3 * scale));
    for (const n of st.nodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.stroke();
      }
    }
    for (const n of st.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const isHi = hi.has(n.val);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = n.color === 'R' ? '#e5484d' : '#0f172a';
      ctx.fill();
      ctx.strokeStyle = isHi ? '#ffffff' : n.color === 'R' ? '#ff8a8a' : '#64748b';
      ctx.lineWidth = Math.max(2.5, Math.round((isHi ? 4 : 2.5) * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(20 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n.val), cx, cy + 1);
    }
    return;
  }

  if (input.kind === 'b_tree') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: `HAUTEUR: ${st.height}` },
        { lbl: `SPLITS: ${st.splitCount}`, accent: true },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });
    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const fit = fitWorldBox(
      st.nodes.map((n) => n.x),
      st.nodes.map((n) => n.y),
      contentX, contentY, contentW, contentH, Math.round(80 * scale),
    );

    ctx.strokeStyle = palette.barIdleBorder;
    ctx.lineWidth = Math.max(2, Math.round(2.8 * scale));
    for (const n of st.nodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.stroke();
      }
    }
    for (const n of st.nodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      const bw = Math.round(Math.max(58 * scale, n.keys.length * 42 * scale + 16 * scale));
      const bh = Math.round(44 * scale);
      drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, Math.round(10 * scale));
      ctx.fillStyle = n.highlighted ? palette.accent : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = n.highlighted ? '#ffffff' : palette.secondary;
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(18 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = n.highlighted ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.keys.join(' | '), cx, cy + 1);
    }
    return;
  }

  if (input.kind === 'seg_fenwick') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
        { lbl: st.queryResult !== null ? `SOMME: ${st.queryResult}` : `N=${st.array.length}`, accent: true },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });
    const { scale, contentX, contentY, contentW, contentH } = shell;
    const gap = Math.round(20 * scale);
    const bitH = Math.round(132 * scale);
    const treeH = Math.max(200, contentH - bitH - gap);
    drawStageCard(ctx, contentX, contentY, contentW, treeH, scale, palette);

    const fit = fitWorldBox(
      st.segNodes.map((n) => n.x),
      st.segNodes.map((n) => n.y),
      contentX, contentY, contentW, treeH, Math.round(64 * scale),
    );
    ctx.strokeStyle = palette.barIdleBorder;
    ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
    for (const n of st.segNodes) {
      if (n.parentX !== undefined && n.parentY !== undefined) {
        ctx.beginPath();
        ctx.moveTo(fit.toX(n.parentX), fit.toY(n.parentY));
        ctx.lineTo(fit.toX(n.x), fit.toY(n.y));
        ctx.stroke();
      }
    }
    const bw = Math.round(78 * scale);
    const bh = Math.round(44 * scale);
    for (const n of st.segNodes) {
      const cx = Math.round(fit.toX(n.x));
      const cy = Math.round(fit.toY(n.y));
      drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, Math.round(9 * scale));
      ctx.fillStyle = n.state === 'covered' ? palette.accent : n.state === 'partial' ? palette.secondaryBg : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = n.state === 'covered' ? '#ffffff' : n.state === 'partial' ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(1.8, Math.round(2.2 * scale));
      ctx.stroke();

      ctx.font = `800 ${Math.round(17 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = n.state === 'covered' ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n.val), cx, cy - Math.round(4 * scale));
      ctx.font = `600 ${Math.round(11 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = n.state === 'covered' ? '#ffffff' : palette.mutedText;
      ctx.fillText(`[${n.lo}..${n.hi}]`, cx, cy + Math.round(13 * scale));
    }

    // Fenwick BIT row
    const bitY = contentY + treeH + gap;
    drawStageCard(ctx, contentX, bitY, contentW, bitH, scale, palette);
    const bitHi = new Set(st.fenwickHighlight);
    const count = Math.max(1, st.fenwickBits.length - 1);
    const slotW = Math.min(Math.round(92 * scale), Math.floor((contentW - Math.round(48 * scale)) / count));
    const ox = Math.round(contentX + (contentW - slotW * count) / 2);
    for (let i = 1; i < st.fenwickBits.length; i++) {
      const x = ox + (i - 1) * slotW + 3;
      const isHi = bitHi.has(i);
      drawRoundedRect(ctx, x, bitY + Math.round(28 * scale), slotW - 6, Math.round(52 * scale), Math.round(8 * scale));
      ctx.fillStyle = isHi ? palette.accent : palette.headerBg;
      ctx.fill();
      ctx.strokeStyle = isHi ? '#ffffff' : palette.border;
      ctx.stroke();

      ctx.font = `800 ${Math.round(20 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = isHi ? '#ffffff' : palette.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(st.fenwickBits[i]), x + (slotW - 6) / 2, bitY + Math.round(54 * scale));
      ctx.font = `600 ${Math.round(13 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = palette.mutedText;
      ctx.fillText(`BIT[${i}]`, x + (slotW - 6) / 2, bitY + Math.round(98 * scale));
    }
    return;
  }

  if (input.kind === 'cache') {
    const st = input.step;
    const shell = drawVideoShell(ctx, width, height, palette, {
      title: options.title,
      subtitle: options.subtitle,
      watermark: options.watermark,
      chips: [
        { lbl: `OP ${stepIdx + 1}/${totalSteps}` },
        { lbl: `HITS: ${st.hits} · MISS: ${st.misses}` },
        { lbl: `HIT RATE: ${st.hitRatePct}%`, accent: true },
        { lbl: st.action.toUpperCase(), primary: true },
      ],
      footerText: st.detail,
      progress,
    });
    const { scale, contentX, contentY, contentW, contentH } = shell;
    drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

    const pad = Math.round(32 * scale);
    const slotCount = input.capacity;
    const slotW = Math.min(Math.round(180 * scale), Math.floor((contentW - pad * 2 - (slotCount - 1) * Math.round(16 * scale)) / slotCount));
    const slotH = Math.round(170 * scale);
    const totalRowW = slotCount * slotW + (slotCount - 1) * Math.round(16 * scale);
    const ox = Math.round(contentX + (contentW - totalRowW) / 2);
    const oy = Math.round(contentY + (contentH - slotH) / 2);

    for (let i = 0; i < slotCount; i++) {
      const e = st.entries[i];
      const x = ox + i * (slotW + Math.round(16 * scale));
      const isAct = e && e.key === st.activeKey;
      drawRoundedRect(ctx, x, oy, slotW, slotH, Math.round(16 * scale));
      ctx.fillStyle = isAct ? palette.accent : e ? palette.headerBg : palette.bg;
      ctx.fill();
      ctx.strokeStyle = isAct ? '#ffffff' : e ? palette.secondary : palette.border;
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(14 * scale)}px "Cascadia Mono", Consolas, monospace`;
      ctx.fillStyle = isAct ? '#ffffff' : palette.mutedText;
      ctx.fillText(i === 0 ? 'MRU / TOP' : i === slotCount - 1 ? 'ÉVICTION' : `#${i + 1}`, x + slotW / 2, oy + Math.round(26 * scale));

      if (e) {
        ctx.font = `900 ${Math.round(38 * scale)}px "Cascadia Mono", Consolas, monospace`;
        ctx.fillStyle = isAct ? '#ffffff' : palette.text;
        ctx.fillText(e.key, x + slotW / 2, oy + Math.round(78 * scale));
        ctx.font = `700 ${Math.round(18 * scale)}px "Cascadia Mono", Consolas, monospace`;
        ctx.fillStyle = isAct ? '#ffffff' : palette.accentSoft;
        ctx.fillText(`val=${e.value} · f=${e.freq}`, x + slotW / 2, oy + Math.round(132 * scale));
      } else {
        ctx.font = `700 ${Math.round(26 * scale)}px "Cascadia Mono", Consolas, monospace`;
        ctx.fillStyle = palette.mutedText;
        ctx.fillText('VIDE', x + slotW / 2, oy + slotH / 2);
      }
    }
    return;
  }

  // HUFFMAN CODING RENDERER
  const res = input.result;
  const st = res.steps[Math.min(res.steps.length - 1, Math.max(0, stepIdx))];
  const shell = drawVideoShell(ctx, width, height, palette, {
    title: options.title,
    subtitle: options.subtitle,
    watermark: options.watermark,
    chips: [
      { lbl: `ÉTAPE ${stepIdx + 1}/${totalSteps}` },
      { lbl: `${res.compressedBits}b vs ${res.originalBits}b` },
      { lbl: `GAIN: -${res.savingsPct}%`, accent: true },
      { lbl: st.action.toUpperCase().slice(0, 26), primary: true },
    ],
    footerText: st.detail,
    progress,
  });
  const { scale, contentX, contentY, contentW, contentH } = shell;
  drawStageCard(ctx, contentX, contentY, contentW, contentH, scale, palette);

  const fit = fitWorldBox(
    st.nodes.map((n) => n.x),
    st.nodes.map((n) => n.y),
    contentX, contentY, contentW, contentH, Math.round(70 * scale),
  );
  const rad = Math.round(24 * scale);

  for (const n of st.nodes) {
    if (n.parentX !== undefined && n.parentY !== undefined) {
      const x1 = fit.toX(n.parentX);
      const y1 = fit.toY(n.parentY);
      const x2 = fit.toX(n.x);
      const y2 = fit.toY(n.y);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = n.highlighted ? palette.accent : palette.barIdleBorder;
      ctx.lineWidth = Math.max(2, Math.round((n.highlighted ? 3.5 : 2.2) * scale));
      ctx.stroke();

      if (n.edgeBit) {
        ctx.font = `800 ${Math.round(16 * scale)}px "Cascadia Mono", Consolas, monospace`;
        ctx.fillStyle = palette.accentSoft;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.edgeBit, (x1 + x2) / 2, (y1 + y2) / 2 - Math.round(8 * scale));
      }
    }
  }

  for (const n of st.nodes) {
    const cx = Math.round(fit.toX(n.x));
    const cy = Math.round(fit.toY(n.y));
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = n.highlighted ? palette.accent : n.isLeaf ? palette.secondaryBg : palette.headerBg;
    ctx.fill();
    ctx.strokeStyle = n.highlighted ? '#ffffff' : n.isLeaf ? palette.secondary : palette.border;
    ctx.lineWidth = Math.max(2, Math.round(2.4 * scale));
    ctx.stroke();

    ctx.font = `800 ${Math.round(17 * scale)}px "Cascadia Mono", Consolas, monospace`;
    ctx.fillStyle = n.highlighted ? '#ffffff' : palette.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n.isLeaf ? `${n.label}:${n.freq}` : String(n.freq), cx, cy + 1);
  }
}

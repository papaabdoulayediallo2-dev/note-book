import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Cpu,
  RotateCcw,
  Table2,
  TrendingUp,
} from 'lucide-react';
import { evalSafeMathExpression, evalSafeMathVars } from '../utils/editorHelpers';
import { evaluateInteractiveCircuit } from '../utils/compArchEngine';
import {
  analyzeContinuityAndDiffAtPoint,
  buildFunctionValueTable,
  computeFullStudyWithSteps,
  type ContinuityDiffResult,
  type FullStudyCalculationResult,
} from '../utils/calculusStepsEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { MathBlockView } from './MathMermaidRenderer';

const CURVE_PALETTE = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#a855f7'];

function escXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface PlotSamplePoint {
  x: number;
  y: number | null;
  t?: number;
  r?: number;
}

interface ParsedPlotSpec {
  kind: 'cartesian' | 'polar' | 'parametric';
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  tmin: number;
  tmax: number;
  curves: Array<{ expr: string; color: string; pts: PlotSamplePoint[] }>;
  derivPts: Array<{ x: number; y: number | null }> | null;
  tangent: { x0: number; y0: number; slope: number } | null;
  area: {
    a: number;
    b: number;
    integralVal: number | null;
    absAreaVal: number | null;
    betweenTwoCurves: boolean;
    polyPts: Array<{ x: number; y: number }>;
    lowerPts: Array<{ x: number; y: number }>;
  } | null;
}

export function parsePlotSpec(code: string): ParsedPlotSpec {
  let xmin: number | null = null;
  let xmax: number | null = null;
  let ymin: number | null = null;
  let ymax: number | null = null;
  let tmin = 0;
  let tmax = 2 * Math.PI;
  let forcedKind: 'cartesian' | 'polar' | 'parametric' | null = null;
  let showDeriv = false;
  let tangentX: number | null = null;
  let areaBounds: [number, number] | null = null;
  const exprs: string[] = [];
  const polarExprs: string[] = [];
  let paramX: string | null = null;
  let paramY: string | null = null;

  for (const raw of code.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const mMode = raw.match(/^(?:mode|type)\s*=\s*(polar|polaire|parametric|parametrique|cartesian|cartesien)$/i);
    if (mMode) {
      const val = mMode[1].toLowerCase();
      if (val.startsWith('pol')) forcedKind = 'polar';
      else if (val.startsWith('par')) forcedKind = 'parametric';
      else forcedKind = 'cartesian';
      continue;
    }
    const mRange = raw.match(/^(xmin|xmax|ymin|ymax|tmin|tmax|thetamin|thetamax)\s*=\s*(.+)$/i);
    if (mRange) {
      const v = evalSafeMathExpression(mRange[2].trim(), 0);
      const k = mRange[1].toLowerCase();
      if (v !== null) {
        if (k === 'xmin') xmin = v;
        else if (k === 'xmax') xmax = v;
        else if (k === 'ymin') ymin = v;
        else if (k === 'ymax') ymax = v;
        else if (k === 'tmin' || k === 'thetamin') tmin = v;
        else if (k === 'tmax' || k === 'thetamax') tmax = v;
      }
      continue;
    }
    const mPolar = raw.match(/^(?:r\s*\(\s*(?:theta|θ|t)\s*\)|r|polar(?:e)?)\s*[:=]\s*(.+)$/i);
    if (mPolar) {
      forcedKind = 'polar';
      polarExprs.push(mPolar[1].trim());
      continue;
    }
    const mParamPair = raw.match(/^param(?:etric|etrique)?\s*[:=]\s*\((.+)\)$/i);
    if (mParamPair) {
      const commaParts = mParamPair[1].split(',');
      if (commaParts.length >= 2) {
        forcedKind = 'parametric';
        paramX = commaParts[0].trim();
        paramY = commaParts.slice(1).join(',').trim();
        continue;
      }
    }
    const mPx = raw.match(/^x\s*\(\s*t\s*\)\s*=\s*(.+)$/i);
    if (mPx) {
      forcedKind = 'parametric';
      paramX = mPx[1].trim();
      continue;
    }
    const mPy = raw.match(/^y\s*\(\s*t\s*\)\s*=\s*(.+)$/i);
    if (mPy) {
      forcedKind = 'parametric';
      paramY = mPy[1].trim();
      continue;
    }
    const mDeriv = raw.match(/^(?:derivative|deriv|show_derivative|derivee)\s*=\s*(true|1|oui|yes)$/i);
    if (mDeriv) {
      showDeriv = true;
      continue;
    }
    const mTan = raw.match(/^(?:tangent|tangente)\s*=\s*(.+)$/i);
    if (mTan) {
      const v = evalSafeMathExpression(mTan[1].trim(), 0);
      if (v !== null) tangentX = v;
      continue;
    }
    const mArea = raw.match(/^(?:area|aire|integral|integrale)\s*=\s*(.+)$/i);
    if (mArea) {
      const body = mArea[1].trim();
      const parts = body.includes('..')
        ? body.split('..', 2)
        : body.split(/[,;]/, 2);
      if (parts.length === 2) {
        const a = evalSafeMathExpression(parts[0].trim(), 0);
        const b = evalSafeMathExpression(parts[1].trim(), 0);
        if (a !== null && b !== null && Math.abs(b - a) > 1e-6) {
          areaBounds = a < b ? [a, b] : [b, a];
        }
      }
      continue;
    }
    const cleanedExpr = raw.replace(/^(?:[a-zA-Z]\s*\(\s*x\s*\)|y(?:\s*\(\s*x\s*\))?)\s*=\s*/, '').trim();
    exprs.push(cleanedExpr || raw);
  }

  if (tmax <= tmin) tmax = tmin + 2 * Math.PI;

  // Polar mode
  if ((forcedKind === 'polar' && (polarExprs.length > 0 || exprs.length > 0)) || polarExprs.length > 0) {
    const pExprs = polarExprs.length > 0 ? polarExprs : exprs;
    const samples = 360;
    const curves = pExprs.map((expr, cIdx) => {
      const pts: PlotSamplePoint[] = [];
      for (let i = 0; i <= samples; i += 1) {
        const th = tmin + (i / samples) * (tmax - tmin);
        const r = evalSafeMathVars(expr, { t: th, theta: th, x: th });
        if (r === null || !Number.isFinite(r) || Math.abs(r) > 1e4) {
          pts.push({ x: Number.NaN, y: null, t: th });
        } else {
          pts.push({
            x: r * Math.cos(th),
            y: r * Math.sin(th),
            t: th,
            r,
          });
        }
      }
      return { expr: `r(θ) = ${expr}`, color: CURVE_PALETTE[cIdx % CURVE_PALETTE.length], pts };
    });
    const validPts = curves.flatMap((c) => c.pts.filter((p) => p.y !== null && Number.isFinite(p.x)));
    const maxAbs = validPts.reduce((acc, p) => Math.max(acc, Math.abs(p.x), Math.abs(p.y ?? 0)), 1.5);
    const lim = Math.min(40, maxAbs * 1.15);
    return {
      kind: 'polar',
      xmin: xmin ?? -lim,
      xmax: xmax ?? lim,
      ymin: ymin ?? -lim,
      ymax: ymax ?? lim,
      tmin,
      tmax,
      curves,
      derivPts: null,
      tangent: null,
      area: null,
    };
  }

  // Parametric mode
  if (paramX && paramY) {
    const samples = 360;
    const pts: PlotSamplePoint[] = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = tmin + (i / samples) * (tmax - tmin);
      const xv = evalSafeMathVars(paramX, { t, x: t });
      const yv = evalSafeMathVars(paramY, { t, x: t });
      if (xv === null || yv === null || Math.abs(xv) > 1e4 || Math.abs(yv) > 1e4) {
        pts.push({ x: Number.NaN, y: null, t });
      } else {
        pts.push({ x: xv, y: yv, t });
      }
    }
    const valid = pts.filter((p) => p.y !== null && Number.isFinite(p.x));
    const xs = valid.map((p) => p.x);
    const ys = valid.map((p) => p.y as number);
    const loX = xmin ?? (xs.length ? Math.min(...xs) : -2);
    const hiX = xmax ?? (xs.length ? Math.max(...xs) : 2);
    const padX = Math.max(0.3, (hiX - loX) * 0.14);
    const loY = ymin ?? (ys.length ? Math.min(...ys) : -2);
    const hiY = ymax ?? (ys.length ? Math.max(...ys) : 2);
    const padY = Math.max(0.3, (hiY - loY) * 0.14);
    return {
      kind: 'parametric',
      xmin: xmin ?? loX - padX,
      xmax: xmax ?? hiX + padX,
      ymin: ymin ?? loY - padY,
      ymax: ymax ?? hiY + padY,
      tmin,
      tmax,
      curves: [{ expr: `(x=${paramX}, y=${paramY})`, color: CURVE_PALETTE[0], pts }],
      derivPts: null,
      tangent: null,
      area: null,
    };
  }

  if (xmin !== null && xmax !== null && xmin > xmax) {
    const tmp = xmin;
    xmin = xmax;
    xmax = tmp;
  }
  let effXmin = xmin ?? -6;
  let effXmax = xmax ?? 6;
  if (effXmax <= effXmin) effXmax = effXmin + 12;
  if (exprs.length === 0) exprs.push('sin(x)');

  const samples = 260;
  const curves = exprs.map((expr, cIdx) => {
    const pts: PlotSamplePoint[] = [];
    for (let i = 0; i <= samples; i += 1) {
      const x = effXmin + (i / samples) * (effXmax - effXmin);
      const y = evalSafeMathExpression(expr, x);
      pts.push({ x, y: y !== null && Math.abs(y) < 1e4 ? y : null });
    }
    return { expr, color: CURVE_PALETTE[cIdx % CURVE_PALETTE.length], pts };
  });

  const primaryExpr = exprs[0];
  let derivPts: Array<{ x: number; y: number | null }> | null = null;
  if (showDeriv) {
    derivPts = [];
    const h = 1e-4;
    for (let i = 0; i <= samples; i += 1) {
      const x = effXmin + (i / samples) * (effXmax - effXmin);
      const y1 = evalSafeMathExpression(primaryExpr, x + h);
      const y0 = evalSafeMathExpression(primaryExpr, x - h);
      const d = y1 !== null && y0 !== null ? (y1 - y0) / (2 * h) : null;
      derivPts.push({ x, y: d !== null && Math.abs(d) < 1e3 ? d : null });
    }
  }

  let tangent: ParsedPlotSpec['tangent'] = null;
  if (tangentX !== null) {
    const y0 = evalSafeMathExpression(primaryExpr, tangentX);
    const h = 1e-4;
    const yp = evalSafeMathExpression(primaryExpr, tangentX + h);
    const ym = evalSafeMathExpression(primaryExpr, tangentX - h);
    if (y0 !== null && yp !== null && ym !== null) {
      const slope = (yp - ym) / (2 * h);
      if (Number.isFinite(slope)) {
        tangent = { x0: tangentX, y0, slope };
      }
    }
  }

  let area: ParsedPlotSpec['area'] = null;
  if (areaBounds) {
    const [a, b] = areaBounds;
    const polyPts: Array<{ x: number; y: number }> = [];
    const lowerPts: Array<{ x: number; y: number }> = [];
    const secondExpr = exprs.length >= 2 ? exprs[1] : null;
    const nSeg = 100;
    let simpsonSigned = 0;
    let simpsonAbs = 0;
    let validAll = true;
    const dx = (b - a) / nSeg;
    for (let i = 0; i <= nSeg; i += 1) {
      const x = a + i * dx;
      const y1 = evalSafeMathExpression(primaryExpr, x);
      const y2 = secondExpr ? evalSafeMathExpression(secondExpr, x) : 0;
      if (y1 === null || !Number.isFinite(y1) || y2 === null || !Number.isFinite(y2)) {
        validAll = false;
      } else {
        polyPts.push({ x, y: y1 });
        if (secondExpr) lowerPts.push({ x, y: y2 });
        const diff = y1 - y2;
        const coeff = i === 0 || i === nSeg ? 1 : i % 2 === 1 ? 4 : 2;
        simpsonSigned += coeff * diff;
        simpsonAbs += coeff * Math.abs(diff);
      }
    }
    area = {
      a,
      b,
      integralVal: validAll ? (dx / 3) * simpsonSigned : null,
      absAreaVal: validAll ? (dx / 3) * simpsonAbs : null,
      betweenTwoCurves: Boolean(secondExpr),
      polyPts,
      lowerPts,
    };
  }

  const allSeriesPts = [
    ...curves.flatMap((c) => c.pts.map((p) => p.y)),
    ...(derivPts ? derivPts.map((p) => p.y) : []),
  ];
  const clippedYs = allSeriesPts.filter(
    (v): v is number => v !== null && Number.isFinite(v) && Math.abs(v) <= 35,
  );
  const allYs =
    clippedYs.length > 0
      ? clippedYs
      : allSeriesPts.filter((v): v is number => v !== null && Number.isFinite(v));
  let loY = ymin ?? (allYs.length > 0 ? Math.max(-30, Math.min(...allYs)) : -2);
  let hiY = ymax ?? (allYs.length > 0 ? Math.min(30, Math.max(...allYs)) : 2);
  if (ymin === null && ymax === null && allYs.length > 0 && loY >= hiY) {
    loY = Math.min(...allYs);
    hiY = Math.max(...allYs);
  }
  if (hiY <= loY) {
    if (ymin !== null && ymax !== null) {
      const tmp = loY;
      loY = hiY;
      hiY = tmp;
    } else if (ymax !== null) {
      loY = ymax - Math.max(4, Math.abs(ymax) * 0.5 || 4);
    } else {
      hiY = loY + Math.max(4, Math.abs(loY) * 0.5 || 4);
    }
  }
  if (hiY <= loY) hiY = loY + 4;
  const span = Math.max(0.5, hiY - loY);
  const padY = Math.max(0.4, span * 0.12);

  return {
    kind: 'cartesian',
    xmin: effXmin,
    xmax: effXmax,
    ymin: loY - padY,
    ymax: hiY + padY,
    tmin,
    tmax,
    curves,
    derivPts,
    tangent,
    area,
  };
}

function buildCurvePath(
  pts: Array<{ x: number; y: number | null }>,
  toSvgX: (x: number) => number,
  toSvgY: (y: number) => number,
  h: number,
): string {
  let d = '';
  let penDown = false;
  let prevY: number | null = null;
  let prevSy = 0;
  for (const pt of pts) {
    if (pt.y === null) {
      penDown = false;
      prevY = null;
      continue;
    }
    const sx = toSvgX(pt.x);
    const sy = toSvgY(pt.y);
    if (sy < -180 || sy > h + 180) {
      penDown = false;
      prevY = pt.y;
      prevSy = sy;
      continue;
    }
    const asymptoteJump =
      prevY !== null &&
      ((pt.y * prevY < 0 && Math.abs(sy - prevSy) > h * 0.45) || Math.abs(pt.y - prevY) > 35);
    if (asymptoteJump) penDown = false;
    d += `${penDown ? 'L' : 'M'} ${sx.toFixed(1)} ${sy.toFixed(1)} `;
    penDown = true;
    prevY = pt.y;
    prevSy = sy;
  }
  return d;
}

function buildPlotAreaPolygonPath(
  area: ParsedPlotSpec['area'],
  toSvgX: (x: number) => number,
  toSvgY: (y: number) => number,
  axisY: number,
  pad: number,
  h: number,
): string {
  if (!area || area.polyPts.length < 2) return '';
  const first = area.polyPts[0];
  const last = area.polyPts[area.polyPts.length - 1];
  const clampSy = (y: number) => Math.max(pad - 10, Math.min(h - pad + 10, toSvgY(y))).toFixed(1);
  const segs = area.polyPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(p.x).toFixed(1)} ${clampSy(p.y)}`)
    .join(' ');
  if (area.betweenTwoCurves && area.lowerPts.length >= 2) {
    const backSegs = [...area.lowerPts]
      .reverse()
      .map((p) => `L ${toSvgX(p.x).toFixed(1)} ${clampSy(p.y)}`)
      .join(' ');
    return `${segs} ${backSegs} Z`;
  }
  const baseAxisY = Math.max(pad, Math.min(h - pad, axisY));
  return `${segs} L ${toSvgX(last.x).toFixed(1)} ${baseAxisY.toFixed(1)} L ${toSvgX(first.x).toFixed(1)} ${baseAxisY.toFixed(1)} Z`;
}

export const MathPlotBlockView: React.FC<{ code: string; theme: NotesThemePreset; compact?: boolean }> = ({
  code,
  theme,
  compact = false,
}) => {
  const parsed = useMemo(() => parsePlotSpec(code), [code]);
  const [hoverNormX, setHoverNormX] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<'none' | 'table' | 'study' | 'steps'>('none');
  const [tblStart, setTblStart] = useState<string>(() => String(Number(parsed.xmin.toFixed(2))));
  const [tblEnd, setTblEnd] = useState<string>(() => String(Number(parsed.xmax.toFixed(2))));
  const [tblStep, setTblStep] = useState<string>('1');
  const [pointX0, setPointX0] = useState<string>('0');
  const [copiedTable, setCopiedTable] = useState(false);

  const w = 560;
  const h = compact ? 195 : 250;
  const pad = 30;
  const toSvgX = (x: number) =>
    pad + ((x - parsed.xmin) / (parsed.xmax - parsed.xmin)) * (w - pad * 2);
  const toSvgY = (y: number) =>
    h - pad - ((y - parsed.ymin) / (parsed.ymax - parsed.ymin)) * (h - pad * 2);

  const axisY = parsed.ymin <= 0 && parsed.ymax >= 0 ? toSvgY(0) : h - pad;
  const axisX = parsed.xmin <= 0 && parsed.xmax >= 0 ? toSvgX(0) : pad;

  const hoverX =
    hoverNormX !== null ? parsed.xmin + hoverNormX * (parsed.xmax - parsed.xmin) : null;

  const parsedStepVal = useMemo(() => {
    const s = parseFloat(tblStep.replace(',', '.'));
    return Number.isFinite(s) && s > 0 ? s : undefined;
  }, [tblStep]);

  const parsedTblStart = useMemo(() => {
    const v = parseFloat(tblStart.replace(',', '.'));
    return Number.isFinite(v) ? v : parsed.xmin;
  }, [tblStart, parsed.xmin]);

  const parsedTblEnd = useMemo(() => {
    const v = parseFloat(tblEnd.replace(',', '.'));
    return Number.isFinite(v) && v > parsedTblStart ? v : parsed.xmax;
  }, [tblEnd, parsedTblStart, parsed.xmax]);

  const customTable = useMemo(() => {
    if (compact || parsed.kind !== 'cartesian' || detailTab !== 'table') return null;
    const primaryExpr = parsed.curves[0]?.expr;
    if (!primaryExpr) return null;
    return buildFunctionValueTable(
      primaryExpr,
      parsedTblStart,
      parsedTblEnd,
      parsedStepVal ? { step: parsedStepVal } : 13,
    );
  }, [compact, detailTab, parsed, parsedTblStart, parsedTblEnd, parsedStepVal]);

  const study: FullStudyCalculationResult | null = useMemo(() => {
    if (compact || parsed.kind !== 'cartesian' || (detailTab !== 'study' && detailTab !== 'steps')) return null;
    const primaryExpr = parsed.curves[0]?.expr;
    if (!primaryExpr) return null;
    return computeFullStudyWithSteps(primaryExpr, 'x', {
      xmin: parsedTblStart,
      xmax: parsedTblEnd,
      step: parsedStepVal,
      x0: pointX0,
    });
  }, [compact, detailTab, parsed, parsedTblStart, parsedTblEnd, parsedStepVal, pointX0]);

  const pointCheck: ContinuityDiffResult | null = useMemo(() => {
    if (compact || parsed.kind !== 'cartesian' || detailTab !== 'study') return null;
    const primaryExpr = parsed.curves[0]?.expr;
    if (!primaryExpr || !pointX0.trim()) return null;
    return analyzeContinuityAndDiffAtPoint(primaryExpr, pointX0, 'x');
  }, [compact, detailTab, parsed, pointX0]);

  const paramOrPolarRows = useMemo(() => {
    if (parsed.kind === 'cartesian' || detailTab !== 'table') return [];
    const pts = parsed.curves[0]?.pts ?? [];
    const step = Math.max(1, Math.floor(pts.length / 16));
    return pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  }, [parsed, detailTab]);

  const areaPolyD = useMemo(
    () => buildPlotAreaPolygonPath(parsed.area, toSvgX, toSvgY, axisY, pad, h),
    [parsed, axisY, h],
  );

  return (
    <div
      className="my-2 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] border-b"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
          <TrendingUp className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          {parsed.kind === 'polar'
            ? 'Courbe Polaire r(θ)'
            : parsed.kind === 'parametric'
            ? 'Courbe Paramétrique (x(t), y(t))'
            : 'Graphique Mathématique Interactif'}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          {parsed.curves.map((c) => (
            <span key={c.expr} className="inline-flex items-center gap-1 font-mono" style={{ color: theme.text }}>
              <span className="w-2.5 h-0.5 rounded" style={{ background: c.color }} />
              {c.expr}
            </span>
          ))}
          {parsed.derivPts && (
            <span className="inline-flex items-center gap-1 font-mono text-amber-400">
              <span className="w-2.5 h-0.5 border-t border-dashed border-amber-400" />
              f&apos;(x)
            </span>
          )}
          {parsed.tangent && (
            <span className="inline-flex items-center gap-1 font-mono text-cyan-400">
              T(x₀={Number(parsed.tangent.x0.toFixed(2))}) pente={Number(parsed.tangent.slope.toFixed(2))}
            </span>
          )}
          {parsed.area && parsed.area.integralVal !== null && (
            <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
              {parsed.area.betweenTwoCurves
                ? `Aire ∫[${Number(parsed.area.a.toFixed(2))};${Number(parsed.area.b.toFixed(2))}] |f-g| ≈ ${Number((parsed.area.absAreaVal ?? parsed.area.integralVal).toFixed(3))}`
                : `∫[${Number(parsed.area.a.toFixed(2))};${Number(parsed.area.b.toFixed(2))}] ≈ ${Number(parsed.area.integralVal.toFixed(3))}`}
            </span>
          )}
        </div>
      </div>

      <div className="p-2.5">
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto max-h-[420px] cursor-crosshair select-none rounded-lg"
          style={{ background: theme.appBg }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * w;
            const norm = (relX - pad) / (w - pad * 2);
            if (norm >= 0 && norm <= 1) setHoverNormX(norm);
            else setHoverNormX(null);
          }}
          onMouseLeave={() => setHoverNormX(null)}
        >
          {/* Subtle grid */}
          {[0.25, 0.5, 0.75].map((frac) => (
            <g key={frac}>
              <line
                x1={pad + frac * (w - pad * 2)}
                y1={pad}
                x2={pad + frac * (w - pad * 2)}
                y2={h - pad}
                stroke={theme.border}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
              <line
                x1={pad}
                y1={pad + frac * (h - pad * 2)}
                x2={w - pad}
                y2={pad + frac * (h - pad * 2)}
                stroke={theme.border}
                strokeOpacity={0.35}
                strokeDasharray="2 3"
              />
            </g>
          ))}

          {/* Polar concentric circles & spokes when in polar mode */}
          {parsed.kind === 'polar' && (
            <g stroke={theme.border} strokeOpacity={0.45} strokeDasharray="3 3" fill="none">
              {[0.33, 0.66, 1].map((f) => {
                const rad = (parsed.xmax - parsed.xmin) * 0.42 * f;
                const rx = Math.abs(toSvgX(rad) - toSvgX(0));
                const ry = Math.abs(toSvgY(0) - toSvgY(rad));
                return <ellipse key={f} cx={toSvgX(0)} cy={toSvgY(0)} rx={rx} ry={ry} />;
              })}
            </g>
          )}

          {/* Shaded integral area under primary curve */}
          {areaPolyD && (
            <path d={areaPolyD} fill="#10b981" fillOpacity={0.22} stroke="#10b981" strokeOpacity={0.45} strokeWidth={1} />
          )}

          {/* Axes */}
          <line x1={pad} y1={axisY} x2={w - pad} y2={axisY} stroke={theme.border} strokeWidth={1.5} />
          <line x1={axisX} y1={pad} x2={axisX} y2={h - pad} stroke={theme.border} strokeWidth={1.5} />
          <text x={w - pad + 4} y={axisY + 4} fill={theme.muted} fontSize={10}>x</text>
          <text x={axisX + 4} y={pad - 6} fill={theme.muted} fontSize={10}>y</text>
          <text x={pad} y={h - 8} fill={theme.muted} fontSize={9.5} fontFamily="Consolas, monospace">
            {Number(parsed.xmin.toFixed(1))}
          </text>
          <text x={w - pad} y={h - 8} textAnchor="end" fill={theme.muted} fontSize={9.5} fontFamily="Consolas, monospace">
            {Number(parsed.xmax.toFixed(1))}
          </text>

          {/* Primary & secondary curves */}
          {parsed.curves.map((c) => (
            <path
              key={c.expr}
              d={buildCurvePath(c.pts, toSvgX, toSvgY, h)}
              fill="none"
              stroke={c.color}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ))}

          {/* Overlaid derivative f'(x) */}
          {parsed.derivPts && (
            <path
              d={buildCurvePath(parsed.derivPts, toSvgX, toSvgY, h)}
              fill="none"
              stroke="#f59e0b"
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />
          )}

          {/* Tangent line T at x0 */}
          {parsed.tangent && (() => {
            const { x0, y0, slope } = parsed.tangent;
            const spanX = (parsed.xmax - parsed.xmin) * 0.35;
            const tx1 = x0 - spanX;
            const tx2 = x0 + spanX;
            const ty1 = y0 + slope * (tx1 - x0);
            const ty2 = y0 + slope * (tx2 - x0);
            return (
              <g>
                <line
                  x1={toSvgX(tx1)}
                  y1={toSvgY(ty1)}
                  x2={toSvgX(tx2)}
                  y2={toSvgY(ty2)}
                  stroke="#06b6d4"
                  strokeWidth={1.8}
                  strokeDasharray="6 3"
                />
                <circle cx={toSvgX(x0)} cy={toSvgY(y0)} r={4.5} fill="#06b6d4" stroke={theme.appBg} strokeWidth={1.5} />
              </g>
            );
          })()}

          {/* Hover crosshair + readout */}
          {hoverX !== null && parsed.kind === 'cartesian' && (
            <g>
              <line
                x1={toSvgX(hoverX)}
                y1={pad}
                x2={toSvgX(hoverX)}
                y2={h - pad}
                stroke={theme.accent}
                strokeDasharray="3 3"
              />
              {parsed.curves.map((c, idx) => {
                const yVal = evalSafeMathExpression(c.expr, hoverX);
                if (yVal === null) return null;
                const sy = toSvgY(yVal);
                return (
                  <g key={c.expr}>
                    <circle cx={toSvgX(hoverX)} cy={sy} r={4} fill={c.color} stroke={theme.cardBg} strokeWidth={1.5} />
                    <text
                      x={12}
                      y={16 + idx * 14}
                      fill={c.color}
                      fontSize={10.5}
                      fontFamily="Consolas, monospace"
                    >
                      x={hoverX.toFixed(2)} → y={yVal.toFixed(3)}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
          {hoverNormX !== null && parsed.kind !== 'cartesian' && (() => {
            const c0 = parsed.curves[0];
            if (!c0 || c0.pts.length === 0) return null;
            const pt = c0.pts[Math.min(c0.pts.length - 1, Math.max(0, Math.round(hoverNormX * (c0.pts.length - 1))))];
            if (!pt || pt.y === null || !Number.isFinite(pt.x)) return null;
            return (
              <g>
                <circle cx={toSvgX(pt.x)} cy={toSvgY(pt.y)} r={4.5} fill={c0.color} stroke={theme.cardBg} strokeWidth={1.5} />
                <text x={12} y={16} fill={c0.color} fontSize={10.5} fontFamily="Consolas, monospace">
                  {parsed.kind === 'polar'
                    ? `θ=${(pt.t ?? 0).toFixed(2)} rad, r=${(pt.r ?? 0).toFixed(3)} → (${pt.x.toFixed(2)}, ${pt.y.toFixed(2)})`
                    : `t=${(pt.t ?? 0).toFixed(2)} → (${pt.x.toFixed(3)}, ${pt.y.toFixed(3)})`}
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Expandable Function Analysis, Value Table & Full Steps directly below every plot */}
      {!compact && (
        <div className="border-t text-xs" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
          <div className="px-3 py-1.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDetailTab((t) => (t === 'table' ? 'none' : 'table'))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: detailTab === 'table' ? theme.accent : theme.border,
                background: detailTab === 'table' ? theme.accentSoft : 'transparent',
                color: detailTab === 'table' ? theme.accent : theme.text,
              }}
            >
              <Table2 className="w-3 h-3" /> Tableau de valeurs
              {detailTab === 'table' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {parsed.kind === 'cartesian' && (
              <>
                <button
                  type="button"
                  onClick={() => setDetailTab((t) => (t === 'study' ? 'none' : 'study'))}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                  style={{
                    borderColor: detailTab === 'study' ? theme.accent : theme.border,
                    background: detailTab === 'study' ? theme.accentSoft : 'transparent',
                    color: detailTab === 'study' ? theme.accent : theme.text,
                  }}
                >
                  <BookOpen className="w-3 h-3" /> Dérivabilité &amp; Étude complète
                  {detailTab === 'study' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab((t) => (t === 'steps' ? 'none' : 'steps'))}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer"
                  style={{
                    borderColor: detailTab === 'steps' ? theme.accent : theme.border,
                    background: detailTab === 'steps' ? theme.accentSoft : 'transparent',
                    color: detailTab === 'steps' ? theme.accent : theme.text,
                  }}
                >
                  <Activity className="w-3 h-3" /> Détail complet des calculs
                  {detailTab === 'steps' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </>
            )}
          </div>

          {detailTab === 'table' && (
            <div className="px-3 pb-3 space-y-2">
              {parsed.kind === 'cartesian' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1">
                      <span className="opacity-75">Début :</span>
                      <input
                        type="text"
                        value={tblStart}
                        onChange={(e) => setTblStart(e.target.value)}
                        className="w-14 px-1.5 py-0.5 rounded border font-mono text-center bg-transparent outline-none"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <span className="opacity-75">Fin :</span>
                      <input
                        type="text"
                        value={tblEnd}
                        onChange={(e) => setTblEnd(e.target.value)}
                        className="w-14 px-1.5 py-0.5 rounded border font-mono text-center bg-transparent outline-none"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <span className="opacity-75">Pas (step) :</span>
                      <input
                        type="text"
                        value={tblStep}
                        onChange={(e) => setTblStep(e.target.value)}
                        className="w-14 px-1.5 py-0.5 rounded border font-mono text-center bg-transparent outline-none"
                        style={{ borderColor: theme.accent, background: theme.appBg }}
                      />
                    </label>
                  </div>
                  {customTable && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(customTable.markdown).catch(() => {});
                        setCopiedTable(true);
                        setTimeout(() => setCopiedTable(false), 1400);
                      }}
                      className="px-2 py-0.5 rounded border text-[10.5px] cursor-pointer"
                      style={{ borderColor: theme.border, color: theme.accent }}
                    >
                      {copiedTable ? 'Tableau MD copié ✓' : 'Copier Tableau MD'}
                    </button>
                  )}
                </div>
              )}

              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                {parsed.kind === 'cartesian' && customTable ? (
                  <table className="w-full text-[11px] border-collapse rounded-lg overflow-hidden border" style={{ borderColor: theme.border }}>
                    <thead style={{ background: theme.cardBg }}>
                      <tr>
                        <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>x</th>
                        <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>f(x)</th>
                        <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>f&apos;(x)</th>
                        <th className="px-2.5 py-1.5 border-b text-left" style={{ borderColor: theme.border }}>Remarque (dérivabilité / extrema)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customTable.rows.map((row, rIdx) => (
                        <tr key={rIdx} style={{ background: rIdx % 2 === 0 ? theme.appBg : theme.cardBg }}>
                          <td className="px-2.5 py-1 border-r text-center font-mono font-semibold" style={{ borderColor: theme.border }}>{row.x}</td>
                          <td className="px-2.5 py-1 border-r text-center font-mono" style={{ borderColor: theme.border, color: theme.accent }}>{row.fx}</td>
                          <td className="px-2.5 py-1 border-r text-center font-mono" style={{ borderColor: theme.border }}>{row.dfx}</td>
                          <td className="px-2.5 py-1 text-[10.5px] opacity-85">{row.note ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-[11px] border-collapse rounded-lg overflow-hidden border" style={{ borderColor: theme.border }}>
                    <thead style={{ background: theme.cardBg }}>
                      <tr>
                        <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>
                          {parsed.kind === 'polar' ? 'θ (rad)' : 't'}
                        </th>
                        {parsed.kind === 'polar' && (
                          <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>r(θ)</th>
                        )}
                        <th className="px-2.5 py-1.5 border-b border-r text-center font-mono" style={{ borderColor: theme.border }}>x</th>
                        <th className="px-2.5 py-1.5 border-b text-center font-mono" style={{ borderColor: theme.border }}>y</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paramOrPolarRows.map((p, rIdx) => (
                        <tr key={rIdx} style={{ background: rIdx % 2 === 0 ? theme.appBg : theme.cardBg }}>
                          <td className="px-2.5 py-1 border-r text-center font-mono" style={{ borderColor: theme.border }}>{(p.t ?? 0).toFixed(3)}</td>
                          {parsed.kind === 'polar' && (
                            <td className="px-2.5 py-1 border-r text-center font-mono font-semibold" style={{ borderColor: theme.border, color: theme.accent }}>
                              {p.r !== undefined ? p.r.toFixed(3) : '∄'}
                            </td>
                          )}
                          <td className="px-2.5 py-1 border-r text-center font-mono" style={{ borderColor: theme.border }}>{Number.isFinite(p.x) ? p.x.toFixed(3) : '∄'}</td>
                          <td className="px-2.5 py-1 text-center font-mono" style={{ borderColor: theme.border }}>{p.y !== null ? p.y.toFixed(3) : '∄'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {detailTab === 'study' && study && (
            <div className="px-3 pb-3 space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-lg border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.accent }}>Domaine, Asymptotes &amp; Dérivabilité</div>
                  <div><strong>Domaine Df :</strong> {study.domainLabel}{study.parityLabel ? ` · Parité : ${study.parityLabel}` : ''}</div>
                  <div className="opacity-90">{study.differentiabilitySummary}</div>
                  <div className="opacity-85 pt-1 border-t" style={{ borderColor: theme.border }}>
                    <strong>Branches infinies &amp; Asymptotes :</strong> {study.asymptotesSummary}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border space-y-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.accent }}>Dérivées, Limites &amp; Primitive</div>
                  <MathBlockView tex={`f'(x) = ${study.firstDerivativeLatex}`} theme={theme} />
                  <MathBlockView tex={`f''(x) = ${study.secondDerivativeLatex}`} theme={theme} />
                  {study.antiderivativeLatex && (
                    <MathBlockView tex={`\\int f(x)\\,dx = ${study.antiderivativeLatex} + C`} theme={theme} />
                  )}
                </div>
              </div>

              {/* Point-by-point Continuity & Derivability Tester at x₀ */}
              <div className="p-2.5 rounded-lg border space-y-1.5 text-[11px]" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold" style={{ color: theme.accent }}>Tester Continuité &amp; Dérivabilité en un point x₀</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>x₀ =</span>
                    <input
                      type="text"
                      value={pointX0}
                      onChange={(e) => setPointX0(e.target.value)}
                      className="w-16 px-1.5 py-0.5 rounded border font-mono text-center bg-transparent outline-none"
                      style={{ borderColor: theme.accent, background: theme.cardBg }}
                    />
                  </label>
                </div>
                {pointCheck && (
                  <div className="space-y-1 opacity-90">
                    <div><strong>Continuité :</strong> {pointCheck.continuityConclusion}</div>
                    <div><strong>Dérivabilité :</strong> {pointCheck.differentiabilityConclusion}</div>
                    <div><strong>Géométrie :</strong> {pointCheck.geometricInterpretation}</div>
                  </div>
                )}
              </div>

              {study.variationCode && <VariationTableBlockView code={study.variationCode} theme={theme} />}
            </div>
          )}

          {detailTab === 'steps' && study && (
            <div className="px-3 pb-3 space-y-2 max-h-80 overflow-y-auto">
              {[...study.steps, ...study.detailedDerivativeSteps, ...study.detailedIntegralSteps].map((st, idx) => (
                <div key={idx} className="p-2.5 rounded-lg border space-y-1" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px]" style={{ color: theme.heading }}>{st.title}</span>
                    {st.ruleBadge && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold" style={{ background: theme.accentSoft, color: theme.accent }}>
                        {st.ruleBadge}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] opacity-85">{st.detail}</div>
                  {st.tex && <MathBlockView tex={st.tex} theme={theme} />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface ParsedVariationSpec {
  xCols: string[];
  signLabel: string;
  varLabel: string;
  intervalSigns: string[];
  boundaryMarkers: string[];
  pointVals: string[];
  intervalArrows: string[];
  nPts: number;
  nIntervals: number;
}

export function parseVariationSpec(code: string): ParsedVariationSpec {
  let xCols = ['-∞', '0', '+∞'];
  let signLabel = "f'(x)";
  let signTokens = ['-', '0', '+'];
  let varLabel = 'f(x)';
  let varTokens = ['+∞', '↘', '0', '↗', '+∞'];

  const normalizeMathSym = (tok: string): string =>
    tok
      .replace(/^-inf$/i, '-∞')
      .replace(/^\+?inf$/i, '+∞')
      .replace(/^inf$/i, '∞')
      .replace(/\bpi\b/gi, 'π');

  for (const line of code.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const m = line.match(/^([^:]+):(.*)$/);
    if (!m) continue;
    const rawKey = m[1].trim();
    const keyLc = rawKey.toLowerCase();
    const vals = m[2].split(',').map((s) => normalizeMathSym(s.trim())).filter(Boolean);
    if (vals.length === 0) continue;
    if (keyLc === 'x') {
      xCols = vals;
    } else if (rawKey.includes("'") || keyLc.includes('sign')) {
      signLabel = rawKey;
      signTokens = vals;
    } else {
      varLabel = rawKey;
      varTokens = vals;
    }
  }

  const nPts = Math.max(2, xCols.length);
  const nIntervals = nPts - 1;

  const intervalSigns: string[] = [];
  const boundaryMarkers: string[] = new Array(nPts).fill('|');
  if (signTokens.length === nIntervals * 2 - 1) {
    for (let i = 0; i < nIntervals; i += 1) {
      intervalSigns.push(signTokens[i * 2] ?? '+');
      if (i < nIntervals - 1) {
        boundaryMarkers[i + 1] = signTokens[i * 2 + 1] || '|';
      }
    }
  } else if (signTokens.length >= nIntervals) {
    let sCursor = 0;
    for (let i = 0; i < nIntervals; i += 1) {
      intervalSigns.push(signTokens[sCursor++] ?? '+');
      if (i < nIntervals - 1 && sCursor < signTokens.length) {
        const nxt = signTokens[sCursor];
        if (nxt === '0' || nxt === '||' || nxt === '|') {
          boundaryMarkers[i + 1] = nxt;
          sCursor += 1;
        }
      }
    }
  } else {
    for (let i = 0; i < nIntervals; i += 1) {
      intervalSigns.push(signTokens[i] ?? '?');
    }
  }

  const pointVals: string[] = new Array(nPts).fill('');
  const intervalArrows: string[] = new Array(nIntervals).fill('→');
  const isArrowTok = (s: string) => {
    const l = s.toLowerCase();
    return s === '↗' || s === '/' || l === 'up' || s === '↘' || s === '\\' || l === 'down' || s === '→' || s === '///' || s === '//';
  };
  let ptIdx = 0;
  let arIdx = 0;
  for (const tok of varTokens) {
    if (isArrowTok(tok)) {
      if (arIdx < nIntervals) {
        const l = tok.toLowerCase();
        intervalArrows[arIdx] =
          tok === '///' || tok === '//'
            ? '///'
            : tok === '/' || tok === '↗' || l === 'up'
              ? '↗'
              : tok === '\\' || tok === '↘' || l === 'down'
                ? '↘'
                : '→';
        arIdx += 1;
      }
    } else if (ptIdx < nPts) {
      pointVals[ptIdx] = tok;
      ptIdx += 1;
    }
  }

  if (arIdx === 0) {
    for (let i = 0; i < nIntervals; i += 1) {
      intervalArrows[i] =
        intervalSigns[i] === '///' || intervalSigns[i] === '//'
          ? '///'
          : intervalSigns[i] === '+'
            ? '↗'
            : intervalSigns[i] === '-'
              ? '↘'
              : '→';
    }
  }

  return {
    xCols,
    signLabel,
    varLabel,
    intervalSigns,
    boundaryMarkers,
    pointVals,
    intervalArrows,
    nPts,
    nIntervals,
  };
}

export const VariationTableBlockView: React.FC<{ code: string; theme: NotesThemePreset }> = ({
  code,
  theme,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const parsed = useMemo(() => parseVariationSpec(code), [code]);

  const labelColW = 74;
  const colSpacing = 148;
  const edgePad = 36;
  const bodyW = Math.max(240, parsed.nIntervals * colSpacing + edgePad * 2);
  const w = labelColW + bodyW;
  const h = 190;
  const rowXEnd = 38;
  const rowSignEnd = 82;
  const yTop = 104;
  const yMid = 136;
  const yBot = 169;

  const colX = (i: number) => labelColW + edgePad + i * colSpacing;
  const pointY = (i: number): number => {
    const leftA = i > 0 ? parsed.intervalArrows[i - 1] : null;
    const rightA = i < parsed.nIntervals ? parsed.intervalArrows[i] : null;
    if (rightA === '↘' || leftA === '↗') {
      if (leftA === '↘' && rightA === '↘') return yMid;
      if (leftA === '↗' && rightA === '↗') return yMid;
      return yTop;
    }
    if (rightA === '↗' || leftA === '↘') {
      return yBot;
    }
    return yMid;
  };

  const markerId = `varArr-${uid}`;

  return (
    <div
      className="my-3 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border }}
    >
      <div
        className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border-b"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <Activity className="w-3.5 h-3.5" style={{ color: theme.accent }} />
        Tableau de Variations
      </div>
      <div className="p-3">
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto max-h-[360px] rounded-lg border"
          style={{ background: theme.appBg, borderColor: theme.border }}
        >
          <defs>
            <marker
              id={markerId}
              markerWidth="8"
              markerHeight="8"
              refX="6.5"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7.5 3.5, 0 7" fill={theme.heading} />
            </marker>
          </defs>

          <line x1={labelColW} y1={0} x2={labelColW} y2={h} stroke={theme.border} strokeWidth={1.6} />
          <line x1={0} y1={rowXEnd} x2={w} y2={rowXEnd} stroke={theme.border} strokeWidth={1.5} />
          <line x1={0} y1={rowSignEnd} x2={w} y2={rowSignEnd} stroke={theme.border} strokeWidth={1.5} />

          <text x={labelColW / 2} y={23} textAnchor="middle" fill={theme.accent} fontSize={13} fontWeight={700} fontStyle="italic">
            x
          </text>
          <text x={labelColW / 2} y={64} textAnchor="middle" fill={theme.accent} fontSize={13} fontWeight={700} fontStyle="italic">
            {parsed.signLabel}
          </text>
          <text x={labelColW / 2} y={139} textAnchor="middle" fill={theme.accent} fontSize={13} fontWeight={700} fontStyle="italic">
            {parsed.varLabel}
          </text>

          {parsed.xCols.map((xv, i) => {
            const cx = colX(i);
            const isInterior = i > 0 && i < parsed.nPts - 1;
            const bMark = parsed.boundaryMarkers[i];
            const isValueForbidden = (parsed.pointVals[i] || '').includes('||');
            return (
              <g key={`xcol-${i}`}>
                <text x={cx} y={23} textAnchor="middle" fill={theme.heading} fontSize={12.5} fontWeight={600} fontFamily="Consolas, monospace">
                  {xv}
                </text>
                {isInterior && bMark === '||' ? (
                  <>
                    <line x1={cx - 2.5} y1={rowXEnd} x2={cx - 2.5} y2={isValueForbidden ? h : rowSignEnd} stroke={theme.heading} strokeWidth={1.5} />
                    <line x1={cx + 2.5} y1={rowXEnd} x2={cx + 2.5} y2={isValueForbidden ? h : rowSignEnd} stroke={theme.heading} strokeWidth={1.5} />
                  </>
                ) : isInterior ? (
                  <>
                    <line x1={cx} y1={rowXEnd} x2={cx} y2={rowSignEnd} stroke={theme.border} strokeWidth={1.2} strokeDasharray="3 3" />
                    <line x1={cx} y1={rowSignEnd} x2={cx} y2={h} stroke={theme.border} strokeWidth={1} strokeOpacity={0.55} strokeDasharray="3 4" />
                    {bMark === '0' && (
                      <g>
                        <rect x={cx - 8} y={51} width={16} height={18} rx={4} fill={theme.appBg} />
                        <text x={cx} y={64} textAnchor="middle" fill={theme.heading} fontSize={12.5} fontWeight={700} fontFamily="Consolas, monospace">
                          0
                        </text>
                      </g>
                    )}
                  </>
                ) : null}
              </g>
            );
          })}

          {parsed.intervalSigns.map((s, i) => {
            const leftX = colX(i);
            const rightX = colX(i + 1);
            if (s === '///' || s === '//') {
              return (
                <g key={`sgn-hatch-${i}`} opacity={0.35}>
                  {[0.18, 0.36, 0.54, 0.72, 0.9].map((fPos) => {
                    const hx = leftX + (rightX - leftX) * fPos;
                    return (
                      <line key={fPos} x1={hx - 10} y1={rowSignEnd - 4} x2={hx + 10} y2={rowXEnd + 4} stroke={theme.muted} strokeWidth={1.2} />
                    );
                  })}
                </g>
              );
            }
            const midX = (leftX + rightX) / 2;
            const col = s === '+' ? '#10b981' : s === '-' ? '#ef4444' : theme.heading;
            return (
              <text key={`sgn-${i}`} x={midX} y={65} textAnchor="middle" fill={col} fontSize={15} fontWeight={700}>
                {s}
              </text>
            );
          })}

          {parsed.pointVals.map((pv, i) => {
            const cx = colX(i);
            const py = pointY(i);
            if (pv.includes('||')) {
              const [lLim, rLim] = pv.split('||', 2);
              const lIsHigh = parsed.intervalArrows[i - 1] === '↗';
              const rIsHigh = parsed.intervalArrows[i] === '↘';
              return (
                <g key={`pv-${i}`}>
                  <text x={cx - 10} y={lIsHigh ? yTop : yBot} textAnchor="end" fill={theme.heading} fontSize={12.5} fontWeight={600} fontFamily="Consolas, monospace">
                    {lLim.trim()}
                  </text>
                  <text x={cx + 10} y={rIsHigh ? yTop : yBot} textAnchor="start" fill={theme.heading} fontSize={12.5} fontWeight={600} fontFamily="Consolas, monospace">
                    {rLim.trim()}
                  </text>
                </g>
              );
            }
            return (
              <text key={`pv-${i}`} x={cx} y={py} textAnchor="middle" fill={theme.heading} fontSize={12.5} fontWeight={600} fontFamily="Consolas, monospace">
                {pv}
              </text>
            );
          })}

          {parsed.intervalArrows.map((arr, i) => {
            if (arr === '///') {
              const lx = colX(i) + 12;
              const rx = colX(i + 1) - 12;
              return (
                <g key={`arr-gap-${i}`} opacity={0.3}>
                  {[0.2, 0.4, 0.6, 0.8].map((fPos) => {
                    const hx = lx + (rx - lx) * fPos;
                    return (
                      <line key={fPos} x1={hx - 14} y1={yBot + 4} x2={hx + 14} y2={yTop - 4} stroke={theme.muted} strokeWidth={1.3} />
                    );
                  })}
                </g>
              );
            }
            const x1 = colX(i) + 22;
            const x2 = colX(i + 1) - 22;
            const y1 = (arr === '↘' ? yTop : arr === '↗' ? yBot : yMid) - 3;
            const y2 = (arr === '↘' ? yBot : arr === '↗' ? yTop : yMid) - 3;
            return (
              <line key={`arr-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={theme.heading} strokeWidth={1.8} markerEnd={`url(#${markerId})`} />
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export function parseCircuitSpec(code: string): Array<{ kind: string; val: string }> {
  const raw = code.split(/\r?\n/).join(' ');
  return raw
    .split(/--+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const cleaned = part.replace(/^\[|\]$/g, '');
      const [kindRaw, valRaw] = cleaned.includes(':') ? cleaned.split(':', 2) : [cleaned, ''];
      return { kind: kindRaw.trim().toUpperCase(), val: valRaw.trim() };
    });
}

export const CircuitDiagramBlockView: React.FC<{ code: string; theme: NotesThemePreset }> = ({
  code,
  theme,
}) => {
  const nodes = useMemo(() => parseCircuitSpec(code), [code]);
  const [toggledInputs, setToggledInputs] = useState<Record<string, 0 | 1>>({});
  const evaluated = useMemo(
    () => evaluateInteractiveCircuit(nodes, toggledInputs),
    [nodes, toggledInputs],
  );

  const step = 115;
  const w = Math.max(260, nodes.length * step + 40);
  const h = 110;

  return (
    <div
      className="my-3 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border }}
      data-interactive-circuit="1"
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-semibold border-b"
        style={{ borderColor: theme.border, color: theme.muted }}
      >
        <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
          <Cpu className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          Schéma Circuit / Logique Interactif
        </span>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
          {evaluated.analogSummary.map((item) => (
            <span
              key={item}
              className="px-1.5 py-0.5 rounded border"
              style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
            >
              {item}
            </span>
          ))}
          {evaluated.hasLogic && evaluated.outputSummary && (
            <span
              className="px-2 py-0.5 rounded font-bold"
              style={{
                background: evaluated.outputSummary.includes('(1)') ? 'rgba(16,185,129,0.16)' : theme.appBg,
                color: evaluated.outputSummary.includes('(1)') ? '#10b981' : theme.muted,
                border: `1px solid ${evaluated.outputSummary.includes('(1)') ? '#10b981' : theme.border}`,
              }}
            >
              {evaluated.outputSummary}
            </span>
          )}
        </div>
      </div>
      <div className="p-3">
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto max-h-[320px]">
          {nodes.map((node, i) => {
            const cx = 60 + i * step;
            const cy = 50;
            const bitState = evaluated.nodeStates[i];
            const wireBit = i < nodes.length - 1 ? evaluated.wireStates[i] : null;
            const isInputToggleable = node.kind === 'IN' || node.kind === 'SW' || (evaluated.hasLogic && node.kind === 'V');
            const wireColor = evaluated.hasLogic
              ? wireBit === 1
                ? '#10b981'
                : theme.muted
              : theme.accent;
            const strokeColor = evaluated.hasLogic
              ? bitState === 1
                ? '#10b981'
                : theme.border
              : theme.accent;
            return (
              <g
                key={i}
                onClick={
                  isInputToggleable
                    ? () => {
                        const key = `${i}:${node.val}`;
                        const cur = bitState ?? 1;
                        setToggledInputs((prev) => ({ ...prev, [key]: cur === 1 ? 0 : 1 }));
                      }
                    : undefined
                }
                style={{ cursor: isInputToggleable ? 'pointer' : 'default' }}
              >
                {i < nodes.length - 1 && (
                  <line x1={cx + 28} y1={cy} x2={cx + step - 28} y2={cy} stroke={wireColor} strokeWidth={wireBit === 1 ? 2.8 : 2} />
                )}
                {node.kind === 'R' ? (
                  <polyline
                    points={`${cx - 28},${cy} ${cx - 18},${cy - 10} ${cx - 8},${cy + 10} ${cx + 2},${cy - 10} ${cx + 12},${cy + 10} ${cx + 22},${cy - 10} ${cx + 28},${cy}`}
                    fill="none"
                    stroke={theme.heading}
                    strokeWidth={2}
                  />
                ) : node.kind === 'C' ? (
                  <g stroke={theme.heading} strokeWidth={2.2}>
                    <line x1={cx - 28} y1={cy} x2={cx - 5} y2={cy} />
                    <line x1={cx - 5} y1={cy - 14} x2={cx - 5} y2={cy + 14} />
                    <line x1={cx + 5} y1={cy - 14} x2={cx + 5} y2={cy + 14} />
                    <line x1={cx + 5} y1={cy} x2={cx + 28} y2={cy} />
                  </g>
                ) : node.kind === 'GND' ? (
                  <g stroke={theme.heading} strokeWidth={2}>
                    <line x1={cx} y1={cy - 10} x2={cx} y2={cy + 6} />
                    <line x1={cx - 14} y1={cy + 6} x2={cx + 14} y2={cy + 6} />
                    <line x1={cx - 9} y1={cy + 12} x2={cx + 9} y2={cy + 12} />
                    <line x1={cx - 4} y1={cy + 18} x2={cx + 4} y2={cy + 18} />
                  </g>
                ) : (
                  <g>
                    <rect
                      x={cx - 28}
                      y={cy - 16}
                      width={56}
                      height={32}
                      rx={node.kind === 'LED' || node.kind === 'V' ? 16 : 6}
                      fill={isInputToggleable && bitState === 1 ? 'rgba(16,185,129,0.20)' : theme.appBg}
                      stroke={strokeColor}
                      strokeWidth={2}
                    />
                    <text x={cx} y={cy + 4} textAnchor="middle" fill={theme.heading} fontSize={10.5} fontWeight={700}>
                      {node.kind}{evaluated.hasLogic && bitState !== null ? `=${bitState}` : ''}
                    </text>
                  </g>
                )}
                <text x={cx} y={cy + 34} textAnchor="middle" fill={theme.muted} fontSize={9.5} fontFamily="Consolas, monospace">
                  {isInputToggleable ? `${node.val || 'clic 0/1'}` : node.val}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

function renderPlotToSvgString(code: string): string {
  const parsed = parsePlotSpec(code);
  const w = 560;
  const h = 250;
  const pad = 30;
  const toSvgX = (x: number) => pad + ((x - parsed.xmin) / (parsed.xmax - parsed.xmin)) * (w - pad * 2);
  const toSvgY = (y: number) => h - pad - ((y - parsed.ymin) / (parsed.ymax - parsed.ymin)) * (h - pad * 2);
  const axisY = parsed.ymin <= 0 && parsed.ymax >= 0 ? toSvgY(0) : h - pad;
  const axisX = parsed.xmin <= 0 && parsed.xmax >= 0 ? toSvgX(0) : pad;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
  ];
  for (const frac of [0.25, 0.5, 0.75]) {
    const gx = (pad + frac * (w - pad * 2)).toFixed(1);
    const gy = (pad + frac * (h - pad * 2)).toFixed(1);
    parts.push(`<line x1="${gx}" y1="${pad}" x2="${gx}" y2="${h - pad}" stroke="#e2e8f0" stroke-dasharray="2 3"/>`);
    parts.push(`<line x1="${pad}" y1="${gy}" x2="${w - pad}" y2="${gy}" stroke="#e2e8f0" stroke-dasharray="2 3"/>`);
  }
  const exportAreaD = buildPlotAreaPolygonPath(parsed.area, toSvgX, toSvgY, axisY, pad, h);
  if (exportAreaD) {
    parts.push(`<path d="${exportAreaD}" fill="#10b981" fill-opacity="0.22" stroke="#10b981" stroke-width="1"/>`);
  }
  parts.push(`<line x1="${pad}" y1="${axisY.toFixed(1)}" x2="${w - pad}" y2="${axisY.toFixed(1)}" stroke="#64748b" stroke-width="1.4"/>`);
  parts.push(`<line x1="${axisX.toFixed(1)}" y1="${pad}" x2="${axisX.toFixed(1)}" y2="${h - pad}" stroke="#64748b" stroke-width="1.4"/>`);
  parts.push(`<text x="${w - pad + 5}" y="${(axisY + 4).toFixed(1)}" fill="#475569" font-size="10">x</text>`);
  parts.push(`<text x="${(axisX + 4).toFixed(1)}" y="${pad - 6}" fill="#475569" font-size="10">y</text>`);
  for (const c of parsed.curves) {
    const d = buildCurvePath(c.pts, toSvgX, toSvgY, h);
    parts.push(`<path d="${d}" fill="none" stroke="${c.color}" stroke-width="2.2" stroke-linecap="round"/>`);
  }
  if (parsed.derivPts) {
    const d = buildCurvePath(parsed.derivPts, toSvgX, toSvgY, h);
    parts.push(`<path d="${d}" fill="none" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5 4"/>`);
  }
  if (parsed.tangent) {
    const { x0, y0, slope } = parsed.tangent;
    const spanX = (parsed.xmax - parsed.xmin) * 0.35;
    parts.push(`<line x1="${toSvgX(x0 - spanX).toFixed(1)}" y1="${toSvgY(y0 - slope * spanX).toFixed(1)}" x2="${toSvgX(x0 + spanX).toFixed(1)}" y2="${toSvgY(y0 + slope * spanX).toFixed(1)}" stroke="#0284c7" stroke-width="1.8" stroke-dasharray="6 3"/>`);
    parts.push(`<circle cx="${toSvgX(x0).toFixed(1)}" cy="${toSvgY(y0).toFixed(1)}" r="4" fill="#0284c7"/>`);
  }
  const legend = parsed.curves.map((c) => c.expr).join(', ');
  parts.push(`<text x="12" y="16" fill="#0f172a" font-size="10.5" font-family="Consolas, monospace">${escXml(legend)}</text>`);
  parts.push('</svg>');
  return parts.join('');
}

function renderVariationToSvgString(code: string, uidIdx: number): string {
  const parsed = parseVariationSpec(code);
  const labelColW = 74;
  const colSpacing = 148;
  const edgePad = 36;
  const bodyW = Math.max(240, parsed.nIntervals * colSpacing + edgePad * 2);
  const w = labelColW + bodyW;
  const h = 190;
  const rowXEnd = 38;
  const rowSignEnd = 82;
  const yTop = 104;
  const yMid = 136;
  const yBot = 169;
  const colX = (i: number) => labelColW + edgePad + i * colSpacing;
  const pointY = (i: number): number => {
    const leftA = i > 0 ? parsed.intervalArrows[i - 1] : null;
    const rightA = i < parsed.nIntervals ? parsed.intervalArrows[i] : null;
    if (rightA === '↘' || leftA === '↗') {
      if (leftA === '↘' && rightA === '↘') return yMid;
      if (leftA === '↗' && rightA === '↗') return yMid;
      return yTop;
    }
    if (rightA === '↗' || leftA === '↘') return yBot;
    return yMid;
  };
  const markerId = `sciVarArr-${uidIdx}`;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
    `<defs><marker id="${markerId}" markerWidth="8" markerHeight="8" refX="6.5" refY="3.5" orient="auto"><polygon points="0 0, 7.5 3.5, 0 7" fill="#0f172a"/></marker></defs>`,
    `<line x1="${labelColW}" y1="0" x2="${labelColW}" y2="${h}" stroke="#94a3b8" stroke-width="1.5"/>`,
    `<line x1="0" y1="${rowXEnd}" x2="${w}" y2="${rowXEnd}" stroke="#94a3b8" stroke-width="1.5"/>`,
    `<line x1="0" y1="${rowSignEnd}" x2="${w}" y2="${rowSignEnd}" stroke="#94a3b8" stroke-width="1.5"/>`,
    `<text x="${labelColW / 2}" y="23" text-anchor="middle" fill="#dc2626" font-size="13" font-weight="700" font-style="italic">x</text>`,
    `<text x="${labelColW / 2}" y="64" text-anchor="middle" fill="#dc2626" font-size="13" font-weight="700" font-style="italic">${escXml(parsed.signLabel)}</text>`,
    `<text x="${labelColW / 2}" y="139" text-anchor="middle" fill="#dc2626" font-size="13" font-weight="700" font-style="italic">${escXml(parsed.varLabel)}</text>`,
  ];
  parsed.xCols.forEach((xv, i) => {
    const cx = colX(i);
    const isInt = i > 0 && i < parsed.nPts - 1;
    const bm = parsed.boundaryMarkers[i];
    const isForb = (parsed.pointVals[i] || '').includes('||');
    parts.push(`<text x="${cx}" y="23" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="600" font-family="Consolas, monospace">${escXml(xv)}</text>`);
    if (isInt && bm === '||') {
      const yBtm = isForb ? h : rowSignEnd;
      parts.push(`<line x1="${cx - 2.5}" y1="${rowXEnd}" x2="${cx - 2.5}" y2="${yBtm}" stroke="#0f172a" stroke-width="1.5"/>`);
      parts.push(`<line x1="${cx + 2.5}" y1="${rowXEnd}" x2="${cx + 2.5}" y2="${yBtm}" stroke="#0f172a" stroke-width="1.5"/>`);
    } else if (isInt) {
      parts.push(`<line x1="${cx}" y1="${rowXEnd}" x2="${cx}" y2="${h}" stroke="#cbd5e1" stroke-dasharray="3 3"/>`);
      if (bm === '0') {
        parts.push(`<rect x="${cx - 8}" y="51" width="16" height="18" rx="4" fill="#f8fafc"/><text x="${cx}" y="64" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="700">0</text>`);
      }
    }
  });
  parsed.intervalSigns.forEach((s, i) => {
    const lx = colX(i);
    const rx = colX(i + 1);
    if (s === '///' || s === '//') {
      for (const fp of [0.2, 0.4, 0.6, 0.8]) {
        const hx = lx + (rx - lx) * fp;
        parts.push(`<line x1="${hx - 10}" y1="${rowSignEnd - 4}" x2="${hx + 10}" y2="${rowXEnd + 4}" stroke="#94a3b8" stroke-width="1.2"/>`);
      }
    } else {
      const col = s === '+' ? '#059669' : s === '-' ? '#dc2626' : '#0f172a';
      parts.push(`<text x="${(lx + rx) / 2}" y="65" text-anchor="middle" fill="${col}" font-size="15" font-weight="700">${escXml(s)}</text>`);
    }
  });
  parsed.pointVals.forEach((pv, i) => {
    const cx = colX(i);
    const py = pointY(i);
    if (pv.includes('||')) {
      const [ll, rl] = pv.split('||', 2);
      const lHigh = parsed.intervalArrows[i - 1] === '↗';
      const rHigh = parsed.intervalArrows[i] === '↘';
      parts.push(`<text x="${cx - 10}" y="${lHigh ? yTop : yBot}" text-anchor="end" fill="#0f172a" font-size="12.5" font-weight="600" font-family="Consolas, monospace">${escXml(ll.trim())}</text>`);
      parts.push(`<text x="${cx + 10}" y="${rHigh ? yTop : yBot}" text-anchor="start" fill="#0f172a" font-size="12.5" font-weight="600" font-family="Consolas, monospace">${escXml(rl.trim())}</text>`);
    } else {
      parts.push(`<text x="${cx}" y="${py}" text-anchor="middle" fill="#0f172a" font-size="12.5" font-weight="600" font-family="Consolas, monospace">${escXml(pv)}</text>`);
    }
  });
  parsed.intervalArrows.forEach((arr, i) => {
    if (arr === '///') {
      const lx = colX(i) + 12;
      const rx = colX(i + 1) - 12;
      for (const fp of [0.25, 0.5, 0.75]) {
        const hx = lx + (rx - lx) * fp;
        parts.push(`<line x1="${hx - 14}" y1="${yBot + 4}" x2="${hx + 14}" y2="${yTop - 4}" stroke="#94a3b8" stroke-width="1.3"/>`);
      }
      return;
    }
    const x1 = colX(i) + 22;
    const x2 = colX(i + 1) - 22;
    const y1 = (arr === '↘' ? yTop : arr === '↗' ? yBot : yMid) - 3;
    const y2 = (arr === '↘' ? yBot : arr === '↗' ? yTop : yMid) - 3;
    parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#0f172a" stroke-width="1.8" marker-end="url(#${markerId})"/>`);
  });
  parts.push('</svg>');
  return parts.join('');
}

function renderCircuitToSvgString(code: string): string {
  const nodes = parseCircuitSpec(code);
  const step = 115;
  const w = Math.max(260, nodes.length * step + 40);
  const h = 104;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
  ];
  nodes.forEach((node, i) => {
    const cx = 60 + i * step;
    const cy = 50;
    if (i < nodes.length - 1) {
      parts.push(`<line x1="${cx + 28}" y1="${cy}" x2="${cx + step - 28}" y2="${cy}" stroke="#2563eb" stroke-width="2"/>`);
    }
    if (node.kind === 'R') {
      parts.push(`<polyline points="${cx - 28},${cy} ${cx - 18},${cy - 10} ${cx - 8},${cy + 10} ${cx + 2},${cy - 10} ${cx + 12},${cy + 10} ${cx + 22},${cy - 10} ${cx + 28},${cy}" fill="none" stroke="#0f172a" stroke-width="2"/>`);
    } else if (node.kind === 'C') {
      parts.push(`<line x1="${cx - 28}" y1="${cy}" x2="${cx - 5}" y2="${cy}" stroke="#0f172a" stroke-width="2"/><line x1="${cx - 5}" y1="${cy - 14}" x2="${cx - 5}" y2="${cy + 14}" stroke="#0f172a" stroke-width="2"/><line x1="${cx + 5}" y1="${cy - 14}" x2="${cx + 5}" y2="${cy + 14}" stroke="#0f172a" stroke-width="2"/><line x1="${cx + 5}" y1="${cy}" x2="${cx + 28}" y2="${cy}" stroke="#0f172a" stroke-width="2"/>`);
    } else if (node.kind === 'GND') {
      parts.push(`<line x1="${cx}" y1="${cy - 10}" x2="${cx}" y2="${cy + 6}" stroke="#0f172a" stroke-width="2"/><line x1="${cx - 14}" y1="${cy + 6}" x2="${cx + 14}" y2="${cy + 6}" stroke="#0f172a" stroke-width="2"/><line x1="${cx - 9}" y1="${cy + 12}" x2="${cx + 9}" y2="${cy + 12}" stroke="#0f172a" stroke-width="2"/><line x1="${cx - 4}" y1="${cy + 18}" x2="${cx + 4}" y2="${cy + 18}" stroke="#0f172a" stroke-width="2"/>`);
    } else {
      const rx = node.kind === 'LED' || node.kind === 'V' ? 16 : 6;
      parts.push(`<rect x="${cx - 28}" y="${cy - 16}" width="56" height="32" rx="${rx}" fill="#ffffff" stroke="#2563eb" stroke-width="1.8"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="#0f172a" font-size="11" font-weight="700">${escXml(node.kind)}</text>`);
    }
    if (node.val) {
      parts.push(`<text x="${cx}" y="${cy + 34}" text-anchor="middle" fill="#475569" font-size="10" font-family="Consolas, monospace">${escXml(node.val)}</text>`);
    }
  });
  parts.push('</svg>');
  return parts.join('');
}

interface ParsedPlot3DSpec {
  expr: string;
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  zmin: number;
  zmax: number;
  gridN: number;
  grid: Array<Array<{ x: number; y: number; z: number | null }>>;
}

export function parsePlot3DSpec(code: string): ParsedPlot3DSpec {
  let xmin = -3;
  let xmax = 3;
  let ymin = -3;
  let ymax = 3;
  let gridN = 18;
  let expr = 'sin(sqrt(x^2 + y^2))';

  for (const raw of code.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const mRange = raw.match(/^(xmin|xmax|ymin|ymax|grid|steps)\s*=\s*(.+)$/i);
    if (mRange) {
      const v = evalSafeMathExpression(mRange[2].trim(), 0);
      const k = mRange[1].toLowerCase();
      if (v !== null) {
        if (k === 'xmin') xmin = v;
        else if (k === 'xmax') xmax = v;
        else if (k === 'ymin') ymin = v;
        else if (k === 'ymax') ymax = v;
        else gridN = Math.max(8, Math.min(28, Math.round(v)));
      }
      continue;
    }
    const mExpr = raw.match(/^(?:z(?:\s*\(\s*x\s*,\s*y\s*\))?\s*=\s*)?(.+)$/i);
    if (mExpr && mExpr[1].trim()) {
      expr = mExpr[1].trim();
    }
  }
  if (xmax <= xmin) xmax = xmin + 6;
  if (ymax <= ymin) ymax = ymin + 6;

  const grid: Array<Array<{ x: number; y: number; z: number | null }>> = [];
  let zmin = Infinity;
  let zmax = -Infinity;

  for (let i = 0; i <= gridN; i += 1) {
    const row: Array<{ x: number; y: number; z: number | null }> = [];
    const x = xmin + (i / gridN) * (xmax - xmin);
    for (let j = 0; j <= gridN; j += 1) {
      const y = ymin + (j / gridN) * (ymax - ymin);
      const z = evalSafeMathVars(expr, { x, y });
      const validZ = z !== null && Number.isFinite(z) && Math.abs(z) < 1e4 ? z : null;
      if (validZ !== null) {
        if (validZ < zmin) zmin = validZ;
        if (validZ > zmax) zmax = validZ;
      }
      row.push({ x, y, z: validZ });
    }
    grid.push(row);
  }
  if (!Number.isFinite(zmin) || !Number.isFinite(zmax)) {
    zmin = -1;
    zmax = 1;
  } else if (Math.abs(zmax - zmin) < 1e-6) {
    zmin -= 1;
    zmax += 1;
  }

  return { expr, xmin, xmax, ymin, ymax, zmin, zmax, gridN, grid };
}

function project3DGrid(
  spec: ParsedPlot3DSpec,
  yawDeg: number,
  pitchDeg: number,
  scaleFactor: number,
  w: number,
  h: number,
) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const projectPt = (x: number, y: number, z: number) => {
    const nx = ((x - spec.xmin) / (spec.xmax - spec.xmin)) * 2 - 1;
    const ny = ((y - spec.ymin) / (spec.ymax - spec.ymin)) * 2 - 1;
    const nz = ((z - spec.zmin) / (spec.zmax - spec.zmin)) * 1.4 - 0.7;
    const rx = nx * cy - ny * sy;
    const ry = nx * sy + ny * cy;
    const rz = nz;
    const py = ry * cp - rz * sp;
    const pz = ry * sp + rz * cp;
    const dist = 3.2;
    const persp = dist / Math.max(0.8, dist - py * 0.55);
    const scale = Math.min(w, h) * 0.34 * scaleFactor * persp;
    return {
      sx: w / 2 + rx * scale,
      sy: h / 2 - pz * scale,
      depth: py,
    };
  };

  interface Quad3D {
    points: string;
    fill: string;
    stroke: string;
    depth: number;
  }
  const quads: Quad3D[] = [];
  const n = spec.gridN;

  const heightColor = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    const r = Math.round(37 + c * 202);
    const g = Math.round(99 + (1 - Math.abs(c - 0.5) * 2) * 120);
    const b = Math.round(235 - c * 175);
    return `rgb(${r},${g},${b})`;
  };

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const p00 = spec.grid[i][j];
      const p10 = spec.grid[i + 1][j];
      const p11 = spec.grid[i + 1][j + 1];
      const p01 = spec.grid[i][j + 1];
      if (p00.z === null || p10.z === null || p11.z === null || p01.z === null) continue;
      const s00 = projectPt(p00.x, p00.y, p00.z);
      const s10 = projectPt(p10.x, p10.y, p10.z);
      const s11 = projectPt(p11.x, p11.y, p11.z);
      const s01 = projectPt(p01.x, p01.y, p01.z);
      const avgZ = (p00.z + p10.z + p11.z + p01.z) / 4;
      const normZ = (avgZ - spec.zmin) / (spec.zmax - spec.zmin);
      const avgDepth = (s00.depth + s10.depth + s11.depth + s01.depth) / 4;
      quads.push({
        points: `${s00.sx.toFixed(1)},${s00.sy.toFixed(1)} ${s10.sx.toFixed(1)},${s10.sy.toFixed(1)} ${s11.sx.toFixed(1)},${s11.sy.toFixed(1)} ${s01.sx.toFixed(1)},${s01.sy.toFixed(1)}`,
        fill: heightColor(normZ),
        stroke: 'rgba(15,23,42,0.42)',
        depth: avgDepth,
      });
    }
  }
  quads.sort((a, b) => a.depth - b.depth);

  const origin = projectPt(spec.xmin, spec.ymin, spec.zmin);
  const axisXEnd = projectPt(spec.xmax, spec.ymin, spec.zmin);
  const axisYEnd = projectPt(spec.xmin, spec.ymax, spec.zmin);
  const axisZEnd = projectPt(spec.xmin, spec.ymin, spec.zmax);

  return { quads, origin, axisXEnd, axisYEnd, axisZEnd };
}

export const Plot3DBlockView: React.FC<{ code: string; theme: NotesThemePreset }> = ({
  code,
  theme,
}) => {
  const [yaw, setYaw] = useState(-38);
  const [pitch, setPitch] = useState(26);
  const [zoom, setZoom] = useState(1);
  const [showTable, setShowTable] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const parsed = useMemo(() => parsePlot3DSpec(code), [code]);
  const w = 560;
  const h = 300;
  const projected = useMemo(
    () => project3DGrid(parsed, yaw, pitch, zoom, w, h),
    [parsed, yaw, pitch, zoom],
  );

  const sampleIndices = useMemo(() => {
    const n = parsed.gridN;
    const step = Math.max(1, Math.floor(n / 4));
    const idx: number[] = [];
    for (let k = 0; k <= n; k += step) idx.push(k);
    if (idx[idx.length - 1] !== n) idx.push(n);
    return idx;
  }, [parsed.gridN]);

  return (
    <div className="my-2 rounded-xl border overflow-hidden" style={{ background: theme.cardBg, borderColor: theme.border }}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] border-b" style={{ borderColor: theme.border, color: theme.muted }}>
        <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
          <Box className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          Surface 3D Interactive (z = f(x, y))
        </span>
        <div className="flex items-center gap-2 text-[10.5px]">
          <code className="font-mono" style={{ color: theme.text }}>z = {parsed.expr}</code>
          <span className="opacity-75">z ∈ [{parsed.zmin.toFixed(2)} ; {parsed.zmax.toFixed(2)}]</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
            className="px-1.5 py-0.5 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Zoom +"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="px-1.5 py-0.5 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Zoom -"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => { setYaw(-38); setPitch(26); setZoom(1); }}
            className="p-1 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
            title="Réinitialiser l'orientation 3D"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="p-2.5">
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          className="w-full max-w-full cursor-grab active:cursor-grabbing select-none rounded-lg"
          style={{ background: theme.appBg }}
          onMouseDown={(e) => {
            dragStartRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
          }}
          onMouseMove={(e) => {
            if (!dragStartRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            setYaw(dragStartRef.current.yaw + dx * 0.6);
            setPitch(Math.max(-85, Math.min(85, dragStartRef.current.pitch + dy * 0.5)));
          }}
          onMouseUp={() => { dragStartRef.current = null; }}
          onMouseLeave={() => { dragStartRef.current = null; }}
        >
          {/* 3D Axes */}
          <line x1={projected.origin.sx} y1={projected.origin.sy} x2={projected.axisXEnd.sx} y2={projected.axisXEnd.sy} stroke="#ef4444" strokeWidth={1.5} />
          <text x={projected.axisXEnd.sx + 4} y={projected.axisXEnd.sy} fill="#ef4444" fontSize={10} fontWeight={700}>X ({parsed.xmax.toFixed(1)})</text>
          <line x1={projected.origin.sx} y1={projected.origin.sy} x2={projected.axisYEnd.sx} y2={projected.axisYEnd.sy} stroke="#10b981" strokeWidth={1.5} />
          <text x={projected.axisYEnd.sx + 4} y={projected.axisYEnd.sy} fill="#10b981" fontSize={10} fontWeight={700}>Y ({parsed.ymax.toFixed(1)})</text>
          <line x1={projected.origin.sx} y1={projected.origin.sy} x2={projected.axisZEnd.sx} y2={projected.axisZEnd.sy} stroke="#38bdf8" strokeWidth={1.5} />
          <text x={projected.axisZEnd.sx + 4} y={projected.axisZEnd.sy} fill="#38bdf8" fontSize={10} fontWeight={700}>Z ({parsed.zmax.toFixed(1)})</text>

          {/* Painter-sorted quads */}
          {projected.quads.map((q, idx) => (
            <polygon
              key={idx}
              points={q.points}
              fill={q.fill}
              fillOpacity={0.82}
              stroke={q.stroke}
              strokeWidth={0.7}
            />
          ))}
          <text x={12} y={h - 10} fill={theme.muted} fontSize={10}>
            Glisser à la souris pour pivoter 3D (Yaw {Math.round(yaw)}°, Pitch {Math.round(pitch)}°)
          </text>
        </svg>
      </div>

      <div className="px-3 py-1.5 border-t text-xs" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer"
          style={{ borderColor: theme.border, color: showTable ? theme.accent : theme.text }}
        >
          <Table2 className="w-3 h-3" /> Tableau de valeurs f(x, y)
          {showTable ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showTable && (
          <div className="mt-2 overflow-x-auto pb-1">
            <table className="text-[10.5px] font-mono border-collapse border rounded" style={{ borderColor: theme.border }}>
              <thead>
                <tr style={{ background: theme.cardBg }}>
                  <th className="px-2 py-1 border-b border-r" style={{ borderColor: theme.border }}>x \ y</th>
                  {sampleIndices.map((j) => (
                    <th key={j} className="px-2 py-1 border-b border-r" style={{ borderColor: theme.border }}>
                      {parsed.grid[0][j].y.toFixed(2)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sampleIndices.map((i) => (
                  <tr key={i} style={{ background: theme.appBg }}>
                    <td className="px-2 py-1 border-b border-r font-bold" style={{ borderColor: theme.border, color: theme.accent }}>
                      {parsed.grid[i][0].x.toFixed(2)}
                    </td>
                    {sampleIndices.map((j) => {
                      const zv = parsed.grid[i][j].z;
                      return (
                        <td key={j} className="px-2 py-1 border-b border-r text-center" style={{ borderColor: theme.border }}>
                          {zv === null ? '∄' : zv.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

interface ParsedChartSpec {
  type: 'bar' | 'pie' | 'line' | 'scatter';
  title: string;
  xlabel: string;
  ylabel: string;
  showRegression: boolean;
  points: Array<{ label: string; x: number; y: number; color: string }>;
  reg: { a: number; b: number; r2: number } | null;
  meanY: number;
  minY: number;
  maxY: number;
}

export function parseDataChartSpec(code: string): ParsedChartSpec {
  let type: 'bar' | 'pie' | 'line' | 'scatter' = 'bar';
  let title = 'Graphique de données';
  let xlabel = '';
  let ylabel = '';
  let regressionFlag: boolean | null = null;
  const points: Array<{ label: string; x: number; y: number; color: string }> = [];

  for (const raw of code.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const mType = raw.match(/^(?:type|kind|mode)\s*[:=]\s*(bar|bars|pie|camembert|secteur|line|courbe|scatter|nuage|tp)$/i);
    if (mType) {
      const k = mType[1].toLowerCase();
      if (k.startsWith('pie') || k.startsWith('cam') || k.startsWith('sec')) type = 'pie';
      else if (k.startsWith('lin') || k.startsWith('cour')) type = 'line';
      else if (k.startsWith('scat') || k.startsWith('nua') || k === 'tp') type = 'scatter';
      else type = 'bar';
      continue;
    }
    const mTitle = raw.match(/^(?:title|titre)\s*[:=]\s*(.+)$/i);
    if (mTitle) { title = mTitle[1].trim(); continue; }
    const mXl = raw.match(/^xlabel\s*[:=]\s*(.+)$/i);
    if (mXl) { xlabel = mXl[1].trim(); continue; }
    const mYl = raw.match(/^ylabel\s*[:=]\s*(.+)$/i);
    if (mYl) { ylabel = mYl[1].trim(); continue; }
    const mReg = raw.match(/^(?:regression|reg)\s*[:=]\s*(true|false|1|0|oui|non)$/i);
    if (mReg) {
      regressionFlag = ['true', '1', 'oui'].includes(mReg[1].toLowerCase());
      continue;
    }
    const sep = raw.includes(';') ? ';' : raw.includes(',') ? ',' : raw.includes(':') ? ':' : raw.includes('|') ? '|' : null;
    if (!sep) continue;
    const parts = raw.split(sep).map((s) => s.trim());
    if (parts.length < 2) continue;
    const yVal = parseFloat(parts[1].replace(',', '.'));
    if (!Number.isFinite(yVal)) continue; // skip header row cleanly
    const xMaybe = parseFloat(parts[0].replace(',', '.'));
    const xVal = Number.isFinite(xMaybe) ? xMaybe : points.length + 1;
    points.push({
      label: parts[0],
      x: xVal,
      y: yVal,
      color: CURVE_PALETTE[points.length % CURVE_PALETTE.length],
    });
  }

  if (points.length === 0) {
    points.push(
      { label: 'Mesure 1', x: 1, y: 12, color: CURVE_PALETTE[0] },
      { label: 'Mesure 2', x: 2, y: 24, color: CURVE_PALETTE[1] },
      { label: 'Mesure 3', x: 3, y: 37, color: CURVE_PALETTE[2] },
      { label: 'Mesure 4', x: 4, y: 49, color: CURVE_PALETTE[3] },
    );
  }

  const showRegression = regressionFlag ?? type === 'scatter';
  let reg: ParsedChartSpec['reg'] = null;
  if (showRegression && points.length >= 2) {
    const n = points.length;
    const sumX = points.reduce((s, p) => s + p.x, 0);
    const sumY = points.reduce((s, p) => s + p.y, 0);
    const meanX = sumX / n;
    const meanYVal = sumY / n;
    let num = 0;
    let denX = 0;
    let denY = 0;
    for (const p of points) {
      const dx = p.x - meanX;
      const dy = p.y - meanYVal;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    if (denX > 1e-12) {
      const a = num / denX;
      const b = meanYVal - a * meanX;
      const r2 = denY > 1e-12 ? (num * num) / (denX * denY) : 1;
      reg = { a, b, r2 };
    }
  }

  const ys = points.map((p) => p.y);
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  return {
    type,
    title,
    xlabel,
    ylabel,
    showRegression,
    points,
    reg,
    meanY,
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

export const DataChartBlockView: React.FC<{ code: string; theme: NotesThemePreset }> = ({
  code,
  theme,
}) => {
  const [showData, setShowData] = useState(false);
  const parsed = useMemo(() => parseDataChartSpec(code), [code]);
  const w = 560;
  const h = 240;
  const padL = 48;
  const padR = 24;
  const padT = 26;
  const padB = 42;

  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xs = parsed.points.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const spanX = Math.max(1e-6, maxX - minX);
  const minY = parsed.type === 'bar' ? Math.min(0, parsed.minY) : parsed.minY;
  const maxY = parsed.type === 'bar' ? Math.max(0, parsed.maxY) : parsed.maxY;
  const spanY = Math.max(1e-6, maxY - minY);

  const toX = (x: number) => padL + ((x - minX) / spanX) * plotW;
  const toY = (y: number) => padT + plotH - ((y - minY) / spanY) * plotH;

  return (
    <div className="my-2 rounded-xl border overflow-hidden" style={{ background: theme.cardBg, borderColor: theme.border }}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] border-b" style={{ borderColor: theme.border, color: theme.muted }}>
        <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider">
          <BarChart3 className="w-3.5 h-3.5" style={{ color: theme.accent }} />
          {parsed.title}
        </span>
        {parsed.reg && (
          <span className="font-mono text-[10.5px] px-2 py-0.5 rounded" style={{ background: theme.accentSoft, color: theme.accent }}>
            y = {parsed.reg.a.toFixed(3)}x {parsed.reg.b >= 0 ? '+' : '−'} {Math.abs(parsed.reg.b).toFixed(3)} · R² = {parsed.reg.r2.toFixed(4)}
          </span>
        )}
      </div>

      <div className="p-2.5 overflow-x-auto">
        {parsed.type === 'pie' ? (() => {
          const total = parsed.points.reduce((s, p) => s + Math.max(0, p.y), 0) || 1;
          let accAngle = -Math.PI / 2;
          const cx = 140;
          const cy = h / 2;
          const r = 82;
          return (
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto max-h-[360px] rounded-lg" style={{ background: theme.appBg }}>
              {parsed.points.map((pt, idx) => {
                const frac = Math.max(0, pt.y) / total;
                const angle = frac * Math.PI * 2;
                const x1 = cx + r * Math.cos(accAngle);
                const y1 = cy + r * Math.sin(accAngle);
                accAngle += angle;
                const x2 = cx + r * Math.cos(accAngle);
                const y2 = cy + r * Math.sin(accAngle);
                const large = angle > Math.PI ? 1 : 0;
                const d =
                  parsed.points.length === 1
                    ? `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy}`
                    : `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
                return (
                  <g key={idx}>
                    <path d={d} fill={pt.color} stroke={theme.appBg} strokeWidth={1.5} />
                    <rect x={260} y={24 + idx * 22} width={12} height={12} rx={3} fill={pt.color} />
                    <text x={280} y={34 + idx * 22} fill={theme.text} fontSize={11}>
                      {pt.label} : {pt.y} ({(frac * 100).toFixed(1)}%)
                    </text>
                  </g>
                );
              })}
              <circle cx={cx} cy={cy} r={34} fill={theme.appBg} />
              <text x={cx} y={cy + 4} textAnchor="middle" fill={theme.heading} fontSize={11} fontWeight={700}>
                {total.toFixed(1)}
              </text>
            </svg>
          );
        })() : (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="w-full h-auto max-h-[360px] rounded-lg" style={{ background: theme.appBg }}>
            {[0.25, 0.5, 0.75].map((f) => {
              const gy = padT + f * plotH;
              const yVal = maxY - f * spanY;
              return (
                <g key={f}>
                  <line x1={padL} y1={gy} x2={w - padR} y2={gy} stroke={theme.border} strokeOpacity={0.35} strokeDasharray="2 3" />
                  <text x={padL - 5} y={gy + 3} textAnchor="end" fill={theme.muted} fontSize={9} fontFamily="Consolas, monospace">
                    {yVal.toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke={theme.border} strokeWidth={1.5} />
            <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke={theme.border} strokeWidth={1.5} />
            {parsed.xlabel && (
              <text x={padL + plotW / 2} y={h - 6} textAnchor="middle" fill={theme.muted} fontSize={10}>
                {parsed.xlabel}
              </text>
            )}
            {parsed.ylabel && (
              <text x={12} y={padT - 8} fill={theme.muted} fontSize={10}>
                {parsed.ylabel}
              </text>
            )}

            {parsed.type === 'bar' && parsed.points.map((pt, idx) => {
              const slotW = plotW / parsed.points.length;
              const bw = Math.max(10, Math.min(48, slotW * 0.65));
              const bx = padL + idx * slotW + (slotW - bw) / 2;
              const by = toY(pt.y);
              const baseY = toY(0);
              const bh = Math.max(2, Math.abs(baseY - by));
              return (
                <g key={idx}>
                  <rect x={bx} y={Math.min(by, baseY)} width={bw} height={bh} rx={4} fill={pt.color} fillOpacity={0.85} />
                  <text x={bx + bw / 2} y={Math.min(by, baseY) - 4} textAnchor="middle" fill={theme.text} fontSize={9.5} fontFamily="Consolas, monospace">
                    {pt.y}
                  </text>
                  <text x={bx + bw / 2} y={padT + plotH + 14} textAnchor="middle" fill={theme.muted} fontSize={9.5}>
                    {pt.label.slice(0, 10)}
                  </text>
                </g>
              );
            })}

            {(parsed.type === 'line' || parsed.type === 'scatter') && (
              <>
                {parsed.type === 'line' && (
                  <polyline
                    fill="none"
                    stroke={theme.accent}
                    strokeWidth={2.2}
                    points={parsed.points.map((p) => `${toX(p.x).toFixed(1)},${toY(p.y).toFixed(1)}`).join(' ')}
                  />
                )}
                {parsed.reg && (
                  <line
                    x1={toX(minX)}
                    y1={toY(parsed.reg.a * minX + parsed.reg.b)}
                    x2={toX(maxX)}
                    y2={toY(parsed.reg.a * maxX + parsed.reg.b)}
                    stroke="#f59e0b"
                    strokeWidth={1.8}
                    strokeDasharray="5 4"
                  />
                )}
                {parsed.points.map((pt, idx) => (
                  <g key={idx}>
                    <circle cx={toX(pt.x)} cy={toY(pt.y)} r={4.5} fill={pt.color} stroke={theme.appBg} strokeWidth={1.5} />
                    <text x={toX(pt.x)} y={padT + plotH + 14} textAnchor="middle" fill={theme.muted} fontSize={9} fontFamily="Consolas, monospace">
                      {pt.label.slice(0, 8)}
                    </text>
                  </g>
                ))}
              </>
            )}
          </svg>
        )}
      </div>

      <div className="px-3 py-1.5 border-t text-xs" style={{ borderColor: theme.border, background: theme.sidebarBg }}>
        <button
          type="button"
          onClick={() => setShowData((v) => !v)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer"
          style={{ borderColor: theme.border, color: showData ? theme.accent : theme.text }}
        >
          <Table2 className="w-3 h-3" /> Tableau de mesures &amp; Statistiques
          {showData ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showData && (
          <div className="mt-2 space-y-2">
            <div className="flex flex-wrap gap-2 text-[10.5px]">
              <span className="px-2 py-0.5 rounded border" style={{ borderColor: theme.border, background: theme.appBg }}>
                Moyenne : <strong>{parsed.meanY.toFixed(3)}</strong>
              </span>
              <span className="px-2 py-0.5 rounded border" style={{ borderColor: theme.border, background: theme.appBg }}>
                Min / Max : <strong>{parsed.minY} / {parsed.maxY}</strong>
              </span>
              {parsed.reg && (
                <span className="px-2 py-0.5 rounded border font-mono" style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}>
                  Régression : y = {parsed.reg.a.toFixed(4)}x + {parsed.reg.b.toFixed(4)} (R² = {parsed.reg.r2.toFixed(4)})
                </span>
              )}
            </div>
            <table className="w-full text-[11px] font-mono border-collapse border rounded" style={{ borderColor: theme.border }}>
              <thead>
                <tr style={{ background: theme.cardBg }}>
                  <th className="px-2 py-1 border-b border-r text-left" style={{ borderColor: theme.border }}>Étiquette / X</th>
                  <th className="px-2 py-1 border-b text-right" style={{ borderColor: theme.border }}>Valeur / Y</th>
                </tr>
              </thead>
              <tbody>
                {parsed.points.map((pt, i) => (
                  <tr key={i} style={{ background: theme.appBg }}>
                    <td className="px-2 py-1 border-b border-r" style={{ borderColor: theme.border }}>{pt.label}</td>
                    <td className="px-2 py-1 border-b text-right font-semibold" style={{ borderColor: theme.border, color: theme.accent }}>{pt.y}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

function renderPlot3dToSvgString(code: string): string {
  const parsed = parsePlot3DSpec(code);
  const w = 560;
  const h = 300;
  const projected = project3DGrid(parsed, -38, 26, 1, w, h);
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
    `<line x1="${projected.origin.sx.toFixed(1)}" y1="${projected.origin.sy.toFixed(1)}" x2="${projected.axisXEnd.sx.toFixed(1)}" y2="${projected.axisXEnd.sy.toFixed(1)}" stroke="#ef4444" stroke-width="1.5"/>`,
    `<line x1="${projected.origin.sx.toFixed(1)}" y1="${projected.origin.sy.toFixed(1)}" x2="${projected.axisYEnd.sx.toFixed(1)}" y2="${projected.axisYEnd.sy.toFixed(1)}" stroke="#10b981" stroke-width="1.5"/>`,
    `<line x1="${projected.origin.sx.toFixed(1)}" y1="${projected.origin.sy.toFixed(1)}" x2="${projected.axisZEnd.sx.toFixed(1)}" y2="${projected.axisZEnd.sy.toFixed(1)}" stroke="#0284c7" stroke-width="1.5"/>`,
  ];
  for (const q of projected.quads) {
    parts.push(`<polygon points="${q.points}" fill="${q.fill}" fill-opacity="0.82" stroke="${q.stroke}" stroke-width="0.7"/>`);
  }
  parts.push(`<text x="12" y="18" fill="#0f172a" font-size="11" font-family="Consolas, monospace">z = ${escXml(parsed.expr)}</text>`);
  parts.push('</svg>');
  return parts.join('');
}

function renderChartToSvgString(code: string): string {
  const parsed = parseDataChartSpec(code);
  const w = 560;
  const h = 230;
  const padL = 48;
  const padR = 24;
  const padT = 28;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const xs = parsed.points.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const spanX = Math.max(1e-6, maxX - minX);
  const minY = parsed.type === 'bar' ? Math.min(0, parsed.minY) : parsed.minY;
  const maxY = parsed.type === 'bar' ? Math.max(0, parsed.maxY) : parsed.maxY;
  const spanY = Math.max(1e-6, maxY - minY);
  const toX = (x: number) => padL + ((x - minX) / spanX) * plotW;
  const toY = (y: number) => padT + plotH - ((y - minY) / spanY) * plotH;

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">`,
    `<text x="14" y="18" fill="#0f172a" font-size="11" font-weight="700">${escXml(parsed.title)}</text>`,
  ];
  if (parsed.type === 'pie') {
    const total = parsed.points.reduce((s, p) => s + Math.max(0, p.y), 0) || 1;
    let acc = -Math.PI / 2;
    const cx = 135;
    const cy = 122;
    const r = 74;
    parsed.points.forEach((pt, idx) => {
      const frac = Math.max(0, pt.y) / total;
      const ang = frac * Math.PI * 2;
      const x1 = cx + r * Math.cos(acc);
      const y1 = cy + r * Math.sin(acc);
      acc += ang;
      const x2 = cx + r * Math.cos(acc);
      const y2 = cy + r * Math.sin(acc);
      const d = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${ang > Math.PI ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      parts.push(`<path d="${d}" fill="${pt.color}" stroke="#ffffff" stroke-width="1.5"/>`);
      parts.push(`<rect x="255" y="${34 + idx * 20}" width="11" height="11" rx="2" fill="${pt.color}"/><text x="272" y="${43 + idx * 20}" fill="#0f172a" font-size="10.5">${escXml(pt.label)} (${(frac * 100).toFixed(1)}%)</text>`);
    });
  } else {
    parts.push(`<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#64748b" stroke-width="1.4"/>`);
    parts.push(`<line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#64748b" stroke-width="1.4"/>`);
    if (parsed.type === 'bar') {
      const slotW = plotW / parsed.points.length;
      parsed.points.forEach((pt, idx) => {
        const bw = Math.max(10, Math.min(46, slotW * 0.65));
        const bx = padL + idx * slotW + (slotW - bw) / 2;
        const by = toY(pt.y);
        const baseY = toY(0);
        const bh = Math.max(2, Math.abs(baseY - by));
        parts.push(`<rect x="${bx.toFixed(1)}" y="${Math.min(by, baseY).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${pt.color}"/>`);
        parts.push(`<text x="${(bx + bw / 2).toFixed(1)}" y="${padT + plotH + 13}" text-anchor="middle" fill="#475569" font-size="9.5">${escXml(pt.label.slice(0, 10))}</text>`);
      });
    } else {
      if (parsed.type === 'line') {
        const ptsAttr = parsed.points.map((p) => `${toX(p.x).toFixed(1)},${toY(p.y).toFixed(1)}`).join(' ');
        parts.push(`<polyline fill="none" stroke="#2563eb" stroke-width="2" points="${ptsAttr}"/>`);
      }
      if (parsed.reg) {
        parts.push(`<line x1="${toX(minX).toFixed(1)}" y1="${toY(parsed.reg.a * minX + parsed.reg.b).toFixed(1)}" x2="${toX(maxX).toFixed(1)}" y2="${toY(parsed.reg.a * maxX + parsed.reg.b).toFixed(1)}" stroke="#d97706" stroke-width="1.6" stroke-dasharray="5 4"/>`);
      }
      parsed.points.forEach((pt) => {
        parts.push(`<circle cx="${toX(pt.x).toFixed(1)}" cy="${toY(pt.y).toFixed(1)}" r="4" fill="${pt.color}"/>`);
      });
    }
  }
  parts.push('</svg>');
  return parts.join('');
}

/**
 * Pré-rend en SVG vectoriel tous les blocs ```plot, ```plot3d, ```chart, ```variation et ```circuit
 * pour les inclure fidèlement dans les exports PDF et HTML.
 */
export function preRenderScienceSvgs(markdownTexts: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  let uid = 0;
  for (const md of markdownTexts) {
    if (!md) continue;
    const lines = md.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const t = lines[i].trimStart();
      const fm = t.match(/^(`{3,}|~{3,})(.*)$/);
      if (!fm) continue;
      const fenceMarker = fm[1];
      const fChar = fenceMarker[0];
      const fLen = fenceMarker.length;
      const lang = fm[2].trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      i += 1;
      const buf: string[] = [];
      while (i < lines.length) {
        const ct = lines[i].trim();
        let isClose = ct.length >= fLen;
        if (isClose) {
          for (let ci = 0; ci < ct.length; ci += 1) {
            if (ct[ci] !== fChar) {
              isClose = false;
              break;
            }
          }
        }
        if (isClose) break;
        buf.push(lines[i]);
        i += 1;
      }
      const code = buf.join('\n').trim();
      if (!code) continue;
      try {
        if (lang === 'plot' || lang === 'graph') {
          const key = `__sci_plot__::${code}`;
          if (!out[key]) out[key] = renderPlotToSvgString(code);
        } else if (lang === 'plot3d' || lang === 'surface3d') {
          const key = `__sci_plot3d__::${code}`;
          if (!out[key]) out[key] = renderPlot3dToSvgString(code);
        } else if (lang === 'chart' || lang === 'graphique') {
          const key = `__sci_chart__::${code}`;
          if (!out[key]) out[key] = renderChartToSvgString(code);
        } else if (lang === 'variation' || lang === 'variations') {
          const key = `__sci_variation__::${code}`;
          if (!out[key]) {
            uid += 1;
            out[key] = renderVariationToSvgString(code, uid);
          }
        } else if (lang === 'circuit') {
          const key = `__sci_circuit__::${code}`;
          if (!out[key]) out[key] = renderCircuitToSvgString(code);
        }
      } catch {
        // ignore single malformed block
      }
    }
  }
  return out;
}

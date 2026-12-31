/**
 * Pure Canvas 2D Isometric 3D Geometry, Shading & Hardware Engine
 * Inspired by wheresryan22/anatomy (MIT License): 45°/30° orthographic camera,
 * 4-band directional side-wall shading, top bevels, crisp creases, shaded 3D tubes,
 * revolved drums, mechanical gears, glass reservoirs, analog dials & animated 3D hardware nodes.
 */

import type { ArchIconId } from '../systemDesign/algoSystemDesignTypes.ts';
import type { VideoPalette } from '../mediaVideo/algoVideoExporter.ts';

export type Flat2 = [number, number];
export type Point3 = [number, number, number];
export type Plane2 = [number, number];

export interface IsoProjection {
  origin: Flat2;
  scale: number;
  azimuth?: number;
  elevation?: number;
}

export interface IsoPlan {
  x: number;
  y: number;
  w: number;
  d: number;
  r: number;
}

export interface IsoSolidStyle {
  /** Top deck fill color */
  topFill: string;
  /** 4 side shading tones from darkest (index 0) to brightest sunlit (index 3) */
  sideShades: [string, string, string, string];
  /** Crisp silhouette & crease stroke */
  stroke: string;
  /** Specular top bevel highlight */
  bevelStroke?: string;
  /** Line width multiplier */
  lineWidth?: number;
  /** Optional ground drop shadow opacity (0..0.5) */
  shadowAlpha?: number;
  /** Optional overall alpha */
  alpha?: number;
}

const RADIANS = Math.PI / 180;
const UNIT = Math.sqrt(1.6);
export const DEFAULT_AZIMUTH = 45;
export const DEFAULT_ELEVATION = 30;

interface IsoCamera {
  sinA: number;
  cosA: number;
  sinE: number;
  cosE: number;
  k: number;
}

export function isoCameraOf(proj: IsoProjection): IsoCamera {
  const a = (proj.azimuth ?? DEFAULT_AZIMUTH) * RADIANS;
  const e = (proj.elevation ?? DEFAULT_ELEVATION) * RADIANS;
  return {
    sinA: Math.sin(a),
    cosA: Math.cos(a),
    sinE: Math.sin(e),
    cosE: Math.cos(e),
    k: proj.scale * UNIT,
  };
}

export function isoProject([x, y, z]: Point3, proj: IsoProjection): Flat2 {
  const { sinA, cosA, sinE, cosE, k } = isoCameraOf(proj);
  return [
    proj.origin[0] + (x * sinA - y * cosA) * k,
    proj.origin[1] + ((x * cosA + y * sinA) * sinE - z * cosE) * k,
  ];
}

export function isoDepth([x, y, z]: Point3, proj: IsoProjection): number {
  const { sinA, cosA, sinE, cosE } = isoCameraOf(proj);
  return (x * cosA + y * sinA) * cosE + z * sinE;
}

function signedArea2(pts: Plane2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    a += ax * by - bx * ay;
  }
  return a / 2;
}

export function buildRoundedPlan(plan: IsoPlan, steps = 5): Plane2[] {
  const { x, y, w, d } = plan;
  const r = Math.max(0, Math.min(plan.r, w / 2, d / 2));
  const corners: Array<[number, number, number]> = [
    [x + w - r, y + r, -90],
    [x + w - r, y + d - r, 0],
    [x + r, y + d - r, 90],
    [x + r, y + r, 180],
  ];
  const out: Plane2[] = [];
  for (const [cx, cy, start] of corners) {
    const count = r > 0 ? steps : 0;
    for (let s = 0; s <= count; s++) {
      const ang = (start + (count > 0 ? (90 * s) / count : 45)) * RADIANS;
      out.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
    }
  }
  return out;
}

export function buildCircleRing(cx: number, cy: number, r: number, steps = 28): Plane2[] {
  const out: Plane2[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

export function buildHexRing(cx: number, cy: number, r: number): Plane2[] {
  const out: Plane2[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Flat2[], close = true): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  if (close) ctx.closePath();
}

// ── Color Tone Helpers (4-band Anatomy industrial shading) ───────────────────

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [100, 116, 139];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * u);
  const g = Math.round(a[1] + (b[1] - a[1]) * u);
  const bl = Math.round(a[2] + (b[2] - a[2]) * u);
  return `rgb(${r},${g},${bl})`;
}

export function makeIsoMetalStyle(
  baseHex: string,
  isLightTheme: boolean,
  lineWidth = 1.4,
): IsoSolidStyle {
  const rgb = parseHexRgb(baseHex);
  const dark: [number, number, number] = isLightTheme ? [15, 23, 42] : [6, 9, 16];
  const bright: [number, number, number] = [255, 255, 255];
  return {
    topFill: mixRgb(rgb, bright, isLightTheme ? 0.24 : 0.16),
    sideShades: [
      mixRgb(rgb, dark, 0.56),
      mixRgb(rgb, dark, 0.36),
      mixRgb(rgb, dark, 0.18),
      mixRgb(rgb, bright, 0.06),
    ],
    stroke: isLightTheme ? 'rgba(15,23,42,0.72)' : 'rgba(226,232,240,0.42)',
    bevelStroke: 'rgba(255,255,255,0.34)',
    lineWidth,
  };
}

export function makeIsoChassisStyle(isLightTheme: boolean, lineWidth = 1.4): IsoSolidStyle {
  if (isLightTheme) {
    return {
      topFill: '#e2e8f0',
      sideShades: ['#64748b', '#94a3b8', '#cbd5e1', '#dce4ef'],
      stroke: 'rgba(15,23,42,0.68)',
      bevelStroke: 'rgba(255,255,255,0.75)',
      lineWidth,
    };
  }
  return {
    topFill: '#242f45',
    sideShades: ['#0d1320', '#141d2e', '#1c273d', '#293752'],
    stroke: 'rgba(148,163,184,0.48)',
    bevelStroke: 'rgba(255,255,255,0.22)',
    lineWidth,
  };
}

// ── 1. Core 3D Extruded Solid Renderer (Anatomy 4-band directional lighting) ─

export function drawIsoExtrude(
  ctx: CanvasRenderingContext2D,
  ring: Plane2[],
  z: number,
  height: number,
  proj: IsoProjection,
  style: IsoSolidStyle,
): void {
  const count = ring.length;
  if (count < 3) return;
  const counter = signedArea2(ring) > 0;
  const cam = isoCameraOf(proj);
  const vx = cam.cosA;
  const vy = cam.sinA;
  const lx = -cam.sinA;
  const ly = cam.cosA;

  const topPts = ring.map(([x, y]) => isoProject([x, y, z + height], proj));
  const botPts = ring.map(([x, y]) => isoProject([x, y, z], proj));

  ctx.save();
  if (style.alpha !== undefined) ctx.globalAlpha *= style.alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Optional soft ground shadow projected onto z = 0
  if (style.shadowAlpha && style.shadowAlpha > 0) {
    const shadowPts = ring.map(([x, y]) => isoProject([x + 0.14, y + 0.14, 0], proj));
    tracePoly(ctx, shadowPts, true);
    ctx.fillStyle = `rgba(0,0,0,${style.shadowAlpha})`;
    ctx.fill();
  }

  // Front-facing side wall quads shaded in 4 crisp Anatomy lighting bands
  if (height > 0.001) {
    for (let i = 0; i < count; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[(i + 1) % count];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = counter ? dy / len : -dy / len;
      const ny = counter ? -dx / len : dx / len;
      if (nx * vx + ny * vy <= 1e-6) continue;

      const lit = (nx * lx + ny * ly + 1) / 2;
      const shadeIdx = Math.min(3, Math.max(0, Math.floor(lit * 4)));
      const next = (i + 1) % count;

      tracePoly(ctx, [topPts[i], topPts[next], botPts[next], botPts[i]], true);
      ctx.fillStyle = style.sideShades[shadeIdx];
      ctx.fill();
      // Micro seam stroke eliminates hairline subpixel gaps between smooth curved quads
      ctx.strokeStyle = style.sideShades[shadeIdx];
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }

  // Top deck fill
  tracePoly(ctx, topPts, true);
  ctx.fillStyle = style.topFill;
  ctx.fill();

  const lw = Math.max(0.8, style.lineWidth ?? 1.4);

  // Subtle top bevel rim highlight on front-facing top edge
  if (style.bevelStroke) {
    ctx.strokeStyle = style.bevelStroke;
    ctx.lineWidth = lw * 0.9;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[(i + 1) % count];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = counter ? dy / len : -dy / len;
      const ny = counter ? -dx / len : dx / len;
      if (nx * vx + ny * vy > 1e-6) {
        const next = (i + 1) % count;
        ctx.moveTo(topPts[i][0], topPts[i][1]);
        ctx.lineTo(topPts[next][0], topPts[next][1]);
      }
    }
    ctx.stroke();
  }

  // Crisp silhouette & front bottom outline
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = lw;
  tracePoly(ctx, topPts, true);
  ctx.stroke();

  if (height > 0.001) {
    const facingFlags = ring.map(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % count];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = counter ? dy / len : -dy / len;
      const ny = counter ? -dx / len : dx / len;
      return nx * vx + ny * vy > 1e-6;
    });

    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      if (facingFlags[i]) {
        ctx.moveTo(botPts[i][0], botPts[i][1]);
        ctx.lineTo(botPts[next][0], botPts[next][1]);
      }
      if (facingFlags[(i + count - 1) % count] !== facingFlags[i]) {
        ctx.moveTo(topPts[i][0], topPts[i][1]);
        ctx.lineTo(botPts[i][0], botPts[i][1]);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  plan: IsoPlan,
  z: number,
  height: number,
  proj: IsoProjection,
  style: IsoSolidStyle,
  cornerSteps = 4,
): void {
  drawIsoExtrude(ctx, buildRoundedPlan(plan, cornerSteps), z, height, proj, style);
}

export function drawIsoCylinder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  z: number,
  height: number,
  proj: IsoProjection,
  style: IsoSolidStyle,
  steps = 26,
): void {
  drawIsoExtrude(ctx, buildCircleRing(cx, cy, radius, steps), z, height, proj, style);
}

/**
 * Draws a 3D translucent industrial glass cylinder tank with an animated inner level,
 * graduation tick marks, and brass/steel end flanges (ideal for Token Bucket & Thermal Gauges).
 */
export function drawIsoGlassTank(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  z: number,
  height: number,
  fillRatio: number,
  accentHex: string,
  proj: IsoProjection,
  isLightTheme: boolean,
  lineWidth = 1.4,
): void {
  const metalBase = makeIsoChassisStyle(isLightTheme, lineWidth);
  // Bottom flange plinth
  drawIsoCylinder(ctx, cx, cy, radius * 1.12, z, height * 0.11, proj, metalBase, 28);

  const innerZ = z + height * 0.11;
  const innerH = height * 0.78;
  const clampedFill = Math.max(0, Math.min(1, fillRatio));

  // Inner dark glass back cavity
  const glassBack: IsoSolidStyle = {
    topFill: isLightTheme ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.55)',
    sideShades: [
      'rgba(15,23,42,0.45)',
      'rgba(30,41,59,0.38)',
      'rgba(51,65,85,0.3)',
      'rgba(148,163,184,0.22)',
    ],
    stroke: 'rgba(148,163,184,0.4)',
    lineWidth: lineWidth * 0.8,
  };
  drawIsoCylinder(ctx, cx, cy, radius * 0.96, innerZ, innerH, proj, glassBack, 28);

  // Glowing inner fill column
  if (clampedFill > 0.02) {
    const fillStyle = makeIsoMetalStyle(accentHex, isLightTheme, lineWidth * 0.85);
    drawIsoCylinder(ctx, cx, cy, radius * 0.86, innerZ + 0.02, Math.max(0.05, innerH * clampedFill - 0.04), proj, fillStyle, 28);
  }

  // Front glass specular vertical sheen + graduation ticks
  const sheenA = isoProject([cx - radius * 0.55, cy + radius * 0.72, innerZ + 0.06], proj);
  const sheenB = isoProject([cx - radius * 0.55, cy + radius * 0.72, innerZ + innerH - 0.06], proj);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(2, proj.scale * 0.08);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sheenA[0], sheenA[1]);
  ctx.lineTo(sheenB[0], sheenB[1]);
  ctx.stroke();

  // Graduated tick notches on front wall
  ctx.strokeStyle = isLightTheme ? 'rgba(15,23,42,0.45)' : 'rgba(226,232,240,0.45)';
  ctx.lineWidth = Math.max(1, lineWidth * 0.8);
  for (let t = 1; t <= 4; t++) {
    const tz = innerZ + (t / 5) * innerH;
    const p1 = isoProject([cx + radius * 0.45, cy + radius * 0.88, tz], proj);
    const p2 = isoProject([cx + radius * 0.68, cy + radius * 0.72, tz], proj);
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.stroke();
  }
  ctx.restore();

  // Top metallic collar flange
  drawIsoCylinder(ctx, cx, cy, radius * 1.12, innerZ + innerH, height * 0.11, proj, metalBase, 28);
}

/**
 * Draws a real rotating 3D mechanical gear with crisp tooth extrusion.
 */
export function drawIsoGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  outerR: number,
  height: number,
  teeth: number,
  angleRad: number,
  proj: IsoProjection,
  style: IsoSolidStyle,
): void {
  const innerR = outerR * 0.76;
  const ring: Plane2[] = [];
  const step = (Math.PI * 2) / Math.max(6, teeth);
  for (let i = 0; i < teeth; i++) {
    const a0 = angleRad + i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.46;
    const a3 = a0 + step * 0.72;
    ring.push([cx + innerR * Math.cos(a0), cy + innerR * Math.sin(a0)]);
    ring.push([cx + outerR * Math.cos(a1), cy + outerR * Math.sin(a1)]);
    ring.push([cx + outerR * Math.cos(a2), cy + outerR * Math.sin(a2)]);
    ring.push([cx + innerR * Math.cos(a3), cy + innerR * Math.sin(a3)]);
  }
  drawIsoExtrude(ctx, ring, z, height, proj, style);
  // Central hub cap
  drawIsoCylinder(ctx, cx, cy, outerR * 0.34, z + height, height * 0.45, proj, {
    ...style,
    topFill: style.sideShades[1],
  }, 16);
}

/**
 * Draws a 3D shaded tubular pipe/conduit following a 3D polyline (Anatomy tube.mjs look)
 * with outer border, dark pipe body, sunlit core stripe, and optional glowing flow pulse!
 */
export function drawIsoTube(
  ctx: CanvasRenderingContext2D,
  pts3d: Point3[],
  radiusPx: number,
  proj: IsoProjection,
  opts: {
    bodyColor: string;
    highlightColor: string;
    borderColor: string;
    dashed?: boolean;
  },
): void {
  if (pts3d.length < 2) return;
  const flat = pts3d.map((p) => isoProject(p, proj));
  drawShadedConduit2D(ctx, flat, radiusPx, opts);
}

/**
 * Draws a 3D shaded cylindrical conduit along 2D Canvas screen coordinates (for both
 * Architecture Storyboards and Mechanical Machines).
 */
export function drawShadedConduit2D(
  ctx: CanvasRenderingContext2D,
  pts: Flat2[],
  radiusPx: number,
  opts: {
    bodyColor: string;
    highlightColor: string;
    borderColor: string;
    dashed?: boolean;
  },
): void {
  if (pts.length < 2) return;
  const r = Math.max(2.5, radiusPx);
  const strokePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (opts.dashed) {
    ctx.setLineDash([r * 2.2, r * 1.6]);
  }

  // 1. Subtle drop shadow below conduit
  ctx.save();
  ctx.translate(0, r * 0.55);
  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = r * 2.2;
  strokePath();
  ctx.restore();

  // 2. Outer metallic casing border
  ctx.strokeStyle = opts.borderColor;
  ctx.lineWidth = r * 2.2;
  strokePath();

  // 3. Shaded pipe body
  ctx.strokeStyle = opts.bodyColor;
  ctx.lineWidth = r * 1.6;
  strokePath();

  // 4. Crisp offset specular highlight ridge (gives instant 3D cylindrical volume!)
  ctx.save();
  ctx.translate(-r * 0.24, -r * 0.28);
  ctx.strokeStyle = opts.highlightColor;
  ctx.lineWidth = Math.max(1.2, r * 0.45);
  strokePath();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a crisp analog industrial gauge dial on a top isometric surface.
 */
export function drawIsoDialGauge(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radiusPx: number,
  ratio: number,
  accentColor: string,
  label: string,
  valueText: string,
  isLightTheme: boolean,
): void {
  const r = Math.max(18, radiusPx);
  const clamped = Math.max(0, Math.min(1, ratio));
  ctx.save();
  ctx.translate(screenX, screenY);

  // Metallic bezel ring
  ctx.beginPath();
  ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
  ctx.fillStyle = isLightTheme ? '#94a3b8' : '#1e293b';
  ctx.fill();
  ctx.strokeStyle = isLightTheme ? '#334155' : 'rgba(226,232,240,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Dial face
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = isLightTheme ? '#f8fafc' : '#0b101b';
  ctx.fill();

  // Arc track (225° sweep)
  const startA = Math.PI * 0.75;
  const endA = Math.PI * 2.25;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, startA, endA);
  ctx.strokeStyle = isLightTheme ? '#cbd5e1' : '#1e293b';
  ctx.lineWidth = Math.max(3, r * 0.14);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Active value arc
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, startA, startA + (endA - startA) * clamped);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(3, r * 0.14);
  ctx.stroke();

  // Ticks
  for (let i = 0; i <= 8; i++) {
    const a = startA + ((endA - startA) * i) / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54);
    ctx.lineTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
    ctx.strokeStyle = isLightTheme ? '#64748b' : '#64748b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Rotating indicator needle
  const needleA = startA + (endA - startA) * clamped;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(needleA) * r * 0.68, Math.sin(needleA) * r * 0.68);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, r * 0.11), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Digital readout at bottom of dial
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isLightTheme ? '#0f172a' : '#f8fafc';
  ctx.font = `800 ${Math.round(r * 0.34)}px Consolas, monospace`;
  ctx.fillText(valueText, 0, r * 0.44);
  ctx.fillStyle = isLightTheme ? '#475569' : '#94a3b8';
  ctx.font = `700 ${Math.round(r * 0.24)}px Consolas, monospace`;
  ctx.fillText(label, 0, r * 1.26);

  ctx.restore();
}

// ── 2. Isometric 30° Blueprint Background Grid (Anatomy Signature) ───────────

export function drawAnatomyIsoGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  scale: number,
): void {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const step = Math.max(32, Math.round(72 * scale));
  const dx = step * Math.cos(30 * RADIANS);
  const dy = step * Math.sin(30 * RADIANS);

  ctx.save();
  ctx.strokeStyle = palette.isLight ? 'rgba(15,23,42,0.065)' : 'rgba(148,163,184,0.07)';
  ctx.lineWidth = Math.max(1, Math.round(1.1 * scale));
  ctx.beginPath();
  for (let startX = -height * 2; startX < width + height * 2; startX += dx * 2) {
    // +30° diagonal
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + (height / dy) * dx, height);
    // -30° diagonal
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX - (height / dy) * dx, height);
  }
  ctx.stroke();
  ctx.restore();
}

// ── 3. Multi-Part Isometric 3D Hardware Node Library (All 243 Scenarios!) ────

export function drawAnatomyHardwareNode(
  ctx: CanvasRenderingContext2D,
  icon: ArchIconId,
  cx: number,
  cy: number,
  sizePx: number,
  accentHex: string,
  palette: VideoPalette,
  opts: {
    isActive: boolean;
    isError?: boolean;
    animPhase: number;
    label?: string;
    azimuthOffset?: number;
  },
): void {
  const isLight = palette.isLight;
  const s = Math.max(24, sizePx);
  // Subtle living breathing azimuth oscillation (+/- 2.2°) when active
  const azim =
    DEFAULT_AZIMUTH +
    (opts.azimuthOffset ?? 0) +
    (opts.isActive ? Math.sin(opts.animPhase * Math.PI * 2) * 2.5 : 0);
  const proj: IsoProjection = {
    origin: [cx, cy + s * 0.2],
    scale: s * 0.34,
    azimuth: azim,
    elevation: 30,
  };
  const lw = Math.max(1, s * 0.017);
  const chassis = makeIsoChassisStyle(isLight, lw);
  const accent = makeIsoMetalStyle(opts.isError ? '#ef4444' : accentHex, isLight, lw);
  const steel = makeIsoMetalStyle('#64748b', isLight, lw);

  // Helper to paint an illuminated LED dot at 3D coords
  const drawLed = (p3: Point3, color: string, rPx: number) => {
    const [lx, ly] = isoProject(p3, proj);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, rPx, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };

  // Base metallic plinth with subtle drop shadow for grounded physical weight
  drawIsoBox(ctx, { x: -1.12, y: -1.12, w: 2.24, d: 2.24, r: 0.24 }, 0, 0.16, proj, {
    ...chassis,
    shadowAlpha: isLight ? 0.12 : 0.36,
  });

  // Detect container/Docker nodes from label for stacked shipping container 3D model
  const lblLower = (opts.label ?? '').toLowerCase();
  const isContainerNode =
    /docker|conteneur|container|dockerfile|compose|pod|k8s|kube/.test(lblLower) &&
    icon !== 'control' &&
    icon !== 'lb';

  if (isContainerNode) {
    drawIsoBox(ctx, { x: -0.96, y: -0.68, w: 1.92, d: 1.36, r: 0.08 }, 0.18, 0.58, proj, accent);
    drawIsoBox(ctx, { x: -0.84, y: -0.56, w: 0.78, d: 1.12, r: 0.06 }, 0.76, 0.54, proj, steel);
    drawIsoBox(ctx, { x: 0.06, y: -0.56, w: 0.78, d: 1.12, r: 0.06 }, 0.76, 0.54, proj, makeIsoMetalStyle('#38bdf8', isLight, lw));
    return;
  }

  switch (icon) {
    case 'database': {
      // Multi-platter 3D Storage Drum (3 stacked metallic cylinders + glowing R/W rings)
      const glow = opts.isActive ? accentHex : '#38bdf8';
      drawIsoCylinder(ctx, 0, 0, 0.88, 0.18, 0.38, proj, chassis, 26);
      drawIsoCylinder(ctx, 0, 0, 0.91, 0.56, 0.1, proj, makeIsoMetalStyle(glow, isLight, lw * 0.7), 26);
      drawIsoCylinder(ctx, 0, 0, 0.88, 0.66, 0.38, proj, chassis, 26);
      drawIsoCylinder(ctx, 0, 0, 0.91, 1.04, 0.1, proj, makeIsoMetalStyle(glow, isLight, lw * 0.7), 26);
      drawIsoCylinder(ctx, 0, 0, 0.88, 1.14, 0.42, proj, accent, 26);
      // Central spindle cap
      drawIsoCylinder(ctx, 0, 0, 0.3, 1.56, 0.12, proj, steel, 18);
      break;
    }

    case 'cache': {
      // High-Speed RAM / Redis Heatsink Block with 4 illuminated memory cells
      drawIsoBox(ctx, { x: -0.95, y: -0.95, w: 1.9, d: 1.9, r: 0.16 }, 0.18, 0.68, proj, chassis);
      const cellPositions: Array<[number, number]> = [
        [-0.45, -0.45],
        [0.45, -0.45],
        [-0.45, 0.45],
        [0.45, 0.45],
      ];
      const litIdx = Math.floor(opts.animPhase * 4) % 4;
      cellPositions.forEach(([bx, by], idx) => {
        const isLit = opts.isActive && (idx === litIdx || idx === (litIdx + 1) % 4);
        drawIsoBox(
          ctx,
          { x: bx - 0.34, y: by - 0.34, w: 0.68, d: 0.68, r: 0.08 },
          0.86,
          isLit ? 0.42 : 0.24,
          proj,
          isLit ? accent : steel,
        );
      });
      break;
    }

    case 'lb':
    case 'gateway':
    case 'proxy_hex':
    case 'cdn':
    case 'dns': {
      // Industrial Network Switch / Hexagonal Edge Router with active ports & top beacon
      drawIsoExtrude(ctx, buildHexRing(0, 0, 1.02), 0.18, 0.72, proj, chassis);
      drawIsoExtrude(ctx, buildHexRing(0, 0, 0.72), 0.9, 0.28, proj, accent);
      // Beacon dome
      drawIsoCylinder(ctx, 0, 0, 0.26, 1.18, 0.26, proj, makeIsoMetalStyle('#f8fafc', isLight, lw * 0.7), 16);
      // 4 front-face port LEDs
      for (let i = 0; i < 4; i++) {
        const t = -0.45 + i * 0.3;
        const on = opts.isActive && ((Math.floor(opts.animPhase * 8) + i) % 2 === 0);
        drawLed([t, 0.9, 0.52], on ? '#ffffff' : accentHex, Math.max(2, s * 0.036));
      }
      break;
    }

    case 'shield':
    case 'lock': {
      // Armored Security Vault Block with dual locking cylinder & status bolt
      drawIsoBox(ctx, { x: -0.92, y: -0.92, w: 1.84, d: 1.84, r: 0.22 }, 0.18, 1.02, proj, chassis);
      drawIsoBox(ctx, { x: -0.62, y: -0.62, w: 1.24, d: 1.24, r: 0.14 }, 1.2, 0.24, proj, accent);
      // Locking pin bolt on top
      const boltZ = opts.isError ? 1.65 : 1.44;
      drawIsoCylinder(ctx, 0, 0, 0.28, boltZ, 0.34, proj, steel, 18);
      drawLed([0.62, 0.94, 0.74], opts.isError ? '#ef4444' : opts.isActive ? '#38bdf8' : accentHex, Math.max(2.4, s * 0.045));
      break;
    }

    case 'queue':
    case 'webhook': {
      // 3D Slotted Event Buffer / Message Queue Trough with 3 sliding cartridges
      drawIsoBox(ctx, { x: -1.04, y: -0.78, w: 2.08, d: 1.56, r: 0.14 }, 0.18, 0.42, proj, chassis);
      for (let i = 0; i < 3; i++) {
        const slide = opts.isActive ? ((opts.animPhase + i / 3) % 1) * 0.16 : 0;
        const bx = -0.76 + i * 0.58 + slide * 0.35;
        drawIsoBox(
          ctx,
          { x: bx, y: -0.52, w: 0.42, d: 1.04, r: 0.08 },
          0.6,
          0.56,
          proj,
          i === 2 ? accent : steel,
        );
      }
      break;
    }

    case 'cloud': {
      // Elevated 3D Edge Cluster (3 interconnected micro-towers on plinth)
      drawIsoBox(ctx, { x: -0.95, y: -0.95, w: 1.9, d: 1.9, r: 0.42 }, 0.18, 0.28, proj, chassis);
      drawIsoBox(ctx, { x: -0.72, y: -0.72, w: 0.58, d: 0.58, r: 0.1 }, 0.46, 0.96, proj, steel);
      drawIsoBox(ctx, { x: 0.14, y: -0.68, w: 0.58, d: 0.58, r: 0.1 }, 0.46, 0.72, proj, chassis);
      drawIsoBox(ctx, { x: -0.28, y: 0.12, w: 0.64, d: 0.64, r: 0.1 }, 0.46, 1.18, proj, accent);
      break;
    }

    case 'browser':
    case 'laptop':
    case 'monitor':
    case 'mobile':
    case 'user':
    case 'cart':
    case 'card': {
      // Isometric Workstation / Client Terminal (Keyboard Deck + Raised Glowing Display)
      drawIsoBox(ctx, { x: -0.94, y: -0.72, w: 1.88, d: 1.56, r: 0.14 }, 0.18, 0.22, proj, steel);
      // Display bezel at rear edge
      drawIsoBox(ctx, { x: -0.86, y: -0.68, w: 1.72, d: 0.26, r: 0.08 }, 0.4, 1.16, proj, chassis);
      // Lit active screen plate
      drawIsoBox(ctx, { x: -0.74, y: -0.44, w: 1.48, d: 0.1, r: 0.04 }, 0.54, 0.88, proj, accent);
      drawLed([0.62, 0.62, 0.44], opts.isActive ? '#38bdf8' : accentHex, Math.max(2, s * 0.036));
      break;
    }

    case 'control':
    case 'worker':
    case 'code': {
      // Industrial Control Console with Rotating Mechanical Gear on top!
      drawIsoBox(ctx, { x: -0.94, y: -0.94, w: 1.88, d: 1.88, r: 0.2 }, 0.18, 0.76, proj, chassis);
      drawIsoGear(
        ctx,
        0,
        0,
        0.96,
        0.68,
        0.26,
        8,
        opts.animPhase * Math.PI * 2,
        proj,
        accent,
      );
      break;
    }

    case 'server':
    default: {
      // Default: 3U Isometric Server Rack (3 stacked beveled blades + active blinking LEDs)
      const bladeH = 0.36;
      const gapZ = 0.06;
      for (let b = 0; b < 3; b++) {
        const bz = 0.18 + b * (bladeH + gapZ);
        drawIsoBox(
          ctx,
          { x: -0.92, y: -0.84, w: 1.84, d: 1.68, r: 0.12 },
          bz,
          bladeH,
          proj,
          b === 2 ? accent : chassis,
        );
        const blink = opts.isActive && ((Math.floor(opts.animPhase * 9) + b) % 2 === 0);
        drawLed([-0.55, 0.86, bz + bladeH * 0.5], blink ? '#ffffff' : accentHex, Math.max(2, s * 0.036));
        drawLed([-0.25, 0.86, bz + bladeH * 0.5], opts.isError ? '#ef4444' : '#38bdf8', Math.max(1.8, s * 0.03));
      }
      break;
    }
  }
}

function roundRectPath2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draws a glowing 3D capsule packet gliding along a conduit.
 */
export function drawAnatomyPacketCapsule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string | undefined,
  colorHex: string,
  scale: number,
  isLightTheme: boolean,
): void {
  ctx.save();
  const r = Math.round(13 * scale);
  if (label && label.trim().length > 0) {
    ctx.font = `800 ${Math.round(14 * scale)}px "Cascadia Mono", Consolas, monospace`;
    const pw = Math.max(Math.round(58 * scale), Math.round(ctx.measureText(label).width + 26 * scale));
    const ph = Math.round(30 * scale);
    // 3D bottom thickness lip
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRectPath2D(ctx, x - pw / 2, y - ph / 2 + Math.round(5 * scale), pw, ph, Math.round(12 * scale));
    ctx.fill();
    // Glowing top cap
    ctx.fillStyle = colorHex;
    roundRectPath2D(ctx, x - pw / 2, y - ph / 2, pw, ph, Math.round(12 * scale));
    ctx.fill();
    ctx.strokeStyle = isLightTheme ? '#0f172a' : '#ffffff';
    ctx.lineWidth = Math.max(1.4, Math.round(1.8 * scale));
    ctx.stroke();
    ctx.fillStyle = '#090d14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 12), x, y + 1);
  } else {
    ctx.beginPath();
    ctx.arc(x, y + 3 * scale, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = colorHex;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an industrial isometric workbench baseplate with engraved grid & 4 corner mounting bolts
 * used as the physical stage for all 8 bespoke Anatomy 3D Mechanical Machines.
 */
export function drawIsoWorkbenchPlinth(
  ctx: CanvasRenderingContext2D,
  w: number,
  d: number,
  proj: IsoProjection,
  isLightTheme: boolean,
  lineWidth = 1.4,
): void {
  const baseStyle = makeIsoChassisStyle(isLightTheme, lineWidth);
  const boltStyle = makeIsoMetalStyle('#94a3b8', isLightTheme, lineWidth * 0.7);
  drawIsoBox(
    ctx,
    { x: -w / 2, y: -d / 2, w, d, r: 0.35 },
    -0.42,
    0.42,
    proj,
    { ...baseStyle, shadowAlpha: isLightTheme ? 0.14 : 0.42 },
  );

  // Subtle engraved metric grid lines on top z = 0 deck
  ctx.save();
  ctx.strokeStyle = isLightTheme ? 'rgba(15,23,42,0.1)' : 'rgba(148,163,184,0.14)';
  ctx.lineWidth = Math.max(0.8, lineWidth * 0.65);
  ctx.beginPath();
  const halfW = w / 2 - 0.35;
  const halfD = d / 2 - 0.35;
  for (let gx = -Math.floor(halfW); gx <= Math.floor(halfW); gx += 1) {
    const [x1, y1] = isoProject([gx, -halfD, 0.01], proj);
    const [x2, y2] = isoProject([gx, halfD, 0.01], proj);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  for (let gy = -Math.floor(halfD); gy <= Math.floor(halfD); gy += 1) {
    const [x1, y1] = isoProject([-halfW, gy, 0.01], proj);
    const [x2, y2] = isoProject([halfW, gy, 0.01], proj);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.restore();

  // 4 corner hex mounting bolts
  const bx = w / 2 - 0.36;
  const by = d / 2 - 0.36;
  const corners: Array<[number, number]> = [
    [-bx, -by],
    [bx, -by],
    [-bx, by],
    [bx, by],
  ];
  for (const [cx, cy] of corners) {
    drawIsoCylinder(ctx, cx, cy, 0.14, 0, 0.09, proj, boltStyle, 10);
  }
}

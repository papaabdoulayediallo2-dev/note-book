import {
  drawAnatomyHardwareNode,
  drawAnatomyIsoGrid,
  drawAnatomyPacketCapsule,
  drawShadedConduit2D,
} from '../anatomy3d/algoAnatomyIsoEngine.ts';
import { drawAnatomyMachineFrame } from '../anatomy3d/algoAnatomyMachines.ts';
import type { ScheduledAudioNote, SortSoundProfile } from '../mediaVideo/algoSortAudio.ts';
import { playSortTone } from '../mediaVideo/algoSortAudio.ts';
import { type ArchIconStyle, resolveCanvasIconImage } from './algoSystemDesignIconLoader.ts';
import {
  ARCH_COLOR_HEX,
  type ArchColorToken,
  type ArchIconId,
  type DuelLaneConfig,
  type DuelScenario,
  type StoryboardEdge,
  type StoryboardNode,
  type StoryboardScenario,
  type SystemDesignScenario,
} from './algoSystemDesignTypes.ts';
import {
  type BaseVideoExportOptions,
  drawKaraokeSubtitleBar,
  type StepTimingSlot,
  type VideoPalette,
  type VoiceoverScriptCue,
} from '../mediaVideo/algoVideoExporter.ts';

export interface SystemDesignRenderOptions {
  iconStyle?: ArchIconStyle;
  customNodeIcons?: Record<string, string>;
  selectedNodeId?: string | null;
  connectFromNodeId?: string | null;
  /** Exact 0..1 progress inside the active spoken audio clip (overrides raw subProgress for Karaoke sync). */
  speechProgress?: number;
  /** Optional interactive 3D camera azimuth (degrees, default 45) for Anatomy 3D machines. */
  cameraAzimuth?: number;
  /** Optional interactive 3D camera elevation (degrees, default 30) for Anatomy 3D machines. */
  cameraElevation?: number;
}

export interface StoryboardStageRect {
  scale: number;
  isLandscape: boolean;
  topY: number;
  pillY: number;
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  bottomBandH: number;
  stageX: number;
  stageY: number;
  stageW: number;
  stageH: number;
}

export function computeStoryboardStageRect(
  width: number,
  height: number,
  hasBottomViz: boolean,
): StoryboardStageRect {
  const scale = Math.min(width, height) / 1080;
  const isLandscape = width > height * 1.15;
  const topY = Math.round((isLandscape ? 58 : 145) * scale);
  const pillY = topY + Math.round((isLandscape ? 96 : 124) * scale);
  const cardX = Math.round(isLandscape ? width * 0.14 : width * 0.075);
  const cardW = width - cardX * 2;
  const cardY = pillY + Math.round((isLandscape ? 34 : 44) * scale);
  const cardBottomPad = Math.round((isLandscape ? 58 : 115) * scale);
  const cardH = Math.max(260 * scale, height - cardY - cardBottomPad);
  const bottomBandH = Math.round(
    (hasBottomViz ? (isLandscape ? 128 : 196) : isLandscape ? 60 : 88) * scale,
  );
  const stageX = cardX + Math.round(26 * scale);
  const stageY = cardY + Math.round(24 * scale);
  const stageW = cardW - Math.round(52 * scale);
  const stageH = Math.max(140 * scale, cardH - bottomBandH - Math.round(32 * scale));
  return {
    scale,
    isLandscape,
    topY,
    pillY,
    cardX,
    cardY,
    cardW,
    cardH,
    bottomBandH,
    stageX,
    stageY,
    stageW,
    stageH,
  };
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
): void {
  const nw = img.naturalWidth || 1;
  const nh = img.naturalHeight || 1;
  const ratio = Math.min(maxW / nw, maxH / nh);
  const dw = nw * ratio;
  const dh = nh * ratio;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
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

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  weight: number,
  startPx: number,
  minPx: number,
  family: string,
  align: CanvasTextAlign = 'center',
): void {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  let px = Math.max(minPx, Math.round(startPx));
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${px}px ${family}`;
  let w = ctx.measureText(clean).width;
  if (w > maxW && px > minPx) {
    px = Math.max(minPx, Math.min(px - 1, Math.floor((px * maxW) / Math.max(1, w)) + 1));
    ctx.font = `${weight} ${px}px ${family}`;
    w = ctx.measureText(clean).width;
    while (w > maxW && px > minPx) {
      px -= 1;
      ctx.font = `${weight} ${px}px ${family}`;
      w = ctx.measureText(clean).width;
    }
  }
  let out = clean;
  if (w > maxW) {
    let end = clean.length;
    while (end > 3 && ctx.measureText(`${clean.slice(0, end).trimEnd()}…`).width > maxW) end -= 1;
    out = `${clean.slice(0, end).trimEnd()}…`;
  }
  ctx.fillText(out, cx, cy);
}

function drawBlueprintBg(ctx: CanvasRenderingContext2D, width: number, height: number, palette: VideoPalette, scale: number): void {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid like motion-design system videos
  const cell = Math.max(24, Math.round(64 * scale));
  ctx.save();
  ctx.strokeStyle = palette.isLight ? 'rgba(15,23,42,0.06)' : 'rgba(148,163,184,0.06)';
  ctx.lineWidth = Math.max(1, Math.round(1.2 * scale));
  ctx.beginPath();
  for (let x = 0; x <= width; x += cell) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += cell) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.restore();
}

// ── 1. CRISP VECTOR ICON LIBRARY (4K-SHARP CANVAS PATHS) ─────────────────────

export function drawArchIcon(
  ctx: CanvasRenderingContext2D,
  icon: ArchIconId,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  const r = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, size * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'cart': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.55);
      ctx.lineTo(-r * 0.48, -r * 0.55);
      ctx.lineTo(-r * 0.28, r * 0.25);
      ctx.lineTo(r * 0.65, r * 0.25);
      ctx.lineTo(r * 0.82, -r * 0.35);
      ctx.lineTo(-r * 0.4, -r * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.15, r * 0.58, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.5, r * 0.58, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'user': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.32, r * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.78, r * 0.65, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
    case 'card': {
      rr(ctx, -r * 0.82, -r * 0.54, r * 1.64, r * 1.08, r * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.16);
      ctx.lineTo(r * 0.8, -r * 0.16);
      ctx.moveTo(-r * 0.52, r * 0.22);
      ctx.lineTo(r * 0.05, r * 0.22);
      ctx.stroke();
      break;
    }
    case 'proxy_hex': {
      // Crisp bidirectional arrows ⇄ inside hexagon
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.22);
      ctx.lineTo(r * 0.55, -r * 0.22);
      ctx.moveTo(r * 0.28, -r * 0.48);
      ctx.lineTo(r * 0.58, -r * 0.22);
      ctx.lineTo(r * 0.28, r * 0.04);
      ctx.moveTo(r * 0.58, r * 0.24);
      ctx.lineTo(-r * 0.55, r * 0.24);
      ctx.moveTo(-r * 0.28, -r * 0.02);
      ctx.lineTo(-r * 0.58, r * 0.24);
      ctx.lineTo(-r * 0.28, r * 0.5);
      ctx.stroke();
      break;
    }
    case 'control':
    case 'worker': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
      }
      break;
    }
    case 'server': {
      for (const yOff of [-r * 0.52, r * 0.08]) {
        rr(ctx, -r * 0.76, yOff, r * 1.52, r * 0.48, r * 0.12);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.46, yOff + r * 0.24, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-r * 0.15, yOff + r * 0.24);
        ctx.lineTo(r * 0.5, yOff + r * 0.24);
        ctx.stroke();
      }
      break;
    }
    case 'database': {
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.48, r * 0.66, r * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.66, -r * 0.48);
      ctx.lineTo(-r * 0.66, r * 0.48);
      ctx.ellipse(0, r * 0.48, r * 0.66, r * 0.24, 0, Math.PI, 0, true);
      ctx.lineTo(r * 0.66, -r * 0.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.66, r * 0.22, 0, 0, Math.PI);
      ctx.stroke();
      break;
    }
    case 'cache': {
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.8);
      ctx.lineTo(-r * 0.52, r * 0.06);
      ctx.lineTo(r * 0.02, r * 0.06);
      ctx.lineTo(-r * 0.14, r * 0.8);
      ctx.lineTo(r * 0.54, -r * 0.08);
      ctx.lineTo(-r * 0.02, -r * 0.08);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'queue': {
      for (let i = -1; i <= 1; i++) {
        rr(ctx, -r * 0.72, i * r * 0.44 - r * 0.15, r * 1.44, r * 0.3, r * 0.08);
        ctx.stroke();
      }
      break;
    }
    case 'laptop': {
      rr(ctx, -r * 0.72, -r * 0.55, r * 1.44, r * 0.92, r * 0.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, r * 0.54);
      ctx.lineTo(r * 0.92, r * 0.54);
      ctx.stroke();
      break;
    }
    case 'monitor': {
      rr(ctx, -r * 0.78, -r * 0.62, r * 1.56, r * 1.0, r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.38);
      ctx.lineTo(0, r * 0.68);
      ctx.moveTo(-r * 0.42, r * 0.68);
      ctx.lineTo(r * 0.42, r * 0.68);
      ctx.stroke();
      break;
    }
    case 'mobile': {
      rr(ctx, -r * 0.46, -r * 0.78, r * 0.92, r * 1.56, r * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.52, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'browser': {
      rr(ctx, -r * 0.78, -r * 0.6, r * 1.56, r * 1.2, r * 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, -r * 0.22);
      ctx.lineTo(r * 0.78, -r * 0.22);
      ctx.stroke();
      for (const xOff of [-r * 0.5, -r * 0.28, -r * 0.06]) {
        ctx.beginPath();
        ctx.arc(xOff, -r * 0.41, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gateway':
    case 'lb': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, 0);
      ctx.lineTo(-r * 0.1, 0);
      ctx.lineTo(r * 0.65, -r * 0.52);
      ctx.moveTo(-r * 0.1, 0);
      ctx.lineTo(r * 0.68, 0);
      ctx.moveTo(-r * 0.1, 0);
      ctx.lineTo(r * 0.65, r * 0.52);
      ctx.stroke();
      for (const yOff of [-r * 0.52, 0, r * 0.52]) {
        ctx.beginPath();
        ctx.arc(r * 0.66, yOff, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'cdn':
    case 'dns': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.34, r * 0.68, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, 0);
      ctx.lineTo(r * 0.68, 0);
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(r * 0.66, -r * 0.46);
      ctx.lineTo(r * 0.58, r * 0.18);
      ctx.quadraticCurveTo(0, r * 0.78, 0, r * 0.82);
      ctx.quadraticCurveTo(0, r * 0.78, -r * 0.58, r * 0.18);
      ctx.lineTo(-r * 0.66, -r * 0.46);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'lock': {
      rr(ctx, -r * 0.56, -r * 0.08, r * 1.12, r * 0.8, r * 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.36, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.08, r * 0.42, Math.PI * 0.8, Math.PI * 1.95);
      ctx.arc(r * 0.32, r * 0.04, r * 0.36, Math.PI * 1.35, Math.PI * 0.5);
      ctx.lineTo(-r * 0.45, r * 0.4);
      ctx.arc(-r * 0.45, r * 0.15, r * 0.25, Math.PI * 0.5, Math.PI * 1.4);
      ctx.stroke();
      break;
    }
    case 'code': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, -r * 0.46);
      ctx.lineTo(-r * 0.74, 0);
      ctx.lineTo(-r * 0.32, r * 0.46);
      ctx.moveTo(r * 0.32, -r * 0.46);
      ctx.lineTo(r * 0.74, 0);
      ctx.lineTo(r * 0.32, r * 0.46);
      ctx.moveTo(r * 0.12, -r * 0.54);
      ctx.lineTo(-r * 0.12, r * 0.54);
      ctx.stroke();
      break;
    }
    case 'webhook': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.44, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.44, r * 0.36, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.44, r * 0.36, r * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r * 0.22);
      ctx.lineTo(-r * 0.34, r * 0.14);
      ctx.moveTo(r * 0.12, -r * 0.22);
      ctx.lineTo(r * 0.34, r * 0.14);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawHexagonPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i;
    const px = cx + Math.cos(ang) * radius;
    const py = cy + Math.sin(ang) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStatusCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  kind: 'lock' | 'x' | 'check' | 'bolt' | 'shield' | 'warn',
  tone: ArchColorToken,
): void {
  const c = ARCH_COLOR_HEX[tone];
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = c.main;
  ctx.fill();
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.stroke();

  const ink = tone === 'lime' || tone === 'amber' || tone === 'cyan' ? '#090d14' : '#ffffff';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(1.8, r * 0.2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'x') {
    const d = r * 0.38;
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d);
    ctx.lineTo(cx + d, cy + d);
    ctx.moveTo(cx + d, cy - d);
    ctx.lineTo(cx - d, cy + d);
    ctx.stroke();
  } else if (kind === 'check') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.4, cy + r * 0.04);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.44, cy - r * 0.32);
    ctx.stroke();
  } else if (kind === 'lock') {
    rr(ctx, cx - r * 0.36, cy - r * 0.04, r * 0.72, r * 0.5, r * 0.12);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.24, Math.PI, 0);
    ctx.stroke();
  } else if (kind === 'warn') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.42);
    ctx.lineTo(cx, cy + r * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.4, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawArchIcon(ctx, kind === 'bolt' ? 'cache' : 'shield', cx, cy, r * 1.25, ink);
  }
  ctx.restore();
}

function isStepVisible(stepIdx: number, fromStep?: number, untilStep?: number): boolean {
  if (fromStep !== undefined && stepIdx < fromStep) return false;
  if (untilStep !== undefined && stepIdx > untilStep) return false;
  return true;
}

function buildOrthogonalPolyline(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  route: 'orthogonal' | 'straight',
): Array<[number, number]> {
  if (route === 'straight' || Math.abs(x1 - x2) < 6 || Math.abs(y1 - y2) < 6) {
    return [
      [x1, y1],
      [x2, y2],
    ];
  }
  // Horizontal out from top/hub node, then vertical drop to child (exact Service Mesh geometry!)
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
  ];
}

function samplePolyline(pts: Array<[number, number]>, t: number): [number, number] {
  if (pts.length === 1) return pts[0];
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    total += l;
  }
  if (total <= 1e-4) return pts[0];
  let target = clamp01(t) * total;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i] || i === segLens.length - 1) {
      const ratio = segLens[i] > 1e-4 ? clamp01(target / segLens[i]) : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * ratio,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ratio,
      ];
    }
    target -= segLens[i];
  }
  return pts[pts.length - 1];
}

// ── 2. STORYBOARD RENDERER (STYLE 1: SIDECAR & SERVICE MESH 1/9 → 9/9) ───────

export function drawStoryboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  scenario: StoryboardScenario,
  stepIdx: number,
  subProgress: number,
  options: BaseVideoExportOptions,
  renderOpts?: SystemDesignRenderOptions,
): void {
  const iconStyle: ArchIconStyle = renderOpts?.iconStyle ?? 'realistic_3d';
  const customNodeIcons = renderOpts?.customNodeIcons;
  const totalSteps = Math.max(1, scenario.steps.length);
  const safeIdx = Math.max(0, Math.min(totalSteps - 1, stepIdx));
  const curStep = scenario.steps[safeIdx];
  const hasBottomViz = Boolean(curStep.bottomViz);
  const layout = computeStoryboardStageRect(width, height, hasBottomViz);
  const { scale, isLandscape, topY, pillY, cardX, cardY, cardW, cardH, bottomBandH, stageX, stageY, stageW, stageH } =
    layout;
  const sub = clamp01(subProgress);
  const enterEase = easeOutCubic(Math.min(1, sub * 3.4));
  const isAnatomyIso = iconStyle === 'anatomy_iso';

  if (isAnatomyIso) {
    drawAnatomyIsoGrid(ctx, width, height, palette, scale);
  } else {
    drawBlueprintBg(ctx, width, height, palette, scale);
  }

  // 1. Dynamic tilted Title Pill (like "Sidecar & Service Mesh")
  const bannerColor = scenario.accentHex ?? palette.accent;
  const titleText = (options.title || scenario.title).trim();
  ctx.save();
  ctx.translate(width / 2, topY);
  ctx.rotate(-0.02);
  ctx.font = `900 ${Math.round((isLandscape ? 38 : 46) * scale)}px "Segoe UI", system-ui, sans-serif`;
  const titleW = Math.min(width * 0.84, Math.max(320 * scale, ctx.measureText(titleText).width + 64 * scale));
  const titleH = Math.round((isLandscape ? 60 : 72) * scale);
  // Crisp hard offset drop shadow
  rr(ctx, -titleW / 2 + 5 * scale, -titleH / 2 + 6 * scale, titleW, titleH, 16 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  rr(ctx, -titleW / 2, -titleH / 2, titleW, titleH, 16 * scale);
  ctx.fillStyle = bannerColor;
  ctx.fill();
  ctx.fillStyle = '#090d14';
  drawFittedText(
    ctx,
    titleText,
    0,
    2 * scale,
    titleW - 36 * scale,
    900,
    Math.round((isLandscape ? 36 : 44) * scale),
    Math.round(20 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );
  ctx.restore();

  // 2. Subtitle ("System Design")
  ctx.fillStyle = palette.mutedText;
  drawFittedText(
    ctx,
    options.subtitle || scenario.subtitle,
    width / 2,
    topY + Math.round((isLandscape ? 54 : 68) * scale),
    width * 0.82,
    600,
    Math.round((isLandscape ? 21 : 25) * scale),
    Math.round(14 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  // 3. Step Pill ("1/9 THE MESS", "3/9 mTLS")
  const stepPillText = `${safeIdx + 1}/${totalSteps}  ${curStep.badge}`;
  const popScale = 0.92 + 0.08 * enterEase;
  ctx.save();
  ctx.translate(width / 2, pillY);
  ctx.scale(popScale, popScale);
  ctx.font = `900 ${Math.round((isLandscape ? 22 : 26) * scale)}px "Cascadia Mono", Consolas, monospace`;
  const spW = Math.min(width * 0.78, Math.max(200 * scale, ctx.measureText(stepPillText).width + 44 * scale));
  const spH = Math.round((isLandscape ? 38 : 44) * scale);
  rr(ctx, -spW / 2 + 4 * scale, -spH / 2 + 4 * scale, spW, spH, 12 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  rr(ctx, -spW / 2, -spH / 2, spW, spH, 12 * scale);
  ctx.fillStyle = palette.isLight ? '#0f172a' : '#f8fafc';
  ctx.fill();
  ctx.fillStyle = palette.isLight ? '#ffffff' : '#090d14';
  drawFittedText(
    ctx,
    stepPillText,
    0,
    1 * scale,
    spW - 24 * scale,
    900,
    Math.round((isLandscape ? 20 : 24) * scale),
    Math.round(13 * scale),
    '"Cascadia Mono", Consolas, monospace',
  );
  ctx.restore();

  // 4. Main Architecture Card Stage
  rr(ctx, cardX, cardY, cardW, cardH, Math.round(28 * scale));
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = Math.max(1.8, Math.round(2.4 * scale));
  ctx.stroke();

  const toStage = (nx: number, ny: number): [number, number] => [
    stageX + (nx / 100) * stageW,
    stageY + (ny / 100) * stageH,
  ];

  // 4a. Dashed Groups (Pods / VPC / Clusters)
  for (const grp of scenario.groups ?? []) {
    if (!isStepVisible(safeIdx, grp.fromStep, grp.untilStep)) continue;
    const gx = stageX + (grp.x / 100) * stageW;
    const gy = stageY + (grp.y / 100) * stageH;
    const gw = (grp.w / 100) * stageW;
    const gh = (grp.h / 100) * stageH;
    const isFresh = grp.fromStep === safeIdx;
    ctx.save();
    ctx.globalAlpha = isFresh ? enterEase : 1;
    ctx.setLineDash([Math.round(8 * scale), Math.round(6 * scale)]);
    rr(ctx, gx, gy, gw, gh, Math.round(16 * scale));
    ctx.strokeStyle = grp.color ? ARCH_COLOR_HEX[grp.color].border : 'rgba(148,163,184,0.38)';
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();
    ctx.setLineDash([]);
    if (grp.label) {
      ctx.fillStyle = palette.mutedText;
      drawFittedText(
        ctx,
        grp.label,
        gx + gw / 2,
        gy + Math.round(14 * scale),
        gw - 16 * scale,
        800,
        Math.round(12 * scale),
        Math.round(9 * scale),
        '"Cascadia Mono", Consolas, monospace',
      );
    }
    ctx.restore();
  }

  // Build visible node map
  const nodePos = new Map<string, { x: number; y: number; node: StoryboardNode }>();
  for (const nd of scenario.nodes) {
    if (!isStepVisible(safeIdx, nd.fromStep, nd.untilStep)) continue;
    const [px, py] = toStage(nd.x, nd.y);
    nodePos.set(nd.id, { x: px, y: py, node: nd });
  }

  // 4b. Connection Wires & Mid-Badges
  const edgePolylines = new Map<string, { pts: Array<[number, number]>; edge: StoryboardEdge }>();
  const activeEdgeIds = new Set((curStep.packets ?? []).map((p) => p.edgeId));

  for (const edge of scenario.edges) {
    if (!isStepVisible(safeIdx, edge.fromStep, edge.untilStep)) continue;
    const a = nodePos.get(edge.from);
    const b = nodePos.get(edge.to);
    if (!a || !b) continue;
    const pts = buildOrthogonalPolyline(a.x, a.y, b.x, b.y, edge.route ?? 'orthogonal');
    edgePolylines.set(edge.id, { pts, edge });
    const isActive = activeEdgeIds.has(edge.id);

    ctx.save();
    if (isAnatomyIso) {
      drawShadedConduit2D(ctx, pts, (isActive ? 5.2 : 3.8) * scale, {
        bodyColor: isActive ? palette.secondary : palette.isLight ? '#94a3b8' : '#334155',
        highlightColor: isActive ? '#ffffff' : palette.isLight ? '#f8fafc' : '#94a3b8',
        borderColor: palette.isLight ? '#1e293b' : '#020617',
        dashed: edge.dashed,
      });
    } else {
      if (edge.dashed) ctx.setLineDash([Math.round(7 * scale), Math.round(6 * scale)]);
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = isActive ? palette.secondary : palette.isLight ? 'rgba(51,65,85,0.4)' : 'rgba(148,163,184,0.36)';
      ctx.lineWidth = Math.max(2, Math.round((isActive ? 3.2 : 2.3) * scale));
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (edge.midBadge && isStepVisible(safeIdx, edge.midBadge.fromStep, edge.midBadge.untilStep)) {
      const [mx, my] = samplePolyline(pts, 0.48);
      const mbTone = edge.midBadge.tone ?? 'lime';
      if (edge.midBadge.icon === 'text' && edge.midBadge.text) {
        const bw = Math.round(88 * scale);
        const bh = Math.round(28 * scale);
        rr(ctx, mx - bw / 2, my - bh / 2, bw, bh, 8 * scale);
        ctx.fillStyle = ARCH_COLOR_HEX[mbTone].main;
        ctx.fill();
        ctx.fillStyle = '#090d14';
        drawFittedText(ctx, edge.midBadge.text, mx, my, bw - 10 * scale, 800, Math.round(13 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
      } else if (edge.midBadge.icon !== 'text') {
        drawStatusCircle(ctx, mx, my, Math.round(16 * scale), edge.midBadge.icon, mbTone);
      }
    }
    ctx.restore();
  }

  // 4c. Architecture Nodes (Boxes, Hex Sidecars, Control Plane Pills)
  const hiNodes = new Set(curStep.highlightNodeIds ?? []);
  const boxSize = Math.round((isLandscape ? 70 : 94) * scale);
  const hexRadius = Math.round((isLandscape ? 38 : 50) * scale);

  for (const [, { x, y, node }] of nodePos) {
    const col = ARCH_COLOR_HEX[node.color];
    const isHi = hiNodes.has(node.id);
    const isFresh = node.fromStep === safeIdx;
    const activePills = (node.stackPills ?? []).filter((p) => isStepVisible(safeIdx, p.fromStep, p.untilStep));
    const hasErrorAlert = (node.alerts ?? []).some(
      (al) => (al.kind === 'x' || al.kind === 'warn') && isStepVisible(safeIdx, al.fromStep, al.untilStep),
    );
    const animPhase = (safeIdx + sub) * 0.45;
    const resolvedIcon = resolveCanvasIconImage({
      style: iconStyle,
      icon: node.icon,
      label: node.label,
      sublabel: node.sublabel,
      techBadge: node.techBadge,
      nodeId: node.id,
      customIcons: customNodeIcons,
    });

    ctx.save();
    ctx.globalAlpha = isFresh ? enterEase : 1;
    if (isFresh) {
      ctx.translate(x, y);
      const s = 0.78 + 0.22 * enterEase;
      ctx.scale(s, s);
      ctx.translate(-x, -y);
    }

    if (node.shape === 'pill') {
      const pw = Math.round((isLandscape ? 248 : 312) * scale);
      const ph = Math.round((isLandscape ? 46 : 56) * scale);
      rr(ctx, x - pw / 2, y - ph / 2, pw, ph, Math.round(16 * scale));
      ctx.fillStyle = col.bg;
      ctx.fill();
      ctx.strokeStyle = col.border;
      ctx.lineWidth = Math.max(2, Math.round((isHi ? 3.2 : 2.2) * scale));
      ctx.stroke();

      const pillIconX = x - pw / 2 + Math.round(30 * scale);
      const pillIconSz = Math.round((isLandscape ? 32 : 38) * scale);
      if (resolvedIcon) {
        ctx.save();
        rr(ctx, pillIconX - pillIconSz / 2, y - pillIconSz / 2, pillIconSz, pillIconSz, Math.round(9 * scale));
        ctx.fillStyle = resolvedIcon.is3dTile ? '#0d111a' : resolvedIcon.needsLightPad && !palette.isLight ? '#f1f5f9' : 'rgba(13,17,26,0.72)';
        ctx.fill();
        ctx.clip();
        if (resolvedIcon.is3dTile) {
          drawContainedImage(ctx, resolvedIcon.img, pillIconX, y, pillIconSz * 1.14, pillIconSz * 1.14);
        } else {
          drawContainedImage(ctx, resolvedIcon.img, pillIconX, y, pillIconSz * 0.78, pillIconSz * 0.78);
        }
        ctx.restore();
        rr(ctx, pillIconX - pillIconSz / 2, y - pillIconSz / 2, pillIconSz, pillIconSz, Math.round(9 * scale));
        ctx.strokeStyle = col.border;
        ctx.lineWidth = Math.max(1.2, Math.round(1.4 * scale));
        ctx.stroke();
      } else if (isAnatomyIso) {
        drawAnatomyHardwareNode(ctx, node.icon, pillIconX, y, Math.round(pillIconSz * 1.08), col.main, palette, {
          isActive: isHi,
          isError: hasErrorAlert,
          animPhase,
          label: node.label,
        });
      } else {
        drawArchIcon(ctx, node.icon, pillIconX, y, Math.round(28 * scale), col.soft);
      }

      ctx.fillStyle = palette.text;
      drawFittedText(
        ctx,
        node.label,
        x + Math.round(16 * scale),
        y,
        pw - Math.round(70 * scale),
        800,
        Math.round((isLandscape ? 20 : 24) * scale),
        Math.round(13 * scale),
        '"Segoe UI", system-ui, sans-serif',
      );
    } else if (node.shape === 'hex') {
      if (isAnatomyIso && !resolvedIcon) {
        if (isHi) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(x, y + Math.round(hexRadius * 0.4), hexRadius * 1.12, hexRadius * 0.56, 0, 0, Math.PI * 2);
          ctx.fillStyle = col.bg;
          ctx.fill();
          ctx.strokeStyle = col.border;
          ctx.lineWidth = Math.max(1.5, 2.2 * scale);
          ctx.stroke();
          ctx.restore();
        }
        drawAnatomyHardwareNode(ctx, node.icon, x, y, Math.round(hexRadius * 1.92), col.main, palette, {
          isActive: isHi,
          isError: hasErrorAlert,
          animPhase,
          label: node.label,
        });
      } else {
        if (isHi) {
          ctx.save();
          drawHexagonPath(ctx, x, y, hexRadius + Math.round(7 * scale));
          ctx.fillStyle = col.bg;
          ctx.fill();
          ctx.restore();
        }
        drawHexagonPath(ctx, x, y, hexRadius);
        ctx.fillStyle = resolvedIcon?.is3dTile ? '#0d111a' : palette.isLight ? '#ede9fe' : '#231c3d';
        ctx.fill();

        if (resolvedIcon) {
          ctx.save();
          drawHexagonPath(ctx, x, y, Math.max(4, hexRadius - Math.round(1.5 * scale)));
          ctx.clip();
          if (resolvedIcon.is3dTile) {
            drawContainedImage(ctx, resolvedIcon.img, x, y, hexRadius * 2.18, hexRadius * 2.18);
          } else {
            if (resolvedIcon.needsLightPad && !palette.isLight) {
              ctx.beginPath();
              ctx.arc(x, y, hexRadius * 0.68, 0, Math.PI * 2);
              ctx.fillStyle = '#f1f5f9';
              ctx.fill();
            }
            drawContainedImage(ctx, resolvedIcon.img, x, y, hexRadius * 1.16, hexRadius * 1.16);
          }
          ctx.restore();
        } else {
          drawArchIcon(ctx, node.icon, x, y, Math.round(hexRadius * 1.05), col.soft);
        }

        drawHexagonPath(ctx, x, y, hexRadius);
        ctx.strokeStyle = col.border;
        ctx.lineWidth = Math.max(2, Math.round((isHi ? 3.6 : 2.6) * scale));
        ctx.stroke();
      }

      if (node.label) {
        ctx.fillStyle = palette.text;
        drawFittedText(
          ctx,
          node.label,
          x,
          y + hexRadius + Math.round(18 * scale),
          Math.round(145 * scale),
          800,
          Math.round(16 * scale),
          Math.round(11 * scale),
          '"Segoe UI", system-ui, sans-serif',
        );
      }
    } else {
      // Standard glowing service box — expands vertically cleanly when stackPills are active (Step 1/9 THE MESS!)
      const pillRowH = Math.round((isLandscape ? 22 : 26) * scale);
      const stackH = activePills.length > 0 ? activePills.length * (pillRowH + Math.round(5 * scale)) + Math.round(10 * scale) : 0;
      const bw = Math.round(activePills.length > 0 ? boxSize * 1.42 : boxSize);
      const bh = Math.round(boxSize + stackH);
      const bx = x - bw / 2;
      const by = y - bh / 2;
      const boxRad = Math.round(18 * scale);

      if (isAnatomyIso && !resolvedIcon && activePills.length === 0) {
        // Pure Anatomy Isometric 3D Physical Hardware Node (no flat 2D square box around it!)
        if (isHi) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(x, y + Math.round(boxSize * 0.24), boxSize * 0.68, boxSize * 0.34, 0, 0, Math.PI * 2);
          ctx.fillStyle = col.bg;
          ctx.fill();
          ctx.strokeStyle = col.border;
          ctx.lineWidth = Math.max(1.5, 2.2 * scale);
          ctx.stroke();
          ctx.restore();
        }
        drawAnatomyHardwareNode(
          ctx,
          node.icon,
          x,
          y - Math.round(4 * scale),
          Math.round(boxSize * 1.18),
          col.main,
          palette,
          {
            isActive: isHi,
            isError: hasErrorAlert,
            animPhase,
            label: `${node.label} ${node.sublabel ?? ''}`,
          },
        );
      } else {
        if (isHi) {
          rr(ctx, bx - 5 * scale, by - 5 * scale, bw + 10 * scale, bh + 10 * scale, Math.round(21 * scale));
          ctx.fillStyle = col.bg;
          ctx.fill();
        }

        rr(ctx, bx, by, bw, bh, boxRad);
        ctx.fillStyle = resolvedIcon?.is3dTile && activePills.length === 0 ? '#0d111a' : col.bg;
        ctx.fill();

        // Icon position: top of box if stackPills exist, full-bleed / centered otherwise
        const iconCy = activePills.length > 0 ? by + Math.round(boxSize * 0.48) : y;
        if (activePills.length > 0) {
          const innerS = Math.round(boxSize * 0.76);
          const innerRad = Math.round(14 * scale);
          rr(ctx, x - innerS / 2, iconCy - innerS / 2, innerS, innerS, innerRad);
          ctx.fillStyle = resolvedIcon?.is3dTile
            ? '#0d111a'
            : resolvedIcon?.needsLightPad && !palette.isLight
            ? '#f1f5f9'
            : 'rgba(0,0,0,0.28)';
          ctx.fill();
          if (resolvedIcon) {
            ctx.save();
            rr(ctx, x - innerS / 2, iconCy - innerS / 2, innerS, innerS, innerRad);
            ctx.clip();
            if (resolvedIcon.is3dTile) {
              drawContainedImage(ctx, resolvedIcon.img, x, iconCy, innerS * 1.14, innerS * 1.14);
            } else {
              drawContainedImage(ctx, resolvedIcon.img, x, iconCy, innerS * 0.76, innerS * 0.76);
            }
            ctx.restore();
          } else if (isAnatomyIso) {
            drawAnatomyHardwareNode(ctx, node.icon, x, iconCy, Math.round(innerS * 0.96), col.main, palette, {
              isActive: isHi,
              isError: hasErrorAlert,
              animPhase,
              label: `${node.label} ${node.sublabel ?? ''}`,
            });
          } else {
            drawArchIcon(ctx, node.icon, x, iconCy, Math.round(boxSize * 0.44), col.soft);
          }
          rr(ctx, x - innerS / 2, iconCy - innerS / 2, innerS, innerS, innerRad);
          ctx.strokeStyle = col.border;
          ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
          ctx.stroke();
        } else if (resolvedIcon) {
          ctx.save();
          rr(ctx, bx + 1.5 * scale, by + 1.5 * scale, bw - 3 * scale, bh - 3 * scale, Math.max(4, boxRad - 1.5 * scale));
          ctx.clip();
          if (resolvedIcon.is3dTile) {
            drawContainedImage(ctx, resolvedIcon.img, x, y, bw * 1.14, bh * 1.14);
          } else {
            if (resolvedIcon.needsLightPad && !palette.isLight) {
              const padS = Math.round(bw * 0.78);
              rr(ctx, x - padS / 2, y - padS / 2, padS, padS, Math.round(13 * scale));
              ctx.fillStyle = '#f1f5f9';
              ctx.fill();
            } else if (!palette.isLight) {
              const padS = Math.round(bw * 0.86);
              rr(ctx, x - padS / 2, y - padS / 2, padS, padS, Math.round(14 * scale));
              ctx.fillStyle = 'rgba(13,17,26,0.72)';
              ctx.fill();
            }
            drawContainedImage(ctx, resolvedIcon.img, x, y, bw * 0.68, bh * 0.68);
          }
          ctx.restore();
        } else {
          drawArchIcon(ctx, node.icon, x, iconCy, Math.round(boxSize * 0.56), col.soft);
        }

        rr(ctx, bx, by, bw, bh, boxRad);
        ctx.strokeStyle = col.border;
        ctx.lineWidth = Math.max(2, Math.round((isHi ? 3.4 : 2.4) * scale));
        ctx.stroke();
      }

      // Render internal stackPills (retry v1 / TLS / no TLS / metrics)
      activePills.forEach((sp, i) => {
        const spCol = ARCH_COLOR_HEX[sp.tone];
        const py = by + Math.round(boxSize * 0.94) + i * (pillRowH + Math.round(5 * scale));
        const px = bx + Math.round(10 * scale);
        const pw = bw - Math.round(20 * scale);
        ctx.save();
        if (sp.dashed) ctx.setLineDash([Math.round(5 * scale), Math.round(4 * scale)]);
        rr(ctx, px, py, pw, pillRowH, Math.round(8 * scale));
        ctx.fillStyle = spCol.bg;
        ctx.fill();
        ctx.strokeStyle = spCol.border;
        ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = palette.text;
        drawFittedText(
          ctx,
          sp.text,
          x,
          py + pillRowH / 2 + 1,
          pw - 10 * scale,
          700,
          Math.round((isLandscape ? 13 : 15) * scale),
          Math.round(10 * scale),
          '"Cascadia Mono", Consolas, monospace',
        );
        ctx.restore();
      });

      // Tech Badge (Java, Py, Go)
      if (node.techBadge && isStepVisible(safeIdx, undefined, node.techBadgeUntilStep)) {
        const tbW = Math.round(Math.max(46 * scale, (node.techBadge.length * 10 + 18) * scale));
        const tbH = Math.round(24 * scale);
        const tbx = bx + bw - tbW + Math.round(8 * scale);
        const tby = by - Math.round(10 * scale);
        rr(ctx, tbx, tby, tbW, tbH, Math.round(12 * scale));
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = col.border;
        ctx.lineWidth = Math.max(1.4, Math.round(1.8 * scale));
        ctx.stroke();
        ctx.fillStyle = col.soft;
        drawFittedText(ctx, node.techBadge, tbx + tbW / 2, tby + tbH / 2 + 1, tbW - 8 * scale, 800, Math.round(13 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
      }

      // Label below box
      if (node.label) {
        ctx.fillStyle = palette.text;
        drawFittedText(
          ctx,
          node.label,
          x,
          by + bh + Math.round(20 * scale),
          Math.round(170 * scale),
          800,
          Math.round((isLandscape ? 17 : 21) * scale),
          Math.round(12 * scale),
          '"Segoe UI", system-ui, sans-serif',
        );
        if (node.sublabel) {
          ctx.fillStyle = palette.mutedText;
          drawFittedText(
            ctx,
            node.sublabel,
            x,
            by + bh + Math.round(41 * scale),
            Math.round(165 * scale),
            600,
            Math.round((isLandscape ? 13 : 15) * scale),
            Math.round(10 * scale),
            '"Cascadia Mono", Consolas, monospace',
          );
        }
      }
    }

    // Node Corner Alerts (X, Check, Lock, v1/v2 tags)
    for (const al of node.alerts ?? []) {
      if (!isStepVisible(safeIdx, al.fromStep, al.untilStep)) continue;
      const half = node.shape === 'hex' ? hexRadius * 0.78 : boxSize * 0.52;
      const ax = x + half;
      const ay = al.pos === 'br' ? y + half * 0.85 : y - half * 0.85;
      const tone = al.tone ?? (al.kind === 'x' ? 'red' : 'lime');
      if (al.kind === 'tag' && al.text) {
        const tw = Math.round(44 * scale);
        const th = Math.round(24 * scale);
        rr(ctx, ax - tw / 2, ay - th / 2, tw, th, Math.round(12 * scale));
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = ARCH_COLOR_HEX[tone].border;
        ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
        ctx.stroke();
        ctx.fillStyle = ARCH_COLOR_HEX[tone].soft;
        drawFittedText(ctx, al.text, ax, ay + 1, tw - 8 * scale, 800, Math.round(13 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
      } else if (al.kind !== 'tag') {
        drawStatusCircle(ctx, ax, ay, Math.round(15 * scale), al.kind, tone);
      }
    }
    ctx.restore();
  }

  // 4d. Animated Glowing Packets along Wires
  for (const pkt of curStep.packets ?? []) {
    const info = edgePolylines.get(pkt.edgeId);
    if (!info) continue;
    const delay = pkt.delayRatio ?? 0;
    const span = Math.max(0.25, 1 - delay);
    const localT = clamp01((sub - delay) / span);
    if (sub < delay) continue;

    const pts = pkt.reverse ? [...info.pts].reverse() : info.pts;
    const col = ARCH_COLOR_HEX[pkt.color ?? 'amber'];

    if (pkt.dropAt !== undefined && localT >= pkt.dropAt) {
      // Dramatic mid-flight red X drop burst!
      const [dx, dy] = samplePolyline(pts, pkt.dropAt);
      const fade = 1 - clamp01((localT - pkt.dropAt) / Math.max(0.15, 1 - pkt.dropAt)) * 0.55;
      ctx.save();
      ctx.globalAlpha = fade;
      drawStatusCircle(ctx, dx, dy, Math.round(18 * scale), 'x', 'red');
      ctx.restore();
      continue;
    }

    const travelT = pkt.dropAt !== undefined ? Math.min(pkt.dropAt, localT) : localT;
    const [px, py] = samplePolyline(pts, easeInOutQuad(travelT));

    if (isAnatomyIso) {
      drawAnatomyPacketCapsule(ctx, px, py, pkt.label, col.main, scale, palette.isLight);
    } else {
      ctx.save();
      if (pkt.label) {
        ctx.font = `800 ${Math.round((isLandscape ? 14 : 16) * scale)}px "Cascadia Mono", Consolas, monospace`;
        const pw = Math.max(Math.round(52 * scale), Math.round(ctx.measureText(pkt.label).width + 22 * scale));
        const ph = Math.round((isLandscape ? 26 : 30) * scale);
        rr(ctx, px - pw / 2, py - ph / 2, pw, ph, Math.round(10 * scale));
        ctx.fillStyle = col.main;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
        ctx.stroke();
        ctx.fillStyle = pkt.color === 'lime' || pkt.color === 'amber' || pkt.color === 'cyan' ? '#090d14' : '#ffffff';
        drawFittedText(ctx, pkt.label, px, py + 1, pw - 10 * scale, 800, Math.round((isLandscape ? 13 : 15) * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
      } else {
        ctx.beginPath();
        ctx.arc(px, py, Math.round(10 * scale), 0, Math.PI * 2);
        ctx.fillStyle = col.main;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4e. Floating Callout Pill (e.g. "plain text", "CACHE HIT", "429 Too Many")
  if (curStep.callout) {
    const [cx, cy] = toStage(curStep.callout.x, curStep.callout.y);
    const col = ARCH_COLOR_HEX[curStep.callout.tone];
    ctx.save();
    ctx.globalAlpha = enterEase;
    ctx.font = `800 ${Math.round((isLandscape ? 15 : 18) * scale)}px "Cascadia Mono", Consolas, monospace`;
    const cw = Math.max(Math.round(92 * scale), Math.round(ctx.measureText(curStep.callout.text).width + 28 * scale));
    const ch = Math.round((isLandscape ? 30 : 36) * scale);
    rr(ctx, cx - cw / 2, cy - ch / 2, cw, ch, Math.round(14 * scale));
    ctx.fillStyle = col.bg;
    ctx.fill();
    ctx.strokeStyle = col.border;
    ctx.lineWidth = Math.max(1.8, Math.round(2.2 * scale));
    ctx.stroke();
    ctx.fillStyle = col.soft;
    drawFittedText(ctx, curStep.callout.text, cx, cy + 1, cw - 12 * scale, 800, Math.round((isLandscape ? 14 : 17) * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
    ctx.restore();
  }

  // 4f. Optional Interactive Canvas Editor selection / link-source highlight rings
  if (renderOpts?.selectedNodeId || renderOpts?.connectFromNodeId) {
    for (const node of scenario.nodes) {
      const isSel = renderOpts.selectedNodeId === node.id;
      const isConn = renderOpts.connectFromNodeId === node.id;
      if (!isSel && !isConn) continue;
      const [nx, ny] = toStage(node.x, node.y);
      const ringR = Math.round((isLandscape ? 50 : 62) * scale);
      ctx.save();
      ctx.setLineDash([Math.round(7 * scale), Math.round(5 * scale)]);
      ctx.beginPath();
      ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = isConn ? '#3b82f6' : '#e5484d';
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // 5. Bottom Caption (Dynamic Word-by-Word Karaoke Subtitles or Classic Caption) + Optional Mini-Viz inside Card
  const sepY = cardY + cardH - bottomBandH;
  ctx.fillStyle = palette.border;
  ctx.fillRect(cardX + Math.round(26 * scale), sepY, cardW - Math.round(52 * scale), Math.max(1, Math.round(1.5 * scale)));

  const captionCenterY = sepY + Math.round((hasBottomViz ? 28 : bottomBandH / 2) * scale);
  if (options.includeSubtitles) {
    drawKaraokeSubtitleBar(
      ctx,
      width / 2,
      captionCenterY,
      cardW - Math.round(64 * scale),
      curStep.caption,
      renderOpts?.speechProgress ?? sub,
      palette,
      scale,
      Math.round((isLandscape ? 19 : 23) * scale),
    );
  } else {
    ctx.fillStyle = palette.mutedText;
    drawFittedText(
      ctx,
      curStep.caption,
      width / 2,
      captionCenterY,
      cardW - Math.round(64 * scale),
      600,
      Math.round((isLandscape ? 18 : 22) * scale),
      Math.round(13 * scale),
      '"Segoe UI", system-ui, sans-serif',
    );
  }

  if (curStep.bottomViz) {
    const vzY = sepY + Math.round(54 * scale);
    const vzX = cardX + Math.round(48 * scale);
    const vzW = cardW - Math.round(96 * scale);
    const vz = curStep.bottomViz;

    if (vz.kind === 'trace_bars') {
      const rowH = Math.round((isLandscape ? 22 : 34) * scale);
      const labelW = Math.round(115 * scale);
      const barAreaW = vzW - labelW - Math.round(16 * scale);
      vz.rows.slice(0, 3).forEach((row, i) => {
        const ry = vzY + i * (rowH + Math.round(8 * scale));
        ctx.fillStyle = palette.text;
        drawFittedText(ctx, row.label, vzX + labelW - Math.round(10 * scale), ry + rowH / 2, labelW, 700, Math.round(16 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace', 'right');
        const bx = vzX + labelW + Math.round(8 * scale) + row.start * barAreaW;
        const bw = Math.max(10 * scale, row.width * barAreaW * easeOutCubic(Math.min(1, sub * 1.4)));
        rr(ctx, bx, ry + Math.round(4 * scale), bw, rowH - Math.round(8 * scale), Math.round(8 * scale));
        ctx.fillStyle = ARCH_COLOR_HEX[row.color].main;
        ctx.fill();
      });
    } else if (vz.kind === 'compare_bars') {
      const rowH = Math.round((isLandscape ? 26 : 38) * scale);
      const labelW = Math.round(135 * scale);
      const valW = Math.round(96 * scale);
      const barAreaW = Math.max(80 * scale, vzW - labelW - valW - Math.round(24 * scale));
      vz.rows.slice(0, 2).forEach((row, i) => {
        const ry = vzY + Math.round(8 * scale) + i * (rowH + Math.round(14 * scale));
        ctx.fillStyle = palette.text;
        drawFittedText(ctx, row.label, vzX + labelW - Math.round(12 * scale), ry + rowH / 2, labelW, 700, Math.round(17 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace', 'right');
        const bx = vzX + labelW + Math.round(6 * scale);
        const bw = Math.max(14 * scale, row.pct * barAreaW * easeOutCubic(Math.min(1, sub * 1.5)));
        rr(ctx, bx, ry + Math.round(4 * scale), bw, rowH - Math.round(8 * scale), Math.round(8 * scale));
        ctx.fillStyle = row.hatched ? 'rgba(148,163,184,0.34)' : ARCH_COLOR_HEX[row.color].main;
        ctx.fill();
        if (row.hatched) {
          ctx.strokeStyle = ARCH_COLOR_HEX[row.color].border;
          ctx.lineWidth = Math.max(1.2, Math.round(1.5 * scale));
          ctx.stroke();
        }
        if (row.valueText) {
          ctx.fillStyle = ARCH_COLOR_HEX[row.color].soft;
          drawFittedText(ctx, row.valueText, bx + bw + Math.round(12 * scale), ry + rowH / 2, valW, 800, Math.round(16 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace', 'left');
        }
      });
    } else if (vz.kind === 'mini_handshake') {
      const my = vzY + Math.round((isLandscape ? 32 : 52) * scale);
      const leftX = vzX + vzW * 0.22;
      const rightX = vzX + vzW * 0.78;
      ctx.save();
      ctx.setLineDash([Math.round(8 * scale), Math.round(6 * scale)]);
      ctx.beginPath();
      ctx.moveTo(leftX + Math.round(52 * scale), my);
      ctx.lineTo(rightX - Math.round(52 * scale), my);
      ctx.strokeStyle = ARCH_COLOR_HEX[vz.centerTone].border;
      ctx.lineWidth = Math.max(2, Math.round(2.6 * scale));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      drawStatusCircle(ctx, width / 2, my, Math.round(20 * scale), vz.centerIcon, vz.centerTone);
      for (const [lx, lbl] of [[leftX, vz.leftLabel], [rightX, vz.rightLabel]] as const) {
        const bw = Math.round(132 * scale);
        const bh = Math.round(38 * scale);
        rr(ctx, lx - bw / 2, my - bh / 2, bw, bh, Math.round(10 * scale));
        ctx.fillStyle = ARCH_COLOR_HEX.violet.bg;
        ctx.fill();
        ctx.strokeStyle = ARCH_COLOR_HEX.violet.border;
        ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
        ctx.stroke();
        ctx.fillStyle = palette.text;
        drawFittedText(ctx, lbl, lx, my + 1, bw - 12 * scale, 800, Math.round(15 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace');
      }
    } else if (vz.kind === 'slot_strip') {
      const my = vzY + Math.round((isLandscape ? 32 : 48) * scale);
      const n = Math.max(1, vz.items.length);
      const gap = Math.round(10 * scale);
      const itemW = Math.min(Math.round(110 * scale), Math.floor((vzW - gap * (n - 1)) / n));
      const totalW = n * itemW + (n - 1) * gap;
      const startX = width / 2 - totalW / 2;
      vz.items.forEach((it, i) => {
        const ix = startX + i * (itemW + gap);
        const col = ARCH_COLOR_HEX[it.tone];
        rr(ctx, ix, my - Math.round(20 * scale), itemW, Math.round(40 * scale), Math.round(10 * scale));
        ctx.fillStyle = col.bg;
        ctx.fill();
        ctx.strokeStyle = col.border;
        ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
        ctx.stroke();
        ctx.fillStyle = palette.text;
        drawFittedText(ctx, it.text, ix + itemW / 2, my + 1, itemW - 8 * scale, 800, Math.round(15 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
      });
    }
  }

  // 6. Watermark below card
  if (options.watermark.trim()) {
    ctx.fillStyle = palette.mutedText;
    drawFittedText(
      ctx,
      options.watermark.trim(),
      width / 2,
      height - Math.round((isLandscape ? 28 : 54) * scale),
      width * 0.7,
      700,
      Math.round((isLandscape ? 18 : 22) * scale),
      Math.round(13 * scale),
      '"Cascadia Mono", Consolas, monospace',
    );
  }
}

// ── 3. DUEL 1V1 RENDERER (STYLE 2: TCP VS UDP WITH SOUND ON) ─────────────────

function drawDuelDeviceBadge(
  ctx: CanvasRenderingContext2D,
  icon: ArchIconId,
  label: string,
  laneName: string,
  nodeId: string,
  cx: number,
  cy: number,
  iconSz: number,
  scale: number,
  col: { main: string; soft: string; bg: string; border: string },
  palette: VideoPalette,
  iconStyle: ArchIconStyle,
  customNodeIcons?: Record<string, string>,
): void {
  const resolved = resolveCanvasIconImage({
    style: iconStyle,
    icon,
    label,
    sublabel: laneName,
    nodeId,
    customIcons: customNodeIcons,
  });
  if (!resolved) {
    if (iconStyle === 'anatomy_iso') {
      drawAnatomyHardwareNode(ctx, icon, cx, cy - Math.round(4 * scale), Math.round(iconSz * 1.24), col.main, palette, {
        isActive: true,
        animPhase: 0.2,
        label: `${label} ${laneName}`,
      });
      return;
    }
    drawArchIcon(ctx, icon, cx, cy, iconSz, col.main);
    return;
  }
  const tileSz = Math.round(iconSz * 1.18);
  const rad = Math.round(16 * scale);
  const tx = cx - tileSz / 2;
  const ty = cy - tileSz / 2;

  // Soft outer glow halo
  rr(ctx, tx - 4 * scale, ty - 4 * scale, tileSz + 8 * scale, tileSz + 8 * scale, rad + 3 * scale);
  ctx.fillStyle = col.bg;
  ctx.fill();

  rr(ctx, tx, ty, tileSz, tileSz, rad);
  ctx.fillStyle = resolved.is3dTile ? '#0d111a' : resolved.needsLightPad && !palette.isLight ? '#f1f5f9' : '#0f1524';
  ctx.fill();

  ctx.save();
  rr(ctx, tx + 1.5 * scale, ty + 1.5 * scale, tileSz - 3 * scale, tileSz - 3 * scale, Math.max(4, rad - 1.5 * scale));
  ctx.clip();
  if (resolved.is3dTile) {
    drawContainedImage(ctx, resolved.img, cx, cy, tileSz * 1.14, tileSz * 1.14);
  } else {
    drawContainedImage(ctx, resolved.img, cx, cy, tileSz * 0.72, tileSz * 0.72);
  }
  ctx.restore();

  rr(ctx, tx, ty, tileSz, tileSz, rad);
  ctx.strokeStyle = col.border;
  ctx.lineWidth = Math.max(2, Math.round(2.4 * scale));
  ctx.stroke();
}

function drawDuelLane(
  ctx: CanvasRenderingContext2D,
  lane: DuelLaneConfig,
  sidePrefix: 'left' | 'right',
  laneX: number,
  laneW: number,
  topY: number,
  botY: number,
  t: number,
  scale: number,
  isLandscape: boolean,
  palette: VideoPalette,
  iconStyle: ArchIconStyle,
  customNodeIcons?: Record<string, string>,
): void {
  const col = ARCH_COLOR_HEX[lane.color];
  const [winStart, winEnd] = lane.activeWindow;
  const isFinalReveal = t >= 0.92;
  const isActive = isFinalReveal || (t >= winStart - 0.01 && t <= winEnd + 0.03);
  const laneAlpha = isActive ? 1 : t > winEnd ? 0.52 : 0.34;
  const cx = laneX + laneW / 2;

  ctx.save();
  ctx.globalAlpha = laneAlpha;

  // Lane Title & Subtitle
  ctx.fillStyle = col.main;
  drawFittedText(
    ctx,
    lane.name,
    cx,
    topY + Math.round((isLandscape ? 22 : 28) * scale),
    laneW - Math.round(24 * scale),
    900,
    Math.round((isLandscape ? 28 : 34) * scale),
    Math.round(16 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );
  ctx.fillStyle = palette.mutedText;
  drawFittedText(
    ctx,
    lane.subtitle,
    cx,
    topY + Math.round((isLandscape ? 50 : 62) * scale),
    laneW - Math.round(20 * scale),
    600,
    Math.round((isLandscape ? 15 : 18) * scale),
    Math.round(11 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  const senderY = topY + Math.round((isLandscape ? 112 : 154) * scale);
  const receiverY = botY - Math.round((isLandscape ? 136 : 218) * scale);
  const iconSz = Math.round((isLandscape ? 58 : 78) * scale);
  const labelGap = iconStyle === 'neon' ? 0.62 : 0.76;

  // Sender Icon & Label
  drawDuelDeviceBadge(
    ctx,
    lane.senderIcon,
    lane.senderLabel,
    lane.name,
    `${sidePrefix}_sender`,
    cx,
    senderY,
    iconSz,
    scale,
    col,
    palette,
    iconStyle,
    customNodeIcons,
  );
  ctx.fillStyle = palette.mutedText;
  drawFittedText(ctx, lane.senderLabel, cx, senderY + Math.round(iconSz * labelGap), laneW * 0.8, 700, Math.round(16 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace');

  // Dotted vertical packet channel (or 3D Shaded Conduit in Anatomy ISO mode!)
  const wireTop = senderY + Math.round(iconSz * (iconStyle === 'neon' ? 0.85 : 0.98));
  const wireBot = receiverY - Math.round(iconSz * (iconStyle === 'neon' ? 0.72 : 0.72));
  if (iconStyle === 'anatomy_iso') {
    drawShadedConduit2D(
      ctx,
      [
        [cx, wireTop],
        [cx, wireBot],
      ],
      4.2 * scale,
      {
        bodyColor: isActive ? col.border : palette.isLight ? '#94a3b8' : '#334155',
        highlightColor: isActive ? '#ffffff' : '#94a3b8',
        borderColor: palette.isLight ? '#1e293b' : '#020617',
      },
    );
  } else {
    ctx.save();
    ctx.setLineDash([Math.round(4 * scale), Math.round(10 * scale)]);
    ctx.beginPath();
    ctx.moveTo(cx, wireTop);
    ctx.lineTo(cx, wireBot);
    ctx.strokeStyle = isActive ? col.border : palette.border;
    ctx.lineWidth = Math.max(2, Math.round(2.8 * scale));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Receiver Icon & Label
  drawDuelDeviceBadge(
    ctx,
    lane.receiverIcon,
    lane.receiverLabel,
    lane.name,
    `${sidePrefix}_receiver`,
    cx,
    receiverY,
    iconSz,
    scale,
    col,
    palette,
    iconStyle,
    customNodeIcons,
  );
  ctx.fillStyle = palette.mutedText;
  drawFittedText(ctx, lane.receiverLabel, cx, receiverY + Math.round(iconSz * (iconStyle === 'neon' ? 0.6 : 0.74)), laneW * 0.8, 700, Math.round(16 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace');

  // Compute slot states at time t
  const slotStates: Array<'empty' | 'ok' | 'lost'> = Array.from({ length: lane.slotCount }, () => 'empty');

  // Handshake animation
  if (lane.handshake && t >= lane.handshake.startAt && t <= lane.handshake.endAt) {
    const hsSpan = Math.max(0.02, lane.handshake.endAt - lane.handshake.startAt);
    const hsRel = clamp01((t - lane.handshake.startAt) / hsSpan);
    const msgCount = Math.max(1, lane.handshake.messages.length);
    const msgIdx = Math.min(msgCount - 1, Math.floor(hsRel * msgCount));
    const msgLocal = clamp01(hsRel * msgCount - msgIdx);
    const msg = lane.handshake.messages[msgIdx];
    const py =
      msg.dir === 'down'
        ? wireTop + (wireBot - wireTop) * easeInOutQuad(msgLocal)
        : wireBot - (wireBot - wireTop) * easeInOutQuad(msgLocal);
    const mCol = ARCH_COLOR_HEX[msg.tone];
    const pw = Math.round(126 * scale);
    const ph = Math.round(36 * scale);
    rr(ctx, cx - pw / 2, py - ph / 2, pw, ph, Math.round(14 * scale));
    ctx.fillStyle = mCol.main;
    ctx.fill();
    ctx.fillStyle = msg.tone === 'lime' || msg.tone === 'cyan' || msg.tone === 'amber' ? '#090d14' : '#ffffff';
    drawFittedText(ctx, msg.text, cx, py + 1, pw - 14 * scale, 900, Math.round(17 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace');

    // Bottom handshake pill ("3-way handshake")
    const pillY = receiverY + Math.round((isLandscape ? 92 : 148) * scale);
    const bpw = Math.min(laneW - Math.round(32 * scale), Math.round(230 * scale));
    const bph = Math.round(38 * scale);
    rr(ctx, cx - bpw / 2, pillY - bph / 2, bpw, bph, Math.round(19 * scale));
    ctx.fillStyle = ARCH_COLOR_HEX.violet.soft;
    ctx.fill();
    ctx.fillStyle = '#090d14';
    drawFittedText(ctx, lane.handshake.label, cx, pillY + 1, bpw - 18 * scale, 800, Math.round(17 * scale), Math.round(11 * scale), '"Segoe UI", system-ui, sans-serif');
  }

  // Packet flights, drops, retries & ACKs
  for (const pkt of lane.packets) {
    const arriveAt = pkt.sendAt + pkt.travelDur;
    const dropFrac = 0.56;
    const dropAt = pkt.sendAt + pkt.travelDur * dropFrac;

    if (pkt.drop) {
      if (t >= pkt.sendAt && t < dropAt) {
        const p = clamp01((t - pkt.sendAt) / pkt.travelDur);
        const py = wireTop + (wireBot - wireTop) * p;
        const pw = Math.round(Math.max(66 * scale, (pkt.label.length * 13 + 30) * scale));
        const ph = Math.round((isLandscape ? 34 : 44) * scale);
        rr(ctx, cx - pw / 2, py - ph / 2, pw, ph, Math.round(12 * scale));
        ctx.fillStyle = col.main;
        ctx.fill();
        ctx.fillStyle = '#090d14';
        drawFittedText(ctx, pkt.label, cx, py + 1, pw - 12 * scale, 900, Math.round(20 * scale), Math.round(12 * scale), '"Cascadia Mono", Consolas, monospace');
      } else if (t >= dropAt && t < dropAt + 0.045) {
        const py = wireTop + (wireBot - wireTop) * dropFrac;
        drawStatusCircle(ctx, cx, py, Math.round(20 * scale), 'x', 'red');
      }

      if (pkt.retryAt !== undefined) {
        const retryArrive = pkt.retryAt + pkt.travelDur;
        if (t >= dropAt && t < retryArrive) {
          slotStates[pkt.slot] = 'lost';
        }
        if (t >= pkt.retryAt && t < retryArrive) {
          const p = clamp01((t - pkt.retryAt) / pkt.travelDur);
          const py = wireTop + (wireBot - wireTop) * p;
          const pw = Math.round(Math.max(82 * scale, (pkt.label.length * 13 + 44) * scale));
          const ph = Math.round((isLandscape ? 34 : 44) * scale);
          rr(ctx, cx - pw / 2, py - ph / 2, pw, ph, Math.round(12 * scale));
          ctx.fillStyle = col.main;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          drawFittedText(ctx, `↻ ${pkt.label}`, cx, py + 1, pw - 12 * scale, 900, Math.round(18 * scale), Math.round(11 * scale), '"Cascadia Mono", Consolas, monospace');
        } else if (t >= retryArrive) {
          slotStates[pkt.slot] = 'ok';
          if (pkt.ackLabel && pkt.ackDur && t < retryArrive + pkt.ackDur) {
            const ap = clamp01((t - retryArrive) / pkt.ackDur);
            const ay = wireBot - (wireBot - wireTop) * ap;
            const aw = Math.round(98 * scale);
            const ah = Math.round(30 * scale);
            rr(ctx, cx - aw / 2 + Math.round(44 * scale), ay - ah / 2, aw, ah, Math.round(15 * scale));
            ctx.fillStyle = ARCH_COLOR_HEX.lime.main;
            ctx.fill();
            ctx.fillStyle = '#090d14';
            drawFittedText(ctx, pkt.ackLabel, cx + Math.round(44 * scale), ay + 1, aw - 12 * scale, 900, Math.round(15 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
          }
        }
      } else if (t >= dropAt) {
        slotStates[pkt.slot] = 'lost';
      }
    } else {
      if (t >= pkt.sendAt && t < arriveAt) {
        const p = clamp01((t - pkt.sendAt) / pkt.travelDur);
        const py = wireTop + (wireBot - wireTop) * p;
        const pw = Math.round(Math.max(66 * scale, (pkt.label.length * 13 + 30) * scale));
        const ph = Math.round((isLandscape ? 34 : 44) * scale);
        rr(ctx, cx - pw / 2, py - ph / 2, pw, ph, Math.round(12 * scale));
        ctx.fillStyle = col.main;
        ctx.fill();
        ctx.fillStyle = lane.color === 'blue' || lane.color === 'violet' || lane.color === 'red' ? '#ffffff' : '#090d14';
        drawFittedText(ctx, pkt.label, cx, py + 1, pw - 12 * scale, 900, Math.round(20 * scale), Math.round(12 * scale), '"Cascadia Mono", Consolas, monospace');
      } else if (t >= arriveAt) {
        slotStates[pkt.slot] = 'ok';
        if (pkt.ackLabel && pkt.ackDur && t < arriveAt + pkt.ackDur) {
          const ap = clamp01((t - arriveAt) / pkt.ackDur);
          const ay = wireBot - (wireBot - wireTop) * ap;
          const aw = Math.round(98 * scale);
          const ah = Math.round(30 * scale);
          rr(ctx, cx - aw / 2 + Math.round(44 * scale), ay - ah / 2, aw, ah, Math.round(15 * scale));
          ctx.fillStyle = ARCH_COLOR_HEX.lime.main;
          ctx.fill();
          ctx.fillStyle = '#090d14';
          drawFittedText(ctx, pkt.ackLabel, cx + Math.round(44 * scale), ay + 1, aw - 12 * scale, 900, Math.round(15 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
        }
      }
    }
  }

  // Reception Slots Row ([1][2][?][4][5][?][7][8])
  const slotRowY = receiverY + Math.round((isLandscape ? 64 : 96) * scale);
  const gap = Math.round(6 * scale);
  const maxRowW = laneW - Math.round(28 * scale);
  const slotW = Math.min(Math.round(52 * scale), Math.floor((maxRowW - gap * (lane.slotCount - 1)) / lane.slotCount));
  const slotH = Math.round(slotW * 0.96);
  const totalSlotsW = lane.slotCount * slotW + (lane.slotCount - 1) * gap;
  const slotStartX = cx - totalSlotsW / 2;

  for (let i = 0; i < lane.slotCount; i++) {
    const sx = slotStartX + i * (slotW + gap);
    const sy = slotRowY - slotH / 2;
    const st = slotStates[i];
    rr(ctx, sx, sy, slotW, slotH, Math.round(9 * scale));
    if (st === 'ok') {
      ctx.fillStyle = col.main;
      ctx.fill();
      ctx.fillStyle = lane.color === 'blue' || lane.color === 'violet' || lane.color === 'red' ? '#ffffff' : '#090d14';
      const lbl = lane.packets.find((p) => p.slot === i)?.label ?? String(i + 1);
      drawFittedText(ctx, lbl, sx + slotW / 2, slotRowY + 1, slotW - 6 * scale, 900, Math.round(17 * scale), Math.round(9 * scale), '"Cascadia Mono", Consolas, monospace');
    } else if (st === 'lost') {
      ctx.fillStyle = ARCH_COLOR_HEX.red.bg;
      ctx.fill();
      ctx.strokeStyle = ARCH_COLOR_HEX.red.border;
      ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
      ctx.stroke();
      ctx.fillStyle = ARCH_COLOR_HEX.red.soft;
      drawFittedText(ctx, '?', sx + slotW / 2, slotRowY + 1, slotW - 6 * scale, 900, Math.round(18 * scale), Math.round(10 * scale), '"Cascadia Mono", Consolas, monospace');
    } else {
      ctx.fillStyle = 'rgba(148,163,184,0.06)';
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = Math.max(1.2, Math.round(1.6 * scale));
      ctx.stroke();
    }
  }

  // Verdict Banner once lane completes
  if (t >= winEnd - 0.02) {
    const vCol = ARCH_COLOR_HEX[lane.verdictTone];
    const vy = slotRowY + Math.round((isLandscape ? 46 : 62) * scale);
    ctx.fillStyle = vCol.main;
    drawFittedText(ctx, lane.verdictTitle, cx, vy, laneW - Math.round(24 * scale), 800, Math.round((isLandscape ? 18 : 22) * scale), Math.round(12 * scale), '"Segoe UI", system-ui, sans-serif');
    if (lane.verdictSub) {
      ctx.fillStyle = palette.mutedText;
      drawFittedText(ctx, lane.verdictSub, cx, vy + Math.round((isLandscape ? 24 : 30) * scale), laneW - Math.round(24 * scale), 600, Math.round((isLandscape ? 14 : 17) * scale), Math.round(10 * scale), '"Segoe UI", system-ui, sans-serif');
    }
  }

  ctx.restore();
}

export function drawDuelFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  scenario: DuelScenario,
  progress: number,
  options: BaseVideoExportOptions,
  renderOpts?: SystemDesignRenderOptions,
): void {
  const iconStyle: ArchIconStyle = renderOpts?.iconStyle ?? 'realistic_3d';
  const customNodeIcons = renderOpts?.customNodeIcons;
  const scale = Math.min(width, height) / 1080;
  const isLandscape = width > height * 1.15;
  const t = clamp01(progress);

  if (iconStyle === 'anatomy_iso') {
    drawAnatomyIsoGrid(ctx, width, height, palette, scale);
  } else {
    drawBlueprintBg(ctx, width, height, palette, scale);
  }

  // 1. Two-tone bold Header ("TCP vs UDP")
  const headY = Math.round((isLandscape ? 64 : 175) * scale);
  const leftCol = ARCH_COLOR_HEX[scenario.left.color].main;
  const rightCol = ARCH_COLOR_HEX[scenario.right.color].main;
  const vsPx = Math.round((isLandscape ? 52 : 66) * scale);
  const titleStr = (options.title || scenario.title).trim();
  const vsParts = titleStr.split(/\s+vs\.?\s+/i);

  if (vsParts.length === 2) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${vsPx}px "Segoe UI", system-ui, sans-serif`;
    const wA = ctx.measureText(vsParts[0]).width;
    const wB = ctx.measureText(vsParts[1]).width;
    ctx.font = `800 ${Math.round(vsPx * 0.45)}px "Segoe UI", system-ui, sans-serif`;
    const wVs = ctx.measureText(' vs ').width;
    const tot = wA + wVs + wB;
    const fitScale = tot > width * 0.88 ? (width * 0.88) / tot : 1;
    ctx.translate(width / 2, headY);
    ctx.scale(fitScale, fitScale);
    const startX = -tot / 2;

    ctx.textAlign = 'left';
    ctx.font = `900 ${vsPx}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = leftCol;
    ctx.fillText(vsParts[0], startX, 0);

    ctx.font = `800 ${Math.round(vsPx * 0.45)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = palette.mutedText;
    ctx.fillText(' vs ', startX + wA, Math.round(4 * scale));

    ctx.font = `900 ${vsPx}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = rightCol;
    ctx.fillText(vsParts[1], startX + wA + wVs, 0);
    ctx.restore();
  } else {
    ctx.fillStyle = palette.text;
    drawFittedText(ctx, titleStr, width / 2, headY, width * 0.88, 900, vsPx, Math.round(28 * scale), '"Segoe UI", system-ui, sans-serif');
  }

  // Subtitle ("same 8 packets · sound on")
  ctx.fillStyle = palette.mutedText;
  drawFittedText(
    ctx,
    options.subtitle || scenario.subtitle,
    width / 2,
    headY + Math.round((isLandscape ? 44 : 58) * scale),
    width * 0.84,
    700,
    Math.round((isLandscape ? 20 : 25) * scale),
    Math.round(13 * scale),
    '"Segoe UI", system-ui, sans-serif',
  );

  // 2. Left & Right Lanes
  const padX = Math.round((isLandscape ? width * 0.08 : width * 0.03));
  const lanesTop = headY + Math.round((isLandscape ? 72 : 100) * scale);
  const lanesBot = height - Math.round((isLandscape ? 112 : 210) * scale);
  const laneW = Math.floor((width - padX * 2) / 2);

  // Subtle vertical separator between lanes
  ctx.fillStyle = palette.border;
  ctx.fillRect(Math.round(width / 2), lanesTop + Math.round(18 * scale), Math.max(1, Math.round(1.5 * scale)), Math.max(80, lanesBot - lanesTop - Math.round(40 * scale)));

  drawDuelLane(ctx, scenario.left, 'left', padX, laneW, lanesTop, lanesBot, t, scale, isLandscape, palette, iconStyle, customNodeIcons);
  drawDuelLane(ctx, scenario.right, 'right', padX + laneW, laneW, lanesTop, lanesBot, t, scale, isLandscape, palette, iconStyle, customNodeIcons);

  // 3. Bottom Takeaway Pill or Live Karaoke Narration Bar
  if (t >= 0.84 && scenario.bottomTakeaway.trim()) {
    const revAlpha = easeOutCubic(clamp01((t - 0.84) / 0.1));
    ctx.save();
    ctx.globalAlpha = revAlpha;
    const pillW = Math.round(Math.min(width * 0.9, 980 * scale));
    const pillH = Math.round((isLandscape ? 44 : 52) * scale);
    const py = height - Math.round((isLandscape ? 78 : 138) * scale);
    rr(ctx, Math.round((width - pillW) / 2), py - pillH / 2, pillW, pillH, Math.round(18 * scale));
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = Math.max(1.5, Math.round(2 * scale));
    ctx.stroke();
    if (options.includeSubtitles) {
      drawKaraokeSubtitleBar(
        ctx,
        width / 2,
        py,
        pillW - Math.round(36 * scale),
        scenario.bottomTakeaway,
        clamp01((t - 0.84) / 0.16),
        palette,
        scale,
        Math.round((isLandscape ? 17 : 21) * scale),
      );
    } else {
      ctx.fillStyle = palette.text;
      drawFittedText(
        ctx,
        scenario.bottomTakeaway,
        width / 2,
        py + 1,
        pillW - Math.round(36 * scale),
        700,
        Math.round((isLandscape ? 18 : 22) * scale),
        Math.round(12 * scale),
        '"Cascadia Mono", Consolas, monospace',
      );
    }
    ctx.restore();
  } else if (options.includeSubtitles) {
    const inRight = t >= scenario.right.activeWindow[0];
    const activeLane = inRight ? scenario.right : scenario.left;
    const [wStart, wEnd] = activeLane.activeWindow;
    const localP = clamp01((t - wStart) / Math.max(0.05, wEnd - wStart));
    const subText = `${activeLane.name} : ${activeLane.subtitle} — ${activeLane.verdictTitle}`;
    const py = height - Math.round((isLandscape ? 76 : 132) * scale);
    drawKaraokeSubtitleBar(
      ctx,
      width / 2,
      py,
      width * 0.88,
      subText,
      localP,
      palette,
      scale,
      Math.round((isLandscape ? 17 : 21) * scale),
    );
  }

  // 4. Watermark
  if (options.watermark.trim()) {
    ctx.fillStyle = palette.mutedText;
    drawFittedText(
      ctx,
      options.watermark.trim(),
      width / 2,
      height - Math.round((isLandscape ? 28 : 58) * scale),
      width * 0.72,
      700,
      Math.round((isLandscape ? 18 : 22) * scale),
      Math.round(13 * scale),
      '"Cascadia Mono", Consolas, monospace',
    );
  }
}

export const DUEL_VIRTUAL_STEPS = 120;

export function getScenarioTotalSteps(scenario: SystemDesignScenario): number {
  return scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine'
    ? Math.max(1, scenario.steps.length)
    : DUEL_VIRTUAL_STEPS;
}

export function drawSystemDesignVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: VideoPalette,
  scenario: SystemDesignScenario,
  stepIdx: number,
  subProgress: number,
  finaleRatio: number,
  options: BaseVideoExportOptions,
  renderOpts?: SystemDesignRenderOptions,
): void {
  if (scenario.kind === 'storyboard') {
    const effSub = finaleRatio >= 0 ? 1 : subProgress;
    drawStoryboardFrame(ctx, width, height, palette, scenario, stepIdx, effSub, options, renderOpts);
  } else if (scenario.kind === 'anatomy_machine') {
    const effSub = finaleRatio >= 0 ? 1 : subProgress;
    drawAnatomyMachineFrame(ctx, width, height, palette, scenario, stepIdx, effSub, options, {
      cameraAzimuth: renderOpts?.cameraAzimuth,
      cameraElevation: renderOpts?.cameraElevation,
      speechProgress: renderOpts?.speechProgress,
    });
  } else {
    const progress =
      finaleRatio >= 0
        ? 1
        : clamp01((stepIdx + clamp01(subProgress)) / Math.max(1, DUEL_VIRTUAL_STEPS));
    drawDuelFrame(ctx, width, height, palette, scenario, progress, options, renderOpts);
  }
}

// ── 4. SYNCHRONIZED "SOUND ON" AUDIO SYNTHESIZER (OFFLINE & LIVE) ────────────

export function buildSystemDesignOfflineAudioNotes(
  scenario: SystemDesignScenario,
  mainDurationMs: number,
  stepTimings?: StepTimingSlot[],
): ScheduledAudioNote[] {
  const durSec = Math.max(2, mainDurationMs / 1000);
  const notes: ScheduledAudioNote[] = [];

  if (scenario.kind === 'duel') {
    const scheduleLane = (lane: DuelLaneConfig, basePitch: number) => {
      if (lane.handshake) {
        const hsSpan = Math.max(0.02, lane.handshake.endAt - lane.handshake.startAt);
        lane.handshake.messages.forEach((_, idx) => {
          const tSec = (lane.handshake!.startAt + (idx / Math.max(1, lane.handshake!.messages.length)) * hsSpan) * durSec;
          notes.push({ timeSec: tSec, freqHz: basePitch * (1 + idx * 0.16), durationMs: 65, volume: 0.72 });
        });
      }
      lane.packets.forEach((pkt) => {
        // Send pop
        notes.push({ timeSec: pkt.sendAt * durSec, freqHz: basePitch + pkt.slot * 26, durationMs: 42, volume: 0.58 });
        if (pkt.drop) {
          const dropSec = (pkt.sendAt + pkt.travelDur * 0.56) * durSec;
          notes.push({ timeSec: dropSec, freqHz: 175, durationMs: 75, volume: 0.85 });
          notes.push({ timeSec: dropSec + 0.055, freqHz: 122, durationMs: 95, volume: 0.8 });
          if (pkt.retryAt !== undefined) {
            notes.push({ timeSec: pkt.retryAt * durSec, freqHz: basePitch + 120, durationMs: 48, volume: 0.65 });
            const arrSec = (pkt.retryAt + pkt.travelDur) * durSec;
            notes.push({ timeSec: arrSec, freqHz: basePitch * 1.45 + pkt.slot * 24, durationMs: 55, volume: 0.75 });
            if (pkt.ackLabel) {
              notes.push({ timeSec: arrSec + 0.05, freqHz: 920 + pkt.slot * 28, durationMs: 45, volume: 0.62 });
            }
          }
        } else {
          const arrSec = (pkt.sendAt + pkt.travelDur) * durSec;
          notes.push({ timeSec: arrSec, freqHz: basePitch * 1.35 + pkt.slot * 24, durationMs: 52, volume: 0.74 });
          if (pkt.ackLabel) {
            notes.push({ timeSec: arrSec + 0.045, freqHz: 880 + pkt.slot * 26, durationMs: 44, volume: 0.6 });
          }
        }
      });
    };

    scheduleLane(scenario.left, 310);
    scheduleLane(scenario.right, 392);

    // Satisfying final reveal chord
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      notes.push({ timeSec: durSec * 0.94 + i * 0.055, freqHz: hz, durationMs: 145, volume: 0.74 });
    });
    return notes.sort((a, b) => a.timeSec - b.timeSec);
  }

  // Storyboard audio cues synchronized to each act 1/N → N/N (respects exact voice-locked stepTimings!)
  const n = Math.max(1, scenario.steps.length);
  const fallbackStepSec = durSec / n;

  scenario.steps.forEach((st, idx) => {
    const slot = stepTimings && stepTimings.length === n ? stepTimings[idx] : undefined;
    const t0 = slot ? slot.startSec : idx * fallbackStepSec;
    const stepSec = slot ? Math.max(0.4, slot.durationSec) : fallbackStepSec;
    // Crisp act transition click
    notes.push({ timeSec: t0 + 0.02, freqHz: 420 + idx * 24, durationMs: 44, volume: 0.62 });

    const cue = st.soundCue ?? 'send';
    if (cue === 'error') {
      notes.push({ timeSec: t0 + stepSec * 0.45, freqHz: 185, durationMs: 80, volume: 0.86 });
      notes.push({ timeSec: t0 + stepSec * 0.45 + 0.065, freqHz: 132, durationMs: 105, volume: 0.82 });
    } else if (cue === 'lock') {
      notes.push({ timeSec: t0 + stepSec * 0.35, freqHz: 587.33, durationMs: 65, volume: 0.72 });
      notes.push({ timeSec: t0 + stepSec * 0.35 + 0.07, freqHz: 880, durationMs: 95, volume: 0.78 });
    } else if (cue === 'retry') {
      notes.push({ timeSec: t0 + stepSec * 0.35, freqHz: 180, durationMs: 70, volume: 0.8 });
      notes.push({ timeSec: t0 + stepSec * 0.62, freqHz: 523.25, durationMs: 60, volume: 0.74 });
      notes.push({ timeSec: t0 + stepSec * 0.62 + 0.06, freqHz: 783.99, durationMs: 85, volume: 0.76 });
    } else if (cue === 'success') {
      [523.25, 659.25, 783.99].forEach((hz, k) => {
        notes.push({ timeSec: t0 + stepSec * 0.4 + k * 0.06, freqHz: hz, durationMs: 115, volume: 0.76 });
      });
    } else {
      const pkts = 'packets' in st && Array.isArray(st.packets) ? st.packets : [];
      const count = Math.max(1, Math.min(3, pkts.length));
      for (let k = 0; k < count; k++) {
        const pt = t0 + stepSec * (0.25 + k * 0.22);
        notes.push({ timeSec: pt, freqHz: 460 + k * 90, durationMs: 52, volume: 0.66 });
      }
    }
  });

  return notes.sort((a, b) => a.timeSec - b.timeSec);
}

/**
 * Generates synchronized narration voiceover cues aligned to every step (1/N -> N/N)
 * of a Storyboard scenario or every phase of a 1v1 Duel scenario.
 */
export function buildSystemDesignVoiceoverCues(
  scenario: SystemDesignScenario,
  mainDurationMs: number,
  lang: 'fr' | 'en' = 'fr',
): VoiceoverScriptCue[] {
  const durSec = Math.max(2, mainDurationMs / 1000);
  const isFr = lang === 'fr';
  const sanitizeSpeech = (raw: string): string =>
    raw
      // Clean arrows inside explanatory sentences into natural spoken pause
      .replace(/\s*(?:→|->)\s*/g, ', ')
      .replace(/\s*(?:↔|<->)\s*/g, isFr ? ' et ' : ' and ')
      // Clean hashtags/numbers (#1 -> numéro 1 / number 1)
      .replace(/#(\d+)/g, isFr ? 'numéro $1' : 'number $1')
      // Clean common rate & unit notations so Piper reads them naturally
      .replace(/\+(\d+)/g, isFr ? 'plus $1' : 'plus $1')
      .replace(/(\w)\/s\b/gi, isFr ? '$1 par seconde' : '$1 per second')
      .replace(/(\w)\/min\b/gi, isFr ? '$1 par minute' : '$1 per minute')
      .replace(/(\d+)\s*ms\b/gi, isFr ? '$1 millisecondes' : '$1 milliseconds')
      .replace(/(\d+)\s*req\/s\b/gi, isFr ? '$1 requêtes par seconde' : '$1 requests per second')
      .replace(/[()[\]]/g, ' ')
      .replace(/[|·•]/g, ', ')
      .replace(/\s*,\s*,+/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();

  if (scenario.kind === 'duel') {
    const [lStart, lEnd] = scenario.left.activeWindow;
    const [rStart, rEnd] = scenario.right.activeWindow;
    const cues: VoiceoverScriptCue[] = [
      {
        timeSec: Math.max(0.05, lStart * durSec),
        text: sanitizeSpeech(`${scenario.left.name}. ${scenario.left.subtitle}. ${scenario.left.verdictTitle}.`),
        maxDurationSec: Math.max(1.5, (lEnd - lStart) * durSec),
      },
      {
        timeSec: Math.max(0.1, rStart * durSec),
        text: sanitizeSpeech(`${scenario.right.name}. ${scenario.right.subtitle}. ${scenario.right.verdictTitle}.`),
        maxDurationSec: Math.max(1.5, (rEnd - rStart) * durSec),
      },
    ];
    if (scenario.bottomTakeaway.trim()) {
      cues.push({
        timeSec: durSec * 0.84,
        text: sanitizeSpeech(scenario.bottomTakeaway),
        maxDurationSec: Math.max(1.4, durSec * 0.22),
      });
    }
    return cues;
  }

  const n = Math.max(1, scenario.steps.length);
  const stepSec = durSec / n;
  return scenario.steps.map((st, idx) => {
    const caption = sanitizeSpeech(st.caption);
    const badge = sanitizeSpeech(st.badge);
    const spoken = caption.length >= 16 ? caption : `${badge}. ${caption}`;
    return {
      stepIndex: idx,
      timeSec: idx * stepSec + 0.06,
      text: spoken,
      maxDurationSec: Math.max(1.2, stepSec - 0.14),
    };
  });
}

export function playSystemDesignLiveCue(
  cue: 'step' | 'send' | 'lock' | 'error' | 'retry' | 'success',
  profile: SortSoundProfile = 'classic',
): void {
  if (typeof window === 'undefined') return;
  if (cue === 'error') {
    playSortTone(185, 80, 0.75, profile, 0);
    playSortTone(130, 100, 0.72, profile, 65);
  } else if (cue === 'lock') {
    playSortTone(587.33, 65, 0.68, profile, 0);
    playSortTone(880, 95, 0.72, profile, 70);
  } else if (cue === 'retry') {
    playSortTone(185, 65, 0.7, profile, 0);
    playSortTone(659.25, 80, 0.72, profile, 110);
  } else if (cue === 'success') {
    playSortTone(523.25, 85, 0.68, profile, 0);
    playSortTone(659.25, 85, 0.68, profile, 60);
    playSortTone(783.99, 110, 0.74, profile, 120);
  } else if (cue === 'send') {
    playSortTone(480, 50, 0.6, profile, 0);
    playSortTone(640, 55, 0.62, profile, 70);
  } else {
    playSortTone(440, 45, 0.55, profile, 0);
  }
}

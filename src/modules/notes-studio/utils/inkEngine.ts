import type { InkStroke, InkStrokePoint } from './inkNotebookEngine';

export function renderInkStrokeOnCanvas(
  ctx: CanvasRenderingContext2D,
  stroke: InkStroke,
  paperBgHex: string,
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'eraser') {
    ctx.strokeStyle = paperBgHex;
    ctx.fillStyle = paperBgHex;
    ctx.globalAlpha = 1;
  } else if (stroke.tool === 'highlighter') {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.globalAlpha = stroke.opacity ?? 0.32;
    ctx.lineCap = 'butt';
  } else {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.globalAlpha = stroke.opacity ?? 1;
  }

  const baseW = stroke.tool === 'eraser' ? stroke.width * 3.6 : stroke.tool === 'highlighter' ? stroke.width * 4.2 : stroke.width;

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, Math.max(1, baseW / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.lineWidth = baseW;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i += 1) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export function pointInPolygon(pt: InkStrokePoint, polygon: InkStrokePoint[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findStrokeIdsInsideLasso(
  strokes: InkStroke[],
  lassoPolygon: InkStrokePoint[],
): string[] {
  if (lassoPolygon.length < 3) return [];
  return strokes
    .filter((st) => st.points.some((p) => pointInPolygon(p, lassoPolygon)))
    .map((st) => st.id);
}

export function snapStrokeToStraightLine(points: InkStrokePoint[]): InkStrokePoint[] {
  if (points.length < 2) return points;
  const start = points[0];
  const end = points[points.length - 1];
  return [start, end];
}

export function translateInkStrokes(
  strokes: InkStroke[],
  ids: Set<string>,
  dx: number,
  dy: number,
): InkStroke[] {
  return strokes.map((st) => {
    if (!ids.has(st.id)) return st;
    return {
      ...st,
      points: st.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
    };
  });
}

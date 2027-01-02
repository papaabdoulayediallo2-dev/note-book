import type { InkElementInstance } from './inkNotebookEngine';

export interface LibraryElementSpec {
  id: string;
  label: string;
  category: 'Géométrie' | 'Sciences & Maths' | 'Médecine & Révision';
  defaultW: number;
  defaultH: number;
  badgeText?: string;
}

export const INK_ELEMENTS_LIBRARY: LibraryElementSpec[] = [
  { id: 'box', label: 'Encadré théorème', category: 'Géométrie', defaultW: 220, defaultH: 90 },
  { id: 'arrow_right', label: 'Flèche simple →', category: 'Géométrie', defaultW: 140, defaultH: 36 },
  { id: 'axes_xy', label: 'Repère orthonormé (O, i, j)', category: 'Sciences & Maths', defaultW: 190, defaultH: 190 },
  { id: 'circle_geom', label: 'Cercle trigonométrique', category: 'Sciences & Maths', defaultW: 170, defaultH: 170 },
  { id: 'circuit_rc', label: 'Dipôle R–C', category: 'Sciences & Maths', defaultW: 210, defaultH: 90 },
  { id: 'ecg_strip', label: 'Complexe P-QRS-T', category: 'Médecine & Révision', defaultW: 230, defaultH: 95 },
  { id: 'stamp_important', label: 'Tampon IMPORTANT', category: 'Médecine & Révision', defaultW: 150, defaultH: 42, badgeText: 'IMPORTANT' },
  { id: 'stamp_revoir', label: 'Tampon À REVOIR', category: 'Médecine & Révision', defaultW: 150, defaultH: 42, badgeText: 'À REVOIR' },
  { id: 'stamp_def', label: 'Tampon DÉFINITION', category: 'Médecine & Révision', defaultW: 155, defaultH: 42, badgeText: 'DÉFINITION' },
];

export function drawInkElementOnCanvas(
  ctx: CanvasRenderingContext2D,
  el: InkElementInstance,
): void {
  const { x, y, w, h, color, elementId, label } = el;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (elementId) {
    case 'box': {
      ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 0.08;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      if (label) {
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(label, x + 10, y + 22);
      }
      break;
    }
    case 'arrow_right': {
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, cy);
      ctx.lineTo(x + w - 8, cy);
      ctx.moveTo(x + w - 18, cy - 8);
      ctx.lineTo(x + w - 6, cy);
      ctx.lineTo(x + w - 18, cy + 8);
      ctx.stroke();
      break;
    }
    case 'axes_xy': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, cy);
      ctx.lineTo(x + w - 8, cy);
      ctx.moveTo(cx, y + h - 8);
      ctx.lineTo(cx, y + 8);
      ctx.stroke();
      ctx.font = '11px monospace';
      ctx.fillText('x', x + w - 14, cy - 6);
      ctx.fillText('y', cx + 8, y + 16);
      break;
    }
    case 'circle_geom': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(cx - r - 12, cy);
      ctx.lineTo(cx + r + 12, cy);
      ctx.moveTo(cx, cy - r - 12);
      ctx.lineTo(cx, cy + r + 12);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'circuit_rc': {
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 6, cy);
      ctx.lineTo(x + w * 0.22, cy);
      ctx.strokeRect(x + w * 0.22, cy - 12, w * 0.22, 24);
      ctx.moveTo(x + w * 0.44, cy);
      ctx.lineTo(x + w * 0.64, cy);
      ctx.moveTo(x + w * 0.64, cy - 16);
      ctx.lineTo(x + w * 0.64, cy + 16);
      ctx.moveTo(x + w * 0.72, cy - 16);
      ctx.lineTo(x + w * 0.72, cy + 16);
      ctx.moveTo(x + w * 0.72, cy);
      ctx.lineTo(x + w - 6, cy);
      ctx.stroke();
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('R', x + w * 0.31, cy - 16);
      ctx.fillText('C', x + w * 0.66, cy - 20);
      break;
    }
    case 'ecg_strip': {
      const by = y + h * 0.65;
      ctx.beginPath();
      ctx.moveTo(x + 6, by);
      ctx.lineTo(x + w * 0.18, by);
      ctx.quadraticCurveTo(x + w * 0.24, by - 14, x + w * 0.30, by);
      ctx.lineTo(x + w * 0.38, by);
      ctx.lineTo(x + w * 0.42, by + 10);
      ctx.lineTo(x + w * 0.47, y + h * 0.12);
      ctx.lineTo(x + w * 0.52, by + 16);
      ctx.lineTo(x + w * 0.56, by);
      ctx.lineTo(x + w * 0.68, by);
      ctx.quadraticCurveTo(x + w * 0.77, by - 22, x + w * 0.86, by);
      ctx.lineTo(x + w - 6, by);
      ctx.stroke();
      break;
    }
    default: {
      const spec = INK_ELEMENTS_LIBRARY.find((e) => e.id === elementId);
      const txt = label || spec?.badgeText || 'NOTE';
      ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + w / 2, y + h / 2);
      break;
    }
  }

  ctx.restore();
}

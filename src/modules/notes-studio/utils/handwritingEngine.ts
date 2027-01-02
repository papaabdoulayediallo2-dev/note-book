import { getPaperSurfaceCss, type PaperTemplateId, type PaperTintId } from './inkNotebookEngine';
import type { NotesThemePreset } from './tagIconsCatalog';

/**
 * Renders razor-sharp paper rulings (Seyès, lined, grid, dots, Cornell, millimeter,
 * isometric, music staves, Bristol, SOAP, prescription, weekly planner) directly onto Canvas2D.
 */
export function drawPaperTemplateOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  templateId: PaperTemplateId,
  tintId: PaperTintId,
  theme: NotesThemePreset,
): string {
  const surface = getPaperSurfaceCss(templateId, tintId, theme);
  ctx.save();
  ctx.fillStyle = surface.backgroundColor;
  ctx.fillRect(0, 0, width, height);

  const rule = surface.ruleHex;
  const subRule = surface.subRuleHex;
  const margin = surface.marginHex;

  const drawHLine = (y: number, strokeStyle: string, lw = 1) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  };

  const drawVLine = (x: number, strokeStyle: string, lw = 1) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  };

  switch (templateId) {
    case 'lined_narrow': {
      for (let y = 56; y < height; y += 24) drawHLine(y, rule, 1);
      drawVLine(68, margin, 1.5);
      break;
    }
    case 'lined_wide': {
      for (let y = 64; y < height; y += 32) drawHLine(y, rule, 1);
      drawVLine(74, margin, 1.5);
      break;
    }
    case 'seyes': {
      for (let y = 32; y < height; y += 8) {
        drawHLine(y, y % 32 === 0 ? rule : subRule, y % 32 === 0 ? 1.2 : 0.7);
      }
      for (let x = 32; x < width; x += 32) {
        drawVLine(x, rule, 1);
      }
      drawVLine(72, margin, 1.8);
      break;
    }
    case 'grid_5mm': {
      for (let y = 20; y < height; y += 20) drawHLine(y, rule, 0.9);
      for (let x = 20; x < width; x += 20) drawVLine(x, rule, 0.9);
      break;
    }
    case 'dot_grid': {
      ctx.fillStyle = rule;
      for (let x = 20; x < width; x += 20) {
        for (let y = 20; y < height; y += 20) {
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'cornell': {
      const topHeaderY = 82;
      const footerY = height - 150;
      const cueX = Math.round(width * 0.25);
      for (let y = topHeaderY + 28; y < footerY; y += 28) drawHLine(y, rule, 1);
      drawHLine(topHeaderY, margin, 1.8);
      drawHLine(footerY, margin, 1.8);
      ctx.strokeStyle = margin;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cueX, topHeaderY);
      ctx.lineTo(cueX, footerY);
      ctx.stroke();

      ctx.fillStyle = surface.color;
      ctx.globalAlpha = 0.55;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('SUJET / DATE :', 24, 34);
      ctx.fillText('INDICES / MOTS-CLÉS', 20, topHeaderY + 20);
      ctx.fillText('NOTES DE COURS', cueX + 20, topHeaderY + 20);
      ctx.fillText('SYNTHÈSE / RÉSUMÉ', 24, footerY + 24);
      ctx.globalAlpha = 1;
      break;
    }
    case 'millimeter': {
      for (let y = 0; y < height; y += 5) {
        drawHLine(y, y % 25 === 0 ? rule : subRule, y % 25 === 0 ? 1.1 : 0.5);
      }
      for (let x = 0; x < width; x += 5) {
        drawVLine(x, x % 25 === 0 ? rule : subRule, x % 25 === 0 ? 1.1 : 0.5);
      }
      break;
    }
    case 'isometric': {
      const step = 28;
      const dy = Math.round(step * Math.sqrt(3));
      ctx.strokeStyle = subRule;
      ctx.lineWidth = 0.85;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = -height; y < height * 2; y += dy) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y + width * 0.57735);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y - width * 0.57735);
        ctx.stroke();
      }
      break;
    }
    case 'bristol': {
      drawHLine(60, margin, 2);
      for (let y = 84; y < height; y += 24) drawHLine(y, rule, 1);
      // Decorative ring holes
      ctx.fillStyle = subRule;
      [width * 0.25, width * 0.5, width * 0.75].forEach((hx) => {
        ctx.beginPath();
        ctx.arc(hx, 26, 7, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'music_staff': {
      for (let baseY = 56; baseY + 40 < height; baseY += 92) {
        for (let lineIdx = 0; lineIdx < 5; lineIdx += 1) {
          drawHLine(baseY + lineIdx * 8, rule, 1.1);
        }
      }
      break;
    }
    case 'medical_soap': {
      drawHLine(92, margin, 1.8);
      drawVLine(60, margin, 1.4);
      for (let y = 118; y < height; y += 26) drawHLine(y, rule, 1);
      ctx.fillStyle = surface.color;
      ctx.globalAlpha = 0.6;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('OBSERVATION CLINIQUE — S (Subjectif) · O (Objectif) · A (Analyse) · P (Plan)', 74, 34);
      ctx.fillText('PATIENT / ÂGE : ______________________   TA : ______  FC : ____  SpO₂ : ____  T° : ____', 74, 66);
      ctx.globalAlpha = 1;
      break;
    }
    case 'prescription': {
      drawHLine(104, margin, 1.8);
      for (let y = 136; y < height - 90; y += 28) drawHLine(y, rule, 1);
      drawHLine(height - 86, margin, 1.4);
      ctx.fillStyle = surface.color;
      ctx.globalAlpha = 0.65;
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('PRESCRIPTION / FICHE THÉRAPEUTIQUE', 32, 36);
      ctx.font = '11px sans-serif';
      ctx.fillText('Date : ____/____/______     Poids : ______ kg     Allergies : ________________________', 32, 72);
      ctx.fillText('Signature / Validation :', width - 220, height - 56);
      ctx.globalAlpha = 1;
      break;
    }
    case 'weekly_planner': {
      const cols = 2;
      const rows = 4;
      const pad = 28;
      const cw = (width - pad * 2) / cols;
      const ch = (height - pad * 2 - 34) / rows;
      const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche', 'Objectifs & Notes'];
      ctx.fillStyle = surface.color;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('PLANNING HEBDOMADAIRE', pad, 34);
      for (let idx = 0; idx < days.length; idx += 1) {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const bx = pad + c * cw;
        const by = pad + 24 + r * ch;
        ctx.strokeStyle = rule;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx + 4, by + 4, cw - 8, ch - 8);
        ctx.fillStyle = surface.color;
        ctx.globalAlpha = 0.7;
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(days[idx], bx + 12, by + 22);
        ctx.globalAlpha = 1;
        for (let ly = by + 40; ly < by + ch - 12; ly += 22) {
          ctx.strokeStyle = subRule;
          ctx.beginPath();
          ctx.moveTo(bx + 10, ly);
          ctx.lineTo(bx + cw - 10, ly);
          ctx.stroke();
        }
      }
      break;
    }
    case 'cornell_grid': {
      const topHeaderY = 82;
      const footerY = height - 150;
      const cueX = Math.round(width * 0.25);
      for (let y = 20; y < height; y += 20) drawHLine(y, rule, 0.85);
      for (let x = 20; x < width; x += 20) drawVLine(x, rule, 0.85);
      drawHLine(topHeaderY, margin, 1.8);
      drawHLine(footerY, margin, 1.8);
      drawVLine(cueX, margin, 1.8);
      break;
    }
    case 'exam_sheet': {
      drawHLine(96, margin, 2);
      drawVLine(72, margin, 1.8);
      for (let y = 120; y < height; y += 24) drawHLine(y, rule, 1);
      ctx.fillStyle = surface.color;
      ctx.globalAlpha = 0.68;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('COPIE D’EXAMEN — NOM / PRÉNOM : ______________________   NOTE : ____ / 20', 84, 38);
      ctx.font = '11px sans-serif';
      ctx.fillText('Épreuve / Matière : _______________________________   Date : ____/____/______', 84, 68);
      ctx.globalAlpha = 1;
      break;
    }
    case 'two_columns': {
      drawVLine(Math.round(width / 2), margin, 1.6);
      for (let y = 48; y < height; y += 24) drawHLine(y, rule, 1);
      break;
    }
    case 'checklist_tracker': {
      drawVLine(46, margin, 1.5);
      for (let y = 52; y < height - 24; y += 26) {
        drawHLine(y, rule, 1);
        ctx.strokeStyle = rule;
        ctx.strokeRect(18, y - 15, 13, 13);
      }
      break;
    }
    case 'bullet_journal': {
      drawHLine(48, margin, 1.6);
      ctx.fillStyle = rule;
      for (let x = 22; x < width; x += 22) {
        for (let y = 66; y < height; y += 22) {
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'storyboard_6': {
      const pad = 28;
      const cw = (width - pad * 2) / 2;
      const ch = (height - pad * 2) / 3;
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          ctx.strokeStyle = rule;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(pad + c * cw + 8, pad + r * ch + 8, cw - 16, ch - 30);
          drawHLine(pad + r * ch + ch - 12, subRule, 1);
        }
      }
      break;
    }
    case 'guitar_tab': {
      for (let baseY = 54; baseY + 50 < height; baseY += 102) {
        for (let strIdx = 0; strIdx < 6; strIdx += 1) {
          drawHLine(baseY + strIdx * 8, rule, 1.1);
        }
      }
      break;
    }
    case 'ecn_item': {
      drawHLine(88, margin, 2);
      drawVLine(148, margin, 1.6);
      for (let y = 114; y < height; y += 24) drawHLine(y, rule, 1);
      ctx.fillStyle = surface.color;
      ctx.globalAlpha = 0.72;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('FICHE ITEM N° ___  |  RANG A / RANG B  |  RÉFLEXES & PMZ', 32, 34);
      ctx.font = '11px sans-serif';
      ctx.fillText('Mots-clés / Pièges', 24, 72);
      ctx.fillText('Physiopathologie · Clinique · Paraclinique · Prise en charge', 162, 72);
      ctx.globalAlpha = 1;
      break;
    }
    default:
      break;
  }

  ctx.restore();
  return surface.backgroundColor;
}

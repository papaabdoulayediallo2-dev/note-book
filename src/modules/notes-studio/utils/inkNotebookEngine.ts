import type { NotesThemePreset } from './tagIconsCatalog';

export type PageLayoutMode = 'continuous' | 'paged';

export type PageFormatId =
  | 'a4_portrait'
  | 'a4_landscape'
  | 'a5_notebook'
  | 'us_letter'
  | 'bristol_a5';

export type PaperTemplateId =
  | 'blank'
  | 'lined_narrow'
  | 'lined_wide'
  | 'seyes'
  | 'grid_5mm'
  | 'dot_grid'
  | 'cornell'
  | 'cornell_grid'
  | 'exam_sheet'
  | 'two_columns'
  | 'checklist_tracker'
  | 'bullet_journal'
  | 'millimeter'
  | 'isometric'
  | 'storyboard_6'
  | 'bristol'
  | 'music_staff'
  | 'guitar_tab'
  | 'medical_soap'
  | 'prescription'
  | 'ecn_item'
  | 'weekly_planner';

export type PaperTintId = 'theme' | 'white' | 'cream' | 'kraft' | 'slate';

export type NotebookCoverId =
  | 'none'
  | 'leather_black'
  | 'leather_bordeaux'
  | 'spiral_blue'
  | 'kraft_cloth'
  | 'medical_chu'
  | 'marble_gold'
  | 'japanese_linen';

export interface NotebookCoverSpec {
  id: NotebookCoverId;
  label: string;
  description: string;
  bgCss: string;
  textHex: string;
  accentHex: string;
  bindingKind: 'strap' | 'spiral' | 'cloth' | 'minimal';
}

export const NOTEBOOK_COVERS_CATALOG: NotebookCoverSpec[] = [
  { id: 'none', label: 'Sans couverture', description: 'Ouvre directement sur la page 1', bgCss: 'transparent', textHex: '#1e293b', accentHex: '#64748b', bindingKind: 'minimal' },
  { id: 'leather_black', label: 'Cuir Noir & Élastique Rouge', description: 'Carnet rigide grain cuir avec sangle élastique', bgCss: 'linear-gradient(135deg, #1e2028 0%, #111217 55%, #1c1e26 100%)', textHex: '#f8fafc', accentHex: '#ef4444', bindingKind: 'strap' },
  { id: 'leather_bordeaux', label: 'Cuir Bordeaux Doré', description: 'Reliure classique avec plaque dorée', bgCss: 'linear-gradient(135deg, #5c1927 0%, #3a0d17 65%, #4f1421 100%)', textHex: '#fef3c7', accentHex: '#f59e0b', bindingKind: 'strap' },
  { id: 'spiral_blue', label: 'Cahier Spirale Bleu', description: 'Spirale métallique & étiquette blanche', bgCss: 'linear-gradient(145deg, #1d4ed8 0%, #1e3a8a 60%, #172554 100%)', textHex: '#eff6ff', accentHex: '#93c5fd', bindingKind: 'spiral' },
  { id: 'kraft_cloth', label: 'Kraft & Dos Toilé Noir', description: 'Carton kraft naturel et reliure tissu', bgCss: 'linear-gradient(135deg, #d7b88d 0%, #c6a06e 60%, #cfa97a 100%)', textHex: '#2c1e12', accentHex: '#1f2937', bindingKind: 'cloth' },
  { id: 'medical_chu', label: 'Dossier Médical CHU', description: 'Couverture émeraude stage hospitalier & items', bgCss: 'linear-gradient(135deg, #065f46 0%, #064e3b 60%, #047857 100%)', textHex: '#ecfdf5', accentHex: '#34d399', bindingKind: 'cloth' },
  { id: 'marble_gold', label: 'Marbre Blanc & Cadre Or', description: 'Finition claire veines marbrées & dorure', bgCss: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 48%, #f1f5f9 100%)', textHex: '#1e293b', accentHex: '#d97706', bindingKind: 'minimal' },
  { id: 'japanese_linen', label: 'Lin Crème Minimaliste', description: 'Texture lin japonais avec bandeau Obi', bgCss: 'linear-gradient(135deg, #f5f0e6 0%, #ebe1cf 100%)', textHex: '#292524', accentHex: '#dc2626', bindingKind: 'cloth' },
];

export function getNotebookCoverSpec(id?: string): NotebookCoverSpec {
  return NOTEBOOK_COVERS_CATALOG.find((c) => c.id === id) ?? NOTEBOOK_COVERS_CATALOG[0];
}

export interface PageFormatSpec {
  id: PageFormatId;
  label: string;
  shortLabel: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
}

export interface PaperTemplateSpec {
  id: PaperTemplateId;
  label: string;
  category: 'Écriture' | 'Études & Sciences' | 'Médecine & Organisation';
  description: string;
}

export interface PaperTintSpec {
  id: PaperTintId;
  label: string;
  bgHex: string | null;
  inkHex: string | null;
  ruleHex: string;
  subRuleHex: string;
  marginHex: string;
}

export const PAGE_FORMATS_CATALOG: PageFormatSpec[] = [
  { id: 'a4_portrait', label: 'A4 Portrait (210 × 297 mm)', shortLabel: 'A4', widthPx: 794, heightPx: 1123, widthMm: 210, heightMm: 297 },
  { id: 'a4_landscape', label: 'A4 Paysage (297 × 210 mm)', shortLabel: 'A4 Pays.', widthPx: 1123, heightPx: 794, widthMm: 297, heightMm: 210 },
  { id: 'us_letter', label: 'US Letter (216 × 279 mm)', shortLabel: 'Letter', widthPx: 816, heightPx: 1056, widthMm: 216, heightMm: 279 },
  { id: 'a5_notebook', label: 'Carnet A5 (148 × 210 mm)', shortLabel: 'A5', widthPx: 559, heightPx: 794, widthMm: 148, heightMm: 210 },
  { id: 'bristol_a5', label: 'Fiche Bristol (210 × 148 mm)', shortLabel: 'Bristol', widthPx: 794, heightPx: 559, widthMm: 210, heightMm: 148 },
];

export const PAPER_TEMPLATES_CATALOG: PaperTemplateSpec[] = [
  { id: 'blank', label: 'Page blanche', category: 'Écriture', description: 'Feuille vierge épurée sans réglure' },
  { id: 'lined_narrow', label: 'Lignée fine (7 mm)', category: 'Écriture', description: 'Lignes serrées avec marge verticale discrète' },
  { id: 'lined_wide', label: 'Lignée large (9 mm)', category: 'Écriture', description: 'Lignes espacées pour cours et manuscrits' },
  { id: 'seyes', label: 'Grands carreaux (Séyès)', category: 'Écriture', description: 'Quadrillage français 8 mm + interlignes + marge rouge' },
  { id: 'grid_5mm', label: 'Petits carreaux (5×5 mm)', category: 'Écriture', description: 'Quadrillage régulier type cahier de sciences' },
  { id: 'dot_grid', label: 'Papier pointillé (Dot Grid)', category: 'Écriture', description: 'Points discrets pour bullet notes et schémas' },
  { id: 'exam_sheet', label: 'Copie d’Examen (Double)', category: 'Écriture', description: 'En-tête copie double, marge rouge et réglure' },
  { id: 'two_columns', label: '2 Colonnes (Comparatif)', category: 'Écriture', description: 'Séparation centrale pour vocabulaire / comparaisons' },
  { id: 'bullet_journal', label: 'Bullet Journal (Date + Dots)', category: 'Écriture', description: 'En-tête date & objectifs sur trame pointillée' },
  { id: 'cornell', label: 'Méthode Cornell', category: 'Études & Sciences', description: 'Colonne indices à gauche + zone notes + bandeau synthèse' },
  { id: 'cornell_grid', label: 'Cornell Quadrillé (5×5)', category: 'Études & Sciences', description: 'Méthode Cornell sur petits carreaux scientifiques' },
  { id: 'millimeter', label: 'Papier millimétré', category: 'Études & Sciences', description: 'Grille fine 1 cm + sous-graduations scientifiques' },
  { id: 'isometric', label: 'Quadrillage isométrique', category: 'Études & Sciences', description: 'Trame 30°/60° nette pour schémas 3D et géométrie' },
  { id: 'storyboard_6', label: 'Storyboard / Schémas (6 cases)', category: 'Études & Sciences', description: '6 cadres structurés pour étapes ou mécanismes' },
  { id: 'bristol', label: 'Fiche Bristol / Révision', category: 'Études & Sciences', description: 'En-tête rouge souligné pour fiches condensées' },
  { id: 'music_staff', label: 'Portées musicales', category: 'Études & Sciences', description: 'Portées 5 lignes régulières pour solfège' },
  { id: 'guitar_tab', label: 'Tablature Guitare (6 cordes)', category: 'Études & Sciences', description: 'Portées 6 cordes espacées pour accords & riffs' },
  { id: 'medical_soap', label: 'Observation Clinique (SOAP)', category: 'Médecine & Organisation', description: 'En-tête patient/constantes et feuille lignée de garde' },
  { id: 'prescription', label: 'Ordonnance / Thérapeutique', category: 'Médecine & Organisation', description: 'Cadre de prescription structuré et ligné' },
  { id: 'ecn_item', label: 'Fiche Item Concours / ECN', category: 'Médecine & Organisation', description: 'En-tête item rang A/B + marge réflexes & PMZ' },
  { id: 'checklist_tracker', label: 'Check-list / Suivi Révisions', category: 'Médecine & Organisation', description: 'Colonne cases à cocher + lignes structurées' },
  { id: 'weekly_planner', label: 'Planning / Semainier', category: 'Médecine & Organisation', description: 'Grille compartimentée Lun → Dim & priorités' },
];

export const PAPER_TINTS_CATALOG: PaperTintSpec[] = [
  {
    id: 'theme',
    label: 'Adaptatif (Thème)',
    bgHex: null,
    inkHex: null,
    ruleHex: 'rgba(148, 163, 184, 0.24)',
    subRuleHex: 'rgba(148, 163, 184, 0.11)',
    marginHex: 'rgba(244, 63, 94, 0.42)',
  },
  {
    id: 'white',
    label: 'Blanc pur',
    bgHex: '#ffffff',
    inkHex: '#1e293b',
    ruleHex: 'rgba(59, 130, 246, 0.20)',
    subRuleHex: 'rgba(59, 130, 246, 0.08)',
    marginHex: 'rgba(239, 68, 68, 0.45)',
  },
  {
    id: 'cream',
    label: 'Crème / Ivoire',
    bgHex: '#fbf6e8',
    inkHex: '#2c251d',
    ruleHex: 'rgba(120, 95, 65, 0.20)',
    subRuleHex: 'rgba(120, 95, 65, 0.09)',
    marginHex: 'rgba(220, 68, 68, 0.45)',
  },
  {
    id: 'kraft',
    label: 'Kraft Vintage',
    bgHex: '#e9d6b8',
    inkHex: '#2f2418',
    ruleHex: 'rgba(92, 64, 34, 0.22)',
    subRuleHex: 'rgba(92, 64, 34, 0.10)',
    marginHex: 'rgba(185, 55, 55, 0.48)',
  },
  {
    id: 'slate',
    label: 'Ardoise Nuit',
    bgHex: '#141923',
    inkHex: '#e2e8f0',
    ruleHex: 'rgba(148, 163, 184, 0.18)',
    subRuleHex: 'rgba(148, 163, 184, 0.08)',
    marginHex: 'rgba(244, 63, 94, 0.45)',
  },
];

export function getPageFormatSpec(id?: string): PageFormatSpec {
  return PAGE_FORMATS_CATALOG.find((f) => f.id === id) ?? PAGE_FORMATS_CATALOG[0];
}

export function getPaperTemplateSpec(id?: string): PaperTemplateSpec {
  return PAPER_TEMPLATES_CATALOG.find((t) => t.id === id) ?? PAPER_TEMPLATES_CATALOG[0];
}

export function getPaperTintSpec(id?: string): PaperTintSpec {
  return PAPER_TINTS_CATALOG.find((t) => t.id === id) ?? PAPER_TINTS_CATALOG[0];
}

export interface PaperSurfaceCss {
  backgroundColor: string;
  color: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition?: string;
  ruleHex: string;
  subRuleHex: string;
  marginHex: string;
  isLightPaper: boolean;
}

export function getPaperSurfaceCss(
  templateId: PaperTemplateId | string,
  tintId: PaperTintId | string,
  theme: NotesThemePreset,
  customLineStepPx?: number,
): PaperSurfaceCss {
  const tint = getPaperTintSpec(tintId);
  const bg = tint.bgHex ?? theme.editorBg;
  const fg = tint.inkHex ?? theme.text;
  const isLightPaper = tintId === 'white' || tintId === 'cream' || tintId === 'kraft' || (tintId === 'theme' && !theme.isDark);
  const r = isLightPaper && tintId === 'theme' ? 'rgba(100, 116, 139, 0.22)' : tint.ruleHex;
  const sr = isLightPaper && tintId === 'theme' ? 'rgba(100, 116, 139, 0.10)' : tint.subRuleHex;
  const m = tint.marginHex;

  const stepNarrow = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 24;
  const stepWide = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 32;
  const stepSeyes = customLineStepPx && customLineStepPx > 16 ? Math.round(customLineStepPx) : 32;
  const seyesSub = Math.max(4, Math.round((stepSeyes / 4) * 10) / 10);

  let backgroundImage = 'none';
  let backgroundSize = 'auto';
  const backgroundPosition = '0 0';

  switch (templateId) {
    case 'lined_narrow':
      backgroundImage = `linear-gradient(to bottom, transparent ${stepNarrow - 1}px, ${r} ${stepNarrow}px)`;
      backgroundSize = `100% ${stepNarrow}px`;
      break;
    case 'lined_wide':
      backgroundImage = `linear-gradient(to bottom, transparent ${stepWide - 1}px, ${r} ${stepWide}px)`;
      backgroundSize = `100% ${stepWide}px`;
      break;
    case 'seyes':
      backgroundImage = [
        `linear-gradient(to right, transparent 66px, ${m} 66px, ${m} 68px, transparent 68px)`,
        `linear-gradient(to bottom, transparent ${stepSeyes - 1}px, ${r} ${stepSeyes}px)`,
        `linear-gradient(to bottom, transparent ${seyesSub - 1}px, ${sr} ${seyesSub}px)`,
        `linear-gradient(to right, transparent ${stepSeyes - 1}px, ${r} ${stepSeyes}px)`,
      ].join(', ');
      backgroundSize = `100% 100%, 100% ${stepSeyes}px, 100% ${seyesSub}px, ${stepSeyes}px 100%`;
      break;
    case 'grid_5mm': {
      const g = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 20;
      backgroundImage = [
        `linear-gradient(to right, ${r} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${r} 1px, transparent 1px)`,
      ].join(', ');
      backgroundSize = `${g}px ${g}px`;
      break;
    }
    case 'dot_grid': {
      const dg = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 20;
      backgroundImage = `radial-gradient(${r} 1.4px, transparent 1.4px)`;
      backgroundSize = `${dg}px ${dg}px`;
      break;
    }
    case 'millimeter':
      backgroundImage = [
        `linear-gradient(to right, ${r} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${r} 1px, transparent 1px)`,
        `linear-gradient(to right, ${sr} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${sr} 1px, transparent 1px)`,
      ].join(', ');
      backgroundSize = '25px 25px, 25px 25px, 5px 5px, 5px 5px';
      break;
    case 'isometric': {
      const isoColor = encodeURIComponent(r);
      const isoSvg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='28' viewBox='0 0 48 28'><path d='M0 14 L24 0 L48 14 L24 28 Z M24 0 L24 28' fill='none' stroke='${isoColor}' stroke-width='0.9'/></svg>`;
      backgroundImage = `url("data:image/svg+xml,${isoSvg}")`;
      backgroundSize = '48px 28px';
      break;
    }
    case 'cornell': {
      const cs = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 28;
      backgroundImage = [
        `linear-gradient(to right, transparent 176px, ${m} 176px, ${m} 178px, transparent 178px)`,
        `linear-gradient(to bottom, transparent ${cs - 1}px, ${r} ${cs}px)`,
      ].join(', ');
      backgroundSize = `100% 100%, 100% ${cs}px`;
      break;
    }
    case 'cornell_grid': {
      const g = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 20;
      backgroundImage = [
        `linear-gradient(to right, transparent 176px, ${m} 176px, ${m} 178px, transparent 178px)`,
        `linear-gradient(to right, ${r} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${r} 1px, transparent 1px)`,
      ].join(', ');
      backgroundSize = `100% 100%, ${g}px ${g}px, ${g}px ${g}px`;
      break;
    }
    case 'two_columns':
      backgroundImage = [
        `linear-gradient(to right, transparent calc(50% - 1px), ${m} calc(50% - 1px), ${m} calc(50% + 1px), transparent calc(50% + 1px))`,
        `linear-gradient(to bottom, transparent ${stepNarrow - 1}px, ${r} ${stepNarrow}px)`,
      ].join(', ');
      backgroundSize = `100% 100%, 100% ${stepNarrow}px`;
      break;
    case 'checklist_tracker':
      backgroundImage = [
        `linear-gradient(to right, transparent 42px, ${m} 42px, ${m} 43.5px, transparent 43.5px)`,
        `linear-gradient(to bottom, transparent ${stepNarrow - 1}px, ${r} ${stepNarrow}px)`,
      ].join(', ');
      backgroundSize = `100% 100%, 100% ${stepNarrow}px`;
      break;
    case 'bullet_journal': {
      const dg = customLineStepPx && customLineStepPx > 12 ? Math.round(customLineStepPx) : 22;
      backgroundImage = [
        `linear-gradient(to bottom, transparent 44px, ${m} 44px, ${m} 46px, transparent 46px)`,
        `radial-gradient(${r} 1.45px, transparent 1.45px)`,
      ].join(', ');
      backgroundSize = `100% 100%, ${dg}px ${dg}px`;
      break;
    }
    case 'storyboard_6':
      backgroundImage = [
        `linear-gradient(to right, ${r} 1.5px, transparent 1.5px)`,
        `linear-gradient(to bottom, ${r} 1.5px, transparent 1.5px)`,
      ].join(', ');
      backgroundSize = '50% 33.333%';
      break;
    case 'guitar_tab':
      backgroundImage = `repeating-linear-gradient(to bottom,
        transparent 0px, transparent 28px,
        ${r} 28px, ${r} 29px, transparent 29px, transparent 36px,
        ${r} 36px, ${r} 37px, transparent 37px, transparent 44px,
        ${r} 44px, ${r} 45px, transparent 45px, transparent 52px,
        ${r} 52px, ${r} 53px, transparent 53px, transparent 60px,
        ${r} 60px, ${r} 61px, transparent 61px, transparent 68px,
        ${r} 68px, ${r} 69px, transparent 69px, transparent 102px)`;
      backgroundSize = '100% 102px';
      break;
    case 'exam_sheet':
    case 'ecn_item':
    case 'medical_soap':
    case 'prescription':
      backgroundImage = [
        `linear-gradient(to right, transparent 66px, ${m} 66px, ${m} 68px, transparent 68px)`,
        `linear-gradient(to bottom, transparent ${stepNarrow - 1}px, ${r} ${stepNarrow}px)`,
      ].join(', ');
      backgroundSize = `100% 100%, 100% ${stepNarrow}px`;
      break;
    case 'weekly_planner':
      backgroundImage = [
        `linear-gradient(to right, ${r} 1px, transparent 1px)`,
        `linear-gradient(to bottom, ${r} 1px, transparent 1px)`,
      ].join(', ');
      backgroundSize = '50% 120px';
      break;
    default:
      break;
  }

  return {
    backgroundColor: bg,
    color: fg,
    backgroundImage,
    backgroundSize,
    backgroundPosition,
    ruleHex: r,
    subRuleHex: sr,
    marginHex: m,
    isLightPaper,
  };
}

export interface NotePageDirective {
  mode?: PageLayoutMode;
  format?: PageFormatId;
  template?: PaperTemplateId;
  tint?: PaperTintId;
  font?: string;
  size?: number;
  cover?: NotebookCoverId;
  coverSub?: string;
}

const PAGE_META_COMMENT_RE = /<!--\s*page-style:([^>]+)-->/i;
const NOTE_PAGE_STYLE_STORAGE_KEY = 'notebook_note_page_styles_v1';
export const NOTE_PAGE_STYLE_EVENT = 'notebook:page-style-changed';

export function stripNotePageDirective(content: string): string {
  return content.replace(/^\s*<!--\s*page-style:[^>]+-->\s*/gi, '').replace(/<!--\s*page-style:[^>]+-->\s*/gi, '');
}

export function loadNotePageStyleMap(): Record<string, NotePageDirective> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(NOTE_PAGE_STYLE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, NotePageDirective>) : {};
  } catch {
    return {};
  }
}

export function loadNotePageStyle(noteId?: string | null): NotePageDirective {
  if (!noteId) return {};
  const map = loadNotePageStyleMap();
  return map[noteId] ?? {};
}

export function saveNotePageStyle(noteId: string, patch: NotePageDirective): NotePageDirective {
  const map = loadNotePageStyleMap();
  const nextEntry: NotePageDirective = { ...(map[noteId] ?? {}), ...patch };
  if (nextEntry.cover === 'none') {
    delete nextEntry.coverSub;
  }
  map[noteId] = nextEntry;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(NOTE_PAGE_STYLE_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore quota errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTE_PAGE_STYLE_EVENT, { detail: { noteId } }));
  }
  return nextEntry;
}

export function resolveEffectiveNotePageDirective(noteId: string | null | undefined, content: string): NotePageDirective {
  const inline = parseNotePageDirective(content);
  const stored = loadNotePageStyle(noteId);
  return { ...inline, ...stored };
}

export function parseNotePageDirective(content: string): NotePageDirective {
  const match = content.match(PAGE_META_COMMENT_RE);
  if (!match) return {};
  const out: NotePageDirective = {};
  const parts = match[1].split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const rawK = part.slice(0, eqIdx).trim();
    const rawV = part.slice(eqIdx + 1).trim();
    if (!rawK || !rawV) continue;
    if (rawK === 'mode' && (rawV === 'continuous' || rawV === 'paged')) out.mode = rawV;
    else if (rawK === 'format' && PAGE_FORMATS_CATALOG.some((f) => f.id === rawV)) out.format = rawV as PageFormatId;
    else if (rawK === 'template' && PAPER_TEMPLATES_CATALOG.some((t) => t.id === rawV)) out.template = rawV as PaperTemplateId;
    else if (rawK === 'tint' && PAPER_TINTS_CATALOG.some((t) => t.id === rawV)) out.tint = rawV as PaperTintId;
    else if (rawK === 'font') out.font = decodeURIComponent(rawV);
    else if (rawK === 'size') {
      const n = Number(rawV);
      if (Number.isFinite(n) && n >= 11 && n <= 28) out.size = Math.round(n);
    } else if (rawK === 'cover' && NOTEBOOK_COVERS_CATALOG.some((c) => c.id === rawV)) {
      out.cover = rawV as NotebookCoverId;
    } else if (rawK === 'coverSub') {
      out.coverSub = decodeURIComponent(rawV);
    }
  }
  return out;
}

export function upsertNotePageDirective(content: string, patch: NotePageDirective): string {
  const merged = { ...parseNotePageDirective(content), ...patch };
  const tokens: string[] = [];
  if (merged.mode) tokens.push(`mode=${merged.mode}`);
  if (merged.format) tokens.push(`format=${merged.format}`);
  if (merged.template) tokens.push(`template=${merged.template}`);
  if (merged.tint) tokens.push(`tint=${merged.tint}`);
  if (merged.font) tokens.push(`font=${encodeURIComponent(merged.font)}`);
  if (merged.size) tokens.push(`size=${merged.size}`);
  if (merged.cover && merged.cover !== 'none') tokens.push(`cover=${merged.cover}`);
  if (merged.coverSub) tokens.push(`coverSub=${encodeURIComponent(merged.coverSub)}`);
  const directive = `<!-- page-style:${tokens.join(',')} -->`;
  if (PAGE_META_COMMENT_RE.test(content)) {
    return content.replace(PAGE_META_COMMENT_RE, directive);
  }
  const clean = content.replace(/^\n+/, '');
  return clean ? `${directive}\n\n${clean}` : `${directive}\n`;
}

export const EXPLICIT_PAGEBREAK_RE = /^(?:<!--\s*pagebreak\s*-->|\\newpage|===page===|---page---)$/i;

const VISUAL_FENCE_LANGS = new Set([
  'mermaid',
  'plot',
  'graph',
  'plot3d',
  'surface3d',
  'chart',
  'graphique',
  'variation',
  'variations',
  'circuit',
  'compare',
  'occlusion',
  'dp',
  'dossier',
  'qcm',
  'quiz',
  'algo',
  'kanban',
  'timeline',
  'kpi',
  'sticky',
  'postit',
  'post-it',
  'note-postit',
  'columns',
  'colonnes',
  'cols',
]);

function matchMarkdownFenceOpen(trimmed: string): { char: string; len: number; lang: string } | null {
  const m = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
  if (!m) return null;
  const marker = m[1];
  const lang = (m[2].trim().split(/\s+/)[0] || '').toLowerCase();
  return { char: marker[0], len: marker.length, lang };
}

function isMarkdownFenceClose(trimmed: string, char: string, minLen: number): boolean {
  if (trimmed.length < minLen) return false;
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] !== char) return false;
  }
  return true;
}

export function computeLinesPerPage(
  formatId: PageFormatId = 'a4_portrait',
  exactLineHeightPx = 24,
  reserveHeaderFooterPx = 82,
): number {
  const fmt = getPageFormatSpec(formatId);
  const usable = Math.max(200, fmt.heightPx - reserveHeaderFooterPx);
  return Math.max(10, Math.floor(usable / Math.max(16, exactLineHeightPx)));
}

export function computeCharsPerLine(
  formatId: PageFormatId = 'a4_portrait',
  fontSizePx = 15,
  leftPadPx = 76,
  containerWidthPx?: number,
): number {
  const fmt = getPageFormatSpec(formatId);
  const effW = containerWidthPx && containerWidthPx > 240 ? containerWidthPx : fmt.widthPx;
  const usableW = Math.max(240, effW - leftPadPx - 20);
  return Math.max(30, Math.floor(usableW / Math.max(5.0, fontSizePx * 0.42)));
}

export interface WordEditorPageSlice {
  pageNum: number;
  startLine: number;
  endLine: number; // inclusive
  text: string;
  globalStartOffset: number;
  globalEndOffset: number;
}

/**
 * Splits raw editor lines into uniform Word-style pages of equal capacity (`linesPerPage`),
 * keeping explicit `<!-- pagebreak -->` cuts and wrapped-line height accurate.
 */
export function splitEditorLinesIntoWordPages(params: {
  content: string;
  formatId: PageFormatId;
  exactLineHeightPx: number;
  fontSizePx: number;
  leftPadPx?: number;
  containerWidthPx?: number;
}): WordEditorPageSlice[] {
  const lines = params.content.split(/\r?\n/);
  const linesPerPage = computeLinesPerPage(params.formatId, params.exactLineHeightPx, 82);
  const charsPerLine = computeCharsPerLine(
    params.formatId,
    params.fontSizePx,
    params.leftPadPx ?? 76,
    params.containerWidthPx,
  );

  // Page 1 reserves ~42px directly for the note title input above the text grid
  const firstPageCap = Math.max(8, computeLinesPerPage(params.formatId, params.exactLineHeightPx, 124));
  const pages: WordEditorPageSlice[] = [];
  let pageStart = 0;
  let usedLines = 0;
  let globalOffset = 0;
  let pageGlobalStart = 0;

  const pushPage = (endIdxInclusive: number, nextPageStartOffset: number) => {
    const sliceText = lines.slice(pageStart, endIdxInclusive + 1).join('\n');
    pages.push({
      pageNum: pages.length + 1,
      startLine: pageStart,
      endLine: endIdxInclusive,
      text: sliceText,
      globalStartOffset: pageGlobalStart,
      globalEndOffset: pageGlobalStart + sliceText.length,
    });
    pageStart = endIdxInclusive + 1;
    usedLines = 0;
    pageGlobalStart = nextPageStartOffset;
  };

  let openFence: { char: string; len: number } | null = null;
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const lineEndGlobal = globalOffset + ln.length + (i < lines.length - 1 ? 1 : 0);
    const trimmed = ln.trim();
    if (openFence) {
      if (isMarkdownFenceClose(trimmed, openFence.char, openFence.len)) {
        openFence = null;
      }
    } else {
      const opener = matchMarkdownFenceOpen(trimmed);
      if (opener) {
        openFence = { char: opener.char, len: opener.len };
      } else if (EXPLICIT_PAGEBREAK_RE.test(trimmed)) {
        pushPage(i, lineEndGlobal);
        globalOffset = lineEndGlobal;
        continue;
      }
    }

    const wrappedRows = ln.length === 0 ? 1 : Math.max(1, Math.ceil(ln.length / charsPerLine));
    const cap = pages.length === 0 ? firstPageCap : linesPerPage;
    if (usedLines > 0 && usedLines + wrappedRows > cap) {
      pushPage(i - 1, globalOffset);
    }
    usedLines += wrappedRows;
    globalOffset = lineEndGlobal;
  }

  if (pageStart < lines.length || pages.length === 0) {
    const endIdx = Math.max(pageStart, lines.length - 1);
    const sliceText = lines.slice(pageStart, endIdx + 1).join('\n');
    pages.push({
      pageNum: pages.length + 1,
      startLine: pageStart,
      endLine: endIdx,
      text: sliceText,
      globalStartOffset: pageGlobalStart,
      globalEndOffset: pageGlobalStart + sliceText.length,
    });
  }

  return pages;
}

/**
 * Splits a Markdown note into discrete uniform Word-style pages (`autoPaginate = true` by default),
 * balancing every page to the same physical height while honoring explicit page breaks.
 */
export function splitMarkdownIntoPages(
  content: string,
  formatId: PageFormatId = 'a4_portrait',
  autoPaginate = true,
  linesPerPageOverride?: number,
  charsPerLineOverride?: number,
): string[] {
  const cleaned = stripNotePageDirective(content).trim();
  if (!cleaned) return [''];

  const linesPerPage = linesPerPageOverride ?? computeLinesPerPage(formatId, 24, 115);
  const charsPerLine = charsPerLineOverride ?? computeCharsPerLine(formatId, 15, 76);

  const lines = cleaned.split(/\r?\n/);
  const pages: string[] = [];
  let buf: string[] = [];
  let unitsUsed = 0;

  const flush = () => {
    const txt = buf.join('\n').replace(/^\n+|\n+$/g, '');
    if (txt || pages.length === 0) pages.push(txt);
    buf = [];
    unitsUsed = 0;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    // Keep entire fenced blocks (```plot, ```variation, ```mermaid, ```circuit, code, etc.) atomic on a single page
    const opener = matchMarkdownFenceOpen(trimmed);
    if (opener) {
      let endIdx = i + 1;
      while (endIdx < lines.length && !isMarkdownFenceClose(lines[endIdx].trim(), opener.char, opener.len)) {
        endIdx += 1;
      }
      if (endIdx >= lines.length) endIdx = lines.length - 1;
      const lineCount = endIdx - i + 1;
      const blockWeight = VISUAL_FENCE_LANGS.has(opener.lang)
        ? Math.min(linesPerPage, 12)
        : Math.min(linesPerPage, lineCount + 1);
      if (autoPaginate && buf.length > 0 && unitsUsed + blockWeight > linesPerPage) {
        flush();
      }
      for (let k = i; k <= endIdx; k += 1) {
        buf.push(lines[k]);
      }
      unitsUsed += blockWeight;
      i = endIdx;
      continue;
    }

    // Keep multi-line $$ ... $$ LaTeX blocks atomic across pages
    if (trimmed === '$$') {
      let endIdx = i + 1;
      while (endIdx < lines.length && lines[endIdx].trim() !== '$$') {
        endIdx += 1;
      }
      if (endIdx >= lines.length) endIdx = lines.length - 1;
      const mathWeight = Math.min(linesPerPage, Math.max(3, endIdx - i + 1));
      if (autoPaginate && buf.length > 0 && unitsUsed + mathWeight > linesPerPage) {
        flush();
      }
      for (let k = i; k <= endIdx; k += 1) {
        buf.push(lines[k]);
      }
      unitsUsed += mathWeight;
      i = endIdx;
      continue;
    }

    if (EXPLICIT_PAGEBREAK_RE.test(trimmed)) {
      flush();
      continue;
    }

    if (autoPaginate) {
      const wrapped = line.length === 0 ? 1 : Math.max(1, Math.ceil(line.length / charsPerLine));
      const lineWeight =
        trimmed.startsWith('# ')
          ? wrapped + 1.5
          : trimmed.startsWith('## ') || trimmed.startsWith('### ')
            ? wrapped + 0.8
            : trimmed.startsWith('![')
              ? 10
              : wrapped;

      if (buf.length > 0 && unitsUsed + lineWeight > linesPerPage) {
        flush();
      }
      unitsUsed += lineWeight;
    }

    buf.push(line);
  }

  if (buf.length > 0) flush();
  return pages.length > 0 ? pages : [''];
}

export interface InkStrokePoint {
  x: number;
  y: number;
  p?: number;
}

export type InkToolKind = 'pen' | 'highlighter' | 'eraser' | 'lasso' | 'text' | 'element';

export interface InkStroke {
  id: string;
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  width: number;
  opacity?: number;
  points: InkStrokePoint[];
}

export interface InkTextItem {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

export interface InkElementInstance {
  id: string;
  elementId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label?: string;
}

export interface InkNotebookPage {
  id: string;
  title?: string;
  templateId: PaperTemplateId;
  tintId: PaperTintId;
  strokes: InkStroke[];
  texts: InkTextItem[];
  elements: InkElementInstance[];
  typedMarkdown?: string;
}

export interface InkNotebookDocument {
  id: string;
  title: string;
  formatId: PageFormatId;
  pages: InkNotebookPage[];
  updatedAt: string;
}

export function createBlankInkPage(
  templateId: PaperTemplateId = 'seyes',
  tintId: PaperTintId = 'white',
  title?: string,
): InkNotebookPage {
  return {
    id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    templateId,
    tintId,
    strokes: [],
    texts: [],
    elements: [],
    typedMarkdown: '',
  };
}

export function createDefaultInkNotebook(title = 'Cahier de Notes'): InkNotebookDocument {
  return {
    id: `nb_${Date.now()}`,
    title,
    formatId: 'a4_portrait',
    pages: [createBlankInkPage('seyes', 'cream', 'Page 1')],
    updatedAt: new Date().toISOString(),
  };
}

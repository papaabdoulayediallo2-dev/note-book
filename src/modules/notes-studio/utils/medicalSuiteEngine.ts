// Moteur 100 % local pour les outils Médecine (Image Occlusion, Discordances Concours A–E, Dossiers Progressifs, Scores cliniques, GDS & Constantes)

export interface OcclusionBox {
  id: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  label: string;
  hint?: string;
  group?: string;
}

export type OcclusionMode = 'hide_all_guess_one' | 'hide_one';

export interface OcclusionBlockData {
  title: string;
  image: string;
  mode: OcclusionMode;
  boxes: OcclusionBox[];
}

/**
 * Parses a fenced ```occlusion block into image URL + numbered occlusion rectangles.
 */
export function parseOcclusionBlock(code: string): OcclusionBlockData | null {
  const lines = code.split(/\r?\n/);
  let title = 'Planche anatomique';
  let image = '';
  let mode: 'hide_all_guess_one' | 'hide_one' = 'hide_all_guess_one';
  const boxes: OcclusionBox[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const low = line.toLowerCase();
    if (low.startsWith('title:') || low.startsWith('titre:')) {
      title = line.slice(line.indexOf(':') + 1).trim() || title;
      continue;
    }
    if (low.startsWith('image:') || low.startsWith('src:')) {
      image = line.slice(line.indexOf(':') + 1).trim();
      continue;
    }
    if (low.startsWith('mode:')) {
      const m = line.slice(5).trim().toLowerCase();
      mode = m === 'hide_one' ? 'hide_one' : 'hide_all_guess_one';
      continue;
    }
    if (low.startsWith('box:')) {
      const payload = line.slice(4).trim();
      const parts = payload.split('|').map((p) => p.trim());
      // Format: box: id | x,y,w,h | label | optional hint  (or x,y,w,h | label | hint)
      let id = String(boxes.length + 1);
      let coordsStr = '';
      let label = '';
      let hint = '';
      let group = '';
      if (parts.length >= 3 && !parts[0].includes(',')) {
        id = parts[0] || id;
        coordsStr = parts[1];
        label = parts[2];
        hint = parts[3] ?? '';
        group = parts[4] ?? '';
      } else if (parts.length >= 2) {
        coordsStr = parts[0];
        label = parts[1];
        hint = parts[2] ?? '';
        group = parts[3] ?? '';
      }
      if (hint.toLowerCase().startsWith('grp:')) {
        group = hint.slice(4).trim();
        hint = '';
      } else if (group.toLowerCase().startsWith('grp:')) {
        group = group.slice(4).trim();
      }
      const nums = coordsStr.split(',').map((v) => parseFloat(v.trim()));
      if (nums.length === 4 && nums.every((n) => Number.isFinite(n)) && label) {
        boxes.push({
          id,
          xPct: Math.max(0, Math.min(98, nums[0])),
          yPct: Math.max(0, Math.min(98, nums[1])),
          wPct: Math.max(2, Math.min(100, nums[2])),
          hPct: Math.max(2, Math.min(100, nums[3])),
          label,
          hint: hint || undefined,
          group: group || undefined,
        });
      }
    }
  }

  if (!image || boxes.length === 0) return null;
  return { title, image, mode, boxes };
}

export function serializeOcclusionBlock(data: OcclusionBlockData): string {
  const out = [
    '```occlusion',
    `title: ${data.title.trim() || 'Planche anatomique'}`,
    `image: ${data.image.trim()}`,
    `mode: ${data.mode}`,
    ...data.boxes.map((b, idx) => {
      const id = b.id || String(idx + 1);
      const coords = `${b.xPct.toFixed(1)},${b.yPct.toFixed(1)},${b.wPct.toFixed(1)},${b.hPct.toFixed(1)}`;
      const hintStr = b.hint?.trim() || '';
      const grpStr = b.group?.trim() ? `grp:${b.group.trim()}` : '';
      if (grpStr) {
        return `box: ${id} | ${coords} | ${b.label.trim()} | ${hintStr} | ${grpStr}`;
      }
      return hintStr
        ? `box: ${id} | ${coords} | ${b.label.trim()} | ${hintStr}`
        : `box: ${id} | ${coords} | ${b.label.trim()}`;
    }),
    '```',
  ];
  return out.join('\n');
}

/**
 * Official French medical exam discordance grading scale (EDN / PASS):
 * 0 discordance = 1.0 pt, 1 = 0.5 pt, 2 = 0.2 pt, >= 3 = 0.0 pt.
 */
export function computeConcoursDiscordanceScore(
  pickedIndices: number[],
  correctIndices: number[],
  totalOptions: number,
): { discordances: number; points: number } {
  const picked = new Set(pickedIndices);
  const correct = new Set(correctIndices);
  let discordances = 0;
  for (let i = 0; i < totalOptions; i += 1) {
    if (picked.has(i) !== correct.has(i)) {
      discordances += 1;
    }
  }
  const points =
    discordances === 0 ? 1.0 : discordances === 1 ? 0.5 : discordances === 2 ? 0.2 : 0.0;
  return { discordances, points };
}

export interface DpQuestionItem {
  label?: string;
  question: string;
  options: Array<{ text: string; isCorrect: boolean; rationale?: string }>;
  explanation?: string;
}

export interface DossierProgressifData {
  title: string;
  vignette: string;
  questions: DpQuestionItem[];
}

/**
 * Parses a fenced ```dp / ```dossier block into clinical vignette + sequential locked questions.
 */
export function parseDossierProgressifBlock(code: string): DossierProgressifData | null {
  const lines = code.split(/\r?\n/);
  let title = 'Dossier Progressif';
  const vignetteLines: string[] = [];
  const questions: DpQuestionItem[] = [];
  let inQuestions = false;

  let curLabel = '';
  let curQ = '';
  let curOpts: DpQuestionItem['options'] = [];
  let curExp = '';

  const flushQ = () => {
    if (curQ.trim() && curOpts.length >= 2) {
      questions.push({
        label: curLabel || `Q${questions.length + 1}`,
        question: curQ.trim(),
        options: curOpts,
        explanation: curExp.trim() || undefined,
      });
    }
    curLabel = '';
    curQ = '';
    curOpts = [];
    curExp = '';
  };

  for (const raw of lines) {
    const t = raw.trim();
    if (!t) {
      if (!inQuestions && vignetteLines.length > 0) vignetteLines.push('');
      continue;
    }
    const low = t.toLowerCase();
    if (!inQuestions && (low.startsWith('titre:') || low.startsWith('title:') || low.startsWith('titre=') || low.startsWith('title='))) {
      const sep = t.includes(':') && (!t.includes('=') || t.indexOf(':') < t.indexOf('=')) ? ':' : '=';
      title = t.slice(t.indexOf(sep) + 1).trim() || title;
      continue;
    }
    if (!inQuestions && (low.startsWith('énoncé:') || low.startsWith('enonce:') || low.startsWith('cas:') || low.startsWith('vignette:') || low.startsWith('vignette='))) {
      const sep = t.includes(':') && (!t.includes('=') || t.indexOf(':') < t.indexOf('=')) ? ':' : '=';
      vignetteLines.push(t.slice(t.indexOf(sep) + 1).trim());
      continue;
    }
    const tagMatch = t.match(/^\[(Q\d+)\]$/i);
    if (tagMatch) {
      inQuestions = true;
      flushQ();
      curLabel = tagMatch[1].toUpperCase();
      continue;
    }
    const qMatch = t.match(/^(Q\d*|Question\s*\d*)\s*:\s*(.+)$/i);
    if (qMatch) {
      inQuestions = true;
      if (curQ.trim()) {
        const nextLabel = /^Q\d+$/i.test(qMatch[1]) ? qMatch[1].toUpperCase() : '';
        flushQ();
        curLabel = nextLabel;
      } else if (!curLabel && /^Q\d+$/i.test(qMatch[1])) {
        curLabel = qMatch[1].toUpperCase();
      }
      curQ = qMatch[2];
      continue;
    }
    if (/^-{3,}$/.test(t)) {
      if (inQuestions) flushQ();
      continue;
    }
    if (!inQuestions) {
      vignetteLines.push(t);
      continue;
    }
    const optMatch = t.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (optMatch) {
      const isCorrect = optMatch[1].toLowerCase() === 'x';
      const body = optMatch[2];
      const sepIdx = body.indexOf('::');
      if (sepIdx >= 0) {
        curOpts.push({
          text: body.slice(0, sepIdx).trim(),
          isCorrect,
          rationale: body.slice(sepIdx + 2).trim() || undefined,
        });
      } else {
        curOpts.push({ text: body.trim(), isCorrect });
      }
      continue;
    }
    const expMatch = t.match(/^(?:Explication|Exp|Correction)\s*:\s*(.+)$/i);
    if (expMatch) {
      curExp = expMatch[1];
    }
  }
  flushQ();

  if (questions.length === 0) return null;
  return {
    title,
    vignette: vignetteLines.join('\n').trim(),
    questions,
  };
}

export function serializeDossierProgressifBlock(dp: DossierProgressifData): string {
  const out = [
    '```dp',
    `title=${dp.title.trim() || 'Dossier Progressif'}`,
    `vignette=${dp.vignette.replace(/\r?\n+/g, ' ').trim()}`,
  ];
  dp.questions.forEach((q, qi) => {
    out.push('');
    out.push(`[Q${qi + 1}]`);
    out.push(`Question: ${q.question.trim()}`);
    q.options.forEach((o) => {
      const mark = o.isCorrect ? 'x' : ' ';
      const text = o.text.trim();
      if (!text) return;
      out.push(o.rationale?.trim() ? `- [${mark}] ${text} :: ${o.rationale.trim()}` : `- [${mark}] ${text}`);
    });
    if (q.explanation?.trim()) {
      out.push(`Explication: ${q.explanation.trim()}`);
    }
  });
  out.push('```');
  return out.join('\n');
}

export function calcEcgAnalysis(params: {
  rrLargeBoxes?: number;
  bpmOverride?: number;
  qtMs: number;
  leadI: 'pos' | 'neg' | 'iso';
  leadAvf: 'pos' | 'neg' | 'iso';
  sex?: 'M' | 'F';
}): {
  bpm: number;
  rrSec: number;
  qtcBazettMs: number;
  qtcFridericiaMs: number;
  qtcAlert: string;
  axisInterpretation: string;
  markdown: string;
} {
  const boxes = Math.max(0.5, params.rrLargeBoxes ?? 4);
  const bpm = params.bpmOverride && params.bpmOverride > 0 ? Math.round(params.bpmOverride) : Math.round(300 / boxes);
  const rrSec = Math.round((60 / Math.max(20, bpm)) * 1000) / 1000;
  const qt = Math.max(100, params.qtMs);
  const qtcBazettMs = Math.round(qt / Math.sqrt(rrSec));
  const qtcFridericiaMs = Math.round(qt / Math.cbrt(rrSec));

  const limit = params.sex === 'F' ? 470 : 450;
  let qtcAlert = `Normal (≤ ${limit} ms)`;
  if (qtcBazettMs > 500) {
    qtcAlert = 'QTc critique (> 500 ms : haut risque de Torsades de pointes !)';
  } else if (qtcBazettMs > limit) {
    qtcAlert = `QTc allongé (> ${limit} ms : vérifier K⁺, Mg²⁺, médicaments allongeant le QT)`;
  }

  let axisInterpretation = 'Axe QRS normal (-30° à +90°)';
  if (params.leadI === 'pos' && params.leadAvf === 'neg') {
    axisInterpretation = 'Déviation axiale gauche (vérifier DII : négatif si HBAG / HVG)';
  } else if (params.leadI === 'neg' && params.leadAvf === 'pos') {
    axisInterpretation = 'Déviation axiale droite (> +90° : HVD, EP, HBPG)';
  } else if (params.leadI === 'neg' && params.leadAvf === 'neg') {
    axisInterpretation = 'Axe extrême / hyperdroit (-90° à -180° : TV, inversion d’électrodes)';
  }

  const markdown = [
    `> **Interprétation ECG**`,
    `> - Fréquence cardiaque : **${bpm} / min** ($RR = ${rrSec}$ s)${bpm < 50 ? ' — Bradycardie' : bpm > 100 ? ' — Tachycardie' : ' — Normocardie'}`,
    `> - **QT mesuré** = ${qt} ms · **QTc Bazett** = **${qtcBazettMs} ms** · **QTc Fridericia** = **${qtcFridericiaMs} ms** (*${qtcAlert}*)`,
    `> - Axe QRS : **${axisInterpretation}** (DI: ${params.leadI === 'pos' ? '+' : params.leadI === 'neg' ? '−' : '±'}, aVF: ${params.leadAvf === 'pos' ? '+' : params.leadAvf === 'neg' ? '−' : '±'})`,
  ].join('\n');

  return {
    bpm,
    rrSec,
    qtcBazettMs,
    qtcFridericiaMs,
    qtcAlert,
    axisInterpretation,
    markdown,
  };
}

// ── Clinical Calculators & Acid-Base Arterial Blood Gas Analyzer ─────────────

export function calcGlasgow(eye: number, verbal: number, motor: number): {
  total: number;
  interpretation: string;
} {
  const e = Math.max(1, Math.min(4, Math.round(eye)));
  const v = Math.max(1, Math.min(5, Math.round(verbal)));
  const m = Math.max(1, Math.min(6, Math.round(motor)));
  const total = e + v + m;
  let interpretation = 'Conscience normale (15/15)';
  if (total <= 8) interpretation = 'Coma sévère (GCS ≤ 8 : indication d’intubation / protection des VAS)';
  else if (total <= 12) interpretation = 'Altération modérée de la conscience (GCS 9–12)';
  else if (total <= 14) interpretation = 'Obnubilation légère (GCS 13–14)';
  return { total, interpretation };
}

export function calcRenalClearance(params: {
  age: number;
  weightKg: number;
  creatUmol: number;
  sex: 'M' | 'F';
}): { cockcroftMlMin: number; ckdEpi2021: number; stage: string } {
  const creatMgDl = Math.max(0.1, params.creatUmol / 88.4);
  const kSexCockcroft = params.sex === 'F' ? 1.04 : 1.23;
  const cockcroftMlMin =
    ((140 - params.age) * params.weightKg * kSexCockcroft) / Math.max(1, params.creatUmol);

  // CKD-EPI 2021 (race-free)
  const kappa = params.sex === 'F' ? 0.7 : 0.9;
  const alpha = params.sex === 'F' ? -0.241 : -0.302;
  const femaleFactor = params.sex === 'F' ? 1.012 : 1.0;
  const ratio = creatMgDl / kappa;
  const ckdEpi2021 =
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, params.age) *
    femaleFactor;

  let stage = 'Stade G1 — Normale ou élevée (≥ 90)';
  if (ckdEpi2021 < 15) stage = 'Stade G5 — Insuffisance rénale terminale (< 15)';
  else if (ckdEpi2021 < 30) stage = 'Stade G4 — Sévère (15–29)';
  else if (ckdEpi2021 < 45) stage = 'Stade G3b — Modérée à sévère (30–44)';
  else if (ckdEpi2021 < 60) stage = 'Stade G3a — Légère à modérée (45–59)';
  else if (ckdEpi2021 < 90) stage = 'Stade G2 — Légèrement diminuée (60–89)';

  return {
    cockcroftMlMin: Math.round(cockcroftMlMin * 10) / 10,
    ckdEpi2021: Math.round(ckdEpi2021 * 10) / 10,
    stage,
  };
}

export function calcCorrectedSodiumAndAnionGap(params: {
  na: number;
  cl: number;
  hco3: number;
  glucoseMmol: number;
}): { naCorrected: number; anionGap: number; note: string } {
  const naCorrected = params.na + 0.3 * Math.max(0, params.glucoseMmol - 5.5);
  const anionGap = params.na - (params.cl + params.hco3);
  const note =
    anionGap > 16
      ? 'Trou anionique élevé (> 16 mmol/L : penser acidocétose, acidose lactique, IR, toxiques)'
      : 'Trou anionique normal (8–16 mmol/L)';
  return {
    naCorrected: Math.round(naCorrected * 10) / 10,
    anionGap: Math.round(anionGap * 10) / 10,
    note,
  };
}

export function analyzeArterialBloodGas(params: {
  ph: number;
  paco2: number;
  hco3: number;
  na?: number;
  cl?: number;
}): {
  primaryDisorder: string;
  compensation: string;
  anionGap?: number;
  summaryMarkdown: string;
} {
  const { ph, paco2, hco3 } = params;
  let primaryDisorder = 'Équilibre acido-basique normal (ou trouble mixte parfaitement compensé)';
  let compensation = 'Paramètres dans les normes (pH 7,35–7,45 · PaCO₂ 35–45 mmHg · HCO₃⁻ 22–26 mmol/L)';

  if (ph < 7.35) {
    if (hco3 < 22 && paco2 <= 45) {
      primaryDisorder = 'Acidose métabolique';
      const winterExpected = 1.5 * hco3 + 8;
      if (Math.abs(paco2 - winterExpected) <= 2) {
        compensation = `Compensation respiratoire adaptée (Formule de Winter : PaCO₂ attendue ≈ ${winterExpected.toFixed(1)} ± 2 mmHg)`;
      } else if (paco2 > winterExpected + 2) {
        compensation = `Acidose respiratoire associée (PaCO₂ > ${winterExpected.toFixed(1)} mmHg attendu par Winter)`;
      } else {
        compensation = `Alcalose respiratoire associée (PaCO₂ < ${winterExpected.toFixed(1)} mmHg attendu par Winter)`;
      }
    } else if (paco2 > 45) {
      primaryDisorder = 'Acidose respiratoire';
      const deltaCo2 = paco2 - 40;
      const expectedAcute = 24 + 0.1 * deltaCo2;
      const expectedChronic = 24 + 0.35 * deltaCo2;
      compensation = `HCO₃⁻ attendu : ~${expectedAcute.toFixed(1)} mmol/L (aigu) à ~${expectedChronic.toFixed(1)} mmol/L (chronique)`;
    } else {
      primaryDisorder = 'Acidémie mixte';
      compensation = 'Vérifier trou anionique et gazométrie répétée';
    }
  } else if (ph > 7.45) {
    if (hco3 > 26 && paco2 >= 35) {
      primaryDisorder = 'Alcalose métabolique';
      const expectedCo2 = 0.7 * (hco3 - 24) + 40;
      compensation = `PaCO₂ attendue en compensation : ≈ ${expectedCo2.toFixed(1)} mmHg`;
    } else if (paco2 < 35) {
      primaryDisorder = 'Alcalose respiratoire';
      const drop = 40 - paco2;
      compensation = `HCO₃⁻ attendu : ~${(24 - 0.2 * drop).toFixed(1)} (aigu) à ~${(24 - 0.5 * drop).toFixed(1)} mmol/L (chronique)`;
    } else {
      primaryDisorder = 'Alcalémie mixte';
      compensation = 'Analyser les causes métaboliques et ventilatoires associées';
    }
  } else if (paco2 > 45 && hco3 > 26) {
    primaryDisorder = 'Trouble compensé (Acidose respiratoire chronique ou mixte)';
    compensation = 'pH normalisé par compensation rénale/métabolique';
  }

  const anionGap =
    typeof params.na === 'number' && typeof params.cl === 'number'
      ? Math.round((params.na - (params.cl + hco3)) * 10) / 10
      : undefined;

  const summaryMarkdown = [
    `> **Analyse Gazométrique (GDS)** : **${primaryDisorder}**`,
    `> - pH = **${ph}** · PaCO₂ = **${paco2} mmHg** · HCO₃⁻ = **${hco3} mmol/L**${anionGap !== undefined ? ` · Trou anionique = **${anionGap} mmol/L**` : ''}`,
    `> - ${compensation}`,
  ].join('\n');

  return { primaryDisorder, compensation, anionGap, summaryMarkdown };
}

export interface BioConstantRow {
  panel: string;
  name: string;
  normalRange: string;
  unit: string;
  note?: string;
}

export const BIOLOGICAL_CONSTANTS_CATALOG: BioConstantRow[] = [
  { panel: 'NFS', name: 'Hémoglobine (H / F)', normalRange: '13–17 / 12–16', unit: 'g/dL' },
  { panel: 'NFS', name: 'VGM (Volume globulaire moyen)', normalRange: '80–100', unit: 'fL', note: '<80 microcytaire · >100 macrocytaire' },
  { panel: 'NFS', name: 'Leucocytes', normalRange: '4,0–10,0', unit: 'G/L' },
  { panel: 'NFS', name: 'Polynucléaires neutrophiles (PNN)', normalRange: '1,5–7,0', unit: 'G/L', note: '<0,5 agranulocytose' },
  { panel: 'NFS', name: 'Plaquettes', normalRange: '150–400', unit: 'G/L', note: '<50 risque hémorragique sévère' },
  { panel: 'NFS', name: 'Réticulocytes', normalRange: '20–120', unit: 'G/L', note: '>120 régénérative' },

  { panel: 'Ionogramme & Rénal', name: 'Natrémie (Na⁺)', normalRange: '135–145', unit: 'mmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Kaliémie (K⁺)', normalRange: '3,5–5,0', unit: 'mmol/L', note: 'ECG urgent si >5,5 ou <3,0' },
  { panel: 'Ionogramme & Rénal', name: 'Chlorémie (Cl⁻)', normalRange: '98–106', unit: 'mmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Bicarbonates (HCO₃⁻)', normalRange: '22–26', unit: 'mmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Calcémie totale', normalRange: '2,20–2,60', unit: 'mmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Créatininémie (H / F)', normalRange: '60–110 / 45–90', unit: 'µmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Urée plasmatique', normalRange: '2,5–7,5', unit: 'mmol/L' },
  { panel: 'Ionogramme & Rénal', name: 'Glycémie à jeun', normalRange: '3,9–5,5', unit: 'mmol/L', note: 'Diabète si ≥7,0 à jeun' },

  { panel: 'Gaz du Sang', name: 'pH artériel', normalRange: '7,35–7,45', unit: '' },
  { panel: 'Gaz du Sang', name: 'PaO₂', normalRange: '80–100', unit: 'mmHg', note: 'Hypoxémie si <80 (<60 grave)' },
  { panel: 'Gaz du Sang', name: 'PaCO₂', normalRange: '35–45', unit: 'mmHg' },
  { panel: 'Gaz du Sang', name: 'Lactates artériels', normalRange: '0,5–2,0', unit: 'mmol/L', note: '>2 hyperlactatémie / choc' },

  { panel: 'Hépatique', name: 'ASAT / ALAT', normalRange: '< 35 / < 45', unit: 'UI/L', note: 'Cytolyse hépatique' },
  { panel: 'Hépatique', name: 'GGT / PAL', normalRange: '< 55 / 35–110', unit: 'UI/L', note: 'Cholestase' },
  { panel: 'Hépatique', name: 'Bilirubine totale', normalRange: '< 17', unit: 'µmol/L', note: 'Ictère clinique >40' },
  { panel: 'Hépatique', name: 'Albuminémie', normalRange: '35–45', unit: 'g/L' },

  { panel: 'Hémostase & Inflamm.', name: 'TP (Taux de prothrombine)', normalRange: '70–100', unit: '%', note: 'INR normal 0,8–1,2' },
  { panel: 'Hémostase & Inflamm.', name: 'TCA (ratio malade/témoin)', normalRange: '0,8–1,2', unit: 'ratio' },
  { panel: 'Hémostase & Inflamm.', name: 'Fibrinogène', normalRange: '2,0–4,0', unit: 'g/L' },
  { panel: 'Hémostase & Inflamm.', name: 'D-dimères', normalRange: '< 500', unit: 'ng/mL', note: 'Ajusté âge (>50 ans : âge × 10)' },
  { panel: 'Hémostase & Inflamm.', name: 'CRP', normalRange: '< 5', unit: 'mg/L' },
  { panel: 'Hémostase & Inflamm.', name: 'Troponine hs (seuil)', normalRange: '< 14', unit: 'ng/L' },
];

// ── Pédiatrie, Perfusion / PSE & Imagerie Médicale ───────────────────────────

export function calcPediatricDose(params: {
  weightKg: number;
  mgPerKgPerDay: number;
  dosesPerDay: number;
  concMgPerMl: number;
}): {
  dailyMg: number;
  perDoseMg: number;
  perDoseMl: number;
  dailyMl: number;
  markdown: string;
} {
  const w = Math.max(0.5, params.weightKg);
  const mgKgDay = Math.max(0, params.mgPerKgPerDay);
  const doses = Math.max(1, Math.round(params.dosesPerDay));
  const conc = Math.max(0.01, params.concMgPerMl);
  const dailyMg = Math.round(w * mgKgDay * 10) / 10;
  const perDoseMg = Math.round((dailyMg / doses) * 10) / 10;
  const perDoseMl = Math.round((perDoseMg / conc) * 100) / 100;
  const dailyMl = Math.round((dailyMg / conc) * 100) / 100;
  const markdown = [
    `> **Posologie Pédiatrique** (${w} kg · ${mgKgDay} mg/kg/j en ${doses} prise(s)/j, dilution ${conc} mg/mL) :`,
    `> - Dose totale/jour : **${dailyMg} mg/j** (${dailyMl} mL/j)`,
    `> - Par prise : **${perDoseMg} mg** soit **${perDoseMl} mL/prise**`,
  ].join('\n');
  return { dailyMg, perDoseMg, perDoseMl, dailyMl, markdown };
}

export function calcPerfusionRate(params: {
  volumeMl: number;
  durationHours: number;
  dropFactorGttPerMl: number; // 20 (standard) | 15 (transfusion) | 60 (micro-gouttes/pédia)
  syringeTotalMg?: number;
  targetDoseMcgKgMin?: number;
  weightKg?: number;
}): {
  mlPerHour: number;
  dropsPerMin: number;
  pseMlPerHour?: number;
  markdown: string;
} {
  const vol = Math.max(1, params.volumeMl);
  const hrs = Math.max(0.1, params.durationHours);
  const mlPerHour = Math.round((vol / hrs) * 10) / 10;
  const dropsPerMin = Math.round((vol * params.dropFactorGttPerMl) / (hrs * 60));

  let pseMlPerHour: number | undefined;
  const lines = [
    `> **Débit de Perfusion / PSE** (${vol} mL sur ${hrs} h · tubulure ${params.dropFactorGttPerMl} gtt/mL) :`,
    `> - Pompe volumétrique : **${mlPerHour} mL/h** · Par gravité : **${dropsPerMin} gouttes/min**`,
  ];

  if (
    params.syringeTotalMg &&
    params.targetDoseMcgKgMin &&
    params.weightKg &&
    params.syringeTotalMg > 0
  ) {
    // PSE standard sur seringue de volumeMl (souvent 50 mL) :
    // debit (mL/h) = (dose_mcg_kg_min * poids_kg * 60 / 1000) / (mg_totaux / volume_seringue_ml)
    const mgPerHourNeeded = (params.targetDoseMcgKgMin * params.weightKg * 60) / 1000;
    const concMgMl = params.syringeTotalMg / vol;
    pseMlPerHour = Math.round((mgPerHourNeeded / concMgMl) * 100) / 100;
    lines.push(
      `> - **PSE Catécholamine/Sédation** (${params.syringeTotalMg} mg/${vol} mL, ${params.targetDoseMcgKgMin} µg/kg/min, ${params.weightKg} kg) : **${pseMlPerHour} mL/h** (${Math.round(mgPerHourNeeded * 100) / 100} mg/h)`,
    );
  }

  return { mlPerHour, dropsPerMin, pseMlPerHour, markdown: lines.join('\n') };
}

export function calcCardiothoracicIndex(params: {
  mlRightPx: number;
  mlLeftPx: number;
  thoracicWidthPx: number;
}): {
  ict: number;
  cardiomegaly: boolean;
  interpretation: string;
} {
  const c = Math.max(1, params.thoracicWidthPx);
  const ict = Math.round(((Math.max(0, params.mlRightPx) + Math.max(0, params.mlLeftPx)) / c) * 1000) / 1000;
  const cardiomegaly = ict >= 0.5;
  const interpretation = cardiomegaly
    ? `Cardiomégalie (ICT = ${ict.toFixed(2)} ≥ 0,50)`
    : `Silhouette cardiaque normale (ICT = ${ict.toFixed(2)} < 0,50)`;
  return { ict, cardiomegaly, interpretation };
}

export interface ImageCompareBlockData {
  title: string;
  leftImage: string;
  rightImage: string;
  leftLabel: string;
  rightLabel: string;
  caption?: string;
}

export function parseImageCompareBlock(code: string): ImageCompareBlockData | null {
  const lines = code.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let title = 'Comparateur Imagerie Médicale';
  let leftImage = '';
  let rightImage = '';
  let leftLabel = 'Normal';
  let rightLabel = 'Pathologique';
  let caption = '';

  for (const line of lines) {
    if (line.startsWith('title=')) title = line.slice(6).trim();
    else if (line.startsWith('leftImage=')) leftImage = line.slice(10).trim();
    else if (line.startsWith('rightImage=')) rightImage = line.slice(11).trim();
    else if (line.startsWith('leftLabel=')) leftLabel = line.slice(10).trim();
    else if (line.startsWith('rightLabel=')) rightLabel = line.slice(11).trim();
    else if (line.startsWith('caption=')) caption = line.slice(8).trim();
  }

  if (!leftImage || !rightImage) return null;
  return { title, leftImage, rightImage, leftLabel, rightLabel, caption: caption || undefined };
}

export function serializeImageCompareBlock(data: ImageCompareBlockData): string {
  const lines = [
    `title=${data.title || 'Comparateur Imagerie Médicale'}`,
    `leftLabel=${data.leftLabel || 'Normal'}`,
    `rightLabel=${data.rightLabel || 'Pathologique'}`,
    `leftImage=${data.leftImage}`,
    `rightImage=${data.rightImage}`,
  ];
  if (data.caption?.trim()) lines.push(`caption=${data.caption.trim()}`);
  return `\`\`\`compare\n${lines.join('\n')}\n\`\`\``;
}

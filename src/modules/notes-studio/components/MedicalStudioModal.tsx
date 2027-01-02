import React, { useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  Check,
  FileText,
  FlaskConical,
  HeartPulse,
  Layers,
  Plus,
  Ruler,
  Search,
  SplitSquareHorizontal,
  Stethoscope,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeArterialBloodGas,
  BIOLOGICAL_CONSTANTS_CATALOG,
  calcCardiothoracicIndex,
  calcCorrectedSodiumAndAnionGap,
  calcEcgAnalysis,
  calcGlasgow,
  calcPediatricDose,
  calcPerfusionRate,
  calcRenalClearance,
  serializeDossierProgressifBlock,
  serializeImageCompareBlock,
  type DpQuestionItem,
} from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface MedicalStudioModalProps {
  activeNoteWritable: boolean;
  theme: NotesThemePreset;
  onInsertMarkdown: (md: string) => void;
  onOpenOcclusion: () => void;
  onClose: () => void;
}

type StudioTab = 'scores' | 'gds' | 'bio' | 'imagerie' | 'dp_builder' | 'shortcuts';

type ScoreToolId =
  | 'glasgow'
  | 'renal'
  | 'ecg'
  | 'pediatrie'
  | 'perfusion'
  | 'imc'
  | 'wells_ep'
  | 'wells_tvp'
  | 'qsofa'
  | 'cha2ds2'
  | 'curb65'
  | 'apgar'
  | 'silverman'
  | 'iono'
  | 'pam_pa';

const SCORE_TOOLS: Array<{ id: ScoreToolId; label: string; group: string }> = [
  { id: 'glasgow', label: 'Score de Glasgow (GCS)', group: 'Neurologie / Urgences' },
  { id: 'ecg', label: 'Interpréteur ECG & QTc (Bazett)', group: 'Cardiologie / Urgences' },
  { id: 'pediatrie', label: 'Posologie Pédiatrique (mg/kg/j)', group: 'Pédiatrie' },
  { id: 'perfusion', label: 'Débit Perfusion & PSE (mL/h)', group: 'Urgences / Réa' },
  { id: 'renal', label: 'DFG : Cockcroft & CKD-EPI', group: 'Néphrologie' },
  { id: 'iono', label: 'Na⁺ corrigée & Trou anionique', group: 'Biologie' },
  { id: 'qsofa', label: 'qSOFA & Sepsis', group: 'Urgences / Réa' },
  { id: 'wells_ep', label: 'Score de Wells (EP)', group: 'Pneumo / Cardio' },
  { id: 'wells_tvp', label: 'Score de Wells (TVP)', group: 'Vasculaire' },
  { id: 'cha2ds2', label: 'CHA₂DS₂-VASc (FA)', group: 'Cardiologie' },
  { id: 'curb65', label: 'CURB-65 (Pneumonie)', group: 'Pneumologie' },
  { id: 'apgar', label: 'Score d’Apgar (Nouveau-né)', group: 'Pédiatrie' },
  { id: 'silverman', label: 'Score de Silverman', group: 'Pédiatrie' },
  { id: 'imc', label: 'IMC & Surface corporelle (Mosteller)', group: 'Constantes' },
  { id: 'pam_pa', label: 'PAM & Paquets-Années (Tabac)', group: 'Constantes' },
];

export const MedicalStudioModal: React.FC<MedicalStudioModalProps> = ({
  activeNoteWritable,
  theme,
  onInsertMarkdown,
  onOpenOcclusion,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('scores');
  const [tool, setTool] = useState<ScoreToolId>('glasgow');
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);

  // 1. Glasgow
  const [gcsE, setGcsE] = useState(4);
  const [gcsV, setGcsV] = useState(5);
  const [gcsM, setGcsM] = useState(6);

  // 2. Renal
  const [renalAge, setRenalAge] = useState(65);
  const [renalWeight, setRenalWeight] = useState(70);
  const [renalCreat, setRenalCreat] = useState(95);
  const [renalSex, setRenalSex] = useState<'M' | 'F'>('M');

  // 3. IMC / BSA
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(175);

  // 4. Iono / Na / AG
  const [naVal, setNaVal] = useState(134);
  const [clVal, setClVal] = useState(98);
  const [hco3Iono, setHco3Iono] = useState(18);
  const [gluVal, setGluVal] = useState(22);

  // 5. Wells EP / TVP checks
  const [wellsEpChecks, setWellsEpChecks] = useState<Record<string, boolean>>({});
  const [wellsTvpChecks, setWellsTvpChecks] = useState<Record<string, boolean>>({});
  const [qsofaChecks, setQsofaChecks] = useState<Record<string, boolean>>({});
  const [chaChecks, setChaChecks] = useState<Record<string, boolean>>({});
  const [curbChecks, setCurbChecks] = useState<Record<string, boolean>>({});
  const [apgarScores, setApgarScores] = useState<number[]>([2, 2, 2, 2, 2]);
  const [silvermanScores, setSilvermanScores] = useState<number[]>([0, 0, 0, 0, 0]);
  const [pasVal, setPasVal] = useState(120);
  const [padVal, setPadVal] = useState(80);
  const [cigPerDay, setCigPerDay] = useState(20);
  const [smokeYears, setSmokeYears] = useState(15);

  // GDS Arterial Blood Gas
  const [gdsPh, setGdsPh] = useState(7.24);
  const [gdsPaco2, setGdsPaco2] = useState(28);
  const [gdsHco3, setGdsHco3] = useState(12);
  const [gdsNa, setGdsNa] = useState(138);
  const [gdsCl, setGdsCl] = useState(102);

  // ECG Interpreter States
  const [ecgRrBoxes, setEcgRrBoxes] = useState(4);
  const [ecgBpmCustom, setEcgBpmCustom] = useState<string>('');
  const [ecgQtMs, setEcgQtMs] = useState(380);
  const [ecgLeadI, setEcgLeadI] = useState<'pos' | 'neg' | 'iso'>('pos');
  const [ecgLeadAvf, setEcgLeadAvf] = useState<'pos' | 'neg' | 'iso'>('pos');
  const [ecgSex, setEcgSex] = useState<'M' | 'F'>('M');

  // Visual Dossier Progressif Builder States
  const [dpTitle, setDpTitle] = useState('DP : Dyspnée aiguë aux urgences');
  const [dpVignette, setDpVignette] = useState(
    'Un patient de 68 ans, tabagique à 40 PA, hypertendu traité, consulte aux urgences pour dyspnée d’aggravation rapide depuis 48 h.',
  );
  const [dpQuestions, setDpQuestions] = useState<DpQuestionItem[]>([
    {
      question: 'Quel(s) signe(s) de gravité immédiat(s) recherchez-vous à l’accueil ?',
      options: [
        { text: 'Polypnée (FR ≥ 25/min) et tirage', isCorrect: true, rationale: 'Critère qSOFA & détresse respiratoire' },
        { text: 'SpO2 < 90% en air ambiant', isCorrect: true, rationale: 'Hypoxémie aiguë' },
        { text: 'Tabagisme chronique à 40 PA', isCorrect: false, rationale: 'Terrain chronique, pas un signe de gravité aigu' },
        { text: 'Hypotension artérielle / Marbrures', isCorrect: true, rationale: 'Retentissement hémodynamique / choc' },
        { text: 'Température à 37,4°C isolée', isCorrect: false, rationale: 'Apyrexie non alarmante' },
      ],
      explanation: 'Toujours hiérarchiser ABCDE et repérer les signes vitaux menaçants.',
    },
  ]);

  const ecgOut = useMemo(
    () =>
      calcEcgAnalysis({
        rrLargeBoxes: ecgRrBoxes,
        bpmOverride: ecgBpmCustom.trim() ? parseFloat(ecgBpmCustom) : undefined,
        qtMs: ecgQtMs,
        leadI: ecgLeadI,
        leadAvf: ecgLeadAvf,
        sex: ecgSex,
      }),
    [ecgRrBoxes, ecgBpmCustom, ecgQtMs, ecgLeadI, ecgLeadAvf, ecgSex],
  );

  // Pédiatrie & Perfusion / PSE
  const [pedWeight, setPedWeight] = useState(14);
  const [pedMgKgDay, setPedMgKgDay] = useState(80);
  const [pedDoses, setPedDoses] = useState(3);
  const [pedConc, setPedConc] = useState(50);
  const pedOut = useMemo(
    () =>
      calcPediatricDose({
        weightKg: pedWeight,
        mgPerKgPerDay: pedMgKgDay,
        dosesPerDay: pedDoses,
        concMgPerMl: pedConc,
      }),
    [pedWeight, pedMgKgDay, pedDoses, pedConc],
  );

  const [perfVol, setPerfVol] = useState(500);
  const [perfHours, setPerfHours] = useState(8);
  const [perfDropFactor, setPerfDropFactor] = useState(20);
  const [perfSyringeMg, setPerfSyringeMg] = useState(0);
  const [perfMcgKgMin, setPerfMcgKgMin] = useState(0.2);
  const [perfWeightKg, setPerfWeightKg] = useState(70);
  const perfOut = useMemo(
    () =>
      calcPerfusionRate({
        volumeMl: perfVol,
        durationHours: perfHours,
        dropFactorGttPerMl: perfDropFactor,
        syringeTotalMg: perfSyringeMg > 0 ? perfSyringeMg : undefined,
        targetDoseMcgKgMin: perfSyringeMg > 0 ? perfMcgKgMin : undefined,
        weightKg: perfSyringeMg > 0 ? perfWeightKg : undefined,
      }),
    [perfVol, perfHours, perfDropFactor, perfSyringeMg, perfMcgKgMin, perfWeightKg],
  );

  // Comparateur Normal vs Pathologique & Mesure Radio/ECG
  const [cmpTitle, setCmpTitle] = useState('Comparateur Normal vs Pathologique');
  const [cmpLeftLabel, setCmpLeftLabel] = useState('Normal');
  const [cmpRightLabel, setCmpRightLabel] = useState('Pathologique');
  const [cmpLeftImg, setCmpLeftImg] = useState('');
  const [cmpRightImg, setCmpRightImg] = useState('');
  const [cmpCaption, setCmpCaption] = useState('');
  const [measImgSrc, setMeasImgSrc] = useState('');
  const [measMode, setMeasMode] = useState<'ict' | 'ecg'>('ict');
  const [measSegments, setMeasSegments] = useState<Array<{ x1: number; y1: number; x2: number; y2: number }>>([]);
  const [measStartPt, setMeasStartPt] = useState<{ x: number; y: number } | null>(null);

  const readFileAsDataUrl = (file: File, onLoaded: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onLoaded(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const measAnalysis = useMemo(() => {
    const dist = (s: { x1: number; y1: number; x2: number; y2: number }) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    if (measMode === 'ict') {
      if (measSegments.length < 3) return null;
      const a = dist(measSegments[0]);
      const b = dist(measSegments[1]);
      const c = dist(measSegments[2]);
      return { kind: 'ict' as const, ...calcCardiothoracicIndex({ mlRightPx: a, mlLeftPx: b, thoracicWidthPx: c }) };
    }
    if (measSegments.length < 2) return null;
    const calPx = Math.max(1, dist(measSegments[0])); // 5 grands carreaux = 1.00 s à 25 mm/s
    const rrPx = dist(measSegments[1]);
    const rrSec = rrPx / calPx;
    const bpm = Math.round(60 / Math.max(0.15, rrSec));
    const qtPx = measSegments[2] ? dist(measSegments[2]) : 0;
    const qtMs = qtPx > 0 ? Math.round((qtPx / calPx) * 1000) : 0;
    const qtcBazett = qtMs > 0 ? Math.round(qtMs / Math.sqrt(Math.max(0.15, rrSec))) : 0;
    return { kind: 'ecg' as const, rrSec: Math.round(rrSec * 100) / 100, bpm, qtMs, qtcBazett };
  }, [measMode, measSegments]);

  // Biological Constants Search
  const [bioSearch, setBioSearch] = useState('');
  const [bioPanelFilter, setBioPanelFilter] = useState<string>('ALL');

  const emitInsert = (md: string, label: string) => {
    onInsertMarkdown(md);
    setCopiedBanner(label);
    window.setTimeout(() => setCopiedBanner(null), 2200);
  };

  // Computed outputs
  const gcsOut = useMemo(() => calcGlasgow(gcsE, gcsV, gcsM), [gcsE, gcsV, gcsM]);
  const renalOut = useMemo(
    () => calcRenalClearance({ age: renalAge, weightKg: renalWeight, creatUmol: renalCreat, sex: renalSex }),
    [renalAge, renalWeight, renalCreat, renalSex],
  );
  const ionoOut = useMemo(
    () => calcCorrectedSodiumAndAnionGap({ na: naVal, cl: clVal, hco3: hco3Iono, glucoseMmol: gluVal }),
    [naVal, clVal, hco3Iono, gluVal],
  );
  const gdsOut = useMemo(
    () => analyzeArterialBloodGas({ ph: gdsPh, paco2: gdsPaco2, hco3: gdsHco3, na: gdsNa, cl: gdsCl }),
    [gdsPh, gdsPaco2, gdsHco3, gdsNa, gdsCl],
  );

  const bmiVal = useMemo(() => {
    const hm = Math.max(0.5, heightCm / 100);
    return Math.round((weightKg / (hm * hm)) * 10) / 10;
  }, [weightKg, heightCm]);
  const bsaMosteller = useMemo(
    () => Math.round(Math.sqrt((Math.max(10, heightCm) * Math.max(1, weightKg)) / 3600) * 100) / 100,
    [heightCm, weightKg],
  );

  const wellsEpTotal = useMemo(() => {
    const weights: Record<string, number> = {
      tvp_clin: 3,
      alt_diag: 3,
      fc100: 1.5,
      immo_chir: 1.5,
      atcd: 1.5,
      hemoptysie: 1,
      cancer: 1,
    };
    return Object.entries(wellsEpChecks).reduce((s, [k, v]) => s + (v ? (weights[k] ?? 0) : 0), 0);
  }, [wellsEpChecks]);

  const wellsTvpTotal = useMemo(() => {
    const weights: Record<string, number> = {
      cancer: 1,
      paralysie: 1,
      alitement: 1,
      douleur: 1,
      oedeme_total: 1,
      mollet3cm: 1,
      godet: 1,
      collat: 1,
      atcd_tvp: 1,
      alt_diag: -2,
    };
    return Object.entries(wellsTvpChecks).reduce((s, [k, v]) => s + (v ? (weights[k] ?? 0) : 0), 0);
  }, [wellsTvpChecks]);

  const qsofaTotal = useMemo(
    () => ['fr22', 'gcs14', 'pas100'].reduce((s, k) => s + (qsofaChecks[k] ? 1 : 0), 0),
    [qsofaChecks],
  );

  const chaTotal = useMemo(() => {
    const w: Record<string, number> = {
      icc: 1,
      hta: 1,
      age75: 2,
      diabete: 1,
      avc: 2,
      vasc: 1,
      age65: 1,
      femme: 1,
    };
    return Object.entries(chaChecks).reduce((s, [k, v]) => s + (v ? (w[k] ?? 0) : 0), 0);
  }, [chaChecks]);

  const curbTotal = useMemo(
    () => ['c', 'u', 'r', 'b', 'a65'].reduce((s, k) => s + (curbChecks[k] ? 1 : 0), 0),
    [curbChecks],
  );

  const apgarTotal = useMemo(() => apgarScores.reduce((s, v) => s + v, 0), [apgarScores]);
  const silvermanTotal = useMemo(() => silvermanScores.reduce((s, v) => s + v, 0), [silvermanScores]);
  const pamVal = Math.round(((pasVal + 2 * padVal) / 3) * 10) / 10;
  const packYearsVal = Math.round(((cigPerDay / 20) * smokeYears) * 10) / 10;

  const bioPanels = useMemo(
    () => ['ALL', ...Array.from(new Set(BIOLOGICAL_CONSTANTS_CATALOG.map((b) => b.panel)))],
    [],
  );
  const filteredBio = useMemo(() => {
    const q = bioSearch.trim().toLowerCase();
    return BIOLOGICAL_CONSTANTS_CATALOG.filter((row) => {
      if (bioPanelFilter !== 'ALL' && row.panel !== bioPanelFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.panel.toLowerCase().includes(q) ||
        (row.note && row.note.toLowerCase().includes(q))
      );
    });
  }, [bioSearch, bioPanelFilter]);

  const buildCurrentScoreMarkdown = (): string => {
    switch (tool) {
      case 'glasgow':
        return `\n> **Score de Glasgow (GCS)** : **${gcsOut.total} / 15** (Y=${gcsE}, V=${gcsV}, M=${gcsM}) — *${gcsOut.interpretation}*\n`;
      case 'ecg':
        return `\n${ecgOut.markdown}\n`;
      case 'pediatrie':
        return `\n${pedOut.markdown}\n`;
      case 'perfusion':
        return `\n${perfOut.markdown}\n`;
      case 'renal':
        return `\n> **Fonction rénale** (${renalSex === 'F' ? 'Femme' : 'Homme'}, ${renalAge} ans, ${renalWeight} kg, Créat ${renalCreat} µmol/L) :\n> - Cockcroft-Gault : **${renalOut.cockcroftMlMin} mL/min**\n> - CKD-EPI 2021 : **${renalOut.ckdEpi2021} mL/min/1,73m²** (*${renalOut.stage}*)\n`;
      case 'iono':
        return `\n> **Ionogramme métabolique** :\n> - Natrémie corrigée (Katz) : **${ionoOut.naCorrected} mmol/L**\n> - Trou anionique : **${ionoOut.anionGap} mmol/L** (*${ionoOut.note}*)\n`;
      case 'qsofa':
        return `\n> **Score qSOFA** : **${qsofaTotal} / 3** — *${qsofaTotal >= 2 ? 'Haut risque de sepsis / dysfonction d’organe (avis réa urgent)' : 'Critères qSOFA < 2'}*\n`;
      case 'wells_ep':
        return `\n> **Score de Wells (Embolie pulmonaire)** : **${wellsEpTotal} pts** — *${wellsEpTotal > 4 ? 'EP probable (> 4 pts : Angioscanner thoracique)' : 'EP peu probable (≤ 4 pts : D-dimères puis Angioscanner si +)'}*\n`;
      case 'wells_tvp':
        return `\n> **Score de Wells (TVP)** : **${wellsTvpTotal} pts** — *${wellsTvpTotal >= 2 ? 'TVP probable (≥ 2 : Écho-Doppler veineux)' : 'TVP peu probable (< 2 : D-dimères)'}*\n`;
      case 'cha2ds2':
        return `\n> **Score CHA₂DS₂-VASc** : **${chaTotal} / 9** — *${chaTotal >= 2 ? 'Anticoagulation orale indiquée (AOD en 1re intention)' : chaTotal === 1 ? 'Anticoagulation à discuter selon sexe et risque hémorragique' : 'Pas d’anticoagulation au long cours'}*\n`;
      case 'curb65':
        return `\n> **Score CURB-65 (Pneumonie)** : **${curbTotal} / 5** — *${curbTotal >= 3 ? 'Hospitalisation urgente / Réa envisagée' : curbTotal === 2 ? 'Hospitalisation recommandée' : 'Prise en charge ambulatoire possible'}*\n`;
      case 'apgar':
        return `\n> **Score d’Apgar** : **${apgarTotal} / 10** — *${apgarTotal >= 8 ? 'Adaptation néonatale satisfaisante' : apgarTotal >= 4 ? 'Détresse modérée (réanimation néonatale)' : 'État critique (< 4 : réanimation urgente)'}*\n`;
      case 'silverman':
        return `\n> **Score de Silverman** : **${silvermanTotal} / 10** — *${silvermanTotal === 0 ? 'Aucune lutte respiratoire' : silvermanTotal < 4 ? 'Détresse respiratoire modérée' : 'Détresse respiratoire sévère (≥ 4)'}*\n`;
      case 'imc':
        return `\n> **Anthropométrie** (${weightKg} kg, ${heightCm} cm) : **IMC = ${bmiVal} kg/m²** · **Surface corporelle (Mosteller) = ${bsaMosteller} m²**\n`;
      case 'pam_pa':
        return `\n> **Constantes hémodynamiques & Tabagisme** : **PAM = ${pamVal} mmHg** (${pasVal}/${padVal}) · **Tabac = ${packYearsVal} PA**\n`;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
      <div
        className="w-full max-w-5xl h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ background: theme.sidebarBg, borderColor: theme.border }}
        >
          <div className="flex items-center gap-2">
            <Stethoscope className="w-4 h-4" style={{ color: theme.accent }} />
            <span className="font-bold text-sm" style={{ color: theme.heading }}>
              Atelier Clinique &amp; Référentiel Biologique (Hors-ligne)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {copiedBanner && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-[11px]"
                style={{ background: 'rgba(16,185,129,0.16)', color: '#10b981' }}
              >
                <Check className="w-3 h-3" /> {copiedBanner}
              </span>
            )}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className="px-4 py-2 border-b flex flex-wrap items-center gap-1.5 shrink-0"
          style={{ borderColor: theme.border, background: theme.appBg }}
        >
          {[
            { id: 'scores' as StudioTab, label: 'Calculateurs & Scores Cliniques (15)', icon: Calculator },
            { id: 'gds' as StudioTab, label: 'Analyseur Gaz du Sang (Winter)', icon: Activity },
            { id: 'bio' as StudioTab, label: 'Constantes Biologiques Normales', icon: FlaskConical },
            { id: 'imagerie' as StudioTab, label: 'Comparateur & Mesures Radio/ECG', icon: SplitSquareHorizontal },
            { id: 'dp_builder' as StudioTab, label: 'Générateur Visuel DP', icon: FileText },
            { id: 'shortcuts' as StudioTab, label: 'Image Occlusion', icon: HeartPulse },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors"
                style={{
                  borderColor: active ? theme.accent : theme.border,
                  background: active ? theme.accentSoft : theme.cardBg,
                  color: active ? theme.accent : theme.muted,
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        {tab === 'scores' && (
          <div className="flex-1 min-h-0 flex max-md:flex-col overflow-hidden">
            {/* Score Picker */}
            <div
              className="w-64 max-md:w-full max-md:h-40 border-r max-md:border-r-0 max-md:border-b p-2.5 overflow-y-auto space-y-1 shrink-0"
              style={{ borderColor: theme.border, background: theme.sidebarBg }}
            >
              {SCORE_TOOLS.map((st) => {
                const active = st.id === tool;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTool(st.id)}
                    className="w-full text-left px-2.5 py-2 rounded-lg border cursor-pointer transition-colors"
                    style={{
                      borderColor: active ? theme.accent : 'transparent',
                      background: active ? theme.accentSoft : 'transparent',
                      color: active ? theme.accent : theme.text,
                    }}
                  >
                    <div className="font-semibold text-[11.5px]">{st.label}</div>
                    <div className="text-[10px] opacity-65">{st.group}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Calculator Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              {tool === 'glasgow' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score de Glasgow (GCS / 15)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <label className="font-semibold">Ouverture des yeux (Y : 1–4)</label>
                      <select
                        value={gcsE}
                        onChange={(e) => setGcsE(Number(e.target.value))}
                        className="w-full p-1.5 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      >
                        <option value={4}>4 — Spontanée</option>
                        <option value={3}>3 — À l&apos;appel</option>
                        <option value={2}>2 — À la douleur</option>
                        <option value={1}>1 — Aucune</option>
                      </select>
                    </div>
                    <div className="p-3 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <label className="font-semibold">Réponse verbale (V : 1–5)</label>
                      <select
                        value={gcsV}
                        onChange={(e) => setGcsV(Number(e.target.value))}
                        className="w-full p-1.5 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      >
                        <option value={5}>5 — Orientée</option>
                        <option value={4}>4 — Confuse</option>
                        <option value={3}>3 — Inappropriée</option>
                        <option value={2}>2 — Incompréhensible</option>
                        <option value={1}>1 — Aucune</option>
                      </select>
                    </div>
                    <div className="p-3 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <label className="font-semibold">Réponse motrice (M : 1–6)</label>
                      <select
                        value={gcsM}
                        onChange={(e) => setGcsM(Number(e.target.value))}
                        className="w-full p-1.5 rounded border bg-transparent"
                        style={{ borderColor: theme.border }}
                      >
                        <option value={6}>6 — Obéit aux ordres</option>
                        <option value={5}>5 — Orientée (douleur)</option>
                        <option value={4}>4 — Évitement</option>
                        <option value={3}>3 — Flexion stéréotypée</option>
                        <option value={2}>2 — Extension stéréotypée</option>
                        <option value={1}>1 — Aucune</option>
                      </select>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div className="text-lg font-extrabold font-mono" style={{ color: gcsOut.total <= 8 ? '#ef4444' : theme.accent }}>
                      GCS = {gcsOut.total} / 15
                    </div>
                    <div className="mt-1">{gcsOut.interpretation}</div>
                  </div>
                </div>
              )}

              {tool === 'renal' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Clairance &amp; DFG (Cockcroft-Gault &amp; CKD-EPI 2021)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">Sexe</label>
                      <select
                        value={renalSex}
                        onChange={(e) => setRenalSex(e.target.value === 'F' ? 'F' : 'M')}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      >
                        <option value="M">Homme</option>
                        <option value="F">Femme</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Âge (ans)</label>
                      <input
                        type="number"
                        value={renalAge}
                        onChange={(e) => setRenalAge(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Poids (kg)</label>
                      <input
                        type="number"
                        value={renalWeight}
                        onChange={(e) => setRenalWeight(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Créatininémie (µmol/L)</label>
                      <input
                        type="number"
                        value={renalCreat}
                        onChange={(e) => setRenalCreat(Math.max(10, Number(e.target.value) || 10))}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>Cockcroft-Gault (adaptation posologique) : <strong className="font-mono text-sm" style={{ color: theme.accent }}>{renalOut.cockcroftMlMin} mL/min</strong></div>
                    <div>CKD-EPI 2021 : <strong className="font-mono text-sm" style={{ color: theme.accent }}>{renalOut.ckdEpi2021} mL/min/1,73m²</strong></div>
                    <div className="opacity-85">{renalOut.stage}</div>
                  </div>
                </div>
              )}

              {tool === 'iono' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Natrémie corrigée &amp; Trou anionique</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Na⁺ (mmol/L)', val: naVal, set: setNaVal },
                      { label: 'Cl⁻ (mmol/L)', val: clVal, set: setClVal },
                      { label: 'HCO₃⁻ (mmol/L)', val: hco3Iono, set: setHco3Iono },
                      { label: 'Glycémie (mmol/L)', val: gluVal, set: setGluVal },
                    ].map((f) => (
                      <div key={f.label} className="space-y-1">
                        <label className="font-semibold">{f.label}</label>
                        <input
                          type="number"
                          step="0.1"
                          value={f.val}
                          onChange={(e) => f.set(Number(e.target.value) || 0)}
                          className="w-full p-2 rounded-lg border bg-transparent"
                          style={{ borderColor: theme.border, background: theme.appBg }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="p-4 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>Natrémie corrigée : <strong className="font-mono" style={{ color: theme.accent }}>{ionoOut.naCorrected} mmol/L</strong></div>
                    <div>Trou anionique (Na⁺ - [Cl⁻ + HCO₃⁻]) : <strong className="font-mono" style={{ color: theme.accent }}>{ionoOut.anionGap} mmol/L</strong></div>
                    <div>{ionoOut.note}</div>
                  </div>
                </div>
              )}

              {tool === 'imc' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>IMC &amp; Surface corporelle (Mosteller)</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">Poids (kg)</label>
                      <input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value) || 1)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Taille (cm)</label>
                      <input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value) || 50)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>IMC : <strong className="font-mono text-base" style={{ color: theme.accent }}>{bmiVal} kg/m²</strong></div>
                    <div>Surface corporelle (Mosteller) : <strong className="font-mono text-base" style={{ color: theme.accent }}>{bsaMosteller} m²</strong></div>
                  </div>
                </div>
              )}

              {tool === 'pam_pa' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>PAM &amp; Paquets-Années (Tabac)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">PAS (mmHg)</label>
                      <input type="number" value={pasVal} onChange={(e) => setPasVal(Number(e.target.value) || 0)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">PAD (mmHg)</label>
                      <input type="number" value={padVal} onChange={(e) => setPadVal(Number(e.target.value) || 0)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Cigarettes / jour</label>
                      <input type="number" value={cigPerDay} onChange={(e) => setCigPerDay(Number(e.target.value) || 0)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Durée (années)</label>
                      <input type="number" value={smokeYears} onChange={(e) => setSmokeYears(Number(e.target.value) || 0)} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>PAM = (PAS + 2×PAD)/3 : <strong className="font-mono" style={{ color: pamVal < 65 ? '#ef4444' : theme.accent }}>{pamVal} mmHg</strong> {pamVal < 65 ? '(Hypoperfusion < 65 mmHg)' : ''}</div>
                    <div>Tabagisme cumulé : <strong className="font-mono" style={{ color: theme.accent }}>{packYearsVal} PA</strong></div>
                  </div>
                </div>
              )}

              {tool === 'wells_ep' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score de Wells — Embolie Pulmonaire</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { k: 'tvp_clin', lbl: 'Signes cliniques de TVP (+3)' },
                      { k: 'alt_diag', lbl: 'Diagnostic alternatif moins probable que EP (+3)' },
                      { k: 'fc100', lbl: 'Fréquence cardiaque > 100 / min (+1,5)' },
                      { k: 'immo_chir', lbl: 'Immobilisation ≥ 3j ou chirurgie < 4 sem (+1,5)' },
                      { k: 'atcd', lbl: 'ATCD de TVP ou EP (+1,5)' },
                      { k: 'hemoptysie', lbl: 'Hémoptysie (+1)' },
                      { k: 'cancer', lbl: 'Cancer actif ou traité < 6 mois (+1)' },
                    ].map((it) => (
                      <label key={it.k} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer" style={{ background: theme.appBg, borderColor: wellsEpChecks[it.k] ? theme.accent : theme.border }}>
                        <input type="checkbox" checked={Boolean(wellsEpChecks[it.k])} onChange={(e) => setWellsEpChecks((p) => ({ ...p, [it.k]: e.target.checked }))} />
                        <span>{it.lbl}</span>
                      </label>
                    ))}
                  </div>
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <strong>Score : {wellsEpTotal} pts</strong> — {wellsEpTotal > 4 ? 'EP probable (> 4 pts : Angioscanner thoracique d’emblée)' : 'EP peu probable (≤ 4 pts : D-dimères pour exclure)'}
                  </div>
                </div>
              )}

              {tool === 'wells_tvp' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score de Wells — Thrombose Veineuse Profonde (TVP)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { k: 'cancer', lbl: 'Cancer actif (+1)' },
                      { k: 'paralysie', lbl: 'Paralysie / plâtre MI (+1)' },
                      { k: 'alitement', lbl: 'Alitement > 3j ou chirurgie < 12 sem (+1)' },
                      { k: 'douleur', lbl: 'Douleur sur trajet veineux profond (+1)' },
                      { k: 'oedeme_total', lbl: 'Œdème de tout le membre inférieur (+1)' },
                      { k: 'mollet3cm', lbl: 'Circonférence mollet > 3 cm vs controlatéral (+1)' },
                      { k: 'godet', lbl: 'Œdème prenant le godet unilatéral (+1)' },
                      { k: 'collat', lbl: 'Veines superficielles collatérales (+1)' },
                      { k: 'atcd_tvp', lbl: 'ATCD personnel de TVP (+1)' },
                      { k: 'alt_diag', lbl: 'Autre diagnostic au moins aussi probable (-2)' },
                    ].map((it) => (
                      <label key={it.k} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer" style={{ background: theme.appBg, borderColor: wellsTvpChecks[it.k] ? theme.accent : theme.border }}>
                        <input type="checkbox" checked={Boolean(wellsTvpChecks[it.k])} onChange={(e) => setWellsTvpChecks((p) => ({ ...p, [it.k]: e.target.checked }))} />
                        <span>{it.lbl}</span>
                      </label>
                    ))}
                  </div>
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <strong>Score : {wellsTvpTotal} pts</strong> — {wellsTvpTotal >= 2 ? 'TVP probable (≥ 2 : Écho-Doppler veineux des MI)' : 'TVP peu probable (< 2 : Dosage des D-dimères)'}
                  </div>
                </div>
              )}

              {tool === 'qsofa' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score qSOFA (Dépistage du sepsis hors réa)</div>
                  {[
                    { k: 'fr22', lbl: 'Fréquence respiratoire ≥ 22 / min (+1)' },
                    { k: 'gcs14', lbl: 'Altération de la conscience / GCS < 15 (+1)' },
                    { k: 'pas100', lbl: 'Pression artérielle systolique ≤ 100 mmHg (+1)' },
                  ].map((it) => (
                    <label key={it.k} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer" style={{ background: theme.appBg, borderColor: qsofaChecks[it.k] ? theme.accent : theme.border }}>
                      <input type="checkbox" checked={Boolean(qsofaChecks[it.k])} onChange={(e) => setQsofaChecks((p) => ({ ...p, [it.k]: e.target.checked }))} />
                      <span>{it.lbl}</span>
                    </label>
                  ))}
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: qsofaTotal >= 2 ? '#ef4444' : theme.accent }}>
                    <strong>qSOFA = {qsofaTotal} / 3</strong> — {qsofaTotal >= 2 ? 'Risque élevé de mortalité / sepsis (≥ 2) : Hémocultures, lactates, remplissage, ATB < 1h' : '< 2 : Surveillance clinique rapprochée'}
                  </div>
                </div>
              )}

              {tool === 'cha2ds2' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score CHA₂DS₂-VASc (Risque thrombo-embolique / FA)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { k: 'icc', lbl: 'Insuffisance cardiaque / FEVG réduite (+1)' },
                      { k: 'hta', lbl: 'HTA (+1)' },
                      { k: 'age75', lbl: 'Âge ≥ 75 ans (+2)' },
                      { k: 'diabete', lbl: 'Diabète (+1)' },
                      { k: 'avc', lbl: 'ATCD AVC / AIT / Embolie systémique (+2)' },
                      { k: 'vasc', lbl: 'Artériopathie (IDM, AOMI, plaque aortique) (+1)' },
                      { k: 'age65', lbl: 'Âge 65–74 ans (+1)' },
                      { k: 'femme', lbl: 'Sexe féminin (+1)' },
                    ].map((it) => (
                      <label key={it.k} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer" style={{ background: theme.appBg, borderColor: chaChecks[it.k] ? theme.accent : theme.border }}>
                        <input type="checkbox" checked={Boolean(chaChecks[it.k])} onChange={(e) => setChaChecks((p) => ({ ...p, [it.k]: e.target.checked }))} />
                        <span>{it.lbl}</span>
                      </label>
                    ))}
                  </div>
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <strong>Score : {chaTotal} / 9</strong> — {chaTotal >= 2 ? 'Anticoagulation orale recommandée (AOD en 1re intention)' : chaTotal === 1 ? 'À discuter (selon score sauf critère sexe isolé)' : 'Pas d’indication d’anticoagulation au long cours'}
                  </div>
                </div>
              )}

              {tool === 'curb65' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score CURB-65 (Pneumonie aiguë communautaire)</div>
                  {[
                    { k: 'c', lbl: 'Confusion mentale (+1)' },
                    { k: 'u', lbl: 'Urée plasmatique > 7 mmol/L (+1)' },
                    { k: 'r', lbl: 'Fréquence respiratoire ≥ 30 / min (+1)' },
                    { k: 'b', lbl: 'PAS < 90 mmHg ou PAD ≤ 60 mmHg (+1)' },
                    { k: 'a65', lbl: 'Âge ≥ 65 ans (+1)' },
                  ].map((it) => (
                    <label key={it.k} className="flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer" style={{ background: theme.appBg, borderColor: curbChecks[it.k] ? theme.accent : theme.border }}>
                      <input type="checkbox" checked={Boolean(curbChecks[it.k])} onChange={(e) => setCurbChecks((p) => ({ ...p, [it.k]: e.target.checked }))} />
                      <span>{it.lbl}</span>
                    </label>
                  ))}
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <strong>CURB-65 = {curbTotal} / 5</strong> — {curbTotal >= 3 ? 'PAC grave : Hospitalisation urgente / Réa' : curbTotal === 2 ? 'Hospitalisation courte recommandée' : 'Traitement ambulatoire envisageable'}
                  </div>
                </div>
              )}

              {tool === 'apgar' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score d&apos;Apgar (M1, M5, M10)</div>
                  {[
                    'Fréquence cardiaque (0: absent · 1: <100 · 2: ≥100)',
                    'Respiration (0: absente · 1: irrégulière · 2: cri vigoureux)',
                    'Tonus musculaire (0: hypotonie · 1: flexion faible · 2: quadriflexion)',
                    'Réactivité à la stimulation (0: nulle · 1: grimace · 2: cri/toux)',
                    'Coloration (0: cyanose/pâleur · 1: acrocyanose · 2: rose)',
                  ].map((lbl, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <span>{lbl}</span>
                      <div className="flex gap-1">
                        {[0, 1, 2].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setApgarScores((p) => p.map((x, i) => (i === idx ? v : x)))}
                            className="w-7 h-7 rounded border font-mono font-bold cursor-pointer"
                            style={{
                              borderColor: apgarScores[idx] === v ? theme.accent : theme.border,
                              background: apgarScores[idx] === v ? theme.accentSoft : theme.cardBg,
                              color: apgarScores[idx] === v ? theme.accent : theme.text,
                            }}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <strong>Apgar = {apgarTotal} / 10</strong>
                  </div>
                </div>
              )}

              {tool === 'silverman' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Score de Silverman (Détresse respiratoire néonatale)</div>
                  {[
                    'Balancement thoraco-abdominal (0: synchrone · 1: thorax immobile · 2: respiration paradoxale)',
                    'Tirage intercostal / sous-costal (0: absent · 1: discret · 2: marqué)',
                    'Entonnoir xiphoïdien (0: absent · 1: modéré · 2: intense)',
                    'Battement des ailes du nez (0: absent · 1: modéré · 2: intense)',
                    'Geignement expiratoire (0: absent · 1: au stéthoscope · 2: audible à l’oreille)',
                  ].map((lbl, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
                      <span>{lbl}</span>
                      <div className="flex gap-1">
                        {[0, 1, 2].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setSilvermanScores((p) => p.map((x, i) => (i === idx ? v : x)))}
                            className="w-7 h-7 rounded border font-mono font-bold cursor-pointer"
                            style={{
                              borderColor: silvermanScores[idx] === v ? theme.accent : theme.border,
                              background: silvermanScores[idx] === v ? theme.accentSoft : theme.cardBg,
                              color: silvermanScores[idx] === v ? theme.accent : theme.text,
                            }}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: silvermanTotal >= 4 ? '#ef4444' : theme.accent }}>
                    <strong>Silverman = {silvermanTotal} / 10</strong> — {silvermanTotal >= 4 ? 'Détresse respiratoire sévère (≥ 4)' : silvermanTotal === 0 ? 'Normal' : 'Détresse modérée'}
                  </div>
                </div>
              )}

              {tool === 'ecg' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Interpréteur ECG (FC, QTc Bazett/Fridericia &amp; Axe QRS)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">Grands carreaux entre 2 R (300 / N)</label>
                      <input
                        type="number"
                        step="0.2"
                        value={ecgRrBoxes}
                        onChange={(e) => setEcgRrBoxes(Math.max(0.5, Number(e.target.value) || 0.5))}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Ou FC directe (/min)</label>
                      <input
                        type="number"
                        value={ecgBpmCustom}
                        placeholder={`${Math.round(300 / Math.max(0.5, ecgRrBoxes))}`}
                        onChange={(e) => setEcgBpmCustom(e.target.value)}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">QT mesuré (ms)</label>
                      <input
                        type="number"
                        step="10"
                        value={ecgQtMs}
                        onChange={(e) => setEcgQtMs(Math.max(100, Number(e.target.value) || 100))}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">QRS en DI</label>
                      <select
                        value={ecgLeadI}
                        onChange={(e) => setEcgLeadI(e.target.value as 'pos' | 'neg' | 'iso')}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      >
                        <option value="pos">Positif (+)</option>
                        <option value="neg">Négatif (−)</option>
                        <option value="iso">Isoélectrique (±)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">QRS en aVF</label>
                      <select
                        value={ecgLeadAvf}
                        onChange={(e) => setEcgLeadAvf(e.target.value as 'pos' | 'neg' | 'iso')}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      >
                        <option value="pos">Positif (+)</option>
                        <option value="neg">Négatif (−)</option>
                        <option value="iso">Isoélectrique (±)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Sexe (seuil QTc)</label>
                      <select
                        value={ecgSex}
                        onChange={(e) => setEcgSex(e.target.value === 'F' ? 'F' : 'M')}
                        className="w-full p-2 rounded-lg border bg-transparent"
                        style={{ borderColor: theme.border, background: theme.appBg }}
                      >
                        <option value="M">Homme (≤ 450 ms)</option>
                        <option value="F">Femme (≤ 470 ms)</option>
                      </select>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1.5" style={{ background: theme.appBg, borderColor: ecgOut.qtcBazettMs > 500 ? '#ef4444' : theme.accent }}>
                    <div>Fréquence cardiaque : <strong className="font-mono text-sm" style={{ color: theme.accent }}>{ecgOut.bpm} / min</strong> (RR = {ecgOut.rrSec} s)</div>
                    <div>QTc Bazett : <strong className="font-mono" style={{ color: ecgOut.qtcBazettMs > 470 ? '#f59e0b' : theme.heading }}>{ecgOut.qtcBazettMs} ms</strong> · QTc Fridericia : <strong className="font-mono">{ecgOut.qtcFridericiaMs} ms</strong></div>
                    <div>{ecgOut.qtcAlert}</div>
                    <div>Axe QRS : <strong>{ecgOut.axisInterpretation}</strong></div>
                  </div>
                  <div className="p-3 rounded-xl border text-[11px] space-y-1" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
                    <div className="font-bold" style={{ color: theme.heading }}>Grille systématique ECG / Radio thoracique</div>
                    <div>• <strong>ECG</strong> : Identité/Qualité → Rythme (sinusal ?) → Fréquence → Onde P → Espace PR (120–200 ms) → Axe &amp; QRS (&lt;120 ms) → Segment ST / Ondes T → QTc</div>
                    <div>• <strong>Radio thorax</strong> : Qualité (symétrie/inspiration) → Médiastin &amp; Cœur (ICT &lt; 0,5) → Plèvre &amp; Coupoles → Parenchyme → Cadre osseux</div>
                  </div>
                </div>
              )}

              {tool === 'pediatrie' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Calculateur de Posologie Pédiatrique (mg/kg/j)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">Poids (kg)</label>
                      <input type="number" step="0.5" value={pedWeight} onChange={(e) => setPedWeight(Math.max(0.5, Number(e.target.value) || 0.5))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Posologie (mg/kg/j)</label>
                      <input type="number" value={pedMgKgDay} onChange={(e) => setPedMgKgDay(Math.max(0, Number(e.target.value) || 0))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Prises / 24h</label>
                      <input type="number" min={1} max={6} value={pedDoses} onChange={(e) => setPedDoses(Math.max(1, Number(e.target.value) || 1))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Concentration (mg/mL)</label>
                      <input type="number" step="1" value={pedConc} onChange={(e) => setPedConc(Math.max(0.1, Number(e.target.value) || 1))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>Dose totale / 24h : <strong className="font-mono text-sm" style={{ color: theme.accent }}>{pedOut.dailyMg} mg/j</strong> ({pedOut.dailyMl} mL/j)</div>
                    <div>Par prise ({pedDoses}×/j) : <strong className="font-mono text-sm" style={{ color: theme.heading }}>{pedOut.perDoseMg} mg</strong> soit <strong>{pedOut.perDoseMl} mL</strong> par prise</div>
                  </div>
                </div>
              )}

              {tool === 'perfusion' && (
                <div className="space-y-3">
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>Débit de Perfusion (mL/h &amp; gouttes/min) &amp; PSE</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold">Volume poche / seringue (mL)</label>
                      <input type="number" value={perfVol} onChange={(e) => setPerfVol(Math.max(1, Number(e.target.value) || 1))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Durée (heures)</label>
                      <input type="number" step="0.5" value={perfHours} onChange={(e) => setPerfHours(Math.max(0.1, Number(e.target.value) || 1))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold">Tubulure (gouttes/mL)</label>
                      <select value={perfDropFactor} onChange={(e) => setPerfDropFactor(Number(e.target.value))} className="w-full p-2 rounded-lg border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }}>
                        <option value={20}>20 gtt/mL (Perfusion standard)</option>
                        <option value={15}>15 gtt/mL (Transfusion sang)</option>
                        <option value={60}>60 gtt/mL (Micro-gouttes pédia)</option>
                      </select>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border space-y-2" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
                    <div className="font-semibold text-[11px]" style={{ color: theme.heading }}>Option PSE (µg/kg/min — laisser 0 mg si perfusion simple)</div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-0.5 text-[11px]">
                        <span>Ampoule totale (mg)</span>
                        <input type="number" value={perfSyringeMg} onChange={(e) => setPerfSyringeMg(Math.max(0, Number(e.target.value) || 0))} className="w-full p-1.5 rounded border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                      </label>
                      <label className="space-y-0.5 text-[11px]">
                        <span>Cible (µg/kg/min)</span>
                        <input type="number" step="0.05" value={perfMcgKgMin} onChange={(e) => setPerfMcgKgMin(Math.max(0, Number(e.target.value) || 0))} className="w-full p-1.5 rounded border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                      </label>
                      <label className="space-y-0.5 text-[11px]">
                        <span>Poids patient (kg)</span>
                        <input type="number" value={perfWeightKg} onChange={(e) => setPerfWeightKg(Math.max(1, Number(e.target.value) || 1))} className="w-full p-1.5 rounded border bg-transparent" style={{ borderColor: theme.border, background: theme.appBg }} />
                      </label>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl border space-y-1" style={{ background: theme.appBg, borderColor: theme.accent }}>
                    <div>Pompe volumétrique : <strong className="font-mono text-sm" style={{ color: theme.accent }}>{perfOut.mlPerHour} mL/h</strong> · Gravité : <strong className="font-mono text-sm">{perfOut.dropsPerMin} gouttes/min</strong></div>
                    {perfOut.pseMlPerHour !== undefined && (
                      <div>Débit PSE : <strong className="font-mono text-sm" style={{ color: '#10b981' }}>{perfOut.pseMlPerHour} mL/h</strong></div>
                    )}
                  </div>
                </div>
              )}

              {/* Insert Action */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={!activeNoteWritable}
                  onClick={() => emitInsert(buildCurrentScoreMarkdown(), 'Score inséré dans la note ✓')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                  style={{ background: theme.accent }}
                >
                  <Plus className="w-3.5 h-3.5" /> Insérer le résultat dans la note
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'gds' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
            <div className="font-bold text-sm" style={{ color: theme.heading }}>
              Interpréteur des Gaz du Sang Artériels (Règle de Winter &amp; Trou Anionique)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'pH artériel (7,35–7,45)', step: '0.01', val: gdsPh, set: setGdsPh },
                { label: 'PaCO₂ mmHg (35–45)', step: '1', val: gdsPaco2, set: setGdsPaco2 },
                { label: 'HCO₃⁻ mmol/L (22–26)', step: '0.5', val: gdsHco3, set: setGdsHco3 },
                { label: 'Na⁺ mmol/L', step: '1', val: gdsNa, set: setGdsNa },
                { label: 'Cl⁻ mmol/L', step: '1', val: gdsCl, set: setGdsCl },
              ].map((f) => (
                <div key={f.label} className="space-y-1">
                  <label className="font-semibold text-[11px]">{f.label}</label>
                  <input
                    type="number"
                    step={f.step}
                    value={f.val}
                    onChange={(e) => f.set(Number(e.target.value) || 0)}
                    className="w-full p-2 rounded-lg border bg-transparent"
                    style={{ borderColor: theme.border, background: theme.appBg }}
                  />
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.accent }}>
              <div className="text-base font-bold" style={{ color: theme.accent }}>
                {gdsOut.primaryDisorder}
              </div>
              <div>{gdsOut.compensation}</div>
              {gdsOut.anionGap !== undefined && (
                <div>
                  Trou anionique plasmatique : <strong className="font-mono">{gdsOut.anionGap} mmol/L</strong>{' '}
                  ({gdsOut.anionGap > 16 ? 'Élevé > 16 : acidose organique (lactique, cétone, IR, toxique)' : 'Normal : perte digestive/rénale de bicarbonates'})
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!activeNoteWritable}
                onClick={() => emitInsert(`\n${gdsOut.summaryMarkdown}\n`, 'Analyse GDS insérée ✓')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                <Plus className="w-3.5 h-3.5" /> Insérer l&apos;analyse GDS dans la note
              </button>
            </div>
          </div>
        )}

        {tab === 'bio' && (
          <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border flex-1 max-w-sm" style={{ borderColor: theme.border, background: theme.appBg }}>
                <Search className="w-3.5 h-3.5 opacity-60" />
                <input
                  type="text"
                  value={bioSearch}
                  onChange={(e) => setBioSearch(e.target.value)}
                  placeholder="Rechercher : kaliémie, D-dimères, TP, ferritine..."
                  className="bg-transparent outline-none w-full"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {bioPanels.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setBioPanelFilter(p)}
                    className="px-2 py-1 rounded-md border text-[10.5px] font-semibold cursor-pointer"
                    style={{
                      borderColor: bioPanelFilter === p ? theme.accent : theme.border,
                      background: bioPanelFilter === p ? theme.accentSoft : theme.appBg,
                      color: bioPanelFilter === p ? theme.accent : theme.muted,
                    }}
                  >
                    {p === 'ALL' ? 'Tous les bilans' : p}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!activeNoteWritable || filteredBio.length === 0}
                onClick={() => {
                  const tableMd = [
                    `\n### Constantes biologiques (${bioPanelFilter === 'ALL' ? 'Sélection' : bioPanelFilter})\n`,
                    '| Bilan | Paramètre | Norme | Unité | Remarque |',
                    '| --- | --- | --- | --- | --- |',
                    ...filteredBio.map(
                      (r) => `| ${r.panel} | ${r.name} | ${r.normalRange} | ${r.unit} | ${r.note || '—'} |`,
                    ),
                    '',
                  ].join('\n');
                  emitInsert(tableMd, 'Tableau biologique inséré ✓');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                <Plus className="w-3.5 h-3.5" /> Insérer tableau ({filteredBio.length})
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border" style={{ borderColor: theme.border }}>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr style={{ background: theme.sidebarBg }}>
                    <th className="p-2.5 border-b" style={{ borderColor: theme.border }}>Bilan</th>
                    <th className="p-2.5 border-b" style={{ borderColor: theme.border }}>Paramètre</th>
                    <th className="p-2.5 border-b" style={{ borderColor: theme.border }}>Valeurs usuelles</th>
                    <th className="p-2.5 border-b" style={{ borderColor: theme.border }}>Unité</th>
                    <th className="p-2.5 border-b" style={{ borderColor: theme.border }}>Repère clinique</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBio.map((row) => (
                    <tr key={`${row.panel}-${row.name}`} className="border-b hover:bg-white/5" style={{ borderColor: theme.border }}>
                      <td className="p-2 font-semibold" style={{ color: theme.accent }}>{row.panel}</td>
                      <td className="p-2 font-semibold" style={{ color: theme.heading }}>{row.name}</td>
                      <td className="p-2 font-mono">{row.normalRange}</td>
                      <td className="p-2 opacity-80">{row.unit}</td>
                      <td className="p-2 opacity-80">{row.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'dp_builder' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm" style={{ color: theme.heading }}>
                  Générateur visuel de Dossier Progressif (Q1..Qn verrouillées + Discordances)
                </div>
                <div className="text-[11px] opacity-75">
                  Rédigez vignette, questions A–E et justifications sans manipuler la syntaxe Markdown.
                </div>
              </div>
              <button
                type="button"
                disabled={!activeNoteWritable || dpQuestions.length === 0}
                onClick={() => {
                  const md = serializeDossierProgressifBlock({
                    title: dpTitle,
                    vignette: dpVignette,
                    questions: dpQuestions,
                  });
                  emitInsert(`\n${md}\n`, 'Dossier Progressif généré et inséré ✓');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                <Plus className="w-3.5 h-3.5" /> Insérer le DP dans la note
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 p-3.5 rounded-xl border" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="space-y-1">
                <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>Titre du Dossier Progressif</label>
                <input
                  type="text"
                  value={dpTitle}
                  onChange={(e) => setDpTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border bg-transparent outline-none"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-[11px]" style={{ color: theme.heading }}>Énoncé clinique commun (Vignette)</label>
                <textarea
                  rows={2}
                  value={dpVignette}
                  onChange={(e) => setDpVignette(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border bg-transparent outline-none resize-y"
                  style={{ borderColor: theme.border, background: theme.cardBg }}
                />
              </div>
            </div>

            <div className="space-y-3">
              {dpQuestions.map((dq, qi) => (
                <div key={qi} className="p-3.5 rounded-xl border space-y-2.5" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs" style={{ color: theme.accent }}>Question Q{qi + 1}</span>
                    {dpQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDpQuestions((prev) => prev.filter((_, idx) => idx !== qi))}
                        className="text-rose-400 hover:opacity-80 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={dq.question}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDpQuestions((prev) => prev.map((q, idx) => (idx === qi ? { ...q, question: val } : q)));
                    }}
                    placeholder="Intitulé de la question..."
                    className="w-full px-3 py-1.5 rounded-lg border bg-transparent outline-none font-semibold"
                    style={{ borderColor: theme.border, background: theme.cardBg }}
                  />
                  <div className="space-y-1.5">
                    {dq.options.map((opt, oi) => (
                      <div key={oi} className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDpQuestions((prev) =>
                              prev.map((q, idx) =>
                                idx === qi
                                  ? {
                                      ...q,
                                      options: q.options.map((o, oIdx) =>
                                        oIdx === oi ? { ...o, isCorrect: !o.isCorrect } : o,
                                      ),
                                    }
                                  : q,
                              ),
                            )
                          }
                          className="w-16 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer shrink-0"
                          style={
                            opt.isCorrect
                              ? { borderColor: '#10b981', background: 'rgba(16,185,129,0.16)', color: '#10b981' }
                              : { borderColor: theme.border, background: theme.cardBg, color: theme.muted }
                          }
                        >
                          {String.fromCharCode(65 + oi)} {opt.isCorrect ? '✓ Vrai' : '✗ Faux'}
                        </button>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDpQuestions((prev) =>
                              prev.map((q, idx) =>
                                idx === qi
                                  ? { ...q, options: q.options.map((o, oIdx) => (oIdx === oi ? { ...o, text: val } : o)) }
                                  : q,
                              ),
                            );
                          }}
                          placeholder={`Proposition ${String.fromCharCode(65 + oi)}...`}
                          className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border bg-transparent outline-none"
                          style={{ borderColor: theme.border, background: theme.cardBg }}
                        />
                        <input
                          type="text"
                          value={opt.rationale || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDpQuestions((prev) =>
                              prev.map((q, idx) =>
                                idx === qi
                                  ? {
                                      ...q,
                                      options: q.options.map((o, oIdx) =>
                                        oIdx === oi ? { ...o, rationale: val || undefined } : o,
                                      ),
                                    }
                                  : q,
                              ),
                            );
                          }}
                          placeholder="Justification (optionnel)..."
                          className="flex-1 min-w-[150px] px-2.5 py-1 rounded-lg border bg-transparent outline-none text-[11px]"
                          style={{ borderColor: theme.border, background: theme.cardBg }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {dq.options.length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDpQuestions((prev) =>
                            prev.map((q, idx) =>
                              idx === qi ? { ...q, options: [...q.options, { text: '', isCorrect: false }] } : q,
                            ),
                          )
                        }
                        className="px-2 py-0.5 rounded border text-[10.5px] cursor-pointer"
                        style={{ borderColor: theme.border, color: theme.accent }}
                      >
                        + Choix
                      </button>
                    )}
                    <input
                      type="text"
                      value={dq.explanation || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDpQuestions((prev) => prev.map((q, idx) => (idx === qi ? { ...q, explanation: val } : q)));
                      }}
                      placeholder="Explication globale de cette question..."
                      className="flex-1 px-2.5 py-1 rounded-lg border bg-transparent outline-none text-[11px]"
                      style={{ borderColor: theme.border, background: theme.cardBg }}
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDpQuestions((prev) => [
                    ...prev,
                    {
                      question: '',
                      options: [
                        { text: '', isCorrect: true },
                        { text: '', isCorrect: false },
                        { text: '', isCorrect: false },
                        { text: '', isCorrect: false },
                        { text: '', isCorrect: false },
                      ],
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer"
                style={{ borderColor: theme.accent, color: theme.accent, background: theme.appBg }}
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter une question Q{dpQuestions.length + 1}
              </button>
            </div>
          </div>
        )}

        {tab === 'imagerie' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-6">
            {/* 1. Comparateur Normal vs Pathologique */}
            <div className="p-4 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm" style={{ color: theme.heading }}>
                    Comparateur « Normal vs Pathologique » (Curseur / Côte à côte)
                  </div>
                  <div className="text-[11px] opacity-75">
                    Importez 2 clichés ou coupes pour générer un bloc interactif <code className="font-mono">```compare</code> dans votre note.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!activeNoteWritable || !cmpLeftImg || !cmpRightImg}
                  onClick={() =>
                    emitInsert(
                      `\n${serializeImageCompareBlock({
                        title: cmpTitle,
                        leftLabel: cmpLeftLabel,
                        rightLabel: cmpRightLabel,
                        leftImage: cmpLeftImg,
                        rightImage: cmpRightImg,
                        caption: cmpCaption,
                      })}\n`,
                      'Comparateur inséré ✓',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40"
                  style={{ background: theme.accent }}
                >
                  <Plus className="w-3.5 h-3.5" /> Insérer dans la note
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" value={cmpTitle} onChange={(e) => setCmpTitle(e.target.value)} placeholder="Titre" className="px-2.5 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
                <input type="text" value={cmpLeftLabel} onChange={(e) => setCmpLeftLabel(e.target.value)} placeholder="Étiquette gauche" className="px-2.5 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
                <input type="text" value={cmpRightLabel} onChange={(e) => setCmpRightLabel(e.target.value)} placeholder="Étiquette droite" className="px-2.5 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="p-3 rounded-lg border border-dashed flex items-center justify-between cursor-pointer hover:opacity-85" style={{ borderColor: theme.border, background: theme.cardBg }}>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold">
                    <Upload className="w-4 h-4" style={{ color: '#10b981' }} /> {cmpLeftImg ? `Image « ${cmpLeftLabel} » chargée ✓` : `Importer image ${cmpLeftLabel}`}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) readFileAsDataUrl(f, setCmpLeftImg); }} />
                </label>
                <label className="p-3 rounded-lg border border-dashed flex items-center justify-between cursor-pointer hover:opacity-85" style={{ borderColor: theme.border, background: theme.cardBg }}>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold">
                    <Upload className="w-4 h-4" style={{ color: '#ef4444' }} /> {cmpRightImg ? `Image « ${cmpRightLabel} » chargée ✓` : `Importer image ${cmpRightLabel}`}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) readFileAsDataUrl(f, setCmpRightImg); }} />
                </label>
              </div>
              <input type="text" value={cmpCaption} onChange={(e) => setCmpCaption(e.target.value)} placeholder="Légende / points clés sémiologiques (optionnel)" className="w-full px-2.5 py-1.5 rounded border bg-transparent" style={{ borderColor: theme.border }} />
            </div>

            {/* 2. Outil de mesure sur Radio (ICT) & ECG (RR / QTc) */}
            <div className="p-4 rounded-xl border space-y-3" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-sm flex items-center gap-1.5" style={{ color: theme.heading }}>
                    <Ruler className="w-4 h-4" style={{ color: theme.accent }} />
                    Mesure sur Radio Thorax (ICT) ou Tracé ECG
                  </div>
                  <div className="text-[11px] opacity-75">
                    {measMode === 'ict'
                      ? 'Cliquez 3 segments (2 clics chacun) : ① Bord droit cœur (A), ② Bord gauche cœur (B), ③ Largeur thoracique interne (C).'
                      : 'Cliquez 2 ou 3 segments : ① Étalon 5 grands carreaux (= 1,00 s), ② Intervalle RR, ③ Intervalle QT (optionnel).'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setMeasMode('ict'); setMeasSegments([]); setMeasStartPt(null); }}
                    className="px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer"
                    style={{ background: measMode === 'ict' ? theme.accentSoft : theme.cardBg, borderColor: measMode === 'ict' ? theme.accent : theme.border, color: measMode === 'ict' ? theme.accent : theme.text }}
                  >
                    Index Cardiothoracique (ICT)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMeasMode('ecg'); setMeasSegments([]); setMeasStartPt(null); }}
                    className="px-2.5 py-1 rounded border text-[11px] font-bold cursor-pointer"
                    style={{ background: measMode === 'ecg' ? theme.accentSoft : theme.cardBg, borderColor: measMode === 'ecg' ? theme.accent : theme.border, color: measMode === 'ecg' ? theme.accent : theme.text }}
                  >
                    Règle ECG (RR / QTc)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMeasSegments([]); setMeasStartPt(null); }}
                    className="px-2.5 py-1 rounded border text-[11px] cursor-pointer"
                    style={{ borderColor: theme.border }}
                  >
                    Effacer ({measSegments.length}/3)
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer font-semibold" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <Upload className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                Importer une Radio ou un ECG à mesurer
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readFileAsDataUrl(f, (u) => {
                        setMeasImgSrc(u);
                        setMeasSegments([]);
                        setMeasStartPt(null);
                      });
                    }
                  }}
                />
              </label>

              {measImgSrc && (
                <div
                  className="relative inline-block max-w-full rounded-lg overflow-hidden border cursor-crosshair select-none"
                  style={{ borderColor: theme.border }}
                  onClick={(e) => {
                    if (measSegments.length >= 3) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    if (!measStartPt) {
                      setMeasStartPt({ x, y });
                    } else {
                      setMeasSegments((prev) => [...prev, { x1: measStartPt.x, y1: measStartPt.y, x2: x, y2: y }]);
                      setMeasStartPt(null);
                    }
                  }}
                >
                  <img src={measImgSrc} alt="Imagerie médicale" className="max-h-72 object-contain block pointer-events-none" />
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                    {measSegments.map((seg, i) => {
                      const colors = ['#10b981', '#3b82f6', '#f59e0b'];
                      const labels = measMode === 'ict' ? ['A', 'B', 'C'] : ['1s', 'RR', 'QT'];
                      return (
                        <g key={i}>
                          <line x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2} stroke={colors[i % 3]} strokeWidth="0.9" />
                          <circle cx={seg.x1} cy={seg.y1} r="1.2" fill={colors[i % 3]} />
                          <circle cx={seg.x2} cy={seg.y2} r="1.2" fill={colors[i % 3]} />
                          <text x={(seg.x1 + seg.x2) / 2} y={(seg.y1 + seg.y2) / 2 - 1.5} fontSize="3.5" fill={colors[i % 3]} fontWeight="bold">
                            {labels[i]}
                          </text>
                        </g>
                      );
                    })}
                    {measStartPt && <circle cx={measStartPt.x} cy={measStartPt.y} r="1.4" fill="#ef4444" />}
                  </svg>
                </div>
              )}

              {measAnalysis && (
                <div className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2" style={{ background: theme.cardBg, borderColor: theme.accent }}>
                  <div className="font-semibold">
                    {measAnalysis.kind === 'ict' ? (
                      <>Index Cardiothoracique mesuré : <strong style={{ color: theme.accent }}>{measAnalysis.interpretation}</strong></>
                    ) : (
                      <>
                        FC = <strong style={{ color: theme.accent }}>{measAnalysis.bpm} bpm</strong> · RR = <strong>{measAnalysis.rrSec} s</strong>
                        {measAnalysis.qtMs > 0 && ` · QT = ${measAnalysis.qtMs} ms · QTc Bazett = ${measAnalysis.qtcBazett} ms`}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!activeNoteWritable}
                    onClick={() => {
                      const md =
                        measAnalysis.kind === 'ict'
                          ? `\n> **Mesure Radio Thorax** : **${measAnalysis.interpretation}**\n`
                          : `\n> **Mesure sur tracé ECG** : FC = **${measAnalysis.bpm} /min**, RR = ${measAnalysis.rrSec} s${measAnalysis.qtMs > 0 ? `, QT = ${measAnalysis.qtMs} ms, **QTc Bazett = ${measAnalysis.qtcBazett} ms**` : ''}\n`;
                      emitInsert(md, 'Mesure insérée ✓');
                    }}
                    className="px-3 py-1 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40"
                    style={{ background: theme.accent }}
                  >
                    Insérer la mesure
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
                <Layers className="w-4 h-4" style={{ color: theme.accent }} />
                Image Occlusion (Anatomie / Histologie)
              </div>
              <p className="opacity-80">
                Importez une planche anatomique ou capturez directement un schéma depuis votre polycopié PDF, tracez les caches numérotés et révisez chaque zone en SM-2.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOcclusion();
                }}
                className="px-3.5 py-2 rounded-lg text-white font-semibold cursor-pointer"
                style={{ background: theme.accent }}
              >
                Ouvrir l&apos;éditeur Image Occlusion
              </button>
            </div>

            <div className="p-4 rounded-xl border space-y-2" style={{ background: theme.appBg, borderColor: theme.border }}>
              <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
                <FileText className="w-4 h-4" style={{ color: theme.accent }} />
                Dossier Progressif (Questions verrouillées)
              </div>
              <p className="opacity-80">
                Insérez un cas clinique progressif complet : vignette commune, questions A–E verrouillées tour à tour et correction automatique par discordances.
              </p>
              <button
                type="button"
                disabled={!activeNoteWritable}
                onClick={() => {
                  emitInsert(
                    `\n\`\`\`dp\ntitle=DP : Cas clinique\nvignette=Patient de 62 ans aux antécédents d'HTA consultant aux urgences pour...\n\n[Q1]\nQuestion: Quels éléments sémiologiques recherchez-vous en priorité ?\n- [x] Proposition A :: Justification clinique\n- [ ] Proposition B :: Élément non pertinent\n- [x] Proposition C :: Argument sémiologique majeur\n- [ ] Proposition D :: Piège classique\n- [ ] Proposition E :: Examen invasif prématuré\nExplication: Synthèse de la Q1.\n\`\`\`\n`,
                    'Dossier Progressif inséré ✓',
                  );
                }}
                className="px-3.5 py-2 rounded-lg text-white font-semibold cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                Insérer un bloc Dossier Progressif
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Film,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shapes,
  Shuffle,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Trash2,
} from 'lucide-react';
import {
  downloadTextFile,
  serializeSvgElement,
  traceKnapsackCallStack,
} from '../algorithms/algoDebugEngine';
import {
  computeConvexHull,
  KnapsackItem,
  Point2D,
  runKmpSearch,
  runLevenshtein,
  runRabinKarp,
  solveKnapsack01,
  solveLcs,
} from '../algorithms/algoStringsDpGeomEngine';
import { drawStringsDpGeomVideoFrame } from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

type PanelSection = 'strings' | 'dp' | 'geometry';

const DEFAULT_POINTS: Point2D[] = [
  { id: 'P1', x: 110, y: 210 },
  { id: 'P2', x: 185, y: 80 },
  { id: 'P3', x: 245, y: 180 },
  { id: 'P4', x: 320, y: 270 },
  { id: 'P5', x: 370, y: 120 },
  { id: 'P6', x: 430, y: 195 },
  { id: 'P7', x: 520, y: 65 },
  { id: 'P8', x: 560, y: 245 },
  { id: 'P9', x: 645, y: 150 },
  { id: 'P10', x: 290, y: 150 },
  { id: 'P11', x: 465, y: 155 },
];

export const StringsDpGeomTab: React.FC = () => {
  const [section, setSection] = useState<PanelSection>('strings');
  const [knapCallIdx, setKnapCallIdx] = useState<number>(0);

  // ── 1. STRINGS (KMP, Rabin-Karp, Levenshtein) ──────────────────────────────
  const [strAlgo, setStrAlgo] = useState<'kmp' | 'rabin_karp' | 'levenshtein'>('kmp');
  const [strText, setStrText] = useState<string>('ABABDABACDABABCABAB');
  const [strPattern, setStrPattern] = useState<string>('ABABCABAB');
  const [strStepIdx, setStrStepIdx] = useState<number>(0);
  const [strPlaying, setStrPlaying] = useState<boolean>(false);

  const [levA, setLevA] = useState<string>('ALGORITHME');
  const [levB, setLevB] = useState<string>('LOGARITHME');

  const kmpRes = useMemo(() => runKmpSearch(strText, strPattern), [strText, strPattern]);
  const rkRes = useMemo(() => runRabinKarp(strText, strPattern, 101, 256), [strText, strPattern]);
  const levRes = useMemo(() => runLevenshtein(levA.slice(0, 16), levB.slice(0, 16)), [levA, levB]);

  const maxStrStep = Math.max(
    0,
    (strAlgo === 'kmp' ? kmpRes.steps.length : rkRes.steps.length) - 1,
  );
  const safeStrStep = Math.min(strStepIdx, maxStrStep);

  useEffect(() => {
    if (strPlaying && section === 'strings' && strAlgo !== 'levenshtein' && safeStrStep >= maxStrStep) {
      setStrPlaying(false);
    }
  }, [strPlaying, safeStrStep, maxStrStep, section, strAlgo]);

  useEffect(() => {
    if (!strPlaying || section !== 'strings' || strAlgo === 'levenshtein' || maxStrStep <= 0) return;
    const id = window.setInterval(() => {
      setStrStepIdx((c) => Math.min(maxStrStep, c + 1));
    }, 350);
    return () => window.clearInterval(id);
  }, [strPlaying, maxStrStep, section, strAlgo]);

  const levPathSet = useMemo(
    () => new Set(levRes.pathCells.map(([r, c]) => `${r},${c}`)),
    [levRes.pathCells],
  );

  // ── 2. DYNAMIC PROGRAMMING (Knapsack 0/1 & LCS) ────────────────────────────
  const [dpMode, setDpMode] = useState<'knapsack' | 'lcs'>('knapsack');
  const [knapCap, setKnapCap] = useState<number>(10);
  const [knapItems, setKnapItems] = useState<KnapsackItem[]>([
    { id: 'i1', name: 'Caméra', weight: 4, value: 10 },
    { id: 'i2', name: 'Batterie', weight: 3, value: 7 },
    { id: 'i3', name: 'SSD NVMe', weight: 2, value: 6 },
    { id: 'i4', name: 'Station', weight: 5, value: 12 },
    { id: 'i5', name: 'Routeur', weight: 3, value: 8 },
  ]);
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemW, setNewItemW] = useState<number>(2);
  const [newItemV, setNewItemV] = useState<number>(5);

  const [lcsA, setLcsA] = useState<string>('AGGTAB');
  const [lcsB, setLcsB] = useState<string>('GXTXAYB');

  const knapRes = useMemo(() => solveKnapsack01(knapItems, knapCap), [knapItems, knapCap]);
  const knapPathSet = useMemo(
    () => new Set(knapRes.pathCells.map(([r, c]) => `${r},${c}`)),
    [knapRes.pathCells],
  );

  const lcsRes = useMemo(() => solveLcs(lcsA.slice(0, 16), lcsB.slice(0, 16)), [lcsA, lcsB]);
  const lcsPathSet = useMemo(
    () => new Set(lcsRes.pathCells.map(([r, c]) => `${r},${c}`)),
    [lcsRes.pathCells],
  );

  // ── 3. 2D COMPUTATIONAL GEOMETRY (Convex Hull — Graham & Jarvis) ───────────
  const [points, setPoints] = useState<Point2D[]>(DEFAULT_POINTS);
  const [hullAlgo, setHullAlgo] = useState<'graham' | 'jarvis'>('graham');
  const [hullStepIdx, setHullStepIdx] = useState<number>(999);
  const [hullPlaying, setHullPlaying] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const geomSvgRef = useRef<SVGSVGElement | null>(null);

  const hullRes = useMemo(() => computeConvexHull(points, hullAlgo), [points, hullAlgo]);
  const maxHullStep = Math.max(0, hullRes.steps.length - 1);
  const safeHullStep = Math.min(hullStepIdx, maxHullStep);
  const curHullStep = hullRes.steps[safeHullStep];

  useEffect(() => {
    if (hullPlaying && section === 'geometry' && safeHullStep >= maxHullStep) {
      setHullPlaying(false);
    }
  }, [hullPlaying, safeHullStep, maxHullStep, section]);

  useEffect(() => {
    if (!hullPlaying || section !== 'geometry' || maxHullStep <= 0) return;
    const id = window.setInterval(() => {
      setHullStepIdx((c) => Math.min(maxHullStep, c + 1));
    }, 450);
    return () => window.clearInterval(id);
  }, [hullPlaying, maxHullStep, section]);

  const handleGeomClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = geomSvgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    let x = 360;
    let y = 160;
    if (ctm) {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      x = Math.max(24, Math.min(736, Math.round(pt.x)));
      y = Math.max(24, Math.min(316, Math.round(pt.y)));
    }
    setPoints((prev) => [...prev, { id: `P${prev.length + 1}`, x, y }]);
    setHullStepIdx(999);
  };

  const genRandomCloud = () => {
    const pts: Point2D[] = Array.from({ length: 14 }, (_, i) => ({
      id: `P${i + 1}`,
      x: Math.round(70 + Math.random() * 620),
      y: Math.round(45 + Math.random() * 250),
    }));
    setPoints(pts);
    setHullStepIdx(0);
    setHullPlaying(true);
  };

  const videoConfig = useMemo(() => {
    if (section === 'strings') {
      if (strAlgo === 'kmp') {
        return {
          prefix: 'string_kmp',
          title: 'Recherche KMP (Knuth-Morris-Pratt)',
          subtitle: `Texte ${strText.length} car. · Motif "${strPattern}" · ${kmpRes.matches.length} occurrence(s)`,
          totalSteps: Math.max(1, kmpRes.steps.length),
          outroSummary: [
            `Occurrences : ${kmpRes.matches.length > 0 ? `trouvé à [${kmpRes.matches.join(', ')}]` : 'aucune occurrence'}`,
            `Efficacité : ${kmpRes.comparisons} comparaisons sans jamais reculer dans le texte`,
            'Complexité : Temps linéaire garanti O(n + m) grâce à la table LPS π',
            'Usage clé : Éditeurs de texte, moteurs de recherche & bio-informatique (ADN)',
          ],
        };
      }
      if (strAlgo === 'rabin_karp') {
        return {
          prefix: 'string_rabin_karp',
          title: 'Rabin-Karp (Empreinte Glissante)',
          subtitle: `Motif "${strPattern}" · mod ${rkRes.mod} · ${rkRes.matches.length} match(es)`,
          totalSteps: Math.max(1, rkRes.steps.length),
          outroSummary: [
            `Matches trouvés : ${rkRes.matches.length > 0 ? `indices [${rkRes.matches.join(', ')}]` : 'aucune correspondance'}`,
            `Empreinte glissante : hash = ${rkRes.patternHash} (mod ${rkRes.mod}) · ${rkRes.spuriousHits} faux positif(s)`,
            'Complexité : O(n + m) en moyenne par mise à jour du hash en O(1)',
            'Usage clé : Détection de plagiat & recherche simultanée de multiples motifs',
          ],
        };
      }
      const total = Math.min(90, Math.max(10, levRes.matrix.length * (levRes.matrix[0]?.length ?? 1) + levRes.pathCells.length));
      return {
        prefix: 'dp_levenshtein',
        title: `Distance de Levenshtein (${levRes.a} → ${levRes.b})`,
        subtitle: `Distance minimale d'édition = ${levRes.distance}`,
        totalSteps: total,
        outroSummary: [
          `Distance d’édition : ${levRes.distance} opération(s) minimale(s) (ins./suppr./subst.)`,
          `Transformation : "${levRes.a}" → "${levRes.b}"`,
          'Complexité : Programmation dynamique en O(m · n)',
          'Usage clé : Correcteurs orthographiques, recherche floue & alignement ADN',
        ],
      };
    }
    if (section === 'dp') {
      if (dpMode === 'knapsack') {
        const total = Math.min(90, Math.max(10, knapRes.matrix.length * (knapRes.matrix[0]?.length ?? 1) + knapRes.pathCells.length));
        const picked =
          knapItems
            .filter((it) => knapRes.selectedIds.includes(it.id))
            .map((it) => it.name)
            .join(', ') || 'Aucun';
        return {
          prefix: 'dp_knapsack',
          title: `Sac à Dos 0/1 (Capacité W = ${knapRes.capacity})`,
          subtitle: `Valeur optimale = ${knapRes.maxValue} · Poids utilisé = ${knapRes.totalWeightUsed}/${knapRes.capacity}`,
          totalSteps: total,
          outroSummary: [
            `Valeur maximale : ${knapRes.maxValue} pour ${knapRes.totalWeightUsed}/${knapRes.capacity} de capacité`,
            `Objets retenus : ${picked}`,
            'Complexité : Table DP exacte en O(n · W)',
            'Usage clé : Allocation de budget, chargement logistique & portefeuilles',
          ],
        };
      }
      const total = Math.min(90, Math.max(10, lcsRes.matrix.length * (lcsRes.matrix[0]?.length ?? 1) + lcsRes.pathCells.length));
      return {
        prefix: 'dp_lcs',
        title: `LCS (${lcsRes.a} vs ${lcsRes.b})`,
        subtitle: `Plus longue sous-séquence : "${lcsRes.lcsString}" (longueur ${lcsRes.length})`,
        totalSteps: total,
        outroSummary: [
          `Sous-séquence optimale : "${lcsRes.lcsString || '∅'}" (longueur ${lcsRes.length})`,
          `Séquences comparées : "${lcsRes.a}" vs "${lcsRes.b}"`,
          'Complexité : Programmation dynamique O(m · n)',
          'Usage clé : Outil git diff, comparaison de fichiers & génomique',
        ],
      };
    }
    return {
      prefix: `hull_${hullAlgo}`,
      title: hullAlgo === 'graham' ? 'Enveloppe Convexe — Graham Scan' : 'Enveloppe Convexe — Jarvis March',
      subtitle: `${points.length} points · ${hullRes.hull.length} sommets · Périmètre ${hullRes.perimeter}`,
      totalSteps: Math.max(1, hullRes.steps.length),
      outroSummary: [
        `Enveloppe finale : ${hullRes.hull.length} sommets frontières sur ${points.length} points`,
        `Géométrie : Périmètre ${hullRes.perimeter} · Aire ${hullRes.area}`,
        `Complexité : ${hullAlgo === 'graham' ? 'Graham Scan O(n log n) par tri polaire' : 'Jarvis March O(n · h) par enveloppement'}`,
        'Usage clé : Détection de collisions 2D/3D, SIG & vision par ordinateur',
      ],
    };
  }, [section, strAlgo, strText, strPattern, kmpRes, rkRes, levRes, dpMode, knapItems, knapRes, lcsRes, hullAlgo, points.length, hullRes]);

  const renderStringsDpGeomVideo = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      idx: number,
      subProgress: number,
      _finaleRatio: number,
      palette: VideoPalette,
      options: BaseVideoExportOptions,
    ) => {
      if (section === 'strings') {
        if (strAlgo === 'kmp') {
          drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
            kind: 'kmp',
            result: kmpRes,
            stepIdx: idx,
            totalSteps: Math.max(1, kmpRes.steps.length),
            subProgress,
            options,
          });
          return;
        }
        if (strAlgo === 'rabin_karp') {
          drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
            kind: 'rabin_karp',
            result: rkRes,
            stepIdx: idx,
            totalSteps: Math.max(1, rkRes.steps.length),
            subProgress,
            options,
          });
          return;
        }
        drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
          kind: 'dp_matrix',
          rowLabels: ['∅', ...levRes.a.split('')],
          colLabels: ['∅', ...levRes.b.split('')],
          matrix: levRes.matrix,
          pathCells: levRes.pathCells,
          summaryLine: `Distance d'édition "${levRes.a}" → "${levRes.b}" = ${levRes.distance}`,
          stepIdx: idx,
          totalSteps: videoConfig.totalSteps,
          subProgress,
          options,
        });
        return;
      }
      if (section === 'dp') {
        if (dpMode === 'knapsack') {
          drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
            kind: 'dp_matrix',
            rowLabels: ['∅', ...knapItems.map((it) => it.name.slice(0, 6))],
            colLabels: Array.from({ length: knapRes.capacity + 1 }, (_, w) => `w${w}`),
            matrix: knapRes.matrix,
            pathCells: knapRes.pathCells,
            summaryLine: `Sac à dos 0/1 : valeur max = ${knapRes.maxValue} · poids ${knapRes.totalWeightUsed}/${knapRes.capacity}`,
            stepIdx: idx,
            totalSteps: videoConfig.totalSteps,
            subProgress,
            options,
          });
          return;
        }
        drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
          kind: 'dp_matrix',
          rowLabels: ['∅', ...lcsRes.a.split('')],
          colLabels: ['∅', ...lcsRes.b.split('')],
          matrix: lcsRes.matrix,
          arrows: lcsRes.arrows,
          pathCells: lcsRes.pathCells,
          summaryLine: `LCS = "${lcsRes.lcsString}" (longueur ${lcsRes.length})`,
          stepIdx: idx,
          totalSteps: videoConfig.totalSteps,
          subProgress,
          options,
        });
        return;
      }
      drawStringsDpGeomVideoFrame(ctx, width, height, palette, {
        kind: 'hull',
        points,
        result: hullRes,
        stepIdx: idx,
        totalSteps: Math.max(1, hullRes.steps.length),
        subProgress,
        options,
      });
    },
    [section, strAlgo, kmpRes, rkRes, levRes, dpMode, knapItems, knapRes, lcsRes, points, hullRes, videoConfig.totalSteps],
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Section switcher */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shapes className="w-4 h-4 text-[#e5484d]" />
          <span className="font-bold text-white">
            Chaînes (KMP / Rabin-Karp / Levenshtein), Programmation Dynamique &amp; Géométrie 2D
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['strings', '1 · Chaînes & Motifs', FileText],
              ['dp', '2 · Programmation Dynamique (DP)', Layers],
              ['geometry', '3 · Enveloppe Convexe 2D', Shapes],
            ] as const
          ).map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                section === id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setStrPlaying(false);
              setHullPlaying(false);
              setVideoModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
            title="Exporter Chaînes, DP ou Enveloppe Convexe en vidéo HD / 2K / 4K"
          >
            <Film className="w-3.5 h-3.5" />
            Studio Vidéo
          </button>
        </div>
      </div>

      {/* ══════════════════ 1. STRINGS (KMP, RABIN-KARP, LEVENSHTEIN) ══════════════════ */}
      {section === 'strings' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['kmp', 'KMP (Table π & Sauts)'],
                ['rabin_karp', 'Rabin-Karp (Hash glissant)'],
                ['levenshtein', 'Distance de Levenshtein (DP)'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStrAlgo(id);
                  setStrStepIdx(0);
                  setStrPlaying(false);
                }}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  strAlgo === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {strAlgo !== 'levenshtein' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 font-sans">Texte T :</label>
                  <input
                    type="text"
                    value={strText}
                    onChange={(e) => {
                      setStrText(e.target.value);
                      setStrStepIdx(0);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 font-sans">Motif P :</label>
                  <input
                    type="text"
                    value={strPattern}
                    onChange={(e) => {
                      setStrPattern(e.target.value);
                      setStrStepIdx(0);
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  />
                </div>
              </div>

              {/* KMP Prefix Function Table π */}
              {strAlgo === 'kmp' && kmpRes.lps.length > 0 && (
                <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1.5 font-mono text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans font-bold text-white">
                      Table des préfixes/suffixes π (LPS) du motif « {kmpRes.pattern} »
                    </span>
                    <span className="text-[#ff8a8a] font-bold">
                      {kmpRes.matches.length} occurrence(s) à [{kmpRes.matches.join(', ') || 'aucune'}] · {kmpRes.comparisons} comp.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Array.from(kmpRes.pattern).map((ch, idx) => (
                      <div key={idx} className="w-9 p-1 rounded bg-slate-950 border border-white/10 text-center">
                        <div className="text-[9px] text-slate-500">[{idx}]</div>
                        <div className="text-white font-bold">{ch}</div>
                        <div className="text-[#ff8a8a] font-bold">π={kmpRes.lps[idx]}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Rabin-Karp summary */}
              {strAlgo === 'rabin_karp' && (
                <div className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-300">
                    Hash motif H(P) = <strong className="text-white">{rkRes.patternHash}</strong> (mod {rkRes.mod}, base {rkRes.base})
                  </span>
                  <span className="text-[#ff8a8a] font-bold">
                    {rkRes.matches.length} match(s) [{rkRes.matches.join(', ') || 'aucun'}] · {rkRes.spuriousHits} collision(s) faux positifs
                  </span>
                </div>
              )}

              {/* Visual Character Strip Alignment */}
              <div className="p-3 rounded-lg bg-[#0a0c12] border border-white/10 overflow-x-auto font-mono">
                <div className="flex gap-1">
                  {Array.from(strText).map((ch, idx) => {
                    const kStep = strAlgo === 'kmp' ? kmpRes.steps[safeStrStep] : null;
                    const rStep = strAlgo === 'rabin_karp' ? rkRes.steps[safeStrStep] : null;
                    const inRkWin =
                      rStep !== null && idx >= rStep.windowStart && idx < rStep.windowStart + strPattern.length;
                    const isKmpCur = kStep !== null && kStep.textIdx === idx;
                    const inMatch = (strAlgo === 'kmp' ? kmpRes.matches : rkRes.matches).some(
                      (m) => idx >= m && idx < m + strPattern.length,
                    );
                    return (
                      <div
                        key={idx}
                        className={`w-7 py-1 rounded border text-center shrink-0 ${
                          isKmpCur
                            ? kStep?.matched
                              ? 'bg-[#e5484d] border-white text-white font-bold'
                              : 'bg-[#e5484d]/40 border-[#ff8a8a] text-white font-bold'
                            : inRkWin
                            ? rStep?.verifiedMatch
                              ? 'bg-[#e5484d] border-white text-white font-bold'
                              : 'bg-slate-700 border-[#ff8a8a] text-white'
                            : inMatch
                            ? 'bg-slate-800 border-[#e5484d]/60 text-[#ff8a8a]'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        <div className="text-[8.5px] text-slate-500">{idx}</div>
                        <div className="text-xs">{ch}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Playback bar */}
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => { setStrPlaying(false); setStrStepIdx(0); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipBack className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setStrPlaying(false); setStrStepIdx((x) => Math.max(0, x - 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepBack className="w-3.5 h-3.5" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!strPlaying && safeStrStep >= maxStrStep) setStrStepIdx(0);
                      setStrPlaying((p) => !p);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                  >
                    {strPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {strPlaying ? 'Pause' : 'Lecture'}
                  </button>
                  <button type="button" onClick={() => { setStrPlaying(false); setStrStepIdx((x) => Math.min(maxStrStep, x + 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepForward className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setStrPlaying(false); setStrStepIdx(maxStrStep); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipForward className="w-3.5 h-3.5" /></button>
                  <span className="font-mono text-white font-bold ml-1">Étape {safeStrStep}/{maxStrStep}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-200">
                  {strAlgo === 'kmp'
                    ? kmpRes.steps[safeStrStep]?.action
                    : rkRes.steps[safeStrStep]
                    ? `Fenêtre [${rkRes.steps[safeStrStep].windowStart}] « ${rkRes.steps[safeStrStep].windowText} » · Hash=${rkRes.steps[safeStrStep].windowHash} ${rkRes.steps[safeStrStep].verifiedMatch ? '✓ MATCH' : rkRes.steps[safeStrStep].spuriousHit ? '⚠ COLLISION' : ''}`
                    : ''}
                </div>
              </div>
            </div>
          ) : (
            /* Levenshtein Edit Distance DP Matrix + Backtracking */
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
                <input
                  type="text"
                  value={levA}
                  onChange={(e) => setLevA(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  placeholder="Chaîne source"
                />
                <input
                  type="text"
                  value={levB}
                  onChange={(e) => setLevB(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  placeholder="Chaîne cible"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <button
                type="button"
                onClick={() => {
                  if (!geomSvgRef.current) return;
                  downloadTextFile(
                    `cryptinel_convex_hull_${hullAlgo}.svg`,
                    serializeSvgElement(geomSvgRef.current, `Enveloppe Convexe (${hullAlgo})`),
                    'image/svg+xml;charset=utf-8',
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
                title="Télécharger l'enveloppe convexe au format vectoriel .svg"
              >
                <Download className="w-3.5 h-3.5 text-[#e5484d]" />
                SVG
              </button>
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                  Distance d’édition de Levenshtein = {levRes.distance}
                </span>
                <div className="flex flex-wrap gap-1">
                  {levRes.operations.map((op, i) => (
                    <span
                      key={i}
                      className={`px-1.5 py-0.5 rounded border text-[10px] ${
                        op.op === 'match'
                          ? 'bg-slate-900 border-white/10 text-slate-400'
                          : 'bg-[#e5484d]/20 border-[#e5484d]/50 text-white font-bold'
                      }`}
                    >
                      {op.op === 'match'
                        ? `=${op.fromChar}`
                        : op.op === 'sub'
                        ? `${op.fromChar}→${op.toChar}`
                        : op.op === 'del'
                        ? `−${op.fromChar}`
                        : `+${op.toChar}`}
                    </span>
                  ))}
                </div>
              </div>

              <div className="overflow-auto rounded-lg border border-white/10">
                <table className="w-full text-center font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-2 py-1"></th>
                      <th className="px-2 py-1">∅</th>
                      {Array.from(levRes.b).map((ch, j) => (
                        <th key={j} className="px-2 py-1 text-white">{ch}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {levRes.matrix.map((row, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1 font-bold text-white bg-slate-900/50">
                          {i === 0 ? '∅' : levRes.a[i - 1]}
                        </td>
                        {row.map((val, j) => {
                          const onPath = levPathSet.has(`${i},${j}`);
                          return (
                            <td
                              key={j}
                              className={`px-2 py-1 ${
                                onPath ? 'bg-[#e5484d]/30 text-white font-bold' : 'text-slate-300'
                              }`}
                            >
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ 2. VISUAL DYNAMIC PROGRAMMING (KNAPSACK 0/1 & LCS) ══════════════════ */}
      {section === 'dp' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['knapsack', 'Sac à dos 0/1 (Matrice & Backtracking)'],
                  ['lcs', 'LCS & Alignement de séquences'],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDpMode(m)}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                    dpMode === m ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {dpMode === 'knapsack' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                <label className="inline-flex items-center gap-2 text-slate-300">
                  <span>Capacité max W (1..20) :</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={knapCap}
                    onChange={(e) => setKnapCap(Math.max(1, Math.min(20, Number(e.target.value) || 10)))}
                    className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                  />
                </label>
                <button
                type="button"
                onClick={() => {
                  if (!geomSvgRef.current) return;
                  downloadTextFile(
                    `cryptinel_convex_hull_${hullAlgo}.svg`,
                    serializeSvgElement(geomSvgRef.current, `Enveloppe Convexe (${hullAlgo})`),
                    'image/svg+xml;charset=utf-8',
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
                title="Télécharger l'enveloppe convexe au format vectoriel .svg"
              >
                <Download className="w-3.5 h-3.5 text-[#e5484d]" />
                SVG
              </button>
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                  Valeur optimale = {knapRes.maxValue} · Poids utilisé = {knapRes.totalWeightUsed} / {knapRes.capacity}
                </span>
              </div>

              {/* Items chips + add item */}
              <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                {knapItems.map((it) => {
                  const picked = knapRes.selectedIds.includes(it.id);
                  return (
                    <span
                      key={it.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                        picked
                          ? 'bg-[#e5484d]/20 border-[#e5484d] text-white font-bold'
                          : 'bg-slate-900 border-white/10 text-slate-400'
                      }`}
                    >
                      {it.name} (w={it.weight}, v={it.value}) {picked ? '✓' : ''}
                      <button
                        type="button"
                        onClick={() => setKnapItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="text-slate-500 hover:text-[#e5484d] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Objet"
                  className="w-28 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newItemW}
                  onChange={(e) => setNewItemW(Number(e.target.value) || 1)}
                  className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                  title="Poids"
                />
                <input
                  type="number"
                  min={1}
                  value={newItemV}
                  onChange={(e) => setNewItemV(Number(e.target.value) || 1)}
                  className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                  title="Valeur"
                />
                <button
                  type="button"
                  onClick={() => {
                    setKnapItems((prev) => [
                      ...prev,
                      { id: `it-${Date.now()}`, name: newItemName.trim() || `Obj${prev.length + 1}`, weight: newItemW, value: newItemV },
                    ]);
                    setNewItemName('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Objet
                </button>
              </div>

              {/* Knapsack DP Matrix */}
              <div className="overflow-auto rounded-lg border border-white/10">
                <table className="w-full text-center font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-2 py-1 text-left">Objet \ Cap. w</th>
                      {Array.from({ length: knapRes.capacity + 1 }, (_, w) => (
                        <th key={w} className="px-2 py-1">{w}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {knapRes.matrix.map((row, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1 text-left font-bold text-white bg-slate-900/50 whitespace-nowrap">
                          {i === 0 ? '0 objet' : `${knapItems[i - 1].name} (${knapItems[i - 1].weight}kg/${knapItems[i - 1].value})`}
                        </td>
                        {row.map((val, w) => (
                          <td
                            key={w}
                            className={`px-2 py-1 ${
                              knapPathSet.has(`${i},${w}`)
                                ? 'bg-[#e5484d]/30 text-white font-bold'
                                : 'text-slate-300'
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Recursive DP Call Stack (Memoized 0/1 Knapsack) */}
              {(() => {
                const cs = traceKnapsackCallStack(knapItems, knapCap);
                if (cs.snapshots.length === 0) return null;
                const sIdx = Math.min(cs.snapshots.length - 1, knapCallIdx);
                const snap = cs.snapshots[sIdx];
                return (
                  <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1.5 font-mono text-[10.5px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-sans font-bold text-slate-200 inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#e5484d]" />
                        Pile d’appels récursive DP (Mémoïsation) — {cs.totalCalls} appels · prof. max {cs.maxDepth}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="range"
                          min={0}
                          max={cs.snapshots.length - 1}
                          value={sIdx}
                          onChange={(e) => setKnapCallIdx(Number(e.target.value))}
                          className="w-28 accent-[#e5484d]"
                        />
                        <span className="text-slate-400">
                          Frame {sIdx + 1}/{cs.snapshots.length}
                        </span>
                      </div>
                    </div>
                    <div className="text-slate-300">{snap.eventLabel}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {snap.stack.length === 0 ? (
                        <span className="text-slate-500">Pile vide.</span>
                      ) : (
                        snap.stack.map((fr, idx) => (
                          <div
                            key={fr.id}
                            className={`px-2 py-1 rounded border ${
                              idx === snap.stack.length - 1
                                ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-white font-bold'
                                : 'bg-slate-950 border-white/10 text-slate-300'
                            }`}
                          >
                            <span className="text-slate-500 mr-1">#{fr.depth}</span>
                            {fr.fn}({fr.params})
                            {fr.returnVal && <span className="text-[#ff8a8a] ml-1.5">→ {fr.returnVal}</span>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* LCS & Sequence Alignment */
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
                <input
                  type="text"
                  value={lcsA}
                  onChange={(e) => setLcsA(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  placeholder="Séquence A"
                />
                <input
                  type="text"
                  value={lcsB}
                  onChange={(e) => setLcsB(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
                  placeholder="Séquence B"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] space-y-1">
                <div className="text-[#ff8a8a] font-bold">
                  LCS = « {lcsRes.lcsString || '∅'} » (longueur {lcsRes.length})
                </div>
                <div className="text-slate-300">Alignement A : {lcsRes.alignedA}</div>
                <div className="text-slate-300">Alignement B : {lcsRes.alignedB}</div>
              </div>

              <div className="overflow-auto rounded-lg border border-white/10">
                <table className="w-full text-center font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-2 py-1"></th>
                      <th className="px-2 py-1">∅</th>
                      {Array.from(lcsRes.b).map((ch, j) => (
                        <th key={j} className="px-2 py-1 text-white">{ch}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {lcsRes.matrix.map((row, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1 font-bold text-white bg-slate-900/50">
                          {i === 0 ? '∅' : lcsRes.a[i - 1]}
                        </td>
                        {row.map((val, j) => (
                          <td
                            key={j}
                            className={`px-2 py-1 ${
                              lcsPathSet.has(`${i},${j}`)
                                ? 'bg-[#e5484d]/30 text-white font-bold'
                                : 'text-slate-300'
                            }`}
                          >
                            <span className="text-[9px] text-slate-500 mr-0.5">{lcsRes.arrows[i][j]}</span>
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ 3. 2D COMPUTATIONAL GEOMETRY (CONVEX HULL) ══════════════════ */}
      {section === 'geometry' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['graham', 'Graham Scan O(n log n)'],
                  ['jarvis', 'Jarvis March (Gift Wrapping) O(n·h)'],
                ] as const
              ).map(([a, lbl]) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setHullAlgo(a);
                    setHullStepIdx(0);
                    setHullPlaying(true);
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                    hullAlgo === a ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={genRandomCloud}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Nuage aléatoire
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoints([]);
                  setHullStepIdx(0);
                  setHullPlaying(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Vider
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!geomSvgRef.current) return;
                  downloadTextFile(
                    `cryptinel_convex_hull_${hullAlgo}.svg`,
                    serializeSvgElement(geomSvgRef.current, `Enveloppe Convexe (${hullAlgo})`),
                    'image/svg+xml;charset=utf-8',
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
                title="Télécharger l'enveloppe convexe au format vectoriel .svg"
              >
                <Download className="w-3.5 h-3.5 text-[#e5484d]" />
                SVG
              </button>
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {hullRes.hull.length} sommets · Périm. {hullRes.perimeter} · Aire {hullRes.area}
              </span>
            </div>
          </div>

          <div className="text-[10.5px] font-mono text-slate-500">
            Cliquez n’importe où sur le canevas pour ajouter un point 2D et recalculer l’enveloppe convexe en direct.
          </div>

          <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden select-none">
            <svg
              ref={geomSvgRef}
              viewBox="0 0 760 340"
              onClick={handleGeomClick}
              className="w-full h-[330px] cursor-crosshair"
            >
              {/* Hull polygon / polyline */}
              {curHullStep && curHullStep.hull.length >= 2 && (
                <>
                  {safeHullStep === maxHullStep && curHullStep.hull.length >= 3 ? (
                    <polygon
                      points={curHullStep.hull.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="rgba(229, 72, 77, 0.14)"
                      stroke="#e5484d"
                      strokeWidth={2.5}
                    />
                  ) : (
                    <polyline
                      points={curHullStep.hull.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke="#e5484d"
                      strokeWidth={2.5}
                    />
                  )}
                </>
              )}

              {/* Points */}
              {points.map((p) => {
                const onHull = curHullStep?.hull.some((h) => h.id === p.id);
                const isTest = curHullStep?.testing?.id === p.id;
                const isRej = curHullStep?.rejected?.id === p.id;
                return (
                  <g key={p.id}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isTest || isRej ? 8 : onHull ? 7 : 5}
                      fill={isRej ? '#475569' : isTest ? '#ffffff' : onHull ? '#e5484d' : '#64748b'}
                      stroke={onHull || isTest ? '#ffffff' : '#0f172a'}
                      strokeWidth={1.8}
                    />
                    <text
                      x={p.x + 10}
                      y={p.y + 3}
                      fill={onHull ? '#ffffff' : '#94a3b8'}
                      fontSize={9.5}
                      fontFamily="ui-monospace, monospace"
                    >
                      {p.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Playback bar */}
          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => { setHullPlaying(false); setHullStepIdx(0); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipBack className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => { setHullPlaying(false); setHullStepIdx((x) => Math.max(0, x - 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepBack className="w-3.5 h-3.5" /></button>
              <button
                type="button"
                onClick={() => {
                  if (!hullPlaying && safeHullStep >= maxHullStep) setHullStepIdx(0);
                  setHullPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
              >
                {hullPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {hullPlaying ? 'Pause' : 'Animer'}
              </button>
              <button type="button" onClick={() => { setHullPlaying(false); setHullStepIdx((x) => Math.min(maxHullStep, x + 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepForward className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => { setHullPlaying(false); setHullStepIdx(maxHullStep); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipForward className="w-3.5 h-3.5" /></button>
              <span className="font-mono text-white font-bold ml-1">Étape {safeHullStep}/{maxHullStep}</span>
            </div>
            <div className="font-mono text-[11px] text-slate-200">
              <span className="text-[#ff8a8a] font-bold mr-2">{curHullStep?.action}</span>
              {curHullStep?.detail}
            </div>
          </div>
        </div>
      )}

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={videoConfig.prefix}
        defaultTitle={videoConfig.title}
        defaultSubtitle={videoConfig.subtitle}
        totalSteps={videoConfig.totalSteps}
        outroSummary={videoConfig.outroSummary}
        renderFrame={renderStringsDpGeomVideo}
      />
    </div>
  );
};

export default StringsDpGeomTab;

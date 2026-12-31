import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Compass,
  Download,
  Film,
  GitBranch,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Triangle,
  AlertTriangle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  downloadTextFile,
  serializeSvgElement,
} from '../algorithms/algoDebugEngine';
import {
  computeVoronoiFromDelaunay,
  DEFAULT_SCHEDULE_TASKS,
  MINIMAX_PRESETS,
  Point2D,
  runBeamSearch,
  runClosestPair2D,
  runDelaunayBowyerWatson,
  runMinimaxAlphaBeta,
  runResourceScheduling,
  ScheduleTaskInput,
} from '../algorithms/algoPlanningGeomEngine';
import {
  drawPlanningGeomVideoFrame,
  playGenericStepChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

type SubMode = 'minimax' | 'beam' | 'pert_cpm' | 'closest_pair' | 'delaunay';

const DEFAULT_2D_POINTS: Point2D[] = [
  { id: 'P1', x: 110, y: 120 },
  { id: 'P2', x: 185, y: 275 },
  { id: 'P3', x: 265, y: 80 },
  { id: 'P4', x: 320, y: 195 },
  { id: 'P5', x: 375, y: 295 },
  { id: 'P6', x: 425, y: 110 },
  { id: 'P7', x: 465, y: 155 },
  { id: 'P8', x: 560, y: 265 },
  { id: 'P9', x: 625, y: 95 },
  { id: 'P10', x: 685, y: 215 },
];

export const PlanningGeomTab: React.FC = () => {
  const [mode, setMode] = useState<SubMode>('minimax');

  // 1. Minimax & Alpha-Beta
  const [leaves, setLeaves] = useState<number[]>(() => [...MINIMAX_PRESETS[0].leaves]);
  const [enablePruning, setEnablePruning] = useState<boolean>(true);

  // 2. Beam Search
  const [beamK, setBeamK] = useState<number>(2);

  // 3. PERT / CPM + m Machines
  const [tasks, setTasks] = useState<ScheduleTaskInput[]>(() => DEFAULT_SCHEDULE_TASKS.map((t) => ({ ...t, deps: [...t.deps] })));
  const [machines, setMachines] = useState<number>(2);

  // 4 & 5. Shared 2D Point Cloud for Closest Pair & Delaunay
  const [points, setPoints] = useState<Point2D[]>(() => DEFAULT_2D_POINTS.map((p) => ({ ...p })));
  const [showCircumcircles, setShowCircumcircles] = useState<boolean>(true);
  const [showVoronoi, setShowVoronoi] = useState<boolean>(true);

  // Shared step playback + Live Audio
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(520);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const minimaxRes = useMemo(() => runMinimaxAlphaBeta(leaves, enablePruning), [leaves, enablePruning]);
  const beamRes = useMemo(() => runBeamSearch(beamK), [beamK]);
  const pertRes = useMemo(() => runResourceScheduling(tasks, machines), [tasks, machines]);
  const closestRes = useMemo(() => runClosestPair2D(points), [points]);
  const delaunayRes = useMemo(() => runDelaunayBowyerWatson(points), [points]);
  const voronoiRes = useMemo(() => computeVoronoiFromDelaunay(delaunayRes), [delaunayRes]);

  const totalSteps =
    mode === 'minimax'
      ? minimaxRes.steps.length
      : mode === 'beam'
      ? beamRes.steps.length
      : mode === 'closest_pair'
      ? closestRes.steps.length
      : mode === 'delaunay'
      ? delaunayRes.steps.length
      : 1;

  const maxStep = Math.max(0, totalSteps - 1);
  const safeStep = Math.min(stepIdx, maxStep);

  useEffect(() => {
    if (playing && safeStep >= maxStep) {
      setPlaying(false);
    }
  }, [playing, safeStep, maxStep]);

  useEffect(() => {
    if (!playing || maxStep <= 0) return;
    const id = window.setInterval(() => {
      setStepIdx((c) => Math.min(maxStep, c + 1));
    }, speedMs);
    return () => window.clearInterval(id);
  }, [playing, maxStep, speedMs]);

  useEffect(() => {
    if (!soundEnabled || mode === 'pert_cpm' || totalSteps <= 1) return;
    playGenericStepChime(safeStep, totalSteps, 'classic', speedMs);
  }, [safeStep, soundEnabled, mode, totalSteps, speedMs]);

  useAlgoPlaybackShortcuts({
    onTogglePlay: () => {
      if (mode === 'pert_cpm') return;
      if (safeStep >= maxStep) setStepIdx(0);
      setPlaying((p) => !p);
    },
    onStepBack: () => {
      setPlaying(false);
      setStepIdx((s) => Math.max(0, s - 1));
    },
    onStepForward: () => {
      setPlaying(false);
      setStepIdx((s) => Math.min(maxStep, s + 1));
    },
    onReset: () => {
      setPlaying(false);
      setStepIdx(0);
    },
    enabled: !videoModalOpen,
  });

  const switchMode = (m: SubMode) => {
    setMode(m);
    setPlaying(false);
    setStepIdx(m === 'delaunay' || m === 'closest_pair' ? 9999 : 0);
  };

  const handleCanvasAddPoint = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    if ((e.target as Element).closest('[data-pt-hit="true"]')) return;
    const ctm = svg.getScreenCTM();
    let x = 390;
    let y = 185;
    if (ctm) {
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      x = Math.round(pt.x);
      y = Math.round(pt.y);
    }
    x = Math.max(30, Math.min(750, x));
    y = Math.max(28, Math.min(342, y));
    const nextNum = points.length + 1;
    setPoints((prev) => [...prev, { id: `P${Date.now().toString().slice(-3)}${nextNum}`, x, y }]);
    setPlaying(false);
    setStepIdx(9999);
  };

  const randomizePoints = () => {
    const next: Point2D[] = [];
    for (let i = 0; i < 12; i++) {
      next.push({
        id: `P${i + 1}`,
        x: Math.round(65 + Math.random() * 650),
        y: Math.round(45 + Math.random() * 280),
      });
    }
    setPoints(next);
    setPlaying(false);
    setStepIdx(9999);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const svgText = serializeSvgElement(svgRef.current, `Cryptinel Labo — ${mode}`);
    downloadTextFile(`cryptinel_${mode}.svg`, svgText, 'image/svg+xml;charset=utf-8');
  };

  const videoTotalSteps =
    mode === 'pert_cpm' ? Math.max(1, pertRes.tasks.length) : Math.max(1, totalSteps);

  const renderPlanningVideo = useCallback(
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
      if (mode === 'minimax') {
        drawPlanningGeomVideoFrame(ctx, width, height, palette, {
          kind: 'minimax',
          result: minimaxRes,
          stepIdx: idx,
          totalSteps: Math.max(1, minimaxRes.steps.length),
          subProgress,
          options,
        });
      } else if (mode === 'beam') {
        drawPlanningGeomVideoFrame(ctx, width, height, palette, {
          kind: 'beam',
          result: beamRes,
          stepIdx: idx,
          totalSteps: Math.max(1, beamRes.steps.length),
          subProgress,
          options,
        });
      } else if (mode === 'pert_cpm') {
        drawPlanningGeomVideoFrame(ctx, width, height, palette, {
          kind: 'gantt',
          result: pertRes,
          stepIdx: idx,
          totalSteps: Math.max(1, pertRes.tasks.length),
          subProgress,
          options,
        });
      } else if (mode === 'closest_pair') {
        drawPlanningGeomVideoFrame(ctx, width, height, palette, {
          kind: 'closest_pair',
          result: closestRes,
          stepIdx: idx,
          totalSteps: Math.max(1, closestRes.steps.length),
          subProgress,
          options,
        });
      } else {
        drawPlanningGeomVideoFrame(ctx, width, height, palette, {
          kind: 'delaunay',
          result: delaunayRes,
          voronoi: showVoronoi ? voronoiRes : undefined,
          stepIdx: idx,
          totalSteps: Math.max(1, delaunayRes.steps.length),
          subProgress,
          options,
        });
      }
    },
    [mode, minimaxRes, beamRes, pertRes, closestRes, delaunayRes, showVoronoi, voronoiRes],
  );

  const fmtBound = (v: number | undefined) => {
    if (v === undefined) return '·';
    if (v === Infinity) return '+∞';
    if (v === -Infinity) return '−∞';
    return String(v);
  };

  const curMinimax = minimaxRes.steps[Math.min(safeStep, Math.max(0, minimaxRes.steps.length - 1))];
  const curBeam = beamRes.steps[Math.min(safeStep, Math.max(0, beamRes.steps.length - 1))];
  const curClosest = closestRes.steps[Math.min(safeStep, Math.max(0, closestRes.steps.length - 1))];
  const curDelaunay = delaunayRes.steps[Math.min(safeStep, Math.max(0, delaunayRes.steps.length - 1))];

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Mode Selector */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">IA, Planification &amp; Géométrie 2D Avancée</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['minimax', 'Minimax & Alpha-Bêta', GitBranch],
                ['beam', 'Beam Search (Faisceau k)', Layers],
                ['pert_cpm', 'PERT / CPM & Machines', CalendarClock],
                ['closest_pair', 'Plus Proche Paire 2D', Compass],
                ['delaunay', 'Triangulation Delaunay', Triangle],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchMode(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  mode === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportSvg}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 text-[11px] font-semibold cursor-pointer"
              title="Télécharger la vue vectorielle courante au format .svg"
            >
              <Download className="w-3.5 h-3.5 text-[#e5484d]" />
              Export SVG
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white text-[11px] font-semibold cursor-pointer"
              title="Exporter Minimax, Beam Search, PERT/CPM, Closest Pair ou Delaunay en vidéo HD / 2K / 4K"
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
          </div>
        </div>

        {/* Playback bar for animated modes */}
        {mode !== 'pert_cpm' && totalSteps > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-white/10">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((s) => Math.max(0, s - 1));
                }}
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <StepBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (safeStep >= maxStep) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Animer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((s) => Math.min(maxStep, s + 1));
                }}
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <StepForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(maxStep);
                }}
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <span className="ml-2 font-mono text-[11px] text-slate-400">
                Étape {safeStep + 1} / {totalSteps}
              </span>
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className={`ml-2 inline-flex items-center gap-1 px-2 py-1 rounded border font-mono text-[10.5px] font-semibold cursor-pointer ${
                  soundEnabled ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Son {soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
              <span className="text-slate-400">Vitesse :</span>
              {[
                { ms: 900, lbl: 'Lent' },
                { ms: 520, lbl: 'Normal' },
                { ms: 180, lbl: 'Rapide' },
              ].map((s) => (
                <button
                  key={s.ms}
                  type="button"
                  onClick={() => setSpeedMs(s.ms)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    speedMs === s.ms ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  {s.lbl}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODE 1: MINIMAX + ALPHA-BETA PRUNING                               */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {mode === 'minimax' && curMinimax && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {MINIMAX_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setLeaves([...p.leaves]);
                      setStepIdx(0);
                      setPlaying(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-[11px] cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEnablePruning((v) => !v);
                    setStepIdx(0);
                    setPlaying(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                    enablePruning
                      ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                      : 'bg-slate-900 border-white/15 text-slate-300'
                  }`}
                >
                  Élagage α-β : {enablePruning ? 'ACTIVÉ' : 'DÉSACTIVÉ (Minimax pur)'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-white font-bold">
                  Score optimal = {minimaxRes.optimalValue}
                </span>
                <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                  Évalués : {minimaxRes.nodesVisitedAlphaBeta} / {minimaxRes.nodesVisitedPureMinimax} ({minimaxRes.prunedCount} élagués)
                </span>
              </div>
            </div>

            {/* Editable leaf scores */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400">Valeurs des 8 feuilles :</span>
              {leaves.map((val, idx) => (
                <label key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-white/10">
                  <span className="text-slate-500">F{idx + 1}</span>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) => {
                      const next = [...leaves];
                      next[idx] = Number(e.target.value) || 0;
                      setLeaves(next);
                      setStepIdx(0);
                    }}
                    className="w-12 bg-slate-950 border border-white/15 rounded px-1 text-white text-center"
                  />
                </label>
              ))}
            </div>

            {/* Interactive SVG Game Tree */}
            <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden">
              <svg ref={svgRef} viewBox="0 0 780 370" className="w-full h-[370px]">
                {/* Depth level labels */}
                {[
                  { y: 42, lbl: 'MAX (0)' },
                  { y: 128, lbl: 'MIN (1)' },
                  { y: 222, lbl: 'MAX (2)' },
                  { y: 320, lbl: 'Feuilles' },
                ].map((lv) => (
                  <text key={lv.lbl} x={14} y={lv.y + 4} fill="#475569" fontSize="10" fontFamily="monospace">
                    {lv.lbl}
                  </text>
                ))}

                {/* Edges */}
                {minimaxRes.edges.map((ed) => {
                  const u = minimaxRes.nodes.find((n) => n.id === ed.from)!;
                  const v = minimaxRes.nodes.find((n) => n.id === ed.to)!;
                  const isPruned = curMinimax.prunedEdgeIds.includes(ed.id);
                  const isFinalStep = safeStep === maxStep;
                  const isPV =
                    isFinalStep &&
                    minimaxRes.principalVariation.includes(ed.from) &&
                    minimaxRes.principalVariation.includes(ed.to);
                  const mx = (u.x + v.x) / 2;
                  const my = (u.y + v.y) / 2;

                  return (
                    <g key={ed.id}>
                      <line
                        x1={u.x}
                        y1={u.y}
                        x2={v.x}
                        y2={v.y}
                        stroke={isPruned ? '#e5484d' : isPV ? '#e5484d' : '#334155'}
                        strokeWidth={isPV ? 3 : isPruned ? 1.8 : 1.5}
                        strokeDasharray={isPruned ? '5 4' : undefined}
                        opacity={isPruned ? 0.65 : 1}
                      />
                      {isPruned && (
                        <g>
                          <circle cx={mx} cy={my} r={8} fill="#0a0c12" stroke="#e5484d" strokeWidth={1.2} />
                          <text x={mx} y={my + 3.5} textAnchor="middle" fill="#ff8a8a" fontSize="10" fontWeight="700">
                            ×
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {minimaxRes.nodes.map((n) => {
                  const isActive = curMinimax.activeNodeId === n.id;
                  const isPruned = curMinimax.prunedNodeIds.includes(n.id);
                  const isVisited = curMinimax.visitedNodeIds.includes(n.id);
                  const val = curMinimax.values[n.id];
                  const a = curMinimax.alphas[n.id];
                  const b = curMinimax.betas[n.id];
                  const isFinalStep = safeStep === maxStep;
                  const isPV = isFinalStep && minimaxRes.principalVariation.includes(n.id);

                  const fill = isPruned
                    ? '#111827'
                    : isActive
                    ? '#e5484d'
                    : isPV
                    ? '#7f1d1d'
                    : isVisited
                    ? '#1e293b'
                    : '#0f172a';
                  const stroke = isPruned
                    ? '#7f1d1d'
                    : isActive || isPV
                    ? '#ff8a8a'
                    : isVisited
                    ? '#60a5fa'
                    : '#334155';

                  return (
                    <g key={n.id} opacity={isPruned ? 0.45 : 1}>
                      {n.kind === 'LEAF' ? (
                        <rect
                          x={n.x - 24}
                          y={n.y - 16}
                          width={48}
                          height={32}
                          rx={6}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isActive || isPV ? 2.2 : 1.4}
                        />
                      ) : (
                        <rect
                          x={n.x - 36}
                          y={n.y - 18}
                          width={72}
                          height={36}
                          rx={8}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isActive || isPV ? 2.4 : 1.5}
                        />
                      )}
                      <text x={n.x} y={n.y - 2} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
                        {n.kind === 'LEAF' ? `${n.label}: ${n.leafValue}` : `${n.label}${val !== undefined ? ` = ${val}` : ''}`}
                      </text>
                      {n.kind !== 'LEAF' && (a !== undefined || b !== undefined) && (
                        <text x={n.x} y={n.y + 11} textAnchor="middle" fill="#cbd5e1" fontSize="8.8">
                          α:{fmtBound(a)} β:{fmtBound(b)}
                        </text>
                      )}
                      {n.kind === 'LEAF' && isPruned && (
                        <text x={n.x} y={n.y + 11} textAnchor="middle" fill="#ff8a8a" fontSize="8.5" fontWeight="700">
                          ÉLAGUÉ
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Live step detail + Live Call Stack */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[11px]">
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1">
                <div>
                  <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                    {curMinimax.phase}
                  </span>
                  <strong className="text-white">{curMinimax.action}</strong>
                </div>
                <p className="text-slate-300">{curMinimax.detail}</p>
                <div className="pt-1 text-[10.5px] text-slate-400">
                  Invariant vérifié : Score Alpha-Bêta ({minimaxRes.optimalValue}) === Minimax pur ({minimaxRes.pureMinimaxValue}) ✓
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1.5">
                <div className="font-sans font-bold text-slate-200 text-[11px]">
                  Pile d’appels récursive (Call Stack — profondeur {curMinimax.callStack.length})
                </div>
                {curMinimax.callStack.length === 0 ? (
                  <div className="text-slate-500">Pile vide (retour à la racine terminé).</div>
                ) : (
                  <div className="space-y-1">
                    {[...curMinimax.callStack].reverse().map((fr, idx) => (
                      <div
                        key={fr.id}
                        className={`px-2 py-1 rounded border flex items-center justify-between gap-2 ${
                          idx === 0 ? 'bg-[#e5484d]/15 border-[#e5484d]/50 text-white' : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        <span>
                          <strong>{fr.fn}</strong>({fr.params})
                        </span>
                        {fr.returnVal && <span className="text-[#ff8a8a] font-bold">→ {fr.returnVal}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODE 2: BEAM SEARCH (WIDTH k)                                      */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {mode === 'beam' && curBeam && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400">Largeur de faisceau k :</span>
              {[1, 2, 3, 4, 5].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setBeamK(k);
                    setStepIdx(0);
                    setPlaying(false);
                  }}
                  className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                    beamK === k ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  k = {k} {k === 1 ? '(Glouton)' : ''}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              <span
                className={`px-2.5 py-1 rounded border font-bold ${
                  beamRes.isOptimal
                    ? 'bg-slate-900 border-blue-500/40 text-blue-300'
                    : 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                }`}
              >
                Beam(k={beamK}) = {beamRes.foundCost ?? '∞'} ({beamRes.foundPath.join(' → ')})
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-slate-300">
                Optimum exact = {beamRes.optimalCost} ({beamRes.optimalPath.join(' → ')})
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden">
            <svg ref={svgRef} viewBox="0 0 780 370" className="w-full h-[370px]">
              {beamRes.edges.map((ed) => {
                const u = beamRes.nodes.find((n) => n.id === ed.from)!;
                const v = beamRes.nodes.find((n) => n.id === ed.to)!;
                const inFound =
                  safeStep === maxStep &&
                  beamRes.foundPath.some((id, i) => id === ed.from && beamRes.foundPath[i + 1] === ed.to);
                const isActive = curBeam.activeEdgeIds.includes(ed.id);
                const mx = (u.x + v.x) / 2;
                const my = (u.y + v.y) / 2;
                return (
                  <g key={ed.id}>
                    <line
                      x1={u.x}
                      y1={u.y}
                      x2={v.x}
                      y2={v.y}
                      stroke={inFound ? '#e5484d' : isActive ? '#60a5fa' : '#334155'}
                      strokeWidth={inFound ? 3.2 : isActive ? 2 : 1.3}
                      opacity={inFound || isActive ? 1 : 0.45}
                    />
                    <rect x={mx - 10} y={my - 8} width={20} height={15} rx={4} fill="#0a0c12" stroke="#1e293b" />
                    <text x={mx} y={my + 3} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
                      {ed.cost}
                    </text>
                  </g>
                );
              })}

              {beamRes.nodes.map((n) => {
                const retained = curBeam.retainedIds.includes(n.id);
                const pruned = curBeam.prunedIds.includes(n.id);
                const inFound = safeStep === maxStep && beamRes.foundPath.includes(n.id);
                const fill = inFound
                  ? '#e5484d'
                  : retained
                  ? '#2563eb'
                  : pruned
                  ? '#111827'
                  : '#0f172a';
                const stroke = inFound ? '#ff8a8a' : retained ? '#93c5fd' : pruned ? '#7f1d1d' : '#475569';
                return (
                  <g key={n.id} opacity={pruned && !retained ? 0.5 : 1}>
                    <rect x={n.x - 28} y={n.y - 18} width={56} height={36} rx={7} fill={fill} stroke={stroke} strokeWidth={inFound || retained ? 2.2 : 1.4} />
                    <text x={n.x} y={n.y - 2} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
                      {n.label}
                    </text>
                    <text x={n.x} y={n.y + 11} textAnchor="middle" fill="#cbd5e1" fontSize="8.8">
                      h={n.h}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] space-y-2">
            <div>
              <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                Niveau {curBeam.layer}
              </span>
              <strong className="text-white">{curBeam.action}</strong>
            </div>
            <p className="text-slate-300">{curBeam.detail}</p>
            <div className="flex flex-wrap gap-1.5">
              {curBeam.candidates.map((c) => (
                <span
                  key={c.nodeId}
                  className={`px-2 py-0.5 rounded border ${
                    c.kept
                      ? 'bg-blue-600/20 border-blue-500/50 text-white'
                      : 'bg-slate-950 border-white/10 text-slate-500 line-through'
                  }`}
                >
                  {c.nodeId} : g={c.g} + h={c.h} = f({c.f})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODE 3: PERT / CPM + RESOURCE-CONSTRAINED GANTT (m MACHINES)       */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {mode === 'pert_cpm' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="text-slate-400">Capacité machines (ressources) :</span>
                {[1, 2, 3, 4].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMachines(m)}
                    className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                      machines === m ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {m} {m === 1 ? 'machine' : 'machines'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTasks(DEFAULT_SCHEDULE_TASKS.map((t) => ({ ...t, deps: [...t.deps] })))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Réinitialiser
                </button>
              </div>
              {!pertRes.error && (
                <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-slate-200">
                    CPM (∞ ressources) : <strong>{pertRes.cpmMakespan} j</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                    Ordonnancé ({machines} mach.) : {pertRes.rcMakespan} j
                  </span>
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-slate-300">
                    Chemin critique : {pertRes.criticalPathIds.join(' → ')}
                  </span>
                </div>
              )}
            </div>

            {pertRes.error && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 font-mono">
                {pertRes.error}
              </div>
            )}

            {/* SVG Gantt Chart */}
            {!pertRes.error && (
              <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden">
                {(() => {
                  const totalTime = Math.max(1, pertRes.rcMakespan);
                  const padL = 135;
                  const padR = 24;
                  const plotW = 780 - padL - padR;
                  const rowH = 34;
                  const svgH = Math.max(240, pertRes.tasks.length * rowH + 84);
                  const xOf = (t: number) => padL + (t / totalTime) * plotW;

                  return (
                    <svg ref={svgRef} viewBox={`0 0 780 ${svgH}`} className="w-full" style={{ height: `${svgH}px` }}>
                      {/* Time grid */}
                      {Array.from({ length: totalTime + 1 }, (_, t) => (
                        <g key={t}>
                          <line x1={xOf(t)} y1={24} x2={xOf(t)} y2={svgH - 42} stroke="#1e293b" strokeWidth={1} />
                          <text x={xOf(t)} y={16} textAnchor="middle" fill="#64748b" fontSize="9.5" fontFamily="monospace">
                            t={t}
                          </text>
                        </g>
                      ))}

                      {/* CPM makespan reference line */}
                      <line
                        x1={xOf(pertRes.cpmMakespan)}
                        y1={22}
                        x2={xOf(pertRes.cpmMakespan)}
                        y2={svgH - 42}
                        stroke="#60a5fa"
                        strokeDasharray="4 3"
                        strokeWidth={1.5}
                      />

                      {/* Task Gantt bars */}
                      {pertRes.tasks.map((tk, idx) => {
                        const y = 32 + idx * rowH;
                        const x1 = xOf(tk.rcStart);
                        const w = Math.max(8, xOf(tk.rcEnd) - x1);
                        const cpmX1 = xOf(tk.es);
                        const cpmW = Math.max(6, xOf(tk.ef) - cpmX1);
                        return (
                          <g key={tk.id}>
                            <text x={12} y={y + 15} fill={tk.isCritical ? '#ff8a8a' : '#cbd5e1'} fontSize="10.5" fontWeight="700">
                              {tk.id} · {tk.name.slice(0, 14)}
                            </text>
                            {/* Ghost CPM early window */}
                            <rect
                              x={cpmX1}
                              y={y + 2}
                              width={cpmW}
                              height={22}
                              rx={4}
                              fill="none"
                              stroke="#475569"
                              strokeDasharray="3 2"
                              strokeWidth={1}
                            />
                            {/* Resource-constrained bar */}
                            <rect
                              x={x1}
                              y={y + 2}
                              width={w}
                              height={22}
                              rx={4}
                              fill={tk.isCritical ? '#e5484d' : '#1d4ed8'}
                              opacity={0.9}
                            />
                            <text x={x1 + w / 2} y={y + 16} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                              [{tk.rcStart}..{tk.rcEnd}] ({tk.resources}r)
                            </text>
                          </g>
                        );
                      })}

                      {/* Resource utilization bar strip at bottom */}
                      <text x={12} y={svgH - 16} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                        Charge / {machines} :
                      </text>
                      {pertRes.utilizationTimeline.map((u, t) => {
                        const x = xOf(t);
                        const bw = Math.max(4, plotW / totalTime - 2);
                        const ratio = u / Math.max(1, machines);
                        const h = Math.round(ratio * 24);
                        return (
                          <g key={t}>
                            <rect
                              x={x + 1}
                              y={svgH - 10 - h}
                              width={bw}
                              height={h}
                              rx={2}
                              fill={u >= machines ? '#e5484d' : '#3b82f6'}
                            />
                            <text x={x + bw / 2} y={svgH - 1} textAnchor="middle" fill="#64748b" fontSize="8">
                              {u}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()}
              </div>
            )}

            {/* Editable CPM table */}
            <div className="overflow-auto rounded-lg border border-white/10">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-2.5 py-1.5">Tâche</th>
                    <th className="px-2.5 py-1.5">Dépendances</th>
                    <th className="px-2.5 py-1.5">Durée</th>
                    <th className="px-2.5 py-1.5">Ressources</th>
                    <th className="px-2.5 py-1.5">ES / EF</th>
                    <th className="px-2.5 py-1.5">LS / LF</th>
                    <th className="px-2.5 py-1.5">Marge</th>
                    <th className="px-2.5 py-1.5">Gantt ({machines}m)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {tasks.map((tk) => {
                    const comp = pertRes.tasks.find((x) => x.id === tk.id);
                    return (
                      <tr key={tk.id} className={comp?.isCritical ? 'bg-[#e5484d]/10' : 'hover:bg-slate-900/60'}>
                        <td className="px-2.5 py-1.5 text-white font-bold">
                          {tk.id} — {tk.name}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-400">{tk.deps.join(', ') || '—'}</td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            min={1}
                            max={15}
                            value={tk.duration}
                            onChange={(e) => {
                              const d = Math.max(1, Number(e.target.value) || 1);
                              setTasks((prev) => prev.map((x) => (x.id === tk.id ? { ...x, duration: d } : x)));
                            }}
                            className="w-12 px-1 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            min={1}
                            max={4}
                            value={tk.resources}
                            onChange={(e) => {
                              const r = Math.max(1, Math.min(4, Number(e.target.value) || 1));
                              setTasks((prev) => prev.map((x) => (x.id === tk.id ? { ...x, resources: r } : x)));
                            }}
                            className="w-12 px-1 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
                          />
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-300">
                          {comp ? `${comp.es} → ${comp.ef}` : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-300">
                          {comp ? `${comp.ls} → ${comp.lf}` : '—'}
                        </td>
                        <td className={`px-2.5 py-1.5 font-bold ${comp?.isCritical ? 'text-[#ff8a8a]' : 'text-slate-300'}`}>
                          {comp ? (comp.isCritical ? '0 (Critique)' : `+${comp.totalFloat}`) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-white font-semibold">
                          {comp ? `[${comp.rcStart}..${comp.rcEnd}]` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODE 4: CLOSEST PAIR OF POINTS 2D (DIVIDE & CONQUER O(n log n))    */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {mode === 'closest_pair' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={randomizePoints}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Nuage aléatoire (12 pts)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoints(DEFAULT_2D_POINTS.map((p) => ({ ...p })));
                  setStepIdx(9999);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Défaut
              </button>
              <span className="font-mono text-[10.5px] text-slate-400">
                Cliquez sur le canevas pour ajouter un point · cliquez un point pour le supprimer
              </span>
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                d_min = {Number.isFinite(closestRes.minDistance) ? closestRes.minDistance : '—'}
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-slate-200">
                Comparaisons D&amp;C : <strong>{closestRes.dcComparisons}</strong> vs Force brute : {closestRes.bruteForceComparisons}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden select-none">
            <svg ref={svgRef} viewBox="0 0 780 370" className="w-full h-[370px] cursor-crosshair" onClick={handleCanvasAddPoint}>
              {/* Central delta strip */}
              {curClosest && curClosest.stripLeft !== null && curClosest.stripRight !== null && (
                <rect
                  x={Math.max(0, curClosest.stripLeft)}
                  y={0}
                  width={Math.max(2, curClosest.stripRight - curClosest.stripLeft)}
                  height={370}
                  fill="#2563eb"
                  opacity={0.14}
                />
              )}
              {/* Vertical split median line */}
              {curClosest && curClosest.splitX !== null && (
                <line
                  x1={curClosest.splitX}
                  y1={0}
                  x2={curClosest.splitX}
                  y2={370}
                  stroke="#60a5fa"
                  strokeDasharray="6 4"
                  strokeWidth={1.6}
                />
              )}
              {/* Best pair line */}
              {curClosest?.bestPair && (() => {
                const a = points.find((p) => p.id === curClosest.bestPair![0]);
                const b = points.find((p) => p.id === curClosest.bestPair![1]);
                if (!a || !b) return null;
                return (
                  <g>
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#e5484d" strokeWidth={3} />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 8}
                      textAnchor="middle"
                      fill="#ff8a8a"
                      fontSize="11"
                      fontWeight="700"
                    >
                      δ = {curClosest.bestDist}
                    </text>
                  </g>
                );
              })()}
              {/* Currently tested pair */}
              {curClosest?.testingPair && (() => {
                const a = points.find((p) => p.id === curClosest.testingPair![0]);
                const b = points.find((p) => p.id === curClosest.testingPair![1]);
                if (!a || !b) return null;
                return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#f59e0b" strokeDasharray="4 3" strokeWidth={2} />;
              })()}
              {/* Points */}
              {points.map((p) => {
                const isBest = curClosest?.bestPair?.includes(p.id) ?? false;
                const isActive = curClosest?.activeIds.includes(p.id) ?? false;
                return (
                  <g
                    key={p.id}
                    data-pt-hit="true"
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (points.length <= 2) return;
                      setPoints((prev) => prev.filter((x) => x.id !== p.id));
                      setStepIdx(9999);
                    }}
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isBest ? 8 : 6}
                      fill={isBest ? '#e5484d' : isActive ? '#3b82f6' : '#475569'}
                      stroke="#ffffff"
                      strokeWidth={isBest ? 2 : 1}
                    />
                    <text x={p.x} y={p.y - 10} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
                      {p.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {curClosest && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[11px]">
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1">
                <div>
                  <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                    {curClosest.phase}
                  </span>
                  <strong className="text-white">{curClosest.action}</strong>
                </div>
                <p className="text-slate-300">{curClosest.detail}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1">
                <div className="font-sans font-bold text-slate-200">
                  Pile d’appels récursive (profondeur {curClosest.callStack.length})
                </div>
                <div className="space-y-1">
                  {[...curClosest.callStack].reverse().map((fr, idx) => (
                    <div
                      key={fr.id}
                      className={`px-2 py-0.5 rounded border ${
                        idx === 0 ? 'bg-[#e5484d]/15 border-[#e5484d]/50 text-white' : 'bg-slate-950 border-white/10 text-slate-400'
                      }`}
                    >
                      {fr.fn}({fr.params})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* MODE 5: DELAUNAY TRIANGULATION (BOWYER-WATSON)                     */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {mode === 'delaunay' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={randomizePoints}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Nuage aléatoire (12 pts)
              </button>
              <button
                type="button"
                onClick={() => setShowCircumcircles((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
                  showCircumcircles
                    ? 'bg-blue-600/25 border-blue-500/60 text-blue-200'
                    : 'bg-slate-900 border-white/10 text-slate-400'
                }`}
              >
                Cercles circonscrits : {showCircumcircles ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setShowVoronoi((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                  showVoronoi
                    ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/10 text-slate-400'
                }`}
              >
                Superposer Voronoï (Dual) : {showVoronoi ? 'ON' : 'OFF'}
              </button>
              <span className="font-mono text-[10.5px] text-slate-400">
                Cliquez pour ajouter un point · cliquez un point pour le retirer
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="px-2.5 py-1 rounded bg-slate-900 border border-white/10 text-white font-bold">
                {delaunayRes.triangles.length} triangles · {delaunayRes.edges.length} arêtes
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-bold ${
                  delaunayRes.emptyCircleInvariantOk
                    ? 'bg-slate-900 border-blue-500/50 text-blue-300'
                    : 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                }`}
              >
                {delaunayRes.emptyCircleInvariantOk ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                Invariant cercle vide : {delaunayRes.emptyCircleInvariantOk ? 'OK (0 violation)' : `${delaunayRes.violationCount} violation(s)`}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden select-none">
            <svg ref={svgRef} viewBox="0 0 780 370" className="w-full h-[370px] cursor-crosshair" onClick={handleCanvasAddPoint}>
              {/* Voronoi Dual overlay (circumcenter-to-circumcenter edges & hull rays) */}
              {showVoronoi &&
                voronoiRes.edges.map((ve, idx) => (
                  <line
                    key={`vor-${idx}`}
                    x1={ve.x1}
                    y1={ve.y1}
                    x2={ve.x2}
                    y2={ve.y2}
                    stroke="#e5484d"
                    strokeWidth={1.8}
                    strokeOpacity={0.85}
                    strokeDasharray={ve.isRay ? '6 4' : undefined}
                  />
                ))}
              {/* Active triangles */}
              {(curDelaunay?.triangles ?? delaunayRes.triangles).map((t, i) => (
                <g key={i}>
                  <polygon
                    points={`${t.a.x},${t.a.y} ${t.b.x},${t.b.y} ${t.c.x},${t.c.y}`}
                    fill="#1e293b"
                    fillOpacity={0.28}
                    stroke="#60a5fa"
                    strokeWidth={1.4}
                  />
                  {showCircumcircles && t.r < 340 && (
                    <circle
                      cx={t.cx}
                      cy={t.cy}
                      r={t.r}
                      fill="none"
                      stroke="#334155"
                      strokeDasharray="3 3"
                      strokeWidth={0.9}
                    />
                  )}
                </g>
              ))}

              {/* Bad triangles (circumcircle violated by inserted point) */}
              {(curDelaunay?.badTriangles ?? []).map((t, i) => (
                <g key={`bad-${i}`}>
                  <polygon
                    points={`${t.a.x},${t.a.y} ${t.b.x},${t.b.y} ${t.c.x},${t.c.y}`}
                    fill="#e5484d"
                    fillOpacity={0.22}
                    stroke="#e5484d"
                    strokeWidth={2}
                  />
                  {t.r < 360 && (
                    <circle
                      cx={t.cx}
                      cy={t.cy}
                      r={t.r}
                      fill="none"
                      stroke="#e5484d"
                      strokeDasharray="5 3"
                      strokeWidth={1.3}
                    />
                  )}
                </g>
              ))}

              {/* Cavity polygon boundary */}
              {(curDelaunay?.cavityEdges ?? []).map(([u, v], i) => (
                <line key={`cav-${i}`} x1={u.x} y1={u.y} x2={v.x} y2={v.y} stroke="#f59e0b" strokeWidth={2.5} />
              ))}

              {/* Points */}
              {points.map((p) => {
                const isInserted = curDelaunay?.insertedPointId === p.id;
                return (
                  <g
                    key={p.id}
                    data-pt-hit="true"
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (points.length <= 3) return;
                      setPoints((prev) => prev.filter((x) => x.id !== p.id));
                      setStepIdx(9999);
                    }}
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isInserted ? 8 : 5.5}
                      fill={isInserted ? '#e5484d' : '#e2e8f0'}
                      stroke="#0a0c12"
                      strokeWidth={1.5}
                    />
                    <text x={p.x} y={p.y - 9} textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                      {p.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {curDelaunay && (
            <div className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                {curDelaunay.phase}
              </span>
              <strong className="text-white">{curDelaunay.action}</strong>
              <div className="text-slate-300 mt-1">{curDelaunay.detail}</div>
            </div>
          )}
        </div>
      )}

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`plan_${mode}`}
        defaultTitle={
          mode === 'minimax'
            ? `Minimax & Élagage Alpha-Bêta (${enablePruning ? 'ON' : 'OFF'})`
            : mode === 'beam'
            ? `Beam Search (Largeur k = ${beamK})`
            : mode === 'pert_cpm'
            ? `Ordonnancement PERT/CPM (${machines} Machines)`
            : mode === 'closest_pair'
            ? 'Plus Proche Paire de Points 2D (O(n log n))'
            : showVoronoi
            ? 'Triangulation de Delaunay & Dual Voronoï'
            : 'Triangulation de Delaunay (Bowyer-Watson)'
        }
        defaultSubtitle={
          mode === 'minimax'
            ? `Score optimal = ${minimaxRes.optimalValue} · ${minimaxRes.prunedCount} nœud(s) élagués`
            : mode === 'beam'
            ? `Coût trouvé ${beamRes.foundCost ?? '—'} vs optimal ${beamRes.optimalCost}`
            : mode === 'pert_cpm'
            ? `CPM ${pertRes.cpmMakespan}u · Contraint ${pertRes.rcMakespan}u · Chemin critique ${pertRes.criticalPathIds.join('→')}`
            : mode === 'closest_pair'
            ? `δ min = ${closestRes.minDistance} · ${closestRes.dcComparisons} comp. vs ${closestRes.bruteForceComparisons}`
            : `${delaunayRes.triangles.length} triangles · Invariant cercle vide ${delaunayRes.emptyCircleInvariantOk ? 'OK' : 'VIOLÉ'}`
        }
        totalSteps={videoTotalSteps}
        outroSummary={
          mode === 'minimax'
            ? [
                `Décision optimale : Score garanti = ${minimaxRes.optimalValue}`,
                `Élagage Alpha-Bêta : ${minimaxRes.prunedCount} branche(s) coupée(s) · ${minimaxRes.nodesVisitedAlphaBeta}/${minimaxRes.nodesVisitedPureMinimax} nœuds évalués`,
                'Garantie : Résultat strictement identique au Minimax complet',
                'Usage clé : IA d’échecs, dames, Puissance 4 & théorie des jeux',
              ]
            : mode === 'beam'
            ? [
                `Chemin retenu (k = ${beamK}) : ${beamRes.foundPath.join(' → ') || 'Aucun'}`,
                `Qualité : Coût ${beamRes.foundCost ?? '—'} vs optimal global ${beamRes.optimalCost}`,
                'Compromis : Mémoire bornée O(k · d) contre optimalité approximée',
                'Usage clé : Décodage LLM, traduction automatique & reconnaissance vocale',
              ]
            : mode === 'pert_cpm'
            ? [
                `Chemin critique (marge 0) : ${pertRes.criticalPathIds.join(' → ')}`,
                `Durée projet : CPM ${pertRes.cpmMakespan}u · Avec ${machines} machines : ${pertRes.rcMakespan}u`,
                `Tâches ordonnancées : ${pertRes.tasks.length} tâches sans conflit de dépendance`,
                'Usage clé : Gestion de chantier, pipelines CI/CD & ordonnancement usine',
              ]
            : mode === 'closest_pair'
            ? [
                `Paire la plus proche : ${closestRes.bestPair ? `${closestRes.bestPair[0].id} – ${closestRes.bestPair[1].id} (δ = ${closestRes.minDistance})` : `δ = ${closestRes.minDistance}`}`,
                `Gain de calcul : ${closestRes.dcComparisons} comp. (D&C) vs ${closestRes.bruteForceComparisons} (force brute)`,
                'Complexité : Diviser pour régner en O(n log n)',
                'Usage clé : Contrôle aérien, détection de collisions & clustering spatial',
              ]
            : [
                `Maillage Delaunay : ${delaunayRes.triangles.length} triangles · ${delaunayRes.edges.length} arêtes`,
                `Invariant géométrique : Cercle circonscrit vide ${delaunayRes.emptyCircleInvariantOk ? '100% vérifié ✓' : 'à vérifier'}`,
                `Dual de Voronoï : ${voronoiRes.edges.length} frontières de cellules d’influence`,
                'Usage clé : Rendu 3D, maillage éléments finis, cartographie & antennes 5G',
              ]
        }
        renderFrame={renderPlanningVideo}
      />
    </div>
  );
};

export default PlanningGeomTab;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  GitFork,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type AvlRotationAnswer,
  getNextAvlPredictPrompt,
} from '../algorithms/algoCustomSandbox';
import {
  downloadTextFile,
  evaluateTreeHeapInvariants,
  serializeSvgElement,
} from '../algorithms/algoDebugEngine';
import { buildHeapTrace, buildTreeTrace } from '../algorithms/algoGridAndSortEngine';
import {
  drawTreeHeapVideoFrame,
  playGenericStepChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';
import { setLiveAlgoSnapshot } from '../algoLiveSnapshotStore';

type StructMode = 'avl' | 'bst' | 'min_heap' | 'max_heap';

export const TreesHeapTab: React.FC = () => {
  const [mode, setMode] = useState<StructMode>('avl');
  const [rawValues, setRawValues] = useState<string>('30, 20, 40, 10, 25, 50, 5, 35, 45, 60');
  const [searchInput, setSearchInput] = useState<string>('25');
  const [extractCount, setExtractCount] = useState<number>(1);
  const [addVal, setAddVal] = useState<string>('');

  // Auto-playback & speed controls (starts from step 0 with Play/Pause!)
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(650);
  const [autoFollow, setAutoFollow] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [predictMode, setPredictMode] = useState<boolean>(false);
  const [predictScore, setPredictScore] = useState<{ ok: number; total: number }>({ ok: 0, total: 0 });
  const [predictFeedback, setPredictFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const activeLogRowRef = useRef<HTMLTableRowElement | null>(null);
  const treeSvgRef = useRef<SVGSVGElement | null>(null);

  const values = useMemo(() => {
    const arr = rawValues
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .slice(0, 25);
    return arr.length > 0 ? arr : [30, 20, 40];
  }, [rawValues]);

  const parsedSearch = searchInput.trim() === '' ? null : Number(searchInput);

  const treeSteps = useMemo(
    () =>
      mode === 'avl' || mode === 'bst'
        ? buildTreeTrace(values, mode, Number.isFinite(parsedSearch) ? parsedSearch : null)
        : [],
    [values, mode, parsedSearch],
  );

  const heapSteps = useMemo(
    () =>
      mode === 'min_heap' || mode === 'max_heap'
        ? buildHeapTrace(values, mode === 'min_heap' ? 'min' : 'max', extractCount)
        : [],
    [values, mode, extractCount],
  );

  const isTree = mode === 'avl' || mode === 'bst';
  const totalSteps = isTree ? treeSteps.length : heapSteps.length;
  const maxStep = Math.max(0, totalSteps - 1);
  const safeStep = Math.min(stepIdx, maxStep);
  const curTree = isTree ? treeSteps[safeStep] : null;
  const curHeap = !isTree ? heapSteps[safeStep] : null;

  useEffect(() => {
    setLiveAlgoSnapshot('trees', {
      kind: 'trees',
      mode,
      values,
      search: Number.isFinite(parsedSearch) ? parsedSearch : null,
    });
  }, [mode, values, parsedSearch]);

  useEffect(() => {
    if (playing && safeStep >= maxStep) {
      setPlaying(false);
    }
  }, [playing, safeStep, maxStep]);

  // Automatic playback timer
  useEffect(() => {
    if (!playing || maxStep <= 0) return;
    const id = window.setInterval(() => {
      setStepIdx((c) => Math.min(maxStep, c + 1));
    }, speedMs);
    return () => window.clearInterval(id);
  }, [playing, maxStep, speedMs]);

  useEffect(() => {
    if (!soundEnabled || totalSteps <= 0) return;
    playGenericStepChime(safeStep, totalSteps, 'classic', speedMs);
  }, [safeStep, soundEnabled, totalSteps, speedMs]);

  useAlgoPlaybackShortcuts({
    onTogglePlay: () => {
      if (!playing && safeStep >= maxStep) setStepIdx(0);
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

  const avlPredictPrompt = useMemo(
    () => (predictMode && mode === 'avl' ? getNextAvlPredictPrompt(treeSteps, safeStep) : null),
    [predictMode, mode, treeSteps, safeStep],
  );

  const handleAvlPredictGuess = (ans: AvlRotationAnswer) => {
    if (!avlPredictPrompt) return;
    const isOk = ans === avlPredictPrompt.expected;
    setPredictScore((s) => ({ ok: s.ok + (isOk ? 1 : 0), total: s.total + 1 }));
    setPredictFeedback({
      ok: isOk,
      msg: isOk
        ? `Correct ! ${avlPredictPrompt.explanation}`
        : `Attendu : ${avlPredictPrompt.expected === 'none' ? 'Aucune rotation' : avlPredictPrompt.expected} — ${avlPredictPrompt.explanation}`,
    });
    setStepIdx(avlPredictPrompt.nextStepIdx);
  };

  // Keep active row visible in the step log without scrolling the outer page
  useEffect(() => {
    if (!autoFollow) return;
    const container = logContainerRef.current;
    const row = activeLogRowRef.current;
    if (!container || !row) return;
    const targetTop = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
    container.scrollTop = Math.max(0, targetTop);
  }, [safeStep, autoFollow]);

  const startAutoAnimation = () => {
    setStepIdx(0);
    setPlaying(true);
  };

  const appendValue = () => {
    const n = Number(addVal.trim());
    if (!Number.isFinite(n)) return;
    setRawValues((prev) => (prev.trim() ? `${prev.trim()}, ${n}` : String(n)));
    setAddVal('');
    setPlaying(false);
    setStepIdx(9999);
  };

  const renderTreeHeapVideo = useCallback(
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
      if (isTree) {
        const st = treeSteps[Math.min(treeSteps.length - 1, Math.max(0, idx))];
        if (!st) return;
        drawTreeHeapVideoFrame(ctx, width, height, palette, {
          kind: 'tree',
          mode: mode as 'bst' | 'avl',
          step: st,
          stepIdx: idx,
          totalSteps: treeSteps.length,
          subProgress,
          options,
        });
      } else {
        const st = heapSteps[Math.min(heapSteps.length - 1, Math.max(0, idx))];
        if (!st) return;
        drawTreeHeapVideoFrame(ctx, width, height, palette, {
          kind: 'heap',
          mode: mode === 'min_heap' ? 'min' : 'max',
          step: st,
          stepIdx: idx,
          totalSteps: heapSteps.length,
          subProgress,
          options,
        });
      }
    },
    [isTree, mode, treeSteps, heapSteps],
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Presets */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitFork className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">
              Arbres Binaires (BST / AVL Auto-Équilibré) &amp; Tas Binaire (Min / Max Heap)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['avl', 'Arbre AVL (Rotations)'],
                ['bst', 'BST Classique'],
                ['min_heap', 'Min-Heap (Tas Min)'],
                ['max_heap', 'Max-Heap (Tas Max)'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setStepIdx(0);
                  setPlaying(true);
                }}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  mode === m
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (!treeSvgRef.current) return;
                downloadTextFile(
                  `cryptinel_${mode}.svg`,
                  serializeSvgElement(treeSvgRef.current, `Cryptinel ${mode.toUpperCase()}`),
                  'image/svg+xml;charset=utf-8',
                );
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
              title="Exporter l'arbre ou le tas courant en .svg vectoriel propre"
            >
              <Download className="w-3.5 h-3.5 text-[#e5484d]" />
              SVG
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
              title="Exporter la construction et les rotations AVL / Tas en vidéo HD / 2K / 4K"
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={rawValues}
            onChange={(e) => {
              setRawValues(e.target.value);
              setStepIdx(0);
              setPlaying(false);
            }}
            className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
            placeholder="Séquence d’insertion (ex: 10, 20, 30, 40, 50)"
          />
          <div className="inline-flex items-center gap-1">
            <input
              type="number"
              value={addVal}
              onChange={(e) => setAddVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && appendValue()}
              placeholder="+ Clé"
              className="w-20 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
            />
            <button
              type="button"
              onClick={appendValue}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Insérer
            </button>
            <button
              type="button"
              onClick={startAutoAnimation}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#e5484d]/20 hover:bg-[#e5484d]/30 border border-[#e5484d]/50 text-[#ff8a8a] font-semibold cursor-pointer"
              title="Rejouer toute la construction et les rotations automatiquement"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Animer tout
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer ${
                soundEnabled ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-900 border-white/15 text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Son
            </button>
            {mode === 'avl' && (
              <button
                type="button"
                onClick={() => {
                  setPredictMode((v) => !v);
                  setPlaying(false);
                  setPredictFeedback(null);
                  if (!predictMode) setStepIdx(0);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  predictMode
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/15 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                Prédis AVL
              </button>
            )}
          </div>
        </div>

        {predictMode && mode === 'avl' && (
          <div className="p-3 rounded-lg bg-slate-900 border border-blue-500/40 space-y-2 font-mono text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-blue-300 font-bold">
                {avlPredictPrompt ? avlPredictPrompt.question : 'Séquence terminée ! Relancez depuis l’étape 0.'}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-white">
                Score : {predictScore.ok}/{predictScore.total}
              </span>
            </div>
            {avlPredictPrompt && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['none', 'Aucune rotation'],
                    ['LL', 'Rotation Droite (LL)'],
                    ['RR', 'Rotation Gauche (RR)'],
                    ['LR', 'Double Gauche-Droite (LR)'],
                    ['RL', 'Double Droite-Gauche (RL)'],
                  ] as const
                ).map(([ans, lbl]) => (
                  <button
                    key={ans}
                    type="button"
                    onClick={() => handleAvlPredictGuess(ans)}
                    className="px-2.5 py-1 rounded bg-slate-950 hover:bg-blue-600 border border-white/15 text-white cursor-pointer"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
            {predictFeedback && (
              <div className={predictFeedback.ok ? 'text-blue-300' : 'text-[#ff8a8a]'}>
                {predictFeedback.msg}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { lbl: 'Démo rotations AVL (10..70)', vals: '10, 20, 30, 40, 50, 60, 70' },
              { lbl: 'Double rotation LR/RL', vals: '50, 20, 70, 10, 30, 25, 60, 65' },
              { lbl: 'Tas prioritaire', vals: '42, 19, 73, 8, 25, 61, 4, 33, 15' },
            ].map((p) => (
              <button
                key={p.lbl}
                type="button"
                onClick={() => {
                  setRawValues(p.vals);
                  setStepIdx(0);
                  setPlaying(true);
                }}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10.5px] text-slate-300 cursor-pointer"
              >
                {p.lbl}
              </button>
            ))}
          </div>

          {isTree ? (
            <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
              <Search className="w-3.5 h-3.5 text-[#e5484d]" />
              <span>Rechercher :</span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setStepIdx(9999);
                  setPlaying(false);
                }}
                className="w-16 px-2 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
              />
            </label>
          ) : (
            <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
              <span>Extractions Pop racine :</span>
              <input
                type="number"
                min={0}
                max={8}
                value={extractCount}
                onChange={(e) => {
                  setExtractCount(Math.max(0, Math.min(8, Number(e.target.value) || 0)));
                  setStepIdx(0);
                  setPlaying(true);
                }}
                className="w-14 px-2 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
              />
            </label>
          )}
        </div>
      </div>

      {/* SVG Visualization + Full Auto-Play Controls */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-x-auto">
          <svg ref={treeSvgRef} viewBox="0 0 720 310" className="w-full h-[300px]">
            {isTree && curTree && (
              <>
                {curTree.nodes.map(
                  (n) =>
                    n.parentX !== undefined &&
                    n.parentY !== undefined && (
                      <line
                        key={`edge-${n.val}`}
                        x1={n.parentX}
                        y1={n.parentY}
                        x2={n.x}
                        y2={n.y}
                        stroke={curTree.highlightVals.includes(n.val) ? '#e5484d' : '#475569'}
                        strokeWidth={curTree.highlightVals.includes(n.val) ? 2.5 : 1.5}
                      />
                    ),
                )}
                {curTree.nodes.map((n) => {
                  const hi = curTree.highlightVals.includes(n.val);
                  const unbal = Math.abs(n.bf) > 1;
                  return (
                    <g key={`node-${n.val}`}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={17}
                        fill={hi ? '#e5484d' : '#0f172a'}
                        stroke={unbal ? '#ff8a8a' : hi ? '#ffffff' : '#64748b'}
                        strokeWidth={2}
                      />
                      <text
                        x={n.x}
                        y={n.y + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={11}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                        fontWeight="bold"
                      >
                        {n.val}
                      </text>
                      <text
                        x={n.x + 22}
                        y={n.y - 6}
                        fill={unbal ? '#ff8a8a' : '#94a3b8'}
                        fontSize={9}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        bf={n.bf > 0 ? `+${n.bf}` : n.bf}
                      </text>
                    </g>
                  );
                })}
              </>
            )}

            {!isTree && curHeap && (
              <>
                {curHeap.nodes.map(
                  (n) =>
                    n.parentX !== undefined &&
                    n.parentY !== undefined && (
                      <line
                        key={`he-${n.index}`}
                        x1={n.parentX}
                        y1={n.parentY}
                        x2={n.x}
                        y2={n.y}
                        stroke={curHeap.highlightIndices.includes(n.index) ? '#e5484d' : '#475569'}
                        strokeWidth={curHeap.highlightIndices.includes(n.index) ? 2.5 : 1.5}
                      />
                    ),
                )}
                {curHeap.nodes.map((n) => {
                  const hi = curHeap.highlightIndices.includes(n.index);
                  return (
                    <g key={`hn-${n.index}`}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={17}
                        fill={hi ? '#e5484d' : '#0f172a'}
                        stroke={hi ? '#ffffff' : '#64748b'}
                        strokeWidth={2}
                      />
                      <text
                        x={n.x}
                        y={n.y + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={11}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                        fontWeight="bold"
                      >
                        {n.val}
                      </text>
                      <text
                        x={n.x}
                        y={n.y + 28}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize={9}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        [{n.index}]
                      </text>
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        </div>

        {/* Auto-Playback Bar + Slider + Speed */}
        <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(0);
                }}
                className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
                title="Début"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((x) => Math.max(0, x - 1));
                }}
                className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
                title="Étape précédente"
              >
                <StepBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!playing && safeStep >= maxStep) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Lecture auto'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx((x) => Math.min(maxStep, x + 1));
                }}
                className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
                title="Étape suivante"
              >
                <StepForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(maxStep);
                }}
                className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
                title="Résultat final"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-white font-bold ml-1">
                Étape {safeStep} / {maxStep}
              </span>
              <input
                type="range"
                min={0}
                max={maxStep}
                value={safeStep}
                onChange={(e) => {
                  setPlaying(false);
                  setStepIdx(Number(e.target.value));
                }}
                className="w-28 accent-[#e5484d]"
              />
            </div>

            <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
              <span className="text-slate-400">Vitesse :</span>
              {[
                { ms: 1050, lbl: 'Lent' },
                { ms: 650, lbl: 'Normal' },
                { ms: 260, lbl: 'Rapide' },
              ].map((s) => (
                <button
                  key={s.ms}
                  type="button"
                  onClick={() => setSpeedMs(s.ms)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    speedMs === s.ms
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-slate-950 border-white/10 text-slate-400'
                  }`}
                >
                  {s.lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="font-mono text-[11px] text-slate-200">
            <span className="px-1.5 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
              {isTree ? curTree?.action : curHeap?.action}
            </span>
            {isTree ? curTree?.detail : curHeap?.detail}
          </div>

          {/* Live Tree/Heap Invariants Panel */}
          {(() => {
            const invs = evaluateTreeHeapInvariants(mode, curTree ?? null, curHeap ?? null);
            if (invs.length === 0) return null;
            return (
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10.5px]">
                {invs.map((inv) => (
                  <div
                    key={inv.id}
                    className={`p-2 rounded-lg border flex items-start gap-2 ${
                      inv.severity === 'violation'
                        ? 'bg-red-500/15 border-red-500/50 text-red-100'
                        : inv.severity === 'warn'
                        ? 'bg-[#e5484d]/10 border-[#e5484d]/40 text-slate-200'
                        : 'bg-slate-950 border-white/10 text-slate-200'
                    }`}
                  >
                    {inv.severity === 'violation' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-[#ff6b6b] shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold">
                        {inv.label}{' '}
                        <span className={inv.ok ? 'text-blue-300' : 'text-[#ff8a8a]'}>
                          [{inv.ok ? 'OK' : inv.severity === 'warn' ? 'TRANSITOIRE' : 'VIOLATION'}]
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{inv.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Traversals OR Heap Flat Array Table + Auto-Following Step Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {isTree && curTree ? (
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2.5 font-mono text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white font-sans">Parcours &amp; Propriétés de l’Arbre</span>
              <span className="text-slate-300">
                Hauteur = <strong>{curTree.height}</strong> · Équilibré :{' '}
                <strong className="text-[#ff8a8a]">{curTree.isBalanced ? 'OUI (|bf| ≤ 1)' : 'NON'}</strong>
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
              <div className="text-slate-400">Infixe (trié croissant) :</div>
              <div className="text-white font-bold">{curTree.inorder.join(' → ')}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
              <div className="text-slate-400">Préfixe (Racine → G → D) :</div>
              <div className="text-slate-200">{curTree.preorder.join(' → ')}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
              <div className="text-slate-400">Postfixe (G → D → Racine) :</div>
              <div className="text-slate-200">{curTree.postorder.join(' → ')}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
              <div className="text-slate-400">Largeur (BFS par niveaux) :</div>
              <div className="text-[#ff8a8a]">{curTree.levelorder.join(' → ')}</div>
            </div>
          </div>
        ) : (
          curHeap && (
            <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
              <div className="font-bold text-white">
                Représentation Tableau Indexé du Tas (parent = ⌊(i−1)/2⌋, enfants = 2i+1 / 2i+2)
              </div>
              <div className="overflow-auto max-h-64 rounded-lg border border-white/10">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-2 py-1">Indice i</th>
                      <th className="px-2 py-1">Valeur</th>
                      <th className="px-2 py-1">Parent</th>
                      <th className="px-2 py-1">Enfant G (2i+1)</th>
                      <th className="px-2 py-1">Enfant D (2i+2)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {curHeap.heap.map((v, i) => {
                      const p = i > 0 ? Math.floor((i - 1) / 2) : null;
                      const l = 2 * i + 1 < curHeap.heap.length ? 2 * i + 1 : null;
                      const r = 2 * i + 2 < curHeap.heap.length ? 2 * i + 2 : null;
                      return (
                        <tr
                          key={i}
                          className={curHeap.highlightIndices.includes(i) ? 'bg-[#e5484d]/15' : ''}
                        >
                          <td className="px-2 py-1 text-slate-400 font-bold">[{i}]</td>
                          <td className="px-2 py-1 text-white font-bold">{v}</td>
                          <td className="px-2 py-1 text-slate-300">
                            {p !== null ? `[${p}] = ${curHeap.heap[p]}` : 'Racine'}
                          </td>
                          <td className="px-2 py-1 text-slate-300">
                            {l !== null ? `[${l}] = ${curHeap.heap[l]}` : '—'}
                          </td>
                          <td className="px-2 py-1 text-slate-300">
                            {r !== null ? `[${r}] = ${curHeap.heap[r]}` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}

        {/* Clickable Steps Log with Auto-Follow */}
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-white">Journal détaillé (cliquer pour inspecter)</span>
            <button
              type="button"
              onClick={() => setAutoFollow((v) => !v)}
              className={`px-2 py-0.5 rounded border font-mono text-[10.5px] cursor-pointer ${
                autoFollow
                  ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
            >
              Suivi auto : {autoFollow ? 'ON' : 'OFF'}
            </button>
          </div>
          <div ref={logContainerRef} className="overflow-auto max-h-64 rounded-lg border border-white/10">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                <tr>
                  <th className="px-2 py-1">#</th>
                  <th className="px-2 py-1">Action</th>
                  <th className="px-2 py-1">Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(isTree ? treeSteps : heapSteps).map((st) => {
                  const active = st.index === safeStep;
                  return (
                    <tr
                      key={st.index}
                      ref={active ? activeLogRowRef : undefined}
                      onClick={() => {
                        setPlaying(false);
                        setStepIdx(st.index);
                      }}
                      className={`cursor-pointer ${
                        active ? 'bg-[#e5484d]/25' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-2 py-1 text-slate-400 font-bold">{st.index}</td>
                      <td className="px-2 py-1 text-[#ff8a8a] font-bold whitespace-nowrap">{st.action}</td>
                      <td className="px-2 py-1 text-slate-200">{st.detail}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`tree_${mode}`}
        defaultTitle={
          mode === 'avl'
            ? 'Arbre AVL (Rotations Auto-Équilibrées)'
            : mode === 'bst'
            ? 'Arbre Binaire de Recherche (BST)'
            : mode === 'min_heap'
            ? 'Tas Binaire Min (Min-Heap)'
            : 'Tas Binaire Max (Max-Heap)'
        }
        defaultSubtitle={`${values.length} valeurs · Construction & opérations pas à pas`}
        totalSteps={totalSteps}
        outroSummary={(() => {
          if (isTree) {
            const lastT = treeSteps[treeSteps.length - 1];
            const inorderPreview = lastT
              ? lastT.inorder.slice(0, 9).join(', ') + (lastT.inorder.length > 9 ? ', …' : '')
              : '';
            return [
              `Structure finale : Hauteur ${lastT?.height ?? 0} · ${lastT?.isBalanced ? 'Équilibré (|bf| ≤ 1) ✓' : 'Déséquilibré (risque O(n))'}`,
              `Parcours infixe (trié) : [${inorderPreview}]`,
              `Complexité : ${mode === 'avl' ? 'Recherche & Insertion O(log n) garantis' : 'O(log n) moyen · O(n) pire cas'}`,
              `Usage clé : ${mode === 'avl' ? 'Index mémoire rapides & tables ordonnées équilibrées' : 'Recherche dynamique triée & arbres de décision'}`,
            ];
          }
          const lastH = heapSteps[heapSteps.length - 1];
          const rootVal = lastH?.heap[0];
          return [
            `Racine prioritaire : ${rootVal !== undefined ? `${rootVal} (${mode === 'min_heap' ? 'Minimum garanti' : 'Maximum garanti'})` : 'Tas vide'}`,
            `Taille finale : ${lastH?.heap.length ?? 0} élément(s) dans le tableau compact`,
            'Complexité : Push / Pop en O(log n) · Accès racine O(1)',
            'Usage clé : Files de priorité (Dijkstra, A*), ordonnanceurs OS & Top-K',
          ];
        })()}
        renderFrame={renderTreeHeapVideo}
      />
    </div>
  );
};

export default TreesHeapTab;

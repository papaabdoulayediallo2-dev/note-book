import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  Compass,
  CornerDownRight,
  Eraser,
  Film,
  Flag,
  Grid3X3,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  StepBack,
  StepForward,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CUSTOM_GRID_TEMPLATES,
  runCustomGridSandbox,
} from '../algorithms/algoCustomSandbox';
import { CodeSandboxEditor } from './CodeSandboxEditor';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import { generateGridEdgeCase, GridEdgeCaseId } from '../algorithms/algoDebugEngine';
import { runTurnPenaltyGridPathfinding } from '../algorithms/algoPlanningGeomEngine';
import { GridCoord, GridHeuristicId, gridKey } from '../algorithms/algoGridAndSortEngine';
import {
  ExtGridAlgoId,
  ExtGridCellType,
  generateMazeWithTrace,
  MazeAlgoId,
  MazeGenFrame,
  runExtendedGridPathfinding,
} from '../algorithms/algoGridAdvancedEngine';
import {
  drawGridVideoFrame,
  type NormalizedGridVideoStep,
  playGenericStepChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';
import { setLiveAlgoSnapshot } from '../algoLiveSnapshotStore';

const ROWS = 13;
const COLS = 25;

type BrushMode =
  | 'wall'
  | 'weight'
  | 'oneway_e'
  | 'oneway_w'
  | 'oneway_s'
  | 'oneway_n'
  | 'portal_a'
  | 'portal_b'
  | 'erase'
  | 'start'
  | 'goal';

function makeDefaultGrid(): ExtGridCellType[][] {
  const g: ExtGridCellType[][] = Array.from({ length: ROWS }, () =>
    Array<ExtGridCellType>(COLS).fill(0),
  );
  for (let r = 2; r <= 10; r++) g[r][8] = 1;
  g[2][8] = 0;
  for (let r = 2; r <= 10; r++) g[r][16] = 1;
  g[10][16] = 0;
  for (let r = 4; r <= 8; r++) {
    for (let c = 11; c <= 13; c++) g[r][c] = 2;
  }
  return g;
}

export const GridPathfindingTab: React.FC = () => {
  const [grid, setGrid] = useState<ExtGridCellType[][]>(() => makeDefaultGrid());
  const prevGridRef = useRef<ExtGridCellType[][] | null>(null);
  const [previousGridSnap, setPreviousGridSnap] = useState<ExtGridCellType[][] | null>(null);

  const [start, setStart] = useState<GridCoord>({ r: 6, c: 2 });
  const [goal, setGoal] = useState<GridCoord>({ r: 6, c: 22 });
  const [brush, setBrush] = useState<BrushMode>('wall');
  const [mouseDown, setMouseDown] = useState<boolean>(false);

  const [algo, setAlgo] = useState<ExtGridAlgoId | 'turn_penalty'>('astar');
  const [turnPenalty, setTurnPenalty] = useState<number>(3);
  const [heuristic, setHeuristic] = useState<GridHeuristicId>('manhattan');
  const [allowDiagonal, setAllowDiagonal] = useState<boolean>(false);

  // Maze generator with traced playback
  const [mazeAlgo, setMazeAlgo] = useState<MazeAlgoId>('backtracker');
  const [mazeFrames, setMazeFrames] = useState<MazeGenFrame[] | null>(null);
  const [mazeFrameIdx, setMazeFrameIdx] = useState<number>(0);

  const [stepIdx, setStepIdx] = useState<number>(99999);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(45);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [showCustomSandbox, setShowCustomSandbox] = useState<boolean>(false);
  const [customGridCode, setCustomGridCode] = useState<string>(CUSTOM_GRID_TEMPLATES[0].code);
  const [customGridActive, setCustomGridActive] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  const displayGrid = mazeFrames ? mazeFrames[Math.min(mazeFrameIdx, mazeFrames.length - 1)]?.grid ?? grid : grid;

  useEffect(() => {
    setLiveAlgoSnapshot('grid2d', {
      kind: 'grid',
      algo,
      grid,
      start,
      goal,
      heuristic,
      allowDiagonal,
      turnPenalty,
    });
  }, [algo, grid, start, goal, heuristic, allowDiagonal, turnPenalty]);

  const turnRes = useMemo(
    () => (algo === 'turn_penalty' ? runTurnPenaltyGridPathfinding(grid, start, goal, turnPenalty) : null),
    [algo, grid, start, goal, turnPenalty],
  );

  const customGridOut = useMemo(
    () => (customGridActive ? runCustomGridSandbox(grid, start, goal, customGridCode) : null),
    [customGridActive, grid, start, goal, customGridCode],
  );

  const res = useMemo(() => {
    const base = runExtendedGridPathfinding(
      grid,
      start,
      goal,
      algo === 'turn_penalty' ? 'dijkstra' : algo,
      heuristic,
      allowDiagonal,
      previousGridSnap,
    );
    if (customGridActive && customGridOut && customGridOut.steps.length > 0) {
      return {
        ...base,
        found: customGridOut.finalPath.length > 0,
        steps: customGridOut.steps,
        finalPath: customGridOut.finalPath,
        pathLength: Math.max(0, customGridOut.finalPath.length - 1),
        visitedCount: customGridOut.steps[customGridOut.steps.length - 1]?.visitedKeys.length ?? 0,
        note: customGridOut.error ? `Erreur Perso : ${customGridOut.error}` : 'Exécution du script Grille personnalisé.',
      };
    }
    return base;
  }, [grid, start, goal, algo, heuristic, allowDiagonal, previousGridSnap, customGridActive, customGridOut]);

  // Instant comparison across 6 grid algorithms on the same grid
  const comparison = useMemo(() => {
    const algos: Array<{ id: ExtGridAlgoId; label: string }> = [
      { id: 'astar', label: `A* (${heuristic})` },
      { id: 'jps', label: 'Jump Point Search (JPS)' },
      { id: 'idastar', label: 'IDA* (mémoire bornée)' },
      { id: 'dstar_lite', label: 'D* Lite (dynamique)' },
      { id: 'dijkstra', label: 'Dijkstra (pondéré)' },
      { id: 'bfs', label: 'BFS (non pondéré)' },
    ];
    return algos.map((a) => ({
      ...a,
      out: runExtendedGridPathfinding(grid, start, goal, a.id, heuristic, allowDiagonal, previousGridSnap),
    }));
  }, [grid, start, goal, heuristic, allowDiagonal, previousGridSnap]);

  const maxStep = Math.max(0, (turnRes ? turnRes.steps.length : res.steps.length) - 1);
  const safeStep = Math.min(stepIdx, maxStep);
  const currentStep = turnRes ? null : res.steps[safeStep];
  const currentTurnStep = turnRes ? turnRes.steps[safeStep] : null;

  // Animate maze carving frames when active
  useEffect(() => {
    if (!mazeFrames) return;
    const maxIdx = mazeFrames.length - 1;
    if (mazeFrameIdx >= maxIdx) {
      setGrid(mazeFrames[maxIdx].grid);
      setMazeFrames(null);
      setStepIdx(0);
      setPlaying(true);
      return;
    }
  }, [mazeFrames, mazeFrameIdx]);

  useEffect(() => {
    if (!mazeFrames || mazeFrames.length <= 1) return;
    const maxIdx = mazeFrames.length - 1;
    const id = window.setInterval(() => {
      setMazeFrameIdx((i) => Math.min(maxIdx, i + 1));
    }, 28);
    return () => window.clearInterval(id);
  }, [mazeFrames]);

  useEffect(() => {
    if (playing && !mazeFrames && safeStep >= maxStep) {
      setPlaying(false);
    }
  }, [playing, mazeFrames, safeStep, maxStep]);

  useEffect(() => {
    if (!playing || mazeFrames || maxStep <= 0) return;
    const id = window.setInterval(() => {
      setStepIdx((c) => Math.min(maxStep, c + 1));
    }, speedMs);
    return () => window.clearInterval(id);
  }, [playing, maxStep, speedMs, mazeFrames]);

  useEffect(() => {
    if (!soundEnabled || mazeFrames || maxStep <= 0) return;
    playGenericStepChime(safeStep, maxStep + 1, 'classic', Math.max(40, speedMs));
  }, [safeStep, soundEnabled, mazeFrames, maxStep, speedMs]);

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

  const visitedSet = useMemo(
    () => new Set(currentTurnStep ? currentTurnStep.visited : currentStep?.visitedKeys ?? []),
    [currentStep, currentTurnStep],
  );
  const bwdVisitedSet = useMemo(
    () => new Set(currentStep?.backwardVisitedKeys ?? []),
    [currentStep],
  );
  const frontierSet = useMemo(
    () => new Set(currentTurnStep ? currentTurnStep.frontier : currentStep?.frontierKeys ?? []),
    [currentStep, currentTurnStep],
  );
  const pathSet = useMemo(
    () => new Set(currentTurnStep ? currentTurnStep.path : currentStep?.pathKeys ?? []),
    [currentStep, currentTurnStep],
  );
  const turnCellsSet = useMemo(
    () => new Set(currentTurnStep ? currentTurnStep.turnCells : []),
    [currentTurnStep],
  );
  const jumpSet = useMemo(() => new Set(currentStep?.jumpPointKeys ?? []), [currentStep]);
  const replanSet = useMemo(() => new Set(currentStep?.replannedKeys ?? []), [currentStep]);

  const loadGridEdgeCase = (kind: GridEdgeCaseId) => {
    setMazeFrames(null);
    setPreviousGridSnap(null);
    const ec = generateGridEdgeCase(kind, ROWS, COLS);
    setGrid(ec.grid);
    setStart(ec.start);
    setGoal(ec.goal);
    if (kind === 'turn_penalty_showcase') {
      setAlgo('turn_penalty');
      setTurnPenalty(4);
    }
    setStepIdx(99999);
    setPlaying(false);
  };

  const applyBrush = (r: number, c: number) => {
    if (mazeFrames) setMazeFrames(null);
    if (brush === 'start') {
      if (r === goal.r && c === goal.c) return;
      setStart({ r, c });
      setGrid((prev) => {
        const next = prev.map((row) => [...row]);
        next[r][c] = 0;
        return next;
      });
      return;
    }
    if (brush === 'goal') {
      if (r === start.r && c === start.c) return;
      setGoal({ r, c });
      setGrid((prev) => {
        const next = prev.map((row) => [...row]);
        next[r][c] = 0;
        return next;
      });
      return;
    }
    if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) return;

    const valMap: Record<Exclude<BrushMode, 'start' | 'goal'>, ExtGridCellType> = {
      wall: 1,
      weight: 2,
      oneway_e: 3,
      oneway_w: 4,
      oneway_s: 5,
      oneway_n: 6,
      portal_a: 7,
      portal_b: 8,
      erase: 0,
    };
    const val = valMap[brush];

    setGrid((prev) => {
      if (prev[r][c] === val) return prev;
      prevGridRef.current = prev.map((row) => [...row]);
      setPreviousGridSnap(prevGridRef.current);
      const next = prev.map((row) => [...row]);
      next[r][c] = val;
      return next;
    });
    if (algo === 'dstar_lite') {
      setStepIdx(99999);
      setPlaying(false);
    }
  };

  const launchTracedMaze = (mAlgo: MazeAlgoId) => {
    setMazeAlgo(mAlgo);
    setPlaying(false);
    const { frames } = generateMazeWithTrace(ROWS, COLS, start, goal, mAlgo);
    setMazeFrames(frames);
    setMazeFrameIdx(0);
    setPreviousGridSnap(null);
  };

  const loadPortalsDemo = () => {
    const g: ExtGridCellType[][] = Array.from({ length: ROWS }, () =>
      Array<ExtGridCellType>(COLS).fill(0),
    );
    // Solid dividing wall requiring portal jump + one-way highway
    for (let r = 0; r < ROWS; r++) g[r][12] = 1;
    g[3][6] = 7; // Portal A entry
    g[9][18] = 7; // Portal A exit
    for (let c = 14; c <= 17; c++) g[6][c] = 3; // One-way East corridor
    setGrid(g);
    setPreviousGridSnap(null);
    setStepIdx(0);
    setPlaying(true);
  };

  const normalizedGridSteps: NormalizedGridVideoStep[] = useMemo(() => {
    if (turnRes) {
      return turnRes.steps.map((s) => ({
        currentKey: s.current,
        visitedKeys: s.visited,
        frontierKeys: s.frontier,
        pathKeys: s.path,
        turnCells: s.turnCells,
        action: s.action,
      }));
    }
    return res.steps.map((s) => ({
      currentKey: gridKey(s.current.r, s.current.c),
      visitedKeys: s.visitedKeys,
      backwardVisitedKeys: s.backwardVisitedKeys,
      meetingKey: s.meetingKey,
      frontierKeys: s.frontierKeys,
      pathKeys: s.pathKeys,
      jumpPointKeys: s.jumpPointKeys,
      action: s.action,
      detail: `g=${s.g} · h=${s.h} · f=${s.f} — ${s.action}`,
    }));
  }, [turnRes, res.steps]);

  const renderGridVideo = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      idx: number,
      subProgress: number,
      finaleRatio: number,
      palette: VideoPalette,
      options: BaseVideoExportOptions,
    ) => {
      const st = normalizedGridSteps[Math.min(normalizedGridSteps.length - 1, Math.max(0, idx))];
      if (!st) return;
      drawGridVideoFrame(ctx, width, height, palette, {
        grid,
        start,
        goal,
        step: st,
        stepIdx: idx,
        totalSteps: normalizedGridSteps.length,
        subProgress,
        finaleRatio,
        options,
      });
    },
    [grid, start, goal, normalizedGridSteps],
  );

  return (
    <div
      className="space-y-4 text-xs"
      onMouseUp={() => setMouseDown(false)}
      onMouseLeave={() => setMouseDown(false)}
    >
      {/* Controls & Brushes */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">
              Pathfinding Grille 2D — A*, JPS, IDA*, D* Lite, Sens Unique &amp; Portails
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['astar', 'A*'],
                ['bi_astar', 'A* Bidir. (2 Fronts)'],
                ['jps', 'JPS (Jump Point)'],
                ['idastar', 'IDA*'],
                ['dstar_lite', 'D* Lite (Dyn.)'],
                ['turn_penalty', 'Pénalité Virage'],
                ['dijkstra', 'Dijkstra'],
                ['bfs', 'BFS'],
                ['greedy', 'Greedy'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAlgo(id);
                  setStepIdx(id === 'dstar_lite' || id === 'turn_penalty' ? 99999 : 0);
                  setPlaying(id !== 'dstar_lite' && id !== 'turn_penalty');
                }}
                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  algo === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowCustomSandbox((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                showCustomSandbox || customGridActive
                  ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-200 hover:bg-slate-800'
              }`}
              title="Écrire votre propre pathfinding JavaScript sur cette grille 2D"
            >
              <Terminal className="w-3.5 h-3.5" />
              Mon Code
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
              title="Exporter l'animation de la grille 2D en vidéo HD / 2K / 4K"
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
          </div>
        </div>

        {/* Drawing brushes (incl. one-way & portals) */}
        {showCustomSandbox && (
          <div className="space-y-2">
            <CodeSandboxEditor
              domain="grid"
              code={customGridCode}
              onChange={setCustomGridCode}
              templates={CUSTOM_GRID_TEMPLATES}
              onRun={() => {
                setCustomGridActive(true);
                setStepIdx(0);
                setPlaying(true);
              }}
              runLabel="Exécuter sur la grille 2D"
              error={customGridOut?.error}
              errorLine={customGridOut?.errorLine}
              apiHint="API Grille : rows, cols, start, goal, isWall(r,c), cost(r,c), neighbors(r,c), visit(r,c), frontier(r,c), setPath(cells)"
            />
            {customGridActive && (
              <button
                type="button"
                onClick={() => setCustomGridActive(false)}
                className="px-2.5 py-1 rounded bg-slate-900 border border-white/15 font-mono text-[10.5px] text-slate-300 cursor-pointer"
              >
                Revenir à l’algorithme intégré ({algo.toUpperCase()})
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['wall', 'Mur', Square],
                ['weight', 'Lourd ×5', Mountain],
                ['oneway_e', 'Sens →', Compass],
                ['oneway_w', 'Sens ←', Compass],
                ['oneway_s', 'Sens ↓', Compass],
                ['oneway_n', 'Sens ↑', Compass],
                ['portal_a', 'Portail A', Sparkles],
                ['portal_b', 'Portail B', Sparkles],
                ['erase', 'Gomme', Eraser],
                ['start', 'Départ (S)', Compass],
                ['goal', 'Arrivée (G)', Flag],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBrush(id)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer ${
                  brush === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3 h-3" />
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowCustomSandbox((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                showCustomSandbox || customGridActive
                  ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-200 hover:bg-slate-800'
              }`}
              title="Écrire votre propre pathfinding JavaScript sur cette grille 2D"
            >
              <Terminal className="w-3.5 h-3.5" />
              Mon Code
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
              title="Exporter l'animation de la grille 2D en vidéo HD / 2K / 4K"
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
          </div>
        </div>

        {/* Heuristic, Diagonal & 3 Traced Maze Generators */}
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={heuristic}
              onChange={(e) => setHeuristic(e.target.value as GridHeuristicId)}
              className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white cursor-pointer"
            >
              <option value="manhattan">Heuristique : Manhattan</option>
              <option value="euclidean">Heuristique : Euclidienne</option>
              <option value="chebyshev">Heuristique : Chebyshev</option>
            </select>
            <button
              type="button"
              onClick={() => setAllowDiagonal((d) => !d)}
              className={`px-2.5 py-1 rounded border cursor-pointer ${
                allowDiagonal
                  ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
            >
              Diagonales : {allowDiagonal ? 'OUI (8 dir.)' : 'NON (4 dir.)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Labyrinthes (animés) :</span>
            {(
              [
                ['backtracker', 'Backtracker DFS'],
                ['prim', 'Prim Grille'],
                ['wilson', 'Wilson (Aléat.)'],
              ] as const
            ).map(([mId, lbl]) => (
              <button
                key={mId}
                type="button"
                onClick={() => launchTracedMaze(mId)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                  mazeAlgo === mId && mazeFrames
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
                }`}
              >
                <Shuffle className="w-3 h-3" />
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={loadPortalsDemo}
              className="px-2 py-1 rounded bg-[#e5484d]/20 hover:bg-[#e5484d]/30 border border-[#e5484d]/50 text-[#ff8a8a] cursor-pointer"
            >
              Démo Portails + Sens unique
            </button>
            <button
              type="button"
              onClick={() => {
                setMazeFrames(null);
                setPreviousGridSnap(null);
                setGrid(Array.from({ length: ROWS }, () => Array<ExtGridCellType>(COLS).fill(0)));
                setStepIdx(99999);
                setPlaying(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Vider
            </button>
          </div>
        </div>

        {/* Turn-Penalty controls + Edge-Case 1-click scenarios */}
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[#ff8a8a] font-semibold">
              <Bug className="w-3.5 h-3.5" />
              Cas limites :
            </span>
            {(
              [
                ['no_path_walled', 'Sans chemin'],
                ['bottleneck_corridor', 'Double goulot'],
                ['spiral_trap', 'Piège U (Greedy)'],
                ['turn_penalty_showcase', 'Test Virages Zig-Zag'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => loadGridEdgeCase(k)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
              >
                {lbl}
              </button>
            ))}
          </div>

          {algo === 'turn_penalty' && turnRes && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <CornerDownRight className="w-3.5 h-3.5 text-[#e5484d]" />
                Coût par virage 90° :
              </span>
              {[0, 1, 2, 4, 8].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setTurnPenalty(p);
                    setStepIdx(99999);
                  }}
                  className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                    turnPenalty === p ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  +{p}
                </button>
              ))}
              <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {turnRes.found
                  ? `${turnRes.turnCount} virage(s) · ${turnRes.stepCount} pas · coût ${turnRes.totalCost} (${turnRes.turnsSaved} virage(s) évités vs p=0)`
                  : 'Bloqué'}
              </span>
            </div>
          )}
        </div>

        {res.note && algo !== 'turn_penalty' && (
          <div className="p-2 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-300">
            {res.note}
          </div>
        )}

        {/* Interactive Grid */}
        <div className="overflow-x-auto pb-1 select-none">
          <div
            className="inline-grid gap-[2px] p-2 rounded-xl bg-[#0a0c12] border border-white/10"
            style={{ gridTemplateColumns: `repeat(${COLS}, minmax(22px, 1fr))` }}
          >
            {displayGrid.map((row, r) =>
              row.map((cell, c) => {
                const k = gridKey(r, c);
                const isStart = r === start.r && c === start.c;
                const isGoal = r === goal.r && c === goal.c;
                const isPath = !mazeFrames && pathSet.has(k);
                const isTurnPivot = !mazeFrames && turnCellsSet.has(k);
                const isCur =
                  !mazeFrames &&
                  (currentTurnStep
                    ? currentTurnStep.current === k
                    : Boolean(currentStep && currentStep.current.r === r && currentStep.current.c === c));
                const isVis = !mazeFrames && visitedSet.has(k);
                const isBwdVis = !mazeFrames && bwdVisitedSet.has(k);
                const isMeeting = !mazeFrames && currentStep?.meetingKey === k;
                const isFront = !mazeFrames && frontierSet.has(k);
                const isJump = !mazeFrames && jumpSet.has(k);
                const isReplan = !mazeFrames && replanSet.has(k);

                let bg = 'bg-slate-900/90 border-white/5 text-slate-500';
                let label = '';
                if (cell === 3) label = '→';
                else if (cell === 4) label = '←';
                else if (cell === 5) label = '↓';
                else if (cell === 6) label = '↑';
                else if (cell === 7) label = 'P1';
                else if (cell === 8) label = 'P2';
                else if (cell === 2) label = '5';

                if (isStart) {
                  bg = 'bg-white border-white text-slate-950 font-extrabold';
                  label = 'S';
                } else if (isGoal) {
                  bg = 'bg-[#e5484d] border-white text-white font-extrabold';
                  label = 'G';
                } else if (cell === 1) {
                  bg = 'bg-slate-700 border-slate-600';
                } else if (isTurnPivot) {
                  bg = 'bg-blue-600 border-white text-white font-extrabold';
                  label = '↰';
                } else if (isMeeting) {
                  bg = 'bg-blue-600 border-white text-white font-extrabold';
                  label = '✦';
                } else if (isPath) {
                  bg = 'bg-[#e5484d] border-[#ff8a8a] text-white font-bold';
                } else if (cell === 7 || cell === 8) {
                  bg = 'bg-[#e5484d]/30 border-[#e5484d] text-white font-bold';
                } else if (isJump) {
                  bg = 'bg-white/25 border-white text-white font-bold';
                } else if (isReplan) {
                  bg = 'bg-[#e5484d]/25 border-[#ff8a8a] text-white';
                } else if (isCur) {
                  bg = 'bg-[#ff8a8a] border-white text-slate-950';
                } else if (isFront) {
                  bg = 'bg-[#e5484d]/30 border-[#e5484d]/70';
                } else if (isBwdVis) {
                  bg = 'bg-blue-600/35 border-blue-400/70 text-blue-200';
                } else if (isVis) {
                  bg = cell === 2 ? 'bg-slate-700/70 border-slate-500' : 'bg-slate-800 border-slate-700';
                } else if (cell >= 3 && cell <= 6) {
                  bg = 'bg-slate-800 border-white/25 text-slate-200 font-bold';
                } else if (cell === 2) {
                  bg = 'bg-zinc-800 border-zinc-600 text-zinc-400';
                }

                return (
                  <button
                    key={k}
                    type="button"
                    onMouseDown={() => {
                      setMouseDown(true);
                      applyBrush(r, c);
                    }}
                    onMouseEnter={() => {
                      if (mouseDown) applyBrush(r, c);
                    }}
                    className={`w-6 h-6 rounded-[3px] border text-[9.5px] font-mono flex items-center justify-center cursor-pointer transition-colors ${bg}`}
                    title={`(${r}, ${c})`}
                  >
                    {label}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {/* Playback bar */}
        <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(0);
              }}
              className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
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
              {playing ? 'Pause' : 'Animer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx((x) => Math.min(maxStep, x + 1));
              }}
              className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"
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
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-white font-bold ml-1">
              {mazeFrames
                ? `Creusement labyrinthe : ${mazeFrameIdx}/${mazeFrames.length - 1}`
                : `Pas ${safeStep} / ${maxStep}`}
            </span>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-mono text-[10.5px] font-semibold cursor-pointer ${
                soundEnabled ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Son
            </button>
            {!mazeFrames && (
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
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
            <span>
              {mazeFrames
                ? mazeFrames[mazeFrameIdx]?.action
                : currentTurnStep
                ? currentTurnStep.action
                : currentStep?.action ?? (res.found ? 'Trouvé' : 'Aucun chemin')}
            </span>
            <select
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-300"
            >
              <option value={140}>Lent</option>
              <option value={45}>Normal</option>
              <option value={15}>Ultra rapide</option>
            </select>
          </div>
        </div>
      </div>

      {/* Comparison Table (6 algos) + Expanded / IDA* Threshold Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <div className="font-bold text-white">Comparatif en direct des algorithmes sur cette grille</div>
          <div className="overflow-auto rounded-lg border border-white/10">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-2.5 py-1.5">Algorithme</th>
                  <th className="px-2.5 py-1.5">Statut</th>
                  <th className="px-2.5 py-1.5">Nœuds</th>
                  <th className="px-2.5 py-1.5">Sauts</th>
                  <th className="px-2.5 py-1.5">Coût</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {comparison.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      setAlgo(row.id);
                      setStepIdx(99999);
                    }}
                    className={`cursor-pointer ${
                      row.id === algo ? 'bg-[#e5484d]/15' : 'hover:bg-slate-900/60'
                    }`}
                  >
                    <td className="px-2.5 py-1.5 font-bold text-white">{row.label}</td>
                    <td className="px-2.5 py-1.5 text-slate-300">{row.out.found ? 'Trouvé' : 'Bloqué'}</td>
                    <td className="px-2.5 py-1.5 text-[#ff8a8a] font-bold">{row.out.visitedCount}</td>
                    <td className="px-2.5 py-1.5 text-slate-200">{row.out.pathLength}</td>
                    <td className="px-2.5 py-1.5 text-white font-bold">{row.out.totalCost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <div className="font-bold text-white">
            {algo === 'idastar'
              ? 'Passes à seuil croissant IDA* (mémoire bornée)'
              : 'Tableau des cases explorées (g, h, f = g + h)'}
          </div>
          <div className="overflow-auto max-h-60 rounded-lg border border-white/10">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                <tr>
                  <th className="px-2 py-1">#</th>
                  <th className="px-2 py-1">(r, c)</th>
                  <th className="px-2 py-1">g</th>
                  <th className="px-2 py-1">h</th>
                  <th className="px-2 py-1">f</th>
                  <th className="px-2 py-1">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {res.expandedLog.slice(0, 140).map((row) => (
                  <tr
                    key={row.step}
                    onClick={() => {
                      setPlaying(false);
                      setStepIdx(Math.min(maxStep, row.step - 1));
                    }}
                    className="hover:bg-slate-900/60 cursor-pointer"
                  >
                    <td className="px-2 py-1 text-slate-500">{row.step}</td>
                    <td className="px-2 py-1 text-white font-bold">
                      ({row.r}, {row.c})
                    </td>
                    <td className="px-2 py-1 text-slate-300">{row.g}</td>
                    <td className="px-2 py-1 text-slate-400">{row.h}</td>
                    <td className="px-2 py-1 text-[#ff8a8a] font-bold">{row.f}</td>
                    <td className="px-2 py-1 text-slate-400">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`grid_${algo}`}
        defaultTitle={`Grille 2D — ${algo === 'turn_penalty' ? `Pénalité Virage (+${turnPenalty})` : algo === 'bi_astar' ? 'A* Bidirectionnel' : algo.toUpperCase()}`}
        defaultSubtitle={`Grille ${ROWS}×${COLS} · Heuristique ${heuristic} · ${allowDiagonal ? '8 directions' : '4 directions'}`}
        totalSteps={normalizedGridSteps.length}
        outroSummary={
          turnRes
            ? [
                `Résultat : ${turnRes.found ? `Chemin trouvé (${turnRes.stepCount} pas)` : 'Aucun chemin possible'}`,
                `Virages optimisés : ${turnRes.turnCount} virage(s) (${turnRes.turnsSaved} économisé(s) vs standard)`,
                `Coût total : ${turnRes.totalCost} · ${turnRes.visitedCount} cases explorées`,
                'Usage clé : Robotique mobile, drones & trajectoires à faible inertie',
              ]
            : [
                `Résultat : ${res.found ? `Chemin trouvé (${res.pathLength} pas · coût ${res.totalCost})` : 'Aucun chemin atteignable'}`,
                `Exploration : ${res.visitedCount} cases visitées sur ${ROWS * COLS} (${Math.round((res.visitedCount / (ROWS * COLS)) * 100)}% de la grille)`,
                `Guidage : ${algo === 'bi_astar' ? '2 fronts convergents (source + cible)' : algo === 'jps' ? 'Sauts symétriques (Jump Point Search)' : algo === 'idastar' ? 'Seuils itératifs à mémoire bornée O(d)' : algo === 'dstar_lite' ? 'Replanification incrémentale dynamique' : `Heuristique ${heuristic} (${allowDiagonal ? '8 dir.' : '4 dir.'})`}`,
                'Usage clé : Navigation GPS, jeux vidéo & robotique autonome',
              ]
        }
        renderFrame={renderGridVideo}
      />
    </div>
  );
};

export default GridPathfindingTab;

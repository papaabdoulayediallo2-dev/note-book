import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link2,
  Network,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StepBack,
  StepForward,
  Table2,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AlgoEmbedPayload } from '../../algo-studio/algoLiveSnapshotStore';
import {
  GRAPH_ALGO_META,
  isEdgeDirected,
  runGraphAlgorithm,
  type GraphAlgoId,
  type GraphEdge,
  type GraphNode,
} from '../../algo-studio/algorithms/algoGraphEngine';
import {
  ADV_GRAPH_ALGO_META,
  runAdvancedGraphAlgorithm,
  type AdvancedGraphAlgoId,
} from '../../algo-studio/algorithms/algoGraphAdvancedEngine';
import {
  EXPERT_GRAPH_ALGO_META,
  runExpertGraphAlgorithm,
  type ExpertGraphAlgoId,
  type ExpertGraphTraceResult,
} from '../../algo-studio/algorithms/algoGraphExpertEngine';
import {
  buildHeapTrace,
  buildTreeTrace,
  gridKey,
  runSortAlgorithm,
  SORT_ALGO_META,
  type GridHeuristicId,
  type SortAlgoId,
} from '../../algo-studio/algorithms/algoGridAndSortEngine';
import { buildTrackedSortFrames } from '../../algo-studio/algorithms/algoSortSyncEngine';
import {
  EXT_SORT_META,
  runExtendedSort,
  type ExtendedSortAlgoId,
} from '../../algo-studio/algorithms/algoSortExtendedEngine';
import {
  ADV_SORT_META,
  runAdvancedSort,
  type AdvSortAlgoId,
} from '../../algo-studio/algorithms/algoStructuresEngine';
import {
  runExtendedGridPathfinding,
  type ExtGridAlgoId,
  type ExtGridCellType,
} from '../../algo-studio/algorithms/algoGridAdvancedEngine';
import { runTurnPenaltyGridPathfinding } from '../../algo-studio/algorithms/algoPlanningGeomEngine';
import {
  type ArchIconStyle,
  onIconAssetLoaded,
  preloadScenarioIcons,
} from '../../algo-studio/systemDesign/algoSystemDesignIconLoader';
import {
  computeStoryboardStageRect,
  drawSystemDesignVideoFrame,
  getScenarioTotalSteps,
} from '../../algo-studio/systemDesign/algoSystemDesignRenderer';
import type { StoryboardNode } from '../../algo-studio/systemDesign/algoSystemDesignTypes';
import {
  type BaseVideoExportOptions,
  resolveVideoPalette,
} from '../../algo-studio/mediaVideo/algoVideoExporter';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface AlgoBlockViewProps {
  code: string;
  blockKey: string;
  theme: NotesThemePreset;
  onChangeCode?: (nextCode: string) => void;
}

function parseAlgoPayload(raw: string): AlgoEmbedPayload | null {
  try {
    const parsed = JSON.parse(raw.trim()) as AlgoEmbedPayload;
    if (parsed && typeof parsed === 'object' && 'kind' in parsed) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export const AlgoBlockView: React.FC<AlgoBlockViewProps> = ({ code, blockKey, theme, onChangeCode }) => {
  const parsedProp = useMemo(() => parseAlgoPayload(code), [code]);
  const [payload, setPayload] = useState<AlgoEmbedPayload | null>(() => parsedProp);
  const payloadRef = useRef<AlgoEmbedPayload | null>(parsedProp);
  useEffect(() => {
    setPayload(parsedProp);
    payloadRef.current = parsedProp;
  }, [parsedProp]);

  const commitPayload = (next: AlgoEmbedPayload, persist = true) => {
    payloadRef.current = next;
    setPayload(next);
    if (persist && onChangeCode) {
      onChangeCode(JSON.stringify(next));
    }
  };

  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sortMotion, setSortMotion] = useState<'physical' | 'instant'>(() =>
    parsedProp?.kind === 'sort' && parsedProp.motionMode === 'instant' ? 'instant' : 'physical',
  );
  const [showTable, setShowTable] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedGraphNodeId, setSelectedGraphNodeId] = useState<string | null>(null);
  const [selectedGraphEdgeId, setSelectedGraphEdgeId] = useState<string | null>(null);
  const [edgeConnectFrom, setEdgeConnectFrom] = useState<string | null>(null);
  const [selectedSdNodeId, setSelectedSdNodeId] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const nodeDragRef = useRef<{
    active: boolean;
    moved: boolean;
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    scaleX: number;
    scaleY: number;
  } | null>(null);
  const sdNodeDragRef = useRef<{
    active: boolean;
    moved: boolean;
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    stagePxW: number;
    stagePxH: number;
  } | null>(null);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  const [sdAssetTick, setSdAssetTick] = useState(0);
  const systemDesignCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Compute interactive traces cleanly from payload
  const graphTrace = useMemo<ExpertGraphTraceResult | null>(() => {
    if (!payload || payload.kind !== 'graph') return null;
    try {
      if (payload.algo in EXPERT_GRAPH_ALGO_META) {
        return runExpertGraphAlgorithm(payload.graph, payload.algo as ExpertGraphAlgoId, payload.sourceId, payload.targetId);
      }
      if (payload.algo in ADV_GRAPH_ALGO_META) {
        return runAdvancedGraphAlgorithm(
          payload.graph,
          payload.algo as AdvancedGraphAlgoId,
          payload.sourceId,
          payload.targetId,
          payload.yenK ?? 3,
        );
      }
      return runGraphAlgorithm(payload.graph, payload.algo as GraphAlgoId, payload.sourceId, payload.targetId);
    } catch {
      return null;
    }
  }, [payload]);

  const sortTrace = useMemo(() => {
    if (!payload || payload.kind !== 'sort') return null;
    try {
      if (payload.algo in EXT_SORT_META) return runExtendedSort(payload.values, payload.algo as ExtendedSortAlgoId);
      if (payload.algo in ADV_SORT_META) return runAdvancedSort(payload.values, payload.algo as AdvSortAlgoId);
      return runSortAlgorithm(payload.values, payload.algo as SortAlgoId);
    } catch {
      return null;
    }
  }, [payload]);

  const trackedSortFrames = useMemo(() => {
    if (!sortTrace) return [];
    return buildTrackedSortFrames(sortTrace.steps);
  }, [sortTrace]);

  useEffect(() => {
    if (payload?.kind === 'sort' && payload.motionMode) {
      setSortMotion(payload.motionMode);
    }
  }, [payload]);

  const gridTrace = useMemo(() => {
    if (!payload || payload.kind !== 'grid') return null;
    try {
      const g = payload.grid as ExtGridCellType[][];
      if (payload.algo === 'turn_penalty') {
        return runTurnPenaltyGridPathfinding(g, payload.start, payload.goal, payload.turnPenalty ?? 3);
      }
      return runExtendedGridPathfinding(
        g,
        payload.start,
        payload.goal,
        (payload.algo || 'astar') as ExtGridAlgoId,
        (payload.heuristic || 'manhattan') as GridHeuristicId,
        Boolean(payload.allowDiagonal),
      );
    } catch {
      return null;
    }
  }, [payload]);

  const treeTrace = useMemo(() => {
    if (!payload || payload.kind !== 'trees') return null;
    if (payload.mode === 'avl' || payload.mode === 'bst') {
      return { isTree: true as const, steps: buildTreeTrace(payload.values, payload.mode, payload.search) };
    }
    return {
      isTree: false as const,
      steps: buildHeapTrace(payload.values, payload.mode === 'min_heap' ? 'min' : 'max', 1),
    };
  }, [payload]);

  const totalSteps = useMemo(() => {
    if (graphTrace) return graphTrace.steps.length;
    if (sortTrace) return sortTrace.steps.length;
    if (gridTrace) return gridTrace.steps.length;
    if (treeTrace) return treeTrace.steps.length;
    if (payload?.kind === 'system_design') return Math.max(1, getScenarioTotalSteps(payload.scenario));
    if (payload?.kind === 'diagram' && payload.table) return payload.table.rows.length;
    return 0;
  }, [graphTrace, sortTrace, gridTrace, treeTrace, payload]);

  const maxStep = Math.max(0, totalSteps - 1);
  const safeStep = Math.min(stepIdx, maxStep);

  useEffect(() => {
    if (!payload || payload.kind !== 'system_design') return;
    let cancelled = false;
    const style: ArchIconStyle = payload.iconStyle ?? 'realistic_3d';
    void preloadScenarioIcons(payload.scenario, style).then(() => {
      if (!cancelled) setSdAssetTick((t) => (t + 1) % 100000);
    });
    const unsub = onIconAssetLoaded(() => {
      if (!cancelled) setSdAssetTick((t) => (t + 1) % 100000);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [payload]);

  useEffect(() => {
    if (!payload || payload.kind !== 'system_design') return;
    const canvas = systemDesignCanvasRef.current;
    if (!canvas) return;
    const cw = 960;
    const ch = 540;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hexClean = (theme.appBg || '#0f172a').replace('#', '');
    const rVal = parseInt(hexClean.slice(0, 2), 16) || 15;
    const gVal = parseInt(hexClean.slice(2, 4), 16) || 23;
    const bVal = parseInt(hexClean.slice(4, 6), 16) || 42;
    const isLight = (0.299 * rVal + 0.587 * gVal + 0.114 * bVal) > 145;

    const basePalette = resolveVideoPalette(
      isLight ? 'paper_light' : 'cryptinel_red',
      theme.accent || payload.scenario.accentHex,
    );
    const palette = {
      ...basePalette,
      bg: theme.appBg,
      cardBg: theme.cardBg,
      headerBg: theme.cardBg,
      border: theme.border,
      text: theme.heading,
      mutedText: theme.muted,
      accent: theme.accent,
      accentSoft: theme.accentSoft,
    };
    const opts: BaseVideoExportOptions = {
      format: 'youtube_16_9',
      quality: 'hd_1080',
      fps: 60,
      bitrateMbps: 16,
      encodeMode: 'webcodecs_mp4',
      includeIntroOutro: false,
      includeCallouts: true,
      includeSubtitles: true,
      targetDurationSec: payload.scenario.defaultDurationSec ?? 15,
      theme: isLight ? 'paper_light' : 'cryptinel_red',
      includeSound: false,
      soundProfile: 'classic',
      title: payload.scenario.title,
      subtitle: payload.scenario.subtitle,
      watermark: 'Note-Book',
      lang: 'fr',
      introTag: 'ARCHITECTURE INTERACTIVE',
    };
    drawSystemDesignVideoFrame(ctx, cw, ch, palette, payload.scenario, safeStep, 0.99, -1, opts, {
      iconStyle: payload.iconStyle ?? 'realistic_3d',
      selectedNodeId: selectedSdNodeId,
    });
  }, [payload, safeStep, sdAssetTick, theme, selectedSdNodeId]);

  useEffect(() => {
    if (!playing || totalSteps <= 1) return;
    const delay =
      payload?.kind === 'sort'
        ? 220
        : payload?.kind === 'grid'
          ? 80
          : payload?.kind === 'system_design'
            ? 1400
            : 620;
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= maxStep) {
          setPlaying(false);
          return maxStep;
        }
        return prev + 1;
      });
    }, delay);
    return () => window.clearInterval(id);
  }, [playing, totalSteps, maxStep, payload?.kind]);

  if (!payload) {
    return (
      <div
        className="rounded-xl border p-3 my-2 text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
      >
        Bloc algorithmique invalide.
      </div>
    );
  }

  const title =
    payload.kind === 'graph'
      ? (GRAPH_ALGO_META[payload.algo as GraphAlgoId]?.name ||
          ADV_GRAPH_ALGO_META[payload.algo as AdvancedGraphAlgoId]?.name ||
          EXPERT_GRAPH_ALGO_META[payload.algo as ExpertGraphAlgoId]?.name ||
          payload.algo)
      : payload.kind === 'sort'
        ? (SORT_ALGO_META[payload.algo as SortAlgoId]?.name ||
            ADV_SORT_META[payload.algo as AdvSortAlgoId]?.name ||
            EXT_SORT_META[payload.algo as ExtendedSortAlgoId]?.name ||
            payload.algo)
        : payload.kind === 'grid'
          ? `Pathfinding Grille 2D · ${payload.algo.toUpperCase()}`
          : payload.kind === 'trees'
            ? `Arbre / Tas · ${payload.mode.toUpperCase()}`
            : payload.kind === 'system_design'
              ? `Architecture · ${payload.scenario.title}`
              : payload.title;

  const renderStepperControls = () => {
    if (totalSteps <= 1) return null;
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b text-[11px]"
        style={{ borderColor: theme.border, background: theme.appBg }}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
            className="p-1 rounded border cursor-pointer hover:opacity-80"
            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
            title="Début"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={safeStep <= 0}
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => Math.max(0, s - 1));
            }}
            className="p-1 rounded border cursor-pointer disabled:opacity-35 hover:opacity-80"
            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
            title="Étape précédente"
          >
            <StepBack className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!playing && safeStep >= maxStep) setStepIdx(0);
              setPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-white font-semibold cursor-pointer hover:opacity-90"
            style={{ background: theme.accent }}
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            disabled={safeStep >= maxStep}
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => Math.min(maxStep, s + 1));
            }}
            className="p-1 rounded border cursor-pointer disabled:opacity-35 hover:opacity-80"
            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
            title="Étape suivante"
          >
            <StepForward className="w-3 h-3" />
          </button>
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-[140px] max-w-xs">
          <input
            type="range"
            min={0}
            max={maxStep}
            value={safeStep}
            onChange={(e) => {
              setPlaying(false);
              setStepIdx(Number(e.target.value));
            }}
            className="w-full accent-rose-500 cursor-pointer"
          />
          <span className="font-mono text-[10.5px] shrink-0" style={{ color: theme.muted }}>
            {safeStep + 1}/{totalSteps}
          </span>
        </div>
      </div>
    );
  };

  const renderInteractiveSvgFrame = (inner: React.ReactNode, width = 720, height = 340) => (
    <div
      className="relative overflow-hidden rounded-lg border select-none"
      style={{ borderColor: theme.border, background: theme.appBg }}
      onWheel={(e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        setZoom((z) => Math.max(0.5, Math.min(3.2, Number((z + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2)))));
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        setPan({
          x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
          y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
        });
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
    >
      <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
        <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))} className="p-0.5 cursor-pointer" title="Zoom -"><ZoomOut className="w-3 h-3" /></button>
        <span className="font-mono px-1">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.2).toFixed(2))))} className="p-0.5 cursor-pointer" title="Zoom +"><ZoomIn className="w-3 h-3" /></button>
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-1 font-semibold cursor-pointer" style={{ color: theme.accent }}>1:1</button>
        )}
      </div>
      <div
        className="w-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing p-2"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} className="w-full max-h-[340px]">
          {inner}
        </svg>
      </div>
    </div>
  );

  return (
    <div
      className="my-2.5 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
    >
      {/* Header */}
      <div
        className="px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-[11px]"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px]"
            style={{ background: theme.accentSoft, color: theme.accent, border: `1px solid ${theme.accent}44` }}
          >
            <Network className="w-3 h-3" />
            Algo Interactif
          </span>
          <span className="font-bold truncate" style={{ color: theme.heading }}>
            {title}
          </span>
        </div>
        {graphTrace?.iterationTable && graphTrace.iterationTable.rows.length > 0 && (
          <button
            type="button"
            onClick={() => setShowTable((s) => !s)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
          >
            <Table2 className="w-3 h-3" style={{ color: theme.accent }} />
            {showTable ? 'Masquer tableau' : 'Afficher tableau'}
          </button>
        )}
      </div>

      {renderStepperControls()}

      <div className="p-3 space-y-3">
        {/* 1. GRAPH INTERACTIVE VIEW + DIRECT NODE/EDGE EDITOR */}
        {payload.kind === 'graph' && graphTrace && (() => {
          const step = graphTrace.steps[safeStep];
          const nodes = payload.graph.nodes;
          const xs = nodes.map((n) => n.x);
          const ys = nodes.map((n) => n.y);
          const minX = Math.min(...xs, 0) - 45;
          const maxX = Math.max(...xs, 400) + 45;
          const minY = Math.min(...ys, 0) - 45;
          const maxY = Math.max(...ys, 280) + 45;
          const spanX = Math.max(220, maxX - minX);
          const spanY = Math.max(160, maxY - minY);
          const sx = (x: number) => 20 + ((x - minX) / spanX) * 680;
          const sy = (y: number) => 20 + ((y - minY) / spanY) * 300;
          const nodeMap = new Map(nodes.map((n) => [n.id, n]));
          const visitedSet = new Set(step?.visitedNodes ?? []);
          const frontierSet = new Set(step?.frontierNodes ?? []);
          const pathNodeSet = new Set(step?.pathNodeIds ?? []);
          const pathEdgeSet = new Set(step?.pathEdgeIds ?? []);
          const activeEdgeSet = new Set(step?.activeEdgeIds ?? []);
          const selectedEdgeSet = new Set(step?.selectedEdgeIds ?? []);

          const addNewNode = () => {
            const nextNum = nodes.length + 1;
            const id = `N${Date.now().toString(36).slice(-3)}_${nextNum}`;
            const label = String.fromCharCode(65 + (nodes.length % 26)) + (nodes.length >= 26 ? `${Math.floor(nodes.length / 26)}` : '');
            const centerX = nodes.reduce((acc, n) => acc + n.x, 0) / Math.max(1, nodes.length);
            const centerY = nodes.reduce((acc, n) => acc + n.y, 0) / Math.max(1, nodes.length);
            const angle = (nodes.length * 1.1) % (Math.PI * 2);
            const newNode: GraphNode = {
              id,
              label,
              x: Math.round(centerX + Math.cos(angle) * 75),
              y: Math.round(centerY + Math.sin(angle) * 60),
            };
            commitPayload({
              ...payload,
              graph: { ...payload.graph, nodes: [...nodes, newNode] },
            });
            setSelectedGraphNodeId(id);
            setSelectedGraphEdgeId(null);
          };

          const connectNodes = (fromId: string, toId: string) => {
            if (fromId === toId) return;
            const exists = payload.graph.edges.some(
              (e) =>
                (e.from === fromId && e.to === toId) ||
                (!payload.graph.directed && e.from === toId && e.to === fromId),
            );
            if (exists) return;
            const newEdge: GraphEdge = {
              id: `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              from: fromId,
              to: toId,
              weight: 1,
            };
            commitPayload({
              ...payload,
              graph: { ...payload.graph, edges: [...payload.graph.edges, newEdge] },
            });
            setSelectedGraphEdgeId(newEdge.id);
          };

          const selectedNode = selectedGraphNodeId ? nodes.find((n) => n.id === selectedGraphNodeId) ?? null : null;
          const selectedEdge = selectedGraphEdgeId
            ? payload.graph.edges.find((e) => e.id === selectedGraphEdgeId) ?? null
            : null;

          return (
            <>
              {/* Direct Graph Editing Bar */}
              <div
                data-graph-editor-bar="1"
                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[10.5px]"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-graph-add-node="1"
                    onClick={addNewNode}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-white cursor-pointer hover:opacity-90"
                    style={{ background: theme.accent }}
                  >
                    <Plus className="w-3 h-3" />
                    Nœud
                  </button>
                  <button
                    type="button"
                    data-graph-add-edge="1"
                    onClick={() => {
                      setEdgeConnectFrom((prev) => (prev ? null : selectedGraphNodeId || nodes[0]?.id || null));
                      setSelectedGraphEdgeId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold cursor-pointer"
                    style={{
                      borderColor: edgeConnectFrom ? theme.accent : theme.border,
                      background: edgeConnectFrom ? theme.accentSoft : theme.cardBg,
                      color: edgeConnectFrom ? theme.accent : theme.heading,
                    }}
                    title="Cliquer puis sélectionner deux nœuds à relier"
                  >
                    <Link2 className="w-3 h-3" />
                    {edgeConnectFrom ? 'Cliquer cible…' : '+ Arête'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitPayload({
                        ...payload,
                        graph: { ...payload.graph, directed: !payload.graph.directed },
                      })
                    }
                    className="px-2 py-0.5 rounded border font-semibold cursor-pointer"
                    style={{ borderColor: theme.border, background: theme.cardBg, color: theme.heading }}
                  >
                    {payload.graph.directed ? 'Orienté →' : 'Non orienté —'}
                  </button>
                </div>
                <span className="text-[10px]" style={{ color: theme.muted }}>
                  Glisser un nœud pour déplacer · Cliquer nœud/poids pour modifier
                </span>
              </div>

              {/* Quick Inspector for Selected Node or Edge */}
              {selectedNode && (
                <div
                  className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px]"
                  style={{ background: theme.accentSoft, borderColor: `${theme.accent}66` }}
                >
                  <span className="font-bold" style={{ color: theme.accent }}>Nœud :</span>
                  <input
                    type="text"
                    value={selectedNode.label}
                    onChange={(e) => {
                      const val = e.target.value.slice(0, 12);
                      commitPayload({
                        ...payload,
                        graph: {
                          ...payload.graph,
                          nodes: nodes.map((n) => (n.id === selectedNode.id ? { ...n, label: val } : n)),
                        },
                      });
                    }}
                    className="w-20 px-1.5 py-0.5 rounded border font-mono text-[11px]"
                    style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                  />
                  <button
                    type="button"
                    onClick={() => commitPayload({ ...payload, sourceId: selectedNode.id })}
                    className="px-2 py-0.5 rounded border font-semibold cursor-pointer"
                    style={{
                      background: payload.sourceId === selectedNode.id ? '#10b981' : theme.cardBg,
                      color: payload.sourceId === selectedNode.id ? '#fff' : theme.heading,
                      borderColor: theme.border,
                    }}
                  >
                    Départ
                  </button>
                  <button
                    type="button"
                    onClick={() => commitPayload({ ...payload, targetId: selectedNode.id })}
                    className="px-2 py-0.5 rounded border font-semibold cursor-pointer"
                    style={{
                      background: payload.targetId === selectedNode.id ? '#3b82f6' : theme.cardBg,
                      color: payload.targetId === selectedNode.id ? '#fff' : theme.heading,
                      borderColor: theme.border,
                    }}
                  >
                    Arrivée
                  </button>
                  <button
                    type="button"
                    onClick={() => setEdgeConnectFrom(selectedNode.id)}
                    className="px-2 py-0.5 rounded border font-semibold cursor-pointer"
                    style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                  >
                    Relier à…
                  </button>
                  {nodes.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const remNodes = nodes.filter((n) => n.id !== selectedNode.id);
                        const remEdges = payload.graph.edges.filter(
                          (e) => e.from !== selectedNode.id && e.to !== selectedNode.id,
                        );
                        commitPayload({
                          ...payload,
                          graph: { ...payload.graph, nodes: remNodes, edges: remEdges },
                          sourceId: payload.sourceId === selectedNode.id ? remNodes[0].id : payload.sourceId,
                          targetId:
                            payload.targetId === selectedNode.id
                              ? remNodes[remNodes.length - 1].id
                              : payload.targetId,
                        });
                        setSelectedGraphNodeId(null);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold text-rose-500 cursor-pointer ml-auto"
                      style={{ background: theme.cardBg, borderColor: theme.border }}
                    >
                      <Trash2 className="w-3 h-3" />
                      Supprimer
                    </button>
                  )}
                </div>
              )}

              {selectedEdge && (
                <div
                  className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px]"
                  style={{ background: theme.accentSoft, borderColor: `${theme.accent}66` }}
                >
                  <span className="font-bold" style={{ color: theme.accent }}>
                    Arête {nodeMap.get(selectedEdge.from)?.label ?? selectedEdge.from} →{' '}
                    {nodeMap.get(selectedEdge.to)?.label ?? selectedEdge.to} :
                  </span>
                  <label className="inline-flex items-center gap-1">
                    <span>Poids :</span>
                    <input
                      type="number"
                      min={-999}
                      max={999}
                      value={selectedEdge.weight}
                      onChange={(e) => {
                        const w = Number(e.target.value) || 0;
                        commitPayload({
                          ...payload,
                          graph: {
                            ...payload.graph,
                            edges: payload.graph.edges.map((ed) =>
                              ed.id === selectedEdge.id ? { ...ed, weight: w } : ed,
                            ),
                          },
                        });
                      }}
                      className="w-16 px-1.5 py-0.5 rounded border font-mono text-[11px]"
                      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      commitPayload({
                        ...payload,
                        graph: {
                          ...payload.graph,
                          edges: payload.graph.edges.filter((ed) => ed.id !== selectedEdge.id),
                        },
                      });
                      setSelectedGraphEdgeId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold text-rose-500 cursor-pointer ml-auto"
                    style={{ background: theme.cardBg, borderColor: theme.border }}
                  >
                    <Trash2 className="w-3 h-3" />
                    Supprimer arête
                  </button>
                </div>
              )}

              {step && (
                <div className="px-2.5 py-1.5 rounded-lg border text-[11.5px] flex flex-wrap items-center justify-between gap-2" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <span>
                    <strong style={{ color: theme.accent }}>{step.action}</strong> — {step.detail}
                  </span>
                  {step.structureItems.length > 0 && (
                    <span className="font-mono text-[10.5px]" style={{ color: theme.muted }}>
                      {step.structureLabel}: [{step.structureItems.slice(0, 6).join(', ')}]
                    </span>
                  )}
                </div>
              )}
              <div
                onPointerMove={(e) => {
                  const nd = nodeDragRef.current;
                  if (!nd || !nd.active) return;
                  e.stopPropagation();
                  const dx = e.clientX - nd.startClientX;
                  const dy = e.clientY - nd.startClientY;
                  if (Math.hypot(dx, dy) > 3) nd.moved = true;
                  const nextX = Math.round(nd.origX + dx / nd.scaleX);
                  const nextY = Math.round(nd.origY + dy / nd.scaleY);
                  const cur = payloadRef.current;
                  if (!cur || cur.kind !== 'graph') return;
                  commitPayload(
                    {
                      ...cur,
                      graph: {
                        ...cur.graph,
                        nodes: cur.graph.nodes.map((n) =>
                          n.id === nd.nodeId ? { ...n, x: nextX, y: nextY } : n,
                        ),
                      },
                    },
                    false,
                  );
                }}
                onPointerUp={() => {
                  const nd = nodeDragRef.current;
                  if (!nd || !nd.active) return;
                  const wasMoved = nd.moved;
                  const clickedId = nd.nodeId;
                  nodeDragRef.current = null;
                  if (wasMoved && payloadRef.current) {
                    commitPayload(payloadRef.current, true);
                  } else if (!wasMoved) {
                    if (edgeConnectFrom && edgeConnectFrom !== clickedId) {
                      connectNodes(edgeConnectFrom, clickedId);
                      setEdgeConnectFrom(null);
                    } else {
                      setSelectedGraphNodeId((prev) => (prev === clickedId ? null : clickedId));
                      setSelectedGraphEdgeId(null);
                    }
                  }
                }}
              >
              {renderInteractiveSvgFrame(
                <>
                  <defs>
                    <marker
                      id={`arrow-${blockKey}`}
                      markerUnits="userSpaceOnUse"
                      markerWidth="10"
                      markerHeight="10"
                      refX="26"
                      refY="5"
                      orient="auto"
                    >
                      <polygon points="0 1, 9 5, 0 9" fill={theme.muted} />
                    </marker>
                  </defs>
                  {payload.graph.edges.map((edge) => {
                    const a = nodeMap.get(edge.from);
                    const b = nodeMap.get(edge.to);
                    if (!a || !b) return null;
                    const x1 = sx(a.x);
                    const y1 = sy(a.y);
                    const x2 = sx(b.x);
                    const y2 = sy(b.y);
                    const isPath = pathEdgeSet.has(edge.id);
                    const isSel = selectedEdgeSet.has(edge.id) || selectedGraphEdgeId === edge.id;
                    const isAct = activeEdgeSet.has(edge.id);
                    const stroke = isPath ? '#10b981' : isAct ? '#f59e0b' : isSel ? theme.accent : theme.border;
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    return (
                      <g
                        key={edge.id}
                        className="cursor-pointer"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedGraphEdgeId((prev) => (prev === edge.id ? null : edge.id));
                          setSelectedGraphNodeId(null);
                        }}
                      >
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={stroke}
                          strokeWidth={isPath ? 3.5 : isAct || isSel ? 2.6 : 1.6}
                          markerEnd={isEdgeDirected(edge, payload.graph.directed) ? `url(#arrow-${blockKey})` : undefined}
                        />
                        <rect
                          x={mx - 11}
                          y={my - 8}
                          width={22}
                          height={16}
                          rx={4}
                          fill={selectedGraphEdgeId === edge.id ? theme.accentSoft : theme.cardBg}
                          stroke={selectedGraphEdgeId === edge.id ? theme.accent : theme.border}
                        />
                        <text x={mx} y={my + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={theme.heading}>
                          {edge.weight}
                        </text>
                      </g>
                    );
                  })}
                  {nodes.map((node) => {
                    const cx = sx(node.x);
                    const cy = sy(node.y);
                    const isCur = step?.currentNode === node.id;
                    const isPath = pathNodeSet.has(node.id);
                    const isVisited = visitedSet.has(node.id);
                    const isFrontier = frontierSet.has(node.id);
                    const isSelected = selectedGraphNodeId === node.id || edgeConnectFrom === node.id;
                    const fill = isCur
                      ? '#f59e0b'
                      : isPath
                        ? '#10b981'
                        : isVisited
                          ? theme.accent
                          : isFrontier
                            ? '#3b82f6'
                            : theme.cardBg;
                    const dist = step?.distances[node.id];
                    return (
                      <g
                        key={node.id}
                        className="cursor-move"
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.stopPropagation();
                          const rect = svgRef.current?.getBoundingClientRect();
                          const pxToSvgX = rect && rect.width > 0 ? rect.width / 720 : zoom;
                          const pxToSvgY = rect && rect.height > 0 ? rect.height / 340 : zoom;
                          nodeDragRef.current = {
                            active: true,
                            moved: false,
                            nodeId: node.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: node.x,
                            origY: node.y,
                            scaleX: Math.max(0.15, (680 / spanX) * pxToSvgX),
                            scaleY: Math.max(0.15, (300 / spanY) * pxToSvgY),
                          };
                        }}
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isSelected ? 21 : 18}
                          fill={fill}
                          stroke={isSelected ? '#f59e0b' : isCur || isPath || isVisited || isFrontier ? '#ffffff' : theme.accent}
                          strokeWidth={isSelected ? 3 : 2}
                        />
                        <text
                          x={cx}
                          y={cy + 4}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={700}
                          fill={isCur || isPath || isVisited || isFrontier ? '#ffffff' : theme.heading}
                        >
                          {node.label}
                        </text>
                        {dist !== undefined && (
                          <text x={cx} y={cy + 30} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={theme.muted}>
                            {dist === Infinity || dist > 1e8 ? '∞' : dist}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </>,
              )}
              </div>
              {showTable && graphTrace.iterationTable && graphTrace.iterationTable.rows.length > 0 && (
                <div className="overflow-x-auto max-h-56 overflow-y-auto rounded-lg border" style={{ borderColor: theme.border }}>
                  <table className="w-full text-[11px] font-mono border-collapse">
                    <thead style={{ background: theme.appBg, color: theme.muted }}>
                      <tr>
                        <th className="px-2 py-1 text-left border-b" style={{ borderColor: theme.border }}>Étape</th>
                        <th className="px-2 py-1 text-left border-b" style={{ borderColor: theme.border }}>Sommet</th>
                        {graphTrace.iterationTable.nodeIds.map((nid) => (
                          <th key={nid} className="px-2 py-1 text-center border-b" style={{ borderColor: theme.border }}>
                            {nodeMap.get(nid)?.label ?? nid}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {graphTrace.iterationTable.rows.map((r, rIdx) => {
                        const isActiveRow = r.stepIndex === safeStep;
                        return (
                          <tr
                            key={rIdx}
                            onClick={() => {
                              if (r.stepIndex !== undefined) {
                                setPlaying(false);
                                setStepIdx(r.stepIndex);
                              }
                            }}
                            className="cursor-pointer border-b"
                            style={{
                              borderColor: theme.border,
                              background: isActiveRow ? theme.accentSoft : 'transparent',
                            }}
                          >
                            <td className="px-2 py-1 font-bold" style={{ color: theme.heading }}>{r.step}</td>
                            <td className="px-2 py-1 font-bold" style={{ color: theme.accent }}>{r.chosen}</td>
                            {graphTrace.iterationTable!.nodeIds.map((nid) => {
                              const isFixed = r.fixedNodeId === nid;
                              return (
                                <td
                                  key={nid}
                                  className="px-2 py-1 text-center"
                                  style={{
                                    fontWeight: isFixed ? 700 : 400,
                                    color: isFixed ? theme.accent : theme.text,
                                  }}
                                >
                                  {r.values[nid] ?? ''}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          );
        })()}

        {/* 2. SORTING INTERACTIVE BAR CHART (Real Physical Displacement OR Instant) */}
        {payload.kind === 'sort' && sortTrace && (() => {
          const step = sortTrace.steps[safeStep];
          if (!step) return null;
          const maxAbs = Math.max(1, ...step.array.map((v) => Math.abs(v)));
          const compSet = new Set(step.comparing);
          const swapSet = new Set(step.swapping);
          const sortedSet = new Set(step.sortedIndices);
          const curTracked = trackedSortFrames[safeStep];
          const items = curTracked?.items ?? [];
          const n = Math.max(1, step.array.length);

          return (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
                <span className="min-w-0">
                  <strong style={{ color: theme.accent }}>{step.action}</strong> — {step.detail}
                </span>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex rounded border overflow-hidden text-[10px]" style={{ borderColor: theme.border }}>
                    <button
                      type="button"
                      data-sort-motion-btn="physical"
                      onClick={() => setSortMotion('physical')}
                      className="px-2 py-0.5 font-semibold cursor-pointer"
                      style={{
                        background: sortMotion === 'physical' ? theme.accent : theme.cardBg,
                        color: sortMotion === 'physical' ? '#ffffff' : theme.muted,
                      }}
                    >
                      Déplacement réel
                    </button>
                    <button
                      type="button"
                      data-sort-motion-btn="instant"
                      onClick={() => setSortMotion('instant')}
                      className="px-2 py-0.5 font-semibold cursor-pointer"
                      style={{
                        background: sortMotion === 'instant' ? theme.accent : theme.cardBg,
                        color: sortMotion === 'instant' ? '#ffffff' : theme.muted,
                      }}
                    >
                      Instantané
                    </button>
                  </div>
                  <span className="font-mono" style={{ color: theme.muted }}>
                    Comp: {step.comparisons} · Échanges: {step.writes}
                  </span>
                </div>
              </div>

              {sortMotion === 'physical' && items.length > 0 ? (
                <div
                  data-sort-stage="physical"
                  className="h-52 p-3 pt-5 rounded-lg border overflow-x-auto flex flex-col justify-between"
                  style={{ background: theme.appBg, borderColor: theme.border }}
                >
                  <div className="relative flex-1 w-full" style={{ minWidth: `${n * 24}px` }}>
                    {step.range !== undefined && (
                      <div
                        className="absolute bottom-0 top-1 rounded-lg pointer-events-none transition-all duration-150"
                        style={{
                          left: `${(step.range[0] / n) * 100}%`,
                          width: `${((step.range[1] - step.range[0] + 1) / n) * 100}%`,
                          background: theme.accentSoft,
                          border: `1px dashed ${theme.accent}66`,
                        }}
                      />
                    )}
                    {items.map((item) => {
                      const idx = item.slot;
                      const isSwap = swapSet.has(idx) || item.moved;
                      const isCmp = compSet.has(idx);
                      const isPivot = step.pivot === idx;
                      const isSorted = sortedSet.has(idx);
                      const pct = Math.max(14, Math.round((Math.abs(item.value) / maxAbs) * 80));
                      const bg = item.isHeld
                        ? '#2563eb'
                        : isSwap
                          ? '#ef4444'
                          : isPivot
                            ? '#a855f7'
                            : isCmp
                              ? '#f59e0b'
                              : isSorted
                                ? '#10b981'
                                : theme.accent;
                      return (
                        <div
                          key={item.id}
                          className="absolute bottom-0 top-0 px-[2px] flex flex-col items-center justify-end will-change-transform"
                          style={{
                            left: `${(idx / n) * 100}%`,
                            width: `${100 / n}%`,
                            zIndex: item.isHeld ? 25 : item.moved ? 20 : isPivot || isCmp ? 10 : 1,
                            transform: `translate3d(0, ${item.liftPx}px, 0)`,
                            transition:
                              'left 320ms cubic-bezier(0.22, 1, 0.36, 1), transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        >
                          {item.isHeld ? (
                            <span className="font-mono text-[8px] leading-none font-bold mb-0.5 text-blue-500">
                              clé
                            </span>
                          ) : item.moved ? (
                            <span className="font-mono text-[8.5px] leading-none font-bold mb-0.5 text-rose-500">
                              {item.slot > item.prevSlot ? '→' : '←'}
                            </span>
                          ) : null}
                          <span
                            className="font-mono text-[9.5px] font-bold mb-0.5 leading-none"
                            style={{ color: isSwap || isPivot ? '#ef4444' : isCmp ? '#d97706' : theme.muted }}
                          >
                            {item.value}
                          </span>
                          <div
                            className="w-full max-w-[34px] rounded-t border border-white/25"
                            style={{ height: `${pct}%`, background: bg }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="relative flex w-full pt-1 border-t" style={{ minWidth: `${n * 24}px`, borderColor: theme.border }}>
                    {step.array.map((_, slotIdx) => (
                      <div
                        key={slotIdx}
                        className="flex-1 text-center font-mono text-[9px]"
                        style={{
                          color: swapSet.has(slotIdx) || compSet.has(slotIdx) || step.pivot === slotIdx ? theme.accent : theme.muted,
                          fontWeight: swapSet.has(slotIdx) ? 700 : 400,
                        }}
                      >
                        {slotIdx}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  data-sort-stage="instant"
                  className="h-44 px-2 pt-3 pb-1 rounded-lg border flex items-end gap-1"
                  style={{ background: theme.appBg, borderColor: theme.border }}
                >
                  {step.array.map((val, idx) => {
                    const pct = Math.max(8, Math.round((Math.abs(val) / maxAbs) * 100));
                    const bg = swapSet.has(idx)
                      ? '#ef4444'
                      : compSet.has(idx)
                        ? '#f59e0b'
                        : step.pivot === idx
                          ? '#a855f7'
                          : sortedSet.has(idx)
                            ? '#10b981'
                            : theme.accent;
                    return (
                      <div key={idx} className="flex-1 min-w-[10px] h-full flex flex-col items-center justify-end gap-0.5">
                        <span className="text-[9.5px] font-mono font-bold" style={{ color: theme.muted }}>{val}</span>
                        <div
                          className="w-full rounded-t transition-all duration-150"
                          style={{ height: `${pct}%`, background: bg }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* 3. GRID 2D INTERACTIVE PATHFINDING */}
        {payload.kind === 'grid' && gridTrace && (() => {
          const step = gridTrace.steps[safeStep];
          const visitedSet = new Set(
            step && 'visitedKeys' in step ? step.visitedKeys : step?.visited ?? [],
          );
          const frontierSet = new Set(
            step && 'frontierKeys' in step ? step.frontierKeys : step?.frontier ?? [],
          );
          const pathSet = new Set(
            step && 'pathKeys' in step ? step.pathKeys : step?.path ?? [],
          );
          const cur = step?.current;
          const currentKey =
            typeof cur === 'string'
              ? cur
              : cur
                ? gridKey(cur.r, cur.c)
                : '';
          return (
            <div className="space-y-2">
              {step && (
                <div className="text-[11px] px-2.5 py-1.5 rounded-lg border flex flex-wrap justify-between" style={{ background: theme.appBg, borderColor: theme.border }}>
                  <span><strong style={{ color: theme.accent }}>{step.action}</strong></span>
                  {'g' in step && (
                    <span className="font-mono" style={{ color: theme.muted }}>g={step.g} · h={step.h} · f={step.f}</span>
                  )}
                </div>
              )}
              <div className="overflow-x-auto p-2 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
                <div className="inline-grid gap-0.5" style={{ gridTemplateColumns: `repeat(${payload.grid[0]?.length ?? 10}, minmax(14px, 18px))` }}>
                  {payload.grid.map((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      const k = gridKey(rIdx, cIdx);
                      const isStart = payload.start.r === rIdx && payload.start.c === cIdx;
                      const isGoal = payload.goal.r === rIdx && payload.goal.c === cIdx;
                      const isCur = currentKey === k;
                      const isPath = pathSet.has(k);
                      const isVis = visitedSet.has(k);
                      const isFront = frontierSet.has(k);
                      let bg = theme.cardBg;
                      if (cell === 1) bg = '#334155';
                      else if (isStart) bg = '#10b981';
                      else if (isGoal) bg = '#ef4444';
                      else if (isCur) bg = '#f59e0b';
                      else if (isPath) bg = '#22c55e';
                      else if (isFront) bg = '#3b82f6';
                      else if (isVis) bg = theme.accentSoft;
                      else if (cell === 2) bg = 'rgba(180,83,9,0.28)';
                      return (
                        <div
                          key={k}
                          className="h-4 rounded-[2px] border flex items-center justify-center text-[8.5px] font-bold"
                          style={{ background: bg, borderColor: theme.border, color: '#fff' }}
                        >
                          {isStart ? 'S' : isGoal ? 'G' : ''}
                        </div>
                      );
                    }),
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 4. TREES / HEAP INTERACTIVE VIEW */}
        {payload.kind === 'trees' && treeTrace && (() => {
          const step = treeTrace.steps[safeStep];
          if (!step) return null;
          const nodes = step.nodes;
          const hlSet = new Set(
            treeTrace.isTree
              ? (step as ReturnType<typeof buildTreeTrace>[number]).highlightVals
              : (step as ReturnType<typeof buildHeapTrace>[number]).highlightIndices,
          );
          return (
            <div className="space-y-2">
              <div className="text-[11px] px-2.5 py-1.5 rounded-lg border" style={{ background: theme.appBg, borderColor: theme.border }}>
                <strong style={{ color: theme.accent }}>{step.action}</strong> — {step.detail}
              </div>
              {renderInteractiveSvgFrame(
                <>
                  {nodes.map((n, ni) =>
                    n.parentX !== undefined && n.parentY !== undefined ? (
                      <line key={`e-${ni}`} x1={n.parentX} y1={n.parentY} x2={n.x} y2={n.y} stroke={theme.border} strokeWidth={1.8} />
                    ) : null,
                  )}
                  {nodes.map((n, ni) => {
                    const keyId = treeTrace.isTree ? n.val : ni;
                    const active = hlSet.has(keyId);
                    return (
                      <g key={`n-${ni}`}>
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={16}
                          fill={active ? theme.accent : theme.cardBg}
                          stroke={active ? '#ffffff' : theme.accent}
                          strokeWidth={2}
                        />
                        <text
                          x={n.x}
                          y={n.y + 4}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={700}
                          fill={active ? '#ffffff' : theme.heading}
                        >
                          {n.val}
                        </text>
                      </g>
                    );
                  })}
                </>,
                740,
                320,
              )}
            </div>
          );
        })()}

        {/* 5. INTERACTIVE ZOOM/PAN DIAGRAM + TABLE STEPPER (pour RB/B-Tree/Huffman/Voronoï/Archi...) */}
        {payload.kind === 'diagram' && (
          <div className="space-y-2.5">
            {payload.summary && (
              <div className="text-xs" style={{ color: theme.muted }}>{payload.summary}</div>
            )}
            {payload.svgMarkup && (
              <div
                className="relative overflow-hidden rounded-lg border select-none"
                style={{ borderColor: theme.border, background: theme.appBg }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current.active) return;
                  setPan({
                    x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
                    y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
                  });
                }}
                onPointerUp={() => { dragRef.current.active = false; }}
                onPointerLeave={() => { dragRef.current.active = false; }}
              >
                <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
                  <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))} className="p-0.5 cursor-pointer"><ZoomOut className="w-3 h-3" /></button>
                  <span className="font-mono px-1">{Math.round(zoom * 100)}%</span>
                  <button type="button" onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.2).toFixed(2))))} className="p-0.5 cursor-pointer"><ZoomIn className="w-3 h-3" /></button>
                  {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                    <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-1 font-semibold cursor-pointer" style={{ color: theme.accent }}>1:1</button>
                  )}
                </div>
                <div
                  className="p-2 flex items-center justify-center cursor-grab active:cursor-grabbing [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:max-h-[360px]"
                  style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center center' }}
                  dangerouslySetInnerHTML={{ __html: payload.svgMarkup }}
                />
              </div>
            )}
            {payload.table && payload.table.rows.length > 0 && (
              <div className="overflow-x-auto max-h-56 overflow-y-auto rounded-lg border" style={{ borderColor: theme.border }}>
                <table className="w-full text-[11px] font-mono border-collapse">
                  {payload.table.headers.length > 0 && (
                    <thead style={{ background: theme.appBg, color: theme.muted }}>
                      <tr>
                        {payload.table.headers.map((h, hi) => (
                          <th key={hi} className="px-2 py-1 text-left border-b" style={{ borderColor: theme.border }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {payload.table.rows.map((row, ri) => (
                      <tr
                        key={ri}
                        onClick={() => { setPlaying(false); setStepIdx(ri); }}
                        className="cursor-pointer border-b"
                        style={{
                          borderColor: theme.border,
                          background: ri === safeStep ? theme.accentSoft : 'transparent',
                        }}
                      >
                        {row.map((cell, ci) => (
                          <td key={ci} className="px-2 py-1" style={{ color: ri === safeStep ? theme.heading : theme.text }}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {payload.code && (
              <details className="rounded-lg border px-3 py-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                <summary className="cursor-pointer text-[11px] font-semibold" style={{ color: theme.accent }}>
                  Voir le code source associé
                </summary>
                <pre className="mt-2 text-[11.5px] font-mono overflow-x-auto whitespace-pre-wrap">{payload.code}</pre>
              </details>
            )}
          </div>
        )}

        {/* ── 6. SYSTEM DESIGN / ARCHITECTURE INTERACTIVE (DRAG & EDIT COMPONENTS) ── */}
        {payload.kind === 'system_design' && (() => {
          const sc = payload.scenario;
          const isStoryboard = sc.kind === 'storyboard';
          const selectedSdNode =
            isStoryboard && selectedSdNodeId
              ? sc.nodes.find((n) => n.id === selectedSdNodeId) ?? null
              : null;

          const addSdComponent = () => {
            if (!isStoryboard) return;
            const id = `comp_${Date.now().toString(36).slice(-4)}`;
            const newNode: StoryboardNode = {
              id,
              label: `Service ${sc.nodes.length + 1}`,
              sublabel: 'Nouveau nœud',
              icon: 'server',
              x: 50,
              y: 50,
              color: 'blue',
            };
            commitPayload({
              ...payload,
              scenario: { ...sc, nodes: [...sc.nodes, newNode] },
            });
            setSelectedSdNodeId(id);
          };

          return (
          <div className="space-y-2.5">
            {sc.subtitle && (
              <div className="text-[11.5px]" style={{ color: theme.muted }}>
                {sc.subtitle}
              </div>
            )}
            {isStoryboard && (
              <div
                data-sd-editor-bar="1"
                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[10.5px]"
                style={{ background: theme.appBg, borderColor: theme.border }}
              >
                <button
                  type="button"
                  onClick={addSdComponent}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-white cursor-pointer"
                  style={{ background: theme.accent }}
                >
                  <Plus className="w-3 h-3" />
                  Composant
                </button>
                <span className="text-[10px]" style={{ color: theme.muted }}>
                  Glisser un composant pour le déplacer · Cliquer pour modifier
                </span>
              </div>
            )}
            {selectedSdNode && isStoryboard && (
              <div
                className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px]"
                style={{ background: theme.accentSoft, borderColor: `${theme.accent}66` }}
              >
                <span className="font-bold" style={{ color: theme.accent }}>Composant :</span>
                <input
                  type="text"
                  value={selectedSdNode.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    commitPayload({
                      ...payload,
                      scenario: {
                        ...sc,
                        nodes: sc.nodes.map((n) => (n.id === selectedSdNode.id ? { ...n, label: val } : n)),
                      },
                    });
                  }}
                  className="w-32 px-1.5 py-0.5 rounded border text-[11px]"
                  style={{ background: theme.cardBg, borderColor: theme.border, color: theme.heading }}
                />
                {sc.nodes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      commitPayload({
                        ...payload,
                        scenario: {
                          ...sc,
                          nodes: sc.nodes.filter((n) => n.id !== selectedSdNode.id),
                          edges: sc.edges.filter(
                            (ed) => ed.from !== selectedSdNode.id && ed.to !== selectedSdNode.id,
                          ),
                        },
                      });
                      setSelectedSdNodeId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold text-rose-500 cursor-pointer ml-auto"
                    style={{ background: theme.cardBg, borderColor: theme.border }}
                  >
                    <Trash2 className="w-3 h-3" />
                    Supprimer
                  </button>
                )}
              </div>
            )}
            <div
              className="relative overflow-hidden rounded-lg border select-none"
              style={{ borderColor: theme.border, background: theme.appBg }}
              onWheel={(e) => {
                if (!e.ctrlKey && !e.metaKey) return;
                e.preventDefault();
                setZoom((z) => Math.max(0.5, Math.min(3.2, Number((z + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2)))));
              }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const canvas = systemDesignCanvasRef.current;
                if (isStoryboard && canvas) {
                  const rect = canvas.getBoundingClientRect();
                  const hasBottom = Boolean(sc.steps[safeStep]?.bottomViz);
                  const st = computeStoryboardStageRect(960, 540, hasBottom);
                  const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 960;
                  const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 540;
                  const hit = sc.nodes.find((nd) => {
                    const nx = st.stageX + (nd.x / 100) * st.stageW;
                    const ny = st.stageY + (nd.y / 100) * st.stageH;
                    return Math.hypot(cx - nx, cy - ny) <= 44;
                  });
                  if (hit) {
                    sdNodeDragRef.current = {
                      active: true,
                      moved: false,
                      nodeId: hit.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: hit.x,
                      origY: hit.y,
                      stagePxW: Math.max(100, (st.stageW / 960) * rect.width),
                      stagePxH: Math.max(80, (st.stageH / 540) * rect.height),
                    };
                    return;
                  }
                }
                dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
              }}
              onPointerMove={(e) => {
                const sdDrag = sdNodeDragRef.current;
                if (sdDrag && sdDrag.active && isStoryboard) {
                  const dx = e.clientX - sdDrag.startClientX;
                  const dy = e.clientY - sdDrag.startClientY;
                  if (Math.hypot(dx, dy) > 3) sdDrag.moved = true;
                  const nextX = Math.max(5, Math.min(95, Math.round((sdDrag.origX + (dx / sdDrag.stagePxW) * 100) * 10) / 10));
                  const nextY = Math.max(6, Math.min(94, Math.round((sdDrag.origY + (dy / sdDrag.stagePxH) * 100) * 10) / 10));
                  const cur = payloadRef.current;
                  if (cur && cur.kind === 'system_design' && cur.scenario.kind === 'storyboard') {
                    commitPayload(
                      {
                        ...cur,
                        scenario: {
                          ...cur.scenario,
                          nodes: cur.scenario.nodes.map((nd) =>
                            nd.id === sdDrag.nodeId ? { ...nd, x: nextX, y: nextY } : nd,
                          ),
                        },
                      },
                      false,
                    );
                  }
                  return;
                }
                if (!dragRef.current.active) return;
                setPan({
                  x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
                  y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
                });
              }}
              onPointerUp={() => {
                const sdDrag = sdNodeDragRef.current;
                if (sdDrag && sdDrag.active) {
                  sdNodeDragRef.current = null;
                  if (sdDrag.moved && payloadRef.current) {
                    commitPayload(payloadRef.current, true);
                  } else if (!sdDrag.moved) {
                    setSelectedSdNodeId((prev) => (prev === sdDrag.nodeId ? null : sdDrag.nodeId));
                  }
                }
                dragRef.current.active = false;
              }}
              onPointerLeave={() => {
                if (sdNodeDragRef.current?.active && sdNodeDragRef.current.moved && payloadRef.current) {
                  commitPayload(payloadRef.current, true);
                }
                sdNodeDragRef.current = null;
                dragRef.current.active = false;
              }}
            >
              <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px]" style={{ background: theme.cardBg, borderColor: theme.border }}>
                <button type="button" onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))} className="p-0.5 cursor-pointer"><ZoomOut className="w-3 h-3" /></button>
                <span className="font-mono px-1">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((z) => Math.min(3.2, Number((z + 0.2).toFixed(2))))} className="p-0.5 cursor-pointer"><ZoomIn className="w-3 h-3" /></button>
                {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                  <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-1 font-semibold cursor-pointer" style={{ color: theme.accent }}>1:1</button>
                )}
              </div>
              <div
                className="p-2 flex items-center justify-center cursor-grab active:cursor-grabbing"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center center' }}
              >
                <canvas
                  ref={systemDesignCanvasRef}
                  className="w-full max-w-[820px] rounded-md"
                  style={{ aspectRatio: '16 / 9', height: 'auto' }}
                />
              </div>
            </div>
            {(sc.kind === 'storyboard' || sc.kind === 'anatomy_machine') &&
              sc.steps[safeStep] && (
                <div
                  className="rounded-lg border px-3 py-2 text-[11.5px]"
                  style={{ borderColor: theme.border, background: theme.appBg }}
                >
                  <span className="font-semibold" style={{ color: theme.accent }}>
                    Étape {safeStep + 1} · {sc.steps[safeStep].badge} :{' '}
                  </span>
                  <span>{sc.steps[safeStep].caption}</span>
                </div>
              )}
          </div>
          );
        })()}
      </div>
    </div>
  );
};

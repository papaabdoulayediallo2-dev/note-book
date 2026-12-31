import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  Bug,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FilePlus2,
  Film,
  GitBranch,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Table2,
  Target,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CUSTOM_GRAPH_TEMPLATES,
  getNextGraphPredictPrompt,
  runCustomGraphSandbox,
} from '../algorithms/algoCustomSandbox';
import { CodeSandboxEditor } from './CodeSandboxEditor';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import {
  downloadTextFile,
  evaluateGraphInvariants,
  generateGraphEdgeCase,
  generateMultiScenarioTestDataset,
  generateStandaloneGraphScript,
  GRAPH_EDGE_CASES,
  GraphEdgeCaseId,
  serializeSvgElement,
  traceGraphRecursiveCallStack,
} from '../algorithms/algoDebugEngine';
import {
  AnyGraphAlgoId,
  exportGraphAlgoCode,
  exportGraphToMermaid,
  GRAPH_ALGO_META,
  GRAPH_PRESETS,
  GraphAlgoId,
  GraphData,
  isEdgeDirected,
  RECOMMENDED_PRESET_BY_ALGO,
  runGraphAlgorithm,
} from '../algorithms/algoGraphEngine';
import {
  ADV_GRAPH_ALGO_META,
  AdvancedGraphAlgoId,
  analyzeGraphProperties,
  runAdvancedGraphAlgorithm,
} from '../algorithms/algoGraphAdvancedEngine';
import {
  EXPERT_GRAPH_ALGO_META,
  ExpertGraphAlgoId,
  ExpertGraphTraceResult,
  runExpertGraphAlgorithm,
} from '../algorithms/algoGraphExpertEngine';
import {
  drawGraphVideoFrame,
  playGenericStepChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import { setLiveAlgoSnapshot } from '../algoLiveSnapshotStore';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

type EditTool = 'move' | 'add_node' | 'add_edge' | 'orient_edge' | 'delete';
type NodeShapeMode = 'auto' | 'rect' | 'circle';
type BottomPanelTab = 'iterations' | 'steps_log' | 'adjacency' | 'export';
type UnifiedGraphAlgoId = GraphAlgoId | AdvancedGraphAlgoId | ExpertGraphAlgoId;

interface NodeGeom {
  kind: 'circle' | 'rect';
  r: number;
  w: number;
  h: number;
}

function computeNodeGeometry(label: string, mode: NodeShapeMode): NodeGeom {
  const useRect = mode === 'rect' || (mode === 'auto' && label.length >= 3);
  if (useRect) {
    const w = Math.max(48, Math.min(186, Math.round(label.length * 7.6 + 22)));
    return { kind: 'rect', r: w / 2, w, h: 32 };
  }
  const r = Math.max(19, Math.min(34, Math.round(label.length * 4.2 + 12)));
  return { kind: 'circle', r, w: r * 2, h: r * 2 };
}

/** Exact border hit distance along unit vector (ux, uy) from center of circle or rectangle. */
function borderOffset(geom: NodeGeom, ux: number, uy: number, pad = 2): number {
  if (geom.kind === 'circle') return geom.r + pad;
  const hw = geom.w / 2 + pad;
  const hh = geom.h / 2 + pad;
  const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
  const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
  return Math.min(tx, ty);
}

const ALL_ALGO_META = { ...GRAPH_ALGO_META, ...ADV_GRAPH_ALGO_META, ...EXPERT_GRAPH_ALGO_META };

const ALGO_LIST: UnifiedGraphAlgoId[] = [
  'dijkstra',
  'bellman_ford',
  'spfa',
  'astar',
  'bi_astar',
  'bfs01',
  'yen_k',
  'floyd_warshall',
  'johnson',
  'bfs',
  'dfs',
  'prim',
  'kruskal',
  'chu_liu_edmonds',
  'topo_kahn',
  'tarjan_scc',
  'kosaraju_scc',
  'bridges_articulation',
  'edmonds_karp',
  'push_relabel',
  'min_cut',
  'bipartite_matching',
  'welsh_powell',
  'hierholzer',
  'hamiltonian',
  'pagerank',
];

const FAV_GRAPHS_KEY = 'cryptinel.algoStudio.favGraphs.v1';

const SCC_FILLS = ['#e5484d', '#64748b', '#991b1b', '#475569', '#b91c1c', '#334155'];

export const GraphStudioTab: React.FC = () => {
  const [graph, setGraph] = useState<GraphData>(() => GRAPH_PRESETS[0].graph);
  const [activePresetId, setActivePresetId] = useState<string>(GRAPH_PRESETS[0].id);
  const [activePresetLabel, setActivePresetLabel] = useState<string>(GRAPH_PRESETS[0].name);
  const [algo, setAlgo] = useState<UnifiedGraphAlgoId>('dijkstra');
  const [hideAlreadyFixed, setHideAlreadyFixed] = useState<boolean>(true);
  const [yenK, setYenK] = useState<number>(3);
  const [showProperties, setShowProperties] = useState<boolean>(false);
  const [showBipartiteOverlay, setShowBipartiteOverlay] = useState<boolean>(false);
  const [favSavedMsg, setFavSavedMsg] = useState<boolean>(false);
  const [sourceId, setSourceId] = useState<string>(GRAPH_PRESETS[0].defaultSource);
  const [targetId, setTargetId] = useState<string>(GRAPH_PRESETS[0].defaultTarget);

  // Interactive SVG editor state
  const [tool, setTool] = useState<EditTool>('move');
  const [nodeShape, setNodeShape] = useState<NodeShapeMode>('auto');
  const [newNodeLabel, setNewNodeLabel] = useState<string>('');
  const [newEdgeWeight, setNewEdgeWeight] = useState<number>(4);
  const [newEdgeDirected, setNewEdgeDirected] = useState<boolean>(false);
  const [edgeFromId, setEdgeFromId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Direct inline editors on SVG canvas (rename node & edit edge weight)
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingNodeLabel, setEditingNodeLabel] = useState<string>('');
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [editingEdgeWeight, setEditingEdgeWeight] = useState<string>('');

  // Playback state
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(600);

  // Bottom tables / export state
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('iterations');
  const [expandTable, setExpandTable] = useState<boolean>(false);
  const [autoFollowLog, setAutoFollowLog] = useState<boolean>(true);
  const [showEdgeCases, setShowEdgeCases] = useState<boolean>(false);
  const [callStackIdx, setCallStackIdx] = useState<number>(0);
  const [exportLang, setExportLang] = useState<
    'mermaid' | 'json' | 'python' | 'cpp' | 'rust' | 'repro_py' | 'repro_node' | 'multi_json'
  >('mermaid');
  const [copied, setCopied] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [predictMode, setPredictMode] = useState<boolean>(false);
  const [predictScore, setPredictScore] = useState<{ ok: number; total: number }>({ ok: 0, total: 0 });
  const [predictFeedback, setPredictFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showCustomSandbox, setShowCustomSandbox] = useState<boolean>(false);
  const [customGraphCode, setCustomGraphCode] = useState<string>(CUSTOM_GRAPH_TEMPLATES[0].code);
  const [customGraphActive, setCustomGraphActive] = useState<boolean>(false);

  // Auto-scroll refs for step log container
  const stepLogContainerRef = useRef<HTMLDivElement | null>(null);
  const activeLogRowRef = useRef<HTMLTableRowElement | null>(null);

  // Manual edge form
  const [formFrom, setFormFrom] = useState<string>('A');
  const [formTo, setFormTo] = useState<string>('B');
  const [formWeight, setFormWeight] = useState<number>(3);
  const [formEdgeDirected, setFormEdgeDirected] = useState<boolean>(false);

  const baseTrace: ExpertGraphTraceResult = useMemo(() => {
    if (algo in EXPERT_GRAPH_ALGO_META) {
      return runExpertGraphAlgorithm(graph, algo as ExpertGraphAlgoId, sourceId, targetId);
    }
    if (algo in ADV_GRAPH_ALGO_META) {
      return runAdvancedGraphAlgorithm(graph, algo as AdvancedGraphAlgoId, sourceId, targetId, yenK);
    }
    return runGraphAlgorithm(graph, algo as GraphAlgoId, sourceId, targetId);
  }, [graph, algo, sourceId, targetId, yenK]);

  useEffect(() => {
    setLiveAlgoSnapshot('graphs', {
      kind: 'graph',
      algo,
      graph,
      sourceId,
      targetId,
      yenK,
    });
  }, [algo, graph, sourceId, targetId, yenK]);

  const customSandboxOut = useMemo(
    () => (customGraphActive ? runCustomGraphSandbox(graph, sourceId, targetId, customGraphCode) : null),
    [customGraphActive, graph, sourceId, targetId, customGraphCode],
  );

  const trace: ExpertGraphTraceResult = useMemo(() => {
    if (customGraphActive && customSandboxOut && customSandboxOut.steps.length > 0) {
      return {
        ...baseTrace,
        steps: customSandboxOut.steps,
        finalPath: customSandboxOut.finalPath,
        error: customSandboxOut.error,
      };
    }
    return baseTrace;
  }, [baseTrace, customGraphActive, customSandboxOut]);

  const propsReport = useMemo(() => analyzeGraphProperties(graph), [graph]);

  const saveGraphFavorite = () => {
    try {
      const raw = window.localStorage.getItem(FAV_GRAPHS_KEY);
      const list = raw ? (JSON.parse(raw) as Array<{ id: string; name: string; savedAt: number; graph: GraphData }>) : [];
      const next = [
        {
          id: `fg-${Date.now()}`,
          name: `${activePresetLabel} (${graph.nodes.length}V/${graph.edges.length}E)`,
          savedAt: Date.now(),
          graph,
        },
        ...list,
      ].slice(0, 25);
      window.localStorage.setItem(FAV_GRAPHS_KEY, JSON.stringify(next));
      setFavSavedMsg(true);
      window.setTimeout(() => setFavSavedMsg(false), 1400);
    } catch {}
  };

  const maxStep = Math.max(0, trace.steps.length - 1);
  const safeStep = Math.min(stepIdx, maxStep);
  const currentStep = trace.steps[safeStep];

  useEffect(() => {
    if (!soundEnabled || trace.steps.length <= 0) return;
    playGenericStepChime(safeStep, trace.steps.length, 'classic', speedMs);
  }, [safeStep, soundEnabled, trace.steps.length, speedMs]);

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
    enabled: !videoModalOpen && !editingNodeId && !editingEdgeId,
  });

  const graphPredictPrompt = useMemo(
    () => (predictMode && !customGraphActive ? getNextGraphPredictPrompt(algo, trace.steps, safeStep) : null),
    [predictMode, customGraphActive, algo, trace.steps, safeStep],
  );

  const liveInvariants = useMemo(
    () => evaluateGraphInvariants(graph, algo as AnyGraphAlgoId, trace.steps, safeStep, sourceId, targetId),
    [graph, algo, trace.steps, safeStep, sourceId, targetId],
  );

  const recursiveCallStack = useMemo(() => {
    if (algo === 'dfs' || algo === 'tarjan_scc' || algo === 'hamiltonian') {
      return traceGraphRecursiveCallStack(graph, algo, sourceId);
    }
    return null;
  }, [graph, algo, sourceId]);

  const loadEdgeCase = (kind: GraphEdgeCaseId) => {
    const ec = generateGraphEdgeCase(kind);
    setGraph(ec.graph);
    setActivePresetId('');
    setActivePresetLabel(ec.name);
    setNewEdgeDirected(ec.graph.directed);
    setFormEdgeDirected(ec.graph.directed);
    setSourceId(ec.defaultSource);
    setTargetId(ec.defaultTarget);
    setEdgeFromId(null);
    setStepIdx(0);
    setPlaying(false);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const svgText = serializeSvgElement(svgRef.current, `Cryptinel Graphe — ${trace.meta.name}`);
    downloadTextFile(`cryptinel_graph_${algo}.svg`, svgText, 'image/svg+xml;charset=utf-8');
  };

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

  // Smoothly keep active step visible inside the step log table without hijacking outer scroll
  useEffect(() => {
    if (!autoFollowLog || bottomTab !== 'steps_log') return;
    const container = stepLogContainerRef.current;
    const row = activeLogRowRef.current;
    if (!container || !row) return;
    const targetTop = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [safeStep, autoFollowLog, bottomTab]);

  // Keep formFrom / formTo valid when nodes change
  useEffect(() => {
    if (graph.nodes.length > 0) {
      if (!graph.nodes.some((n) => n.id === sourceId)) setSourceId(graph.nodes[0].id);
      if (!graph.nodes.some((n) => n.id === targetId)) setTargetId(graph.nodes[graph.nodes.length - 1].id);
      if (!graph.nodes.some((n) => n.id === formFrom)) setFormFrom(graph.nodes[0].id);
      if (!graph.nodes.some((n) => n.id === formTo)) {
        setFormTo(graph.nodes[Math.min(1, graph.nodes.length - 1)].id);
      }
    }
  }, [graph.nodes, sourceId, targetId, formFrom, formTo]);

  const createBlankGraph = (directed: boolean) => {
    setGraph({
      directed,
      nodes: [],
      edges: [],
    });
    setActivePresetId('');
    setActivePresetLabel(directed ? 'Graphe perso vierge (Orienté)' : 'Graphe perso vierge (Non orienté)');
    setNewEdgeDirected(directed);
    setFormEdgeDirected(directed);
    setTool('add_node');
    setEdgeFromId(null);
    setStepIdx(0);
    setPlaying(false);
  };

  const loadPreset = (presetId: string, preserveAlgo = false) => {
    const p = GRAPH_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setGraph({
      directed: p.graph.directed,
      nodes: p.graph.nodes.map((n) => ({ ...n })),
      edges: p.graph.edges.map((e) => ({ ...e })),
    });
    setActivePresetId(p.id);
    setActivePresetLabel(p.name);
    setNewEdgeDirected(p.graph.directed);
    setFormEdgeDirected(p.graph.directed);
    if (!preserveAlgo) {
      setAlgo(p.recommendedAlgo);
    }
    setSourceId(p.defaultSource);
    setTargetId(p.defaultTarget);
    setEdgeFromId(null);
    setStepIdx(0);
    setPlaying(false);
  };

  const recommendedPreset = useMemo(() => {
    const pid = RECOMMENDED_PRESET_BY_ALGO[algo as AnyGraphAlgoId];
    return GRAPH_PRESETS.find((p) => p.id === pid) ?? GRAPH_PRESETS[0];
  }, [algo]);

  const hasCascadeRows = useMemo(
    () => trace.iterationTable.rows.some((r) => Boolean(r.fixedNodeId)),
    [trace.iterationTable.rows],
  );

  const generateRandomGraph = () => {
    const count = 7;
    const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const nodes = labels.slice(0, count).map((lbl, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      return {
        id: lbl,
        label: lbl,
        x: Math.round(390 + Math.cos(angle) * 260),
        y: Math.round(185 + Math.sin(angle) * 125),
      };
    });
    const edges: GraphData['edges'] = [];
    const used = new Set<string>();
    const addE = (u: string, v: string, w: number) => {
      const k = graph.directed ? `${u}->${v}` : [u, v].sort().join('-');
      if (u === v || used.has(k)) return;
      used.add(k);
      edges.push({ id: `re-${edges.length + 1}`, from: u, to: v, weight: w, directed: graph.directed });
    };
    for (let i = 0; i < count; i++) {
      addE(labels[i], labels[(i + 1) % count], 1 + Math.floor(Math.random() * 12));
    }
    for (let i = 0; i < 6; i++) {
      const u = labels[Math.floor(Math.random() * count)];
      const v = labels[Math.floor(Math.random() * count)];
      addE(u, v, 1 + Math.floor(Math.random() * 14));
    }
    setGraph((prev) => ({ ...prev, nodes, edges }));
    setActivePresetId('');
    setActivePresetLabel('Graphe aléatoire');
    setSourceId('A');
    setTargetId('E');
    setStepIdx(0);
    setPlaying(false);
  };

  /** Accurate SVG coordinate mapping using native getScreenCTM().inverse() (zero letterbox drift). */
  const getSvgCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return {
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      };
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.round(((clientX - rect.left) / rect.width) * 780),
      y: Math.round(((clientY - rect.top) / rect.height) * 370),
    };
  };

  const renameNode = (nodeId: string, rawLabel: string, fallbackOnEmpty = false) => {
    const sliced = rawLabel.slice(0, 28);
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        if (fallbackOnEmpty && !sliced.trim()) return { ...n, label: n.id };
        return { ...n, label: fallbackOnEmpty ? sliced.trim() : sliced };
      }),
    }));
  };

  const commitInlineNodeRename = () => {
    if (editingNodeId) {
      renameNode(editingNodeId, editingNodeLabel, true);
    }
    setEditingNodeId(null);
  };

  const commitInlineEdgeWeight = () => {
    if (editingEdgeId) {
      const parsed = Number(editingEdgeWeight.replace(',', '.'));
      if (Number.isFinite(parsed)) {
        setGraph((prev) => ({
          ...prev,
          edges: prev.edges.map((ed) => (ed.id === editingEdgeId ? { ...ed, weight: parsed } : ed)),
        }));
        setStepIdx(0);
      }
    }
    setEditingEdgeId(null);
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (editingNodeId) commitInlineNodeRename();
    if (editingEdgeId) commitInlineEdgeWeight();
    if (tool !== 'add_node') return;
    if ((e.target as Element).closest('[data-graph-interactive="true"]')) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const existingIds = new Set(graph.nodes.map((n) => n.id));
    let nextId = '';
    for (let c = 65; c <= 90; c++) {
      const cand = String.fromCharCode(c);
      if (!existingIds.has(cand)) {
        nextId = cand;
        break;
      }
    }
    if (!nextId) nextId = `N${graph.nodes.length + 1}`;
    const customLabel = newNodeLabel.trim().slice(0, 28);
    const finalLabel = customLabel || nextId;
    setGraph((prev) => ({
      ...prev,
      nodes: [
        ...prev.nodes,
        {
          id: nextId,
          label: finalLabel,
          x: Math.max(40, Math.min(740, pt.x)),
          y: Math.max(28, Math.min(342, pt.y)),
        },
      ],
    }));
    setNewNodeLabel('');
    setStepIdx(0);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || tool !== 'move') return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const nx = Math.max(36, Math.min(744, Math.round(pt.x + dragOffsetRef.current.dx)));
    const ny = Math.max(26, Math.min(344, Math.round(pt.y + dragOffsetRef.current.dy)));
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) => (n.id === draggingId ? { ...n, x: nx, y: ny } : n)),
    }));
  };

  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (predictMode && graphPredictPrompt && graphPredictPrompt.targetType === 'node') {
      const ok = nodeId === graphPredictPrompt.expectedId;
      setPredictScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
      setPredictFeedback({
        ok,
        msg: ok
          ? `Exact ! ${graphPredictPrompt.explanation}`
          : `Non : attendu ${labelOf(graphPredictPrompt.expectedId)} — ${graphPredictPrompt.explanation}`,
      });
      setStepIdx(graphPredictPrompt.nextStepIdx);
      return;
    }
    if (tool === 'delete') {
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== nodeId),
        edges: prev.edges.filter((ed) => ed.from !== nodeId && ed.to !== nodeId),
      }));
      setStepIdx(0);
      return;
    }
    if (tool === 'add_edge') {
      if (!edgeFromId) {
        setEdgeFromId(nodeId);
      } else if (edgeFromId === nodeId) {
        setEdgeFromId(null);
      } else {
        setGraph((prev) => {
          const exists = prev.edges.find((ed) => {
            const edDir = isEdgeDirected(ed, prev.directed);
            return (
              (ed.from === edgeFromId && ed.to === nodeId) ||
              (!edDir && !newEdgeDirected && ed.from === nodeId && ed.to === edgeFromId)
            );
          });
          if (exists) {
            return {
              ...prev,
              edges: prev.edges.map((ed) =>
                ed.id === exists.id ? { ...ed, weight: newEdgeWeight, directed: newEdgeDirected } : ed,
              ),
            };
          }
          return {
            ...prev,
            edges: [
              ...prev.edges,
              {
                id: `e-${Date.now()}`,
                from: edgeFromId,
                to: nodeId,
                weight: newEdgeWeight,
                directed: newEdgeDirected,
              },
            ],
          };
        });
        setEdgeFromId(null);
        setStepIdx(0);
      }
    }
  };

  /** Cycle an edge's orientation on click: A→B => B→A => A—B => A→B */
  const cycleEdgeOrientation = (edgeId: string) => {
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.map((ed) => {
        if (ed.id !== edgeId) return ed;
        const curDir = isEdgeDirected(ed, prev.directed);
        if (!curDir) {
          // Undirected -> Directed (from -> to)
          return { ...ed, directed: true };
        }
        // Directed -> Flip direction (to -> from)
        return { ...ed, from: ed.to, to: ed.from, directed: true };
      }),
    }));
    setStepIdx(0);
  };

  const toggleEdgeDirectedMode = (edgeId: string) => {
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.map((ed) => {
        if (ed.id !== edgeId) return ed;
        return { ...ed, directed: !isEdgeDirected(ed, prev.directed) };
      }),
    }));
    setStepIdx(0);
  };

  const reverseEdgeDirection = (edgeId: string) => {
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.map((ed) =>
        ed.id === edgeId ? { ...ed, from: ed.to, to: ed.from, directed: true } : ed,
      ),
    }));
    setStepIdx(0);
  };

  const handleEdgeClick = (edgeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (predictMode && graphPredictPrompt && graphPredictPrompt.targetType === 'edge') {
      const ok = edgeId === graphPredictPrompt.expectedId;
      setPredictScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
      setPredictFeedback({
        ok,
        msg: ok
          ? `Exact ! ${graphPredictPrompt.explanation}`
          : `Non — ${graphPredictPrompt.explanation}`,
      });
      setStepIdx(graphPredictPrompt.nextStepIdx);
      return;
    }
    if (tool === 'delete') {
      setGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((ed) => ed.id !== edgeId),
      }));
      setStepIdx(0);
    } else if (tool === 'orient_edge') {
      cycleEdgeOrientation(edgeId);
    } else {
      const target = graph.edges.find((ed) => ed.id === edgeId);
      if (target) {
        setEditingNodeId(null);
        setEditingEdgeId(edgeId);
        setEditingEdgeWeight(String(target.weight));
      }
    }
  };

  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  const labelOf = (id: string) => nodeMap.get(id)?.label ?? id;

  const exportText = useMemo(() => {
    if (exportLang === 'mermaid') return exportGraphToMermaid(graph, trace.finalPath);
    if (exportLang === 'json') return JSON.stringify(graph, null, 2);
    if (exportLang === 'repro_py') return generateStandaloneGraphScript(graph, algo, sourceId, targetId, 'python');
    if (exportLang === 'repro_node') return generateStandaloneGraphScript(graph, algo, sourceId, targetId, 'node');
    if (exportLang === 'multi_json') return generateMultiScenarioTestDataset({ activeGraph: graph });
    if (algo in GRAPH_ALGO_META) return exportGraphAlgoCode(algo as GraphAlgoId, exportLang);
    return `// ${trace.meta.name} (${exportLang.toUpperCase()})\n// Complexité temps : ${trace.meta.complexityTime} | Espace : ${trace.meta.complexitySpace}\n// ${trace.meta.description}`;
  }, [exportLang, graph, trace.finalPath, trace.meta, algo, sourceId, targetId]);

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  const graphOutroSummary = useMemo<string[]>(() => {
    const labelOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
    const lastStep = trace.steps[trace.steps.length - 1];
    const visitedCnt = lastStep?.visitedNodes.length ?? 0;

    const USE_CASES: Record<UnifiedGraphAlgoId, string> = {
      dijkstra: 'GPS, routage réseau IP (OSPF) & graphes à poids positifs',
      bellman_ford: 'Poids négatifs, détection de cycles absorbants & arbitrage',
      spfa: 'Variante rapide par file FIFO pour graphes à poids négatifs',
      astar: 'Jeux vidéo, GPS & robotique grâce à l’heuristique f = g + h',
      bi_astar: '2 fronts convergents : explore beaucoup moins de sommets',
      bfs01: 'Plus court chemin linéaire O(V + E) sur coûts binaires 0/1',
      yen_k: 'Itinéraires alternatifs GPS & redondance multi-chemins',
      floyd_warshall: 'Matrice de distances entre toutes les paires en 1 passe DP',
      johnson: 'Toutes paires rapide sur graphes creux à poids négatifs',
      bfs: 'Plus court chemin en nombre de sauts, réseaux sociaux & niveaux',
      dfs: 'Détection de cycles, labyrinthes & parcours en profondeur',
      prim: 'Câblage fibre optique & coût minimal d’infrastructure réseau',
      kruskal: 'Arbre couvrant minimal par tri d’arêtes & Union-Find',
      chu_liu_edmonds: 'Arborescence optimale sur réseau orienté asymétrique',
      topo_kahn: 'Ordre de compilation, prérequis & tâches sans cycle (DAG)',
      tarjan_scc: 'Clusters fortement connexes en un seul parcours DFS',
      kosaraju_scc: 'Composantes fortement connexes en 2 passes DFS (G et Gᵀ)',
      bridges_articulation: 'Points uniques de défaillance (SPOF) d’un réseau critique',
      edmonds_karp: 'Débit maximal logistique, pipelines & bande passante réseau',
      push_relabel: 'Flot maximal par poussées locales et étiquettes de hauteur',
      min_cut: 'Goulot d’étranglement minimal & segmentation de graphes',
      bipartite_matching: 'Affectation optimale tâches/serveurs ou candidats/postes',
      welsh_powell: 'Planification d’emplois du temps, fréquences & registres CPU',
      hierholzer: 'Tournée passant exactement 1 fois par chaque lien du réseau',
      hamiltonian: 'Visite unique de chaque sommet (problème NP-complet)',
      pagerank: 'Classement de pages web & mesure d’influence dans un réseau',
    };

    const useCase = customGraphActive
      ? 'Algorithme personnalisé exécuté en direct dans le bac à sable'
      : USE_CASES[algo];

    if (trace.error) {
      return [
        `Diagnostic : ${trace.error}`,
        `Graphe : ${graph.nodes.length} sommets · ${graph.edges.length} arêtes`,
        `Complexité : Temps ${trace.meta.complexityTime} · Espace ${trace.meta.complexitySpace}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (algo === 'pagerank') {
      const top = lastStep?.structureItems.slice(0, 3).join(' · ') || 'Convergence atteinte';
      return [
        `Classement Top : ${top}`,
        `Convergence : Amortissement d = 0.85 en ${Math.max(1, trace.steps.length - 1)} itération(s)`,
        `Réseau analysé : ${graph.nodes.length} pages · ${graph.edges.length} liens`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.maxFlow !== undefined || trace.minCutST) {
      const cap = trace.minCutST?.capacity ?? trace.maxFlow ?? 0;
      const cutInfo = trace.minCutST
        ? `Coupe S={${trace.minCutST.setS.map(labelOf).join(',')}} | T={${trace.minCutST.setT.map(labelOf).join(',')}}`
        : `${labelOf(sourceId)} → ${labelOf(targetId)} (capacité saturée)`;
      return [
        `Flot maximal = Coupe min : ${cap}`,
        `Partition réseau : ${cutInfo}`,
        `Complexité : Temps ${trace.meta.complexityTime} · Espace ${trace.meta.complexitySpace}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.totalMstWeight !== undefined) {
      const edgesSel = lastStep?.selectedEdgeIds.length ?? Math.max(0, graph.nodes.length - 1);
      return [
        `Poids minimal du MST : ${trace.totalMstWeight}`,
        `Arbre couvrant : ${edgesSel} arêtes retenues sur ${graph.edges.length}`,
        `Garantie : Connexité totale sans cycle à coût minimum`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.topoOrder && trace.topoOrder.length > 0) {
      return [
        `Ordre topologique : ${trace.topoOrder.map(labelOf).join(' → ')}`,
        `Validation DAG : Aucun cycle détecté (${trace.topoOrder.length}/${graph.nodes.length} sommets)`,
        `Complexité : Temps ${trace.meta.complexityTime} · Espace ${trace.meta.complexitySpace}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.sccList && trace.sccList.length > 0) {
      const groups = trace.sccList.slice(0, 4).map((g) => `{${g.map(labelOf).join(',')}}`).join(' · ');
      return [
        `Composantes (SCC) : ${trace.sccList.length} groupe(s) trouvé(s)`,
        `Partition : ${groups}`,
        `Complexité : Temps linéaire ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.bridges || trace.articulationPoints) {
      const bCnt = trace.bridges?.length ?? 0;
      const aNames = (trace.articulationPoints ?? []).map(labelOf).join(', ') || 'Aucun';
      return [
        `Liens critiques (Ponts) : ${bCnt} arête(s) critique(s)`,
        `Sommets d’articulation : ${aNames}`,
        `Complexité : Un seul DFS en ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.matchingPairs) {
      const pairs = trace.matchingPairs.slice(0, 4).map(([u, v]) => `${labelOf(u)}–${labelOf(v)}`).join(' · ') || 'Aucun';
      return [
        `Couplage maximum : ${trace.matchingPairs.length} paire(s) couplée(s)`,
        `Appariements : ${pairs}`,
        `Complexité : Temps ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.chromaticBound !== undefined) {
      return [
        `Nombre de couleurs : ${trace.chromaticBound} couleur(s) suffisante(s)`,
        `Garantie : Aucun sommet adjacent ne partage la même couleur`,
        `Complexité : Temps ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.eulerTrail && trace.eulerTrail.length > 0) {
      return [
        `Parcours eulérien : ${trace.eulerTrail.map(labelOf).join(' → ')}`,
        `Couverture : ${graph.edges.length}/${graph.edges.length} arêtes parcourues exactement 1 fois`,
        `Complexité : Temps linéaire ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.hamiltonianPath && trace.hamiltonianPath.length > 0) {
      return [
        `${trace.isHamiltonianCycle ? 'Cycle' : 'Chemin'} hamiltonien : ${trace.hamiltonianPath.map(labelOf).join(' → ')}`,
        `Couverture : ${trace.hamiltonianPath.length} sommets visités exactement 1 fois`,
        `Complexité : Recherche combinatoire ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    if (trace.kShortestPaths && trace.kShortestPaths.length > 0) {
      const best = trace.kShortestPaths[0];
      const alt = trace.kShortestPaths[1];
      return [
        `Meilleur itinéraire (#1) : ${best.path.map(labelOf).join(' → ')} (coût ${best.cost})`,
        alt
          ? `Alternative #2 : ${alt.path.map(labelOf).join(' → ')} (coût ${alt.cost})`
          : `Alternatives calculées : ${trace.kShortestPaths.length} chemin(s) distinct(s)`,
        `Complexité : ${trace.meta.complexityTime}`,
        `Usage clé : ${useCase}`,
      ];
    }

    // Default: Shortest path / Traversal (Dijkstra, A*, Bi-A*, Bellman-Ford, SPFA, 0-1 BFS, BFS, DFS, Floyd-Warshall, Johnson)
    const pathLabels = trace.finalPath.map(labelOf);
    const hasPath = pathLabels.length > 0;
    const costLine =
      trace.finalCost !== null
        ? `${trace.finalCost} (${Math.max(0, pathLabels.length - 1)} arête(s) · ${visitedCnt}/${graph.nodes.length} sommets explorés)`
        : `${visitedCnt}/${graph.nodes.length} sommets explorés`;

    return [
      hasPath
        ? `Chemin optimal (${labelOf(sourceId)} → ${labelOf(targetId)}) : ${pathLabels.join(' → ')}`
        : `Résultat : ${visitedCnt}/${graph.nodes.length} sommets atteints depuis ${labelOf(sourceId)}`,
      `Coût & Exploration : ${costLine}`,
      `Propriété : ${trace.meta.supportsNegative ? 'Accepte les poids négatifs' : 'Optimalité garantie pour poids ≥ 0'}`,
      `Usage clé : ${useCase}`,
    ];
  }, [graph, trace, algo, sourceId, targetId, customGraphActive]);

  const renderGraphVideo = useCallback(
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
      const st = trace.steps[Math.min(trace.steps.length - 1, Math.max(0, idx))];
      if (!st) return;
      drawGraphVideoFrame(ctx, width, height, palette, {
        graph,
        step: st,
        stepIdx: idx,
        totalSteps: trace.steps.length,
        subProgress,
        finaleRatio,
        sourceId,
        targetId,
        iterationTable: trace.iterationTable,
        hideAlreadyFixed,
        options,
      });
    },
    [graph, trace.steps, trace.iterationTable, hideAlreadyFixed, sourceId, targetId],
  );

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Algorithm Selector & Custom Blank Graph / Presets */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">Algorithmes de Graphes</span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 font-mono text-[10.5px] text-slate-300">
              Temps : {trace.meta.complexityTime} · Espace : {trace.meta.complexitySpace}
            </span>
            <span className="text-[10.5px] font-mono text-slate-500">({activePresetLabel})</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => createBlankGraph(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#e5484d]/20 hover:bg-[#e5484d]/30 border border-[#e5484d]/50 text-[#ff8a8a] font-semibold cursor-pointer"
              title="Créer votre propre graphe orienté de zéro sans préréglage"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Vierge Orienté (→)
            </button>
            <button
              type="button"
              onClick={() => createBlankGraph(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-white font-semibold cursor-pointer"
              title="Créer votre propre graphe non orienté de zéro sans préréglage"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Vierge Non orienté (—)
            </button>
            <select
              value={activePresetId}
              onChange={(e) => {
                if (e.target.value) loadPreset(e.target.value, false);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 text-slate-200 text-[11px] cursor-pointer max-w-[260px]"
            >
              {!activePresetId && (
                <option value="" disabled>
                  Préréglage : {activePresetLabel}
                </option>
              )}
              {(
                [
                  ['shortest', 'Plus courts chemins'],
                  ['traversal', 'Parcours, Eulérien & Hamiltonien'],
                  ['mst', 'Arbres couvrants MST'],
                  ['structure', 'Flots, Couplage, Coloration & Structure'],
                ] as const
              ).map(([cat, groupLabel]) => {
                const items = GRAPH_PRESETS.filter((p) => p.category === cat);
                return (
                  <optgroup key={cat} label={`${groupLabel} (${items.length})`}>
                    {items.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <button
              type="button"
              onClick={() => loadPreset(recommendedPreset.id, true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                activePresetId === recommendedPreset.id
                  ? 'bg-slate-900 border-white/15 text-slate-300 hover:bg-slate-800'
                  : 'bg-[#e5484d]/20 hover:bg-[#e5484d]/30 border-[#e5484d]/50 text-[#ff8a8a]'
              }`}
              title={`Charger le graphe préréglé conçu pour ${trace.meta.short} : ${recommendedPreset.name}`}
            >
              Préréglage {trace.meta.short}
            </button>
            <button
              type="button"
              onClick={generateRandomGraph}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Aléatoire
            </button>
            <button
              type="button"
              onClick={() => setShowProperties((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                showProperties
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Propriétés
            </button>
            <button
              type="button"
              onClick={() => setShowEdgeCases((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                showEdgeCases
                  ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                  : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
              }`}
              title="Injecteur 1-clic de cas limites (graphe déconnecté, complet K6, cycle négatif, piège Dijkstra...)"
            >
              <Bug className="w-3.5 h-3.5" />
              Cas limites
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer ${
                soundEnabled ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
              title="Activer le son mélodique pendant l’animation du graphe"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Son
            </button>
            {(algo === 'dijkstra' || algo === 'astar' || algo === 'kruskal' || algo === 'prim') && (
              <button
                type="button"
                onClick={() => {
                  setPredictMode((v) => !v);
                  setPlaying(false);
                  setPredictFeedback(null);
                  if (!predictMode) setStepIdx(0);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  predictMode
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
                }`}
                title="Mode pédagogique : cliquez sur le prochain sommet ou la prochaine arête choisie"
              >
                <Target className="w-3.5 h-3.5" />
                Prédis
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCustomSandbox((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                showCustomSandbox || customGraphActive
                  ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                  : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200'
              }`}
              title="Écrire et animer votre propre algorithme de graphe en JavaScript"
            >
              <Terminal className="w-3.5 h-3.5" />
              Mon Code
            </button>
            <button
              type="button"
              onClick={handleExportSvg}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
              title="Exporter l'état courant du graphe au format vectoriel .svg propre"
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
              title="Exporter l'animation du graphe en vidéo HD / 2K / 4K (jusqu'à 1m30, 120 FPS, 8 thèmes couleurs)"
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
            <button
              type="button"
              onClick={saveGraphFavorite}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
              title="Sauvegarder ce graphe dans localStorage (Favoris)"
            >
              {favSavedMsg ? <Check className="w-3.5 h-3.5 text-[#e5484d]" /> : <BookmarkPlus className="w-3.5 h-3.5 text-[#e5484d]" />}
              {favSavedMsg ? 'Sauvé' : 'Favori'}
            </button>
          </div>
        </div>

        {predictMode && (
          <div className="p-3 rounded-lg bg-slate-900 border border-blue-500/45 space-y-1 font-mono text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-blue-300 font-bold">
                {graphPredictPrompt
                  ? graphPredictPrompt.question
                  : 'Algorithme terminé ! Revenez à l’étape 0 pour rejouer le défi.'}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-white">
                Score : {predictScore.ok}/{predictScore.total}
              </span>
            </div>
            {predictFeedback && (
              <div className={predictFeedback.ok ? 'text-blue-300' : 'text-[#ff8a8a]'}>
                {predictFeedback.msg}
              </div>
            )}
          </div>
        )}

        {showCustomSandbox && (
          <div className="space-y-2">
            <CodeSandboxEditor
              domain="graph"
              code={customGraphCode}
              onChange={setCustomGraphCode}
              templates={CUSTOM_GRAPH_TEMPLATES}
              onRun={() => {
                setCustomGraphActive(true);
                setStepIdx(0);
                setPlaying(true);
              }}
              runLabel="Exécuter sur ce graphe"
              error={customSandboxOut?.error}
              errorLine={customSandboxOut?.errorLine}
              apiHint="API Graphe : nodes, edges, source, target, neighbors(u), visit(u, note?), frontier(u), selectEdge(id), setDist(u,d), getDist(u), setPath(ids)"
            />
            {customGraphActive && (
              <button
                type="button"
                onClick={() => setCustomGraphActive(false)}
                className="px-2.5 py-1 rounded bg-slate-900 border border-white/15 font-mono text-[10.5px] text-slate-300 hover:text-white cursor-pointer"
              >
                Revenir à l’algorithme intégré ({trace.meta.short})
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {ALGO_LIST.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAlgo(id);
                setStepIdx(0);
                setPlaying(false);
              }}
              className={`px-2.5 py-1 rounded-lg border font-semibold text-[11px] cursor-pointer transition-colors ${
                algo === id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {ALL_ALGO_META[id].short}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-400">{trace.meta.description}</p>
          {algo === 'yen_k' && (
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px]">
              <span className="text-slate-400">Top-K :</span>
              {[2, 3, 4, 5].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setYenK(k);
                    setStepIdx(0);
                  }}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    yenK === k ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  K={k}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Edge-Case Injector Bar (1-click traps) */}
        {showEdgeCases && (
          <div className="p-3 rounded-lg bg-slate-900 border border-[#e5484d]/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#ff8a8a] text-[11px] flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5" />
                Injecteur de Cas Limites (Edge-Case Generator — 1 clic)
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                Testez les violations d’invariants en direct sur l’algorithme actif
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {GRAPH_EDGE_CASES.map((ec) => (
                <button
                  key={ec.id}
                  type="button"
                  onClick={() => loadEdgeCase(ec.id)}
                  title={ec.title}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-white/15 text-slate-200 text-[10.5px] font-semibold cursor-pointer"
                >
                  {ec.short}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* One-Click Graph Properties Tester */}
        {showProperties && (
          <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2 font-mono text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans font-bold text-white">
                Atelier de Propriétés ({propsReport.nodeCount} sommets · {propsReport.edgeCount} arêtes)
              </span>
              {propsReport.isBipartite && (
                <button
                  type="button"
                  onClick={() => setShowBipartiteOverlay((v) => !v)}
                  className={`px-2.5 py-0.5 rounded border text-[10.5px] font-semibold cursor-pointer ${
                    showBipartiteOverlay
                      ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                      : 'bg-slate-950 border-white/15 text-slate-200'
                  }`}
                >
                  {showBipartiteOverlay ? 'Masquer 2-coloration bipartie' : 'Afficher 2-coloration bipartie'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                { lbl: 'DAG (Acyclique orienté)', ok: propsReport.isDag, txt: propsReport.isDag ? 'OUI' : 'NON' },
                { lbl: 'Biparti (2-colorable)', ok: propsReport.isBipartite, txt: propsReport.isBipartite ? 'OUI' : 'NON' },
                { lbl: 'Connexe (faible)', ok: propsReport.isWeaklyConnected, txt: propsReport.isWeaklyConnected ? 'OUI (1 comp.)' : `${propsReport.connectedComponentsCount} comp.` },
                { lbl: 'Fortement connexe', ok: propsReport.isStronglyConnected, txt: propsReport.isStronglyConnected ? 'OUI (1 SCC)' : `${propsReport.sccCount} SCC` },
                { lbl: 'Complet (K_n)', ok: propsReport.isComplete, txt: propsReport.isComplete ? 'OUI' : 'NON' },
                { lbl: 'Eulérien', ok: propsReport.eulerianStatus !== 'none', txt: propsReport.eulerianStatus === 'circuit' ? 'Circuit' : propsReport.eulerianStatus === 'path' ? 'Chemin' : 'Non' },
              ].map((it) => (
                <div key={it.lbl} className="p-2 rounded bg-slate-950 border border-white/10">
                  <div className="text-[9.5px] text-slate-400">{it.lbl}</div>
                  <div className={`font-bold mt-0.5 ${it.ok ? 'text-[#ff8a8a]' : 'text-slate-400'}`}>{it.txt}</div>
                </div>
              ))}
            </div>
            <div className="text-[10.5px] text-slate-400">{propsReport.eulerianDetail}</div>
          </div>
        )}
      </div>

      {/* 2. Interactive Editor Toolbar + Per-edge Orientation + Source / Target */}
      <div className="p-3.5 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mouse tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['move', 'Déplacer', MousePointer2],
                ['add_node', '+ Sommet', Plus],
                ['add_edge', '+ Arête', Link2],
                ['orient_edge', 'Inverser / Orienter', ArrowLeftRight],
                ['delete', 'Supprimer', Trash2],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTool(id);
                  setEdgeFromId(null);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  tool === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}

            {tool === 'add_node' && (
              <input
                type="text"
                value={newNodeLabel}
                onChange={(e) => setNewNodeLabel(e.target.value)}
                placeholder="Nom du sommet (ex: Paris, Serveur...)"
                className="w-52 px-2 py-1 rounded-lg bg-slate-900 border border-white/15 font-mono text-white text-[11px]"
              />
            )}

            {tool === 'add_edge' && (
              <div className="inline-flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border border-white/15 font-mono text-[11px] text-slate-300">
                <span>Poids :</span>
                <input
                  type="number"
                  value={newEdgeWeight}
                  onChange={(e) => setNewEdgeWeight(Number(e.target.value) || 0)}
                  className="w-14 bg-slate-950 border border-white/15 rounded px-1.5 py-0.5 text-white text-center"
                />
                <button
                  type="button"
                  onClick={() => setNewEdgeDirected((d) => !d)}
                  className={`px-2 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer ${
                    newEdgeDirected
                      ? 'bg-[#e5484d]/25 border-[#e5484d]/60 text-[#ff8a8a]'
                      : 'bg-slate-950 border-white/10 text-slate-300'
                  }`}
                  title="Choisir si cette nouvelle arête est orientée (→) ou bidirectionnelle (—)"
                >
                  {newEdgeDirected ? 'Sens : → (orientée)' : 'Sens : — (bidir.)'}
                </button>
                {edgeFromId && <span className="text-[#ff8a8a]">depuis {labelOf(edgeFromId)} → cliquez la cible</span>}
              </div>
            )}

            {/* Node Shape Selector (Auto / Rectangles / Circles) */}
            <div
              className="inline-flex rounded-lg border border-white/10 overflow-hidden font-mono text-[10.5px]"
              title="Forme des sommets : Auto passe en rectangle dès 3 caractères pour les noms longs"
            >
              {(
                [
                  ['auto', 'Auto'],
                  ['rect', 'Rectangles'],
                  ['circle', 'Cercles'],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setNodeShape(m)}
                  className={`px-2 py-1 cursor-pointer ${
                    nodeShape === m ? 'bg-blue-600 text-white font-bold' : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const nextDir = !graph.directed;
                setGraph((prev) => ({
                  ...prev,
                  directed: nextDir,
                  edges: prev.edges.map((ed) => ({ ...ed, directed: nextDir })),
                }));
                setNewEdgeDirected(nextDir);
                setFormEdgeDirected(nextDir);
                setStepIdx(0);
              }}
              className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer ${
                graph.directed
                  ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
              title="Basculer globalement toutes les arêtes en Orienté (→) ou Non orienté (—)"
            >
              Global : {graph.directed ? 'Orienté (→)' : 'Non orienté (—)'}
            </button>
          </div>

          {/* Source / Target selectors */}
          {graph.nodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <label className="inline-flex items-center gap-1 text-slate-400">
                <span>Départ :</span>
                <select
                  value={sourceId}
                  onChange={(e) => {
                    setSourceId(e.target.value);
                    setStepIdx(0);
                    setPlaying(false);
                  }}
                  className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white cursor-pointer"
                >
                  {graph.nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
                </select>
              </label>
              {trace.meta.needsTarget && (
                <label className="inline-flex items-center gap-1 text-slate-400">
                  <span>
                    {algo === 'edmonds_karp' || algo === 'push_relabel' || algo === 'min_cut'
                      ? 'Puits :'
                      : 'Arrivée :'}
                  </span>
                  <select
                    value={targetId}
                    onChange={(e) => {
                      setTargetId(e.target.value);
                      setStepIdx(0);
                      setPlaying(false);
                    }}
                    className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white cursor-pointer"
                  >
                    {graph.nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>

        {/* Helpful direct-edit hint */}
        <div className="text-[10.5px] font-mono text-slate-500">
          Astuce : <span className="text-slate-300">double-cliquez un sommet</span> pour le renommer (ou éditez-le directement dans l’en-tête du tableau) ·{' '}
          <span className="text-slate-300">cliquez sur un poids</span> dans le graphe pour le modifier instantanément ·{' '}
          <span className="text-slate-300">glissez un sommet</span> pour le déplacer librement.
        </div>

        {/* Warnings / Errors */}
        {trace.error && (
          <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 font-mono flex flex-wrap items-center justify-between gap-2">
            <span>{trace.error}</span>
            <button
              type="button"
              onClick={() => loadPreset(recommendedPreset.id, true)}
              className="px-2.5 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white font-sans text-[11px] font-semibold cursor-pointer shrink-0"
            >
              Charger le préréglage adapté ({recommendedPreset.name})
            </button>
          </div>
        )}
        {trace.warning && (
          <div className="p-2.5 rounded-lg bg-[#e5484d]/15 border border-[#e5484d]/45 text-[#ff9a9a] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span>{trace.warning}</span>
            {activePresetId !== recommendedPreset.id && (
              <button
                type="button"
                onClick={() => loadPreset(recommendedPreset.id, true)}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-[#e5484d]/50 text-[#ff8a8a] font-sans text-[10.5px] font-semibold cursor-pointer shrink-0"
              >
                Charger : {recommendedPreset.name}
              </button>
            )}
          </div>
        )}

        {/* Interactive SVG Graph Canvas */}
        <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden select-none">
          <svg
            ref={svgRef}
            viewBox="0 0 780 370"
            className={`w-full h-[370px] touch-none ${
              tool === 'add_node' ? 'cursor-crosshair' : tool === 'delete' ? 'cursor-not-allowed' : 'cursor-default'
            }`}
            onClick={handleSvgClick}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={(ev) => {
              if (draggingId) {
                try {
                  ev.currentTarget.releasePointerCapture(ev.pointerId);
                } catch {}
              }
              setDraggingId(null);
            }}
            onPointerCancel={() => setDraggingId(null)}
          >
            <defs>
              <marker id="arrow-muted" markerWidth="9" markerHeight="9" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill="#64748b" />
              </marker>
              <marker id="arrow-active" markerWidth="9" markerHeight="9" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill="#ff8a8a" />
              </marker>
              <marker id="arrow-path" markerWidth="9" markerHeight="9" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill="#e5484d" />
              </marker>
            </defs>

            {/* Subtle dot grid */}
            {Array.from({ length: 15 }, (_, c) =>
              Array.from({ length: 7 }, (_, r) => (
                <circle key={`g-${c}-${r}`} cx={40 + c * 50} cy={35 + r * 50} r={1} fill="#1e293b" />
              )),
            )}

            {/* Empty canvas prompt */}
            {graph.nodes.length === 0 && (
              <text
                x={390}
                y={185}
                textAnchor="middle"
                fill="#64748b"
                fontSize={13}
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                Cliquez n’importe où ici pour poser vos sommets, puis utilisez « + Arête » pour relier et orienter librement.
              </text>
            )}

            {/* Edges (arrows land flush on circle OR adaptive rectangle borders!) */}
            {graph.edges.map((ed) => {
              const a = nodeMap.get(ed.from);
              const b = nodeMap.get(ed.to);
              if (!a || !b) return null;

              const geomA = computeNodeGeometry(a.label, nodeShape);
              const geomB = computeNodeGeometry(b.label, nodeShape);

              const edDirected = isEdgeDirected(ed, graph.directed);
              const isPath = currentStep?.pathEdgeIds.includes(ed.id);
              const isActive = currentStep?.activeEdgeIds.includes(ed.id);
              const isSelected = currentStep?.selectedEdgeIds.includes(ed.id);
              const isEditingThis = editingEdgeId === ed.id;

              const hasReverse =
                edDirected && graph.edges.some((o) => o.from === ed.to && o.to === ed.from);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;

              const startOff = borderOffset(geomA, ux, uy, 2);
              const endOff = borderOffset(geomB, -ux, -uy, edDirected ? 4 : 2);
              const x1 = a.x + ux * Math.min(startOff, len * 0.45);
              const y1 = a.y + uy * Math.min(startOff, len * 0.45);
              const x2 = b.x - ux * Math.min(endOff, len * 0.45);
              const y2 = b.y - uy * Math.min(endOff, len * 0.45);

              const nx = (-dy / len) * (hasReverse ? 18 : 0);
              const ny = (dx / len) * (hasReverse ? 18 : 0);

              const mx = (x1 + x2) / 2 + nx;
              const my = (y1 + y2) / 2 + ny;

              const stroke = isPath
                ? '#e5484d'
                : isActive
                ? '#ff8a8a'
                : isSelected
                ? '#f8fafc'
                : '#475569';
              const strokeWidth = isPath ? 3.5 : isActive ? 3 : isSelected ? 2.5 : 1.75;
              const marker = edDirected
                ? isPath
                  ? 'url(#arrow-path)'
                  : isActive
                  ? 'url(#arrow-active)'
                  : 'url(#arrow-muted)'
                : undefined;

              const flowVal = currentStep?.flowMap?.[ed.id];
              const weightLabel =
                (algo === 'edmonds_karp' || algo === 'push_relabel') && flowVal !== undefined
                  ? `${flowVal}/${ed.weight}`
                  : String(ed.weight);
              const pillW = Math.max(36, weightLabel.length * 7.5 + 14);

              return (
                <g
                  key={ed.id}
                  data-graph-interactive="true"
                  onClick={(ev) => handleEdgeClick(ed.id, ev)}
                  className="cursor-pointer"
                >
                  {/* Wider invisible hit line for easy clicking */}
                  {hasReverse ? (
                    <>
                      <path
                        d={`M ${x1} ${y1} Q ${mx + nx * 0.6} ${my + ny * 0.6} ${x2} ${y2}`}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={12}
                      />
                      <path
                        d={`M ${x1} ${y1} Q ${mx + nx * 0.6} ${my + ny * 0.6} ${x2} ${y2}`}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeWidth}
                        strokeDasharray={isActive && !isPath ? '6 3' : undefined}
                        markerEnd={marker}
                      />
                    </>
                  ) : (
                    <>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={12} />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={stroke}
                        strokeWidth={strokeWidth}
                        strokeDasharray={isActive && !isPath ? '6 3' : undefined}
                        markerEnd={marker}
                      />
                    </>
                  )}
                  {!isEditingThis && (
                    <g>
                      <title>Cliquer pour modifier le poids directement</title>
                      <rect
                        x={mx - pillW / 2}
                        y={my - 10}
                        width={pillW}
                        height={20}
                        rx={5}
                        fill="#0f172a"
                        stroke={isPath ? '#e5484d' : isActive ? '#ff8a8a' : '#475569'}
                        strokeWidth={1.2}
                      />
                      <text
                        x={mx}
                        y={my + 3.5}
                        textAnchor="middle"
                        fill={isPath || isActive ? '#ffffff' : '#e2e8f0'}
                        fontSize={10.5}
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                        fontWeight="bold"
                      >
                        {weightLabel}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Nodes (Adaptive Rectangles OR Circles + Double-Click Inline Rename) */}
            {graph.nodes.map((n) => {
              const geom = computeNodeGeometry(n.label, nodeShape);
              const isCurrent = currentStep?.currentNode === n.id;
              const isPath = currentStep?.pathNodeIds.includes(n.id);
              const isVisited = currentStep?.visitedNodes.includes(n.id);
              const isFrontier = currentStep?.frontierNodes.includes(n.id);
              const isEdgeOrigin = edgeFromId === n.id;
              const sccGroup = currentStep?.sccGroups?.[n.id];

              let fill = '#0f172a';
              let stroke = '#475569';
              if (showBipartiteOverlay && propsReport.isBipartite) {
                const col = propsReport.bipartiteColors[n.id];
                fill = col === 0 ? '#e5484d' : '#334155';
                stroke = '#ffffff';
              } else if (sccGroup !== undefined) {
                fill = SCC_FILLS[(sccGroup - 1) % SCC_FILLS.length];
                stroke = '#ffffff';
              } else if (isCurrent || isPath) {
                fill = '#e5484d';
                stroke = '#ffffff';
              } else if (isVisited) {
                fill = '#1e293b';
                stroke = '#cbd5e1';
              } else if (isFrontier) {
                fill = '#1e1b22';
                stroke = '#e5484d';
              }
              if (isEdgeOrigin) stroke = '#ff8a8a';

              const distVal = currentStep?.distances?.[n.id];
              const fVal = currentStep?.heuristicF?.[n.id];
              let subBadge = '';
              if (algo === 'astar' && fVal !== undefined && Number.isFinite(fVal)) {
                subBadge = `g=${currentStep?.heuristicG?.[n.id]} f=${fVal.toFixed(1)}`;
              } else if (sccGroup !== undefined) {
                subBadge = algo === 'welsh_powell' ? `C${sccGroup}` : `SCC#${sccGroup}`;
              } else if (distVal !== undefined) {
                subBadge = Number.isFinite(distVal)
                  ? `${algo === 'topo_kahn' ? 'deg=' : algo === 'push_relabel' ? 'h=' : 'd='}${distVal}`
                  : '∞';
              }

              const showHalo = isCurrent || n.id === sourceId || (trace.meta.needsTarget && n.id === targetId);
              const haloColor = isCurrent ? '#e5484d' : n.id === sourceId ? '#ffffff' : '#ff8a8a';
              const subY = geom.kind === 'rect' ? n.y + geom.h / 2 + 13 : n.y + geom.r + 13;

              return (
                <g
                  key={n.id}
                  data-graph-interactive="true"
                  onPointerDown={(ev) => {
                    if (tool === 'move' && editingNodeId !== n.id) {
                      ev.stopPropagation();
                      const pt = getSvgCoords(ev.clientX, ev.clientY);
                      if (pt) {
                        dragOffsetRef.current = { dx: n.x - pt.x, dy: n.y - pt.y };
                      }
                      try {
                        svgRef.current?.setPointerCapture(ev.pointerId);
                      } catch {}
                      setDraggingId(n.id);
                    }
                  }}
                  onClick={(ev) => handleNodeClick(n.id, ev)}
                  onDoubleClick={(ev) => {
                    ev.stopPropagation();
                    setDraggingId(null);
                    setEditingEdgeId(null);
                    setEditingNodeId(n.id);
                    setEditingNodeLabel(n.label);
                  }}
                  className={tool === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
                >
                  <title>{n.label} — Double-cliquer pour renommer</title>
                  {geom.kind === 'rect' ? (
                    <>
                      {showHalo && (
                        <rect
                          x={n.x - geom.w / 2 - 4}
                          y={n.y - geom.h / 2 - 4}
                          width={geom.w + 8}
                          height={geom.h + 8}
                          rx={11}
                          fill="none"
                          stroke={haloColor}
                          strokeWidth={1.5}
                          strokeDasharray={isCurrent ? undefined : '4 3'}
                        />
                      )}
                      <rect
                        x={n.x - geom.w / 2}
                        y={n.y - geom.h / 2}
                        width={geom.w}
                        height={geom.h}
                        rx={8}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={2}
                      />
                    </>
                  ) : (
                    <>
                      {showHalo && (
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={geom.r + 5}
                          fill="none"
                          stroke={haloColor}
                          strokeWidth={1.5}
                          strokeDasharray={isCurrent ? undefined : '4 3'}
                        />
                      )}
                      <circle cx={n.x} cy={n.y} r={geom.r} fill={fill} stroke={stroke} strokeWidth={2} />
                    </>
                  )}

                  {editingNodeId !== n.id && (
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={11.5}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fontWeight="bold"
                    >
                      {n.label}
                    </text>
                  )}

                  {subBadge && (
                    <text
                      x={n.x}
                      y={subY}
                      textAnchor="middle"
                      fill={isPath || isCurrent ? '#ff8a8a' : '#94a3b8'}
                      fontSize={9.5}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      fontWeight="bold"
                    >
                      {subBadge}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Inline SVG Overlay Editor for Edge Weight + Quick Orient */}
            {editingEdgeId && (() => {
              const ed = graph.edges.find((x) => x.id === editingEdgeId);
              if (!ed) return null;
              const a = nodeMap.get(ed.from);
              const b = nodeMap.get(ed.to);
              if (!a || !b) return null;
              const edDir = isEdgeDirected(ed, graph.directed);
              const cx = Math.max(82, Math.min(698, (a.x + b.x) / 2));
              const cy = Math.max(22, Math.min(346, (a.y + b.y) / 2));
              return (
                <foreignObject
                  x={cx - 76}
                  y={cy - 17}
                  width={152}
                  height={34}
                  data-graph-interactive="true"
                >
                  <div
                    onClick={(ev) => ev.stopPropagation()}
                    className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-950 border border-[#e5484d] shadow-lg"
                  >
                    <input
                      type="number"
                      autoFocus
                      value={editingEdgeWeight}
                      onChange={(ev) => setEditingEdgeWeight(ev.target.value)}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter') commitInlineEdgeWeight();
                        if (ev.key === 'Escape') setEditingEdgeId(null);
                      }}
                      className="w-14 px-1 py-0.5 rounded bg-slate-900 border border-white/20 font-mono text-[11px] text-white text-center focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => reverseEdgeDirection(ed.id)}
                      className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-white cursor-pointer"
                      title="Inverser le sens"
                    >
                      ⇄
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleEdgeDirectedMode(ed.id)}
                      className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-[#ff8a8a] cursor-pointer"
                      title="Basculer orientée / bidirectionnelle"
                    >
                      {edDir ? '→' : '—'}
                    </button>
                    <button
                      type="button"
                      onClick={commitInlineEdgeWeight}
                      className="px-1.5 py-0.5 rounded bg-[#e5484d] text-[10px] font-bold text-white cursor-pointer"
                      title="Valider (Entrée)"
                    >
                      OK
                    </button>
                  </div>
                </foreignObject>
              );
            })()}

            {/* Inline SVG Overlay Editor for Renaming a Node directly on Canvas */}
            {editingNodeId && (() => {
              const nd = nodeMap.get(editingNodeId);
              if (!nd) return null;
              const cx = Math.max(85, Math.min(695, nd.x));
              const cy = Math.max(22, Math.min(346, nd.y));
              return (
                <foreignObject
                  x={cx - 80}
                  y={cy - 17}
                  width={160}
                  height={34}
                  data-graph-interactive="true"
                >
                  <div
                    onClick={(ev) => ev.stopPropagation()}
                    className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-950 border border-[#e5484d] shadow-lg"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={editingNodeLabel}
                      onChange={(ev) => setEditingNodeLabel(ev.target.value)}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter') commitInlineNodeRename();
                        if (ev.key === 'Escape') setEditingNodeId(null);
                      }}
                      onBlur={commitInlineNodeRename}
                      className="w-28 px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono text-[11px] text-white text-center focus:outline-none"
                    />
                    <button
                      type="button"
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        commitInlineNodeRename();
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#e5484d] text-[10px] font-bold text-white cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                </foreignObject>
              );
            })()}
          </svg>
        </div>

        {/* Playback Controls + Step Explanation + Data Structure Live State */}
        {currentStep && (
          <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx(0);
                  }}
                  className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
                  title="Début"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((c) => Math.max(0, c - 1));
                  }}
                  className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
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
                  {playing ? 'Pause' : 'Lecture'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((c) => Math.min(maxStep, c + 1));
                  }}
                  className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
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
                  className="p-1.5 rounded bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
                  title="Résultat final"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                <span className="ml-1 font-mono text-white font-bold">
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
                  { ms: 600, lbl: 'Normal' },
                  { ms: 220, lbl: 'Rapide' },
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

            <div className="font-mono text-[11px] space-y-1">
              <div>
                <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                  {currentStep.phase}
                </span>
                <strong className="text-white">{currentStep.action}</strong>
              </div>
              <div className="text-slate-300">{currentStep.detail}</div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/5 font-mono text-[10.5px]">
              <span className="text-slate-400 font-semibold">{currentStep.structureLabel} :</span>
              {currentStep.structureItems.length === 0 ? (
                <span className="text-slate-500">∅ (vide)</span>
              ) : (
                currentStep.structureItems.map((it, idx) => (
                  <span
                    key={`${it}-${idx}`}
                    className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-200"
                  >
                    {it}
                  </span>
                ))
              )}
            </div>

            {/* Live Invariants & Assertions Panel */}
            {liveInvariants.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10.5px] font-sans font-bold text-slate-400 uppercase tracking-wider">
                  Invariants &amp; Assertions vérifiés en direct (étape {safeStep})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[10.5px]">
                  {liveInvariants.map((inv) => (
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
                      <div className="min-w-0">
                        <div className="font-bold flex items-center gap-1.5">
                          <span className="truncate">{inv.label}</span>
                          <span
                            className={`px-1 rounded text-[9px] shrink-0 ${
                              inv.severity === 'violation'
                                ? 'bg-red-500 text-white'
                                : inv.severity === 'warn'
                                ? 'bg-[#e5484d]/30 text-[#ff8a8a]'
                                : 'bg-blue-600/30 text-blue-300'
                            }`}
                          >
                            {inv.severity === 'violation' ? 'VIOLATION' : inv.severity === 'warn' ? 'TRANSITOIRE' : 'OK'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{inv.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Visual Recursive Call Stack (DFS, Tarjan SCC, Hamiltonian) */}
            {recursiveCallStack && recursiveCallStack.snapshots.length > 0 && (() => {
              const ratio = maxStep > 0 ? safeStep / maxStep : 0;
              const autoIdx = Math.min(
                recursiveCallStack.snapshots.length - 1,
                Math.round(ratio * (recursiveCallStack.snapshots.length - 1)),
              );
              const snapIdx = Math.min(recursiveCallStack.snapshots.length - 1, callStackIdx > 0 ? callStackIdx : autoIdx);
              const snap = recursiveCallStack.snapshots[snapIdx];
              return (
                <div className="pt-2 border-t border-white/10 space-y-1.5 font-mono text-[10.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#e5484d]" />
                      Pile d’appels récursive — {recursiveCallStack.algoLabel} ({recursiveCallStack.totalCalls} appels · prof. max {recursiveCallStack.maxDepth})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={recursiveCallStack.snapshots.length - 1}
                        value={snapIdx}
                        onChange={(e) => setCallStackIdx(Number(e.target.value))}
                        className="w-28 accent-[#e5484d]"
                      />
                      <span className="text-slate-400">
                        Frame {snapIdx + 1}/{recursiveCallStack.snapshots.length}
                      </span>
                    </div>
                  </div>
                  <div className="text-slate-300">{snap.eventLabel}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {snap.stack.length === 0 ? (
                      <span className="text-slate-500">Pile vide (retour terminé).</span>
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
        )}
      </div>

      {/* 3. Synchronized Tables, Adjacency Matrix/List & Code/Mermaid Export */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['iterations', 'Tableau des itérations / Matrice', Table2],
                ['steps_log', `Journal pas-à-pas (${trace.steps.length})`, Play],
                ['adjacency', 'Matrice, Liste & Édition arêtes', Link2],
                ['export', 'Export Mermaid / JSON / Code', Code2],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBottomTab(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  bottomTab === id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            {bottomTab === 'steps_log' && (
              <button
                type="button"
                onClick={() => setAutoFollowLog((v) => !v)}
                className={`px-2 py-1 rounded border text-[10.5px] cursor-pointer ${
                  autoFollowLog
                    ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/10 text-slate-400'
                }`}
              >
                Suivi auto : {autoFollowLog ? 'ON' : 'OFF'}
              </button>
            )}
            {bottomTab === 'iterations' && hasCascadeRows && (
              <button
                type="button"
                onClick={() => setHideAlreadyFixed((v) => !v)}
                className={`px-2 py-1 rounded border text-[10.5px] cursor-pointer ${
                  hideAlreadyFixed
                    ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
                title="Mode cours : ne pas répéter les sommets déjà fixés dans les lignes suivantes"
              >
                Masquer fixés : {hideAlreadyFixed ? 'ON' : 'OFF'}
              </button>
            )}
            {(bottomTab === 'iterations' || bottomTab === 'steps_log') && (
              <button
                type="button"
                onClick={() => setExpandTable((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10.5px] text-slate-300 cursor-pointer"
              >
                {expandTable ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                {expandTable ? 'Compact' : 'Tout afficher'}
              </button>
            )}

            {(algo === 'edmonds_karp' || algo === 'push_relabel') && trace.maxFlow !== undefined && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Flot Maximal = {trace.maxFlow}
              </span>
            )}
            {(algo === 'prim' || algo === 'kruskal' || algo === 'chu_liu_edmonds') && trace.totalMstWeight !== undefined && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {algo === 'chu_liu_edmonds' ? 'Arborescence MST' : 'Poids Total MST'} = {trace.totalMstWeight}
              </span>
            )}
            {algo === 'welsh_powell' && trace.chromaticBound !== undefined && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Coloration : {trace.chromaticBound} couleur(s)
              </span>
            )}
            {algo === 'bipartite_matching' && trace.matchingPairs && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Couplage Max = {trace.matchingPairs.length} paire(s)
              </span>
            )}
            {algo === 'hierholzer' && trace.eulerTrail && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Eulérien : {trace.eulerTrail.map(labelOf).join(' → ')}
              </span>
            )}
            {algo === 'hamiltonian' && trace.hamiltonianPath && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {trace.isHamiltonianCycle ? 'Cycle' : 'Chemin'} Hamiltonien : {trace.hamiltonianPath.map(labelOf).join(' → ')}
              </span>
            )}
            {(algo === 'dijkstra' || algo === 'bellman_ford' || algo === 'astar' || algo === 'bfs' || algo === 'spfa' || algo === 'bfs01' || algo === 'johnson') &&
              trace.finalCost !== null && (
                <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                  Coût optimal : {trace.finalCost} ({trace.finalPath.map(labelOf).join(' → ')})
                </span>
              )}
            {algo === 'topo_kahn' && trace.topoOrder && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Ordre : {trace.topoOrder.map(labelOf).join(' → ')}
              </span>
            )}
            {(algo === 'tarjan_scc' || algo === 'kosaraju_scc') && trace.sccList && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {trace.sccList.length} composante(s) fortement connexe(s)
              </span>
            )}
            {algo === 'bridges_articulation' && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {trace.bridges?.length ?? 0} pont(s) · {trace.articulationPoints?.length ?? 0} articulation(s)
              </span>
            )}
            {algo === 'min_cut' && trace.minCutST && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                Coupe s-t = {trace.minCutST.capacity} · Stoer-Wagner = {trace.globalMinCut?.capacity ?? '—'}
              </span>
            )}
            {algo === 'yen_k' && trace.kShortestPaths && (
              <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
                {trace.kShortestPaths.length} itinéraire(s) trouvés
              </span>
            )}
          </div>
        </div>

        {/* Yen K-Shortest Paths Interactive Selector */}
        {algo === 'yen_k' && trace.kShortestPaths && trace.kShortestPaths.length > 0 && (
          <div className="flex flex-wrap gap-2 font-mono text-[11px]">
            {trace.kShortestPaths.map((kp, idx) => (
              <button
                key={kp.rank}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
                className={`px-2.5 py-1.5 rounded-lg border cursor-pointer text-left ${
                  safeStep === idx
                    ? 'bg-[#e5484d]/20 border-[#e5484d] text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <strong className="text-[#ff8a8a]">Top #{kp.rank}</strong> (coût {kp.cost}) : {kp.path.map(labelOf).join(' → ')}
              </button>
            ))}
          </div>
        )}

        {/* 3A. Classic Textbook Iteration Table OR Floyd-Warshall / Johnson Live Matrix */}
        {bottomTab === 'iterations' && (
          <div className="space-y-3">
            {(algo === 'floyd_warshall' || algo === 'johnson') && currentStep?.floydMatrix && (
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] text-slate-300">
                  Matrice des plus courts chemins toutes paires —{' '}
                  <strong className="text-[#ff8a8a]">Pivot k = {currentStep.floydMatrix.kLabel}</strong>
                </div>
                <div className="overflow-auto rounded-lg border border-white/10">
                  <table className="w-full text-center font-mono text-[11px]">
                    <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="px-2 py-1.5 text-left">De \ Vers</th>
                        {currentStep.floydMatrix.labels.map((l) => (
                          <th key={l} className="px-2 py-1.5">
                            {l}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {currentStep.floydMatrix.dist.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-900/60">
                          <td className="px-2 py-1 text-left font-bold text-white bg-slate-900/40">
                            {currentStep.floydMatrix!.labels[i]}
                          </td>
                          {row.map((val, j) => (
                            <td
                              key={j}
                              className={`px-2 py-1 ${
                                i === j
                                  ? 'text-slate-500'
                                  : Number.isFinite(val)
                                  ? 'text-white font-semibold'
                                  : 'text-slate-600'
                              }`}
                            >
                              {Number.isFinite(val) ? val : '∞'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div
              className={`overflow-auto rounded-lg border border-white/10 ${
                expandTable ? '' : 'max-h-[420px]'
              }`}
            >
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                  <tr>
                    <th className="px-2.5 py-1.5">Étape</th>
                    <th className="px-2.5 py-1.5">{hasCascadeRows ? 'Sommet fixé' : 'Sélection'}</th>
                    {trace.iterationTable.nodeIds.map((id) => (
                      <th key={id} className="px-2 py-1.5">
                        <input
                          type="text"
                          value={labelOf(id)}
                          onChange={(e) => renameNode(id, e.target.value, false)}
                          onBlur={(e) => renameNode(id, e.target.value, true)}
                          title="Modifier directement le nom de ce sommet"
                          className="w-24 min-w-[60px] px-1.5 py-0.5 rounded bg-slate-950/70 hover:bg-slate-950 focus:bg-slate-950 border border-transparent hover:border-white/15 focus:border-[#e5484d] font-mono text-[11px] font-bold text-white focus:outline-none"
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {trace.iterationTable.rows.map((r, idx) => {
                    const alreadySet = new Set(r.alreadyFixedIds ?? []);
                    const isSyncedRow = r.stepIndex !== undefined && safeStep === r.stepIndex;
                    return (
                      <tr
                        key={idx}
                        onClick={() => {
                          if (r.stepIndex !== undefined) {
                            setPlaying(false);
                            setStepIdx(r.stepIndex);
                          }
                        }}
                        className={`${r.stepIndex !== undefined ? 'cursor-pointer' : ''} ${
                          isSyncedRow ? 'bg-[#e5484d]/10' : 'hover:bg-slate-900/60'
                        }`}
                      >
                        <td className="px-2.5 py-1.5 text-slate-300 font-bold whitespace-nowrap">{r.step}</td>
                        <td className="px-2.5 py-1.5 text-[#ff8a8a] font-bold whitespace-nowrap">{r.chosen}</td>
                        {trace.iterationTable.nodeIds.map((id) => {
                          const isAlreadyFixed = alreadySet.has(id);
                          const isFixedNow = r.fixedNodeId === id;
                          const cellText =
                            hideAlreadyFixed || !r.fullValues
                              ? (r.values[id] ?? '')
                              : (r.fullValues[id] ?? r.values[id] ?? '');

                          if (hideAlreadyFixed && isAlreadyFixed) {
                            return <td key={id} className="px-2.5 py-1.5" />;
                          }

                          const isInitSource = idx === 0 && cellText === '0';
                          const isInf = cellText === '∞';

                          return (
                            <td
                              key={id}
                              className={`px-2.5 py-1.5 whitespace-nowrap ${
                                isFixedNow
                                  ? 'text-white font-bold bg-[#e5484d]/15 border-x border-[#e5484d]/25'
                                  : isInitSource
                                  ? 'text-white font-bold'
                                  : isAlreadyFixed
                                  ? 'text-slate-500'
                                  : isInf
                                  ? 'text-slate-500'
                                  : 'text-slate-200'
                              }`}
                            >
                              {cellText}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3B. Clickable Full Step Log with Auto-Follow Scroll */}
        {bottomTab === 'steps_log' && (
          <div
            ref={stepLogContainerRef}
            className={`overflow-auto rounded-lg border border-white/10 ${
              expandTable ? '' : 'max-h-[420px]'
            }`}
          >
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                <tr>
                  <th className="px-2.5 py-1.5">#</th>
                  <th className="px-2.5 py-1.5">Phase</th>
                  <th className="px-2.5 py-1.5">Action</th>
                  <th className="px-2.5 py-1.5">Explication</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {trace.steps.map((st) => {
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
                        active ? 'bg-[#e5484d]/20' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-2.5 py-1 text-slate-400 font-bold">{st.index}</td>
                      <td className="px-2.5 py-1 text-[#ff8a8a] whitespace-nowrap">{st.phase}</td>
                      <td className="px-2.5 py-1 text-white font-semibold">{st.action}</td>
                      <td className="px-2.5 py-1 text-slate-300">{st.detail}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 3C. Adjacency Matrix, Adjacency List & Live Per-Edge Orientation Editor */}
        {bottomTab === 'adjacency' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="space-y-2">
              <div className="font-semibold text-slate-300">Matrice d’adjacence (poids)</div>
              <div className="overflow-auto max-h-64 rounded-lg border border-white/10">
                <table className="w-full text-center font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="px-2 py-1 text-left"></th>
                      {trace.adjacencyMatrix.labels.map((l) => (
                        <th key={l} className="px-2 py-1">
                          {l}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {trace.adjacencyMatrix.matrix.map((row, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1 text-left font-bold text-white bg-slate-900/50">
                          {trace.adjacencyMatrix.labels[i]}
                        </td>
                        {row.map((cell, j) => (
                          <td
                            key={j}
                            className={`px-2 py-1 ${cell !== null ? 'text-white font-bold' : 'text-slate-600'}`}
                          >
                            {cell !== null ? cell : '·'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[10.5px] space-y-1 max-h-44 overflow-y-auto">
                <div className="text-slate-400 font-semibold">Liste d’adjacence :</div>
                {trace.adjacencyList.map((row) => (
                  <div key={row.nodeId} className="text-slate-300">
                    <strong className="text-white">{row.label}</strong> →{' '}
                    {row.neighbors.length > 0
                      ? row.neighbors.map((nb) => `${nb.toLabel}(${nb.weight})`).join(', ')
                      : '∅'}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {/* Direct Node Renaming Grid inside Table Panel */}
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-300">
                  Sommets — Renommage libre (noms longs supportés en rectangle)
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono">
                  {graph.nodes.map((n) => (
                    <div
                      key={n.id}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-white/10"
                    >
                      <span className="text-[9.5px] text-slate-500">{n.id}:</span>
                      <input
                        type="text"
                        value={n.label}
                        onChange={(e) => renameNode(n.id, e.target.value, false)}
                        onBlur={(e) => renameNode(n.id, e.target.value, true)}
                        className="w-28 px-1 py-0.5 rounded bg-slate-950 border border-white/15 text-white text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="font-semibold text-slate-300">
                Éditeur direct des arêtes (poids, sens →/← et orientation libre par arête)
              </div>
              {graph.nodes.length >= 2 && (
                <div className="flex flex-wrap items-center gap-1.5 font-mono">
                  <select
                    value={formFrom}
                    onChange={(e) => setFormFrom(e.target.value)}
                    className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                  >
                    {graph.nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setFormEdgeDirected((d) => !d)}
                    className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-[#ff8a8a] font-bold cursor-pointer"
                    title="Basculer Orientée (→) / Bidirectionnelle (—)"
                  >
                    {formEdgeDirected ? '→' : '—'}
                  </button>
                  <select
                    value={formTo}
                    onChange={(e) => setFormTo(e.target.value)}
                    className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                  >
                    {graph.nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={formWeight}
                    onChange={(e) => setFormWeight(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (formFrom === formTo) return;
                      setGraph((prev) => ({
                        ...prev,
                        edges: [
                          ...prev.edges,
                          {
                            id: `ed-${Date.now()}`,
                            from: formFrom,
                            to: formTo,
                            weight: formWeight,
                            directed: formEdgeDirected,
                          },
                        ],
                      }));
                      setStepIdx(0);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Ajouter
                  </button>
                </div>
              )}

              <div className="overflow-auto max-h-72 rounded-lg border border-white/10">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                    <tr>
                      <th className="px-2 py-1">Arête</th>
                      <th className="px-2 py-1">Sens</th>
                      <th className="px-2 py-1">Poids</th>
                      <th className="px-2 py-1 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {graph.edges.map((ed) => {
                      const edDir = isEdgeDirected(ed, graph.directed);
                      return (
                        <tr key={ed.id} className="hover:bg-slate-900/60">
                          <td className="px-2 py-1 text-white font-bold">
                            {labelOf(ed.from)} {edDir ? '→' : '—'} {labelOf(ed.to)}
                          </td>
                          <td className="px-2 py-1 space-x-1">
                            <button
                              type="button"
                              onClick={() => toggleEdgeDirectedMode(ed.id)}
                              className={`px-1.5 py-0.5 rounded border text-[10px] cursor-pointer ${
                                edDir
                                  ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                                  : 'bg-slate-900 border-white/10 text-slate-300'
                              }`}
                              title="Basculer cette arête entre orientée (→) et bidirectionnelle (—)"
                            >
                              {edDir ? 'Orientée →' : 'Bidir. —'}
                            </button>
                            <button
                              type="button"
                              onClick={() => reverseEdgeDirection(ed.id)}
                              className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                              title="Inverser le sens (A → B devient B → A)"
                            >
                              ⇄
                            </button>
                          </td>
                          <td className="px-2 py-1">
                            <input
                              type="number"
                              value={ed.weight}
                              onChange={(e) => {
                                const w = Number(e.target.value) || 0;
                                setGraph((prev) => ({
                                  ...prev,
                                  edges: prev.edges.map((x) => (x.id === ed.id ? { ...x, weight: w } : x)),
                                }));
                              }}
                              className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
                            />
                          </td>
                          <td className="px-2 py-1 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setGraph((prev) => ({
                                  ...prev,
                                  edges: prev.edges.filter((x) => x.id !== ed.id),
                                }))
                              }
                              className="text-slate-500 hover:text-[#e5484d] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3 inline" />
                            </button>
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

        {/* 3D. Mermaid / JSON / Python / C++ / Rust Export */}
        {bottomTab === 'export' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['mermaid', 'Mermaid'],
                    ['json', 'Graphe JSON'],
                    ['repro_py', 'Script autonome (.py)'],
                    ['repro_node', 'Script autonome (.mjs)'],
                    ['multi_json', 'Multi-scénarios JSON'],
                    ['python', 'Modèle Python'],
                    ['cpp', 'Modèle C++'],
                    ['rust', 'Modèle Rust'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setExportLang(k)}
                    className={`px-2.5 py-1 rounded border font-mono text-[10.5px] cursor-pointer ${
                      exportLang === k
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const ext =
                      exportLang === 'repro_py' || exportLang === 'python'
                        ? 'py'
                        : exportLang === 'repro_node'
                        ? 'mjs'
                        : exportLang === 'json' || exportLang === 'multi_json'
                        ? 'json'
                        : exportLang === 'cpp'
                        ? 'cpp'
                        : exportLang === 'rust'
                        ? 'rs'
                        : 'mmd';
                    downloadTextFile(`cryptinel_${algo}_${exportLang}.${ext}`, exportText);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#e5484d]" />
                  Télécharger
                </button>
                <button
                  type="button"
                  onClick={copyExport}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Copier
                </button>
              </div>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200 overflow-x-auto max-h-72 whitespace-pre">
              {exportText}
            </pre>
          </div>
        )}
      </div>

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`graph_${algo}`}
        defaultTitle={trace.meta.name}
        defaultSubtitle={`Temps ${trace.meta.complexityTime} · Espace ${trace.meta.complexitySpace} · ${graph.nodes.length} sommets, ${graph.edges.length} arêtes`}
        totalSteps={trace.steps.length}
        outroSummary={graphOutroSummary}
        supportsAnimatedTable
        renderFrame={renderGraphVideo}
      />
    </div>
  );
};

export default GraphStudioTab;

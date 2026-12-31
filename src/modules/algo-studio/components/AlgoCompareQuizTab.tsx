import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  HelpCircle,
  Pause,
  Play,
  RefreshCw,
  Share2,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Trash2,
  Upload,
} from 'lucide-react';
import { generateUnitTestSnippet } from '../code/algoCodeTemplates';
import {
  downloadTextFile,
  generateMultiScenarioTestDataset,
} from '../algorithms/algoDebugEngine';
import {
  decodeCompactShareToken,
  EmpiricalDomain,
  encodeCompactShareToken,
  runEmpiricalGrowthBenchmark,
} from '../algorithms/algoEmpiricalEngine';
import {
  GRAPH_PRESETS,
  GraphAlgoId,
  GraphData,
  GraphTraceStep,
  isEdgeDirected,
  runGraphAlgorithm,
} from '../algorithms/algoGraphEngine';
import {
  ADV_GRAPH_ALGO_META,
  AdvancedGraphAlgoId,
  runAdvancedGraphAlgorithm,
} from '../algorithms/algoGraphAdvancedEngine';
import {
  buildTreeTrace,
  runSortAlgorithm,
  SORT_ALGO_META,
  SortAlgoId,
} from '../algorithms/algoGridAndSortEngine';

type SubMode = 'diff' | 'empirical' | 'quiz' | 'favorites';
type DiffCategory = 'graph' | 'tree' | 'sort';
type DiffPairId = 'dijkstra_astar' | 'dijkstra_bf' | 'prim_kruskal' | 'tarjan_kosaraju' | 'spfa_bf';

const FAV_GRAPHS_KEY = 'cryptinel.algoStudio.favGraphs.v1';
const FAV_ARRAYS_KEY = 'cryptinel.algoStudio.favArrays.v1';

interface SavedGraphFav {
  id: string;
  name: string;
  savedAt: number;
  graph: GraphData;
}
interface SavedArrayFav {
  id: string;
  name: string;
  savedAt: number;
  array: number[];
}

interface QuizQuestion {
  id: string;
  category: string;
  prompt: string;
  contextLines: string[];
  options: string[];
  correctIndex: number;
  explanation: string;
}

const MiniGraphSvg: React.FC<{ graph: GraphData; step?: GraphTraceStep; title: string }> = ({
  graph,
  step,
  title,
}) => {
  const nodeMap = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes]);
  return (
    <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden">
      <div className="px-3 py-1.5 bg-slate-900 border-b border-white/10 flex items-center justify-between font-mono text-[11px]">
        <span className="font-bold text-white">{title}</span>
        <span className="text-[#ff8a8a] truncate max-w-[60%]">{step?.action ?? '—'}</span>
      </div>
      <svg viewBox="0 0 780 350" className="w-full h-[220px]">
        {graph.edges.map((ed) => {
          const a = nodeMap.get(ed.from);
          const b = nodeMap.get(ed.to);
          if (!a || !b) return null;
          const isPath = step?.pathEdgeIds.includes(ed.id);
          const isAct = step?.activeEdgeIds.includes(ed.id);
          const isSel = step?.selectedEdgeIds.includes(ed.id);
          const stroke = isPath ? '#e5484d' : isAct ? '#ff8a8a' : isSel ? '#f8fafc' : '#475569';
          return (
            <g key={ed.id}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={stroke}
                strokeWidth={isPath ? 3.5 : isAct ? 3 : isSel ? 2.4 : 1.5}
              />
              <text
                x={(a.x + b.x) / 2}
                y={(a.y + b.y) / 2 - 4}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize={10}
                fontFamily="ui-monospace, monospace"
              >
                {ed.weight}
                {isEdgeDirected(ed, graph.directed) ? '→' : ''}
              </text>
            </g>
          );
        })}
        {graph.nodes.map((n) => {
          const isCur = step?.currentNode === n.id;
          const isPath = step?.pathNodeIds.includes(n.id);
          const isVis = step?.visitedNodes.includes(n.id);
          const fill = isCur || isPath ? '#e5484d' : isVis ? '#1e293b' : '#0f172a';
          const stroke = isCur || isPath ? '#ffffff' : isVis ? '#cbd5e1' : '#475569';
          return (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={17} fill={fill} stroke={stroke} strokeWidth={2} />
              <text
                x={n.x}
                y={n.y + 4}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={11}
                fontFamily="ui-monospace, monospace"
                fontWeight="bold"
              >
                {n.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

function generateQuizBank(): QuizQuestion[] {
  const classic = GRAPH_PRESETS[0];
  const dTrace = runGraphAlgorithm(classic.graph, 'dijkstra', 'A', 'G');
  const kPreset = GRAPH_PRESETS.find((p) => p.id === 'mst_network')!;
  const kTrace = runGraphAlgorithm(kPreset.graph, 'kruskal', 'N1', 'N8');

  const questions: QuizQuestion[] = [];

  // Q1: Dijkstra next extracted node
  const row1 = dTrace.iterationTable.rows[1];
  const row2 = dTrace.iterationTable.rows[2];
  if (row1 && row2) {
    questions.push({
      id: 'q-dijk-1',
      category: 'Dijkstra',
      prompt: 'Après l’initialisation et le traitement de la source A (distances B=4, C=2), quel sommet est extrait en premier de la file de priorité ?',
      contextLines: [
        'Graphe classique : A—B(4), A—C(2), B—C(1), B—D(5), C—D(8)',
        'Distances provisoires après A : B = 4, C = 2, D = ∞, E = ∞',
        'Prochaine ligne du tableau : [ ??? ]',
      ],
      options: ['C (distance 2)', 'B (distance 4)', 'D (distance 5)', 'A (distance 0)'],
      correctIndex: 0,
      explanation: 'Dijkstra extrait toujours le sommet non visité de plus petite distance provisoire : C a d(C) = 2 < d(B) = 4. Ensuite, via C—B(1), d(B) est même améliorée de 4 à 3 !',
    });
  }

  // Q2: Dijkstra relaxation surprise (triangle inequality)
  questions.push({
    id: 'q-dijk-2',
    category: 'Dijkstra · Relâchement',
    prompt: 'Lors de l’extraction de C (d(C)=2) avec l’arête C—B de poids 1 alors que d(B) valait 4, quelle devient d(B) ?',
    contextLines: [
      'Sommet extrait : C (d = 2)',
      'Arête testée : C — B (poids = 1)',
      'Ancienne valeur : d(B) = 4 (pred = A) → Nouvelle valeur : [ ??? ]',
    ],
    options: ['d(B) = 3 (pred = C)', 'd(B) = 4 (inchangée)', 'd(B) = 5 (pred = C)', 'd(B) = 1 (pred = C)'],
    correctIndex: 0,
    explanation: 'd(C) + w(C,B) = 2 + 1 = 3 < 4 : l’arête est relâchée et d(B) passe à 3 avec prédécesseur C.',
  });

  // Q3: Kruskal cycle rejection
  questions.push({
    id: 'q-kruskal-1',
    category: 'Kruskal · Union-Find',
    prompt: `Dans le graphe MST (${kPreset.name}), après avoir accepté N3—N6(1), N4—N5(2), N6—N8(2), N1—N2(4), N5—N6(6), N3—N5(7), quelle est la décision pour N1—N3(8) vs N2—N4(8) si N3 et N5 sont déjà reliés à N6 ?`,
    contextLines: [
      `Poids total final MST de ce graphe : ${kTrace.totalMstWeight}`,
      'Règle de Kruskal : trier les arêtes par poids croissant et vérifier Find(u) ≠ Find(v).',
      'Si Find(u) == Find(v) pour l’arête candidate : [ ??? ]',
    ],
    options: [
      'Arête rejetée car elle créerait un cycle',
      'Arête acceptée si son poids est pair',
      'On supprime la plus grosse arête du cycle',
      'On relance Union-Find depuis zéro',
    ],
    correctIndex: 0,
    explanation: 'Si deux sommets ont déjà la même racine dans Union-Find, ils appartiennent déjà à la même composante : ajouter l’arête formerait un cycle, donc Kruskal la rejette.',
  });

  // Q4: AVL Rotation type
  questions.push({
    id: 'q-avl-1',
    category: 'Arbre AVL · Rotations',
    prompt: 'On insère dans l’ordre 10, puis 20, puis 30 dans un arbre AVL vide. Quelle rotation rétablit l’équilibre ?',
    contextLines: [
      'État avant rééquilibrage : 10 → droite 20 → droite 30',
      'Facteur d’équilibre bf(10) = hauteur(G) − hauteur(D) = 0 − 2 = −2',
      'Opération requise sur la racine 10 : [ ??? ]',
    ],
    options: [
      'Rotation Gauche simple (cas RR) — 20 devient racine',
      'Rotation Droite simple (cas LL) — 10 devient racine',
      'Double rotation Gauche-Droite (LR)',
      'Aucune rotation, |bf| ≤ 1',
    ],
    correctIndex: 0,
    explanation: 'Un déséquilibre à droite dans le sous-arbre droit (cas RR, bf = −2) se corrige par une Rotation Gauche simple : 20 monte à la racine avec 10 à gauche et 30 à droite.',
  });

  // Q5: Bellman-Ford negative cycle
  questions.push({
    id: 'q-bf-1',
    category: 'Bellman-Ford',
    prompt: 'Dans un graphe à |V| = 6 sommets, comment Bellman-Ford détecte-t-il un cycle absorbant négatif ?',
    contextLines: [
      'Passes 1 à 5 (|V| − 1 passes) terminées.',
      'On effectue une 6e passe de vérification sur toutes les arêtes.',
      'Condition de cycle négatif : [ ??? ]',
    ],
    options: [
      'Au moins une distance d(v) peut encore être strictement réduite',
      'Toutes les distances deviennent égales à 0',
      'La file de priorité devient vide avant |V| étapes',
      'Le graphe possède au moins une arête de poids négatif',
    ],
    correctIndex: 0,
    explanation: 'Un plus court chemin simple a au plus |V| − 1 arêtes. Si une |V|-ième passe relâche encore une arête, il existe forcément un cycle de poids total négatif.',
  });

  // Q6: QuickSelect complexity
  questions.push({
    id: 'q-qs-1',
    category: 'QuickSelect & Tris',
    prompt: 'Pourquoi QuickSelect trouve-t-il le k-ième plus petit élément en O(n) en moyenne au lieu de O(n log n) ?',
    contextLines: [
      'Partitionnement autour d’un pivot : O(n) comparaisons.',
      'Ensuite, contrairement à QuickSort : [ ??? ]',
    ],
    options: [
      'Il ne récurse que sur la seule moitié contenant le rang k (n + n/2 + n/4 + … = 2n)',
      'Il utilise une table de hachage pour trier en O(1)',
      'Il n’effectue aucun échange dans le tableau',
      'Il exécute toujours un HeapSort en arrière-plan',
    ],
    correctIndex: 0,
    explanation: 'En ne descendant que d’un seul côté du pivot, la somme géométrique des tailles traitées vaut n + n/2 + n/4 + … ≈ 2n = O(n) en moyenne.',
  });

  return questions;
}

export const AlgoCompareQuizTab: React.FC = () => {
  const [subMode, setSubMode] = useState<SubMode>('diff');

  // ── 1. SIDE-BY-SIDE DIFF STATE ─────────────────────────────────────────────
  const [diffCat, setDiffCat] = useState<DiffCategory>('graph');
  const [graphPair, setGraphPair] = useState<DiffPairId>('dijkstra_astar');
  const [sortA, setSortA] = useState<SortAlgoId>('quicksort');
  const [sortB, setSortB] = useState<SortAlgoId>('mergesort');
  const [treeSeq, setTreeSeq] = useState<string>('10, 20, 30, 40, 50, 60, 70');

  const [syncStep, setSyncStep] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  // Compute Graph Diff Pair
  const graphDiffData = useMemo(() => {
    let preset = GRAPH_PRESETS[0];
    let leftId: GraphAlgoId | AdvancedGraphAlgoId = 'dijkstra';
    let rightId: GraphAlgoId | AdvancedGraphAlgoId = 'astar';

    if (graphPair === 'dijkstra_bf') {
      preset = GRAPH_PRESETS[0];
      leftId = 'dijkstra';
      rightId = 'bellman_ford';
    } else if (graphPair === 'spfa_bf') {
      preset = GRAPH_PRESETS[1];
      leftId = 'spfa';
      rightId = 'bellman_ford';
    } else if (graphPair === 'prim_kruskal') {
      preset = GRAPH_PRESETS[3];
      leftId = 'prim';
      rightId = 'kruskal';
    } else if (graphPair === 'tarjan_kosaraju') {
      preset = GRAPH_PRESETS[6];
      leftId = 'tarjan_scc';
      rightId = 'kosaraju_scc';
    }

    const runOne = (id: GraphAlgoId | AdvancedGraphAlgoId) =>
      id in ADV_GRAPH_ALGO_META
        ? runAdvancedGraphAlgorithm(preset.graph, id as AdvancedGraphAlgoId, preset.defaultSource, preset.defaultTarget)
        : runGraphAlgorithm(preset.graph, id as GraphAlgoId, preset.defaultSource, preset.defaultTarget);

    return {
      preset,
      left: runOne(leftId),
      right: runOne(rightId),
    };
  }, [graphPair]);

  // Compute Tree Diff (AVL vs BST)
  const treeDiffData = useMemo(() => {
    const nums = treeSeq
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .slice(0, 18);
    const vals = nums.length > 0 ? nums : [10, 20, 30, 40, 50, 60, 70];
    return {
      avl: buildTreeTrace(vals, 'avl'),
      bst: buildTreeTrace(vals, 'bst'),
    };
  }, [treeSeq]);

  // Compute Sort Diff (Sort A vs Sort B)
  const sortDiffData = useMemo(() => {
    const sample = [42, 17, 8, 99, 23, 5, 64, 12, 31, 77, 19, 53, 3, 88];
    return {
      left: runSortAlgorithm(sample, sortA),
      right: runSortAlgorithm(sample, sortB),
    };
  }, [sortA, sortB]);

  const maxSyncStep = useMemo(() => {
    if (diffCat === 'graph') {
      return Math.max(0, Math.max(graphDiffData.left.steps.length, graphDiffData.right.steps.length) - 1);
    }
    if (diffCat === 'tree') {
      return Math.max(0, Math.max(treeDiffData.avl.length, treeDiffData.bst.length) - 1);
    }
    return Math.max(0, Math.max(sortDiffData.left.steps.length, sortDiffData.right.steps.length) - 1);
  }, [diffCat, graphDiffData, treeDiffData, sortDiffData]);

  const safeSync = Math.min(syncStep, maxSyncStep);

  useEffect(() => {
    if (playing && safeSync >= maxSyncStep) {
      setPlaying(false);
    }
  }, [playing, safeSync, maxSyncStep]);

  useEffect(() => {
    if (!playing || maxSyncStep <= 0) return;
    const id = window.setInterval(() => {
      setSyncStep((c) => Math.min(maxSyncStep, c + 1));
    }, diffCat === 'sort' ? 180 : 620);
    return () => window.clearInterval(id);
  }, [playing, maxSyncStep, diffCat]);

  // ── 1B. EMPIRICAL GROWTH BENCHMARK T(n) ────────────────────────────────────
  const [empDomain, setEmpDomain] = useState<EmpiricalDomain>('sorting');
  const [empMetric, setEmpMetric] = useState<'ops' | 'ms'>('ops');
  const [empRunNonce, setEmpRunNonce] = useState<number>(0);

  const empResult = useMemo(
    () => runEmpiricalGrowthBenchmark(empDomain),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [empDomain, empRunNonce],
  );

  // ── 2. INTERACTIVE QUIZ STATE ──────────────────────────────────────────────
  const quizBank = useMemo(() => generateQuizBank(), []);
  const [qIdx, setQIdx] = useState<number>(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState<{ right: number; total: number; streak: number }>({
    right: 0,
    total: 0,
    streak: 0,
  });

  const curQ = quizBank[qIdx % quizBank.length];

  const handleAnswer = (optIdx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const ok = optIdx === curQ.correctIndex;
    setScore((prev) => ({
      right: prev.right + (ok ? 1 : 0),
      total: prev.total + 1,
      streak: ok ? prev.streak + 1 : 0,
    }));
  };

  // ── 3. FAVORITES (localStorage) + JSON IMPORT/EXPORT + PYTEST/VITEST/JEST ──
  const [favGraphs, setFavGraphs] = useState<SavedGraphFav[]>(() => {
    try {
      const r = window.localStorage.getItem(FAV_GRAPHS_KEY);
      return r ? (JSON.parse(r) as SavedGraphFav[]) : [];
    } catch {
      return [];
    }
  });
  const [favArrays, setFavArrays] = useState<SavedArrayFav[]>(() => {
    try {
      const r = window.localStorage.getItem(FAV_ARRAYS_KEY);
      return r ? (JSON.parse(r) as SavedArrayFav[]) : [];
    } catch {
      return [];
    }
  });
  const [testFramework, setTestFramework] = useState<'pytest' | 'vitest' | 'jest'>('pytest');
  const [importJsonText, setImportJsonText] = useState<string>('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [copiedTest, setCopiedTest] = useState<boolean>(false);
  const [copiedToken, setCopiedToken] = useState<boolean>(false);

  const compactShareToken = useMemo(() => {
    const g = favGraphs[0]?.graph ?? GRAPH_PRESETS[0].graph;
    const arr = favArrays[0]?.array ?? [42, 17, 8, 99, 23, 5, 64];
    return encodeCompactShareToken({
      schema: 'cryptinel.algo.v1',
      createdAt: new Date().toISOString(),
      name: favGraphs[0]?.name ?? 'Pack_Cryptinel_Algos',
      graph: g,
      array: arr,
    });
  }, [favGraphs, favArrays]);

  const reloadFavs = () => {
    try {
      const g = window.localStorage.getItem(FAV_GRAPHS_KEY);
      const a = window.localStorage.getItem(FAV_ARRAYS_KEY);
      setFavGraphs(g ? (JSON.parse(g) as SavedGraphFav[]) : []);
      setFavArrays(a ? (JSON.parse(a) as SavedArrayFav[]) : []);
    } catch {}
  };

  const deleteFavGraph = (id: string) => {
    const next = favGraphs.filter((x) => x.id !== id);
    setFavGraphs(next);
    try {
      window.localStorage.setItem(FAV_GRAPHS_KEY, JSON.stringify(next));
    } catch {}
  };

  const deleteFavArray = (id: string) => {
    const next = favArrays.filter((x) => x.id !== id);
    setFavArrays(next);
    try {
      window.localStorage.setItem(FAV_ARRAYS_KEY, JSON.stringify(next));
    } catch {}
  };

  const unitTestCode = useMemo(() => {
    const activeArr = favArrays[0]?.array ?? [42, 17, 8, 99, 23, 5, 64];
    const activeGraph = favGraphs[0]?.graph ?? GRAPH_PRESETS[0].graph;
    const src = activeGraph.nodes[0]?.id ?? 'A';
    const dst = activeGraph.nodes[activeGraph.nodes.length - 1]?.id ?? 'G';
    const sp = runGraphAlgorithm(activeGraph, 'dijkstra', src, dst);
    return generateUnitTestSnippet(testFramework, {
      name: favGraphs[0]?.name ?? 'Jeu_Cryptinel_Algos',
      arrayInput: activeArr,
      expectedSorted: [...activeArr].sort((a, b) => a - b),
      graphSrc: src,
      graphDst: dst,
      expectedShortestCost: sp.finalCost,
      expectedShortestPath: sp.finalPath,
    });
  }, [testFramework, favArrays, favGraphs]);

  const exportAllJson = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), graphs: favGraphs, arrays: favArrays }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cryptinel_algo_datasets.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportJson = () => {
    const trimmed = importJsonText.trim();
    // Try compact share token or v1 schema first
    if (trimmed.startsWith('cryptinel-algo://') || trimmed.includes('"cryptinel.algo.v1"')) {
      const dec = decodeCompactShareToken(trimmed);
      if (dec.payload) {
        if (dec.payload.graph) {
          const nextG: SavedGraphFav[] = [
            { id: `fg-${Date.now()}`, name: dec.payload.name, savedAt: Date.now(), graph: dec.payload.graph },
            ...favGraphs,
          ].slice(0, 25);
          setFavGraphs(nextG);
          window.localStorage.setItem(FAV_GRAPHS_KEY, JSON.stringify(nextG));
        }
        if (dec.payload.array) {
          const nextA: SavedArrayFav[] = [
            { id: `fa-${Date.now()}`, name: dec.payload.name, savedAt: Date.now(), array: dec.payload.array },
            ...favArrays,
          ].slice(0, 25);
          setFavArrays(nextA);
          window.localStorage.setItem(FAV_ARRAYS_KEY, JSON.stringify(nextA));
        }
        setImportMsg(`Pack versionné « ${dec.payload.name} » décodé et enregistré dans localStorage !`);
        setImportJsonText('');
        return;
      }
      setImportMsg(dec.error || 'Jeton compact invalide.');
      return;
    }

    try {
      const parsed = JSON.parse(trimmed) as { graphs?: SavedGraphFav[]; arrays?: SavedArrayFav[] };
      if (Array.isArray(parsed.graphs)) {
        const merged = [...parsed.graphs, ...favGraphs].slice(0, 25);
        setFavGraphs(merged);
        window.localStorage.setItem(FAV_GRAPHS_KEY, JSON.stringify(merged));
      }
      if (Array.isArray(parsed.arrays)) {
        const mergedA = [...parsed.arrays, ...favArrays].slice(0, 25);
        setFavArrays(mergedA);
        window.localStorage.setItem(FAV_ARRAYS_KEY, JSON.stringify(mergedA));
      }
      setImportMsg('Jeu de tests JSON importé avec succès dans localStorage.');
      setImportJsonText('');
    } catch {
      setImportMsg('Format invalide : collez un jeton cryptinel-algo://v1/... ou un JSON valide.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Mode bar */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Columns2 className="w-4 h-4 text-[#e5484d]" />
          <span className="font-bold text-white">
            Comparaison Côte-à-Côte, Quiz Interactif &amp; Favoris / Générateur de Tests
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['diff', '1 · Diff Côte-à-Côte', Columns2],
              ['empirical', '2 · Banc Empirique T(n)', Activity],
              ['quiz', '3 · Quiz / Exercice', HelpCircle],
              ['favorites', '4 · Partage Compact & Tests', Bookmark],
            ] as const
          ).map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSubMode(id);
                if (id === 'favorites') reloadFavs();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                subMode === id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════ 1. SIDE-BY-SIDE DIFF ══════════════════ */}
      {subMode === 'diff' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['graph', 'Graphes (A vs B)'],
                  ['tree', 'Arbres (AVL vs BST)'],
                  ['sort', 'Tris (A vs B)'],
                ] as const
              ).map(([c, lbl]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setDiffCat(c);
                    setSyncStep(0);
                    setPlaying(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                    diffCat === c ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {diffCat === 'graph' && (
              <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                {(
                  [
                    ['dijkstra_astar', 'Dijkstra vs A*'],
                    ['dijkstra_bf', 'Dijkstra vs Bellman-Ford'],
                    ['spfa_bf', 'SPFA vs Bellman-Ford'],
                    ['prim_kruskal', 'Prim vs Kruskal'],
                    ['tarjan_kosaraju', 'Tarjan vs Kosaraju'],
                  ] as const
                ).map(([pid, lbl]) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      setGraphPair(pid);
                      setSyncStep(0);
                      setPlaying(false);
                    }}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      graphPair === pid
                        ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a] font-bold'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {diffCat === 'sort' && (
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <select
                  value={sortA}
                  onChange={(e) => { setSortA(e.target.value as SortAlgoId); setSyncStep(0); }}
                  className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                >
                  {(Object.keys(SORT_ALGO_META) as SortAlgoId[]).map((id) => (
                    <option key={id} value={id}>{SORT_ALGO_META[id].name}</option>
                  ))}
                </select>
                <span className="text-[#ff8a8a] font-bold">VS</span>
                <select
                  value={sortB}
                  onChange={(e) => { setSortB(e.target.value as SortAlgoId); setSyncStep(0); }}
                  className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                >
                  {(Object.keys(SORT_ALGO_META) as SortAlgoId[]).map((id) => (
                    <option key={id} value={id}>{SORT_ALGO_META[id].name}</option>
                  ))}
                </select>
              </div>
            )}

            {diffCat === 'tree' && (
              <input
                type="text"
                value={treeSeq}
                onChange={(e) => { setTreeSeq(e.target.value); setSyncStep(0); }}
                className="w-64 px-2.5 py-1 rounded bg-slate-900 border border-white/15 font-mono text-white"
              />
            )}
          </div>

          {/* Synchronized Playback Controls */}
          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => { setPlaying(false); setSyncStep(0); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipBack className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => { setPlaying(false); setSyncStep((x) => Math.max(0, x - 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepBack className="w-3.5 h-3.5" /></button>
              <button
                type="button"
                onClick={() => {
                  if (!playing && safeSync >= maxSyncStep) setSyncStep(0);
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Lecture synchronisée'}
              </button>
              <button type="button" onClick={() => { setPlaying(false); setSyncStep((x) => Math.min(maxSyncStep, x + 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepForward className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => { setPlaying(false); setSyncStep(maxSyncStep); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipForward className="w-3.5 h-3.5" /></button>
              <span className="font-mono text-white font-bold ml-1">Étape {safeSync} / {maxSyncStep}</span>
              <input
                type="range"
                min={0}
                max={maxSyncStep}
                value={safeSync}
                onChange={(e) => { setPlaying(false); setSyncStep(Number(e.target.value)); }}
                className="w-28 accent-[#e5484d]"
              />
            </div>
          </div>

          {/* Graph Side-by-Side */}
          {diffCat === 'graph' && (() => {
            const ls = graphDiffData.left.steps[Math.min(safeSync, graphDiffData.left.steps.length - 1)];
            const rs = graphDiffData.right.steps[Math.min(safeSync, graphDiffData.right.steps.length - 1)];
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <MiniGraphSvg graph={graphDiffData.preset.graph} step={ls} title={graphDiffData.left.meta.name} />
                  <MiniGraphSvg graph={graphDiffData.preset.graph} step={rs} title={graphDiffData.right.meta.name} />
                </div>
                <div className="overflow-auto rounded-lg border border-white/10">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                      <tr>
                        <th className="px-2.5 py-1.5">Métrique</th>
                        <th className="px-2.5 py-1.5">{graphDiffData.left.meta.short}</th>
                        <th className="px-2.5 py-1.5">{graphDiffData.right.meta.short}</th>
                        <th className="px-2.5 py-1.5">Écart</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      <tr>
                        <td className="px-2.5 py-1.5 text-slate-400">Nombre d’étapes tracées</td>
                        <td className="px-2.5 py-1.5 text-white font-bold">{graphDiffData.left.steps.length}</td>
                        <td className="px-2.5 py-1.5 text-white font-bold">{graphDiffData.right.steps.length}</td>
                        <td className="px-2.5 py-1.5 text-[#ff8a8a] font-bold">
                          {graphDiffData.right.steps.length - graphDiffData.left.steps.length}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-2.5 py-1.5 text-slate-400">Sommets visités (à l’étape)</td>
                        <td className="px-2.5 py-1.5 text-slate-200">{ls?.visitedNodes.length ?? 0}</td>
                        <td className="px-2.5 py-1.5 text-slate-200">{rs?.visitedNodes.length ?? 0}</td>
                        <td className="px-2.5 py-1.5 text-slate-300">
                          {(rs?.visitedNodes.length ?? 0) - (ls?.visitedNodes.length ?? 0)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-2.5 py-1.5 text-slate-400">Coût / Résultat final</td>
                        <td className="px-2.5 py-1.5 text-white font-bold">{graphDiffData.left.finalCost ?? '—'}</td>
                        <td className="px-2.5 py-1.5 text-white font-bold">{graphDiffData.right.finalCost ?? '—'}</td>
                        <td className="px-2.5 py-1.5 text-slate-300">
                          {graphDiffData.left.finalCost === graphDiffData.right.finalCost ? 'Identique' : 'Différent'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* Tree AVL vs BST Side-by-Side */}
          {diffCat === 'tree' && (() => {
            const la = treeDiffData.avl[Math.min(safeSync, treeDiffData.avl.length - 1)];
            const rb = treeDiffData.bst[Math.min(safeSync, treeDiffData.bst.length - 1)];
            const renderMiniTree = (t: typeof la, title: string) => (
              <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-hidden">
                <div className="px-3 py-1.5 bg-slate-900 border-b border-white/10 flex justify-between font-mono text-[11px]">
                  <span className="font-bold text-white">{title}</span>
                  <span className="text-[#ff8a8a]">h = {t?.height ?? 0} · {t?.isBalanced ? 'Équilibré' : 'Déséquilibré'}</span>
                </div>
                <svg viewBox="0 0 720 290" className="w-full h-[220px]">
                  {t?.nodes.map(
                    (n) =>
                      n.parentX !== undefined &&
                      n.parentY !== undefined && (
                        <line key={`e-${n.val}`} x1={n.parentX} y1={n.parentY} x2={n.x} y2={n.y} stroke="#475569" strokeWidth={1.6} />
                      ),
                  )}
                  {t?.nodes.map((n) => (
                    <g key={`n-${n.val}`}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={15}
                        fill={t.highlightVals.includes(n.val) ? '#e5484d' : '#0f172a'}
                        stroke={Math.abs(n.bf) > 1 ? '#ff8a8a' : '#64748b'}
                        strokeWidth={2}
                      />
                      <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#fff" fontSize={10} fontFamily="ui-monospace, monospace" fontWeight="bold">{n.val}</text>
                    </g>
                  ))}
                </svg>
              </div>
            );
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {renderMiniTree(la, 'Arbre AVL (auto-équilibré)')}
                {renderMiniTree(rb, 'BST Classique (sans rotation)')}
              </div>
            );
          })()}

          {/* Sort A vs Sort B Side-by-Side */}
          {diffCat === 'sort' && (() => {
            const ls = sortDiffData.left.steps[Math.min(safeSync, sortDiffData.left.steps.length - 1)];
            const rs = sortDiffData.right.steps[Math.min(safeSync, sortDiffData.right.steps.length - 1)];
            const renderBars = (st: typeof ls, title: string) => (
              <div className="p-3 rounded-xl bg-[#0a0c12] border border-white/10 space-y-2">
                <div className="flex justify-between font-mono text-[11px]">
                  <strong className="text-white">{title}</strong>
                  <span className="text-[#ff8a8a]">Comp: {st.comparisons} · Écrit: {st.writes}</span>
                </div>
                <div className="h-36 flex items-end gap-1">
                  {st.array.map((v, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-t ${
                        st.swapping.includes(i)
                          ? 'bg-[#e5484d]'
                          : st.comparing.includes(i)
                          ? 'bg-white'
                          : 'bg-slate-600'
                      }`}
                      style={{ height: `${Math.max(12, Math.round((v / 100) * 100))}%` }}
                      title={String(v)}
                    />
                  ))}
                </div>
                <div className="font-mono text-[10px] text-slate-400 truncate">{st.action} — {st.detail}</div>
              </div>
            );
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {renderBars(ls, sortDiffData.left.meta.name)}
                {renderBars(rs, sortDiffData.right.meta.name)}
              </div>
            );
          })()}
        </div>
      )}

      {/* ══════════════════ 1B. EMPIRICAL COMPLEXITY GROWTH BENCHMARK T(n) ══════════════════ */}
      {subMode === 'empirical' && (() => {
        const allY = [
          ...empResult.series.flatMap((s) => s.points.map((p) => (empMetric === 'ops' ? p.ops : p.ms))),
          ...(empMetric === 'ops' ? empResult.referenceCurves.flatMap((rc) => rc.points.map((p) => p.y)) : []),
        ];
        const maxY = Math.max(1, ...allY);
        const minX = empResult.sizes[0] ?? 1;
        const maxX = Math.max(minX + 1, empResult.sizes[empResult.sizes.length - 1] ?? 10);
        const mapX = (n: number) => 58 + ((n - minX) / (maxX - minX)) * 650;
        const mapY = (y: number) => 250 - (y / maxY) * 215;

        return (
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['sorting', 'Tris (n = 10…180)'],
                    ['graphs', 'Graphes (V = 6…30)'],
                    ['grid2d', 'Grille 2D (49…729 cases)'],
                  ] as const
                ).map(([d, lbl]) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setEmpDomain(d)}
                    className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                      empDomain === d ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setEmpMetric('ops')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    empMetric === 'ops' ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a] font-bold' : 'bg-slate-900 border-white/10 text-slate-400'
                  }`}
                >
                  Opérations
                </button>
                <button
                  type="button"
                  onClick={() => setEmpMetric('ms')}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    empMetric === 'ms' ? 'bg-[#e5484d]/20 border-[#e5484d] text-[#ff8a8a] font-bold' : 'bg-slate-900 border-white/10 text-slate-400'
                  }`}
                >
                  Temps (ms)
                </button>
                <button
                  type="button"
                  onClick={() => setEmpRunNonce((v) => v + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-white cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Relancer
                </button>
              </div>
            </div>

            {/* SVG Growth Chart */}
            <div className="rounded-xl bg-[#0a0c12] border border-white/10 p-2 overflow-x-auto">
              <svg viewBox="0 0 740 285" className="w-full h-[275px]">
                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = mapY(maxY * frac);
                  return (
                    <g key={frac}>
                      <line x1={58} y1={y} x2={708} y2={y} stroke="#1e293b" strokeWidth={1} />
                      <text x={52} y={y + 3} textAnchor="end" fill="#64748b" fontSize={9.5} fontFamily="ui-monospace, monospace">
                        {empMetric === 'ops' ? Math.round(maxY * frac) : (maxY * frac).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* X-axis labels */}
                {empResult.sizes.map((n) => (
                  <text key={n} x={mapX(n)} y={270} textAnchor="middle" fill="#94a3b8" fontSize={10} fontFamily="ui-monospace, monospace">
                    n={n}
                  </text>
                ))}

                {/* Theoretical reference curves (dashed) */}
                {empMetric === 'ops' &&
                  empResult.referenceCurves.map((rc, idx) => (
                    <polyline
                      key={rc.label}
                      points={rc.points.map((p) => `${mapX(p.n)},${mapY(p.y)}`).join(' ')}
                      fill="none"
                      stroke={idx === 0 ? '#475569' : '#334155'}
                      strokeWidth={1.5}
                      strokeDasharray="6 4"
                    />
                  ))}

                {/* Measured empirical curves */}
                {empResult.series.map((s) => (
                  <g key={s.id}>
                    <polyline
                      points={s.points.map((p) => `${mapX(p.n)},${mapY(empMetric === 'ops' ? p.ops : p.ms)}`).join(' ')}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2.4}
                    />
                    {s.points.map((p) => (
                      <circle
                        key={`${s.id}-${p.n}`}
                        cx={mapX(p.n)}
                        cy={mapY(empMetric === 'ops' ? p.ops : p.ms)}
                        r={3.5}
                        fill={s.color}
                        stroke="#0a0c12"
                        strokeWidth={1}
                      >
                        <title>{`${s.label} · n=${p.n} : ${p.ops} ops (${p.ms} ms)`}</title>
                      </circle>
                    ))}
                  </g>
                ))}
              </svg>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px]">
              {empResult.series.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1.5 text-slate-200">
                  <span className="w-3 h-1 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                  {s.label}
                </span>
              ))}
              {empMetric === 'ops' &&
                empResult.referenceCurves.map((rc) => (
                  <span key={rc.label} className="inline-flex items-center gap-1.5 text-slate-500">
                    <span className="w-3 border-t border-dashed border-slate-500 inline-block" />
                    {rc.label}
                  </span>
                ))}
            </div>

            {/* Detailed numeric measurements table */}
            <div className="overflow-auto rounded-lg border border-white/10">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-2.5 py-1.5">Algorithme ({empResult.opsUnit})</th>
                    {empResult.sizes.map((n) => (
                      <th key={n} className="px-2.5 py-1.5">n = {n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {empResult.series.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-900/60">
                      <td className="px-2.5 py-1.5 font-bold text-white">{s.label}</td>
                      {s.points.map((p) => (
                        <td key={p.n} className="px-2.5 py-1.5 text-slate-300">
                          <strong className="text-white">{p.ops}</strong>{' '}
                          <span className="text-[10px] text-slate-500">({p.ms}ms)</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ══════════════════ 2. INTERACTIVE QUIZ MODE ══════════════════ */}
      {subMode === 'quiz' && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 font-mono text-[10.5px] font-bold text-[#ff8a8a]">
                {curQ.category} · Question {(qIdx % quizBank.length) + 1} / {quizBank.length}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="text-slate-300">
                Score : <strong className="text-white">{score.right} / {score.total}</strong>
              </span>
              <span className="text-[#ff8a8a]">Série : {score.streak}</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedOpt(null);
                  setQIdx((i) => (i + 1) % quizBank.length);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-white cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Question suivante
              </button>
            </div>
          </div>

          <div className="text-sm font-bold text-white">{curQ.prompt}</div>

          <div className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] space-y-1 text-slate-300">
            {curQ.contextLines.map((ln, idx) => (
              <div key={idx}>{ln}</div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {curQ.options.map((opt, idx) => {
              const answered = selectedOpt !== null;
              const isCorrect = idx === curQ.correctIndex;
              const isPicked = idx === selectedOpt;

              let cls = 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-200';
              if (answered && isCorrect) cls = 'bg-slate-800 border-white text-white font-bold';
              else if (answered && isPicked && !isCorrect) cls = 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]';

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  disabled={answered}
                  className={`p-3 rounded-xl border text-left font-mono text-xs cursor-pointer transition-colors ${cls}`}
                >
                  <span className="text-slate-500 mr-2">{String.fromCharCode(65 + idx)}.</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {selectedOpt !== null && (
            <div
              className={`p-3.5 rounded-xl border font-mono text-[11.5px] space-y-1 ${
                selectedOpt === curQ.correctIndex
                  ? 'bg-slate-900 border-white/30 text-white'
                  : 'bg-[#e5484d]/15 border-[#e5484d]/55 text-[#ff9a9a]'
              }`}
            >
              <div className="font-bold">
                {selectedOpt === curQ.correctIndex ? 'Bonne réponse !' : 'Réponse incorrecte'}
              </div>
              <div className="text-slate-200">{curQ.explanation}</div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════ 3. FAVORITES (localStorage) + JSON + PYTEST/VITEST/JEST ══════════════════ */}
      {subMode === 'favorites' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Saved Favorites */}
            <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-white">Favoris enregistrés (localStorage · 100 % hors-ligne)</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const json = generateMultiScenarioTestDataset({
                        activeGraph: favGraphs[0]?.graph ?? GRAPH_PRESETS[0].graph,
                        activeArray: favArrays[0]?.array ?? [42, 17, 8, 99, 23, 5, 64, 12],
                      });
                      downloadTextFile('cryptinel_multi_scenarios.json', json, 'application/json;charset=utf-8');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-[#e5484d]/50 text-[#ff8a8a] font-semibold cursor-pointer"
                    title="Exporter un jeu complet de cas normaux + 13 cas limites au format JSON pour vos tests automatisés"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Multi-Scénarios JSON
                  </button>
                  <button
                    type="button"
                    onClick={exportAllJson}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exporter Favoris
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">Graphes favoris ({favGraphs.length})</div>
                {favGraphs.length === 0 ? (
                  <div className="p-2.5 rounded bg-slate-900 border border-white/5 text-slate-500 font-mono text-[11px]">
                    Aucun graphe sauvé. Cliquez « Favori » dans l’onglet 1 · Graphes.
                  </div>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {favGraphs.map((g) => (
                      <div key={g.id} className="px-2.5 py-1.5 rounded bg-slate-900 border border-white/10 flex items-center justify-between font-mono text-[11px]">
                        <span className="text-white truncate">{g.name}</span>
                        <button type="button" onClick={() => deleteFavGraph(g.id)} className="text-slate-500 hover:text-[#e5484d] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-[11px] font-semibold text-slate-400 pt-2">Tableaux favoris ({favArrays.length})</div>
                {favArrays.length === 0 ? (
                  <div className="p-2.5 rounded bg-slate-900 border border-white/5 text-slate-500 font-mono text-[11px]">
                    Aucun tableau sauvé. Cliquez « Favori » dans l’onglet 3 · Tris.
                  </div>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {favArrays.map((a) => (
                      <div key={a.id} className="px-2.5 py-1.5 rounded bg-slate-900 border border-white/10 flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="text-white truncate">
                          {a.name} : [{a.array.slice(0, 8).join(', ')}{a.array.length > 8 ? '…' : ''}]
                        </span>
                        <button type="button" onClick={() => deleteFavArray(a.id)} className="text-slate-500 hover:text-[#e5484d] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compact Share Token (cryptinel-algo://v1/...) */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white">
                    <Share2 className="w-3.5 h-3.5 text-[#e5484d]" />
                    Jeton de partage compact versionné (hors-ligne)
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(compactShareToken);
                        setCopiedToken(true);
                        window.setTimeout(() => setCopiedToken(false), 1400);
                      } catch {}
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10.5px] text-slate-200 cursor-pointer"
                  >
                    {copiedToken ? <Check className="w-3 h-3 text-blue-400" /> : <Copy className="w-3 h-3" />}
                    Copier le jeton
                  </button>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-white/10 font-mono text-[10px] text-slate-400 break-all max-h-16 overflow-y-auto">
                  {compactShareToken}
                </div>
              </div>

              {/* JSON or Compact Token Import */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-300">
                  Importer un jeton <code className="font-mono text-[#ff8a8a]">cryptinel-algo://v1/…</code> ou un fichier JSON :
                </label>
                <textarea
                  rows={3}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder='cryptinel-algo://v1/... ou {"schema":"cryptinel.algo.v1", ...}'
                  className="w-full p-2 rounded-lg bg-slate-900 border border-white/15 font-mono text-[11px] text-white"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleImportJson}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-white font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Importer JSON
                  </button>
                  {importMsg && <span className="font-mono text-[10.5px] text-[#ff8a8a]">{importMsg}</span>}
                </div>
              </div>
            </div>

            {/* Unit Test Snippet Generator (pytest / vitest / jest) */}
            <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#e5484d]" />
                  <span className="font-bold text-white">Générateur de Tests Unitaires prêts à coller</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                  {(['pytest', 'vitest', 'jest'] as const).map((fw) => (
                    <button
                      key={fw}
                      type="button"
                      onClick={() => setTestFramework(fw)}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        testFramework === fw
                          ? 'bg-blue-600 border-blue-500 text-white font-bold'
                          : 'bg-slate-900 border-white/10 text-slate-300'
                      }`}
                    >
                      {fw}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(unitTestCode);
                        setCopiedTest(true);
                        window.setTimeout(() => setCopiedTest(false), 1400);
                      } catch {}
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
                  >
                    {copiedTest ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Copier
                  </button>
                </div>
              </div>
              <pre className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200 overflow-x-auto max-h-[340px] whitespace-pre">
                {unitTestCode}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlgoCompareQuizTab;

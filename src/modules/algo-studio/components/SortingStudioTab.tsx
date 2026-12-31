import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BookmarkPlus,
  Bug,
  Check,
  CheckCircle2,
  Code2,
  Columns2,
  Copy,
  Download,
  Film,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Table2,
  Target,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SortVideoExportModal } from './SortVideoExportModal';
import { CodeSandboxEditor } from './CodeSandboxEditor';
import {
  extractSortStepVariables,
  getSyntaxTokenColor,
  tokenizeCodeLine,
} from '../code/algoCodeHighlight';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import {
  CUSTOM_SORT_TEMPLATES,
  EXT_SORT_META,
  ExtendedSortAlgoId,
  runCustomUserSort,
  runExtendedSort,
} from '../algorithms/algoSortExtendedEngine';
import {
  playSortStepSound,
  playSortTone,
  SortSoundProfile,
  stopSortVictorySweep,
  valueToSortFreq,
} from '../mediaVideo/algoSortAudio';
import {
  ArrayEdgeCaseId,
  downloadTextFile,
  evaluateSortInvariants,
  generateArrayEdgeCase,
  generateStandaloneSortScript,
  traceMergeSortCallStack,
  traceQuickSortCallStack,
} from '../algorithms/algoDebugEngine';
import { CodeLang, getSortAlgoCode, SortCodeTarget } from '../code/algoCodeTemplates';
import {
  buildTrackedSortFrames,
  resolveActiveCodeLine,
} from '../algorithms/algoSortSyncEngine';
import {
  benchmarkAllSorts,
  runBinarySearch,
  runSortAlgorithm,
  SORT_ALGO_META,
  SortAlgoId,
} from '../algorithms/algoGridAndSortEngine';
import {
  ADV_SORT_META,
  AdvSortAlgoId,
  runAdvancedSort,
  runExponentialSearch,
  runQuickSelect,
  runTernarySearch,
} from '../algorithms/algoStructuresEngine';
import { setLiveAlgoSnapshot } from '../algoLiveSnapshotStore';

type BuiltInSortAlgoId = SortAlgoId | AdvSortAlgoId | ExtendedSortAlgoId;
type UnifiedSortAlgoId = BuiltInSortAlgoId | 'custom';

const ALL_SORT_META = {
  ...SORT_ALGO_META,
  ...ADV_SORT_META,
  ...EXT_SORT_META,
  custom: {
    id: 'custom' as const,
    name: 'Mon Code (Tri Perso JS)',
    best: 'Perso',
    average: 'Perso',
    worst: 'Perso',
    space: 'Perso',
    stable: false,
    inPlace: true,
    description: 'Écrivez et exécutez votre propre algorithme de tri JavaScript pour animer les barres, écouter le son et exporter en vidéo.',
  },
};

const ALL_SORTS: BuiltInSortAlgoId[] = [
  'quicksort',
  'mergesort',
  'timsort',
  'introsort',
  'pdqsort',
  'heapsort',
  'shell',
  'insertion',
  'selection',
  'bubble',
  'cocktail',
  'comb',
  'cycle',
  'tree_sort',
  'bitonic',
  'odd_even',
  'counting',
  'bucket',
  'radix_msd',
  'radix_lsd',
  'bogosort',
];

const FAV_ARRAYS_KEY = 'cryptinel.algoStudio.favArrays.v1';

function parseNumberList(raw: string): number[] {
  if (!raw.trim()) return [];
  const nums = raw
    .split(/[\s,;]+/)
    .filter((t) => t.trim().length > 0)
    .map((t) => Number(t.trim()))
    .filter((n) => Number.isFinite(n))
    .slice(0, 40);
  return nums;
}

export const SortingStudioTab: React.FC = () => {
  const [algo, setAlgo] = useState<UnifiedSortAlgoId>('quicksort');
  const [rawArray, setRawArray] = useState<string>('42, 17, 8, 99, 23, 5, 64, 12, 31, 77, 19, 53, 3, 88, 29, 46');
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(180);

  // Trace auto-scroll & expand controls
  const [autoFollow, setAutoFollow] = useState<boolean>(true);
  const [expandTrace, setExpandTrace] = useState<boolean>(false);
  const traceContainerRef = useRef<HTMLDivElement | null>(null);
  const activeRowRef = useRef<HTMLTableRowElement | null>(null);

  // Code viewer & combined animation options
  const [codeLang, setCodeLang] = useState<CodeLang>('python');
  const [codeTarget, setCodeTarget] = useState<'active_sort' | 'binary_search' | 'quickselect' | 'exponential_search' | 'ternary_search'>('active_sort');
  const [barMotionMode, setBarMotionMode] = useState<'instant' | 'physical'>('physical');
  const [syncCodePanel, setSyncCodePanel] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [soundProfile, setSoundProfile] = useState<SortSoundProfile>('classic');
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [customCode, setCustomCode] = useState<string>(() => CUSTOM_SORT_TEMPLATES[0].code);
  const [committedCustomCode, setCommittedCustomCode] = useState<string>(() => CUSTOM_SORT_TEMPLATES[0].code);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [favSaved, setFavSaved] = useState<boolean>(false);
  const [callStackIdx, setCallStackIdx] = useState<number>(0);

  const syncedCodeBoxRef = useRef<HTMLDivElement | null>(null);
  const activeCodeLineRef = useRef<HTMLDivElement | null>(null);
  const lastSoundKeyRef = useRef<string>('');

  // Search (Binary / Exponential / Ternary) & QuickSelect state
  const [searchMode, setSearchMode] = useState<'binary' | 'exponential' | 'ternary'>('binary');
  const [bsTarget, setBsTarget] = useState<number>(42);
  const [qsK, setQsK] = useState<number>(5);

  const numbers = useMemo(() => parseNumberList(rawArray), [rawArray]);

  useEffect(() => {
    if (algo !== 'custom') {
      setLiveAlgoSnapshot('sorting', {
        kind: 'sort',
        algo,
        values: numbers,
        motionMode: barMotionMode,
      });
    }
  }, [algo, numbers, barMotionMode]);

  const customExec = useMemo(
    () => (algo === 'custom' ? runCustomUserSort(numbers, committedCustomCode) : null),
    [algo, numbers, committedCustomCode],
  );

  const trace = useMemo(() => {
    if (algo === 'custom' && customExec) {
      return { ...customExec.trace, warning: customExec.error };
    }
    if (algo in EXT_SORT_META) {
      return runExtendedSort(numbers, algo as ExtendedSortAlgoId);
    }
    if (algo in ADV_SORT_META) {
      return { ...runAdvancedSort(numbers, algo as AdvSortAlgoId), warning: undefined as string | undefined };
    }
    return { ...runSortAlgorithm(numbers, algo as SortAlgoId), warning: undefined as string | undefined };
  }, [numbers, algo, customExec]);

  const benchmark = useMemo(() => {
    const base = benchmarkAllSorts(numbers);
    const expected = [...numbers].sort((a, b) => a - b);
    const extraAdv = (['timsort', 'counting', 'bucket'] as const).map((id) => {
      const r = runAdvancedSort(numbers, id);
      const sortedOk = r.output.length === expected.length && r.output.every((v, i) => v === expected[i]);
      return {
        algo: id as BuiltInSortAlgoId,
        name: r.meta.name,
        comparisons: r.comparisons,
        writes: r.writes,
        stepsCount: r.steps.length,
        sortedOk,
        average: r.meta.average,
        worst: r.meta.worst,
        space: r.meta.space,
        stable: r.meta.stable,
        inPlace: r.meta.inPlace,
      };
    });
    const extraExt = (
      ['introsort', 'pdqsort', 'radix_msd', 'cocktail', 'comb', 'cycle', 'tree_sort', 'bitonic', 'odd_even'] as const
    ).map((id) => {
      const r = runExtendedSort(numbers, id);
      const sortedOk = r.output.length === expected.length && r.output.every((v, i) => v === expected[i]);
      return {
        algo: id as BuiltInSortAlgoId,
        name: r.meta.name,
        comparisons: r.comparisons,
        writes: r.writes,
        stepsCount: r.steps.length,
        sortedOk,
        average: r.meta.average,
        worst: r.meta.worst,
        space: r.meta.space,
        stable: r.meta.stable,
        inPlace: r.meta.inPlace,
      };
    });
    return [...base, ...extraAdv, ...extraExt];
  }, [numbers]);

  const binaryRes = useMemo(() => runBinarySearch(numbers, bsTarget), [numbers, bsTarget]);
  const expRes = useMemo(() => runExponentialSearch(numbers, bsTarget), [numbers, bsTarget]);
  const ternRes = useMemo(() => runTernarySearch(numbers, bsTarget), [numbers, bsTarget]);
  const quickSelectRes = useMemo(
    () => (numbers.length > 0 ? runQuickSelect(numbers, Math.min(qsK, numbers.length)) : null),
    [numbers, qsK],
  );

  const sortCallStack = useMemo(() => {
    if (algo === 'quicksort') return traceQuickSortCallStack(numbers);
    if (algo === 'mergesort') return traceMergeSortCallStack(numbers);
    return null;
  }, [algo, numbers]);

  // Persistent bar identity frames for real physical sliding animation
  const trackedFrames = useMemo(() => buildTrackedSortFrames(trace.steps), [trace.steps]);

  // Live synchronized source code lines (Python / JS / C++ / Rust — or user's own code!)
  const activeSortCodeLines = useMemo(
    () => (algo === 'custom' ? committedCustomCode.split('\n') : getSortAlgoCode(algo, codeLang).split('\n')),
    [algo, codeLang, committedCustomCode],
  );

  const applyEdgeCase = (kind: ArrayEdgeCaseId) => {
    const ec = generateArrayEdgeCase(kind);
    setRawArray(ec.array.join(', '));
    setStepIdx(0);
    setCallStackIdx(0);
    setPlaying(false);
  };

  const saveFavArray = () => {
    try {
      const raw = window.localStorage.getItem(FAV_ARRAYS_KEY);
      const list = raw ? (JSON.parse(raw) as Array<{ id: string; name: string; savedAt: number; array: number[] }>) : [];
      const next = [
        { id: `fa-${Date.now()}`, name: `Tableau (${numbers.length} él.)`, savedAt: Date.now(), array: numbers },
        ...list,
      ].slice(0, 25);
      window.localStorage.setItem(FAV_ARRAYS_KEY, JSON.stringify(next));
      setFavSaved(true);
      window.setTimeout(() => setFavSaved(false), 1400);
    } catch {}
  };

  const maxStep = Math.max(0, trace.steps.length - 1);
  const safeStep = Math.min(stepIdx, maxStep);
  const curStep = trace.steps[safeStep];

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
  const curTrackedFrame = trackedFrames[safeStep];
  const syncedCodeHighlight = useMemo(
    () => (curStep ? resolveActiveCodeLine(algo, codeLang, curStep, activeSortCodeLines) : null),
    [algo, codeLang, curStep, activeSortCodeLines],
  );

  // Keep active highlighted code line centered inside the synchronized code viewer
  useEffect(() => {
    if (!syncCodePanel) return;
    const box = syncedCodeBoxRef.current;
    const lineEl = activeCodeLineRef.current;
    if (!box || !lineEl) return;
    const targetTop = lineEl.offsetTop - box.clientHeight / 2 + lineEl.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [safeStep, syncCodePanel, codeLang, algo]);

  // Trigger Instagram-style pitched sorting audio on each step when sound is enabled
  const minVal = useMemo(() => (numbers.length > 0 ? Math.min(...numbers) : 0), [numbers]);
  const maxVal = useMemo(() => (numbers.length > 0 ? Math.max(...numbers) : 1), [numbers]);

  useEffect(() => {
    if (!soundEnabled) {
      stopSortVictorySweep();
      return;
    }
    if (!curStep || safeStep === 0) return;
    const soundKey = `${algo}|${rawArray}|${safeStep}`;
    if (lastSoundKeyRef.current === soundKey) return;
    lastSoundKeyRef.current = soundKey;
    playSortStepSound(
      curStep,
      minVal,
      maxVal,
      soundProfile,
      0.85,
      speedMs,
      curTrackedFrame?.transfers.map((t) => t.value),
    );
  }, [soundEnabled, soundProfile, safeStep, curStep, curTrackedFrame, algo, rawArray, minVal, maxVal, speedMs]);

  useEffect(() => () => stopSortVictorySweep(), []);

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

  // Keep the active step always visible inside the trace scroll box as it descends
  useEffect(() => {
    if (!autoFollow) return;
    const container = traceContainerRef.current;
    const row = activeRowRef.current;
    if (!container || !row) return;
    const targetTop = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
    container.scrollTop = Math.max(0, targetTop);
  }, [safeStep, autoFollow]);

  const setGenerated = (kind: 'random' | 'nearly' | 'reversed' | 'dupes') => {
    const size = 18;
    let arr: number[] = [];
    if (kind === 'random') {
      arr = Array.from({ length: size }, () => 5 + Math.floor(Math.random() * 95));
    } else if (kind === 'reversed') {
      arr = Array.from({ length: size }, (_, i) => (size - i) * 5);
    } else if (kind === 'nearly') {
      arr = Array.from({ length: size }, (_, i) => (i + 1) * 5);
      [arr[3], arr[5]] = [arr[5], arr[3]];
      [arr[11], arr[14]] = [arr[14], arr[11]];
    } else {
      const pool = [10, 25, 40, 55, 70, 85];
      arr = Array.from({ length: size }, () => pool[Math.floor(Math.random() * pool.length)]);
    }
    setRawArray(arr.join(', '));
    setStepIdx(0);
    setPlaying(false);
  };

  const maxAbs = useMemo(() => {
    const vals = (curStep?.array ?? numbers).map((v) => Math.abs(v));
    return Math.max(1, ...vals);
  }, [curStep, numbers]);

  const activeCodeText = useMemo(
    () =>
      codeTarget === 'active_sort' && algo === 'custom'
        ? committedCustomCode
        : getSortAlgoCode(
            (codeTarget === 'active_sort' ? algo : codeTarget) as SortCodeTarget,
            codeLang,
          ),
    [algo, codeLang, codeTarget, committedCustomCode],
  );

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCodeText);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1400);
    } catch {}
  };

  return (
    <div className="space-y-4 text-xs">
      {/* 1. Algorithm Picker + Input Generator */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">Algorithmes de Tri (21 algorithmes + Mon Code)</span>
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 font-mono text-[10.5px] text-slate-300">
              Moyen : {trace.meta.average} · Pire : {trace.meta.worst} · Espace : {trace.meta.space}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setVideoModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#e5484d] hover:bg-[#d63d42] text-white text-[10.5px] font-bold cursor-pointer"
              title="Exporter l'animation du tri + code + son en vidéo (9:16 Reels, 4:5, 1:1, 16:9)"
            >
              <Film className="w-3.5 h-3.5" />
              Exporter Vidéo (Reels)
            </button>
            <button
              type="button"
              onClick={saveFavArray}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10.5px] text-slate-200 cursor-pointer"
              title="Sauvegarder ce tableau dans localStorage (Favoris)"
            >
              {favSaved ? <Check className="w-3 h-3 text-[#e5484d]" /> : <BookmarkPlus className="w-3 h-3 text-[#e5484d]" />}
              {favSaved ? 'Sauvé' : 'Favori'}
            </button>
            {(
              [
                ['random', 'Aléatoire'],
                ['nearly', 'Presque trié'],
                ['reversed', 'Inversé (pire cas)'],
                ['dupes', 'Doublons'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setGenerated(k)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10.5px] text-slate-300 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                downloadTextFile(`cryptinel_sort_${algo}.py`, generateStandaloneSortScript(numbers, algo, 'python'))
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-[10.5px] text-slate-200 cursor-pointer"
              title="Télécharger un script Python autonome prêt à exécuter avec ce tableau"
            >
              <Download className="w-3 h-3 text-[#e5484d]" />
              Script .py
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(`cryptinel_sort_${algo}.mjs`, generateStandaloneSortScript(numbers, algo, 'node'))
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-[10.5px] text-slate-200 cursor-pointer"
              title="Télécharger un script Node.js autonome prêt à exécuter avec ce tableau"
            >
              <Download className="w-3 h-3 text-[#e5484d]" />
              Script .mjs
            </button>
          </div>
        </div>

        {/* Edge-case 1-click trap arrays */}
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <span className="inline-flex items-center gap-1 text-[#ff8a8a] font-semibold">
            <Bug className="w-3.5 h-3.5" />
            Cas limites :
          </span>
          {(
            [
              ['all_equal', 'Tous identiques'],
              ['empty_0', 'Taille 0 (vide)'],
              ['single_1', 'Taille 1'],
              ['two_swapped', 'Taille 2 inversée'],
              ['sawtooth', 'Dents de scie'],
              ['organ_pipe', 'Tuyau d’orgue'],
            ] as const
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => applyEdgeCase(id)}
              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_SORTS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAlgo(id);
                setCodeTarget('active_sort');
                setStepIdx(0);
                setPlaying(false);
              }}
              className={`px-2.5 py-1 rounded-lg border font-semibold text-[11px] cursor-pointer ${
                algo === id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {ALL_SORT_META[id].name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setAlgo('custom');
              setCodeTarget('active_sort');
              setStepIdx(0);
              setPlaying(false);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold text-[11px] cursor-pointer ${
              algo === 'custom'
                ? 'bg-[#e5484d] border-[#ff8a8a] text-white'
                : 'bg-slate-900 border-[#e5484d]/50 text-[#ff8a8a] hover:bg-slate-800'
            }`}
            title="Écrire et exécuter votre propre algorithme de tri JavaScript sur le tableau courant"
          >
            <Terminal className="w-3.5 h-3.5" />
            Mon Code (Perso)
          </button>
        </div>

        {/* Upgraded Custom User Sort Sandbox (line numbers, syntax preview, personal library, .js import/export) */}
        {algo === 'custom' && (
          <div className="space-y-2">
            <CodeSandboxEditor
              domain="sort"
              code={customCode}
              onChange={setCustomCode}
              templates={CUSTOM_SORT_TEMPLATES}
              onRun={() => {
                setCommittedCustomCode(customCode);
                setStepIdx(0);
                setPlaying(true);
              }}
              runLabel="Exécuter & Animer mon code"
              error={customExec?.error}
              apiHint="API : a (tableau), compare(i, j), swap(i, j), set(i, val), markPivot(i), markSorted(i), markRange(lo, hi)"
            />
            {customExec && !customExec.error && (
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                {customExec.isSortedOk ? (
                  <span className="px-2.5 py-1 rounded bg-slate-900 border border-blue-500/50 text-blue-300 font-bold">
                    Tri réussi ✓ ({trace.comparisons} comp. · {trace.writes} écrit. · {trace.steps.length} étapes)
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/60 text-[#ff8a8a] font-bold">
                    Résultat non trié : [{trace.output.slice(0, 10).join(', ')}{trace.output.length > 10 ? '…' : ''}]
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCommittedCustomCode(customCode);
                    setStepIdx(99999);
                    setPlaying(false);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 cursor-pointer"
                >
                  Voir résultat final
                </button>
              </div>
            )}
          </div>
        )}

        {trace.warning && algo !== 'custom' && (
          <div className="p-2.5 rounded-lg bg-[#e5484d]/15 border border-[#e5484d]/50 text-[#ff9a9a] font-mono text-[11px]">
            {trace.warning}
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[11px] text-slate-400">
            Tableau d’entrée personnalisé (jusqu’à 40 entiers séparés par virgule ou espace) :
          </label>
          <input
            type="text"
            value={rawArray}
            onChange={(e) => {
              setRawArray(e.target.value);
              setStepIdx(0);
              setPlaying(false);
            }}
            className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
          />
        </div>

        <p className="text-[11px] text-slate-400">
          {trace.meta.description} · Stable : <strong className="text-white">{trace.meta.stable ? 'Oui' : 'Non'}</strong> · En place : <strong className="text-white">{trace.meta.inPlace ? 'Oui' : 'Non'}</strong>.
        </p>
      </div>

      {/* 2. Animated Bar Visualizer (Instant OR Real Physical Sliding) + Optional Synchronized Live Code */}
      {curStep && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          {/* Options toolbar: Bar Motion Mode + Combined Code Sync + Language (Python/JS/C++/Rust) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-slate-400 font-sans font-semibold">Animation barres :</span>
              <div className="inline-flex rounded-lg border border-white/15 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setBarMotionMode('instant')}
                  className={`px-2.5 py-1 cursor-pointer transition-colors ${
                    barMotionMode === 'instant'
                      ? 'bg-blue-600 text-white font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                  title="Mode actuel : mise à jour instantanée des hauteurs par indice"
                >
                  Actuel (Instantané)
                </button>
                <button
                  type="button"
                  onClick={() => setBarMotionMode('physical')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer transition-colors ${
                    barMotionMode === 'physical'
                      ? 'bg-[#e5484d] text-white font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                  title="Mode déplacement réel : chaque barre garde son identité et glisse physiquement vers sa nouvelle position"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  Déplacement réel
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              {/* Instagram-style Sound of Sorting Toggle + Profile */}
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) {
                    // Instant crisp audio confirmation ping so Web Audio unlocks cleanly on user click
                    playSortTone(valueToSortFreq((minVal + maxVal) / 2, minVal, maxVal), 70, 0.75, soundProfile);
                  } else {
                    stopSortVictorySweep();
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Activer le son des déplacements / comparaisons (pitch proportionnel à la valeur + balayage final)"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                Son : {soundEnabled ? 'ON' : 'OFF'}
              </button>

              {soundEnabled && (
                <div className="inline-flex rounded-lg border border-white/15 overflow-hidden">
                  {(
                    [
                      ['classic', 'Classique'],
                      ['retro', '8-bit'],
                      ['marimba', 'Marimba'],
                    ] as const
                  ).map(([prof, lbl]) => (
                    <button
                      key={prof}
                      type="button"
                      onClick={() => {
                        setSoundProfile(prof);
                        playSortTone(540, 75, 0.75, prof);
                      }}
                      className={`px-2 py-1 cursor-pointer ${
                        soundProfile === prof
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSyncCodePanel((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                  syncCodePanel
                    ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Afficher le code synchronisé ligne par ligne à côté du tableau animé"
              >
                <Columns2 className="w-3.5 h-3.5" />
                Vue combinée Code : {syncCodePanel ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setVideoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] border border-[#ff8a8a]/50 text-white font-bold cursor-pointer"
                title="Ouvrir le Studio Export Vidéo (9:16 Reels, 4:5, 1:1, 16:9 + son + code)"
              >
                <Film className="w-3.5 h-3.5" />
                Studio Vidéo
              </button>

              {syncCodePanel && algo !== 'custom' && (
                <div className="inline-flex rounded-lg border border-white/15 overflow-hidden">
                  {(
                    [
                      ['python', 'Python'],
                      ['js', 'JS'],
                      ['cpp', 'C++'],
                      ['rust', 'Rust'],
                    ] as const
                  ).map(([langId, lbl]) => (
                    <button
                      key={langId}
                      type="button"
                      onClick={() => setCodeLang(langId)}
                      className={`px-2 py-1 cursor-pointer ${
                        codeLang === langId
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Combined Split Layout: Bars Visualizer (Left) + Live Synchronized Code (Right) */}
          <div className={syncCodePanel ? 'grid grid-cols-1 xl:grid-cols-2 gap-3 items-stretch' : 'space-y-3'}>
            {/* Left: Bars Stage (Instant OR Physical Sliding) */}
            <div className="flex flex-col gap-2 min-w-0">
              {curStep.array.length === 0 ? (
                <div className="h-60 p-4 rounded-xl bg-[#0a0c12] border border-white/10 flex items-center justify-center font-mono text-slate-400">
                  Tableau vide (n = 0) — trié par vacuité.
                </div>
              ) : barMotionMode === 'instant' ? (
                <div className="h-60 p-3 rounded-xl bg-[#0a0c12] border border-white/10 flex items-end justify-center gap-1 overflow-x-auto">
                  {curStep.array.map((val, idx) => {
                    const isSwap = curStep.swapping.includes(idx);
                    const isCmp = curStep.comparing.includes(idx);
                    const isPivot = curStep.pivot === idx;
                    const isSorted = curStep.sortedIndices.includes(idx);
                    const inRange =
                      curStep.range !== undefined && idx >= curStep.range[0] && idx <= curStep.range[1];
                    const pct = Math.max(12, Math.round((Math.abs(val) / maxAbs) * 100));

                    let barCls = 'bg-slate-700 border-slate-600';
                    if (isSwap) barCls = 'bg-[#e5484d] border-white';
                    else if (isPivot) barCls = 'bg-[#e5484d]/75 border-white';
                    else if (isCmp) barCls = 'bg-white border-white';
                    else if (isSorted) barCls = 'bg-slate-500 border-slate-300';
                    else if (inRange) barCls = 'bg-slate-600 border-[#e5484d]/50';

                    return (
                      <div
                        key={idx}
                        className="flex flex-col items-center justify-end h-full min-w-[20px] flex-1 max-w-[44px]"
                      >
                        <span
                          className={`font-mono text-[10px] mb-1 ${
                            isSwap || isPivot ? 'text-[#ff8a8a] font-bold' : isCmp ? 'text-white font-bold' : 'text-slate-400'
                          }`}
                        >
                          {val}
                        </span>
                        <div
                          className={`w-full rounded-t border transition-all duration-150 ${barCls}`}
                          style={{ height: `${pct}%` }}
                        />
                        <span className="font-mono text-[9px] text-slate-500 mt-1">{idx}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Real Physical Sliding Bar Stage (persistent bar IDs gliding across slots) */
                (() => {
                  const items = curTrackedFrame?.items ?? [];
                  const n = Math.max(1, items.length);
                  const moveMs = Math.max(85, Math.min(440, Math.round(speedMs * 0.78)));
                  const trackMinW = n * 28;
                  return (
                    <div className="h-60 p-3 pt-6 rounded-xl bg-[#0a0c12] border border-white/10 overflow-x-auto flex flex-col justify-between">
                      <div
                        className="relative flex-1 w-full"
                        style={{ minWidth: `${trackMinW}px` }}
                      >
                        {/* Subtle range bracket highlight */}
                        {curStep.range && (
                          <div
                            className="absolute bottom-0 top-1 rounded-lg bg-slate-800/35 border border-[#e5484d]/30 pointer-events-none transition-all duration-150"
                            style={{
                              left: `${(curStep.range[0] / n) * 100}%`,
                              width: `${((curStep.range[1] - curStep.range[0] + 1) / n) * 100}%`,
                            }}
                          />
                        )}

                        {items.map((item) => {
                          const idx = item.slot;
                          const isSwap = curStep.swapping.includes(idx) || item.moved;
                          const isCmp = curStep.comparing.includes(idx);
                          const isPivot = curStep.pivot === idx;
                          const isSorted = curStep.sortedIndices.includes(idx);
                          const inRange =
                            curStep.range !== undefined && idx >= curStep.range[0] && idx <= curStep.range[1];
                          const pct = Math.max(14, Math.round((Math.abs(item.value) / maxAbs) * 82));

                          let barCls = 'bg-slate-700 border-slate-600';
                          if (item.isHeld) barCls = 'bg-blue-600/80 border-white border-dashed';
                          else if (isSwap) barCls = 'bg-[#e5484d] border-white';
                          else if (isPivot) barCls = 'bg-[#e5484d]/75 border-white';
                          else if (isCmp) barCls = 'bg-white border-white';
                          else if (isSorted) barCls = 'bg-slate-500 border-slate-300';
                          else if (inRange) barCls = 'bg-slate-600 border-[#e5484d]/50';

                          return (
                            <div
                              key={item.id}
                              className="absolute bottom-0 top-0 px-[2px] flex flex-col items-center justify-end will-change-transform"
                              style={{
                                left: `${(idx / n) * 100}%`,
                                width: `${100 / n}%`,
                                zIndex: item.isHeld ? 25 : item.moved ? 20 : isPivot || isCmp ? 10 : 1,
                                transform: `translate3d(0, ${item.liftPx}px, 0)`,
                                transition: `left ${moveMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${moveMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                              }}
                            >
                              {item.isHeld ? (
                                <span className="font-mono text-[8px] leading-none text-blue-300 font-bold mb-0.5">
                                  clé
                                </span>
                              ) : item.moved ? (
                                <span className="font-mono text-[8.5px] leading-none text-[#ff8a8a] font-bold mb-0.5">
                                  {item.slot > item.prevSlot ? '→' : '←'}
                                </span>
                              ) : null}
                              <span
                                className={`font-mono text-[10px] mb-1 leading-none ${
                                  item.isHeld
                                    ? 'text-blue-200 font-bold'
                                    : isSwap || isPivot
                                    ? 'text-[#ff8a8a] font-bold'
                                    : isCmp
                                    ? 'text-white font-bold'
                                    : 'text-slate-300'
                                }`}
                              >
                                {item.value}
                              </span>
                              <div
                                className={`w-full max-w-[38px] rounded-t border ${barCls}`}
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                          );
                        })}
                      </div>

                      {/* Fixed slot index rail underneath moving bars */}
                      <div
                        className="relative flex w-full pt-1.5 border-t border-white/5"
                        style={{ minWidth: `${trackMinW}px` }}
                      >
                        {curStep.array.map((_, slotIdx) => {
                          const isActiveSlot =
                            curStep.swapping.includes(slotIdx) || curStep.comparing.includes(slotIdx) || curStep.pivot === slotIdx;
                          return (
                            <div
                              key={slotIdx}
                              className={`text-center font-mono text-[9px] ${
                                isActiveSlot ? 'text-[#ff8a8a] font-bold' : 'text-slate-500'
                              }`}
                              style={{ width: `${100 / n}%` }}
                            >
                              {slotIdx}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Right: Synchronized Line-by-Line Live Code Panel (Python / JS / C++ / Rust) */}
            {syncCodePanel && syncedCodeHighlight && (
              <div className="rounded-xl bg-[#0a0c12] border border-white/10 flex flex-col overflow-hidden min-w-0">
                <div className="px-3 py-2 bg-slate-900 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    <Code2 className="w-3.5 h-3.5 text-[#e5484d]" />
                    <strong className="text-white">{trace.meta.name}</strong>
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-white/10 text-blue-300 uppercase text-[9.5px] font-bold">
                      {algo === 'custom'
                        ? 'Mon Code JS'
                        : codeLang === 'js'
                        ? 'JavaScript'
                        : codeLang === 'cpp'
                        ? 'C++'
                        : codeLang === 'rust'
                        ? 'Rust'
                        : 'Python'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#ff8a8a] font-bold">
                    Ligne {syncedCodeHighlight.lineNumbers.join(', ')}
                  </span>
                </div>

                {/* Live executing explanation + live variable badges */}
                <div className="px-3 py-2 bg-slate-900/60 border-b border-white/5 space-y-1.5 font-mono text-[10.5px]">
                  <div className="text-white font-semibold">
                    <span className="text-[#ff8a8a] mr-1.5">▶</span>
                    {syncedCodeHighlight.phaseLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {extractSortStepVariables(algo, curStep, curTrackedFrame).map((v) => (
                      <span
                        key={v.name}
                        className={`px-1.5 py-0.5 rounded border ${
                          v.highlight
                            ? 'bg-[#e5484d]/20 border-[#e5484d]/60 text-[#ff8a8a]'
                            : 'bg-slate-950 border-white/10 text-slate-300'
                        }`}
                      >
                        <span className="text-slate-400">{v.name}=</span>
                        <strong className="text-white">{v.value}</strong>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Synchronized Numbered Source Lines with Syntax Highlighting */}
                <div
                  ref={syncedCodeBoxRef}
                  className="overflow-auto max-h-[210px] py-1.5 font-mono text-[11px] leading-5"
                >
                  {activeSortCodeLines.map((lineText, idx) => {
                    const lineNo = idx + 1;
                    const isActive = syncedCodeHighlight.lineNumbers.includes(lineNo);
                    const isFirstActive = syncedCodeHighlight.lineNumbers[0] === lineNo;
                    const tokens = tokenizeCodeLine(lineText, algo === 'custom' ? 'js' : codeLang);
                    return (
                      <div
                        key={lineNo}
                        ref={isFirstActive ? activeCodeLineRef : undefined}
                        className={`px-3 py-0.5 flex items-start gap-2.5 whitespace-pre ${
                          isActive
                            ? 'bg-[#e5484d]/20 border-l-2 border-[#e5484d] font-bold'
                            : 'border-l-2 border-transparent'
                        }`}
                      >
                        <span
                          className={`w-7 shrink-0 text-right select-none ${
                            isActive ? 'text-[#ff8a8a]' : 'text-slate-600'
                          }`}
                        >
                          {isActive ? '▶' : ''} {lineNo}
                        </span>
                        <span>
                          {tokens.length === 0
                            ? ' '
                            : tokens.map((tk, ti) => (
                                <span
                                  key={ti}
                                  style={{ color: getSyntaxTokenColor(tk.kind, false, isActive, '#cbd5e1') }}
                                >
                                  {tk.text}
                                </span>
                              ))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {curStep.buckets && (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 font-mono text-[10.5px]">
              {curStep.buckets.map((bucket, digit) => (
                <div key={digit} className="p-2 rounded-lg bg-slate-900 border border-white/10 text-center">
                  <div className="text-[#ff8a8a] font-bold border-b border-white/10 pb-0.5 mb-1">
                    Seau {digit}
                  </div>
                  <div className="text-slate-200 break-words min-h-[20px]">
                    {bucket.length > 0 ? bucket.join(', ') : '∅'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Playback controls + counters */}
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
                  {playing ? 'Pause' : 'Lecture'}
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

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-200">
                  Comparaisons : <strong>{curStep.comparisons}</strong>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-[#ff8a8a]">
                  Écritures : <strong>{curStep.writes}</strong>
                </span>
                <select
                  value={speedMs}
                  onChange={(e) => setSpeedMs(Number(e.target.value))}
                  className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-300"
                >
                  <option value={550}>Lent</option>
                  <option value={180}>Normal</option>
                  <option value={45}>Rapide</option>
                </select>
              </div>
            </div>

            <div className="font-mono text-[11px] text-slate-300">
              <span className="px-1.5 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/45 text-[#ff8a8a] font-bold mr-2">
                {curStep.action}
              </span>
              {curStep.detail}
            </div>

            {/* Live Sort Invariants */}
            {(() => {
              const sortInvs = evaluateSortInvariants(numbers, curStep);
              return (
                <div className="pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[10.5px]">
                  {sortInvs.map((inv) => (
                    <div
                      key={inv.id}
                      className={`p-2 rounded-lg border flex items-start gap-2 ${
                        inv.severity === 'violation'
                          ? 'bg-red-500/15 border-red-500/50 text-red-100'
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
                            [{inv.ok ? 'OK' : inv.severity === 'warn' ? 'EN COURS' : 'VIOLATION'}]
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">{inv.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Recursive Call Stack (QuickSort & MergeSort) */}
            {sortCallStack && sortCallStack.snapshots.length > 0 && (() => {
              const ratio = maxStep > 0 ? safeStep / maxStep : 0;
              const autoIdx = Math.min(
                sortCallStack.snapshots.length - 1,
                Math.round(ratio * (sortCallStack.snapshots.length - 1)),
              );
              const sIdx = Math.min(sortCallStack.snapshots.length - 1, callStackIdx > 0 ? callStackIdx : autoIdx);
              const snap = sortCallStack.snapshots[sIdx];
              return (
                <div className="pt-2 border-t border-white/10 space-y-1.5 font-mono text-[10.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans font-bold text-slate-200 inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#e5484d]" />
                      Pile d’appels récursive — {sortCallStack.algoLabel} ({sortCallStack.totalCalls} appels · prof. max {sortCallStack.maxDepth})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={0}
                        max={sortCallStack.snapshots.length - 1}
                        value={sIdx}
                        onChange={(e) => setCallStackIdx(Number(e.target.value))}
                        className="w-28 accent-[#e5484d]"
                      />
                      <span className="text-slate-400">
                        Frame {sIdx + 1}/{sortCallStack.snapshots.length}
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
        </div>
      )}

      {/* 3. Benchmark Table (All 8 Sorts Side-by-Side) + Live Auto-Following Trace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <div className="flex items-center gap-2 font-bold text-white">
            <Table2 className="w-4 h-4 text-[#e5484d]" />
            <span>Banc Comparatif ({benchmark.length} algorithmes déterministes sur le même tableau)</span>
          </div>
          <div className="overflow-auto rounded-lg border border-white/10">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-2 py-1.5">Algorithme</th>
                  <th className="px-2 py-1.5">Comp.</th>
                  <th className="px-2 py-1.5">Écrit.</th>
                  <th className="px-2 py-1.5">Moyen / Pire</th>
                  <th className="px-2 py-1.5">Stable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {benchmark.map((b) => (
                  <tr
                    key={b.algo}
                    onClick={() => {
                      setAlgo(b.algo);
                      setCodeTarget('active_sort');
                      setStepIdx(0);
                      setPlaying(false);
                    }}
                    className={`cursor-pointer ${
                      b.algo === algo ? 'bg-[#e5484d]/15' : 'hover:bg-slate-900/60'
                    }`}
                  >
                    <td className="px-2 py-1.5 font-bold text-white">{b.name}</td>
                    <td className="px-2 py-1.5 text-slate-200">{b.comparisons}</td>
                    <td className="px-2 py-1.5 text-[#ff8a8a] font-bold">{b.writes}</td>
                    <td className="px-2 py-1.5 text-slate-400">
                      {b.average} / {b.worst}
                    </td>
                    <td className="px-2 py-1.5 text-slate-300">{b.stable ? 'Oui' : 'Non'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-white">
              Trace détaillée ({trace.steps.length} étapes — suivi en direct)
            </span>
            <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
              <button
                type="button"
                onClick={() => setAutoFollow((v) => !v)}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  autoFollow
                    ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                    : 'bg-slate-900 border-white/10 text-slate-400'
                }`}
              >
                Suivi auto : {autoFollow ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setExpandTrace((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
              >
                {expandTrace ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                {expandTrace ? 'Compact' : 'Agrandir'}
              </button>
            </div>
          </div>
          <div
            ref={traceContainerRef}
            className={`overflow-auto rounded-lg border border-white/10 ${
              expandTrace ? 'max-h-[600px]' : 'max-h-72'
            }`}
          >
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                <tr>
                  <th className="px-2 py-1">#</th>
                  <th className="px-2 py-1">Action</th>
                  <th className="px-2 py-1">Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {trace.steps.map((st) => {
                  const active = st.index === safeStep;
                  return (
                    <tr
                      key={st.index}
                      ref={active ? activeRowRef : undefined}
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

      {/* 4. Multi-Language Source Code Panel (Python / C++ / Rust / JavaScript) */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Code2 className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">
              Code Source —{' '}
              {codeTarget === 'active_sort'
                ? ALL_SORT_META[algo].name
                : codeTarget === 'binary_search'
                ? 'Recherche Binaire'
                : codeTarget === 'quickselect'
                ? 'QuickSelect O(n)'
                : codeTarget === 'exponential_search'
                ? 'Recherche Exponentielle'
                : 'Recherche Ternaire'}
            </span>
            <div className="inline-flex flex-wrap rounded-lg border border-white/10 overflow-hidden font-mono text-[10.5px]">
              {(
                [
                  ['active_sort', 'Tri actif'],
                  ['quickselect', 'QuickSelect'],
                  ['binary_search', 'Binaire'],
                  ['exponential_search', 'Exponentielle'],
                  ['ternary_search', 'Ternaire'],
                ] as const
              ).map(([ct, lbl]) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setCodeTarget(ct)}
                  className={`px-2 py-0.5 cursor-pointer ${
                    codeTarget === ct ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
            {(
              [
                ['python', 'Python'],
                ['cpp', 'C++'],
                ['rust', 'Rust'],
                ['js', 'JavaScript'],
              ] as const
            ).map(([l, lbl]) => (
              <button
                key={l}
                type="button"
                onClick={() => setCodeLang(l)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  codeLang === l
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-blue-400" /> : <Copy className="w-3.5 h-3.5" />}
              Copier
            </button>
          </div>
        </div>

        <pre className="p-3 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200 overflow-x-auto max-h-72 whitespace-pre">
          {activeCodeText}
        </pre>
      </div>

      {/* 5. QuickSelect (k-th smallest in O(n) average without full sort) */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">
              QuickSelect — Trouver le k-ième plus petit élément en O(n) moyen (sans tout trier)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <label className="inline-flex items-center gap-1.5 text-slate-300">
              <span>Rang k (1..{numbers.length}) :</span>
              <input
                type="number"
                min={1}
                max={numbers.length}
                value={qsK}
                onChange={(e) => setQsK(Math.max(1, Math.min(numbers.length, Number(e.target.value) || 1)))}
                className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
              />
            </label>
            <span className="px-2.5 py-1 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-[#ff8a8a] font-bold">
              {quickSelectRes
                ? `k=${quickSelectRes.k} → Valeur = ${quickSelectRes.value} (${quickSelectRes.comparisons} comp. vs ${trace.comparisons} tri complet)`
                : 'Tableau vide (n = 0)'}
            </span>
          </div>
        </div>

        <div className="overflow-auto rounded-lg border border-white/10">
          <table className="w-full text-left font-mono text-[11px]">
            <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
              <tr>
                <th className="px-2.5 py-1">Partition</th>
                <th className="px-2.5 py-1">Sous-tableau</th>
                <th className="px-2.5 py-1">Pivot fixé</th>
                <th className="px-2.5 py-1">Décision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(quickSelectRes?.steps ?? []).map((s) => (
                <tr key={s.step} className={quickSelectRes && s.pivotIdx === quickSelectRes.k - 1 ? 'bg-[#e5484d]/15' : ''}>
                  <td className="px-2.5 py-1 text-slate-400 font-bold">#{s.step}</td>
                  <td className="px-2.5 py-1 text-slate-300">[{s.lo}..{s.hi}]</td>
                  <td className="px-2.5 py-1 text-white font-bold">
                    arr[{s.pivotIdx}] = {s.pivotVal}
                  </td>
                  <td className="px-2.5 py-1 text-slate-200">{s.decision}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Search Suite: Binary vs Exponential vs Ternary */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Search className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">Recherches sur tableau trié : Binaire · Exponentielle · Ternaire</span>
            <div className="inline-flex rounded-lg border border-white/10 overflow-hidden font-mono text-[10.5px]">
              {(
                [
                  ['binary', `Binaire (${binaryRes.steps.length} ét.)`],
                  ['exponential', `Exponentielle (${expRes.steps.length} ét.)`],
                  ['ternary', `Ternaire (${ternRes.steps.length} ét.)`],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSearchMode(m)}
                  className={`px-2.5 py-1 cursor-pointer ${
                    searchMode === m ? 'bg-blue-600 text-white font-bold' : 'bg-slate-900 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-mono text-[11px] text-slate-300">
            <span>Valeur cherchée :</span>
            <input
              type="number"
              value={bsTarget}
              onChange={(e) => setBsTarget(Number(e.target.value) || 0)}
              className="w-20 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
            />
            <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-[#ff8a8a] font-bold">
              {binaryRes.foundIndex >= 0 ? `Trouvé à l’indice ${binaryRes.foundIndex}` : 'Absent'}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap gap-1 font-mono text-[11px]">
          {binaryRes.sortedArray.map((val, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setBsTarget(val)}
              className={`px-2 py-1 rounded border cursor-pointer ${
                idx === binaryRes.foundIndex
                  ? 'bg-[#e5484d] border-white text-white font-bold'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/30'
              }`}
              title={`Indice ${idx} — cliquer pour rechercher ${val}`}
            >
              <span className="text-[9px] text-slate-400 mr-1">[{idx}]</span>
              {val}
            </button>
          ))}
        </div>

        <div className="overflow-auto rounded-lg border border-white/10">
          {searchMode === 'binary' ? (
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-2.5 py-1">Étape</th>
                  <th className="px-2.5 py-1">Intervalle [low..high]</th>
                  <th className="px-2.5 py-1">Milieu mid</th>
                  <th className="px-2.5 py-1">Décision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {binaryRes.steps.map((s) => (
                  <tr key={s.step} className={s.found ? 'bg-[#e5484d]/15' : ''}>
                    <td className="px-2.5 py-1 text-slate-400 font-bold">#{s.step}</td>
                    <td className="px-2.5 py-1 text-slate-200">[{s.low} .. {s.high}]</td>
                    <td className="px-2.5 py-1 text-white font-bold">mid={s.mid} (val={s.midVal})</td>
                    <td className="px-2.5 py-1 text-slate-300">{s.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-2.5 py-1">Étape</th>
                  <th className="px-2.5 py-1">Phase</th>
                  <th className="px-2.5 py-1">Bornes</th>
                  <th className="px-2.5 py-1">Sonde</th>
                  <th className="px-2.5 py-1">Décision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(searchMode === 'exponential' ? expRes.steps : ternRes.steps).map((s) => (
                  <tr key={s.step} className={s.found ? 'bg-[#e5484d]/15' : ''}>
                    <td className="px-2.5 py-1 text-slate-400 font-bold">#{s.step}</td>
                    <td className="px-2.5 py-1 text-[#ff8a8a] font-bold">{s.phase}</td>
                    <td className="px-2.5 py-1 text-slate-200">{s.bounds}</td>
                    <td className="px-2.5 py-1 text-white font-bold">{s.probed}</td>
                    <td className="px-2.5 py-1 text-slate-300">{s.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {/* Video Export Modal (Reels 9:16, 4:5, 1:1, 16:9 + Audio + Synced Code) */}
      <SortVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        algo={algo}
        algoName={ALL_SORT_META[algo].name}
        algoComplexity={`Moyen : ${trace.meta.average} · Pire : ${trace.meta.worst} · Espace : ${trace.meta.space}`}
        outroSummary={[
          `Résultat : ${numbers.length} éléments triés (${Math.min(...numbers)} → ${Math.max(...numbers)})`,
          `Coût réel : ${trace.comparisons} comparaisons · ${trace.writes} écritures`,
          `Propriétés : ${trace.meta.stable ? 'Tri stable' : 'Non stable'} · ${trace.meta.inPlace ? 'En place (O(1) aux.)' : `Mémoire ${trace.meta.space}`}`,
          `À retenir : ${trace.meta.description}`,
        ]}
        steps={trace.steps}
        trackedFrames={trackedFrames}
        getCodeLines={(lang) =>
          algo === 'custom' ? committedCustomCode.split('\n') : getSortAlgoCode(algo, lang).split('\n')
        }
        initialLang={codeLang}
        initialMotion={barMotionMode}
        initialSoundProfile={soundProfile}
      />
    </div>
  );
};

export default SortingStudioTab;

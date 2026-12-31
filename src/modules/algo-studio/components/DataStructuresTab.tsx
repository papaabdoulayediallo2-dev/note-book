import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Database,
  Film,
  GitMerge,
  Hash,
  Pause,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Trash2,
} from 'lucide-react';
import {
  buildTrieVisualState,
  DsuOp,
  HashMode,
  runDsuOperations,
  runHashTableSimulation,
} from '../algorithms/algoStructuresEngine';
import { drawDataStructureVideoFrame } from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

type StructPanelMode = 'trie' | 'dsu' | 'hash';

export const DataStructuresTab: React.FC = () => {
  const [section, setSection] = useState<StructPanelMode>('trie');

  // ── 1. TRIE (PREFIX TREE) ──────────────────────────────────────────────────
  const [trieWords, setTrieWords] = useState<string[]>([
    'algo',
    'algorithme',
    'arbre',
    'arc',
    'astar',
    'dijkstra',
    'disjoint',
    'code',
    'codage',
    'cryptinel',
  ]);
  const [newWord, setNewWord] = useState<string>('');
  const [trieQuery, setTrieQuery] = useState<string>('al');

  const trieState = useMemo(() => buildTrieVisualState(trieWords, trieQuery), [trieWords, trieQuery]);

  // ── 2. UNION-FIND (DSU) ────────────────────────────────────────────────────
  const [dsuCount, setDsuCount] = useState<number>(8);
  const [dsuCompression, setDsuCompression] = useState<boolean>(true);
  const [dsuHeuristic, setDsuHeuristic] = useState<'rank' | 'size' | 'none'>('rank');
  const [dsuOps, setDsuOps] = useState<DsuOp[]>([
    { id: 'u1', type: 'union', a: 0, b: 1 },
    { id: 'u2', type: 'union', a: 2, b: 3 },
    { id: 'u3', type: 'union', a: 1, b: 3 },
    { id: 'u4', type: 'union', a: 4, b: 5 },
    { id: 'u5', type: 'union', a: 5, b: 6 },
    { id: 'u6', type: 'union', a: 3, b: 6 },
    { id: 'u7', type: 'find', x: 6 },
  ]);
  const [newDsuA, setNewDsuA] = useState<number>(6);
  const [newDsuB, setNewDsuB] = useState<number>(7);
  const [dsuStepIdx, setDsuStepIdx] = useState<number>(0);
  const [dsuPlaying, setDsuPlaying] = useState<boolean>(false);

  const dsuSteps = useMemo(
    () => runDsuOperations(dsuCount, dsuOps, dsuCompression, dsuHeuristic),
    [dsuCount, dsuOps, dsuCompression, dsuHeuristic],
  );
  const maxDsuStep = Math.max(0, dsuSteps.length - 1);
  const safeDsuStep = Math.min(dsuStepIdx, maxDsuStep);
  const curDsu = dsuSteps[safeDsuStep];

  useEffect(() => {
    if (dsuPlaying && safeDsuStep >= maxDsuStep) {
      setDsuPlaying(false);
    }
  }, [dsuPlaying, safeDsuStep, maxDsuStep]);

  useEffect(() => {
    if (!dsuPlaying || maxDsuStep <= 0) return;
    const id = window.setInterval(() => {
      setDsuStepIdx((c) => Math.min(maxDsuStep, c + 1));
    }, 700);
    return () => window.clearInterval(id);
  }, [dsuPlaying, maxDsuStep]);

  // ── 3. HASH TABLE ──────────────────────────────────────────────────────────
  const [hashMode, setHashMode] = useState<HashMode>('linear');
  const [tableSize, setTableSize] = useState<number>(11);
  const [rawHashKeys, setRawHashKeys] = useState<string>('22, 1, 13, 11, 24, 33, 18, 42, 5');
  const [addHashKey, setAddHashKey] = useState<string>('');

  const hashKeys = useMemo(
    () =>
      rawHashKeys
        .split(/[\s,;]+/)
        .map((t) => Number(t.trim()))
        .filter((n) => Number.isFinite(n))
        .slice(0, 30),
    [rawHashKeys],
  );
  const hashState = useMemo(
    () => runHashTableSimulation(hashKeys, tableSize, hashMode),
    [hashKeys, tableSize, hashMode],
  );

  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);

  const trieVideoFrames = useMemo(() => {
    const frames = trieWords.map((_, i) => ({
      state: buildTrieVisualState(trieWords.slice(0, i + 1), ''),
      activeWord: trieWords[i],
    }));
    if (trieQuery.trim()) {
      frames.push({ state: trieState, activeWord: '' });
    }
    return frames.length > 0 ? frames : [{ state: trieState, activeWord: '' }];
  }, [trieWords, trieQuery, trieState]);

  const hashVideoFrames = useMemo(() => {
    const frames = hashKeys.map((_, i) => runHashTableSimulation(hashKeys.slice(0, i + 1), tableSize, hashMode));
    return frames.length > 0 ? frames : [hashState];
  }, [hashKeys, tableSize, hashMode, hashState]);

  const videoTotalSteps =
    section === 'trie' ? trieVideoFrames.length : section === 'dsu' ? dsuSteps.length : hashVideoFrames.length;

  const renderDataStructVideo = useCallback(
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
      if (section === 'trie') {
        const f = trieVideoFrames[Math.min(trieVideoFrames.length - 1, Math.max(0, idx))];
        if (!f) return;
        drawDataStructureVideoFrame(ctx, width, height, palette, {
          kind: 'trie',
          state: f.state,
          activeWord: f.activeWord,
          stepIdx: idx,
          totalSteps: trieVideoFrames.length,
          subProgress,
          options,
        });
      } else if (section === 'dsu') {
        const st = dsuSteps[Math.min(dsuSteps.length - 1, Math.max(0, idx))];
        if (!st) return;
        drawDataStructureVideoFrame(ctx, width, height, palette, {
          kind: 'dsu',
          step: st,
          stepIdx: idx,
          totalSteps: dsuSteps.length,
          subProgress,
          options,
        });
      } else {
        const f = hashVideoFrames[Math.min(hashVideoFrames.length - 1, Math.max(0, idx))];
        if (!f) return;
        drawDataStructureVideoFrame(ctx, width, height, palette, {
          kind: 'hash',
          state: f,
          stepIdx: idx,
          totalSteps: hashVideoFrames.length,
          subProgress,
          options,
        });
      }
    },
    [section, trieVideoFrames, dsuSteps, hashVideoFrames],
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-mode switcher */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#e5484d]" />
          <span className="font-bold text-white">
            Structures de Données Visuelles — Trie, Union-Find (DSU) &amp; Table de Hachage
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['trie', '1 · Trie & Autocomplétion', Search],
              ['dsu', '2 · Union-Find (DSU)', GitMerge],
              ['hash', '3 · Table de Hachage', Hash],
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
              setDsuPlaying(false);
              setVideoModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-semibold cursor-pointer"
            title="Exporter Trie, Union-Find ou Table de Hachage en vidéo HD / 2K / 4K"
          >
            <Film className="w-3.5 h-3.5" />
            Studio Vidéo
          </button>
        </div>
      </div>

      {/* ══════════════════ 1. TRIE (PREFIX TREE) ══════════════════ */}
      {section === 'trie' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Autocomplétion en direct (tapez un préfixe) :
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={trieQuery}
                    onChange={(e) => setTrieQuery(e.target.value)}
                    placeholder="Ex: al, ar, di, co..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
                  />
                  <span className="px-2.5 py-1.5 rounded-lg bg-[#e5484d]/20 border border-[#e5484d]/45 font-mono text-[#ff8a8a] font-bold shrink-0">
                    {trieState.prefixMatchCount} mot(s)
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Ajouter un mot dans le Trie ({trieState.words.length} mots · {trieState.nodeCount} nœuds) :
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newWord}
                    onChange={(e) => setNewWord(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newWord.trim()) {
                        setTrieWords((prev) => [...prev, newWord.trim().toLowerCase()]);
                        setNewWord('');
                      }
                    }}
                    placeholder="Ex: analyse"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newWord.trim()) return;
                      setTrieWords((prev) => [...prev, newWord.trim().toLowerCase()]);
                      setNewWord('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Insérer
                  </button>
                </div>
              </div>
            </div>

            {/* Live Autocomplete Suggestions */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="text-slate-400">Suggestions pour « {trieState.queryPrefix || '∅'} » :</span>
              {trieState.matches.length === 0 ? (
                <span className="text-slate-500">Aucune correspondance</span>
              ) : (
                trieState.matches.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded bg-[#e5484d]/20 border border-[#e5484d]/50 text-white font-bold"
                  >
                    <span className="text-[#ff8a8a]">{trieState.queryPrefix}</span>
                    {m.slice(trieState.queryPrefix.length)}
                  </span>
                ))
              )}
            </div>

            {/* Interactive SVG Trie */}
            <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(720, ...trieState.nodes.map((n) => n.x + 36))} ${Math.max(260, ...trieState.nodes.map((n) => n.y + 42))}`}
                className="w-full min-h-[280px] max-h-[420px]"
              >
                {trieState.nodes.map(
                  (n) =>
                    n.parentX !== undefined &&
                    n.parentY !== undefined && (
                      <line
                        key={`te-${n.id}`}
                        x1={n.parentX}
                        y1={n.parentY}
                        x2={n.x}
                        y2={n.y}
                        stroke={n.highlighted ? '#e5484d' : '#334155'}
                        strokeWidth={n.highlighted ? 2.5 : 1.4}
                      />
                    ),
                )}
                {trieState.nodes.map((n) => (
                  <g key={`tn-${n.id}`}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={15}
                      fill={n.highlighted ? '#e5484d' : n.isEnd ? '#1e293b' : '#0f172a'}
                      stroke={n.isEnd ? '#ffffff' : n.highlighted ? '#ff8a8a' : '#475569'}
                      strokeWidth={n.isEnd ? 2.2 : 1.5}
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
                      {n.char}
                      {n.isEnd ? '*' : ''}
                    </text>
                    <text
                      x={n.x + 17}
                      y={n.y - 6}
                      fill={n.highlighted ? '#ff8a8a' : '#64748b'}
                      fontSize={9}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {n.prefixCount}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Word chips with delete */}
            <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
              {trieState.words.map((w) => (
                <span
                  key={w}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-slate-300"
                >
                  {w}
                  <button
                    type="button"
                    onClick={() => setTrieWords((prev) => prev.filter((x) => x !== w))}
                    className="text-slate-500 hover:text-[#e5484d] cursor-pointer"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════ 2. UNION-FIND (DSU) ══════════════════ */}
      {section === 'dsu' && curDsu && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <label className="inline-flex items-center gap-1 text-slate-300">
                  <span>N éléments :</span>
                  <input
                    type="number"
                    min={4}
                    max={14}
                    value={dsuCount}
                    onChange={(e) => {
                      setDsuCount(Math.max(4, Math.min(14, Number(e.target.value) || 8)));
                      setDsuStepIdx(0);
                    }}
                    className="w-14 px-2 py-0.5 rounded bg-slate-900 border border-white/15 text-white text-center"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setDsuCompression((v) => !v)}
                  className={`px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                    dsuCompression
                      ? 'bg-[#e5484d]/20 border-[#e5484d]/50 text-[#ff8a8a]'
                      : 'bg-slate-900 border-white/10 text-slate-400'
                  }`}
                >
                  Path Compression : {dsuCompression ? 'ON' : 'OFF'}
                </button>
                <select
                  value={dsuHeuristic}
                  onChange={(e) => setDsuHeuristic(e.target.value as 'rank' | 'size' | 'none')}
                  className="px-2 py-1 rounded bg-slate-900 border border-white/15 text-white"
                >
                  <option value="rank">Heuristique : Union by Rank</option>
                  <option value="size">Heuristique : Union by Size</option>
                  <option value="none">Sans heuristique (naïf)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <input
                  type="number"
                  min={0}
                  max={dsuCount - 1}
                  value={newDsuA}
                  onChange={(e) => setNewDsuA(Number(e.target.value) || 0)}
                  className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                />
                <input
                  type="number"
                  min={0}
                  max={dsuCount - 1}
                  value={newDsuB}
                  onChange={(e) => setNewDsuB(Number(e.target.value) || 0)}
                  className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center"
                />
                <button
                  type="button"
                  onClick={() => {
                    setDsuOps((prev) => [...prev, { id: `op-${Date.now()}`, type: 'union', a: newDsuA, b: newDsuB }]);
                    setDsuStepIdx(999);
                  }}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  + Union(a,b)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDsuOps((prev) => [...prev, { id: `op-${Date.now()}`, type: 'find', x: newDsuA }]);
                    setDsuStepIdx(999);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-white/15 text-white font-semibold cursor-pointer"
                >
                  + Find(a)
                </button>
              </div>
            </div>

            {/* Forest SVG */}
            <div className="rounded-xl bg-[#0a0c12] border border-white/10 overflow-x-auto">
              <svg viewBox="0 0 720 260" className="w-full h-[250px]">
                {curDsu.nodes.map(
                  (n) =>
                    n.parentX !== undefined &&
                    n.parentY !== undefined && (
                      <line
                        key={`de-${n.id}`}
                        x1={n.parentX}
                        y1={n.parentY}
                        x2={n.x}
                        y2={n.y}
                        stroke={n.highlighted ? '#e5484d' : '#475569'}
                        strokeWidth={n.highlighted ? 2.5 : 1.5}
                      />
                    ),
                )}
                {curDsu.nodes.map((n) => (
                  <g key={`dn-${n.id}`}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={17}
                      fill={n.highlighted ? '#e5484d' : n.parent === n.id ? '#1e293b' : '#0f172a'}
                      stroke={n.parent === n.id ? '#ffffff' : n.highlighted ? '#ff8a8a' : '#64748b'}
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
                      {n.id}
                    </text>
                    <text
                      x={n.x}
                      y={n.y + 29}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize={9}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {dsuHeuristic === 'size' ? `sz=${n.size}` : `rk=${n.rank}`}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Playback bar */}
            <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => { setDsuPlaying(false); setDsuStepIdx(0); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipBack className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => { setDsuPlaying(false); setDsuStepIdx((x) => Math.max(0, x - 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepBack className="w-3.5 h-3.5" /></button>
                <button
                  type="button"
                  onClick={() => {
                    if (!dsuPlaying && safeDsuStep >= maxDsuStep) setDsuStepIdx(0);
                    setDsuPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                >
                  {dsuPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {dsuPlaying ? 'Pause' : 'Lecture'}
                </button>
                <button type="button" onClick={() => { setDsuPlaying(false); setDsuStepIdx((x) => Math.min(maxDsuStep, x + 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepForward className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => { setDsuPlaying(false); setDsuStepIdx(maxDsuStep); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipForward className="w-3.5 h-3.5" /></button>
                <span className="font-mono text-white font-bold ml-1">Étape {safeDsuStep}/{maxDsuStep}</span>
              </div>
              <div className="font-mono text-[11px] text-slate-200">
                <span className="px-1.5 py-0.5 rounded bg-[#e5484d]/20 text-[#ff8a8a] font-bold mr-2">{curDsu.action}</span>
                {curDsu.detail}
              </div>
            </div>

            {/* parent[] / rank[] / size[] table */}
            <div className="overflow-auto rounded-lg border border-white/10">
              <table className="w-full text-center font-mono text-[11px]">
                <thead className="bg-slate-900 border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="px-2 py-1 text-left">Tableau</th>
                    {curDsu.parent.map((_, i) => (
                      <th key={i} className="px-2 py-1">[{i}]</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <tr>
                    <td className="px-2 py-1 text-left font-bold text-white">parent[i]</td>
                    {curDsu.parent.map((p, i) => (
                      <td key={i} className={`px-2 py-1 ${p === i ? 'text-[#ff8a8a] font-bold' : 'text-slate-200'}`}>{p}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2 py-1 text-left text-slate-400">rank[i]</td>
                    {curDsu.rank.map((r, i) => <td key={i} className="px-2 py-1 text-slate-300">{r}</td>)}
                  </tr>
                  <tr>
                    <td className="px-2 py-1 text-left text-slate-400">size[i]</td>
                    {curDsu.size.map((s, i) => <td key={i} className="px-2 py-1 text-slate-300">{s}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════ 3. HASH TABLE ══════════════════ */}
      {section === 'hash' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['chaining', 'Chaînage séparé'],
                    ['linear', 'Sondage linéaire (+i)'],
                    ['quadratic', 'Sondage quadratique (+i²)'],
                    ['double_hashing', 'Double hachage (h1 + i·h2)'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHashMode(m)}
                    className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                      hashMode === m
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="text-slate-400">Taille m :</span>
                {[7, 11, 13, 17].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setTableSize(sz)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      tableSize === sz ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={rawHashKeys}
                onChange={(e) => setRawHashKeys(e.target.value)}
                className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
                placeholder="Clés entières (ex: 22, 1, 13, 11, 24, 33)"
              />
              <input
                type="number"
                value={addHashKey}
                onChange={(e) => setAddHashKey(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && addHashKey.trim()) {
                    setRawHashKeys((p) => (p.trim() ? `${p.trim()}, ${addHashKey.trim()}` : addHashKey.trim()));
                    setAddHashKey('');
                  }
                }}
                placeholder="+ Clé"
                className="w-20 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!addHashKey.trim()) return;
                  setRawHashKeys((p) => (p.trim() ? `${p.trim()}, ${addHashKey.trim()}` : addHashKey.trim()));
                  setAddHashKey('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Insérer
              </button>
            </div>

            {/* Load factor & Collision KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400">Facteur de charge α = n/m</div>
                <div className={`text-base font-bold ${hashState.loadFactor > 0.7 ? 'text-[#ff8a8a]' : 'text-white'}`}>
                  {hashState.loadFactor.toFixed(2)} ({hashState.insertedCount}/{hashState.tableSize})
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400">Collisions totales</div>
                <div className="text-base font-bold text-[#ff8a8a]">{hashState.totalCollisions}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400">Sondes moyennes / clé</div>
                <div className="text-base font-bold text-white">{hashState.avgProbes}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400">Fonction primaire</div>
                <div className="text-sm font-bold text-slate-200">h₁(k) = |k| mod {hashState.tableSize}</div>
              </div>
            </div>

            {/* Visual Slots / Buckets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 font-mono text-[11px]">
              {Array.from({ length: hashState.tableSize }, (_, idx) => {
                if (hashMode === 'chaining') {
                  const chain = hashState.chainingBuckets[idx];
                  return (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg border ${
                        chain.length > 1
                          ? 'bg-[#e5484d]/15 border-[#e5484d]/50'
                          : chain.length === 1
                          ? 'bg-slate-900 border-white/20'
                          : 'bg-slate-900/50 border-white/5'
                      }`}
                    >
                      <div className="text-[10px] text-slate-500">Seau [{idx}]</div>
                      <div className="text-white font-bold mt-0.5 break-all">
                        {chain.length > 0 ? chain.join(' → ') : '∅'}
                      </div>
                    </div>
                  );
                }
                const val = hashState.openSlots[idx];
                return (
                  <div
                    key={idx}
                    className={`p-2 rounded-lg border text-center ${
                      val !== null ? 'bg-slate-900 border-[#e5484d]/50 text-white' : 'bg-slate-900/40 border-white/5 text-slate-600'
                    }`}
                  >
                    <div className="text-[10px] text-slate-500">Alvéole [{idx}]</div>
                    <div className="text-sm font-bold mt-0.5">{val !== null ? val : '—'}</div>
                  </div>
                );
              })}
            </div>

            {/* Insertion & Probe Log Table */}
            <div className="overflow-auto max-h-60 rounded-lg border border-white/10">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="bg-slate-900 border-b border-white/10 text-slate-400 sticky top-0">
                  <tr>
                    <th className="px-2 py-1">#</th>
                    <th className="px-2 py-1">Clé k</th>
                    <th className="px-2 py-1">h₁(k)</th>
                    {hashMode === 'double_hashing' && <th className="px-2 py-1">h₂(k)</th>}
                    <th className="px-2 py-1">Séquence sondée</th>
                    <th className="px-2 py-1">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {hashState.logs.map((l) => (
                    <tr key={l.step} className={l.collisions > 0 ? 'bg-[#e5484d]/10' : ''}>
                      <td className="px-2 py-1 text-slate-500">{l.step}</td>
                      <td className="px-2 py-1 text-white font-bold">{l.key}</td>
                      <td className="px-2 py-1 text-slate-300">{l.h1}</td>
                      {hashMode === 'double_hashing' && <td className="px-2 py-1 text-slate-300">{l.h2}</td>}
                      <td className="px-2 py-1 text-[#ff8a8a]">{l.probes.join(' → ')}</td>
                      <td className="px-2 py-1 text-slate-200">{l.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`struct_${section}`}
        defaultTitle={
          section === 'trie'
            ? 'Trie (Arbre Préfixe & Autocomplétion)'
            : section === 'dsu'
            ? 'Union-Find (DSU · Compression de chemin)'
            : `Table de Hachage (${hashMode})`
        }
        defaultSubtitle={
          section === 'trie'
            ? `${trieWords.length} mots · Préfixe "${trieQuery}"`
            : section === 'dsu'
            ? `${dsuCount} éléments · ${dsuOps.length} opérations`
            : `m = ${tableSize} alvéoles · ${hashKeys.length} clés`
        }
        totalSteps={videoTotalSteps}
        outroSummary={(() => {
          if (section === 'trie') {
            const sample = trieState.matches.slice(0, 4).join(', ') || 'Aucun';
            return [
              `Préfixe "${trieQuery || '∅'}" : ${trieState.prefixMatchCount} mot(s) trouvé(s) (${sample})`,
              `Structure : ${trieWords.length} mots stockés en ${trieState.nodeCount} nœuds partagés`,
              'Complexité : Recherche en O(L) indépendante du nombre total de mots',
              'Usage clé : Autocomplétion, correcteurs orthographiques & routage IP',
            ];
          }
          if (section === 'dsu') {
            const lastDsu = dsuSteps[dsuSteps.length - 1];
            return [
              `Composantes finales : ${lastDsu?.components ?? dsuCount} ensemble(s) disjoint(s)`,
              `Compression de chemin : ${lastDsu?.compressedCount ?? 0} pointeur(s) aplati(s) · Heuristique ${dsuHeuristic}`,
              'Complexité amortie : O(α(n)) ≈ O(1) par Union / Find',
              'Usage clé : Algorithme de Kruskal (MST), connexité & réseaux dynamiques',
            ];
          }
          return [
            `Facteur de charge : α = ${hashState.loadFactor.toFixed(2)} (${hashState.insertedCount}/${tableSize} alvéoles occupées)`,
            `Collisions & Sondes : ${hashState.totalCollisions} collision(s) · ${hashState.avgProbes.toFixed(2)} sondes/clé en moy.`,
            'Complexité : Insertion & Recherche O(1) en moyenne',
            'Usage clé : Dictionnaires, caches mémoire, index & bases NoSQL',
          ];
        })()}
        renderFrame={renderDataStructVideo}
      />
    </div>
  );
};

export default DataStructuresTab;

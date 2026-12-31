import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Binary,
  CheckCircle2,
  Cpu,
  Download,
  Film,
  GitFork,
  HardDrive,
  Layers,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildBTreeTrace,
  buildHuffmanTrace,
  buildRedBlackTrace,
  buildSegmentFenwickTrace,
  type CacheOp,
  type CachePolicy,
  DEFAULT_CACHE_OPS,
  runCacheSimulation,
} from '../algorithms/algoAdvancedStructuresEngine';
import { downloadTextFile, serializeSvgElement } from '../algorithms/algoDebugEngine';
import {
  drawAdvancedStructuresVideoFrame,
  playGenericStepChime,
} from '../mediaVideo/algoUniversalVideoRenderers';
import type { BaseVideoExportOptions, VideoPalette } from '../mediaVideo/algoVideoExporter';
import { useAlgoPlaybackShortcuts } from '../code/useAlgoPlaybackShortcuts';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

type AdvMode = 'rb_tree' | 'b_tree' | 'seg_fenwick' | 'cache' | 'huffman';

export const AdvancedStructuresTab: React.FC = () => {
  const [mode, setMode] = useState<AdvMode>('rb_tree');

  // 1 & 2: Red-Black & B-Tree shared numeric sequence
  const [treeInput, setTreeInput] = useState<string>('10, 20, 30, 15, 25, 5, 1, 40, 50, 35, 45, 60');

  // 3: Segment Tree & Fenwick BIT
  const [segInput, setSegInput] = useState<string>('3, 7, 2, 9, 5, 1, 8, 4');
  const [queryL, setQueryL] = useState<number>(1);
  const [queryR, setQueryR] = useState<number>(5);
  const [updIdx, setUpdIdx] = useState<number>(2);
  const [updVal, setUpdVal] = useState<number>(12);

  // 4: Cache LRU / LFU
  const [cachePolicy, setCachePolicy] = useState<CachePolicy>('lru');
  const [cacheCap, setCacheCap] = useState<number>(3);
  const [cacheOps, setCacheOps] = useState<CacheOp[]>(DEFAULT_CACHE_OPS);
  const [newOpKey, setNewOpKey] = useState<string>('F');
  const [newOpVal, setNewOpVal] = useState<number>(60);

  // 5: Huffman Coding
  const [huffText, setHuffText] = useState<string>('CRYPTINEL ALGORITHMES HUFFMAN');

  // Playback, Live Audio & Video
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(650);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const treeVals = useMemo(() => {
    const nums = treeInput
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .slice(0, 20);
    return nums.length > 0 ? nums : [10, 20, 30];
  }, [treeInput]);

  const segVals = useMemo(() => {
    const nums = segInput
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .slice(0, 8);
    return nums.length >= 2 ? nums : [3, 7, 2, 9, 5, 1, 8, 4];
  }, [segInput]);

  const rbSteps = useMemo(() => buildRedBlackTrace(treeVals), [treeVals]);
  const bSteps = useMemo(() => buildBTreeTrace(treeVals, 2), [treeVals]);
  const segSteps = useMemo(
    () => buildSegmentFenwickTrace(segVals, queryL, queryR, updIdx, updVal),
    [segVals, queryL, queryR, updIdx, updVal],
  );
  const cacheSteps = useMemo(
    () => runCacheSimulation(cachePolicy, cacheCap, cacheOps),
    [cachePolicy, cacheCap, cacheOps],
  );
  const huffRes = useMemo(() => buildHuffmanTrace(huffText), [huffText]);

  const totalSteps =
    mode === 'rb_tree'
      ? rbSteps.length
      : mode === 'b_tree'
      ? bSteps.length
      : mode === 'seg_fenwick'
      ? segSteps.length
      : mode === 'cache'
      ? cacheSteps.length
      : huffRes.steps.length;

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

  const renderVideo = useCallback(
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
      if (mode === 'rb_tree') {
        const st = rbSteps[Math.min(rbSteps.length - 1, Math.max(0, idx))];
        if (st) drawAdvancedStructuresVideoFrame(ctx, width, height, palette, { kind: 'rb_tree', step: st, stepIdx: idx, totalSteps: rbSteps.length, subProgress, options });
      } else if (mode === 'b_tree') {
        const st = bSteps[Math.min(bSteps.length - 1, Math.max(0, idx))];
        if (st) drawAdvancedStructuresVideoFrame(ctx, width, height, palette, { kind: 'b_tree', step: st, stepIdx: idx, totalSteps: bSteps.length, subProgress, options });
      } else if (mode === 'seg_fenwick') {
        const st = segSteps[Math.min(segSteps.length - 1, Math.max(0, idx))];
        if (st) drawAdvancedStructuresVideoFrame(ctx, width, height, palette, { kind: 'seg_fenwick', step: st, stepIdx: idx, totalSteps: segSteps.length, subProgress, options });
      } else if (mode === 'cache') {
        const st = cacheSteps[Math.min(cacheSteps.length - 1, Math.max(0, idx))];
        if (st) drawAdvancedStructuresVideoFrame(ctx, width, height, palette, { kind: 'cache', policy: cachePolicy, capacity: cacheCap, step: st, stepIdx: idx, totalSteps: cacheSteps.length, subProgress, options });
      } else {
        drawAdvancedStructuresVideoFrame(ctx, width, height, palette, { kind: 'huffman', result: huffRes, stepIdx: idx, totalSteps: huffRes.steps.length, subProgress, options });
      }
    },
    [mode, rbSteps, bSteps, segSteps, cacheSteps, cachePolicy, cacheCap, huffRes],
  );

  const curRb = rbSteps[Math.min(safeStep, Math.max(0, rbSteps.length - 1))];
  const curB = bSteps[Math.min(safeStep, Math.max(0, bSteps.length - 1))];
  const curSeg = segSteps[Math.min(safeStep, Math.max(0, segSteps.length - 1))];
  const curCache = cacheSteps[Math.min(safeStep, Math.max(0, cacheSteps.length - 1))];
  const curHuff = huffRes.steps[Math.min(safeStep, Math.max(0, huffRes.steps.length - 1))];

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Mode Switcher */}
      <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white">
              Structures Avancées &amp; Compression — Rouge-Noir, B-Tree, Segment/Fenwick, Cache LRU/LFU &amp; Huffman
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['rb_tree', 'Arbre Rouge-Noir', GitFork],
                ['b_tree', 'B-Tree (Index SQL)', Layers],
                ['seg_fenwick', 'Segment & Fenwick', Cpu],
                ['cache', 'Cache LRU / LFU', HardDrive],
                ['huffman', 'Codage Huffman', Binary],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setPlaying(false);
                  setStepIdx(0);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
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
              onClick={() => {
                if (!svgRef.current) return;
                downloadTextFile(`cryptinel_${mode}.svg`, serializeSvgElement(svgRef.current, `Cryptinel ${mode}`), 'image/svg+xml;charset=utf-8');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold cursor-pointer"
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
            >
              <Film className="w-3.5 h-3.5" />
              Studio Vidéo
            </button>
          </div>
        </div>

        {/* Playback + Live Audio + Keyboard Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-white/10">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => { setPlaying(false); setStepIdx(0); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipBack className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => { setPlaying(false); setStepIdx((s) => Math.max(0, s - 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepBack className="w-3.5 h-3.5" /></button>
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
            <button type="button" onClick={() => { setPlaying(false); setStepIdx((s) => Math.min(maxStep, s + 1)); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><StepForward className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => { setPlaying(false); setStepIdx(maxStep); }} className="p-1.5 rounded bg-slate-950 border border-white/10 text-slate-300 cursor-pointer"><SkipForward className="w-3.5 h-3.5" /></button>
            <span className="font-mono text-white font-bold ml-1.5">Étape {safeStep + 1}/{totalSteps}</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold cursor-pointer ${
                soundEnabled ? 'bg-[#e5484d]/25 border-[#e5484d] text-[#ff8a8a]' : 'bg-slate-950 border-white/10 text-slate-400'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Son {soundEnabled ? 'ON' : 'OFF'}
            </button>
            <label className="text-slate-400">Vitesse</label>
            <input type="range" min={180} max={1400} step={40} value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} className="w-24 accent-[#e5484d]" />
          </div>
        </div>
      </div>

      {/* ═══════════════ 1. RED-BLACK TREE ═══════════════ */}
      {mode === 'rb_tree' && curRb && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={treeInput}
              onChange={(e) => { setTreeInput(e.target.value); setStepIdx(0); setPlaying(false); }}
              className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
            />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 font-mono text-blue-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Hauteur noire = {curRb.blackHeight} · Invariants RB : {curRb.invariantsOk ? 'OK ✓' : 'VIOLATION'}
            </span>
          </div>
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2 overflow-x-auto">
            <svg ref={svgRef} viewBox="0 0 740 350" className="w-full h-[340px]">
              {curRb.nodes.map((n) =>
                n.parentX !== undefined && n.parentY !== undefined ? (
                  <line key={`e-${n.val}`} x1={n.parentX} y1={n.parentY} x2={n.x} y2={n.y} stroke="#475569" strokeWidth="2.2" />
                ) : null,
              )}
              {curRb.nodes.map((n) => {
                const hi = curRb.highlightVals.includes(n.val);
                return (
                  <g key={n.val}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={20}
                      fill={n.color === 'R' ? '#e5484d' : '#0f172a'}
                      stroke={hi ? '#ffffff' : n.color === 'R' ? '#ff8a8a' : '#64748b'}
                      strokeWidth={hi ? 3.5 : 2}
                    />
                    <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700" fontFamily="monospace">
                      {n.val}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200">
            <span className="text-[#ff8a8a] font-bold mr-2">{curRb.action}</span>
            {curRb.detail}
          </div>
        </div>
      )}

      {/* ═══════════════ 2. B-TREE (SQL INDEX) ═══════════════ */}
      {mode === 'b_tree' && curB && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={treeInput}
              onChange={(e) => { setTreeInput(e.target.value); setStepIdx(0); setPlaying(false); }}
              className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
            />
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/10 font-mono text-blue-300">
              Ordre t=2 (max 3 clés/nœud) · Hauteur {curB.height} · {curB.splitCount} éclatement(s)
            </span>
          </div>
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2 overflow-x-auto">
            <svg ref={svgRef} viewBox="0 0 760 320" className="w-full h-[310px]">
              {curB.nodes.map((n) =>
                n.parentX !== undefined && n.parentY !== undefined ? (
                  <line key={`be-${n.id}`} x1={n.parentX} y1={n.parentY + 15} x2={n.x} y2={n.y - 15} stroke="#475569" strokeWidth="2" />
                ) : null,
              )}
              {curB.nodes.map((n) => (
                <g key={n.id}>
                  <rect
                    x={n.x - n.width / 2}
                    y={n.y - 16}
                    width={n.width}
                    height={32}
                    rx={7}
                    fill={n.highlighted ? '#e5484d' : '#1e293b'}
                    stroke={n.highlighted ? '#ffffff' : '#60a5fa'}
                    strokeWidth={2}
                  />
                  <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="monospace">
                    {n.keys.join(' | ')}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] text-slate-200">
            <span className="text-[#ff8a8a] font-bold mr-2">{curB.action}</span>
            {curB.detail}
          </div>
        </div>
      )}

      {/* ═══════════════ 3. SEGMENT TREE & FENWICK BIT ═══════════════ */}
      {mode === 'seg_fenwick' && curSeg && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <input
              type="text"
              value={segInput}
              onChange={(e) => { setSegInput(e.target.value); setStepIdx(0); }}
              className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white"
            />
            <span className="text-slate-400">Query [</span>
            <input type="number" min={0} max={segVals.length - 1} value={queryL} onChange={(e) => setQueryL(Number(e.target.value))} className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
            <span className="text-slate-400">..</span>
            <input type="number" min={0} max={segVals.length - 1} value={queryR} onChange={(e) => setQueryR(Number(e.target.value))} className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
            <span className="text-slate-400">] · Update idx</span>
            <input type="number" min={0} max={segVals.length - 1} value={updIdx} onChange={(e) => setUpdIdx(Number(e.target.value))} className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
            <span className="text-slate-400">←</span>
            <input type="number" value={updVal} onChange={(e) => setUpdVal(Number(e.target.value))} className="w-14 px-1.5 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
          </div>

          <div className="rounded-xl bg-slate-900 border border-white/10 p-2 overflow-x-auto">
            <svg ref={svgRef} viewBox="0 0 760 280" className="w-full h-[270px]">
              {curSeg.segNodes.map((n) =>
                n.parentX !== undefined && n.parentY !== undefined ? (
                  <line key={`se-${n.idx}`} x1={n.parentX} y1={n.parentY} x2={n.x} y2={n.y} stroke="#475569" strokeWidth="2" />
                ) : null,
              )}
              {curSeg.segNodes.map((n) => (
                <g key={n.idx}>
                  <rect
                    x={n.x - 28}
                    y={n.y - 16}
                    width={56}
                    height={32}
                    rx={7}
                    fill={n.state === 'covered' ? '#e5484d' : n.state === 'partial' ? '#1d4ed8' : '#0f172a'}
                    stroke={n.state === 'covered' ? '#ffffff' : n.state === 'partial' ? '#93c5fd' : '#334155'}
                    strokeWidth={2}
                  />
                  <text x={n.x} y={n.y - 1} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="800" fontFamily="monospace">
                    {n.val}
                  </text>
                  <text x={n.x} y={n.y + 11} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">
                    [{n.lo}..{n.hi}]
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Fenwick Tree BIT[1..n] array */}
          <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-2 font-mono">
            <div className="text-[11px] text-blue-300 font-bold">
              Fenwick Tree (BIT 1-indexé · sauts i ± (i &amp; -i)) :
            </div>
            <div className="flex flex-wrap gap-1.5">
              {curSeg.fenwickBits.slice(1).map((val, idx) => {
                const bitIdx = idx + 1;
                const active = curSeg.fenwickHighlight.includes(bitIdx);
                return (
                  <div
                    key={bitIdx}
                    className={`px-3 py-1.5 rounded-lg border text-center ${
                      active ? 'bg-[#e5484d] border-white text-white font-bold' : 'bg-slate-950 border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="text-[12px]">{val}</div>
                    <div className="text-[9.5px] opacity-80">BIT[{bitIdx}]</div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-200">
              <strong className="text-[#ff8a8a] mr-2">{curSeg.action}</strong>
              {curSeg.detail}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ 4. CACHE LRU / LFU ═══════════════ */}
      {mode === 'cache' && curCache && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <div className="flex items-center gap-1.5">
              {(['lru', 'lfu'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => { setCachePolicy(p); setStepIdx(0); }}
                  className={`px-3 py-1 rounded-lg border font-bold cursor-pointer ${
                    cachePolicy === p ? 'bg-[#e5484d] border-[#e5484d] text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {p.toUpperCase()}
                </button>
              ))}
              <span className="text-slate-400 ml-2">Capacité :</span>
              {[2, 3, 4, 5].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setCacheCap(c); setStepIdx(0); }}
                  className={`px-2 py-1 rounded border cursor-pointer ${
                    cacheCap === c ? 'bg-blue-600 border-blue-500 text-white font-bold' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <input value={newOpKey} onChange={(e) => setNewOpKey(e.target.value.toUpperCase().slice(0, 3))} className="w-12 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
              <input type="number" value={newOpVal} onChange={(e) => setNewOpVal(Number(e.target.value))} className="w-16 px-2 py-1 rounded bg-slate-900 border border-white/15 text-white text-center" />
              <button
                type="button"
                onClick={() => { setCacheOps((prev) => [...prev, { type: 'put', key: newOpKey || 'X', value: newOpVal }]); setStepIdx(cacheSteps.length); }}
                className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold cursor-pointer"
              >
                + PUT
              </button>
              <button
                type="button"
                onClick={() => { setCacheOps((prev) => [...prev, { type: 'get', key: newOpKey || 'A' }]); setStepIdx(cacheSteps.length); }}
                className="px-2.5 py-1 rounded bg-slate-900 border border-white/15 text-slate-200 font-bold cursor-pointer"
              >
                + GET
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 p-4 rounded-xl bg-slate-900 border border-white/10">
            {Array.from({ length: cacheCap }, (_, i) => {
              const entry = curCache.entries[i];
              const isAct = entry && entry.key === curCache.activeKey;
              return (
                <div
                  key={i}
                  className={`p-3 rounded-xl border text-center font-mono ${
                    isAct
                      ? 'bg-[#e5484d]/20 border-[#e5484d] text-white'
                      : entry
                      ? 'bg-slate-950 border-blue-500/40 text-white'
                      : 'bg-slate-950/60 border-white/10 text-slate-500'
                  }`}
                >
                  <div className="text-[10px] text-slate-400">
                    {i === 0 ? 'TÊTE (MRU / TOP)' : i === cacheCap - 1 ? 'VICTIME ÉVICTION' : `Slot #${i + 1}`}
                  </div>
                  {entry ? (
                    <>
                      <div className="text-xl font-bold mt-1">{entry.key}</div>
                      <div className="text-[11px] text-blue-300">val = {entry.value}</div>
                      <div className="text-[10px] text-slate-400">fréq: {entry.freq} · t={entry.recency}</div>
                    </>
                  ) : (
                    <div className="text-sm py-4">∅ libre</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[#ff8a8a] font-bold mr-2">{curCache.action}</span>
              <span className="text-slate-200">{curCache.detail}</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-blue-300 font-bold">
              Hits: {curCache.hits} · Miss: {curCache.misses} · Taux: {curCache.hitRatePct}%
            </span>
          </div>
        </div>
      )}

      {/* ═══════════════ 5. HUFFMAN CODING ═══════════════ */}
      {mode === 'huffman' && curHuff && (
        <div className="p-4 rounded-xl bg-slate-950 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={huffText}
              onChange={(e) => { setHuffText(e.target.value); setStepIdx(0); setPlaying(false); }}
              className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 font-mono text-white"
              placeholder="Texte à compresser par Huffman..."
            />
            <span className="px-2.5 py-1 rounded-lg bg-[#e5484d]/20 border border-[#e5484d]/50 font-mono text-[#ff8a8a] font-bold">
              {huffRes.compressedBits} bits vs {huffRes.originalBits} bits ASCII (−{huffRes.savingsPct}%)
            </span>
          </div>

          <div className="rounded-xl bg-slate-900 border border-white/10 p-2 overflow-x-auto">
            <svg ref={svgRef} viewBox="0 0 760 340" className="w-full h-[330px]">
              {curHuff.nodes.map((n) =>
                n.parentX !== undefined && n.parentY !== undefined ? (
                  <g key={`he-${n.id}`}>
                    <line
                      x1={n.parentX}
                      y1={n.parentY}
                      x2={n.x}
                      y2={n.y}
                      stroke={n.highlighted ? '#e5484d' : '#475569'}
                      strokeWidth={n.highlighted ? 3 : 1.8}
                    />
                    {n.edgeBit && (
                      <text
                        x={(n.parentX + n.x) / 2}
                        y={(n.parentY + n.y) / 2 - 4}
                        textAnchor="middle"
                        fill="#ff8a8a"
                        fontSize="11"
                        fontWeight="800"
                        fontFamily="monospace"
                      >
                        {n.edgeBit}
                      </text>
                    )}
                  </g>
                ) : null,
              )}
              {curHuff.nodes.map((n) => (
                <g key={n.id}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={18}
                    fill={n.highlighted ? '#e5484d' : n.isLeaf ? '#1e3a5f' : '#1e293b'}
                    stroke={n.highlighted ? '#ffffff' : n.isLeaf ? '#60a5fa' : '#475569'}
                    strokeWidth={2}
                  />
                  <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                    {n.isLeaf ? `${n.label}:${n.freq}` : n.freq}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1.5">
              <div className="text-blue-300 font-bold">Table des codes binaires sans préfixe :</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(huffRes.codes).map(([ch, bits]) => (
                  <span key={ch} className="px-2 py-0.5 rounded bg-slate-950 border border-white/10 text-slate-200">
                    <strong className="text-white">{ch === ' ' ? '␣' : ch}</strong> →{' '}
                    <span className="text-[#ff8a8a]">{bits}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-white/10 space-y-1">
              <div className="text-blue-300 font-bold">Flux binaire compressé ({huffRes.compressedBits} bits) :</div>
              <div className="text-slate-300 break-all max-h-20 overflow-y-auto">{huffRes.encodedBits}</div>
            </div>
          </div>
        </div>
      )}

      <UniversalVideoExportModal
        open={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        filePrefix={`adv_${mode}`}
        defaultTitle={
          mode === 'rb_tree'
            ? 'Arbre Rouge-Noir (Red-Black Tree)'
            : mode === 'b_tree'
            ? 'B-Tree (Index Bases de Données SQL)'
            : mode === 'seg_fenwick'
            ? 'Segment Tree & Fenwick Tree (BIT)'
            : mode === 'cache'
            ? `Cache ${cachePolicy.toUpperCase()} (Capacité ${cacheCap})`
            : 'Compression Visuelle — Codage de Huffman'
        }
        defaultSubtitle={
          mode === 'huffman'
            ? `${huffRes.compressedBits} bits vs ${huffRes.originalBits} bits (−${huffRes.savingsPct}%)`
            : mode === 'cache'
            ? `${cacheOps.length} opérations · Politique ${cachePolicy.toUpperCase()}`
            : `Structure avancée O(log n) · Animation pas à pas`
        }
        totalSteps={totalSteps}
        outroSummary={(() => {
          if (mode === 'rb_tree') {
            const lastRb = rbSteps[rbSteps.length - 1];
            return [
              `Invariants Rouge-Noir : ${lastRb?.invariantsOk ? '100% respectés ✓' : 'Recoloration requise'} · Hauteur noire = ${lastRb?.blackHeight ?? 0}`,
              `Taille finale : ${lastRb?.nodes.length ?? 0} clés équilibrées automatiquement`,
              'Complexité : Recherche, Insertion & Suppression garanties en O(log n)',
              'Usage clé : std::map (C++), TreeMap (Java) & ordonnanceur Linux CFS',
            ];
          }
          if (mode === 'b_tree') {
            const lastB = bSteps[bSteps.length - 1];
            return [
              `Structure SQL : Hauteur ${lastB?.height ?? 1} · ${lastB?.splitCount ?? 0} éclatement(s) de page`,
              `Nœuds actifs : ${lastB?.nodes.length ?? 0} pages multi-clés équilibrées`,
              'Complexité : Accès disque minimisés en O(log_t n)',
              'Usage clé : Index PostgreSQL, MySQL InnoDB, SQLite & systèmes de fichiers',
            ];
          }
          if (mode === 'seg_fenwick') {
            const lastSeg = segSteps[segSteps.length - 1];
            const totalSum = lastSeg?.array.reduce((a, b) => a + b, 0) ?? 0;
            return [
              `Somme d’intervalle [${queryL}..${queryR}] : ${lastSeg?.queryResult ?? totalSum} (total global = ${totalSum})`,
              `Mise à jour dynamique : arr[${updIdx}] → ${updVal} propagé en O(log n)`,
              'Complexité : Requêtes d’intervalle & mises à jour en O(log n)',
              'Usage clé : Analytics temps réel, carnets d’ordres boursiers & jeux',
            ];
          }
          if (mode === 'cache') {
            const lastC = cacheSteps[cacheSteps.length - 1];
            return [
              `Taux de succès (Hit Rate) : ${lastC?.hitRatePct ?? 0}% (${lastC?.hits ?? 0} Hits · ${lastC?.misses ?? 0} Miss)`,
              `Politique ${cachePolicy.toUpperCase()} : Capacité ${cacheCap} · État final [${lastC?.entries.map((e) => e.key).join(', ') ?? ''}]`,
              'Complexité : Accès & éviction en O(1) (HashMap + Liste doublement chaînée)',
              'Usage clé : Caches CPU, Redis, CDN web & navigateurs',
            ];
          }
          return [
            `Gain de compression : −${huffRes.savingsPct}% (${huffRes.compressedBits} bits vs ${huffRes.originalBits} bits ASCII)`,
            `Alphabet encodé : ${Object.keys(huffRes.codes).length} symboles uniques en codes sans préfixe`,
            'Propriété : Codage préfixe optimal minimisant la longueur moyenne',
            'Usage clé : Formats ZIP, GZIP, PNG, JPEG & MP3',
          ];
        })()}
        renderFrame={renderVideo}
      />
    </div>
  );
};

export default AdvancedStructuresTab;

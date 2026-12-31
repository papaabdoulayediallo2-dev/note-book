import React, { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Swords, X } from 'lucide-react';
import {
  BATTLE_GRID_CHOICES,
  BATTLE_SORT_CHOICES,
  type BattleKind,
  type BattleSortId,
  buildBattleTrace,
  drawBattleVideoFrame,
} from '../mediaVideo/algoBattleVideoEngine';
import type { ExtGridAlgoId } from '../algorithms/algoGridAdvancedEngine';
import {
  getActiveNotesThemeCssVars,
  type BaseVideoExportOptions,
  type VideoPalette,
} from '../mediaVideo/algoVideoExporter';
import '../algoThemeAdapt.css';
import { UniversalVideoExportModal } from './UniversalVideoExportModal';

interface BattleVideoExportModalProps {
  open: boolean;
  onClose: () => void;
}

export const BattleVideoExportModal: React.FC<BattleVideoExportModalProps> = ({ open, onClose }) => {
  const [kind, setKind] = useState<BattleKind>('sort');
  const [sortA, setSortA] = useState<BattleSortId>('quicksort');
  const [sortB, setSortB] = useState<BattleSortId>('bubble');
  const [gridA, setGridA] = useState<ExtGridAlgoId>('astar');
  const [gridB, setGridB] = useState<ExtGridAlgoId>('dijkstra');
  const [studioOpen, setStudioOpen] = useState<boolean>(false);

  const bundle = useMemo(
    () => buildBattleTrace({ kind, sortA, sortB, gridA, gridB }),
    [kind, sortA, sortB, gridA, gridB],
  );

  const renderBattle = useCallback(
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
      drawBattleVideoFrame(ctx, width, height, palette, bundle, idx, subProgress, finaleRatio, options);
    },
    [bundle],
  );

  if (!open) return null;

  if (studioOpen) {
    return (
      <UniversalVideoExportModal
        open={true}
        onClose={() => {
          setStudioOpen(false);
          onClose();
        }}
        filePrefix={`battle_${kind}`}
        defaultTitle={`${bundle.leftName} VS ${bundle.rightName}`}
        defaultSubtitle={bundle.winnerBanner}
        totalSteps={bundle.totalSteps}
        outroSummary={bundle.summaryLines}
        renderFrame={renderBattle}
      />
    );
  }

  const { isLight: modalIsLight, cssVars: modalCssVars } = getActiveNotesThemeCssVars();

  const chooser = (
    <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div
        data-algo-studio-root="1"
        data-algo-light={modalIsLight ? '1' : '0'}
        style={modalCssVars as React.CSSProperties}
        className="w-full max-w-2xl rounded-2xl bg-slate-950 border border-white/15 shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-5 py-3.5 bg-slate-900 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#e5484d]" />
            <span className="font-bold text-white text-sm">
              Vidéo Battle 1v1 en Écran Partagé (Split-Screen)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
            {(
              [
                ['sort', 'Tri vs Tri (Barres)'],
                ['grid', 'Grille 2D (A* vs Dijkstra)'],
                ['tree', 'Arbres (BST vs AVL)'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`p-2.5 rounded-lg border font-bold cursor-pointer ${
                  kind === k
                    ? 'bg-[#e5484d]/20 border-[#e5484d] text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {kind === 'sort' && (
            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="space-y-1">
                <label className="text-slate-400">Algorithme A (Haut / Gauche)</label>
                <select
                  value={sortA}
                  onChange={(e) => setSortA(e.target.value as BattleSortId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-white/15 text-white"
                >
                  {BATTLE_SORT_CHOICES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-400">Algorithme B (Bas / Droite)</label>
                <select
                  value={sortB}
                  onChange={(e) => setSortB(e.target.value as BattleSortId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-white/15 text-white"
                >
                  {BATTLE_SORT_CHOICES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {kind === 'grid' && (
            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="space-y-1">
                <label className="text-slate-400">Pathfinding A</label>
                <select
                  value={gridA}
                  onChange={(e) => setGridA(e.target.value as ExtGridAlgoId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-white/15 text-white"
                >
                  {BATTLE_GRID_CHOICES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-slate-400">Pathfinding B</label>
                <select
                  value={gridB}
                  onChange={(e) => setGridB(e.target.value as ExtGridAlgoId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-white/15 text-white"
                >
                  {BATTLE_GRID_CHOICES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-900 border border-white/10 font-mono space-y-1 text-[11px]">
            <div className="text-[#ff8a8a] font-bold">{bundle.winnerBanner}</div>
            {bundle.summaryLines.map((ln, idx) => (
              <div key={idx} className="text-slate-300">
                • {ln}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-slate-300 cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white font-bold cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              Ouvrir le Studio Vidéo (4K · 120 FPS · FFmpeg / Master MP4)
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(chooser, document.body) : chooser;
};

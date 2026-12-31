import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Columns2,
  Compass,
  Cpu,
  Database,
  FilePlus2,
  GitBranch,
  GitFork,
  Grid3X3,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Network,
  Shapes,
  Swords,
  X,
} from 'lucide-react';
import type { NotesThemePreset } from '../../notes-studio/utils/tagIconsCatalog';
import { getLiveAlgoSnapshot } from '../algoLiveSnapshotStore';
import { syncVideoThemeWithNotesPreset } from '../mediaVideo/algoVideoExporter';
import { BattleVideoExportModal } from '../components/BattleVideoExportModal';
import '../algoThemeAdapt.css';

// Lazy-loaded sub-tabs for fast initial boot & Vite 8 code-splitting
const GraphStudioTab = lazy(() => import('../components/GraphStudioTab'));
const GridPathfindingTab = lazy(() => import('../components/GridPathfindingTab'));
const SortingStudioTab = lazy(() => import('../components/SortingStudioTab'));
const TreesHeapTab = lazy(() => import('../components/TreesHeapTab'));
const DataStructuresTab = lazy(() => import('../components/DataStructuresTab'));
const AlgoCompareQuizTab = lazy(() => import('../components/AlgoCompareQuizTab'));
const StringsDpGeomTab = lazy(() => import('../components/StringsDpGeomTab'));
const PlanningGeomTab = lazy(() => import('../components/PlanningGeomTab'));
const AdvancedStructuresTab = lazy(() => import('../components/AdvancedStructuresTab'));
const SystemDesignStudioTab = lazy(() => import('../components/SystemDesignStudioTab'));

type AlgoSubTab =
  | 'graphs'
  | 'grid2d'
  | 'sorting'
  | 'trees'
  | 'structures'
  | 'compare_quiz'
  | 'strings_dp_geom'
  | 'planning_geom'
  | 'advanced_structs'
  | 'system_design';

const SESSION_TAB_KEY = 'notebook.algoStudio.tab.v5';

const TAB_SUMMARIES: Record<AlgoSubTab, { title: string; summary: string }> = {
  graphs: {
    title: 'Graphes & Parcours (BFS / DFS / Dijkstra / A* / Flux / PageRank)',
    summary: 'Analyse de graphe interactif : plus court chemin, arbre couvrant minimal, composantes et centralité.',
  },
  grid2d: {
    title: 'Pathfinding sur Grille 2D (A*, Bi-A*, Dijkstra, JPS)',
    summary: 'Exploration heuristique sur grille avec obstacles et reconstruction du chemin optimal.',
  },
  sorting: {
    title: 'Algorithmes de Tri & Complexités',
    summary: 'Comparaison visuelle des tris (QuickSort, MergeSort, HeapSort, TimSort, RadixSort, ShellSort).',
  },
  trees: {
    title: 'Arbres Binaires de Recherche (BST / AVL) & Tas Binaire',
    summary: 'Insertions, rotations AVL LL/RR/LR/RL et maintien de l’invariant de tas.',
  },
  structures: {
    title: 'Structures : Trie, Union-Find (DSU) & Tables de Hachage',
    summary: 'Recherche par préfixe, compression de chemin et gestion de collisions.',
  },
  compare_quiz: {
    title: 'Comparateur T(n), Courbes O(n) & Quiz Algorithmique',
    summary: 'Évaluation comparative temps/mémoire et validation des ordres de grandeur.',
  },
  strings_dp_geom: {
    title: 'Chaînes (KMP/Rabin-Karp), Programmation Dynamique & Enveloppe Convexe',
    summary: 'Sous-séquence commune (LCS), sac à dos 0/1 et algorithme de Graham / Andrew.',
  },
  planning_geom: {
    title: 'IA, Planification & Diagrammes de Voronoï',
    summary: 'Prise de décision, triangulation de Delaunay et partition spatiale de Voronoï.',
  },
  advanced_structs: {
    title: 'Structures Avancées : Rouge-Noir, B-Tree, Cache LRU & Compression Huffman',
    summary: 'Équilibrage RB-Tree/B-Tree, politique d’éviction O(1) et codage optimal sans perte.',
  },
  system_design: {
    title: 'Architecture Logicielle, Réseau & Systèmes Distribués',
    summary: 'Load balancer, cache Redis, CDN, files de messages et topologie microservices.',
  },
};

function isHexLightColor(hex: string | undefined): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (!Number.isFinite(r + g + b)) return false;
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.55;
}

const TabLoader: React.FC = () => (
  <div className="p-8 rounded-xl bg-slate-950 border border-white/10 flex items-center justify-center gap-2 text-xs font-mono text-slate-400">
    <Loader2 className="w-4 h-4 animate-spin text-[#e5484d]" />
    <span>Chargement du module algorithmique…</span>
  </div>
);

function extractInteractiveSvgMarkup(root: HTMLElement | null): string | undefined {
  if (!root) return undefined;
  const svgs = Array.from(root.querySelectorAll('svg'));
  const bigSvg = svgs
    .filter((s) => {
      const rect = s.getBoundingClientRect();
      return rect.width >= 160 && rect.height >= 90;
    })
    .sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return rb.width * rb.height - ra.width * ra.height;
    })[0];
  if (!bigSvg) return undefined;
  const rect = bigSvg.getBoundingClientRect();
  const clone = bigSvg.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute('viewBox')) {
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(140, Math.round(rect.height));
    clone.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  clone.removeAttribute('width');
  clone.removeAttribute('height');
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const xml = new XMLSerializer().serializeToString(clone);
  return xml.length <= 180_000 ? xml : undefined;
}

function extractInteractiveTableData(
  root: HTMLElement | null,
): { headers: string[]; rows: string[][] } | undefined {
  if (!root) return undefined;
  const tables = Array.from(root.querySelectorAll('table'));
  const best = tables.find((t) => t.querySelectorAll('tbody tr').length >= 1);
  if (!best) return undefined;
  const headers = Array.from(best.querySelectorAll('thead th')).map((th) =>
    (th.textContent || '').trim(),
  );
  const rows = Array.from(best.querySelectorAll('tbody tr'))
    .slice(0, 40)
    .map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim()),
    )
    .filter((r) => r.length > 0);
  if (rows.length === 0) return undefined;
  return { headers, rows };
}

function extractVisibleAlgoCodeSnippet(root: HTMLElement | null): string | null {
  if (!root) return null;
  const pres = Array.from(root.querySelectorAll('pre'))
    .map((p) => p.textContent?.trim() || '')
    .filter((t) => t.length >= 30 && t.length <= 8000);
  if (pres.length > 0) return pres[0];
  const tas = Array.from(root.querySelectorAll('textarea'))
    .map((t) => t.value.trim())
    .filter((t) => t.length >= 20 && t.length <= 8000);
  if (tas.length > 0) return tas[0];
  return null;
}

interface AlgoStudioViewProps {
  theme?: NotesThemePreset;
  onClose?: () => void;
  onInsertedToNote?: () => void;
}

export const AlgoStudioView: React.FC<AlgoStudioViewProps> = ({
  theme,
  onClose,
  onInsertedToNote,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<AlgoSubTab>(() => {
    try {
      const s = window.sessionStorage.getItem(SESSION_TAB_KEY);
      if (
        s === 'graphs' ||
        s === 'grid2d' ||
        s === 'sorting' ||
        s === 'trees' ||
        s === 'structures' ||
        s === 'compare_quiz' ||
        s === 'strings_dp_geom' ||
        s === 'planning_geom' ||
        s === 'advanced_structs' ||
        s === 'system_design'
      ) {
        return s;
      }
    } catch {}
    return 'graphs';
  });

  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [battleModalOpen, setBattleModalOpen] = useState<boolean>(false);
  const [insertedFeedback, setInsertedFeedback] = useState(false);

  const isLightTheme = isHexLightColor(theme?.editorBg ?? theme?.appBg);

  syncVideoThemeWithNotesPreset(theme);
  useEffect(() => {
    syncVideoThemeWithNotesPreset(theme);
  }, [theme]);

  const cssVars = {
    '--algo-bg': theme?.appBg ?? '#0b101b',
    '--algo-card': theme?.cardBg ?? '#0f172a',
    '--algo-sidebar': theme?.sidebarBg ?? '#1e293b',
    '--algo-border': theme?.border ?? 'rgba(255,255,255,0.1)',
    '--algo-text': theme?.text ?? '#cbd5e1',
    '--algo-heading': theme?.heading ?? '#f8fafc',
    '--algo-muted': theme?.muted ?? '#94a3b8',
    '--algo-accent': theme?.accent ?? '#e5484d',
    '--algo-accent-soft': theme?.accentSoft ?? 'rgba(229,72,77,0.15)',
    '--algo-code-bg': theme?.codeBg ?? '#020617',
  } as React.CSSProperties;

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_TAB_KEY, tab);
    } catch {}
  }, [tab]);

  useEffect(() => {
    const order: AlgoSubTab[] = [
      'graphs',
      'grid2d',
      'sorting',
      'trees',
      'structures',
      'compare_quiz',
      'strings_dp_geom',
      'planning_geom',
      'advanced_structs',
      'system_design',
    ];
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.shiftKey && ((e.key >= '1' && e.key <= '9') || e.key === '0')) {
        const idx = e.key === '0' ? 9 : Number(e.key) - 1;
        if (order[idx]) {
          e.preventDefault();
          setTab(order[idx]);
        }
      } else if (e.key === 'Escape' && presentationMode) {
        setPresentationMode(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentationMode]);

  const togglePresentation = () => {
    setPresentationMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      return next;
    });
  };

  const handleCaptureToNote = async (closeAfter: boolean) => {
    const meta = TAB_SUMMARIES[tab];
    const livePayload = getLiveAlgoSnapshot(tab);
    const codeSnippet = extractVisibleAlgoCodeSnippet(rootRef.current);

    let blockJson: string;
    if (livePayload) {
      blockJson = JSON.stringify(livePayload);
    } else {
      const svgMarkup = extractInteractiveSvgMarkup(rootRef.current);
      const table = extractInteractiveTableData(rootRef.current);
      blockJson = JSON.stringify({
        kind: 'diagram',
        title: meta.title,
        summary: meta.summary,
        svgMarkup,
        table,
        code: codeSnippet ?? undefined,
      });
    }

    const mdParts = [`## ${meta.title}`, `\`\`\`algo\n${blockJson}\n\`\`\``];
    if (livePayload && codeSnippet) {
      mdParts.push(`\`\`\`\n${codeSnippet}\n\`\`\``);
    }

    window.dispatchEvent(
      new CustomEvent('notebook:insert-algo-markdown', {
        detail: {
          markdown: `\n${mdParts.join('\n\n')}\n`,
          pngDataUrl: null,
          label: meta.title,
        },
      }),
    );
    setInsertedFeedback(true);
    window.setTimeout(() => setInsertedFeedback(false), 1800);
    if (closeAfter) {
      onInsertedToNote?.();
    }
  };

  return (
    <div
      ref={rootRef}
      data-algo-studio-root="1"
      data-algo-light={isLightTheme ? '1' : '0'}
      style={cssVars}
      className={
        presentationMode
          ? 'fixed inset-0 z-[200] overflow-y-auto'
          : 'flex-1 min-h-0 overflow-y-auto'
      }
    >
      <div className={presentationMode ? 'max-w-[1600px] mx-auto p-4 pb-10 space-y-3' : 'max-w-[1440px] mx-auto p-4 pb-12 space-y-4'}>
        {/* Header & 10 Sub-tabs (or compact Presentation Floating Bar) */}
        {presentationMode ? (
          <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-white mr-1">Mode Présentation</span>
              {(
                [
                  ['graphs', '1·Graphes'],
                  ['grid2d', '2·Grille'],
                  ['sorting', '3·Tris'],
                  ['trees', '4·AVL/Tas'],
                  ['structures', '5·Trie/DSU'],
                  ['compare_quiz', '6·T(n)/Quiz'],
                  ['strings_dp_geom', '7·DP/Hull'],
                  ['planning_geom', '8·IA/Voronoï'],
                  ['advanced_structs', '9·RB/B/Huffman'],
                  ['system_design', '10·Archi/Réseau'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-2 py-1 rounded border font-mono text-[10.5px] cursor-pointer ${
                    tab === id
                      ? 'bg-blue-600 border-blue-500 text-white font-bold'
                      : 'bg-slate-950 border-white/10 text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 font-mono text-[10.5px]">
              <span className="text-slate-400">Espace: Play · ←/→: Pas · R: Reset · Esc: Quitter</span>
              <button
                type="button"
                onClick={togglePresentation}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#e5484d] text-white font-bold cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Quitter
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                  style={{ background: theme?.accentSoft ?? 'rgba(229,72,77,0.15)', borderColor: `${theme?.accent ?? '#e5484d'}55` }}
                >
                  <Network className="w-5 h-5" style={{ color: theme?.accent ?? '#e5484d' }} />
                </div>
                <div>
                  <h1 className="text-base font-bold leading-tight" style={{ color: theme?.heading ?? '#ffffff' }}>
                    Labo Algorithmes — Graphes, Grilles, Tris, Arbres, Structures, IA, Géométrie &amp; Architecture
                  </h1>
                  <p className="text-[11px]" style={{ color: theme?.muted ?? '#94a3b8' }}>
                    26 graphes (dont A* Bidir. &amp; PageRank), Voronoï, RB-Tree, B-Tree, Huffman, Archi/Réseau ·{' '}
                    <code className="font-mono">Alt+1…Alt+0</code> · <code className="font-mono">Espace / ← → / R</code>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCaptureToNote(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer hover:opacity-90"
                  style={{
                    background: 'rgba(16,185,129,0.14)',
                    borderColor: 'rgba(16,185,129,0.45)',
                    color: '#10b981',
                  }}
                  title="Capturer le schéma / graphe + code de cet onglet dans la note active"
                >
                  {insertedFeedback ? <Check className="w-3.5 h-3.5" /> : <FilePlus2 className="w-3.5 h-3.5" />}
                  {insertedFeedback ? 'Ajouté à la note ✓' : '+ Ajouter à la note'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCaptureToNote(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-bold cursor-pointer hover:opacity-90"
                  style={{ background: theme?.accent ?? '#2563eb' }}
                  title="Insérer dans la note active et fermer ce laboratoire"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Insérer &amp; Fermer
                </button>
                <button
                  type="button"
                  onClick={() => setBattleModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e5484d] hover:bg-[#d63d42] text-white text-xs font-bold cursor-pointer"
                  title="Créer une vidéo Split-Screen 1v1 (QuickSort vs BubbleSort, A* vs Dijkstra, BST vs AVL)"
                >
                  <Swords className="w-3.5 h-3.5" />
                  Battle 1v1 Vidéo
                </button>
                <button
                  type="button"
                  onClick={togglePresentation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs font-semibold cursor-pointer"
                  title="Mode Présentation plein écran épuré pour projeter ou enregistrer"
                >
                  <Maximize2 className="w-3.5 h-3.5" style={{ color: theme?.accent ?? '#e5484d' }} />
                  Présentation
                </button>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                    style={{ borderColor: theme?.border, background: theme?.appBg, color: theme?.heading }}
                    title="Fermer le Labo Algorithmes"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['graphs', '1 · Graphes (26)', GitBranch],
                  ['grid2d', '2 · Grille 2D & Bi-A*', Grid3X3],
                  ['sorting', '3 · Tris (21 + Perso)', BarChart3],
                  ['trees', '4 · BST / AVL & Tas', GitFork],
                  ['structures', '5 · Trie, DSU & Hash', Database],
                  ['compare_quiz', '6 · Diff, T(n) & Quiz', Columns2],
                  ['strings_dp_geom', '7 · Chaînes, DP & Env.', Shapes],
                  ['planning_geom', '8 · IA, Planif. & Voronoï', Compass],
                  ['advanced_structs', '9 · RB, B-Tree, LRU & Huffman', Cpu],
                  ['system_design', '10 · Archi & Réseau Vidéo', Layers],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-950 border-white/10 text-slate-400 hover:text-white'
                    }`}
                    style={
                      active
                        ? {
                            background: theme?.accent ?? '#2563eb',
                            borderColor: theme?.accent ?? '#2563eb',
                            color: '#ffffff',
                          }
                        : undefined
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Lazy-loaded Sub-tab Views */}
        <Suspense fallback={<TabLoader />}>
          {tab === 'graphs' && <GraphStudioTab />}
          {tab === 'grid2d' && <GridPathfindingTab />}
          {tab === 'sorting' && <SortingStudioTab />}
          {tab === 'trees' && <TreesHeapTab />}
          {tab === 'structures' && <DataStructuresTab />}
          {tab === 'compare_quiz' && <AlgoCompareQuizTab />}
          {tab === 'strings_dp_geom' && <StringsDpGeomTab />}
          {tab === 'planning_geom' && <PlanningGeomTab />}
          {tab === 'advanced_structs' && <AdvancedStructuresTab />}
          {tab === 'system_design' && <SystemDesignStudioTab />}
        </Suspense>
      </div>

      <BattleVideoExportModal open={battleModalOpen} onClose={() => setBattleModalOpen(false)} />
    </div>
  );
};

export default AlgoStudioView;

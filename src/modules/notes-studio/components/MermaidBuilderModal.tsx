import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Code2,
  GitBranch,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Workflow,
  X,
} from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { MERMAID_TEMPLATES } from '../utils/editorHelpers';
import {
  MERMAID_CATEGORY_TABS,
  MERMAID_DIAGRAM_CATALOG,
  createDefaultMermaidBuilderState,
  generateMermaidCodeFromState,
  type ArchEdgeItem,
  type ArchGroupItem,
  type ArchServiceItem,
  type C4ElementItem,
  type ClassRelationItem,
  type CynefinItem,
  type ErRelationItem,
  type EventModelItem,
  type FlowEdgeArrow,
  type FlowNodeShape,
  type GitOpItem,
  type MermaidBuilderState,
  type MermaidCategoryId,
  type MermaidDiagramKind,
  type RequirementItem,
  type SeqArrow,
  type UsecaseLinkItem,
  type VennItem,
} from '../utils/mermaidBuilderEngine';
import { MermaidBlockView } from './MathMermaidRenderer';

export interface MermaidBuilderModalProps {
  theme: NotesThemePreset;
  initialCode?: string;
  onInsert: (markdownBlock: string) => void;
  onClose: () => void;
}

const FLOW_SHAPES: Array<{ value: FlowNodeShape; label: string }> = [
  { value: 'rect', label: 'Rectangle [ ]' },
  { value: 'round', label: 'Arrondi ( )' },
  { value: 'pill', label: 'Pilule ([ ])' },
  { value: 'diamond', label: 'Décision { }' },
  { value: 'circle', label: 'Cercle (( ))' },
  { value: 'db', label: 'Base SQL [( )]' },
  { value: 'hex', label: 'Hexagone {{ }}' },
  { value: 'io', label: 'Entrée/Sortie [/ /]' },
];

const FLOW_ARROWS: Array<{ value: FlowEdgeArrow; label: string }> = [
  { value: '-->', label: 'Flèche →' },
  { value: '---', label: 'Trait —' },
  { value: '-.->', label: 'Pointillés ⇢' },
  { value: '==>', label: 'Épaisse ⇒' },
];

const SEQ_ARROWS: Array<{ value: SeqArrow; label: string }> = [
  { value: '->>', label: 'Appel plein ->>' },
  { value: '-->>', label: 'Réponse -->>' },
  { value: '->', label: 'Simple ->' },
  { value: '-->', label: 'Pointillés -->' },
  { value: '-x', label: 'Erreur -x' },
];

const ER_CARDS: Array<{ value: ErRelationItem['card']; label: string }> = [
  { value: '||--o{', label: '1 → 0..N (||--o{)' },
  { value: '||--|{', label: '1 → 1..N (||--|{)' },
  { value: '||--||', label: '1 → 1 (||--||)' },
  { value: '}o--o{', label: 'N ↔ N (}o--o{)' },
];

const CLASS_RELS: Array<{ value: ClassRelationItem['kind']; label: string }> = [
  { value: '--|>', label: 'Héritage (--|>)' },
  { value: '..|>', label: 'Implémentation (..|>)' },
  { value: '*--', label: 'Composition (*--)' },
  { value: 'o--', label: 'Agrégation (o--)' },
  { value: '-->', label: 'Association (-->)' },
  { value: '..>', label: 'Dépendance (..>)' },
];

export const MermaidBuilderModal: React.FC<MermaidBuilderModalProps> = ({
  theme,
  initialCode,
  onInsert,
  onClose,
}) => {
  const [state, setState] = useState<MermaidBuilderState>(() =>
    createDefaultMermaidBuilderState('flowchart'),
  );
  const [activeTab, setActiveTab] = useState<'visual' | 'templates'>(() =>
    initialCode ? 'templates' : 'visual',
  );
  const [customCode, setCustomCode] = useState<string | null>(() => initialCode ?? null);
  const [showRawCode, setShowRawCode] = useState(false);
  const [activeCat, setActiveCat] = useState<MermaidCategoryId>('all');

  const generatedCode = useMemo(() => generateMermaidCodeFromState(state), [state]);
  const visibleCatalog = useMemo(
    () =>
      activeCat === 'all'
        ? MERMAID_DIAGRAM_CATALOG
        : MERMAID_DIAGRAM_CATALOG.filter((d) => d.category === activeCat),
    [activeCat],
  );
  const effectiveCode = customCode ?? generatedCode;

  const inputStyle: React.CSSProperties = {
    background: theme.appBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const selectKind = (kind: MermaidDiagramKind) => {
    setState((prev) => ({ ...prev, kind }));
    setCustomCode(null);
    setActiveTab('visual');
  };

  const patch = <K extends keyof MermaidBuilderState>(key: K, val: MermaidBuilderState[K]) => {
    setCustomCode(null);
    setState((prev) => ({ ...prev, [key]: val }));
  };

  const nextNodeId = () => {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (const ch of letters) {
      if (!state.flowNodes.some((n) => n.id === ch)) return ch;
    }
    return `N${state.flowNodes.length + 1}`;
  };

  return (
    <div
      data-mermaid-builder-modal="1"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-6xl h-[88vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              <Workflow className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2" style={{ color: theme.heading }}>
                Éditeur Visuel Mermaid
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                  style={{ background: theme.accentSoft, color: theme.accent }}
                >
                  {MERMAID_DIAGRAM_CATALOG.length} types · Zéro syntaxe requise
                </span>
              </div>
              <div className="text-[11px] opacity-70">
                Construisez votre diagramme visuellement ou partez d’un modèle prêt avec aperçu SVG en direct
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('visual')}
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{
                borderColor: activeTab === 'visual' ? theme.accent : theme.border,
                background: activeTab === 'visual' ? theme.accentSoft : 'transparent',
                color: activeTab === 'visual' ? theme.accent : theme.text,
              }}
            >
              Constructeur visuel
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              style={{
                borderColor: activeTab === 'templates' ? theme.accent : theme.border,
                background: activeTab === 'templates' ? theme.accentSoft : 'transparent',
                color: activeTab === 'templates' ? theme.accent : theme.text,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" /> Modèles ({MERMAID_TEMPLATES.length})
            </button>
            <button
              type="button"
              onClick={() => setShowRawCode((v) => !v)}
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              style={{
                borderColor: showRawCode ? theme.accent : theme.border,
                background: showRawCode ? theme.accentSoft : 'transparent',
                color: showRawCode ? theme.accent : theme.muted,
              }}
              title="Afficher ou éditer manuellement le code Mermaid généré"
            >
              <Code2 className="w-3.5 h-3.5" /> Code
            </button>
            <button
              type="button"
              onClick={() => {
                setState(createDefaultMermaidBuilderState(state.kind));
                setCustomCode(null);
              }}
              className="p-1.5 rounded-lg border hover:opacity-85 cursor-pointer"
              style={{ borderColor: theme.border, color: theme.muted }}
              title="Réinitialiser ce diagramme"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-mermaid-insert-btn="1"
              onClick={() => {
                onInsert(`\n\`\`\`mermaid\n${effectiveCode.trim()}\n\`\`\`\n`);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90"
              style={{ background: theme.accent }}
            >
              Insérer dans la note
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category tabs + Diagram type selector bar */}
        <div
          className="px-4 py-1.5 border-b space-y-1.5 shrink-0"
          style={{ borderColor: theme.border, background: theme.appBg }}
        >
          <div className="flex items-center gap-1 overflow-x-auto">
            {MERMAID_CATEGORY_TABS.map((cat) => {
              const active = activeCat === cat.id;
              const count =
                cat.id === 'all'
                  ? MERMAID_DIAGRAM_CATALOG.length
                  : MERMAID_DIAGRAM_CATALOG.filter((d) => d.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className="px-2 py-0.5 rounded-md border text-[10.5px] font-semibold whitespace-nowrap cursor-pointer shrink-0"
                  style={{
                    borderColor: active ? theme.accent : theme.border,
                    background: active ? theme.accentSoft : 'transparent',
                    color: active ? theme.accent : theme.muted,
                  }}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {visibleCatalog.map((item) => {
              const active = activeTab === 'visual' && customCode === null && state.kind === item.kind;
              return (
                <button
                  key={item.kind}
                  type="button"
                  data-mermaid-kind={item.kind}
                  onClick={() => selectKind(item.kind)}
                  title={item.desc}
                  className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-1.5 shrink-0"
                  style={{
                    borderColor: active ? theme.accent : theme.border,
                    background: active ? theme.accentSoft : theme.cardBg,
                    color: active ? theme.accent : theme.text,
                  }}
                >
                  <span className="text-[9px] font-mono opacity-75">{item.badge}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 2-column workspace */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x overflow-hidden" style={{ borderColor: theme.border }}>
          {/* Left: Visual Builder OR Templates */}
          <div className="p-4 overflow-y-auto space-y-4 min-h-0" style={{ borderColor: theme.border }}>
            {activeTab === 'templates' ? (
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider opacity-70">
                  Bibliothèque de modèles prêts à insérer
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MERMAID_TEMPLATES.map((tpl) => {
                    const isSelected = effectiveCode.trim() === tpl.code.trim();
                    return (
                      <div
                        key={tpl.id}
                        className="p-3 rounded-xl border space-y-2 transition-all"
                        style={{
                          borderColor: isSelected ? theme.accent : theme.border,
                          background: isSelected ? theme.accentSoft : theme.appBg,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold" style={{ color: theme.heading }}>
                              {tpl.label}
                            </div>
                            <div className="text-[11px] opacity-70">{tpl.desc}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCustomCode(tpl.code)}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                            style={{ borderColor: theme.border, background: theme.cardBg, color: theme.text }}
                          >
                            Prévisualiser
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onInsert(`\n\`\`\`mermaid\n${tpl.code}\n\`\`\`\n`);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer hover:opacity-90"
                            style={{ background: theme.accent }}
                          >
                            Insérer
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {customCode !== null && (
                  <div
                    className="px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2"
                    style={{ background: theme.accentSoft, borderColor: theme.accent }}
                  >
                    <span>Vous prévisualisez actuellement un code personnalisé/modèle.</span>
                    <button
                      type="button"
                      onClick={() => setCustomCode(null)}
                      className="px-2 py-0.5 rounded font-semibold text-white cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      Revenir au visuel
                    </button>
                  </div>
                )}

                {state.kind === 'flowchart' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Orientation</span>
                      <div className="flex gap-1">
                        {(['TD', 'LR', 'BT', 'RL'] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => patch('flowDir', d)}
                            className="px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                            style={{
                              borderColor: state.flowDir === d ? theme.accent : theme.border,
                              background: state.flowDir === d ? theme.accentSoft : theme.appBg,
                              color: state.flowDir === d ? theme.accent : theme.text,
                            }}
                          >
                            {d === 'TD' ? 'Haut → Bas' : d === 'LR' ? 'Gauche → Droite' : d === 'BT' ? 'Bas → Haut' : 'Droite → Gauche'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Nodes */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                          Nœuds / Étapes ({state.flowNodes.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const id = nextNodeId();
                            patch('flowNodes', [
                              ...state.flowNodes,
                              { id, label: `Étape ${id}`, shape: 'rect' },
                            ]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Nœud
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {state.flowNodes.map((n, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                            <input
                              type="text"
                              value={n.id}
                              onChange={(e) => {
                                const next = [...state.flowNodes];
                                next[idx] = { ...n, id: e.target.value };
                                patch('flowNodes', next);
                              }}
                              placeholder="ID"
                              className="col-span-2 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                              style={inputStyle}
                            />
                            <input
                              type="text"
                              value={n.label}
                              onChange={(e) => {
                                const next = [...state.flowNodes];
                                next[idx] = { ...n, label: e.target.value };
                                patch('flowNodes', next);
                              }}
                              placeholder="Libellé du nœud"
                              className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none"
                              style={inputStyle}
                            />
                            <select
                              value={n.shape}
                              onChange={(e) => {
                                const next = [...state.flowNodes];
                                next[idx] = { ...n, shape: e.target.value as FlowNodeShape };
                                patch('flowNodes', next);
                              }}
                              className="col-span-4 px-2 py-1 rounded-lg border text-[11px] outline-none"
                              style={inputStyle}
                            >
                              {FLOW_SHAPES.map((s) => (
                                <option key={s.value} value={s.value}>{s.label}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={state.flowNodes.length <= 1}
                              onClick={() => patch('flowNodes', state.flowNodes.filter((_, i) => i !== idx))}
                              className="col-span-1 p-1 rounded hover:bg-red-500/15 text-red-400 disabled:opacity-30 cursor-pointer flex justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Edges */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                          Connexions / Flèches ({state.flowEdges.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const last = state.flowNodes[state.flowNodes.length - 1]?.id || 'A';
                            const prev = state.flowNodes[Math.max(0, state.flowNodes.length - 2)]?.id || 'A';
                            patch('flowEdges', [
                              ...state.flowEdges,
                              { from: prev, to: last, arrow: '-->', label: '' },
                            ]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Flèche
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {state.flowEdges.map((ed, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                            <select
                              value={ed.from}
                              onChange={(e) => {
                                const next = [...state.flowEdges];
                                next[idx] = { ...ed, from: e.target.value };
                                patch('flowEdges', next);
                              }}
                              className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                              style={inputStyle}
                            >
                              {state.flowNodes.map((n) => (
                                <option key={n.id} value={n.id}>{n.id} · {n.label.slice(0, 14)}</option>
                              ))}
                            </select>
                            <select
                              value={ed.arrow}
                              onChange={(e) => {
                                const next = [...state.flowEdges];
                                next[idx] = { ...ed, arrow: e.target.value as FlowEdgeArrow };
                                patch('flowEdges', next);
                              }}
                              className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                              style={inputStyle}
                            >
                              {FLOW_ARROWS.map((a) => (
                                <option key={a.value} value={a.value}>{a.label}</option>
                              ))}
                            </select>
                            <select
                              value={ed.to}
                              onChange={(e) => {
                                const next = [...state.flowEdges];
                                next[idx] = { ...ed, to: e.target.value };
                                patch('flowEdges', next);
                              }}
                              className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                              style={inputStyle}
                            >
                              {state.flowNodes.map((n) => (
                                <option key={n.id} value={n.id}>{n.id} · {n.label.slice(0, 14)}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={ed.label}
                              onChange={(e) => {
                                const next = [...state.flowEdges];
                                next[idx] = { ...ed, label: e.target.value };
                                patch('flowEdges', next);
                              }}
                              placeholder="Texte..."
                              className="col-span-2 px-1.5 py-1 rounded-lg border text-xs outline-none"
                              style={inputStyle}
                            />
                            <button
                              type="button"
                              onClick={() => patch('flowEdges', state.flowEdges.filter((_, i) => i !== idx))}
                              className="col-span-1 p-1 rounded hover:bg-red-500/15 text-red-400 cursor-pointer flex justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {state.kind === 'sequence' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Participants / Acteurs</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('seqParticipants', [
                              ...state.seqParticipants,
                              { id: `P${state.seqParticipants.length + 1}`, label: 'Service', isActor: false },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Participant
                        </button>
                      </div>
                      {state.seqParticipants.map((p, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            value={p.id}
                            onChange={(e) => {
                              const next = [...state.seqParticipants];
                              next[idx] = { ...p, id: e.target.value };
                              patch('seqParticipants', next);
                            }}
                            className="col-span-2 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                            style={inputStyle}
                          />
                          <input
                            type="text"
                            value={p.label}
                            onChange={(e) => {
                              const next = [...state.seqParticipants];
                              next[idx] = { ...p, label: e.target.value };
                              patch('seqParticipants', next);
                            }}
                            className="col-span-6 px-2 py-1 rounded-lg border text-xs outline-none"
                            style={inputStyle}
                          />
                          <label className="col-span-3 flex items-center gap-1 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(p.isActor)}
                              onChange={(e) => {
                                const next = [...state.seqParticipants];
                                next[idx] = { ...p, isActor: e.target.checked };
                                patch('seqParticipants', next);
                              }}
                            />
                            Acteur
                          </label>
                          <button
                            type="button"
                            disabled={state.seqParticipants.length <= 2}
                            onClick={() => patch('seqParticipants', state.seqParticipants.filter((_, i) => i !== idx))}
                            className="col-span-1 p-1 text-red-400 disabled:opacity-30 cursor-pointer flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Échanges / Messages</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('seqMessages', [
                              ...state.seqMessages,
                              {
                                from: state.seqParticipants[0]?.id || 'U',
                                to: state.seqParticipants[1]?.id || 'API',
                                arrow: '->>',
                                text: 'Nouvel appel',
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Message
                        </button>
                      </div>
                      {state.seqMessages.map((m, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <select
                            value={m.from}
                            onChange={(e) => {
                              const next = [...state.seqMessages];
                              next[idx] = { ...m, from: e.target.value };
                              patch('seqMessages', next);
                            }}
                            className="col-span-2 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                            style={inputStyle}
                          >
                            {state.seqParticipants.map((p) => (
                              <option key={p.id} value={p.id}>{p.id}</option>
                            ))}
                          </select>
                          <select
                            value={m.arrow}
                            onChange={(e) => {
                              const next = [...state.seqMessages];
                              next[idx] = { ...m, arrow: e.target.value as SeqArrow };
                              patch('seqMessages', next);
                            }}
                            className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                            style={inputStyle}
                          >
                            {SEQ_ARROWS.map((a) => (
                              <option key={a.value} value={a.value}>{a.label}</option>
                            ))}
                          </select>
                          <select
                            value={m.to}
                            onChange={(e) => {
                              const next = [...state.seqMessages];
                              next[idx] = { ...m, to: e.target.value };
                              patch('seqMessages', next);
                            }}
                            className="col-span-2 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                            style={inputStyle}
                          >
                            {state.seqParticipants.map((p) => (
                              <option key={p.id} value={p.id}>{p.id}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={m.text}
                            onChange={(e) => {
                              const next = [...state.seqMessages];
                              next[idx] = { ...m, text: e.target.value };
                              patch('seqMessages', next);
                            }}
                            className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none"
                            style={inputStyle}
                          />
                          <button
                            type="button"
                            onClick={() => patch('seqMessages', state.seqMessages.filter((_, i) => i !== idx))}
                            className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {state.kind === 'er' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Tables / Entités SQL</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('erEntities', [
                              ...state.erEntities,
                              { name: `TABLE_${state.erEntities.length + 1}`, columns: 'int id PK\nstring libelle' },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Table
                        </button>
                      </div>
                      {state.erEntities.map((ent, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={ent.name}
                              onChange={(e) => {
                                const next = [...state.erEntities];
                                next[idx] = { ...ent, name: e.target.value };
                                patch('erEntities', next);
                              }}
                              placeholder="Nom table"
                              className="flex-1 px-2 py-1 rounded-lg border text-xs font-bold font-mono outline-none"
                              style={inputStyle}
                            />
                            <button
                              type="button"
                              disabled={state.erEntities.length <= 1}
                              onClick={() => patch('erEntities', state.erEntities.filter((_, i) => i !== idx))}
                              className="p-1 text-red-400 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={ent.columns}
                            onChange={(e) => {
                              const next = [...state.erEntities];
                              next[idx] = { ...ent, columns: e.target.value };
                              patch('erEntities', next);
                            }}
                            placeholder="Une colonne par ligne (ex: int id PK)"
                            className="w-full px-2 py-1 rounded-lg border text-xs font-mono outline-none resize-none"
                            style={inputStyle}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Relations</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('erRelations', [
                              ...state.erRelations,
                              {
                                left: state.erEntities[0]?.name || 'CLIENT',
                                right: state.erEntities[1]?.name || state.erEntities[0]?.name || 'COMMANDE',
                                card: '||--o{',
                                label: 'associe',
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Relation
                        </button>
                      </div>
                      {state.erRelations.map((r, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            value={r.left}
                            onChange={(e) => {
                              const next = [...state.erRelations];
                              next[idx] = { ...r, left: e.target.value };
                              patch('erRelations', next);
                            }}
                            className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                            style={inputStyle}
                          />
                          <select
                            value={r.card}
                            onChange={(e) => {
                              const next = [...state.erRelations];
                              next[idx] = { ...r, card: e.target.value as ErRelationItem['card'] };
                              patch('erRelations', next);
                            }}
                            className="col-span-3 px-1 py-1 rounded-lg border text-[11px] outline-none"
                            style={inputStyle}
                          >
                            {ER_CARDS.map((c) => (
                              <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={r.right}
                            onChange={(e) => {
                              const next = [...state.erRelations];
                              next[idx] = { ...r, right: e.target.value };
                              patch('erRelations', next);
                            }}
                            className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                            style={inputStyle}
                          />
                          <input
                            type="text"
                            value={r.label}
                            onChange={(e) => {
                              const next = [...state.erRelations];
                              next[idx] = { ...r, label: e.target.value };
                              patch('erRelations', next);
                            }}
                            placeholder="Verbe"
                            className="col-span-2 px-1.5 py-1 rounded-lg border text-xs outline-none"
                            style={inputStyle}
                          />
                          <button
                            type="button"
                            onClick={() => patch('erRelations', state.erRelations.filter((_, i) => i !== idx))}
                            className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {state.kind === 'class' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Classes UML</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('classes', [
                              ...state.classes,
                              { name: `Classe${state.classes.length + 1}`, stereotype: '', members: '+attribut: string\n+methode(): void' },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Classe
                        </button>
                      </div>
                      {state.classes.map((cls, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={cls.name}
                              onChange={(e) => {
                                const next = [...state.classes];
                                next[idx] = { ...cls, name: e.target.value };
                                patch('classes', next);
                              }}
                              className="flex-1 px-2 py-1 rounded-lg border text-xs font-bold font-mono outline-none"
                              style={inputStyle}
                            />
                            <select
                              value={cls.stereotype}
                              onChange={(e) => {
                                const next = [...state.classes];
                                next[idx] = { ...cls, stereotype: e.target.value };
                                patch('classes', next);
                              }}
                              className="px-2 py-1 rounded-lg border text-[11px] outline-none"
                              style={inputStyle}
                            >
                              <option value="">Classe normale</option>
                              <option value="<<interface>>">&lt;&lt;interface&gt;&gt;</option>
                              <option value="<<abstract>>">&lt;&lt;abstract&gt;&gt;</option>
                            </select>
                            <button
                              type="button"
                              disabled={state.classes.length <= 1}
                              onClick={() => patch('classes', state.classes.filter((_, i) => i !== idx))}
                              className="p-1 text-red-400 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={cls.members}
                            onChange={(e) => {
                              const next = [...state.classes];
                              next[idx] = { ...cls, members: e.target.value };
                              patch('classes', next);
                            }}
                            placeholder="+attribut: type / +methode(): void"
                            className="w-full px-2 py-1 rounded-lg border text-xs font-mono outline-none resize-none"
                            style={inputStyle}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Relations UML</span>
                        <button
                          type="button"
                          onClick={() =>
                            patch('classRelations', [
                              ...state.classRelations,
                              { from: state.classes[0]?.name || 'A', to: state.classes[1]?.name || 'B', kind: '-->', label: '' },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                          style={{ background: theme.accent }}
                        >
                          <Plus className="w-3 h-3" /> Lien UML
                        </button>
                      </div>
                      {state.classRelations.map((r, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            value={r.from}
                            onChange={(e) => {
                              const next = [...state.classRelations];
                              next[idx] = { ...r, from: e.target.value };
                              patch('classRelations', next);
                            }}
                            className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                            style={inputStyle}
                          />
                          <select
                            value={r.kind}
                            onChange={(e) => {
                              const next = [...state.classRelations];
                              next[idx] = { ...r, kind: e.target.value as ClassRelationItem['kind'] };
                              patch('classRelations', next);
                            }}
                            className="col-span-3 px-1 py-1 rounded-lg border text-[11px] outline-none"
                            style={inputStyle}
                          >
                            {CLASS_RELS.map((c) => (
                              <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={r.to}
                            onChange={(e) => {
                              const next = [...state.classRelations];
                              next[idx] = { ...r, to: e.target.value };
                              patch('classRelations', next);
                            }}
                            className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                            style={inputStyle}
                          />
                          <input
                            type="text"
                            value={r.label}
                            onChange={(e) => {
                              const next = [...state.classRelations];
                              next[idx] = { ...r, label: e.target.value };
                              patch('classRelations', next);
                            }}
                            placeholder="Rôle"
                            className="col-span-2 px-1.5 py-1 rounded-lg border text-xs outline-none"
                            style={inputStyle}
                          />
                          <button
                            type="button"
                            onClick={() => patch('classRelations', state.classRelations.filter((_, i) => i !== idx))}
                            className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {state.kind === 'state' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Transitions d’états ([*] = Début/Fin)</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('stateTransitions', [
                            ...state.stateTransitions,
                            { from: 'EtatA', to: 'EtatB', label: 'Événement' },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Transition
                      </button>
                    </div>
                    {state.stateTransitions.map((t, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={t.from}
                          onChange={(e) => {
                            const next = [...state.stateTransitions];
                            next[idx] = { ...t, from: e.target.value };
                            patch('stateTransitions', next);
                          }}
                          placeholder="De ([*])"
                          className="col-span-4 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={t.to}
                          onChange={(e) => {
                            const next = [...state.stateTransitions];
                            next[idx] = { ...t, to: e.target.value };
                            patch('stateTransitions', next);
                          }}
                          placeholder="Vers ([*])"
                          className="col-span-4 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={t.label}
                          onChange={(e) => {
                            const next = [...state.stateTransitions];
                            next[idx] = { ...t, label: e.target.value };
                            patch('stateTransitions', next);
                          }}
                          placeholder="Condition"
                          className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('stateTransitions', state.stateTransitions.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'gantt' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold opacity-75">Titre du planning</label>
                      <input
                        type="text"
                        value={state.ganttTitle}
                        onChange={(e) => patch('ganttTitle', e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Tâches & Jalons</span>
                      <button
                        type="button"
                        onClick={() => {
                          const prevId = state.ganttTasks[state.ganttTasks.length - 1]?.id || 't1';
                          const newId = `t${state.ganttTasks.length + 1}`;
                          patch('ganttTasks', [
                            ...state.ganttTasks,
                            { section: 'Développement', label: `Tâche ${newId}`, id: newId, startOrDep: `after ${prevId}`, duration: '3d', status: '' },
                          ]);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Tâche
                      </button>
                    </div>
                    {state.ganttTasks.map((t, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={t.section}
                          onChange={(e) => {
                            const next = [...state.ganttTasks];
                            next[idx] = { ...t, section: e.target.value };
                            patch('ganttTasks', next);
                          }}
                          placeholder="Section"
                          className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={t.label}
                          onChange={(e) => {
                            const next = [...state.ganttTasks];
                            next[idx] = { ...t, label: e.target.value };
                            patch('ganttTasks', next);
                          }}
                          placeholder="Tâche"
                          className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={t.startOrDep}
                          onChange={(e) => {
                            const next = [...state.ganttTasks];
                            next[idx] = { ...t, startOrDep: e.target.value };
                            patch('ganttTasks', next);
                          }}
                          placeholder="YYYY-MM-DD / after t1"
                          className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] font-mono outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={t.duration}
                          onChange={(e) => {
                            const next = [...state.ganttTasks];
                            next[idx] = { ...t, duration: e.target.value };
                            patch('ganttTasks', next);
                          }}
                          placeholder="5d"
                          className="col-span-2 px-1.5 py-1 rounded-lg border text-[11px] font-mono outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('ganttTasks', state.ganttTasks.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'mindmap' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold opacity-75">Cœur de la carte mentale</label>
                      <input
                        type="text"
                        value={state.mindmapRoot}
                        onChange={(e) => patch('mindmapRoot', e.target.value)}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold outline-none"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Branches & Sous-branches</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('mindmapNodes', [...state.mindmapNodes, { level: 1, text: 'Nouvelle branche' }])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Branche
                      </button>
                    </div>
                    {state.mindmapNodes.map((nd, idx) => (
                      <div key={idx} className="flex items-center gap-1.5" style={{ paddingLeft: `${(nd.level - 1) * 16}px` }}>
                        <button
                          type="button"
                          disabled={nd.level <= 1}
                          onClick={() => {
                            const next = [...state.mindmapNodes];
                            next[idx] = { ...nd, level: Math.max(1, nd.level - 1) as 1 | 2 | 3 };
                            patch('mindmapNodes', next);
                          }}
                          className="p-1 rounded border disabled:opacity-30 cursor-pointer"
                          style={{ borderColor: theme.border }}
                          title="Réduire le niveau"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={nd.level >= 3}
                          onClick={() => {
                            const next = [...state.mindmapNodes];
                            next[idx] = { ...nd, level: Math.min(3, nd.level + 1) as 1 | 2 | 3 };
                            patch('mindmapNodes', next);
                          }}
                          className="p-1 rounded border disabled:opacity-30 cursor-pointer"
                          style={{ borderColor: theme.border }}
                          title="Sous-branche"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                        <input
                          type="text"
                          value={nd.text}
                          onChange={(e) => {
                            const next = [...state.mindmapNodes];
                            next[idx] = { ...nd, text: e.target.value };
                            patch('mindmapNodes', next);
                          }}
                          className="flex-1 px-2 py-1 rounded-lg border text-xs outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('mindmapNodes', state.mindmapNodes.filter((_, i) => i !== idx))}
                          className="p-1 text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'pie' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        value={state.pieTitle}
                        onChange={(e) => patch('pieTitle', e.target.value)}
                        placeholder="Titre du camembert"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                        style={inputStyle}
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state.pieShowData}
                          onChange={(e) => patch('pieShowData', e.target.checked)}
                        />
                        Valeurs
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Secteurs</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('pieSlices', [...state.pieSlices, { label: `Part ${state.pieSlices.length + 1}`, value: 15 }])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Secteur
                      </button>
                    </div>
                    {state.pieSlices.map((sl, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={sl.label}
                          onChange={(e) => {
                            const next = [...state.pieSlices];
                            next[idx] = { ...sl, label: e.target.value };
                            patch('pieSlices', next);
                          }}
                          className="col-span-8 px-2 py-1 rounded-lg border text-xs outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="number"
                          min={1}
                          value={sl.value}
                          onChange={(e) => {
                            const next = [...state.pieSlices];
                            next[idx] = { ...sl, value: Math.max(1, Number(e.target.value) || 1) };
                            patch('pieSlices', next);
                          }}
                          className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('pieSlices', state.pieSlices.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'journey' && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={state.journeyTitle}
                      onChange={(e) => patch('journeyTitle', e.target.value)}
                      placeholder="Titre du parcours"
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                      style={inputStyle}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Étapes (Score 1–5)</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('journeySteps', [
                            ...state.journeySteps,
                            { section: 'Suite', task: 'Nouvelle action', actor: 'Utilisateur', score: 4 },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Étape
                      </button>
                    </div>
                    {state.journeySteps.map((st, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={st.section}
                          onChange={(e) => {
                            const next = [...state.journeySteps];
                            next[idx] = { ...st, section: e.target.value };
                            patch('journeySteps', next);
                          }}
                          placeholder="Phase"
                          className="col-span-3 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={st.task}
                          onChange={(e) => {
                            const next = [...state.journeySteps];
                            next[idx] = { ...st, task: e.target.value };
                            patch('journeySteps', next);
                          }}
                          placeholder="Action"
                          className="col-span-4 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={st.actor}
                          onChange={(e) => {
                            const next = [...state.journeySteps];
                            next[idx] = { ...st, actor: e.target.value };
                            patch('journeySteps', next);
                          }}
                          placeholder="Acteur"
                          className="col-span-2 px-1.5 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        />
                        <select
                          value={st.score}
                          onChange={(e) => {
                            const next = [...state.journeySteps];
                            next[idx] = { ...st, score: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 };
                            patch('journeySteps', next);
                          }}
                          className="col-span-2 px-1 py-1 rounded-lg border text-[11px] outline-none"
                          style={inputStyle}
                        >
                          {[1, 2, 3, 4, 5].map((sc) => (
                            <option key={sc} value={sc}>{sc}/5</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => patch('journeySteps', state.journeySteps.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'timeline' && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={state.timelineTitle}
                      onChange={(e) => patch('timelineTitle', e.target.value)}
                      placeholder="Titre de la frise"
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                      style={inputStyle}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Périodes & Événements (séparer par ;)</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('timelineEntries', [...state.timelineEntries, { period: 'Nouvelle étape', events: 'Événement clé' }])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Date
                      </button>
                    </div>
                    {state.timelineEntries.map((ent, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={ent.period}
                          onChange={(e) => {
                            const next = [...state.timelineEntries];
                            next[idx] = { ...ent, period: e.target.value };
                            patch('timelineEntries', next);
                          }}
                          placeholder="Date / Phase"
                          className="col-span-4 px-2 py-1 rounded-lg border text-xs font-semibold outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="text"
                          value={ent.events}
                          onChange={(e) => {
                            const next = [...state.timelineEntries];
                            next[idx] = { ...ent, events: e.target.value };
                            patch('timelineEntries', next);
                          }}
                          placeholder="Faits (séparer par ;)"
                          className="col-span-7 px-2 py-1 rounded-lg border text-xs outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('timelineEntries', state.timelineEntries.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'quadrant' && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={state.quadrantTitle}
                      onChange={(e) => patch('quadrantTitle', e.target.value)}
                      placeholder="Titre de la matrice"
                      className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                      style={inputStyle}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={state.quadrantXLeft} onChange={(e) => patch('quadrantXLeft', e.target.value)} placeholder="Axe X gauche" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantXRight} onChange={(e) => patch('quadrantXRight', e.target.value)} placeholder="Axe X droite" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantYBottom} onChange={(e) => patch('quadrantYBottom', e.target.value)} placeholder="Axe Y bas" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantYTop} onChange={(e) => patch('quadrantYTop', e.target.value)} placeholder="Axe Y haut" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={state.quadrantQ2} onChange={(e) => patch('quadrantQ2', e.target.value)} placeholder="Haut-Gauche (Q2)" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantQ1} onChange={(e) => patch('quadrantQ1', e.target.value)} placeholder="Haut-Droite (Q1)" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantQ3} onChange={(e) => patch('quadrantQ3', e.target.value)} placeholder="Bas-Gauche (Q3)" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <input type="text" value={state.quadrantQ4} onChange={(e) => patch('quadrantQ4', e.target.value)} placeholder="Bas-Droite (Q4)" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Points (X, Y entre 0.05 et 0.95)</span>
                      <button
                        type="button"
                        onClick={() => patch('quadrantPoints', [...state.quadrantPoints, { label: 'Élément', x: 0.5, y: 0.5 }])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Point
                      </button>
                    </div>
                    {state.quadrantPoints.map((pt, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={pt.label}
                          onChange={(e) => {
                            const next = [...state.quadrantPoints];
                            next[idx] = { ...pt, label: e.target.value };
                            patch('quadrantPoints', next);
                          }}
                          className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="number"
                          step="0.05"
                          min="0.05"
                          max="0.95"
                          value={pt.x}
                          onChange={(e) => {
                            const next = [...state.quadrantPoints];
                            next[idx] = { ...pt, x: Number(e.target.value) };
                            patch('quadrantPoints', next);
                          }}
                          className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <input
                          type="number"
                          step="0.05"
                          min="0.05"
                          max="0.95"
                          value={pt.y}
                          onChange={(e) => {
                            const next = [...state.quadrantPoints];
                            next[idx] = { ...pt, y: Number(e.target.value) };
                            patch('quadrantPoints', next);
                          }}
                          className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('quadrantPoints', state.quadrantPoints.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'git' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75 inline-flex items-center gap-1">
                        <GitBranch className="w-3.5 h-3.5" /> Opérations Git
                      </span>
                      <div className="flex gap-1">
                        {(['commit', 'branch', 'checkout', 'merge'] as const).map((op) => (
                          <button
                            key={op}
                            type="button"
                            onClick={() =>
                              patch('gitOps', [
                                ...state.gitOps,
                                { op, value: op === 'commit' ? `c${state.gitOps.length + 1}` : op === 'checkout' ? 'main' : 'feature' },
                              ])
                            }
                            className="px-2 py-1 rounded-lg text-[10.5px] font-semibold text-white cursor-pointer"
                            style={{ background: theme.accent }}
                          >
                            + {op}
                          </button>
                        ))}
                      </div>
                    </div>
                    {state.gitOps.map((g, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <select
                          value={g.op}
                          onChange={(e) => {
                            const next = [...state.gitOps];
                            next[idx] = { ...g, op: e.target.value as GitOpItem['op'] };
                            patch('gitOps', next);
                          }}
                          className="col-span-4 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        >
                          <option value="commit">commit</option>
                          <option value="branch">branch</option>
                          <option value="checkout">checkout</option>
                          <option value="merge">merge</option>
                        </select>
                        <input
                          type="text"
                          value={g.value}
                          onChange={(e) => {
                            const next = [...state.gitOps];
                            next[idx] = { ...g, value: e.target.value };
                            patch('gitOps', next);
                          }}
                          placeholder="Nom branche / message commit"
                          className="col-span-7 px-2 py-1 rounded-lg border text-xs font-mono outline-none"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={() => patch('gitOps', state.gitOps.filter((_, i) => i !== idx))}
                          className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'kanban' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Colonnes & Cartes Kanban</span>
                      <button
                        type="button"
                        onClick={() =>
                          patch('kanbanColumns', [
                            ...state.kanbanColumns,
                            { id: `col${state.kanbanColumns.length + 1}`, title: 'Nouvelle colonne', cards: 'Tâche 1' },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer"
                        style={{ background: theme.accent }}
                      >
                        <Plus className="w-3 h-3" /> Colonne
                      </button>
                    </div>
                    {state.kanbanColumns.map((col, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={col.title}
                            onChange={(e) => {
                              const next = [...state.kanbanColumns];
                              next[idx] = { ...col, title: e.target.value };
                              patch('kanbanColumns', next);
                            }}
                            placeholder="Titre colonne"
                            className="flex-1 px-2 py-1 rounded-lg border text-xs font-bold outline-none"
                            style={inputStyle}
                          />
                          <button type="button" onClick={() => patch('kanbanColumns', state.kanbanColumns.filter((_, i) => i !== idx))} className="p-1 text-red-400 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={col.cards}
                          onChange={(e) => {
                            const next = [...state.kanbanColumns];
                            next[idx] = { ...col, cards: e.target.value };
                            patch('kanbanColumns', next);
                          }}
                          placeholder="Une carte par ligne..."
                          className="w-full px-2 py-1 rounded-lg border text-xs outline-none resize-y"
                          style={inputStyle}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'xychart' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={state.xyTitle} onChange={(e) => patch('xyTitle', e.target.value)} placeholder="Titre du graphique" className="col-span-2 px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                      <input type="text" value={state.xyYAxisLabel} onChange={(e) => patch('xyYAxisLabel', e.target.value)} placeholder="Label axe Y" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      <div className="flex items-center gap-1">
                        <input type="number" value={state.xyYMin} onChange={(e) => patch('xyYMin', Number(e.target.value))} className="w-1/2 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} title="Y Min" />
                        <input type="number" value={state.xyYMax} onChange={(e) => patch('xyYMax', Number(e.target.value))} className="w-1/2 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} title="Y Max" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Catégories (Barres + Courbe)</span>
                      <button type="button" onClick={() => patch('xyRows', [...state.xyRows, { label: `M${state.xyRows.length + 1}`, bar: 50, line: 45 }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Colonne
                      </button>
                    </div>
                    {state.xyRows.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={row.label} onChange={(e) => { const n = [...state.xyRows]; n[idx] = { ...row, label: e.target.value }; patch('xyRows', n); }} placeholder="Label" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="number" value={row.bar} onChange={(e) => { const n = [...state.xyRows]; n[idx] = { ...row, bar: Number(e.target.value) }; patch('xyRows', n); }} placeholder="Barre" className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} title="Valeur barre" />
                        <input type="number" value={row.line} onChange={(e) => { const n = [...state.xyRows]; n[idx] = { ...row, line: Number(e.target.value) }; patch('xyRows', n); }} placeholder="Courbe" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} title="Valeur courbe" />
                        <button type="button" onClick={() => patch('xyRows', state.xyRows.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'radar' && (
                  <div className="space-y-3">
                    <input type="text" value={state.radarTitle} onChange={(e) => patch('radarTitle', e.target.value)} placeholder="Titre du radar" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div>
                      <label className="block text-[10.5px] opacity-70 mb-1">Axes (séparés par virgule)</label>
                      <input type="text" value={state.radarAxes} onChange={(e) => patch('radarAxes', e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none" style={inputStyle} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Courbes comparatives</span>
                      <button type="button" onClick={() => patch('radarCurves', [...state.radarCurves, { name: `Série ${state.radarCurves.length + 1}`, values: '3, 4, 3, 4, 3' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Courbe
                      </button>
                    </div>
                    {state.radarCurves.map((cv, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={cv.name} onChange={(e) => { const n = [...state.radarCurves]; n[idx] = { ...cv, name: e.target.value }; patch('radarCurves', n); }} placeholder="Nom" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={cv.values} onChange={(e) => { const n = [...state.radarCurves]; n[idx] = { ...cv, values: e.target.value }; patch('radarCurves', n); }} placeholder="4, 5, 3, 4, 5" className="col-span-7 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('radarCurves', state.radarCurves.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'sankey' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Flux pondérés (Source → Cible)</span>
                      <button type="button" onClick={() => patch('sankeyLinks', [...state.sankeyLinks, { source: 'Source', target: 'Cible', value: 25 }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Flux
                      </button>
                    </div>
                    {state.sankeyLinks.map((lk, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={lk.source} onChange={(e) => { const n = [...state.sankeyLinks]; n[idx] = { ...lk, source: e.target.value }; patch('sankeyLinks', n); }} placeholder="Source" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={lk.target} onChange={(e) => { const n = [...state.sankeyLinks]; n[idx] = { ...lk, target: e.target.value }; patch('sankeyLinks', n); }} placeholder="Cible" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="number" min="1" value={lk.value} onChange={(e) => { const n = [...state.sankeyLinks]; n[idx] = { ...lk, value: Number(e.target.value) }; patch('sankeyLinks', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('sankeyLinks', state.sankeyLinks.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'architecture' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Groupes (VPC / Cluster)</span>
                      <button type="button" onClick={() => patch('archGroups', [...state.archGroups, { id: `g${state.archGroups.length + 1}`, icon: 'cloud', label: 'Nouveau groupe' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Groupe
                      </button>
                    </div>
                    {state.archGroups.map((g, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={g.id} onChange={(e) => { const n = [...state.archGroups]; n[idx] = { ...g, id: e.target.value }; patch('archGroups', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <select value={g.icon} onChange={(e) => { const n = [...state.archGroups]; n[idx] = { ...g, icon: e.target.value as ArchGroupItem['icon'] }; patch('archGroups', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="cloud">cloud</option>
                          <option value="server">server</option>
                          <option value="database">database</option>
                          <option value="disk">disk</option>
                          <option value="internet">internet</option>
                        </select>
                        <input type="text" value={g.label} onChange={(e) => { const n = [...state.archGroups]; n[idx] = { ...g, label: e.target.value }; patch('archGroups', n); }} className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('archGroups', state.archGroups.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Services</span>
                      <button type="button" onClick={() => patch('archServices', [...state.archServices, { id: `svc${state.archServices.length + 1}`, icon: 'server', label: 'Service', groupId: state.archGroups[0]?.id ?? '' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Service
                      </button>
                    </div>
                    {state.archServices.map((s, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={s.id} onChange={(e) => { const n = [...state.archServices]; n[idx] = { ...s, id: e.target.value }; patch('archServices', n); }} className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <select value={s.icon} onChange={(e) => { const n = [...state.archServices]; n[idx] = { ...s, icon: e.target.value as ArchServiceItem['icon'] }; patch('archServices', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="server">server</option>
                          <option value="database">database</option>
                          <option value="cloud">cloud</option>
                          <option value="disk">disk</option>
                          <option value="internet">internet</option>
                        </select>
                        <input type="text" value={s.label} onChange={(e) => { const n = [...state.archServices]; n[idx] = { ...s, label: e.target.value }; patch('archServices', n); }} className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={s.groupId} onChange={(e) => { const n = [...state.archServices]; n[idx] = { ...s, groupId: e.target.value }; patch('archServices', n); }} placeholder="groupe" className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('archServices', state.archServices.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Connexions</span>
                      <button type="button" onClick={() => patch('archEdges', [...state.archEdges, { from: state.archServices[0]?.id ?? 'web', fromSide: 'R', to: state.archServices[1]?.id ?? 'db', toSide: 'L' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Lien
                      </button>
                    </div>
                    {state.archEdges.map((ed, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1 items-center">
                        <input type="text" value={ed.from} onChange={(e) => { const n = [...state.archEdges]; n[idx] = { ...ed, from: e.target.value }; patch('archEdges', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <select value={ed.fromSide} onChange={(e) => { const n = [...state.archEdges]; n[idx] = { ...ed, fromSide: e.target.value as ArchEdgeItem['fromSide'] }; patch('archEdges', n); }} className="col-span-2 px-1 py-1 rounded-lg border text-xs outline-none" style={inputStyle}><option value="L">L</option><option value="R">R</option><option value="T">T</option><option value="B">B</option></select>
                        <select value={ed.toSide} onChange={(e) => { const n = [...state.archEdges]; n[idx] = { ...ed, toSide: e.target.value as ArchEdgeItem['toSide'] }; patch('archEdges', n); }} className="col-span-2 px-1 py-1 rounded-lg border text-xs outline-none" style={inputStyle}><option value="L">L</option><option value="R">R</option><option value="T">T</option><option value="B">B</option></select>
                        <input type="text" value={ed.to} onChange={(e) => { const n = [...state.archEdges]; n[idx] = { ...ed, to: e.target.value }; patch('archEdges', n); }} className="col-span-4 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('archEdges', state.archEdges.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'c4' && (
                  <div className="space-y-3">
                    <input type="text" value={state.c4Title} onChange={(e) => patch('c4Title', e.target.value)} placeholder="Titre C4" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Acteurs & Systèmes</span>
                      <button type="button" onClick={() => patch('c4Elements', [...state.c4Elements, { kind: 'System', id: `sys${state.c4Elements.length + 1}`, label: 'Service', desc: 'Description' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Élément
                      </button>
                    </div>
                    {state.c4Elements.map((el, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <select value={el.kind} onChange={(e) => { const n = [...state.c4Elements]; n[idx] = { ...el, kind: e.target.value as C4ElementItem['kind'] }; patch('c4Elements', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="Person">Person</option>
                          <option value="Person_Ext">Person Ext</option>
                          <option value="System">System</option>
                          <option value="SystemDb">SystemDb</option>
                          <option value="System_Ext">System Ext</option>
                          <option value="Container">Container</option>
                          <option value="ContainerDb">ContainerDb</option>
                        </select>
                        <input type="text" value={el.id} onChange={(e) => { const n = [...state.c4Elements]; n[idx] = { ...el, id: e.target.value }; patch('c4Elements', n); }} className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={el.label} onChange={(e) => { const n = [...state.c4Elements]; n[idx] = { ...el, label: e.target.value }; patch('c4Elements', n); }} placeholder="Nom" className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={el.desc} onChange={(e) => { const n = [...state.c4Elements]; n[idx] = { ...el, desc: e.target.value }; patch('c4Elements', n); }} placeholder="Rôle" className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('c4Elements', state.c4Elements.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Relations C4</span>
                      <button type="button" onClick={() => patch('c4Rels', [...state.c4Rels, { from: state.c4Elements[0]?.id ?? 'user', to: state.c4Elements[1]?.id ?? 'app', label: 'Utilise' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Relation
                      </button>
                    </div>
                    {state.c4Rels.map((r, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={r.from} onChange={(e) => { const n = [...state.c4Rels]; n[idx] = { ...r, from: e.target.value }; patch('c4Rels', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={r.to} onChange={(e) => { const n = [...state.c4Rels]; n[idx] = { ...r, to: e.target.value }; patch('c4Rels', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={r.label} onChange={(e) => { const n = [...state.c4Rels]; n[idx] = { ...r, label: e.target.value }; patch('c4Rels', n); }} className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('c4Rels', state.c4Rels.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'block' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider opacity-75">Colonnes</span>
                        <input type="number" min="1" max="6" value={state.blockColumns} onChange={(e) => patch('blockColumns', Number(e.target.value))} className="w-16 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                      </div>
                      <button type="button" onClick={() => patch('blocks', [...state.blocks, { id: `b${state.blocks.length + 1}`, label: 'Module', span: 1 }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Bloc
                      </button>
                    </div>
                    {state.blocks.map((b, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={b.id} onChange={(e) => { const n = [...state.blocks]; n[idx] = { ...b, id: e.target.value }; patch('blocks', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={b.label} onChange={(e) => { const n = [...state.blocks]; n[idx] = { ...b, label: e.target.value }; patch('blocks', n); }} className="col-span-6 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="number" min="1" max="4" value={b.span} onChange={(e) => { const n = [...state.blocks]; n[idx] = { ...b, span: Number(e.target.value) }; patch('blocks', n); }} title="Largeur colonnes" className="col-span-2 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('blocks', state.blocks.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Flux entre blocs</span>
                      <button type="button" onClick={() => patch('blockEdges', [...state.blockEdges, { from: state.blocks[0]?.id ?? 'a', to: state.blocks[1]?.id ?? 'b' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Flèche
                      </button>
                    </div>
                    {state.blockEdges.map((e, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={e.from} onChange={(ev) => { const n = [...state.blockEdges]; n[idx] = { ...e, from: ev.target.value }; patch('blockEdges', n); }} className="col-span-5 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <span className="col-span-1 text-center opacity-60">→</span>
                        <input type="text" value={e.to} onChange={(ev) => { const n = [...state.blockEdges]; n[idx] = { ...e, to: ev.target.value }; patch('blockEdges', n); }} className="col-span-5 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('blockEdges', state.blockEdges.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'packet' && (
                  <div className="space-y-3">
                    <input type="text" value={state.packetTitle} onChange={(e) => patch('packetTitle', e.target.value)} placeholder="Titre du paquet réseau" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Champs (bits : label)</span>
                      <button type="button" onClick={() => patch('packetFields', [...state.packetFields, { bits: '+16', label: 'Checksum' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Champ
                      </button>
                    </div>
                    {state.packetFields.map((pf, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={pf.bits} onChange={(e) => { const n = [...state.packetFields]; n[idx] = { ...pf, bits: e.target.value }; patch('packetFields', n); }} placeholder="0-15 ou +8" className="col-span-4 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={pf.label} onChange={(e) => { const n = [...state.packetFields]; n[idx] = { ...pf, label: e.target.value }; patch('packetFields', n); }} placeholder="Nom du champ" className="col-span-7 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('packetFields', state.packetFields.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'requirement' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Exigences SysML</span>
                      <button type="button" onClick={() => patch('requirements', [...state.requirements, { id: `REQ-0${state.requirements.length + 1}`, name: `Req${state.requirements.length + 1}`, text: 'Description exigence', risk: 'medium', method: 'test', elementName: 'ModuleApp', elementType: 'Module', relation: 'satisfies' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Exigence
                      </button>
                    </div>
                    {state.requirements.map((req, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                        <div className="grid grid-cols-12 gap-1.5 items-center">
                          <input type="text" value={req.id} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, id: e.target.value }; patch('requirements', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                          <input type="text" value={req.name} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, name: e.target.value }; patch('requirements', n); }} className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                          <select value={req.risk} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, risk: e.target.value as RequirementItem['risk'] }; patch('requirements', n); }} className="col-span-2 px-1 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                            <option value="low">low</option><option value="medium">medium</option><option value="high">high</option>
                          </select>
                          <select value={req.method} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, method: e.target.value as RequirementItem['method'] }; patch('requirements', n); }} className="col-span-2 px-1 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                            <option value="test">test</option><option value="analysis">analysis</option><option value="inspection">inspection</option><option value="demonstration">demo</option>
                          </select>
                          <button type="button" onClick={() => patch('requirements', state.requirements.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <input type="text" value={req.text} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, text: e.target.value }; patch('requirements', n); }} placeholder="Texte de l’exigence" className="w-full px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <div className="grid grid-cols-3 gap-1.5">
                          <input type="text" value={req.elementName} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, elementName: e.target.value }; patch('requirements', n); }} placeholder="Composant" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                          <select value={req.relation} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, relation: e.target.value as RequirementItem['relation'] }; patch('requirements', n); }} className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                            <option value="satisfies">satisfies</option><option value="verifies">verifies</option><option value="refines">refines</option><option value="traces">traces</option><option value="derives">derives</option>
                          </select>
                          <input type="text" value={req.elementType} onChange={(e) => { const n = [...state.requirements]; n[idx] = { ...req, elementType: e.target.value }; patch('requirements', n); }} placeholder="Type" className="px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'treemap' && (
                  <div className="space-y-3">
                    <input type="text" value={state.treemapRoot} onChange={(e) => patch('treemapRoot', e.target.value)} placeholder="Racine Treemap" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Feuilles & Poids</span>
                      <button type="button" onClick={() => patch('treemapItems', [...state.treemapItems, { section: 'Groupe', label: 'Sous-partie', value: 20 }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Élément
                      </button>
                    </div>
                    {state.treemapItems.map((it, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={it.section} onChange={(e) => { const n = [...state.treemapItems]; n[idx] = { ...it, section: e.target.value }; patch('treemapItems', n); }} placeholder="Groupe" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={it.label} onChange={(e) => { const n = [...state.treemapItems]; n[idx] = { ...it, label: e.target.value }; patch('treemapItems', n); }} placeholder="Élément" className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="number" min="1" value={it.value} onChange={(e) => { const n = [...state.treemapItems]; n[idx] = { ...it, value: Number(e.target.value) }; patch('treemapItems', n); }} className="col-span-2 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('treemapItems', state.treemapItems.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'venn' && (
                  <div className="space-y-3">
                    <input type="text" value={state.vennTitle} onChange={(e) => patch('vennTitle', e.target.value)} placeholder="Titre Venn" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Ensembles & Intersections</span>
                      <button type="button" onClick={() => patch('vennItems', [...state.vennItems, { kind: 'set', ids: 'C', label: 'Nouveau' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Ajouter
                      </button>
                    </div>
                    {state.vennItems.map((vn, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <select value={vn.kind} onChange={(e) => { const n = [...state.vennItems]; n[idx] = { ...vn, kind: e.target.value as VennItem['kind'] }; patch('vennItems', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="set">Cercle (set)</option><option value="union">Intersection</option>
                        </select>
                        <input type="text" value={vn.ids} onChange={(e) => { const n = [...state.vennItems]; n[idx] = { ...vn, ids: e.target.value }; patch('vennItems', n); }} placeholder="A ou A,B" className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={vn.label} onChange={(e) => { const n = [...state.vennItems]; n[idx] = { ...vn, label: e.target.value }; patch('vennItems', n); }} placeholder="Libellé" className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('vennItems', state.vennItems.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'ishikawa' && (
                  <div className="space-y-3">
                    <input type="text" value={state.ishikawaEffect} onChange={(e) => patch('ishikawaEffect', e.target.value)} placeholder="Effet / Problème principal" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Catégories de causes (5M)</span>
                      <button type="button" onClick={() => patch('ishikawaBranches', [...state.ishikawaBranches, { category: 'Méthode', causes: 'Cause 1\nCause 2' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Branche
                      </button>
                    </div>
                    {state.ishikawaBranches.map((br, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl border space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                        <div className="flex items-center gap-1.5">
                          <input type="text" value={br.category} onChange={(e) => { const n = [...state.ishikawaBranches]; n[idx] = { ...br, category: e.target.value }; patch('ishikawaBranches', n); }} className="flex-1 px-2 py-1 rounded-lg border text-xs font-bold outline-none" style={inputStyle} />
                          <button type="button" onClick={() => patch('ishikawaBranches', state.ishikawaBranches.filter((_, i) => i !== idx))} className="p-1 text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <textarea rows={2} value={br.causes} onChange={(e) => { const n = [...state.ishikawaBranches]; n[idx] = { ...br, causes: e.target.value }; patch('ishikawaBranches', n); }} placeholder="Une cause par ligne..." className="w-full px-2 py-1 rounded-lg border text-xs outline-none resize-y" style={inputStyle} />
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'treeview' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Arborescence Dossiers / Fichiers</span>
                      <button type="button" onClick={() => patch('treeviewItems', [...state.treeviewItems, { level: 2, name: 'fichier.py' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Entrée
                      </button>
                    </div>
                    {state.treeviewItems.map((tv, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <select value={tv.level} onChange={(e) => { const n = [...state.treeviewItems]; n[idx] = { ...tv, level: Number(e.target.value) as 1 | 2 | 3 }; patch('treeviewItems', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value={1}>Niveau 1</option><option value={2}>Niveau 2</option><option value={3}>Niveau 3</option>
                        </select>
                        <input type="text" value={tv.name} onChange={(e) => { const n = [...state.treeviewItems]; n[idx] = { ...tv, name: e.target.value }; patch('treeviewItems', n); }} className="col-span-8 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('treeviewItems', state.treeviewItems.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'usecase' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Acteurs & Cas d’utilisation</span>
                      <button type="button" onClick={() => patch('usecaseLinks', [...state.usecaseLinks, { actor: 'Utilisateur', usecase: 'Nouveau cas', kind: '-->', targetUsecase: '' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Cas d’usage
                      </button>
                    </div>
                    {state.usecaseLinks.map((uc, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={uc.actor} onChange={(e) => { const n = [...state.usecaseLinks]; n[idx] = { ...uc, actor: e.target.value }; patch('usecaseLinks', n); }} placeholder="Acteur" className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <select value={uc.kind} onChange={(e) => { const n = [...state.usecaseLinks]; n[idx] = { ...uc, kind: e.target.value as UsecaseLinkItem['kind'] }; patch('usecaseLinks', n); }} className="col-span-3 px-1 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="-->">Acteur → Cas</option><option value="include">include</option><option value="extend">extend</option>
                        </select>
                        <input type="text" value={uc.usecase} onChange={(e) => { const n = [...state.usecaseLinks]; n[idx] = { ...uc, usecase: e.target.value }; patch('usecaseLinks', n); }} placeholder="Cas d’usage" className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('usecaseLinks', state.usecaseLinks.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                        {uc.kind !== '-->' && (
                          <input type="text" value={uc.targetUsecase} onChange={(e) => { const n = [...state.usecaseLinks]; n[idx] = { ...uc, targetUsecase: e.target.value }; patch('usecaseLinks', n); }} placeholder="Sous-cas cible" className="col-span-12 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'agentflow' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Nœuds Agent / LLM</span>
                      <button type="button" onClick={() => patch('agentflowNodes', [...state.agentflowNodes, { id: `N${state.agentflowNodes.length + 1}`, label: 'Outil / Étape', shape: 'rect' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Nœud
                      </button>
                    </div>
                    {state.agentflowNodes.map((nd, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={nd.id} onChange={(e) => { const n = [...state.agentflowNodes]; n[idx] = { ...nd, id: e.target.value }; patch('agentflowNodes', n); }} className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <select value={nd.shape} onChange={(e) => { const n = [...state.agentflowNodes]; n[idx] = { ...nd, shape: e.target.value as FlowNodeShape }; patch('agentflowNodes', n); }} className="col-span-4 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          {FLOW_SHAPES.map((s) => (<option key={s.value} value={s.value}>{s.label}</option>))}
                        </select>
                        <input type="text" value={nd.label} onChange={(e) => { const n = [...state.agentflowNodes]; n[idx] = { ...nd, label: e.target.value }; patch('agentflowNodes', n); }} className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('agentflowNodes', state.agentflowNodes.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: theme.border }}>
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Transitions</span>
                      <button type="button" onClick={() => patch('agentflowEdges', [...state.agentflowEdges, { from: state.agentflowNodes[0]?.id ?? 'U', to: state.agentflowNodes[1]?.id ?? 'PLAN', arrow: '-->', label: '' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Lien
                      </button>
                    </div>
                    {state.agentflowEdges.map((ed, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={ed.from} onChange={(e) => { const n = [...state.agentflowEdges]; n[idx] = { ...ed, from: e.target.value }; patch('agentflowEdges', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={ed.label} onChange={(e) => { const n = [...state.agentflowEdges]; n[idx] = { ...ed, label: e.target.value }; patch('agentflowEdges', n); }} placeholder="Action" className="col-span-5 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="text" value={ed.to} onChange={(e) => { const n = [...state.agentflowEdges]; n[idx] = { ...ed, to: e.target.value }; patch('agentflowEdges', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('agentflowEdges', state.agentflowEdges.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'eventmodeling' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Chronologie Event Modeling</span>
                      <button type="button" onClick={() => patch('eventModelItems', [...state.eventModelItems, { step: String(state.eventModelItems.length + 1).padStart(2, '0'), kind: 'evt', id: `Evt${state.eventModelItems.length + 1}`, label: 'Nouvel événement' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Étape
                      </button>
                    </div>
                    {state.eventModelItems.map((em, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={em.step} onChange={(e) => { const n = [...state.eventModelItems]; n[idx] = { ...em, step: e.target.value }; patch('eventModelItems', n); }} className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <select value={em.kind} onChange={(e) => { const n = [...state.eventModelItems]; n[idx] = { ...em, kind: e.target.value as EventModelItem['kind'] }; patch('eventModelItems', n); }} className="col-span-3 px-1.5 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="cmd">cmd (Commande)</option><option value="evt">evt (Événement)</option><option value="rmo">rmo (Vue)</option>
                        </select>
                        <input type="text" value={em.id} onChange={(e) => { const n = [...state.eventModelItems]; n[idx] = { ...em, id: e.target.value }; patch('eventModelItems', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={em.label} onChange={(e) => { const n = [...state.eventModelItems]; n[idx] = { ...em, label: e.target.value }; patch('eventModelItems', n); }} className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('eventModelItems', state.eventModelItems.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'wardley' && (
                  <div className="space-y-3">
                    <input type="text" value={state.wardleyTitle} onChange={(e) => patch('wardleyTitle', e.target.value)} placeholder="Titre Wardley Map" className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold outline-none" style={inputStyle} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Composants (Visibilité / Évolution)</span>
                      <button type="button" onClick={() => patch('wardleyComponents', [...state.wardleyComponents, { name: 'Service', visibility: 0.5, evolution: 0.5, linksTo: '' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Composant
                      </button>
                    </div>
                    {state.wardleyComponents.map((wc, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={wc.name} onChange={(e) => { const n = [...state.wardleyComponents]; n[idx] = { ...wc, name: e.target.value }; patch('wardleyComponents', n); }} placeholder="Composant" className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <input type="number" step="0.05" min="0.05" max="0.95" value={wc.visibility} onChange={(e) => { const n = [...state.wardleyComponents]; n[idx] = { ...wc, visibility: Number(e.target.value) }; patch('wardleyComponents', n); }} title="Visibilité" className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="number" step="0.05" min="0.05" max="0.95" value={wc.evolution} onChange={(e) => { const n = [...state.wardleyComponents]; n[idx] = { ...wc, evolution: Number(e.target.value) }; patch('wardleyComponents', n); }} title="Évolution" className="col-span-2 px-1.5 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={wc.linksTo} onChange={(e) => { const n = [...state.wardleyComponents]; n[idx] = { ...wc, linksTo: e.target.value }; patch('wardleyComponents', n); }} placeholder="Dépend de" className="col-span-3 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('wardleyComponents', state.wardleyComponents.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'cynefin' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Situations Cynefin</span>
                      <button type="button" onClick={() => patch('cynefinItems', [...state.cynefinItems, { domain: 'complex', label: 'Nouveau cas' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Situation
                      </button>
                    </div>
                    {state.cynefinItems.map((cy, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <select value={cy.domain} onChange={(e) => { const n = [...state.cynefinItems]; n[idx] = { ...cy, domain: e.target.value as CynefinItem['domain'] }; patch('cynefinItems', n); }} className="col-span-4 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle}>
                          <option value="clear">Clear (Simple)</option><option value="complicated">Complicated</option><option value="complex">Complex</option><option value="chaotic">Chaotic</option><option value="disorder">Disorder</option>
                        </select>
                        <input type="text" value={cy.label} onChange={(e) => { const n = [...state.cynefinItems]; n[idx] = { ...cy, label: e.target.value }; patch('cynefinItems', n); }} className="col-span-7 px-2 py-1 rounded-lg border text-xs outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('cynefinItems', state.cynefinItems.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {state.kind === 'railroad' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">Règles de grammaire BNF</span>
                      <button type="button" onClick={() => patch('railroadRules', [...state.railroadRules, { name: `Rule${state.railroadRules.length + 1}`, expr: 'sequence(terminal("a"), nonterminal("b"))' }])} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer" style={{ background: theme.accent }}>
                        <Plus className="w-3 h-3" /> Règle
                      </button>
                    </div>
                    {state.railroadRules.map((rr, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="text" value={rr.name} onChange={(e) => { const n = [...state.railroadRules]; n[idx] = { ...rr, name: e.target.value }; patch('railroadRules', n); }} placeholder="Règle" className="col-span-3 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <input type="text" value={rr.expr} onChange={(e) => { const n = [...state.railroadRules]; n[idx] = { ...rr, expr: e.target.value }; patch('railroadRules', n); }} placeholder='sequence(terminal("a"), ...)' className="col-span-8 px-2 py-1 rounded-lg border text-xs font-mono outline-none" style={inputStyle} />
                        <button type="button" onClick={() => patch('railroadRules', state.railroadRules.filter((_, i) => i !== idx))} className="col-span-1 p-1 text-red-400 cursor-pointer flex justify-center"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {showRawCode && (
              <div className="pt-2 border-t space-y-1" style={{ borderColor: theme.border }}>
                <div className="text-[10.5px] font-bold uppercase opacity-70">Code Mermaid généré (modifiable)</div>
                <textarea
                  rows={7}
                  value={effectiveCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                  className="w-full p-2.5 rounded-xl border font-mono text-xs outline-none resize-y"
                  style={inputStyle}
                />
              </div>
            )}
          </div>

          {/* Right: Live Mermaid Preview */}
          <div className="p-4 overflow-y-auto flex flex-col gap-3 min-h-0" style={{ background: theme.appBg }}>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider opacity-75">
              <span>Aperçu interactif en direct (Zoom · Export PNG / SVG)</span>
            </div>
            <div className="flex-1 min-h-0">
              <MermaidBlockView code={effectiveCode} theme={theme} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

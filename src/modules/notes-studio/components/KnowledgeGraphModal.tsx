import React, { useMemo, useState } from 'react';
import { GitBranch, Search, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface KnowledgeGraphModalProps {
  notes: NoteRecord[];
  activeNoteId: string | null;
  theme: NotesThemePreset;
  onSelectNote: (noteId: string) => void;
  onClose: () => void;
}

interface GraphNode {
  id: string;
  title: string;
  tags: string[];
  x: number;
  y: number;
  degree: number;
  isLocked: boolean;
}

interface GraphEdge {
  from: string;
  to: string;
  kind: 'wiki' | 'tag';
  label?: string;
}

export const KnowledgeGraphModal: React.FC<KnowledgeGraphModalProps> = ({
  notes,
  activeNoteId,
  theme,
  onSelectNote,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [depthLimit, setDepthLimit] = useState<0 | 1 | 2>(0);
  const [physicsStrength, setPhysicsStrength] = useState<number>(25);
  const [showTagLinks, setShowTagLinks] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const availableTags = useMemo(() => {
    const s = new Set<string>();
    for (const n of notes) {
      if (!n.is_trashed) for (const t of n.tags) s.add(t);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [notes]);

  const { nodes, edges } = useMemo(() => {
    const active = notes.filter((n) => !n.is_trashed);
    const titleLookup = new Map<string, string>();
    for (const n of active) {
      titleLookup.set(n.title.trim().toLowerCase(), n.id);
      titleLookup.set(n.id.toLowerCase(), n.id);
    }

    const rawEdges: GraphEdge[] = [];
    const seenEdge = new Set<string>();
    const wikiRe = /\[\[([^\[\]\r\n|]+?)(?:#[^\]\r\n|]*)?(?:\|[^\]\r\n]*)?\]\]/g;

    for (const n of active) {
      if (n.is_locked) continue;
      let m: RegExpExecArray | null;
      wikiRe.lastIndex = 0;
      while ((m = wikiRe.exec(n.content)) !== null) {
        const targetId = titleLookup.get(m[1].trim().toLowerCase());
        if (targetId && targetId !== n.id) {
          const key = `w:${n.id}->${targetId}`;
          if (!seenEdge.has(key)) {
            seenEdge.add(key);
            rawEdges.push({ from: n.id, to: targetId, kind: 'wiki' });
          }
        }
      }
    }

    if (showTagLinks) {
      const byTag = new Map<string, string[]>();
      for (const n of active) {
        for (const t of n.tags) {
          const arr = byTag.get(t) ?? [];
          arr.push(n.id);
          byTag.set(t, arr);
        }
      }
      for (const [tag, ids] of byTag.entries()) {
        for (let i = 0; i < Math.min(ids.length, 10); i++) {
          for (let j = i + 1; j < Math.min(ids.length, 10); j++) {
            const a = ids[i];
            const b = ids[j];
            const key = a < b ? `t:${a}-${b}` : `t:${b}-${a}`;
            if (!seenEdge.has(key)) {
              seenEdge.add(key);
              rawEdges.push({ from: a, to: b, kind: 'tag', label: `#${tag}` });
            }
          }
        }
      }
    }

    const degrees = new Map<string, number>();
    for (const e of rawEdges) {
      degrees.set(e.from, (degrees.get(e.from) ?? 0) + 1);
      degrees.set(e.to, (degrees.get(e.to) ?? 0) + 1);
    }

    // Deterministic circular + spring layout (no layout jitter across renders)
    const cx = 440;
    const cy = 260;
    const pos = new Map<string, { x: number; y: number }>();
    const count = Math.max(1, active.length);
    active.forEach((n, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const radius = count <= 4 ? 120 : 170 + (idx % 2) * 35;
      pos.set(n.id, {
        x: cx + Math.cos(angle) * radius * 1.25,
        y: cy + Math.sin(angle) * radius * 0.9,
      });
    });

    // Configurable spring physics pass count
    for (let iter = 0; iter < physicsStrength; iter++) {
      for (let i = 0; i < active.length; i++) {
        for (let j = i + 1; j < active.length; j++) {
          const p1 = pos.get(active[i].id)!;
          const p2 = pos.get(active[j].id)!;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.max(24, Math.hypot(dx, dy));
          const rep = 420 / dist;
          p1.x -= (dx / dist) * rep;
          p1.y -= (dy / dist) * rep;
          p2.x += (dx / dist) * rep;
          p2.y += (dy / dist) * rep;
        }
      }
      for (const e of rawEdges) {
        const p1 = pos.get(e.from);
        const p2 = pos.get(e.to);
        if (!p1 || !p2) continue;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const targetLen = e.kind === 'wiki' ? 145 : 195;
        const pull = (dist - targetLen) * 0.08;
        p1.x += (dx / dist) * pull;
        p1.y += (dy / dist) * pull;
        p2.x -= (dx / dist) * pull;
        p2.y -= (dy / dist) * pull;
      }
      for (const n of active) {
        const p = pos.get(n.id)!;
        p.x = Math.max(70, Math.min(810, p.x + (cx - p.x) * 0.04));
        p.y = Math.max(55, Math.min(465, p.y + (cy - p.y) * 0.04));
      }
    }

    const q = query.trim().toLowerCase();
    let allowedByDepth: Set<string> | null = null;
    if (depthLimit > 0 && activeNoteId) {
      allowedByDepth = new Set([activeNoteId]);
      let frontier = new Set([activeNoteId]);
      for (let d = 0; d < depthLimit; d++) {
        const nextF = new Set<string>();
        for (const e of rawEdges) {
          if (frontier.has(e.from) && !allowedByDepth.has(e.to)) nextF.add(e.to);
          if (frontier.has(e.to) && !allowedByDepth.has(e.from)) nextF.add(e.from);
        }
        nextF.forEach((id) => allowedByDepth!.add(id));
        frontier = nextF;
      }
    }

    const builtNodes: GraphNode[] = active
      .filter((n) => tagFilter === 'ALL' || n.tags.some((t) => t === tagFilter || t.startsWith(`${tagFilter}/`)))
      .filter((n) => !allowedByDepth || allowedByDepth.has(n.id))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)),
      )
      .map((n) => {
        const p = dragPositions[n.id] ?? pos.get(n.id)!;
        return {
          id: n.id,
          title: n.title || 'Sans titre',
          tags: n.tags,
          x: p.x,
          y: p.y,
          degree: degrees.get(n.id) ?? 0,
          isLocked: n.is_locked,
        };
      });

    const nodeSet = new Set(builtNodes.map((n) => n.id));
    const filteredEdges = rawEdges.filter((e) => nodeSet.has(e.from) && nodeSet.has(e.to));
    return { nodes: builtNodes, edges: filteredEdges };
  }, [notes, query, tagFilter, depthLimit, activeNoteId, physicsStrength, showTagLinks, dragPositions]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const hovered = hoveredId ? nodeMap.get(hoveredId) : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        className="w-full max-w-5xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2 font-bold text-sm" style={{ color: theme.heading }}>
            <GitBranch className="w-4 h-4" style={{ color: theme.accent }} />
            Graphe de Connaissances ({nodes.length} notes · {edges.filter((e) => e.kind === 'wiki').length} WikiLinks)
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <Search className="w-3.5 h-3.5 opacity-60" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filtrer nœuds / #tags..."
                className="bg-transparent outline-none w-36"
              />
            </div>

            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="px-2 py-1 rounded-lg border outline-none cursor-pointer"
              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              title="Filtrer le graphe par #tag"
            >
              <option value="ALL">Tous #tags</option>
              {availableTags.map((t) => (
                <option key={t} value={t}>#{t}</option>
              ))}
            </select>

            <select
              value={depthLimit}
              onChange={(e) => setDepthLimit(Number(e.target.value) as 0 | 1 | 2)}
              disabled={!activeNoteId}
              className="px-2 py-1 rounded-lg border outline-none cursor-pointer disabled:opacity-45"
              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              title="Profondeur de liens depuis la note active"
            >
              <option value={0}>Profondeur : Tout</option>
              <option value={1}>Profondeur 1 (voisins)</option>
              <option value={2}>Profondeur 2</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setDragPositions({});
                setPhysicsStrength((p) => (p >= 45 ? 15 : p + 15));
              }}
              className="px-2 py-1 rounded-lg border cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border }}
              title="Ajuster la physique d'écartement des nœuds"
            >
              Physique ({physicsStrength})
            </button>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer" style={{ borderColor: theme.border }}>
              <input
                type="checkbox"
                checked={showTagLinks}
                onChange={(e) => setShowTagLinks(e.target.checked)}
                className="accent-rose-500"
              />
              <span>Liens #tags partagés</span>
            </label>

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border }}
              title="Zoom -"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.border }}
              title="Zoom +"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/10 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[460px] overflow-hidden select-none" style={{ background: theme.editorBg }}>
          <svg
            viewBox="0 0 880 520"
            className="w-full h-full cursor-grab active:cursor-grabbing"
            onPointerMove={(e) => {
              if (!draggingId) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 880;
              const y = ((e.clientY - rect.top) / rect.height) * 520;
              setDragPositions((p) => ({
                ...p,
                [draggingId]: { x: Math.max(40, Math.min(840, x)), y: Math.max(40, Math.min(480, y)) },
              }));
            }}
            onPointerUp={() => setDraggingId(null)}
          >
            <defs>
              <marker id="kgArrow" markerWidth="7" markerHeight="7" refX="14" refY="3.5" orient="auto">
                <polygon points="0 0, 7 3.5, 0 7" fill={theme.accent} />
              </marker>
            </defs>

            <g transform={`translate(${440 * (1 - zoom)}, ${260 * (1 - zoom)}) scale(${zoom})`}>
              {edges.map((e, idx) => {
                const a = nodeMap.get(e.from);
                const b = nodeMap.get(e.to);
                if (!a || !b) return null;
                const emphasized = hoveredId && (e.from === hoveredId || e.to === hoveredId);
                return (
                  <line
                    key={idx}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={e.kind === 'wiki' ? theme.accent : theme.muted}
                    strokeOpacity={emphasized ? 0.95 : e.kind === 'wiki' ? 0.55 : 0.22}
                    strokeWidth={e.kind === 'wiki' ? (emphasized ? 2.6 : 1.7) : 1}
                    strokeDasharray={e.kind === 'tag' ? '4 4' : undefined}
                    markerEnd={e.kind === 'wiki' ? 'url(#kgArrow)' : undefined}
                  />
                );
              })}

              {nodes.map((n) => {
                const isActive = n.id === activeNoteId;
                const isHov = n.id === hoveredId;
                const radius = Math.min(20, 8 + n.degree * 2);
                const isOrphan = n.degree === 0;
                return (
                  <g
                    key={n.id}
                    className="cursor-pointer"
                    onPointerDown={(ev) => {
                      ev.stopPropagation();
                      setDraggingId(n.id);
                    }}
                    onMouseEnter={() => setHoveredId(n.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onDoubleClick={() => {
                      onSelectNote(n.id);
                      onClose();
                    }}
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={radius + (isActive || isHov ? 3 : 0)}
                      fill={isActive ? theme.accent : isOrphan ? theme.cardBg : theme.sidebarBg}
                      stroke={isActive || isHov ? '#ffffff' : isOrphan ? theme.muted : theme.accent}
                      strokeWidth={isActive ? 2.5 : 1.8}
                    />
                    <text
                      x={n.x}
                      y={n.y + radius + 13}
                      textAnchor="middle"
                      fill={isActive || isHov ? theme.heading : theme.text}
                      fontSize={11}
                      fontWeight={isActive || isHov ? 700 : 500}
                    >
                      {n.title.length > 22 ? `${n.title.slice(0, 21)}…` : n.title}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {hovered && (
            <div
              className="absolute bottom-3 left-3 px-3 py-2 rounded-xl border shadow-lg pointer-events-none max-w-xs"
              style={{ background: theme.cardBg, borderColor: theme.border }}
            >
              <div className="font-bold flex items-center gap-1.5" style={{ color: theme.heading }}>
                <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                {hovered.title}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: theme.muted }}>
                {hovered.degree} connexion(s) · Double-cliquez pour ouvrir
              </div>
              {hovered.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {hovered.tags.slice(0, 4).map((t) => (
                    <span
                      key={t}
                      className="px-1.5 py-0.5 rounded text-[10px]"
                      style={{ background: theme.accentSoft, color: theme.accent }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div
            className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg border text-[11px]"
            style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
          >
            Glissez les nœuds · Double-cliquez sur une note pour l’ouvrir
          </div>
        </div>
      </div>
    </div>
  );
};

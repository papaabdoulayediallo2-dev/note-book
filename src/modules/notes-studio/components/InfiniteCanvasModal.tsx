import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Download,
  FileCode,
  FileText,
  Image as ImageIcon,
  Layers,
  ListTree,
  Maximize,
  Plus,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { NoteRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export type CanvasNodeKind = 'text' | 'note' | 'image' | 'pdf' | 'group';

export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  label: string;
  text?: string;
  noteId?: string;
  mediaUrl?: string;
}

export interface CanvasEdge {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

export interface InfiniteCanvasDoc {
  id: string;
  name: string;
  panX: number;
  panY: number;
  zoom: number;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export function createStarterCanvas(): InfiniteCanvasDoc {
  return {
    id: 'canvas_main',
    name: 'Canvas Architecture & Idées',
    panX: 60,
    panY: 40,
    zoom: 1,
    nodes: [
      {
        id: 'cn_grp1',
        kind: 'group',
        x: 20,
        y: 20,
        width: 580,
        height: 280,
        color: '#ef4444',
        label: 'Zone Idéation',
      },
      {
        id: 'cn_txt1',
        kind: 'text',
        x: 50,
        y: 75,
        width: 240,
        height: 150,
        label: 'Carte libre',
        text: 'Glissez les cartes librement, zoomez, ajoutez des notes interactives ou reliez-les par des flèches !',
      },
      {
        id: 'cn_txt2',
        kind: 'text',
        x: 340,
        y: 95,
        width: 230,
        height: 140,
        color: '#38bdf8',
        label: 'Étape suivante',
        text: 'Connectez vos fiches, PDF et schémas visuellement.',
      },
    ],
    edges: [{ id: 'ce_1', fromId: 'cn_txt1', toId: 'cn_txt2', label: 'flux' }],
  };
}

interface InfiniteCanvasModalProps {
  notes: NoteRecord[];
  canvases?: InfiniteCanvasDoc[];
  theme: NotesThemePreset;
  hasActiveNote?: boolean;
  onSaveCanvases: (next: InfiniteCanvasDoc[]) => Promise<void>;
  onUpdateNoteContent: (note: NoteRecord, nextContent: string) => Promise<void>;
  onInsertMarkdownIntoNote?: (md: string) => void;
  onInsertImageIntoNote?: (name: string, dataUrl: string) => Promise<void>;
  onClose: () => void;
}

function escSvgXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCanvasSvgExport(doc: InfiniteCanvasDoc, notes: NoteRecord[], theme: NotesThemePreset): string {
  if (doc.nodes.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320" style="background:${theme.appBg}"></svg>`;
  }
  const minX = Math.min(...doc.nodes.map((n) => n.x)) - 40;
  const minY = Math.min(...doc.nodes.map((n) => n.y)) - 40;
  const maxX = Math.max(...doc.nodes.map((n) => n.x + n.width)) + 40;
  const maxY = Math.max(...doc.nodes.map((n) => n.y + n.height)) + 40;
  const width = Math.max(400, maxX - minX);
  const height = Math.max(280, maxY - minY);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" style="background:${theme.appBg};font-family:Inter,Segoe UI,sans-serif;">`,
    `<defs><marker id="canvasArr" markerWidth="10" markerHeight="10" refX="7" refY="3.5" orient="auto"><polygon points="0 0, 8 3.5, 0 7" fill="${theme.accent}"/></marker></defs>`,
  ];

  // Groups in background first
  for (const node of doc.nodes.filter((n) => n.kind === 'group')) {
    parts.push(
      `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="12" fill="rgba(255,255,255,0.03)" stroke="${node.color || theme.border}" stroke-width="2" stroke-dasharray="6 4"/>`,
      `<text x="${node.x + 12}" y="${node.y + 22}" fill="${theme.heading}" font-size="13" font-weight="700">${escSvgXml(node.label)}</text>`,
    );
  }

  // Edges
  for (const edge of doc.edges) {
    const a = doc.nodes.find((n) => n.id === edge.fromId);
    const b = doc.nodes.find((n) => n.id === edge.toId);
    if (!a || !b) continue;
    const x1 = a.x + a.width / 2;
    const y1 = a.y + a.height / 2;
    const x2 = b.x + b.width / 2;
    const y2 = b.y + b.height / 2;
    const cx = (x1 + x2) / 2;
    parts.push(`<path d="M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}" fill="none" stroke="${theme.accent}" stroke-width="2.2" marker-end="url(#canvasArr)"/>`);
    if (edge.label) {
      parts.push(`<text x="${cx}" y="${(y1 + y2) / 2 - 6}" text-anchor="middle" fill="${theme.heading}" font-size="11">${escSvgXml(edge.label)}</text>`);
    }
  }

  // Foreground cards
  for (const node of doc.nodes.filter((n) => n.kind !== 'group')) {
    const linked = node.kind === 'note' ? notes.find((n) => n.id === node.noteId) : undefined;
    const title = linked ? linked.title : node.label;
    const body = linked ? (linked.is_locked ? '[Note chiffrée]' : linked.content.slice(0, 140)) : (node.text ?? '');
    parts.push(
      `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="12" fill="${theme.cardBg}" stroke="${node.color || theme.border}" stroke-width="2"/>`,
      `<rect x="${node.x}" y="${node.y}" width="${node.width}" height="28" rx="10" fill="${theme.sidebarBg}"/>`,
      `<text x="${node.x + 12}" y="${node.y + 18}" fill="${theme.heading}" font-size="12" font-weight="700">${escSvgXml(title.slice(0, 34))}</text>`,
    );
    const bodyLines = body.split(/\r?\n/).slice(0, 5);
    bodyLines.forEach((ln, li) => {
      parts.push(
        `<text x="${node.x + 12}" y="${node.y + 46 + li * 16}" fill="${theme.text}" font-size="11">${escSvgXml(ln.slice(0, 42))}</text>`,
      );
    });
  }

  parts.push('</svg>');
  return parts.join('');
}

function buildCanvasMarkdownOutline(doc: InfiniteCanvasDoc, notes: NoteRecord[]): string {
  const nonGroup = doc.nodes.filter((n) => n.kind !== 'group');
  const groups = doc.nodes.filter((n) => n.kind === 'group');
  const inDegree = new Map<string, number>();
  const children = new Map<string, Array<{ toId: string; label?: string }>>();

  for (const n of nonGroup) inDegree.set(n.id, 0);
  for (const e of doc.edges) {
    if (!inDegree.has(e.fromId) || !inDegree.has(e.toId)) continue;
    inDegree.set(e.toId, (inDegree.get(e.toId) ?? 0) + 1);
    const arr = children.get(e.fromId) ?? [];
    arr.push({ toId: e.toId, label: e.label });
    children.set(e.fromId, arr);
  }

  const visited = new Set<string>();
  const lines: string[] = [`# ${doc.name}`, ''];

  const renderNodeBranch = (nodeId: string, depth: number, viaLabel?: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = doc.nodes.find((n) => n.id === nodeId);
    if (!node || node.kind === 'group') return;
    const linked = node.kind === 'note' ? notes.find((n) => n.id === node.noteId) : undefined;
    const title = linked ? `[[${linked.title}]]` : node.label;
    const indent = '  '.repeat(depth);
    const edgePrefix = viaLabel ? `*(${viaLabel})* ` : '';
    lines.push(`${indent}- ${edgePrefix}**${title}**`);
    const bodyText = linked
      ? (linked.is_locked ? '' : linked.content.split(/\r?\n/).find((l) => l.trim()) ?? '')
      : (node.text ?? '').trim();
    if (bodyText) {
      lines.push(`${indent}  > ${bodyText.slice(0, 180)}`);
    }
    for (const ch of children.get(nodeId) ?? []) {
      renderNodeBranch(ch.toId, depth + 1, ch.label);
    }
  };

  for (const grp of groups) {
    lines.push(`## ${grp.label}`);
    const inside = nonGroup.filter(
      (n) => n.x >= grp.x && n.x <= grp.x + grp.width && n.y >= grp.y && n.y <= grp.y + grp.height,
    );
    const roots = inside.filter((n) => (inDegree.get(n.id) ?? 0) === 0);
    for (const r of roots.length > 0 ? roots : inside) renderNodeBranch(r.id, 0);
    lines.push('');
  }

  const remainingRoots = nonGroup.filter((n) => !visited.has(n.id) && (inDegree.get(n.id) ?? 0) === 0);
  if (remainingRoots.length > 0) {
    if (groups.length > 0) lines.push('## Autres éléments');
    for (const r of remainingRoots) renderNodeBranch(r.id, 0);
  }
  for (const n of nonGroup) {
    if (!visited.has(n.id)) renderNodeBranch(n.id, 0);
  }
  return lines.join('\n');
}

export const InfiniteCanvasModal: React.FC<InfiniteCanvasModalProps> = ({
  notes,
  canvases,
  theme,
  hasActiveNote = false,
  onSaveCanvases,
  onUpdateNoteContent,
  onInsertMarkdownIntoNote,
  onInsertImageIntoNote,
  onClose,
}) => {
  const [localCanvases, setLocalCanvases] = useState<InfiniteCanvasDoc[]>(() =>
    canvases && canvases.length > 0 ? canvases : [createStarterCanvas()],
  );
  const docs = canvases && canvases.length > 0 ? canvases : localCanvases;
  const [activeId, setActiveId] = useState<string>(docs[0]?.id ?? 'canvas_main');
  const doc = useMemo(() => docs.find((d) => d.id === activeId) ?? docs[0], [docs, activeId]);

  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [pickNoteModal, setPickNoteModal] = useState(false);
  const dragRef = useRef<{
    type: 'pan' | 'node' | 'resize';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const commitDoc = (updater: (cur: InfiniteCanvasDoc) => InfiniteCanvasDoc) => {
    const next = docs.map((d) => (d.id === doc.id ? updater(d) : d));
    setLocalCanvases(next);
    onSaveCanvases(next).catch(() => {});
  };

  const addNode = (kind: CanvasNodeKind, extra: Partial<CanvasNode> = {}) => {
    const id = `cn_${Date.now().toString(36)}`;
    const node: CanvasNode = {
      id,
      kind,
      x: Math.round((-doc.panX + 180 + Math.random() * 80) / doc.zoom),
      y: Math.round((-doc.panY + 120 + Math.random() * 80) / doc.zoom),
      width: kind === 'group' ? 420 : kind === 'note' ? 300 : 250,
      height: kind === 'group' ? 280 : kind === 'note' ? 220 : 160,
      label:
        kind === 'group'
          ? 'Nouveau groupe'
          : kind === 'image'
          ? 'Image Canvas'
          : kind === 'pdf'
          ? 'Document PDF'
          : 'Carte Markdown',
      text: kind === 'text' ? 'Contenu de la carte...' : undefined,
      ...extra,
    };
    commitDoc((cur) => ({
      ...cur,
      nodes: kind === 'group' ? [node, ...cur.nodes] : [...cur.nodes, node],
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3">
      <div
        className="w-full max-w-7xl h-[90vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col text-xs"
        style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Top Canvas Toolbar */}
        <div className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0" style={{ background: theme.sidebarBg, borderColor: theme.border }}>
          <div className="flex items-center gap-2 flex-wrap">
            <Layers className="w-4 h-4" style={{ color: theme.accent }} />
            <span className="font-bold text-sm" style={{ color: theme.heading }}>Tableau Blanc Infini (Canvas)</span>
            {docs.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveId(d.id)}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer"
                style={{
                  background: d.id === doc.id ? theme.accentSoft : 'transparent',
                  borderColor: d.id === doc.id ? theme.accent : theme.border,
                  color: d.id === doc.id ? theme.accent : theme.text,
                }}
              >
                {d.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const nd: InfiniteCanvasDoc = {
                  ...createStarterCanvas(),
                  id: `canvas_${Date.now().toString(36)}`,
                  name: `Canvas ${docs.length + 1}`,
                };
                const next = [...docs, nd];
                setLocalCanvases(next);
                onSaveCanvases(next).catch(() => {});
                setActiveId(nd.id);
              }}
              className="px-2 py-1 rounded-lg border border-dashed text-[11px] cursor-pointer"
              style={{ borderColor: theme.border, color: theme.accent }}
            >
              + Tableau
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button type="button" onClick={() => addNode('text')} className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer" style={{ borderColor: theme.border }}>
              <StickyNote className="w-3.5 h-3.5" style={{ color: theme.accent }} /> + Carte
            </button>
            <button type="button" onClick={() => setPickNoteModal(true)} className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer" style={{ borderColor: theme.border }}>
              <FileText className="w-3.5 h-3.5" style={{ color: theme.accent }} /> + Note interactive
            </button>
            <button
              type="button"
              onClick={() => {
                const url = window.prompt('URL de l’image (https://... ou data:image/...):', 'https://');
                if (url && url.trim().length > 6) addNode('image', { mediaUrl: url.trim() });
              }}
              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <ImageIcon className="w-3.5 h-3.5" /> + Image
            </button>
            <button
              type="button"
              onClick={() => {
                const url = window.prompt('URL du document PDF :', 'https://');
                if (url && url.trim().length > 6) addNode('pdf', { mediaUrl: url.trim() });
              }}
              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <Plus className="w-3.5 h-3.5" /> + PDF
            </button>
            <button type="button" onClick={() => addNode('group')} className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer" style={{ borderColor: theme.border }}>
              <Box className="w-3.5 h-3.5" /> + Groupe
            </button>

            <div className="w-px h-4 mx-1" style={{ background: theme.border }} />

            <button
              type="button"
              onClick={() => {
                const svg = buildCanvasSvgExport(doc, notes, theme);
                const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${doc.name.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_')}.svg`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border }}
              title="Télécharger le Canvas en vecteur SVG"
            >
              <FileCode className="w-3.5 h-3.5" /> SVG
            </button>

            <button
              type="button"
              onClick={() => {
                const svg = buildCanvasSvgExport(doc, notes, theme);
                const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
                const svgUrl = URL.createObjectURL(svgBlob);
                const img = new Image();
                img.onload = async () => {
                  const cv = document.createElement('canvas');
                  cv.width = img.width * 2;
                  cv.height = img.height * 2;
                  const ctx = cv.getContext('2d');
                  if (ctx) {
                    ctx.scale(2, 2);
                    ctx.drawImage(img, 0, 0);
                    const pngUrl = cv.toDataURL('image/png');
                    if (hasActiveNote && onInsertImageIntoNote) {
                      await onInsertImageIntoNote(`${doc.name.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_')}.png`, pngUrl);
                    } else {
                      const a = document.createElement('a');
                      a.href = pngUrl;
                      a.download = `${doc.name.replace(/[^A-Za-z0-9À-ÿ_-]+/g, '_')}.png`;
                      a.click();
                    }
                  }
                  URL.revokeObjectURL(svgUrl);
                };
                img.src = svgUrl;
              }}
              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.accent }}
              title={hasActiveNote ? 'Exporter en PNG et insérer dans la note active' : 'Télécharger en image PNG haute résolution'}
            >
              <Download className="w-3.5 h-3.5" /> {hasActiveNote ? 'PNG → Note' : 'PNG'}
            </button>

            <button
              type="button"
              onClick={() => {
                const md = buildCanvasMarkdownOutline(doc, notes);
                if (hasActiveNote && onInsertMarkdownIntoNote) {
                  onInsertMarkdownIntoNote(md);
                  onClose();
                } else {
                  void navigator.clipboard?.writeText(md).catch(() => {});
                  window.alert('Plan Markdown généré et copié dans le presse-papiers !');
                }
              }}
              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: '#10b981', color: '#10b981' }}
              title="Convertir les cartes et flèches en plan Markdown hiérarchique"
            >
              <ListTree className="w-3.5 h-3.5" /> Plan → Note
            </button>

            <div className="w-px h-4 mx-1" style={{ background: theme.border }} />

            <button
              type="button"
              onClick={() => commitDoc((c) => ({ ...c, zoom: Math.max(0.35, Number((c.zoom - 0.15).toFixed(2))) }))}
              className="p-1 rounded border cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-10 text-center font-mono">{Math.round(doc.zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => commitDoc((c) => ({ ...c, zoom: Math.min(2, Number((c.zoom + 0.15).toFixed(2))) }))}
              className="p-1 rounded border cursor-pointer"
              style={{ borderColor: theme.border }}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => commitDoc((c) => ({ ...c, panX: 60, panY: 40, zoom: 1 }))}
              className="p-1 rounded border cursor-pointer"
              style={{ borderColor: theme.border }}
              title="Recentrer vue"
            >
              <Maximize className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Spatial Infinite Surface */}
        <div
          className="relative flex-1 overflow-hidden select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundImage: `radial-gradient(${theme.border} 1.25px, transparent 1.25px)`,
            backgroundSize: `${24 * doc.zoom}px ${24 * doc.zoom}px`,
            backgroundPosition: `${doc.panX}px ${doc.panY}px`,
          }}
          onWheel={(e) => {
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            commitDoc((c) => ({ ...c, zoom: Math.max(0.35, Math.min(2, Number((c.zoom + delta).toFixed(2)))) }));
          }}
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) return;
            dragRef.current = {
              type: 'pan',
              startClientX: e.clientX,
              startClientY: e.clientY,
              origX: doc.panX,
              origY: doc.panY,
            };
          }}
          onMouseMove={(e) => {
            const d = dragRef.current;
            if (!d) return;
            const dx = e.clientX - d.startClientX;
            const dy = e.clientY - d.startClientY;
            if (d.type === 'pan') {
              commitDoc((c) => ({ ...c, panX: d.origX + dx, panY: d.origY + dy }));
            } else if (d.type === 'node' && d.nodeId) {
              commitDoc((c) => ({
                ...c,
                nodes: c.nodes.map((n) =>
                  n.id === d.nodeId ? { ...n, x: Math.round(d.origX + dx / doc.zoom), y: Math.round(d.origY + dy / doc.zoom) } : n,
                ),
              }));
            } else if (d.type === 'resize' && d.nodeId) {
              commitDoc((c) => ({
                ...c,
                nodes: c.nodes.map((n) =>
                  n.id === d.nodeId
                    ? { ...n, width: Math.max(160, Math.round(d.origX + dx / doc.zoom)), height: Math.max(100, Math.round(d.origY + dy / doc.zoom)) }
                    : n,
                ),
              }));
            }
          }}
          onMouseUp={() => {
            dragRef.current = null;
          }}
        >
          {/* Transform Container */}
          <div
            style={{
              transform: `translate(${doc.panX}px, ${doc.panY}px) scale(${doc.zoom})`,
              transformOrigin: '0 0',
              position: 'absolute',
              inset: 0,
              overflow: 'visible',
            }}
          >
            {/* SVG Edges Layer */}
            <svg style={{ position: 'absolute', left: -3000, top: -3000, width: 6000, height: 6000, pointerEvents: 'none' }} viewBox="-3000 -3000 6000 6000">
              {doc.edges.map((edge) => {
                const a = doc.nodes.find((n) => n.id === edge.fromId);
                const b = doc.nodes.find((n) => n.id === edge.toId);
                if (!a || !b) return null;
                const x1 = a.x + a.width / 2;
                const y1 = a.y + a.height / 2;
                const x2 = b.x + b.width / 2;
                const y2 = b.y + b.height / 2;
                const cx = (x1 + x2) / 2;
                return (
                  <g key={edge.id}>
                    <path
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={theme.accent}
                      strokeWidth={2.5}
                    />
                    <circle cx={x2} cy={y2} r={4.5} fill={theme.accent} />
                    {edge.label && (
                      <text x={cx} y={(y1 + y2) / 2 - 6} textAnchor="middle" fill={theme.heading} fontSize="11">
                        {edge.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Nodes */}
            {doc.nodes.map((node) => {
              const linkedNote = node.kind === 'note' ? notes.find((n) => n.id === node.noteId) : undefined;
              return (
                <div
                  key={node.id}
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    height: node.height,
                    background: node.kind === 'group' ? 'rgba(255,255,255,0.02)' : theme.cardBg,
                    borderColor: connectFromId === node.id ? '#10b981' : node.color || theme.border,
                    borderStyle: node.kind === 'group' ? 'dashed' : 'solid',
                    borderWidth: 2,
                    zIndex: node.kind === 'group' ? 1 : 10,
                  }}
                  className="rounded-xl shadow-xl flex flex-col overflow-hidden"
                >
                  {/* Node Header (Drag here) */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      dragRef.current = {
                        type: 'node',
                        nodeId: node.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                      };
                    }}
                    className="px-2.5 py-1.5 border-b flex items-center justify-between gap-1.5 cursor-move shrink-0"
                    style={{ borderColor: theme.border, background: theme.sidebarBg }}
                  >
                    <input
                      type="text"
                      value={linkedNote ? linkedNote.title : node.label}
                      readOnly={Boolean(linkedNote)}
                      onChange={(e) =>
                        commitDoc((c) => ({
                          ...c,
                          nodes: c.nodes.map((n) => (n.id === node.id ? { ...n, label: e.target.value } : n)),
                        }))
                      }
                      className="bg-transparent font-bold text-[11px] outline-none truncate flex-1"
                      style={{ color: theme.heading }}
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!connectFromId) setConnectFromId(node.id);
                          else if (connectFromId === node.id) setConnectFromId(null);
                          else {
                            const lbl = window.prompt('Libellé de la flèche (optionnel) :', '') ?? '';
                            commitDoc((c) => ({
                              ...c,
                              edges: [
                                ...c.edges,
                                { id: `ce_${Date.now()}`, fromId: connectFromId, toId: node.id, label: lbl.trim() || undefined },
                              ],
                            }));
                            setConnectFromId(null);
                          }
                        }}
                        className="px-1.5 py-0.5 rounded border text-[10px] cursor-pointer"
                        style={{
                          borderColor: connectFromId === node.id ? '#10b981' : theme.border,
                          color: connectFromId === node.id ? '#10b981' : theme.accent,
                        }}
                        title="Relier par flèche"
                      >
                        {connectFromId ? (connectFromId === node.id ? 'Annuler' : '→ Lier ici') : '↗'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commitDoc((c) => ({
                            ...c,
                            nodes: c.nodes.filter((n) => n.id !== node.id),
                            edges: c.edges.filter((e) => e.fromId !== node.id && e.toId !== node.id),
                          }))
                        }
                        className="p-0.5 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Node Content */}
                  {node.kind === 'note' && linkedNote ? (
                    <textarea
                      value={linkedNote.is_locked ? '🔒 Note chiffrée' : linkedNote.content}
                      readOnly={linkedNote.is_locked || linkedNote.is_read_only}
                      onChange={(e) => {
                        void onUpdateNoteContent(linkedNote, e.target.value);
                      }}
                      className="flex-1 w-full p-2.5 bg-transparent outline-none resize-none text-[11px] leading-relaxed"
                      style={{ color: theme.text }}
                    />
                  ) : node.kind === 'image' && node.mediaUrl ? (
                    <img src={node.mediaUrl} alt={node.label} className="flex-1 w-full h-full object-contain bg-black/20" />
                  ) : node.kind === 'pdf' && node.mediaUrl ? (
                    <iframe src={node.mediaUrl} title={node.label} className="flex-1 w-full h-full bg-white" />
                  ) : node.kind === 'text' ? (
                    <textarea
                      value={node.text ?? ''}
                      onChange={(e) =>
                        commitDoc((c) => ({
                          ...c,
                          nodes: c.nodes.map((n) => (n.id === node.id ? { ...n, text: e.target.value } : n)),
                        }))
                      }
                      className="flex-1 w-full p-2.5 bg-transparent outline-none resize-none text-[11px]"
                      style={{ color: theme.text }}
                    />
                  ) : null}

                  {/* Resize Corner Handle */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      dragRef.current = {
                        type: 'resize',
                        nodeId: node.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: node.width,
                        origY: node.height,
                      };
                    }}
                    className="absolute right-0 bottom-0 w-3.5 h-3.5 cursor-nwse-resize opacity-50 hover:opacity-100"
                    style={{ borderRight: `3px solid ${theme.accent}`, borderBottom: `3px solid ${theme.accent}` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Note Picker for Canvas */}
      {pickNoteModal && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4" onClick={() => setPickNoteModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl border p-4 space-y-2 text-xs" style={{ background: theme.cardBg, borderColor: theme.border }}>
            <div className="font-bold text-sm" style={{ color: theme.heading }}>Placer une note interactive sur le Canvas</div>
            <div className="max-h-72 overflow-y-auto space-y-1">
              {notes
                .filter((n) => !n.is_trashed && !n.is_locked)
                .map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      addNode('note', { noteId: n.id, label: n.title || 'Note' });
                      setPickNoteModal(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg border hover:opacity-85 cursor-pointer"
                    style={{ borderColor: theme.border, background: theme.appBg }}
                  >
                    {n.icon ? `${n.icon} ` : ''}{n.title || 'Sans titre'}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

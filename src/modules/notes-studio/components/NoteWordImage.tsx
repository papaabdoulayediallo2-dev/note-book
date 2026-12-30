import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Move,
  PanelLeft,
  PanelRight,
  RotateCcw,
} from 'lucide-react';
import {
  computeWindowResize,
  WINDOW_RESIZE_HANDLES,
  type NoteImageAlign,
  type NoteImageMeta,
  type NoteImageWrap,
  type ResizeHandleDir,
} from '../utils/markdownEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

const HANDLE_LAYOUT_CLASS: Record<ResizeHandleDir, string> = {
  nw: '-top-1.5 -left-1.5 w-3 h-3 rounded-sm cursor-nwse-resize',
  n: '-top-1 left-4 right-4 h-2 cursor-ns-resize flex items-center justify-center',
  ne: '-top-1.5 -right-1.5 w-3 h-3 rounded-sm cursor-nesw-resize',
  e: '-right-1 top-4 bottom-4 w-2 cursor-ew-resize flex items-center justify-center',
  se: '-bottom-1.5 -right-1.5 w-3 h-3 rounded-sm cursor-nwse-resize',
  s: '-bottom-1 left-4 right-4 h-2 cursor-ns-resize flex items-center justify-center',
  sw: '-bottom-1.5 -left-1.5 w-3 h-3 rounded-sm cursor-nesw-resize',
  w: '-left-1 top-4 bottom-4 w-2 cursor-ew-resize flex items-center justify-center',
};

interface NoteWordImageProps {
  meta: NoteImageMeta;
  resolvedSrc: string;
  readOnly?: boolean;
  theme: NotesThemePreset;
  onUpdateLayout?: (patch: Partial<NoteImageMeta>) => void;
  onRequestLoad?: () => void;
}

export const NoteWordImage: React.FC<NoteWordImageProps> = ({
  meta,
  resolvedSrc,
  readOnly = false,
  theme,
  onUpdateLayout,
  onRequestLoad,
}) => {
  const [hovered, setHovered] = useState(false);
  const [localBox, setLocalBox] = useState<{
    widthPct: number;
    heightPx: number | null;
    x: number;
    y: number;
  } | null>(null);
  const dragRef = useRef<{
    kind: 'move' | 'resize';
    dir?: ResizeHandleDir;
    startX: number;
    startY: number;
    origWPct: number;
    origHPx: number | null;
    origRenderedW: number;
    origRenderedH: number;
    origX: number;
    origY: number;
    containerWidth: number;
  } | null>(null);

  const wPct = localBox ? localBox.widthPct : meta.widthPct;
  const hPx = localBox ? localBox.heightPx : (meta.heightPx ?? null);
  const xPx = localBox ? localBox.x : meta.x;
  const yPx = localBox ? localBox.y : meta.y;

  const containerStyle: React.CSSProperties = {
    width: `${wPct}%`,
    maxWidth: '100%',
    position: 'relative',
    zIndex: meta.wrap === 'free' ? 20 : 1,
  };

  if (meta.wrap === 'float-left') {
    containerStyle.float = 'left';
    containerStyle.margin = '4px 16px 10px 0';
  } else if (meta.wrap === 'float-right') {
    containerStyle.float = 'right';
    containerStyle.margin = '4px 0 10px 16px';
  } else if (meta.wrap === 'free') {
    containerStyle.transform = `translate(${xPx}px, ${yPx}px)`;
    containerStyle.margin = '8px 0';
  } else {
    containerStyle.margin =
      meta.align === 'left'
        ? '10px auto 10px 0'
        : meta.align === 'right'
        ? '10px 0 10px auto'
        : '10px auto';
  }

  const startMove = (e: React.MouseEvent) => {
    if (readOnly || !onUpdateLayout) return;
    e.preventDefault();
    dragRef.current = {
      kind: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origWPct: meta.widthPct,
      origHPx: meta.heightPx ?? null,
      origRenderedW: 300,
      origRenderedH: 200,
      origX: meta.x,
      origY: meta.y,
      containerWidth: 600,
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const nx = Math.round(dragRef.current.origX + (ev.clientX - dragRef.current.startX));
      const ny = Math.round(dragRef.current.origY + (ev.clientY - dragRef.current.startY));
      setLocalBox({
        widthPct: dragRef.current.origWPct,
        heightPx: dragRef.current.origHPx,
        x: nx,
        y: ny,
      });
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (!dragRef.current) return;
      const nx = Math.round(dragRef.current.origX + (ev.clientX - dragRef.current.startX));
      const ny = Math.round(dragRef.current.origY + (ev.clientY - dragRef.current.startY));
      dragRef.current = null;
      setLocalBox(null);
      onUpdateLayout({ wrap: 'free', x: nx, y: ny });
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResize = (dir: ResizeHandleDir) => (e: React.MouseEvent) => {
    if (readOnly || !onUpdateLayout) return;
    e.preventDefault();
    e.stopPropagation();
    const figEl = (e.currentTarget as HTMLElement).closest('figure');
    const imgEl = figEl?.querySelector('img');
    const parentEl = figEl?.parentElement;
    const parentW = parentEl?.clientWidth || 720;
    dragRef.current = {
      kind: 'resize',
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origWPct: meta.widthPct,
      origHPx: meta.heightPx ?? null,
      origRenderedW: imgEl?.clientWidth || figEl?.clientWidth || 320,
      origRenderedH: imgEl?.clientHeight || figEl?.clientHeight || 220,
      origX: meta.x,
      origY: meta.y,
      containerWidth: parentW,
    };

    const computeNext = (ev: MouseEvent) => {
      const d = dragRef.current!;
      return computeWindowResize({
        dir: d.dir!,
        dx: ev.clientX - d.startX,
        dy: ev.clientY - d.startY,
        origWidthPct: d.origWPct,
        origHeightPx: d.origHPx,
        origRenderedW: d.origRenderedW,
        origRenderedH: d.origRenderedH,
        containerWidth: d.containerWidth,
        origX: d.origX,
        origY: d.origY,
        wrap: meta.wrap,
        freeAspect: ev.shiftKey,
      });
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      setLocalBox(computeNext(ev));
    };
    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (!dragRef.current) return;
      const next = computeNext(ev);
      dragRef.current = null;
      setLocalBox(null);
      onUpdateLayout({
        widthPct: next.widthPct,
        heightPx: next.heightPx,
        ...(meta.wrap === 'free' ? { x: next.x, y: next.y } : {}),
      });
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <figure
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        ...containerStyle,
        borderColor: hovered && !readOnly ? theme.accent : theme.border,
      }}
      className="group rounded-xl border p-1.5 transition-shadow select-none"
    >
      {!readOnly && onUpdateLayout && hovered && (
        <div
          className="absolute -top-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 px-1.5 py-1 rounded-lg border shadow-xl text-[10px] whitespace-nowrap"
          style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
        >
          {(
            [
              { align: 'left' as NoteImageAlign, icon: <AlignLeft className="w-3 h-3" />, title: 'Aligner à gauche' },
              { align: 'center' as NoteImageAlign, icon: <AlignCenter className="w-3 h-3" />, title: 'Centrer' },
              { align: 'right' as NoteImageAlign, icon: <AlignRight className="w-3 h-3" />, title: 'Aligner à droite' },
            ] as const
          ).map((a) => (
            <button
              key={a.align}
              type="button"
              onClick={() => onUpdateLayout({ wrap: 'inline', align: a.align, x: 0, y: 0 })}
              title={a.title}
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: meta.wrap === 'inline' && meta.align === a.align ? theme.accent : theme.text }}
            >
              {a.icon}
            </button>
          ))}
          <span style={{ color: theme.border }}>|</span>
          {(
            [
              { wrap: 'float-left' as NoteImageWrap, icon: <PanelLeft className="w-3 h-3" />, title: 'Habillage Word : Image à gauche du texte' },
              { wrap: 'float-right' as NoteImageWrap, icon: <PanelRight className="w-3 h-3" />, title: 'Habillage Word : Image à droite du texte' },
            ] as const
          ).map((w) => (
            <button
              key={w.wrap}
              type="button"
              onClick={() => onUpdateLayout({ wrap: w.wrap, x: 0, y: 0 })}
              title={w.title}
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
              style={{ color: meta.wrap === w.wrap ? theme.accent : theme.text }}
            >
              {w.icon}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={startMove}
            title="Poser librement (glisser à votre guise)"
            className="px-1.5 py-0.5 rounded hover:bg-white/10 cursor-move inline-flex items-center gap-1 font-semibold"
            style={{ color: meta.wrap === 'free' ? theme.accent : theme.text }}
          >
            <Move className="w-3 h-3" /> Libre
          </button>
          {meta.wrap === 'free' && (
            <button
              type="button"
              onClick={() => onUpdateLayout({ wrap: 'inline', align: 'center', x: 0, y: 0 })}
              title="Réinitialiser la position"
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          {hPx != null && (
            <button
              type="button"
              onClick={() => onUpdateLayout({ heightPx: null })}
              title="Rétablir le ratio naturel de l'image"
              className="px-1.5 py-0.5 rounded hover:bg-white/10 cursor-pointer font-semibold"
              style={{ color: theme.accent }}
            >
              Ratio
            </button>
          )}
          <span className="px-1 opacity-75 font-mono">
            {wPct}%{hPx != null ? ` × ${hPx}px` : ''}
          </span>
        </div>
      )}

      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={meta.alt}
          draggable={false}
          onMouseDown={meta.wrap === 'free' || (!readOnly && onUpdateLayout) ? startMove : undefined}
          className="w-full rounded-lg block"
          style={{
            cursor: !readOnly && onUpdateLayout ? 'grab' : 'default',
            height: hPx != null ? `${hPx}px` : 'auto',
            objectFit: hPx != null ? 'fill' : 'contain',
          }}
          title={!readOnly && onUpdateLayout ? 'Glissez pour déplacer ou redimensionnez depuis les bords/coins' : meta.alt}
        />
      ) : (
        <button
          type="button"
          onClick={onRequestLoad}
          className="w-full py-6 text-xs rounded-lg border border-dashed cursor-pointer"
          style={{ borderColor: theme.border, color: theme.accent }}
        >
          Charger l’image « {meta.alt} »
        </button>
      )}

      {!readOnly &&
        onUpdateLayout &&
        WINDOW_RESIZE_HANDLES.map((h) => {
          const isCorner = h.dir.length === 2;
          return (
            <div
              key={h.dir}
              onMouseDown={startResize(h.dir)}
              title={`${h.title} (Shift = format libre)`}
              className={`absolute z-20 opacity-0 group-hover:opacity-100 transition-opacity ${HANDLE_LAYOUT_CLASS[h.dir]}`}
              style={
                isCorner
                  ? { background: '#ffffff', border: `2px solid ${theme.accent}` }
                  : undefined
              }
            >
              {!isCorner && (
                <span
                  className={
                    h.dir === 'n' || h.dir === 's' ? 'w-7 h-1.5 rounded-full' : 'h-7 w-1.5 rounded-full'
                  }
                  style={{ background: theme.accent, boxShadow: '0 0 0 1px #fff' }}
                />
              )}
            </div>
          );
        })}
    </figure>
  );
};

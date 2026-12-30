import React, { useState } from 'react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface PaneResizerProps {
  theme: NotesThemePreset;
  title?: string;
  onDragStart?: () => void;
  onDragDelta: (deltaX: number) => void;
  onReset?: () => void;
}

export const PaneResizer: React.FC<PaneResizerProps> = ({
  theme,
  title = 'Glisser pour redimensionner (double-clic pour réinitialiser)',
  onDragStart,
  onDragDelta,
  onReset,
}) => {
  const [dragging, setDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    onDragStart?.();
    setDragging(true);
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      onDragDelta(ev.clientX - startX);
    };

    const onUp = () => {
      setDragging(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      window.removeEventListener('blur', onUp);
    };

    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mouseup', onUp, true);
    window.addEventListener('blur', onUp);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      title={title}
      onPointerDown={handlePointerDown}
      onDoubleClick={(e) => {
        e.preventDefault();
        onReset?.();
      }}
      className="w-[5px] shrink-0 cursor-col-resize relative group flex items-center justify-center select-none z-10"
      style={{
        background: dragging ? theme.accentSoft : 'transparent',
      }}
    >
      <div
        className="w-px h-full transition-colors"
        style={{
          background: dragging ? theme.accent : theme.border,
        }}
      />
      <div
        className={`w-[3px] h-8 rounded-full absolute transition-opacity ${
          dragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
        }`}
        style={{ background: theme.accent }}
      />
    </div>
  );
};

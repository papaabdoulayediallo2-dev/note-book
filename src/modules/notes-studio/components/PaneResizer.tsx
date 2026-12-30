import React, { useState } from 'react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface PaneResizerProps {
  theme: NotesThemePreset;
  orientation?: 'vertical' | 'horizontal';
  title?: string;
  onDragStart?: () => void;
  onDragDelta: (deltaPx: number) => void;
  onReset?: () => void;
}

export const PaneResizer: React.FC<PaneResizerProps> = ({
  theme,
  orientation = 'vertical',
  title = 'Glisser pour redimensionner (double-clic pour réinitialiser)',
  onDragStart,
  onDragDelta,
  onReset,
}) => {
  const [dragging, setDragging] = useState(false);
  const isHoriz = orientation === 'horizontal';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startCoord = isHoriz ? e.clientY : e.clientX;
    onDragStart?.();
    setDragging(true);
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = isHoriz ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';
    document.body.classList.add('notes-resizing-active');

    const onMove = (ev: MouseEvent) => {
      onDragDelta((isHoriz ? ev.clientY : ev.clientX) - startCoord);
    };

    const onUp = () => {
      setDragging(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      document.body.classList.remove('notes-resizing-active');
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      window.removeEventListener('blur', onUp);
    };

    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mouseup', onUp, true);
    window.addEventListener('blur', onUp);
  };

  return (
    <>
      {dragging && (
        <div
          className="fixed inset-0 z-[9999]"
          style={{ cursor: isHoriz ? 'row-resize' : 'col-resize', background: 'transparent' }}
        />
      )}
      <div
        role="separator"
        aria-orientation={isHoriz ? 'horizontal' : 'vertical'}
        title={title}
        onPointerDown={handlePointerDown}
        onDoubleClick={(e) => {
          e.preventDefault();
          onReset?.();
        }}
        className={
          isHoriz
            ? 'h-[6px] w-full shrink-0 cursor-row-resize relative group flex items-center justify-center select-none z-10'
            : 'w-[6px] h-full shrink-0 cursor-col-resize relative group flex items-center justify-center select-none z-10'
        }
        style={{
          background: dragging ? theme.accentSoft : 'transparent',
        }}
      >
        <div
          className={isHoriz ? 'h-px w-full transition-colors' : 'w-px h-full transition-colors'}
          style={{
            background: dragging ? theme.accent : theme.border,
          }}
        />
        <div
          className={`${
            isHoriz ? 'h-[3px] w-8' : 'w-[3px] h-8'
          } rounded-full absolute transition-opacity ${
            dragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
          }`}
          style={{ background: theme.accent }}
        />
      </div>
    </>
  );
};

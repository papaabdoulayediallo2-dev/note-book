let lockdownRefCount = 0;
let activeCleanup: (() => void) | null = null;

/**
 * Blocks browser/developer shortcuts and the default WebView "Inspect" context menu
 * so Note-Book behaves like a locked-down native desktop application.
 */
export function installAppLockdown(): () => void {
  lockdownRefCount += 1;
  if (activeCleanup) {
    return () => {
      lockdownRefCount = Math.max(0, lockdownRefCount - 1);
      if (lockdownRefCount === 0 && activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
    };
  }

  const handleContextMenu = (e: MouseEvent) => {
    // Prevent native WebView "Inspect / Actualiser / Imprimer" browser menu,
    // without stopping propagation so React onContextMenu & NativeTextContextMenu run everywhere.
    e.preventDefault();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    // Block DevTools (F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C element inspector, Cmd+Opt+I/J on macOS)
    if (
      key === 'f12' ||
      (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
      (e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'c'))
    ) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Block browser refresh / find / print / view-source shortcuts
    if (
      key === 'f5' ||
      key === 'f3' ||
      key === 'f7' ||
      key === 'browserback' ||
      key === 'browserforward' ||
      key === 'browserrefresh' ||
      (e.altKey && (key === 'arrowleft' || key === 'arrowright'))
    ) {
      e.preventDefault();
      return;
    }

    if (ctrlOrMeta && e.shiftKey) {
      if (['r', 't', 'n', 'p', 'e', 'm', 'delete'].includes(key)) {
        e.preventDefault();
        return;
      }
    }

    if (ctrlOrMeta && !e.shiftKey && !e.altKey) {
      if (['r', 'u', 'p', 's', 'g', 'h', 'j', 'w', 't', 'o', '+', '=', '-', '_', '0'].includes(key)) {
        e.preventDefault();
        return;
      }
    }
  };

  const handleDragStart = (e: DragEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) {
      e.preventDefault();
      return;
    }
    if (target.tagName === 'IMG' || !target.closest('[draggable="true"]')) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
  };

  window.addEventListener('contextmenu', handleContextMenu, { capture: true });
  window.addEventListener('keydown', handleKeyDown, { capture: true });
  window.addEventListener('dragstart', handleDragStart, { capture: true });
  window.addEventListener('wheel', handleWheel, { capture: true, passive: false });

  activeCleanup = () => {
    window.removeEventListener('contextmenu', handleContextMenu, { capture: true });
    window.removeEventListener('keydown', handleKeyDown, { capture: true });
    window.removeEventListener('dragstart', handleDragStart, { capture: true });
    window.removeEventListener('wheel', handleWheel, { capture: true });
  };

  return () => {
    lockdownRefCount = Math.max(0, lockdownRefCount - 1);
    if (lockdownRefCount === 0 && activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  };
}

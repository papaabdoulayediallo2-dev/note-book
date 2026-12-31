import { useEffect } from 'react';

interface PlaybackShortcutHandlers {
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset: () => void;
  enabled?: boolean;
}

/**
 * Global keyboard shortcuts for Labo Algorithmes tabs:
 * Space = Play/Pause, ArrowLeft = Step Back, ArrowRight = Step Forward, R = Reset.
 * Safely ignores events while the user is typing inside inputs, textareas, or selects.
 */
export function useAlgoPlaybackShortcuts({
  onTogglePlay,
  onStepBack,
  onStepForward,
  onReset,
  enabled = true,
}: PlaybackShortcutHandlers): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onStepForward();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onTogglePlay, onStepBack, onStepForward, onReset, enabled]);
}

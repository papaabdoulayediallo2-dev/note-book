import { useEffect, useState } from 'react';

const TOOLBAR_STORAGE_KEY = 'notebook.editorToolbarExpanded';
const TOOLBAR_SYNC_EVENT = 'notebook:editor-toolbar-toggle';

/**
 * État partagé et persistant (déplié / replié) de la barre d'outils de mise en forme
 * entre l'éditeur Markdown et l'éditeur Direct.
 */
export function useEditorToolbarExpanded(): [boolean, () => void] {
  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(TOOLBAR_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        setExpanded(window.localStorage.getItem(TOOLBAR_STORAGE_KEY) === 'true');
      } catch {
        // ignore
      }
    };
    window.addEventListener(TOOLBAR_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(TOOLBAR_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggle = () => {
    setExpanded((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(TOOLBAR_STORAGE_KEY, next ? 'true' : 'false');
        window.dispatchEvent(new Event(TOOLBAR_SYNC_EVENT));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return [expanded, toggle];
}

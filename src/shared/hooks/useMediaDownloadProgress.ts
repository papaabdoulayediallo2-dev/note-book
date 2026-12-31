import { useEffect, useRef, useState } from 'react';
import { listenEvent } from '../../api/client';

export interface MediaDownloadProgress {
  id: string;
  kind: string;
  label: string;
  stage: 'resolving' | 'downloading' | 'extracting' | 'done' | 'error' | string;
  downloaded_bytes: number;
  total_bytes: number | null;
  percent: number | null;
  speed_bps: number;
  active: boolean;
  error: string | null;
  updated_at_ms: number;
}

export function useMediaDownloadProgress(): {
  byId: Record<string, MediaDownloadProgress>;
  activeList: MediaDownloadProgress[];
  findByPrefix: (prefix: string) => MediaDownloadProgress | undefined;
} {
  const [byId, setById] = useState<Record<string, MediaDownloadProgress>>({});
  const clearTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    let disposed = false;

    const upsert = (p: MediaDownloadProgress) => {
      if (disposed || !p?.id) return;
      const prevTimer = clearTimersRef.current[p.id];
      if (prevTimer) {
        window.clearTimeout(prevTimer);
        delete clearTimersRef.current[p.id];
      }
      setById((prev) => ({ ...prev, [p.id]: p }));
      if (!p.active) {
        clearTimersRef.current[p.id] = window.setTimeout(() => {
          if (disposed) return;
          setById((prev) => {
            if (!(p.id in prev) || prev[p.id].active) return prev;
            const next = { ...prev };
            delete next[p.id];
            return next;
          });
          delete clearTimersRef.current[p.id];
        }, p.stage === 'error' ? 4000 : 1800);
      }
    };

    let unlistenFn: (() => void) | null = null;
    void listenEvent<MediaDownloadProgress>('media-download-progress', (ev) => {
      upsert(ev.payload);
    }).then((fn) => {
      if (disposed) fn();
      else unlistenFn = fn;
    });

    return () => {
      disposed = true;
      unlistenFn?.();
      for (const timer of Object.values(clearTimersRef.current)) {
        window.clearTimeout(timer);
      }
      clearTimersRef.current = {};
    };
  }, []);

  const values = Object.values(byId);
  const activeList = values.filter((p) => p.active);
  const findByPrefix = (prefix: string) =>
    values.find((p) => p.id.startsWith(prefix) && p.active) ??
    values.find((p) => p.id.startsWith(prefix));

  return { byId, activeList, findByPrefix };
}

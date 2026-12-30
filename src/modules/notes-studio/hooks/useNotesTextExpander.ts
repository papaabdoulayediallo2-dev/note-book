import { useCallback, useEffect, useRef, useState } from 'react';
import { listenEvent } from '@api/client';
import type { Snippet, SnippetFormField, TextExpanderConfig } from '../../../types';
import { notesApi } from '../api';
import { findSnippetTriggerMatch } from '../utils/snippetExpand';

export interface PendingEditorSnippetForm {
  snippet: Snippet;
  fields: SnippetFormField[];
  replaceRangeStart?: number;
  replaceRangeEnd?: number;
}

const DEFAULT_EXPANDER_CONFIG: TextExpanderConfig = {
  enabled: true,
  trigger_mode: 'instant',
  char_delay_ms: 4,
  backspace_delay_ms: 4,
  paste_mode: 'auto',
  form_opacity: 94,
};

export function useNotesTextExpander() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [config, setConfig] = useState<TextExpanderConfig>(DEFAULT_EXPANDER_CONFIG);

  const snippetsRef = useRef<Snippet[]>([]);
  const configRef = useRef<TextExpanderConfig>(DEFAULT_EXPANDER_CONFIG);

  useEffect(() => {
    snippetsRef.current = snippets;
  }, [snippets]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const reload = useCallback(async () => {
    try {
      const [list, cfg] = await Promise.all([
        notesApi.listSnippets().catch(() => [] as Snippet[]),
        notesApi.getTextExpanderConfig().catch(() => DEFAULT_EXPANDER_CONFIG),
      ]);
      if (Array.isArray(list)) {
        setSnippets(list);
        snippetsRef.current = list;
      }
      if (cfg) {
        setConfig(cfg);
        configRef.current = cfg;
      }
    } catch {
      // ignore if outside Tauri
    }
  }, []);

  useEffect(() => {
    reload();
    let disposed = false;
    let u1: (() => void) | undefined;
    let u2: (() => void) | undefined;

    listenEvent<Snippet[]>('snippets-updated', (ev) => {
      if (!disposed && Array.isArray(ev.payload)) {
        setSnippets(ev.payload);
        snippetsRef.current = ev.payload;
      }
    })
      .then((fn) => {
        if (disposed) fn();
        else u1 = fn;
      })
      .catch(() => {});

    listenEvent<TextExpanderConfig>('text-expander-config-updated', (ev) => {
      if (!disposed && ev.payload) {
        setConfig(ev.payload);
        configRef.current = ev.payload;
      }
    })
      .then((fn) => {
        if (disposed) fn();
        else u2 = fn;
      })
      .catch(() => {});

    return () => {
      disposed = true;
      u1?.();
      u2?.();
    };
  }, [reload]);

  const saveSnippet = useCallback(async (snippet: Snippet): Promise<Snippet[]> => {
    const next = await notesApi.saveSnippet(snippet);
    setSnippets(next);
    snippetsRef.current = next;
    return next;
  }, []);

  const deleteSnippet = useCallback(async (id: string): Promise<Snippet[]> => {
    const next = await notesApi.deleteSnippet(id);
    setSnippets(next);
    snippetsRef.current = next;
    return next;
  }, []);

  const matchBeforeCursor = useCallback(
    (textBeforeCursor: string, delimiterTriggered = false) => {
      const cfg = configRef.current;
      if (!cfg.enabled) return null;
      return findSnippetTriggerMatch(
        textBeforeCursor,
        snippetsRef.current,
        cfg.trigger_mode || 'instant',
        delimiterTriggered,
      );
    },
    [],
  );

  const resolveSnippet = useCallback(
    (id: string, formValues?: Record<string, string>) =>
      notesApi.expandSnippetForEditor(id, formValues),
    [],
  );

  return {
    snippets,
    config,
    reload,
    saveSnippet,
    deleteSnippet,
    matchBeforeCursor,
    resolveSnippet,
  };
}

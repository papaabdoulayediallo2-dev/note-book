import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bold,
  BookPlus,
  Check,
  CheckSquare,
  Clipboard,
  ClipboardType,
  Code2,
  Copy,
  EyeOff,
  Highlighter,
  Italic,
  Redo2,
  Scissors,
  Search,
  Sigma,
  Sparkles,
  TextSelect,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  isTauriRuntime,
  spellcheckAddToDictionary,
  spellcheckWordSuggestions,
} from '../../api/client';
import {
  extractWordSpanAtOffset,
  mergeSpellSuggestions,
  transformTextCase,
} from '../utils/textContextHelpers';

interface TargetWordInfo {
  word: string;
  start: number;
  end: number;
}

interface ContextMenuState {
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  isEditable: boolean;
  hasSelection: boolean;
  selectedText: string;
  notesEditorKind: 'markdown' | 'wysiwyg' | null;
  targetWord: string | null;
  spellSuggestions: string[];
  spellChecking: boolean;
  preferredLang: string;
}

type SavedSelection =
  | {
      kind: 'input';
      el: HTMLInputElement | HTMLTextAreaElement;
      start: number;
      end: number;
      wordSpan?: TargetWordInfo | null;
    }
  | {
      kind: 'range';
      el: HTMLElement;
      range: Range;
      wordRange?: Range | null;
    }
  | { kind: 'readonly'; el: HTMLElement | null };

const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl+';
const CUSTOM_DICT_KEY = 'notebook.spellcheck.custom_words.v1';

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'button',
  'submit',
  'reset',
  'hidden',
  'image',
]);

function loadCustomDictWords(): Set<string> {
  try {
    const raw = window.localStorage.getItem(CUSTOM_DICT_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((w) => String(w).toLowerCase())) : new Set();
  } catch {
    return new Set();
  }
}

function saveCustomDictWord(word: string) {
  try {
    const set = loadCustomDictWords();
    set.add(word.toLowerCase());
    window.localStorage.setItem(CUSTOM_DICT_KEY, JSON.stringify(Array.from(set).slice(-500)));
  } catch {
    // ignore storage errors
  }
}

function inferTextLanguage(sample: string): string {
  const navLang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'fr-FR';
  if (!sample) return navLang.startsWith('fr') ? 'fr-FR' : navLang;
  const hasFrenchAccents = /[àâäçéèêëîïôöùûüÿœæ]/i.test(sample);
  const hasFrenchStopwords = /\b(le|la|les|de|des|du|un|une|pour|avec|dans|sur|est|et|ou|pas|probl[eè]mes?|r[eé]solution)\b/i.test(sample);
  if (hasFrenchAccents || hasFrenchStopwords) return 'fr-FR';
  return navLang;
}

function collectSampleContextWords(sample: string): string[] {
  if (!sample) return [];
  const words = sample.match(/[\p{L}'’_-]{3,40}/gu) || [];
  return Array.from(new Set(words)).slice(0, 200);
}

function isEditableTextElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
  if (el instanceof HTMLInputElement) {
    return !el.disabled && !el.readOnly && !NON_TEXT_INPUT_TYPES.has(el.type.toLowerCase());
  }
  const ce = el.closest('[contenteditable="true"]');
  return ce instanceof HTMLElement;
}

function resolveEditableRoot(target: Element | null): HTMLElement | null {
  if (!target) return null;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
    return isEditableTextElement(target) ? target : null;
  }
  const ce = target.closest('[contenteditable="true"]');
  return ce instanceof HTMLElement ? ce : null;
}

export const NativeTextContextMenu: React.FC = () => {
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const savedSelRef = useRef<SavedSelection>({ kind: 'readonly', el: null });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const spellReqIdRef = useRef(0);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (document.documentElement.classList.contains('spotlight-mode')) {
        return;
      }

      const rawTarget = e.target as Element | null;
      if (rawTarget?.closest('[data-native-menu-ignore="true"]')) {
        return;
      }

      const editableRoot = resolveEditableRoot(rawTarget);
      const isEditable = editableRoot !== null;
      let selectedText = '';
      let targetWord: string | null = null;
      let surroundingSample = '';

      if (
        editableRoot instanceof HTMLTextAreaElement ||
        editableRoot instanceof HTMLInputElement
      ) {
        const start = editableRoot.selectionStart ?? 0;
        const end = editableRoot.selectionEnd ?? 0;
        selectedText = editableRoot.value.slice(start, end);
        surroundingSample = editableRoot.value.slice(Math.max(0, start - 300), start + 300);

        let wordSpan: TargetWordInfo | null = null;
        if (end > start) {
          const trimmed = selectedText.trim();
          if (trimmed && !/\s/.test(trimmed) && trimmed.length >= 2) {
            const leadWs = selectedText.indexOf(trimmed);
            wordSpan = {
              word: trimmed,
              start: start + leadWs,
              end: start + leadWs + trimmed.length,
            };
            targetWord = trimmed;
          }
        } else {
          const span = extractWordSpanAtOffset(editableRoot.value, start);
          if (span) {
            wordSpan = span;
            targetWord = span.word;
          }
        }

        savedSelRef.current = {
          kind: 'input',
          el: editableRoot,
          start,
          end,
          wordSpan,
        };
      } else {
        const sel = window.getSelection();
        selectedText = sel ? sel.toString() : '';
        if (editableRoot) {
          surroundingSample = (editableRoot.textContent || '').slice(0, 600);
          const baseRange =
            sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : document.createRange();

          let wordRange: Range | null = null;
          if (selectedText.trim() && !/\s/.test(selectedText.trim()) && sel && sel.rangeCount > 0) {
            targetWord = selectedText.trim();
            wordRange = baseRange.cloneRange();
          } else {
            let probeRange: Range | null = null;
            if (typeof document.caretRangeFromPoint === 'function') {
              probeRange = document.caretRangeFromPoint(e.clientX, e.clientY);
            }
            if (!probeRange && sel && sel.rangeCount > 0) {
              probeRange = sel.getRangeAt(0);
            }
            if (
              probeRange &&
              editableRoot.contains(probeRange.startContainer) &&
              probeRange.startContainer.nodeType === Node.TEXT_NODE
            ) {
              const tNode = probeRange.startContainer as Text;
              const span = extractWordSpanAtOffset(tNode.textContent ?? '', probeRange.startOffset);
              if (span) {
                const wr = document.createRange();
                wr.setStart(tNode, span.start);
                wr.setEnd(tNode, span.end);
                wordRange = wr;
                targetWord = span.word;
              }
            }
          }

          savedSelRef.current = {
            kind: 'range',
            el: editableRoot,
            range: baseRange,
            wordRange,
          };
        } else {
          savedSelRef.current = { kind: 'readonly', el: rawTarget as HTMLElement | null };
        }
      }

      const hasSelection = selectedText.length > 0;
      if (!isEditable && !hasSelection) {
        setMenu(null);
        return;
      }

      const notesHost = rawTarget?.closest('[data-notes-editor]') as HTMLElement | null;
      const rawKind = notesHost?.dataset.notesEditor;
      const notesEditorKind =
        rawKind === 'markdown' || rawKind === 'wysiwyg' ? rawKind : null;

      const preferredLang = inferTextLanguage(surroundingSample || selectedText || targetWord || '');
      const customDict = loadCustomDictWords();
      const wordIgnored = targetWord ? customDict.has(targetWord.toLowerCase()) : false;
      const canSpellcheck = Boolean(isEditable && targetWord && targetWord.length >= 2 && !wordIgnored);

      const menuW = 248;
      const menuH = notesEditorKind ? 560 : isEditable ? 380 : 120;
      const clampedX = Math.max(8, Math.min(e.clientX, window.innerWidth - menuW - 8));
      const clampedY = Math.max(8, Math.min(e.clientY, window.innerHeight - menuH - 8));

      const reqId = ++spellReqIdRef.current;

      // Seed immediate fallback accents only in browser/web mode (Tauri waits cleanly for OS ISpellChecker first)
      const immediateSuggs =
        canSpellcheck && targetWord && !isTauriRuntime()
          ? mergeSpellSuggestions([], targetWord, collectSampleContextWords(surroundingSample))
          : [];

      setMenu({
        rawX: e.clientX,
        rawY: e.clientY,
        x: clampedX,
        y: clampedY,
        isEditable,
        hasSelection,
        selectedText,
        notesEditorKind,
        targetWord,
        spellSuggestions: immediateSuggs,
        spellChecking: Boolean(canSpellcheck && isTauriRuntime()),
        preferredLang,
      });

      if (canSpellcheck && targetWord && isTauriRuntime()) {
        const ctxWords = collectSampleContextWords(surroundingSample);
        void spellcheckWordSuggestions(targetWord, preferredLang).then((res) => {
          if (spellReqIdRef.current !== reqId) return;
          let finalSuggs: string[] = [];
          if (res.misspelled || res.suggestions.length > 0) {
            finalSuggs = mergeSpellSuggestions(res.suggestions, targetWord!, ctxWords);
          } else {
            // Even if Windows primary locale didn't catch missing diacritic (e.g. "Resolution" in en-US),
            // check strict diacritic restoration if French context was detected
            const diacriticOnly = mergeSpellSuggestions([], targetWord!, []).filter(
              (c) =>
                c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() ===
                targetWord!.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
            );
            if (preferredLang.startsWith('fr') && diacriticOnly.length > 0) {
              finalSuggs = diacriticOnly;
            }
          }
          setMenu((prev) =>
            prev
              ? {
                  ...prev,
                  spellChecking: false,
                  spellSuggestions: finalSuggs,
                }
              : null,
          );
        });
      }
    };

    const close = (ev?: MouseEvent) => {
      if (ev && menuRef.current?.contains(ev.target as Node)) return;
      setMenu(null);
    };

    const onScroll = (ev: Event) => {
      if (menuRef.current?.contains(ev.target as Node)) return;
      setMenu(null);
    };

    const onBlur = () => setMenu(null);

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenu(null);
    };

    window.addEventListener('contextmenu', onContextMenu, false);
    window.addEventListener('mousedown', close, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('contextmenu', onContextMenu, false);
      window.removeEventListener('mousedown', close, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Measure real rendered menu box and flip/clamp strictly within viewport
  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let nextX = menu.rawX;
    if (nextX + rect.width + pad > vw) {
      nextX = Math.max(pad, Math.min(menu.rawX - rect.width, vw - rect.width - pad));
    }
    nextX = Math.max(pad, Math.min(nextX, vw - rect.width - pad));

    let nextY = menu.rawY;
    if (nextY + rect.height + pad > vh) {
      const flippedY = menu.rawY - rect.height;
      nextY = flippedY >= pad ? flippedY : Math.max(pad, vh - rect.height - pad);
    }
    nextY = Math.max(pad, Math.min(nextY, vh - rect.height - pad));

    if (Math.abs(nextX - menu.x) > 0.5 || Math.abs(nextY - menu.y) > 0.5) {
      setMenu((prev) => (prev ? { ...prev, x: Math.round(nextX), y: Math.round(nextY) } : null));
    }
  }, [
    menu?.rawX,
    menu?.rawY,
    menu?.isEditable,
    menu?.notesEditorKind,
    menu?.spellSuggestions.length,
    menu?.spellChecking,
  ]);

  const restoreFocusAndSelection = (preferWordSpan = false) => {
    const saved = savedSelRef.current;
    if (saved.kind === 'input') {
      saved.el.focus();
      const s = preferWordSpan && saved.wordSpan ? saved.wordSpan.start : saved.start;
      const e = preferWordSpan && saved.wordSpan ? saved.wordSpan.end : saved.end;
      try {
        saved.el.setSelectionRange(s, e);
      } catch {
        // ignore unsupported selection input types
      }
      return saved.el;
    }
    if (saved.kind === 'range') {
      saved.el.focus();
      const r = preferWordSpan && saved.wordRange ? saved.wordRange : saved.range;
      try {
        const sel = window.getSelection();
        if (sel && r.commonAncestorContainer.isConnected) {
          sel.removeAllRanges();
          sel.addRange(r);
        }
      } catch {
        // ignore range restoration errors
      }
      return saved.el;
    }
    return saved.el;
  };

  const replaceTargetText = (
    preferWordSpan: boolean,
    computeReplacement: (original: string) => string,
  ) => {
    const saved = savedSelRef.current;
    setMenu(null);

    if (saved.kind === 'input') {
      const el = saved.el;
      const start = preferWordSpan && saved.wordSpan ? saved.wordSpan.start : saved.start;
      const end = preferWordSpan && saved.wordSpan ? saved.wordSpan.end : saved.end;
      if (end <= start) return;
      const original = el.value.slice(start, end);
      const nextText = computeReplacement(original);
      el.focus();
      try {
        el.setSelectionRange(start, end);
      } catch {
        // ignore
      }
      if (!document.execCommand('insertText', false, nextText)) {
        const proto =
          el instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
        const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        const updatedValue = el.value.slice(0, start) + nextText + el.value.slice(end);
        if (nativeSetter) {
          nativeSetter.call(el, updatedValue);
        } else {
          el.value = updatedValue;
        }
        try {
          el.setSelectionRange(start, start + nextText.length);
        } catch {
          // ignore
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }

    if (saved.kind === 'range') {
      const el = saved.el;
      const r = preferWordSpan && saved.wordRange ? saved.wordRange : saved.range;
      if (!r || !r.commonAncestorContainer.isConnected) return;
      const original = r.toString();
      if (!original) return;
      const nextText = computeReplacement(original);
      el.focus();
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(r);
        document.execCommand('insertText', false, nextText);
      }
    }
  };

  const refreshSpellcheckUnderlines = (el: HTMLElement | null) => {
    if (!el || !('spellcheck' in el)) return;
    const prev = el.spellcheck;
    el.spellcheck = false;
    requestAnimationFrame(() => {
      el.spellcheck = prev;
    });
  };

  const handleApplySpellSuggestion = (suggestion: string) => {
    replaceTargetText(true, () => suggestion);
  };

  const handleIgnoreOrAddSpellWord = async (addToWindowsOs: boolean) => {
    const word = menu?.targetWord;
    const prefLang = menu?.preferredLang;
    const saved = savedSelRef.current;
    const targetEl = saved.kind === 'input' || saved.kind === 'range' ? saved.el : null;
    setMenu(null);
    if (!word) return;
    saveCustomDictWord(word);
    if (addToWindowsOs) {
      await spellcheckAddToDictionary(word, prefLang);
    }
    refreshSpellcheckUnderlines(targetEl);
  };

  const handleTransformCase = (mode: 'upper' | 'lower' | 'title') => {
    const preferWord = !menu?.hasSelection;
    replaceTargetText(preferWord, (orig) => transformTextCase(orig, mode));
  };

  const dispatchNotesAction = (action: string) => {
    if (!menu?.notesEditorKind) return;
    restoreFocusAndSelection(false);
    window.dispatchEvent(
      new CustomEvent('notebook:notes-ctx-action', {
        detail: { editor: menu.notesEditorKind, action },
      }),
    );
    setMenu(null);
  };

  const handleCopy = async () => {
    const text = menu?.selectedText ?? '';
    setMenu(null);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      restoreFocusAndSelection(false);
      document.execCommand('copy');
    }
  };

  const handleCut = async () => {
    const text = menu?.selectedText ?? '';
    setMenu(null);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // fallback via execCommand below
    }
    const el = restoreFocusAndSelection(false);
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (!document.execCommand('delete')) {
        el.setRangeText('', start, end, 'end');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else {
      document.execCommand('cut');
    }
  };

  const handlePaste = async () => {
    setMenu(null);
    try {
      const clipText = await navigator.clipboard.readText();
      const el = restoreFocusAndSelection(false);
      if (!clipText) return;
      if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
        if (!document.execCommand('insertText', false, clipText)) {
          const s = el.selectionStart ?? 0;
          const e = el.selectionEnd ?? s;
          el.setRangeText(clipText, s, e, 'end');
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else {
        document.execCommand('insertText', false, clipText);
      }
    } catch {
      restoreFocusAndSelection(false);
      document.execCommand('paste');
    }
  };

  const handleDeleteSelection = () => {
    setMenu(null);
    const el = restoreFocusAndSelection(false);
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
      const s = el.selectionStart ?? 0;
      const e = el.selectionEnd ?? 0;
      if (!document.execCommand('delete')) {
        el.setRangeText('', s, e, 'end');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else {
      document.execCommand('delete');
    }
  };

  const handleSelectAll = () => {
    setMenu(null);
    const el = restoreFocusAndSelection(false);
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
      el.select();
      return;
    }
    if (el && el.isContentEditable) {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      sel?.removeAllRanges();
      sel?.addRange(range);
      return;
    }
    document.execCommand('selectAll');
  };

  const handleUndoRedo = (op: 'undo' | 'redo') => {
    const editorKind = menu?.notesEditorKind ?? null;
    setMenu(null);
    const el = restoreFocusAndSelection(false);
    if (editorKind === 'markdown') {
      window.dispatchEvent(
        new CustomEvent('notebook:notes-ctx-action', {
          detail: { editor: 'markdown', action: op },
        }),
      );
      return;
    }
    if (el) {
      document.execCommand(op);
    }
  };

  if (!menu) return null;

  const itemCls =
    'w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default hover:bg-[var(--accent-bg)]';

  const canChangeCase = menu.isEditable && (menu.hasSelection || Boolean(menu.targetWord));

  return (
    <div
      ref={menuRef}
      data-native-context-menu="1"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="fixed z-[9999] w-60 rounded-xl border p-1.5 shadow-2xl select-none backdrop-blur-md"
      style={{
        left: menu.x,
        top: menu.y,
        maxHeight: 'calc(100vh - 16px)',
        overflowY: 'auto',
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Spellcheck Suggestions & Dictionary */}
      {menu.isEditable && menu.targetWord && (menu.spellChecking || menu.spellSuggestions.length > 0) && (
        <>
          <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-65 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
            <span className="truncate">Orthographe · « {menu.targetWord} »</span>
          </div>
          {menu.spellChecking && menu.spellSuggestions.length === 0 && (
            <div className="px-2.5 py-1 text-[11px] opacity-60">Vérification…</div>
          )}
          {menu.spellSuggestions.slice(0, 6).map((sug) => (
            <button
              key={sug}
              type="button"
              data-spell-suggestion={sug}
              onClick={() => handleApplySpellSuggestion(sug)}
              className={`${itemCls} font-semibold`}
            >
              <span className="flex items-center gap-2 truncate">
                <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">{sug}</span>
              </span>
            </button>
          ))}
          {menu.spellSuggestions.length > 0 && (
            <div className="grid grid-cols-2 gap-1 px-1 py-0.5">
              <button
                type="button"
                onClick={() => void handleIgnoreOrAddSpellWord(false)}
                className="px-2 py-1 rounded-lg border text-[11px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--accent-bg)]"
                style={{ borderColor: 'var(--border-color)' }}
                title="Ignorer ce mot dans Note-Book"
              >
                <EyeOff className="w-3 h-3 opacity-75" /> Ignorer
              </button>
              <button
                type="button"
                onClick={() => void handleIgnoreOrAddSpellWord(true)}
                className="px-2 py-1 rounded-lg border text-[11px] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--accent-bg)]"
                style={{ borderColor: 'var(--border-color)' }}
                title="Ajouter au dictionnaire Windows"
              >
                <BookPlus className="w-3 h-3 opacity-75" /> Dictionnaire
              </button>
            </div>
          )}
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
        </>
      )}

      {menu.isEditable && (
        <>
          <button type="button" onClick={() => handleUndoRedo('undo')} className={itemCls}>
            <span className="flex items-center gap-2">
              <Undo2 className="w-3.5 h-3.5 opacity-75" /> Annuler
            </span>
            <span className="text-[10px] font-mono opacity-55">{MOD_KEY}Z</span>
          </button>
          <button type="button" onClick={() => handleUndoRedo('redo')} className={itemCls}>
            <span className="flex items-center gap-2">
              <Redo2 className="w-3.5 h-3.5 opacity-75" /> Rétablir
            </span>
            <span className="text-[10px] font-mono opacity-55">{IS_MAC ? '⌘⇧Z' : 'Ctrl+Y'}</span>
          </button>
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
        </>
      )}

      {menu.isEditable && (
        <button
          type="button"
          disabled={!menu.hasSelection}
          onClick={handleCut}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <Scissors className="w-3.5 h-3.5 opacity-75" /> Couper
          </span>
          <span className="text-[10px] font-mono opacity-55">{MOD_KEY}X</span>
        </button>
      )}

      <button
        type="button"
        disabled={!menu.hasSelection}
        onClick={handleCopy}
        className={itemCls}
      >
        <span className="flex items-center gap-2">
          <Copy className="w-3.5 h-3.5 opacity-75" /> Copier
        </span>
        <span className="text-[10px] font-mono opacity-55">{MOD_KEY}C</span>
      </button>

      {menu.isEditable && (
        <>
          <button type="button" onClick={handlePaste} className={itemCls}>
            <span className="flex items-center gap-2">
              <Clipboard className="w-3.5 h-3.5 opacity-75" /> Coller
            </span>
            <span className="text-[10px] font-mono opacity-55">{MOD_KEY}V</span>
          </button>
          <button type="button" onClick={handlePaste} className={itemCls}>
            <span className="flex items-center gap-2">
              <ClipboardType className="w-3.5 h-3.5 opacity-75" /> Coller en texte brut
            </span>
            <span className="text-[10px] font-mono opacity-55">{IS_MAC ? '⌘⇧V' : 'Ctrl+Maj+V'}</span>
          </button>
          <button
            type="button"
            disabled={!menu.hasSelection}
            onClick={handleDeleteSelection}
            className={itemCls}
          >
            <span className="flex items-center gap-2 text-rose-400">
              <Trash2 className="w-3.5 h-3.5" /> Supprimer
            </span>
            <span className="text-[10px] font-mono opacity-55">Suppr</span>
          </button>
        </>
      )}

      {menu.isEditable && (
        <>
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
          <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-55">
            Casse du texte
          </div>
          <div className="grid grid-cols-3 gap-1 px-1 py-0.5">
            <button
              type="button"
              disabled={!canChangeCase}
              data-case-transform="upper"
              onClick={() => handleTransformCase('upper')}
              title="Mettre en MAJUSCULES"
              className="px-1.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-default hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              MAJ
            </button>
            <button
              type="button"
              disabled={!canChangeCase}
              data-case-transform="lower"
              onClick={() => handleTransformCase('lower')}
              title="Mettre en minuscules"
              className="px-1.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-default hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              min
            </button>
            <button
              type="button"
              disabled={!canChangeCase}
              data-case-transform="title"
              onClick={() => handleTransformCase('title')}
              title="1ère lettre en majuscule"
              className="px-1.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-default hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              Titre
            </button>
          </div>
        </>
      )}

      <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
      <button type="button" onClick={handleSelectAll} className={itemCls}>
        <span className="flex items-center gap-2">
          <TextSelect className="w-3.5 h-3.5 opacity-75" /> Tout sélectionner
        </span>
        <span className="text-[10px] font-mono opacity-55">{MOD_KEY}A</span>
      </button>

      {menu.notesEditorKind && (
        <>
          <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
          <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-55">
            Mise en forme Notes
          </div>
          <div className="grid grid-cols-4 gap-1 px-1 py-1">
            <button
              type="button"
              onClick={() => dispatchNotesAction('bold')}
              title="Gras (Ctrl+B)"
              className="p-1.5 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => dispatchNotesAction('italic')}
              title="Italique (Ctrl+I)"
              className="p-1.5 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => dispatchNotesAction('underline')}
              title="Souligner (Ctrl+U)"
              className="p-1.5 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => dispatchNotesAction('highlight')}
              title="Surligner"
              className="p-1.5 rounded-lg border flex items-center justify-center cursor-pointer hover:bg-[var(--accent-bg)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <Highlighter className="w-3.5 h-3.5" />
            </button>
          </div>
          <button type="button" onClick={() => dispatchNotesAction('task')} className={itemCls}>
            <span className="flex items-center gap-2">
              <CheckSquare className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Case à cocher
            </span>
          </button>
          <button type="button" onClick={() => dispatchNotesAction('math')} className={itemCls}>
            <span className="flex items-center gap-2">
              <Sigma className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Formule mathématique
            </span>
            <span className="text-[10px] font-mono opacity-55">Ctrl+M</span>
          </button>
          <button type="button" onClick={() => dispatchNotesAction('code')} className={itemCls}>
            <span className="flex items-center gap-2">
              <Code2 className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> Bloc de code (Oracle, Rust…)
            </span>
          </button>
          {menu.notesEditorKind === 'markdown' && (
            <button type="button" onClick={() => dispatchNotesAction('find')} className={itemCls}>
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 opacity-75" /> Rechercher / Remplacer
              </span>
              <span className="text-[10px] font-mono opacity-55">Ctrl+F</span>
            </button>
          )}
        </>
      )}
    </div>
  );
};

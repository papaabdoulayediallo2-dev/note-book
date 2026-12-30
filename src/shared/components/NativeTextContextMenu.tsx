import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Clipboard,
  ClipboardType,
  Code2,
  Copy,
  Highlighter,
  Italic,
  Redo2,
  Scissors,
  Search,
  Sigma,
  TextSelect,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';

interface ContextMenuState {
  x: number;
  y: number;
  isEditable: boolean;
  hasSelection: boolean;
  selectedText: string;
  notesEditorKind: 'markdown' | 'wysiwyg' | null;
}

type SavedSelection =
  | { kind: 'input'; el: HTMLInputElement | HTMLTextAreaElement; start: number; end: number }
  | { kind: 'range'; el: HTMLElement; range: Range }
  | { kind: 'readonly'; el: HTMLElement | null };

const IS_MAC = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl+';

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

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      // Do not open desktop text menus over floating HUD / spotlight / snipping overlays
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

      if (
        editableRoot instanceof HTMLTextAreaElement ||
        editableRoot instanceof HTMLInputElement
      ) {
        const start = editableRoot.selectionStart ?? 0;
        const end = editableRoot.selectionEnd ?? 0;
        selectedText = editableRoot.value.slice(start, end);
        savedSelRef.current = { kind: 'input', el: editableRoot, start, end };
      } else {
        const sel = window.getSelection();
        selectedText = sel ? sel.toString() : '';
        if (editableRoot && sel && sel.rangeCount > 0) {
          savedSelRef.current = {
            kind: 'range',
            el: editableRoot,
            range: sel.getRangeAt(0).cloneRange(),
          };
        } else if (editableRoot) {
          savedSelRef.current = { kind: 'range', el: editableRoot, range: document.createRange() };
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

      const menuW = 248;
      const menuH = notesEditorKind ? 410 : isEditable ? 270 : 110;
      const clampedX = Math.max(8, Math.min(e.clientX, window.innerWidth - menuW - 8));
      const clampedY = Math.max(8, Math.min(e.clientY, window.innerHeight - menuH - 8));

      setMenu({
        x: clampedX,
        y: clampedY,
        isEditable,
        hasSelection,
        selectedText,
        notesEditorKind,
      });
    };

    const close = (ev?: MouseEvent) => {
      if (ev && menuRef.current?.contains(ev.target as Node)) return;
      setMenu(null);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenu(null);
    };

    window.addEventListener('contextmenu', onContextMenu, false);
    window.addEventListener('mousedown', close, true);
    window.addEventListener('scroll', () => setMenu(null), true);
    window.addEventListener('blur', () => setMenu(null));
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('contextmenu', onContextMenu, false);
      window.removeEventListener('mousedown', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const restoreFocusAndSelection = () => {
    const saved = savedSelRef.current;
    if (saved.kind === 'input') {
      saved.el.focus();
      try {
        saved.el.setSelectionRange(saved.start, saved.end);
      } catch {
        // ignore unsupported selection input types
      }
      return saved.el;
    }
    if (saved.kind === 'range') {
      saved.el.focus();
      try {
        const sel = window.getSelection();
        if (sel && saved.range.commonAncestorContainer.isConnected) {
          sel.removeAllRanges();
          sel.addRange(saved.range);
        }
      } catch {
        // ignore range restoration errors
      }
      return saved.el;
    }
    return saved.el;
  };

  const dispatchNotesAction = (action: string) => {
    if (!menu?.notesEditorKind) return;
    restoreFocusAndSelection();
    window.dispatchEvent(
      new CustomEvent('cryptinel:notes-ctx-action', {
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
      restoreFocusAndSelection();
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
    const el = restoreFocusAndSelection();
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
      const el = restoreFocusAndSelection();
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
      restoreFocusAndSelection();
      document.execCommand('paste');
    }
  };

  const handleDeleteSelection = () => {
    setMenu(null);
    const el = restoreFocusAndSelection();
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
    const el = restoreFocusAndSelection();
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
    const el = restoreFocusAndSelection();
    if (editorKind === 'markdown') {
      window.dispatchEvent(
        new CustomEvent('cryptinel:notes-ctx-action', {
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

  return (
    <div
      ref={menuRef}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="fixed z-[9999] w-60 rounded-xl border p-1.5 shadow-2xl select-none backdrop-blur-md"
      style={{
        left: menu.x,
        top: menu.y,
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-primary)',
      }}
    >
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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compartment,
  EditorSelection,
  EditorState,
} from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {
  bracketMatching,
  foldGutter,
  indentOnInput,
  indentUnit,
} from '@codemirror/language';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import {
  Check,
  Code2,
  Copy,
  CornerDownLeft,
  MessageSquareCode,
  Sparkles,
  X,
} from 'lucide-react';
import { CODE_LANGUAGES_CATALOG } from '../utils/codeLanguagesCatalog';
import {
  computeCodeBlockAutoIndentEnter,
  createCodeMirrorLanguageSupport,
  extractCodeTokenBeforeCursor,
  getCodeAutocompleteSuggestions,
  getCodeLanguageLabel,
  getCodeQuickSnippets,
  normalizeCodeLanguage,
  toggleCodeBlockComments,
  type CodeCompletionCandidate,
} from '../utils/codeMirrorLanguages';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

export interface CodeBlockEditorModalProps {
  theme: NotesThemePreset;
  initialLang: string;
  initialCode: string;
  mode?: 'edit' | 'insert';
  onSave: (nextCode: string, nextLang: string) => void;
  onClose: () => void;
}

export const CodeBlockEditorModal: React.FC<CodeBlockEditorModalProps> = ({
  theme,
  initialLang,
  initialCode,
  mode = 'edit',
  onSave,
  onClose,
}) => {
  const [lang, setLang] = useState<string>(() => normalizeCodeLanguage(initialLang) || 'python');
  const [code, setCode] = useState<string>(() => initialCode);
  const [tabSize, setTabSize] = useState<2 | 4>(() =>
    normalizeCodeLanguage(initialLang) === 'python' || normalizeCodeLanguage(initialLang) === 'rust'
      ? 4
      : 2,
  );
  const [copied, setCopied] = useState(false);
  const [cursorMeta, setCursorMeta] = useState({ line: 1, col: 1 });
  const [completions, setCompletions] = useState<CodeCompletionCandidate[]>([]);
  const [compIdx, setCompIdx] = useState(0);
  const [compStartPos, setCompStartPos] = useState(0);
  const [compAnchor, setCompAnchor] = useState<{ left: number; top: number } | null>(null);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const langCompartment = useRef(new Compartment()).current;
  const themeCompartment = useRef(new Compartment()).current;
  const indentCompartment = useRef(new Compartment()).current;

  const completionsRef = useRef<CodeCompletionCandidate[]>([]);
  completionsRef.current = completions;
  const compIdxRef = useRef(0);
  compIdxRef.current = compIdx;
  const compStartRef = useRef(0);
  compStartRef.current = compStartPos;
  const langRef = useRef(lang);
  langRef.current = lang;
  const tabSizeRef = useRef(tabSize);
  tabSizeRef.current = tabSize;

  const quickSnippets = useMemo(() => getCodeQuickSnippets(lang), [lang]);
  const langLabel = useMemo(() => getCodeLanguageLabel(lang), [lang]);

  const applyCandidate = (item: CodeCompletionCandidate) => {
    const v = viewRef.current;
    if (!v) return;
    const head = v.state.selection.main.head;
    const from = Math.max(0, Math.min(head, compStartRef.current));
    v.dispatch({
      changes: { from, to: head, insert: item.insertText },
      selection: EditorSelection.cursor(from + item.insertText.length),
    });
    setCompletions([]);
    v.focus();
  };

  const applyRef = useRef(applyCandidate);
  applyRef.current = applyCandidate;

  const triggerManualComplete = () => {
    const v = viewRef.current;
    if (!v) return;
    const head = v.state.selection.main.head;
    const docStr = v.state.doc.toString();
    const before = docStr.slice(0, head);
    const tok = extractCodeTokenBeforeCursor(before);
    const query = tok ? tok.token : '';
    const start = tok ? tok.startIdx : head;
    const list = getCodeAutocompleteSuggestions(langRef.current, query, docStr, 12);
    const coords = v.coordsAtPos(head);
    setCompStartPos(start);
    setCompIdx(0);
    setCompAnchor(coords ? { left: coords.left, top: coords.bottom + 4 } : null);
    setCompletions(list);
  };

  const handleToggleComment = () => {
    const v = viewRef.current;
    if (!v) return;
    const docStr = v.state.doc.toString();
    const sel = v.state.selection.main;
    const res = toggleCodeBlockComments(docStr, sel.from, sel.to, langRef.current);
    v.dispatch({
      changes: { from: 0, to: docStr.length, insert: res.content },
      selection: EditorSelection.range(res.nextSelStart, res.nextSelEnd),
    });
    v.focus();
  };

  const buildCmTheme = () =>
    EditorView.theme({
      '&': {
        backgroundColor: theme.codeBg || theme.appBg,
        color: theme.text,
        height: '100%',
        fontSize: '13.5px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Fira Code", monospace',
      },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': { overflow: 'auto', lineHeight: '1.6' },
      '.cm-content': { padding: '12px 10px', caretColor: theme.accent },
      '.cm-gutters': {
        backgroundColor: theme.sidebarBg || theme.cardBg,
        color: theme.muted,
        borderRight: `1px solid ${theme.border}`,
      },
      '.cm-activeLine': { backgroundColor: theme.accentSoft },
      '.cm-activeLineGutter': {
        backgroundColor: theme.accentSoft,
        color: theme.accent,
        fontWeight: '700',
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: theme.accentSoft,
        color: theme.accent,
        outline: `1px solid ${theme.accent}`,
        borderRadius: '2px',
        fontWeight: '700',
      },
    });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const startState = EditorState.create({
      doc: code,
      extensions: [
        lineNumbers(),
        foldGutter(),
        highlightActiveLine(),
        bracketMatching(),
        indentOnInput(),
        history(),
        langCompartment.of(createCodeMirrorLanguageSupport(lang, !theme.isDark)),
        themeCompartment.of(buildCmTheme()),
        indentCompartment.of(indentUnit.of(' '.repeat(tabSize))),
        keymap.of([
          {
            key: 'Mod-Space',
            run: () => {
              triggerManualComplete();
              return true;
            },
          },
          {
            key: 'Mod-/',
            run: () => {
              handleToggleComment();
              return true;
            },
          },
          {
            key: 'Enter',
            run: (v) => {
              if (completionsRef.current.length > 0) {
                applyRef.current(completionsRef.current[Math.min(compIdxRef.current, completionsRef.current.length - 1)]);
                return true;
              }
              const docStr = v.state.doc.toString();
              const sel = v.state.selection.main;
              const next = computeCodeBlockAutoIndentEnter(
                docStr,
                sel.from,
                sel.to,
                langRef.current,
                tabSizeRef.current,
              );
              v.dispatch({
                changes: { from: 0, to: docStr.length, insert: next.content },
                selection: EditorSelection.cursor(next.nextCaret),
              });
              return true;
            },
          },
          {
            key: 'Tab',
            run: (v) => {
              if (completionsRef.current.length > 0) {
                applyRef.current(completionsRef.current[Math.min(compIdxRef.current, completionsRef.current.length - 1)]);
                return true;
              }
              return indentWithTab.run ? indentWithTab.run(v) : false;
            },
          },
          {
            key: 'ArrowDown',
            run: () => {
              const len = completionsRef.current.length;
              if (len === 0) return false;
              setCompIdx((i) => (i + 1) % len);
              return true;
            },
          },
          {
            key: 'ArrowUp',
            run: () => {
              const len = completionsRef.current.length;
              if (len === 0) return false;
              setCompIdx((i) => (i - 1 + len) % len);
              return true;
            },
          },
          {
            key: 'Escape',
            run: () => {
              if (completionsRef.current.length === 0) return false;
              setCompletions([]);
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          const docStr = update.state.doc.toString();
          const main = update.state.selection.main;
          const line = update.state.doc.lineAt(main.head);
          setCursorMeta({ line: line.number, col: main.head - line.from + 1 });

          if (update.docChanged) {
            setCode(docStr);
            const tok = extractCodeTokenBeforeCursor(docStr.slice(0, main.head));
            if (tok && tok.token.length >= 2) {
              const list = getCodeAutocompleteSuggestions(langRef.current, tok.token, docStr, 12);
              if (list.length > 0) {
                const coords = update.view.coordsAtPos(main.head);
                setCompStartPos(tok.startIdx);
                setCompIdx(0);
                setCompAnchor(coords ? { left: coords.left, top: coords.bottom + 4 } : null);
                setCompletions(list);
              } else {
                setCompletions([]);
              }
            } else {
              setCompletions([]);
            }
          } else if (update.selectionSet) {
            setCompletions([]);
          }
        }),
      ],
    });

    const view = new EditorView({ state: startState, parent: host });
    viewRef.current = view;
    requestAnimationFrame(() => view.focus());
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    v.dispatch({
      effects: [
        langCompartment.reconfigure(createCodeMirrorLanguageSupport(lang, !theme.isDark)),
        themeCompartment.reconfigure(buildCmTheme()),
        indentCompartment.reconfigure(indentUnit.of(' '.repeat(tabSize))),
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, tabSize, theme]);

  const insertSnippet = (snippetCode: string) => {
    const v = viewRef.current;
    if (!v) return;
    const sel = v.state.selection.main;
    v.dispatch({
      changes: { from: sel.from, to: sel.to, insert: snippetCode },
      selection: EditorSelection.cursor(sel.from + snippetCode.length),
    });
    v.focus();
  };

  return (
    <div
      data-codemirror-ide-modal="1"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-5xl h-[86vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden text-xs"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.border }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <div className="font-bold text-sm flex items-center gap-2" style={{ color: theme.heading }}>
                CodeMirror IDE — {langLabel}
                <span
                  className="text-[10px] px-2 py-0.5 rounded-full font-mono"
                  style={{ background: theme.accentSoft, color: theme.accent }}
                >
                  {lang}
                </span>
              </div>
              <div className="text-[11px] opacity-70">
                Coloration multi-lignes · Parenthèses assorties · Autocomplétion (Ctrl+Espace) · Commenter (Ctrl+/)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="px-2.5 py-1 rounded-lg border text-xs font-semibold outline-none"
              style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              title="Langage du bloc"
            >
              {CODE_LANGUAGES_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} ({item.id})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTabSize((s) => (s === 2 ? 4 : 2))}
              className="px-2 py-1 rounded-lg border text-[11px] font-mono cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.muted }}
              title="Changer la largeur d'indentation"
            >
              Tab:{tabSize}
            </button>

            <button
              type="button"
              onClick={handleToggleComment}
              className="px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.text }}
              title="Commenter / décommenter (Ctrl+/)"
            >
              <MessageSquareCode className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              Commenter
            </button>

            <button
              type="button"
              onClick={triggerManualComplete}
              className="px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, color: theme.text }}
              title="Ouvrir l'autocomplétion (Ctrl+Espace)"
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accent }} />
              Compléter
            </button>

            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(code);
                setCopied(true);
                setTimeout(() => setCopied(false), 1400);
              }}
              className="px-2 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer"
              style={{ borderColor: theme.border, color: theme.text }}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copié' : 'Copier'}
            </button>

            <button
              type="button"
              data-codemirror-save-btn="1"
              onClick={() => {
                onSave(code, lang);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer hover:opacity-90"
              style={{ background: theme.accent }}
            >
              {mode === 'insert' ? 'Insérer dans la note' : 'Appliquer dans la note'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick snippets strip */}
        {quickSnippets.length > 0 && (
          <div
            className="px-4 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto shrink-0"
            style={{ background: theme.sidebarBg, borderColor: theme.border }}
          >
            <span className="text-[10.5px] font-bold uppercase opacity-70 shrink-0">
              Modèles {langLabel} :
            </span>
            {quickSnippets.map((sn) => (
              <button
                key={sn.id}
                type="button"
                title={sn.detail}
                onClick={() => insertSnippet(sn.code)}
                className="px-2 py-0.5 rounded-md border text-[11px] font-mono whitespace-nowrap cursor-pointer hover:opacity-85 shrink-0"
                style={{ background: theme.cardBg, borderColor: theme.border, color: theme.accent }}
              >
                + {sn.label}
              </button>
            ))}
          </div>
        )}

        {/* CodeMirror Editor Host */}
        <div className="flex-1 min-h-0 relative overflow-hidden">
          <div ref={hostRef} className="w-full h-full" />

          {completions.length > 0 && compAnchor && (
            <div
              className="fixed w-80 max-h-60 overflow-y-auto rounded-xl border shadow-2xl p-1 space-y-0.5 z-[99990]"
              style={{
                left: Math.max(12, Math.min(window.innerWidth - 336, compAnchor.left)),
                top: Math.max(12, Math.min(window.innerHeight - 256, compAnchor.top)),
                background: theme.cardBg,
                borderColor: theme.border,
                color: theme.text,
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {completions.map((item, idx) => {
                const active = idx === compIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setCompIdx(idx)}
                    onClick={() => applyCandidate(item)}
                    className="w-full text-left px-2 py-1 rounded-md text-xs flex items-center gap-2 cursor-pointer"
                    style={{
                      background: active ? theme.accentSoft : 'transparent',
                      outline: active ? `1px solid ${theme.accent}` : 'none',
                    }}
                  >
                    <span
                      className="text-[9px] font-mono font-bold px-1 py-0.5 rounded shrink-0"
                      style={{ background: theme.appBg, color: theme.accent }}
                    >
                      {item.kindBadge}
                    </span>
                    <span className="font-mono text-[11.5px] truncate flex-1">{item.label}</span>
                    <span className="text-[10px] opacity-65 truncate max-w-[95px]">{item.detail}</span>
                    {active && <CornerDownLeft className="w-3 h-3 shrink-0" style={{ color: theme.accent }} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div
          className="px-4 py-1.5 border-t flex items-center justify-between text-[11px] shrink-0"
          style={{ borderColor: theme.border, background: theme.sidebarBg, color: theme.muted }}
        >
          <span>
            Ligne {cursorMeta.line}, Col {cursorMeta.col} · {code.split(/\r?\n/).length} lignes
          </span>
          <span>
            CodeMirror 6 · {langLabel} · Ctrl+Espace complétion · Tab indenter · Ctrl+/ commenter
          </span>
        </div>
      </div>
    </div>
  );
};

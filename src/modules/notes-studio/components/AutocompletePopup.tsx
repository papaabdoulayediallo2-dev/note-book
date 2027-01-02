import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Code2, CornerDownLeft, Link2, Zap } from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import type { CodeCompletionCandidate } from '../utils/codeMirrorLanguages';
import type { WordSuggestionItem } from '../utils/wordAutocomplete';
import type { SlashCommandItem } from '../utils/wikiFeatures';

export interface CaretPopupAnchor {
  left: number;
  top: number;
  lineHeight: number;
}

export interface SimpleCompletionItem {
  label: string;
  insert: string;
}

interface AutocompletePopupProps {
  kind: 'word' | 'wiki' | 'tag' | 'slash' | 'code';
  theme: NotesThemePreset;
  anchor: CaretPopupAnchor | null;
  activeIndex: number;
  onHoverIndex?: (idx: number) => void;
  isTransclusion?: boolean;
  wordSuggestions?: WordSuggestionItem[];
  simpleSuggestions?: SimpleCompletionItem[];
  slashSuggestions?: SlashCommandItem[];
  codeSuggestions?: CodeCompletionCandidate[];
  codeLangLabel?: string;
  onSelectWord?: (item: WordSuggestionItem) => void;
  onSelectSimple?: (insert: string) => void;
  onSelectSlash?: (item: SlashCommandItem) => void;
  onSelectCode?: (item: CodeCompletionCandidate) => void;
}

function renderHighlightedLabel(
  label: string,
  matchedIndices: number[],
  accentColor: string,
): React.ReactNode {
  if (!matchedIndices || matchedIndices.length === 0) return label;
  const set = new Set(matchedIndices);
  const parts: React.ReactNode[] = [];
  let buf = '';
  let bufHighlighted = false;

  const flush = (key: number) => {
    if (!buf) return;
    if (bufHighlighted) {
      parts.push(
        <span key={key} className="font-bold" style={{ color: accentColor }}>
          {buf}
        </span>,
      );
    } else {
      parts.push(<React.Fragment key={key}>{buf}</React.Fragment>);
    }
    buf = '';
  };

  for (let i = 0; i < label.length; i += 1) {
    const isHit = set.has(i);
    if (i === 0) {
      bufHighlighted = isHit;
      buf = label[i];
    } else if (isHit === bufHighlighted) {
      buf += label[i];
    } else {
      flush(i);
      bufHighlighted = isHit;
      buf = label[i];
    }
  }
  flush(label.length);
  return parts;
}

export const AutocompletePopup: React.FC<AutocompletePopupProps> = ({
  kind,
  theme,
  anchor,
  activeIndex,
  onHoverIndex,
  isTransclusion = false,
  wordSuggestions = [],
  simpleSuggestions = [],
  slashSuggestions = [],
  codeSuggestions = [],
  codeLangLabel = 'Code',
  onSelectWord,
  onSelectSimple,
  onSelectSlash,
  onSelectCode,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);

  const count =
    kind === 'word'
      ? wordSuggestions.length
      : kind === 'code'
        ? codeSuggestions.length
        : kind === 'slash'
          ? slashSuggestions.length
          : simpleSuggestions.length;

  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-ac-row="${activeIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, count]);

  if (count === 0 || typeof document === 'undefined') return null;

  const width = kind === 'word' ? 300 : kind === 'code' ? 340 : 320;
  const estHeight = Math.min(248, count * 29 + (kind === 'word' ? 12 : 34));

  let left = anchor ? anchor.left : 80;
  let top = anchor ? anchor.top + anchor.lineHeight + 4 : window.innerHeight - estHeight - 36;

  if (typeof window !== 'undefined') {
    left = Math.max(8, Math.min(window.innerWidth - width - 8, left));
    if (anchor && top + estHeight > window.innerHeight - 12) {
      const aboveTop = anchor.top - estHeight - 4;
      if (aboveTop >= 8) {
        top = aboveTop;
      } else {
        top = Math.max(8, window.innerHeight - estHeight - 12);
      }
    } else {
      top = Math.max(8, Math.min(window.innerHeight - estHeight - 8, top));
    }
  }

  return createPortal(
    <div
      ref={listRef}
      data-notes-autocomplete-popup={kind}
      className="fixed overflow-y-auto rounded-lg border shadow-2xl p-1 space-y-0.5 select-none"
      style={{
        top,
        left,
        width,
        maxHeight: 248,
        zIndex: 99980,
        background: theme.cardBg,
        borderColor: theme.border,
        color: theme.text,
      }}
      onMouseDown={(e) => {
        // Keep focus on the active editor instead of blurring textarea/contentEditable
        e.preventDefault();
      }}
    >
      {kind !== 'word' && (
        <div className="px-2 py-0.5 text-[10px] font-semibold uppercase flex items-center gap-1.5" style={{ color: theme.muted }}>
          {kind === 'code' ? (
            <>
              <Code2 className="w-3 h-3" style={{ color: theme.accent }} />
              <span>CodeMirror · {codeLangLabel} (Tab/Entrée)</span>
            </>
          ) : kind === 'slash' ? (
            'Menu / Commandes rapides (↑/↓/Entrée)'
          ) : kind === 'wiki' ? (
            isTransclusion
              ? 'Transclusion ![[Note#Section]]'
              : 'Lien Wiki [[Note#Section]]'
          ) : (
            'Tags #hiérarchie'
          )}
        </div>
      )}

      {kind === 'code' &&
        codeSuggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              data-ac-row={idx}
              onMouseEnter={() => onHoverIndex?.(idx)}
              onClick={() => onSelectCode?.(item)}
              className="w-full text-left px-2 py-1 rounded-md text-xs cursor-pointer flex items-center gap-2 transition-colors"
              style={{
                color: theme.text,
                background: isActive ? theme.accentSoft : 'transparent',
                outline: isActive ? `1px solid ${theme.accent}` : 'none',
              }}
            >
              <span
                className="text-[9px] font-mono font-bold px-1 py-0.5 rounded shrink-0"
                style={{ background: theme.appBg, color: theme.accent }}
              >
                {item.kindBadge}
              </span>
              <span className="font-mono text-[11.5px] truncate flex-1 min-w-0">
                {renderHighlightedLabel(item.label, item.matchedIndices, theme.accent)}
              </span>
              <span
                className="text-[10px] truncate max-w-[100px] shrink-0"
                style={{ color: theme.muted }}
                title={item.detail}
              >
                {item.detail}
              </span>
              {isActive && (
                <CornerDownLeft
                  className="w-3.5 h-3.5 shrink-0 opacity-85"
                  style={{ color: theme.accent }}
                />
              )}
            </button>
          );
        })}

      {kind === 'word' &&
        wordSuggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              data-ac-row={idx}
              onMouseEnter={() => onHoverIndex?.(idx)}
              onClick={() => onSelectWord?.(item)}
              className="w-full text-left px-2 py-1 rounded-md text-xs cursor-pointer flex items-center gap-2 transition-colors"
              style={{
                color: theme.text,
                background: isActive ? theme.accentSoft : 'transparent',
                outline: isActive ? `1px solid ${theme.accent}` : 'none',
              }}
            >
              {item.kind === 'snippet' ? (
                <Zap
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: theme.accent }}
                />
              ) : item.kind === 'wikilink' ? (
                <Link2
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: theme.accent }}
                />
              ) : (
                <span
                  className="text-[10px] font-mono font-semibold shrink-0 w-5 text-center rounded"
                  style={{ color: theme.muted }}
                >
                  abc
                </span>
              )}

              <span className="font-mono text-[12px] truncate flex-1 min-w-0">
                {renderHighlightedLabel(item.label, item.matchedIndices, theme.accent)}
              </span>

              {(item.kind === 'snippet' || item.kind === 'wikilink') && item.sourceLabel && (
                <span
                  className="text-[10px] truncate max-w-[92px] shrink-0"
                  style={{ color: theme.muted }}
                  title={item.preview || item.insertText || item.sourceLabel}
                >
                  {item.sourceLabel}
                </span>
              )}

              {isActive && (
                <CornerDownLeft
                  className="w-3.5 h-3.5 shrink-0 opacity-85"
                  style={{ color: theme.accent }}
                />
              )}
            </button>
          );
        })}

      {kind === 'slash' &&
        slashSuggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              data-ac-row={idx}
              onMouseEnter={() => onHoverIndex?.(idx)}
              onClick={() => onSelectSlash?.(item)}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:opacity-90 cursor-pointer flex items-center justify-between gap-2"
              style={{
                color: theme.text,
                background: isActive ? theme.accentSoft : 'transparent',
                outline: isActive ? `1px solid ${theme.accent}` : 'none',
              }}
            >
              <span className="font-medium truncate">{item.label}</span>
              <span className="text-[10px] shrink-0" style={{ color: theme.muted }}>
                {item.hint}
              </span>
            </button>
          );
        })}

      {(kind === 'wiki' || kind === 'tag') &&
        simpleSuggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={`${item.insert}-${idx}`}
              type="button"
              data-ac-row={idx}
              onMouseEnter={() => onHoverIndex?.(idx)}
              onClick={() => onSelectSimple?.(item.insert)}
              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:opacity-90 cursor-pointer flex items-center justify-between gap-2"
              style={{
                color: theme.text,
                background: isActive ? theme.accentSoft : 'transparent',
                outline: isActive ? `1px solid ${theme.accent}` : 'none',
              }}
            >
              <span className="truncate">{item.label}</span>
              {isActive && (
                <CornerDownLeft
                  className="w-3.5 h-3.5 shrink-0 opacity-85"
                  style={{ color: theme.accent }}
                />
              )}
            </button>
          );
        })}
    </div>,
    document.body,
  );
};

import React, { useMemo, useState } from 'react';
import {
  Columns,
  GripVertical,
  Link2,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { SyncedBlockRecord } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { filterSlashCommands, resolveDynamicEmbed, type SlashCommandItem } from '../utils/wikiFeatures';

interface NotionBlock {
  id: string;
  raw: string;
}

/** Splits Markdown cleanly into logical top-level blocks (preserving fences, math, callouts, columns). */
export function splitMarkdownIntoBlocks(markdown: string): NotionBlock[] {
  const lines = markdown.split(/\r?\n/);
  const out: NotionBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) {
      i += 1;
      continue;
    }

    const fm = t.match(/^(`{3,}|~{3,})/);
    if (fm) {
      const fChar = fm[1][0];
      const fLen = fm[1].length;
      const buf = [line];
      i += 1;
      while (i < lines.length) {
        const ct = lines[i].trim();
        let isClose = ct.length >= fLen;
        if (isClose) {
          for (let ci = 0; ci < ct.length; ci += 1) {
            if (ct[ci] !== fChar) {
              isClose = false;
              break;
            }
          }
        }
        if (isClose) break;
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        buf.push(lines[i]);
        i += 1;
      }
      out.push({ id: `blk_${out.length}`, raw: buf.join('\n') });
      continue;
    }

    if (/^:::synced\s+/i.test(t)) {
      const buf = [line];
      i += 1;
      while (i < lines.length && lines[i].trim() !== ':::') {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        buf.push(lines[i]);
        i += 1;
      }
      out.push({ id: `blk_${out.length}`, raw: buf.join('\n') });
      continue;
    }

    if (t.startsWith('$$') && !(t.endsWith('$$') && t.length > 4)) {
      const buf = [line];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('$$')) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        buf.push(lines[i]);
        i += 1;
      }
      out.push({ id: `blk_${out.length}`, raw: buf.join('\n') });
      continue;
    }

    if (t.startsWith('>')) {
      const buf = [line];
      i += 1;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i]);
        i += 1;
      }
      out.push({ id: `blk_${out.length}`, raw: buf.join('\n') });
      continue;
    }

    out.push({ id: `blk_${out.length}`, raw: line });
    i += 1;
  }

  return out;
}

export function joinBlocksToMarkdown(blocks: NotionBlock[]): string {
  return blocks
    .map((b) => b.raw.trimEnd())
    .filter((b) => b.length > 0)
    .join('\n\n');
}

interface NotionBlockEditorProps {
  content: string;
  readOnly?: boolean;
  theme: NotesThemePreset;
  syncedBlocks?: Record<string, SyncedBlockRecord>;
  onChangeContent: (next: string) => void;
  onSaveSyncedBlock?: (id: string, title: string, body: string) => void;
  onRunActionButton?: (actionType: string, payload: string, label: string) => void;
}

export const NotionBlockEditor: React.FC<NotionBlockEditorProps> = ({
  content,
  readOnly = false,
  theme,
  syncedBlocks = {},
  onChangeContent,
  onSaveSyncedBlock,
  onRunActionButton,
}) => {
  const blocks = useMemo(() => splitMarkdownIntoBlocks(content), [content]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropHint, setDropHint] = useState<{ idx: number; mode: 'above' | 'side' } | null>(null);
  const [slashBlockIdx, setSlashBlockIdx] = useState<number | null>(null);

  const commitBlocks = (next: NotionBlock[]) => {
    onChangeContent(joinBlocksToMarkdown(next));
  };

  const handleDropOnBlock = (targetIdx: number, mode: 'above' | 'side') => {
    if (readOnly || dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDropHint(null);
      return;
    }

    if (mode === 'side') {
      // Combine dragged block + target block side-by-side into a multi-column block (up to 5 columns!)
      const dragged = blocks[dragIdx];
      const target = blocks[targetIdx];
      const extractPanes = (raw: string): string[] => {
        const m = raw.trim().match(/^```columns\r?\n([\s\S]*?)\r?\n```$/);
        if (!m) return [raw.trim()];
        return m[1].split(/\r?\n===\r?\n/).map((s) => s.trim());
      };
      const panes = [...extractPanes(target.raw), ...extractPanes(dragged.raw)].slice(0, 5);
      const mergedRaw = `\`\`\`columns\n${panes.join('\n===\n')}\n\`\`\``;
      const next = blocks
        .map((b, i) => (i === targetIdx ? { ...b, raw: mergedRaw } : b))
        .filter((_, i) => i !== dragIdx);
      commitBlocks(next);
    } else {
      const copy = [...blocks];
      const [moved] = copy.splice(dragIdx, 1);
      const insertAt = dragIdx < targetIdx ? targetIdx - 1 : targetIdx;
      copy.splice(Math.max(0, insertAt), 0, moved);
      commitBlocks(copy);
    }

    setDragIdx(null);
    setDropHint(null);
  };

  const updateBlockRaw = (idx: number, raw: string) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, raw } : b));
    commitBlocks(next);
  };

  const applySlashToBlock = (idx: number, item: SlashCommandItem) => {
    setSlashBlockIdx(null);
    const snippet =
      item.snippet?.trim() ??
      (item.action === 'modal_math'
        ? '$$\n\\sum_{i=1}^{n} x_i\n$$'
        : item.action === 'modal_code'
        ? '```sql\nSELECT * FROM notes;\n```'
        : item.action === 'modal_table'
        ? '| Titre 1 | Titre 2 |\n| --- | --- |\n| Donnée 1 | Donnée 2 |'
        : '> Bloc');
    updateBlockRaw(idx, snippet);
  };

  return (
    <div className="space-y-2 p-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between text-[11px] pb-2 border-b" style={{ borderColor: theme.border, color: theme.muted }}>
        <span>Mode Blocs (Glissez ⋮⋮ pour réorganiser · Zone droite → Colonnes 2 à 5)</span>
        {!readOnly && (
          <button
            type="button"
            onClick={() => commitBlocks([...blocks, { id: `blk_${Date.now()}`, raw: 'Nouveau bloc — tapez / pour insérer' }])}
            className="px-2.5 py-1 rounded-lg text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{ background: theme.accent }}
          >
            <Plus className="w-3 h-3" /> Ajouter un bloc
          </button>
        )}
      </div>

      {blocks.length === 0 ? (
        <div className="p-8 text-center text-xs opacity-70">
          Aucun bloc. Cliquez « + Ajouter un bloc » ci-dessus.
        </div>
      ) : (
        blocks.map((blk, idx) => {
          const trim = blk.raw.trim();
          const colMatch = trim.match(/^```columns\r?\n([\s\S]*?)\r?\n```$/);
          const syncMatch = trim.match(/^:::synced\s+(\S+)(?:\s+([^\n]*))?\r?\n([\s\S]*?)\r?\n:::$/i);
          const embedMatch = trim.match(/^\[embed:(https?:\/\/[^\s\]]+)\]$/i);
          const actionMatch = trim.match(/^\[action-btn:([^|\n\]]+)\|([^|\n\]]+)(?:\|([^\n\]]*))?\]$/i);
          const isDropAbove = dropHint?.idx === idx && dropHint.mode === 'above';
          const isDropSide = dropHint?.idx === idx && dropHint.mode === 'side';

          return (
            <div
              key={`${blk.id}_${idx}`}
              onDragOver={(e) => {
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const nearRight = e.clientX > rect.right - 90;
                setDropHint({ idx, mode: nearRight ? 'side' : 'above' });
              }}
              onDragLeave={() => setDropHint(null)}
              onDrop={(e) => {
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const nearRight = e.clientX > rect.right - 90;
                handleDropOnBlock(idx, nearRight ? 'side' : 'above');
              }}
              className="group relative flex items-start gap-1.5 rounded-xl border p-2 transition-all"
              style={{
                background: theme.cardBg,
                borderColor: isDropSide ? '#38bdf8' : isDropAbove ? theme.accent : theme.border,
                boxShadow: isDropSide ? 'inset -4px 0 0 #38bdf8' : isDropAbove ? `inset 0 3px 0 ${theme.accent}` : 'none',
              }}
            >
              {/* Drag Handle */}
              {!readOnly && (
                <div
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDropHint(null);
                  }}
                  className="p-1 rounded cursor-grab active:cursor-grabbing opacity-45 group-hover:opacity-100 shrink-0"
                  title="Glisser (vertical = déplacer · bord droit d’un bloc = créer 2..5 colonnes)"
                >
                  <GripVertical className="w-4 h-4" />
                </div>
              )}

              {/* Block Body */}
              <div className="flex-1 min-w-0 space-y-1.5">
                {colMatch ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: '#38bdf8' }}>
                      <span className="inline-flex items-center gap-1">
                        <Columns className="w-3 h-3" /> Disposition multi-colonnes ({colMatch[1].split(/\r?\n===\r?\n/).length}/5)
                      </span>
                      {!readOnly && colMatch[1].split(/\r?\n===\r?\n/).length < 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateBlockRaw(idx, `\`\`\`columns\n${colMatch[1].trim()}\n===\nNouvelle colonne\n\`\`\``)
                          }
                          className="underline cursor-pointer"
                        >
                          + Colonne
                        </button>
                      )}
                    </div>
                    <div
                      className="grid gap-2"
                      style={{
                        gridTemplateColumns: `repeat(${Math.min(5, Math.max(2, colMatch[1].split(/\r?\n===\r?\n/).length))}, minmax(0, 1fr))`,
                      }}
                    >
                      {colMatch[1].split(/\r?\n===\r?\n/).map((pane, pIdx, arr) => (
                        <textarea
                          key={pIdx}
                          readOnly={readOnly}
                          value={pane}
                          rows={Math.max(2, pane.split('\n').length)}
                          onChange={(e) => {
                            const updated = arr.map((x, j) => (j === pIdx ? e.target.value : x));
                            updateBlockRaw(idx, `\`\`\`columns\n${updated.join('\n===\n')}\n\`\`\``);
                          }}
                          className="w-full p-2 rounded-lg border text-xs bg-transparent outline-none resize-y"
                          style={{ borderColor: theme.border, background: theme.appBg }}
                        />
                      ))}
                    </div>
                  </div>
                ) : syncMatch ? (
                  (() => {
                    const syncId = syncMatch[1];
                    const syncTitle = syncMatch[2] || syncId;
                    const liveBody = syncedBlocks[syncId]?.content ?? syncMatch[3];
                    return (
                      <div className="p-2.5 rounded-lg border-2 space-y-1.5" style={{ borderColor: theme.accent, background: theme.appBg }}>
                        <div className="flex items-center justify-between text-[10px] font-bold" style={{ color: theme.accent }}>
                          <span className="inline-flex items-center gap-1">
                            <RefreshCw className="w-3 h-3" /> Bloc synchronisé : {syncTitle} ({syncId})
                          </span>
                          <span>Mis à jour dans tout le coffre</span>
                        </div>
                        <textarea
                          readOnly={readOnly}
                          value={liveBody}
                          rows={Math.max(2, liveBody.split('\n').length)}
                          onChange={(e) => {
                            const nextBody = e.target.value;
                            onSaveSyncedBlock?.(syncId, syncTitle, nextBody);
                            updateBlockRaw(idx, `:::synced ${syncId} ${syncTitle}\n${nextBody}\n:::`);
                          }}
                          className="w-full bg-transparent outline-none text-xs resize-y"
                        />
                      </div>
                    );
                  })()
                ) : embedMatch ? (
                  (() => {
                    const info = resolveDynamicEmbed(embedMatch[1]);
                    return (
                      <div className="rounded-lg border p-2 space-y-1.5" style={{ borderColor: theme.border, background: theme.appBg }}>
                        <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: theme.accent }}>
                          <span className="inline-flex items-center gap-1"><Link2 className="w-3 h-3" /> Embed {info.provider}</span>
                          <input
                            type="url"
                            readOnly={readOnly}
                            value={embedMatch[1]}
                            onChange={(e) => updateBlockRaw(idx, `[embed:${e.target.value}]`)}
                            className="bg-transparent border-b outline-none text-[10px] w-72"
                            style={{ borderColor: theme.border, color: theme.text }}
                          />
                        </div>
                        {info.embedUrl && (
                          <iframe src={info.embedUrl} title={info.provider} className="w-full h-44 rounded border" style={{ borderColor: theme.border }} />
                        )}
                      </div>
                    );
                  })()
                ) : actionMatch ? (
                  <div className="flex items-center justify-between p-2 rounded-lg border" style={{ borderColor: theme.border, background: theme.appBg }}>
                    <button
                      type="button"
                      onClick={() => onRunActionButton?.(actionMatch[2].trim(), (actionMatch[3] || '').trim(), actionMatch[1].trim())}
                      className="px-3 py-1.5 rounded-lg text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ background: theme.accent }}
                    >
                      <Play className="w-3.5 h-3.5" /> {actionMatch[1].trim()}
                    </button>
                    <span className="text-[10px] opacity-65 font-mono">{actionMatch[2].trim()}</span>
                  </div>
                ) : (
                  <textarea
                    readOnly={readOnly}
                    value={blk.raw}
                    rows={Math.max(1, blk.raw.split('\n').length)}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateBlockRaw(idx, v);
                      if (v.trimStart().startsWith('/')) setSlashBlockIdx(idx);
                      else if (slashBlockIdx === idx) setSlashBlockIdx(null);
                    }}
                    className="w-full bg-transparent outline-none text-xs resize-y leading-relaxed"
                    style={{ color: theme.text }}
                  />
                )}

                {slashBlockIdx === idx && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {filterSlashCommands(blk.raw.trimStart().slice(1)).slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => applySlashToBlock(idx, item)}
                        className="px-2 py-0.5 rounded border text-[10px] cursor-pointer hover:opacity-85"
                        style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Block Controls */}
              {!readOnly && (
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const copy = [...blocks];
                      copy.splice(idx + 1, 0, { id: `blk_${Date.now()}`, raw: 'Nouveau bloc' });
                      commitBlocks(copy);
                    }}
                    className="p-1 rounded hover:bg-white/10 cursor-pointer"
                    title="Insérer un bloc en dessous"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => commitBlocks(blocks.filter((_, i) => i !== idx))}
                    className="p-1 rounded hover:text-rose-400 cursor-pointer"
                    title="Supprimer ce bloc"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};

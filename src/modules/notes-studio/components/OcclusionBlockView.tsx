import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Pencil, RotateCcw } from 'lucide-react';
import type { NoteAttachment, NoteRecord } from '../types';
import { parseOcclusionBlock } from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface OcclusionBlockViewProps {
  code: string;
  blockKey: string;
  lineIndex?: number;
  note: NoteRecord;
  attachmentUrls: Record<string, string>;
  onLoadAttachmentPreview: (att: NoteAttachment) => void;
  onEditOcclusion?: (code: string, lineIndex: number, resolvedSrc: string) => void;
  theme: NotesThemePreset;
}

export const OcclusionBlockView: React.FC<OcclusionBlockViewProps> = ({
  code,
  blockKey,
  lineIndex,
  note,
  attachmentUrls,
  onLoadAttachmentPreview,
  onEditOcclusion,
  theme,
}) => {
  const data = useMemo(() => parseOcclusionBlock(code), [code]);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const requestedAttRef = React.useRef<string>('');

  const attId = data?.image.startsWith('attachment:')
    ? data.image.slice('attachment:'.length).trim()
    : '';
  const resolvedSrc = attId ? attachmentUrls[attId] || '' : data?.image || '';

  useEffect(() => {
    if (!attId || resolvedSrc) return;
    if (requestedAttRef.current === attId) return;
    const att = note.attachments.find((a) => a.id === attId);
    if (att) {
      requestedAttRef.current = attId;
      onLoadAttachmentPreview(att);
    }
  }, [attId, resolvedSrc, note.attachments, onLoadAttachmentPreview]);

  if (!data) {
    return (
      <div
        className="rounded-xl border p-3.5 text-xs my-2"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
      >
        Bloc Image Occlusion incomplet — utilisez <code className="font-mono">image=...</code> et au moins un{' '}
        <code className="font-mono">box=...</code>.
      </div>
    );
  }

  const toggleBox = (id: string) => {
    const clicked = data.boxes.find((b) => b.id === id);
    const grp = clicked?.group?.trim();
    if (!grp) {
      setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
      return;
    }
    const nextState = !revealedIds[id];
    setRevealedIds((prev) => {
      const next = { ...prev };
      data.boxes.forEach((b) => {
        if (b.group?.trim() === grp) next[b.id] = nextState;
      });
      return next;
    });
  };

  const revealAll = () => {
    const next: Record<string, boolean> = {};
    data.boxes.forEach((b) => {
      next[b.id] = true;
    });
    setRevealedIds(next);
  };

  const hideAll = () => setRevealedIds({});
  const revealedCount = data.boxes.filter((b) => Boolean(revealedIds[b.id])).length;

  return (
    <div
      className="rounded-xl border p-3.5 my-2.5 space-y-2.5"
      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b text-[11px]"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px]"
            style={{
              background: theme.accentSoft,
              border: `1px solid ${theme.accent}44`,
              color: theme.accent,
            }}
          >
            <ImageIcon className="w-3 h-3" />
            Image Occlusion
          </span>
          <span className="font-semibold truncate" style={{ color: theme.heading }}>
            {data.title}
          </span>
          <span className="font-mono text-[10.5px]" style={{ color: theme.muted }}>
            ({revealedCount}/{data.boxes.length} révélées)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onEditOcclusion && typeof lineIndex === 'number' && !note.is_read_only && !note.is_locked && (
            <button
              type="button"
              data-edit-occlusion-btn="1"
              onClick={() => onEditOcclusion(code, lineIndex, resolvedSrc)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.accent, background: theme.accentSoft, color: theme.accent }}
              title="Déplacer, redessiner ou renommer les caches existants"
            >
              <Pencil className="w-3 h-3" /> Modifier les caches
            </button>
          )}
          <button
            type="button"
            onClick={revealAll}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer hover:opacity-85"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
          >
            <Eye className="w-3 h-3" /> Tout révéler
          </button>
          <button
            type="button"
            onClick={hideAll}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer hover:opacity-85"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
          >
            <EyeOff className="w-3 h-3" />
            {revealedCount > 0 ? <RotateCcw className="w-3 h-3" /> : null}
            Masquer tout
          </button>
        </div>
      </div>

      {/* Interactive Anatomical Image + Numbered Masks */}
      {resolvedSrc ? (
        <div className="relative w-full max-w-2xl mx-auto rounded-lg overflow-hidden border select-none" style={{ borderColor: theme.border, background: '#0b0f17' }}>
          <img
            src={resolvedSrc}
            alt={data.title}
            className="w-full h-auto block pointer-events-none"
          />
          {data.boxes.map((box, idx) => {
            const isRevealed = Boolean(revealedIds[box.id]);
            return (
              <button
                key={`${blockKey}-box-${box.id}`}
                type="button"
                onClick={() => toggleBox(box.id)}
                title={
                  isRevealed
                    ? `${box.label || `Zone #${idx + 1}`} — Cliquer pour masquer`
                    : `${box.hint ? `Indice : ${box.hint} — ` : ''}Cliquer pour révéler`
                }
                className="absolute flex items-center justify-center transition-all cursor-pointer rounded"
                style={{
                  left: `${box.xPct}%`,
                  top: `${box.yPct}%`,
                  width: `${box.wPct}%`,
                  height: `${box.hPct}%`,
                  background: isRevealed ? 'rgba(16,185,129,0.12)' : theme.accent,
                  border: isRevealed ? '2px dashed #10b981' : '2px solid rgba(255,255,255,0.88)',
                  boxShadow: isRevealed ? 'none' : '0 2px 8px rgba(0,0,0,0.45)',
                }}
              >
                {!isRevealed ? (
                  <span className="px-1.5 py-0.5 rounded bg-black/55 text-white font-mono text-[11px] font-bold">
                    #{idx + 1}{box.group ? `·${box.group}` : ''}
                  </span>
                ) : (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow"
                    style={{ background: '#10b981' }}
                  >
                    #{idx + 1}{box.group ? `·${box.group}` : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div
          className="h-36 rounded-lg border flex items-center justify-center text-xs"
          style={{ borderColor: theme.border, background: theme.appBg, color: theme.muted }}
        >
          Chargement de la planche d&apos;anatomie…
        </div>
      )}

      {/* Legend Pills */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {data.boxes.map((box, idx) => {
          const isRevealed = Boolean(revealedIds[box.id]);
          return (
            <button
              key={`${blockKey}-leg-${box.id}`}
              type="button"
              onClick={() => toggleBox(box.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] cursor-pointer"
              style={{
                borderColor: isRevealed ? '#10b981' : theme.border,
                background: isRevealed ? 'rgba(16,185,129,0.10)' : theme.appBg,
                color: theme.heading,
              }}
            >
              <span
                className="font-mono font-bold text-[10.5px]"
                style={{ color: isRevealed ? '#10b981' : theme.accent }}
              >
                #{idx + 1}{box.group ? ` (${box.group})` : ''}
              </span>
              {isRevealed ? (
                <span>{box.label || `Zone ${idx + 1}`}</span>
              ) : (
                <span className="italic" style={{ color: theme.muted }}>
                  {box.hint ? `Indice : ${box.hint}` : 'Cliquer pour révéler…'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

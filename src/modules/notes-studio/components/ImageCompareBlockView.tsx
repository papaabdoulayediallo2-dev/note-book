import React, { useEffect, useMemo, useState } from 'react';
import { Columns2, SplitSquareHorizontal } from 'lucide-react';
import type { NoteAttachment, NoteRecord } from '../types';
import { parseImageCompareBlock } from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface ImageCompareBlockViewProps {
  code: string;
  note: NoteRecord;
  attachmentUrls: Record<string, string>;
  onLoadAttachmentPreview: (att: NoteAttachment) => void;
  theme: NotesThemePreset;
}

export const ImageCompareBlockView: React.FC<ImageCompareBlockViewProps> = ({
  code,
  note,
  attachmentUrls,
  onLoadAttachmentPreview,
  theme,
}) => {
  const data = useMemo(() => parseImageCompareBlock(code), [code]);
  const [viewMode, setViewMode] = useState<'slider' | 'side'>('slider');
  const [splitPct, setSplitPct] = useState(50);

  const resolveImg = (raw: string): string => {
    if (!raw) return '';
    if (raw.startsWith('attachment:')) {
      const id = raw.slice('attachment:'.length).trim();
      return attachmentUrls[id] || '';
    }
    return raw;
  };

  const leftSrc = data ? resolveImg(data.leftImage) : '';
  const rightSrc = data ? resolveImg(data.rightImage) : '';

  useEffect(() => {
    if (!data) return;
    [data.leftImage, data.rightImage].forEach((raw) => {
      if (!raw.startsWith('attachment:')) return;
      const attId = raw.slice('attachment:'.length).trim();
      if (attachmentUrls[attId]) return;
      const att = note.attachments.find((a) => a.id === attId);
      if (att) onLoadAttachmentPreview(att);
    });
  }, [data, note.attachments, attachmentUrls, onLoadAttachmentPreview]);

  if (!data) {
    return (
      <div
        className="rounded-xl border p-3.5 text-xs my-2"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
      >
        Comparateur incomplet — renseignez <code className="font-mono">leftImage=...</code> et{' '}
        <code className="font-mono">rightImage=...</code>.
      </div>
    );
  }

  return (
    <div
      className="my-3 rounded-xl border overflow-hidden"
      style={{ background: theme.cardBg, borderColor: theme.border }}
    >
      <div
        className="px-3.5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ background: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="font-bold" style={{ color: theme.heading }}>
          {data.title}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer"
            style={{
              background: viewMode === 'slider' ? theme.accentSoft : 'transparent',
              borderColor: viewMode === 'slider' ? theme.accent : theme.border,
              color: viewMode === 'slider' ? theme.accent : theme.muted,
            }}
          >
            <SplitSquareHorizontal className="w-3 h-3" /> Curseur
          </button>
          <button
            type="button"
            onClick={() => setViewMode('side')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer"
            style={{
              background: viewMode === 'side' ? theme.accentSoft : 'transparent',
              borderColor: viewMode === 'side' ? theme.accent : theme.border,
              color: viewMode === 'side' ? theme.accent : theme.muted,
            }}
          >
            <Columns2 className="w-3 h-3" /> Côte à côte
          </button>
        </div>
      </div>

      {viewMode === 'side' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">
          <div className="space-y-1.5">
            <span
              className="inline-block px-2 py-0.5 rounded text-[10.5px] font-bold"
              style={{ background: 'rgba(16,185,129,0.16)', color: '#10b981' }}
            >
              {data.leftLabel}
            </span>
            {leftSrc ? (
              <img src={leftSrc} alt={data.leftLabel} className="w-full max-h-80 object-contain rounded-lg border bg-black/40" style={{ borderColor: theme.border }} />
            ) : (
              <div className="h-40 rounded-lg border flex items-center justify-center text-xs" style={{ borderColor: theme.border, color: theme.muted }}>
                Chargement…
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <span
              className="inline-block px-2 py-0.5 rounded text-[10.5px] font-bold"
              style={{ background: 'rgba(239,68,68,0.16)', color: '#ef4444' }}
            >
              {data.rightLabel}
            </span>
            {rightSrc ? (
              <img src={rightSrc} alt={data.rightLabel} className="w-full max-h-80 object-contain rounded-lg border bg-black/40" style={{ borderColor: theme.border }} />
            ) : (
              <div className="h-40 rounded-lg border flex items-center justify-center text-xs" style={{ borderColor: theme.border, color: theme.muted }}>
                Chargement…
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-3 space-y-2">
          <div className="relative w-full max-h-96 overflow-hidden rounded-lg border bg-black/60 select-none" style={{ borderColor: theme.border }}>
            {rightSrc && (
              <img src={rightSrc} alt={data.rightLabel} className="w-full max-h-96 object-contain block" />
            )}
            {leftSrc && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img src={leftSrc} alt={data.leftLabel} className="w-full h-full object-contain block" />
              </div>
            )}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
              style={{ left: `${splitPct}%` }}
            />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-emerald-600/85 text-white text-[10px] font-bold">
              {data.leftLabel}
            </span>
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-rose-600/85 text-white text-[10px] font-bold">
              {data.rightLabel}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>
      )}

      {data.caption && (
        <div className="px-3.5 pb-2.5 text-[11px] italic" style={{ color: theme.muted }}>
          {data.caption}
        </div>
      )}
    </div>
  );
};

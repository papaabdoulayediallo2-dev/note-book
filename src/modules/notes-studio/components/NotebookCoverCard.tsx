import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Palette } from 'lucide-react';
import { getNotebookCoverSpec, type NotebookCoverId } from '../utils/inkNotebookEngine';

interface NotebookCoverCardProps {
  coverId: NotebookCoverId;
  title: string;
  subtitle?: string;
  fontFamily?: string;
  maxWidthPx?: number;
  onEditCover?: () => void;
}

export const NotebookCoverCard: React.FC<NotebookCoverCardProps> = ({
  coverId,
  title,
  subtitle,
  fontFamily,
  maxWidthPx = 794,
  onEditCover,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  if (!coverId || coverId === 'none') return null;
  const spec = getNotebookCoverSpec(coverId);

  if (collapsed) {
    return (
      <div
        data-notebook-cover={coverId}
        className="mx-auto w-full rounded-xl border px-4 py-2 flex items-center justify-between text-xs shadow-md"
        style={{
          maxWidth: `${maxWidthPx}px`,
          background: spec.bgCss,
          color: spec.textHex,
          borderColor: spec.accentHex,
        }}
      >
        <div className="flex items-center gap-2 font-bold truncate">
          <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: spec.accentHex }} />
          <span className="truncate">{title || 'Cahier'}</span>
          {subtitle && <span className="opacity-75 font-normal">— {subtitle}</span>}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-black/20 hover:bg-black/30 cursor-pointer"
        >
          <ChevronDown className="w-3 h-3" /> Afficher couverture
        </button>
      </div>
    );
  }

  const isLightCover = coverId === 'kraft_cloth' || coverId === 'marble_gold' || coverId === 'japanese_linen';

  return (
    <div
      data-notebook-cover={coverId}
      className="mx-auto w-full rounded-2xl border shadow-2xl relative overflow-hidden select-none"
      style={{
        maxWidth: `${maxWidthPx}px`,
        minHeight: '340px',
        background: spec.bgCss,
        color: spec.textHex,
        borderColor: isLightCover ? 'rgba(100,116,139,0.35)' : 'rgba(255,255,255,0.12)',
      }}
    >
      {/* 3D Left Spine or Spiral Rings or Cloth Binding */}
      {spec.bindingKind === 'spiral' ? (
        <div className="absolute left-2 top-3 bottom-3 w-5 flex flex-col justify-between py-1 pointer-events-none z-10">
          {Array.from({ length: 14 }, (_, i) => (
            <div
              key={i}
              className="h-2.5 w-full rounded-full border shadow-sm"
              style={{
                background: 'linear-gradient(90deg, #94a3b8 0%, #f8fafc 45%, #475569 100%)',
                borderColor: '#334155',
              }}
            />
          ))}
        </div>
      ) : spec.bindingKind === 'cloth' ? (
        <div
          className="absolute left-0 top-0 bottom-0 w-10 pointer-events-none z-10 border-r"
          style={{
            background: 'linear-gradient(90deg, rgba(15,23,42,0.88) 0%, rgba(30,41,59,0.82) 75%, rgba(0,0,0,0.28) 100%)',
            borderColor: 'rgba(255,255,255,0.15)',
          }}
        />
      ) : (
        <div
          className="absolute left-0 top-0 bottom-0 w-6 pointer-events-none z-10"
          style={{
            background: 'linear-gradient(90deg, rgba(0,0,0,0.38) 0%, rgba(255,255,255,0.08) 45%, transparent 100%)',
            borderRight: '1px solid rgba(0,0,0,0.22)',
          }}
        />
      )}

      {/* Vertical Elastic Strap for Leather Notebooks */}
      {spec.bindingKind === 'strap' && (
        <div
          className="absolute top-0 bottom-0 right-7 w-4 pointer-events-none z-10 shadow-lg"
          style={{
            background: `linear-gradient(90deg, ${spec.accentHex}dd 0%, ${spec.accentHex} 50%, rgba(0,0,0,0.35) 100%)`,
          }}
        />
      )}

      {/* Stitched Outer Frame */}
      <div
        className="absolute inset-3 rounded-xl pointer-events-none"
        style={{
          border: `1.5px dashed ${isLightCover ? 'rgba(100,116,139,0.38)' : 'rgba(255,255,255,0.22)'}`,
          left: spec.bindingKind === 'cloth' ? '48px' : spec.bindingKind === 'spiral' ? '34px' : '28px',
        }}
      />

      {/* Bookmark Ribbon at Bottom Edge */}
      <div
        className="absolute bottom-0 right-16 w-4 h-7 pointer-events-none"
        style={{
          background: spec.accentHex,
          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
        }}
      />

      {/* Cover Content Plate */}
      <div
        className="relative z-10 h-full min-h-[340px] flex flex-col justify-between py-8 pr-14"
        style={{ paddingLeft: spec.bindingKind === 'cloth' ? '68px' : spec.bindingKind === 'spiral' ? '52px' : '48px' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-bold uppercase tracking-[0.2em] px-2.5 py-1 rounded border"
            style={{
              borderColor: spec.accentHex,
              color: isLightCover ? spec.textHex : spec.accentHex,
              background: isLightCover ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.25)',
            }}
          >
            {spec.label}
          </span>
          <div className="flex items-center gap-1.5">
            {onEditCover && (
              <button
                type="button"
                onClick={onEditCover}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold bg-black/20 hover:bg-black/35 cursor-pointer"
              >
                <Palette className="w-3 h-3" /> Changer
              </button>
            )}
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold bg-black/20 hover:bg-black/35 cursor-pointer"
              title="Replier la couverture"
            >
              <ChevronUp className="w-3 h-3" /> Replier
            </button>
          </div>
        </div>

        {/* Central Title Frame / School Label */}
        <div
          className="my-6 p-6 rounded-xl border text-center space-y-2 shadow-inner"
          style={{
            background:
              coverId === 'spiral_blue' || coverId === 'kraft_cloth'
                ? 'rgba(255,255,255,0.92)'
                : isLightCover
                  ? 'rgba(255,255,255,0.68)'
                  : 'rgba(0,0,0,0.26)',
            color: coverId === 'spiral_blue' || coverId === 'kraft_cloth' ? '#1e293b' : spec.textHex,
            borderColor: spec.accentHex,
          }}
        >
          <div
            className="text-2xl sm:text-3xl font-bold tracking-tight break-words"
            style={{ fontFamily: fontFamily || 'Georgia, serif' }}
          >
            {title || 'Mon Cahier de Notes'}
          </div>
          {subtitle && (
            <div className="text-xs sm:text-sm opacity-80" style={{ fontFamily: fontFamily }}>
              {subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[10.5px] opacity-75">
          <span>Note-Book · Édition Locale</span>
          <span>{new Date().toLocaleDateString('fr-FR')}</span>
        </div>
      </div>
    </div>
  );
};

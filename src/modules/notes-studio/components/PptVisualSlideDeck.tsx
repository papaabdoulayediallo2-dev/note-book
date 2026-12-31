import React, { useEffect, useRef, useState } from 'react';
import type { PptxSlideData } from '../types';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

interface PptVisualSlideDeckProps {
  slides: PptxSlideData[];
  includeNotes: boolean;
  theme: NotesThemePreset;
  notice?: string | null;
  jumpSlide?: number | null;
}

function isDarkColorCss(bgCss?: string | null): boolean {
  if (!bgCss) return false;
  const match = bgCss.match(/#([0-9a-fA-F]{6})/);
  if (!match) return false;
  const hex = match[1];
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

export const PptVisualSlideDeck: React.FC<PptVisualSlideDeckProps> = ({
  slides,
  includeNotes,
  theme,
  notice,
  jumpSlide,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [deckWidthPx, setDeckWidthPx] = useState<number>(780);

  useEffect(() => {
    if (!jumpSlide || jumpSlide < 1 || !containerRef.current) return;
    const target = containerRef.current.querySelector(`[data-ppt-slide-idx="${jumpSlide}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [jumpSlide, slides.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 120) {
        setDeckWidthPx(Math.min(Math.max(280, w - 32), 960));
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // PowerPoint reference slide width ~720pt (960px @ 96dpi) -> proportional typography scaling
  const fontScale = deckWidthPx / 720;

  return (
    <div
      ref={containerRef}
      data-ppt-visual-deck="1"
      className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5"
      style={{ background: 'rgba(15, 23, 42, 0.35)' }}
    >
      {notice && (
        <div
          className="mx-auto text-[11px] px-3 py-1 rounded-lg border text-center truncate"
          style={{
            maxWidth: `${deckWidthPx}px`,
            background: theme.sidebarBg,
            borderColor: theme.border,
            color: theme.muted,
          }}
          title={notice}
        >
          {notice}
        </div>
      )}

      {slides.map((slide) => {
        const aspect = slide.aspect_ratio && slide.aspect_ratio >= 0.8 && slide.aspect_ratio <= 3.0
          ? slide.aspect_ratio
          : 16 / 9;
        const bgCss = slide.bg_css || '#ffffff';
        const darkBg = isDarkColorCss(bgCss);
        const elements = slide.elements ?? [];
        const hasElements = elements.length > 0;
        const hasBgImage = bgCss.startsWith('url(') || bgCss.includes('linear-gradient');

        return (
          <div
            key={slide.index}
            data-ppt-slide-idx={slide.index}
            className="mx-auto space-y-2"
            style={{ width: `${deckWidthPx}px`, maxWidth: '100%' }}
          >
            {/* Visual Proportional Slide Canvas */}
            <div
              className="relative w-full overflow-hidden rounded-lg shadow-xl border select-text"
              style={{
                aspectRatio: `${aspect}`,
                background: hasBgImage ? bgCss : bgCss,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                borderColor: 'rgba(148,163,184,0.28)',
                color: darkBg ? '#f8fafc' : '#1e293b',
              }}
            >
              {hasElements ? (
                elements.map((el, idx) => {
                  const left = `${Math.max(-5, Math.min(100, el.x_pct))}%`;
                  const top = `${Math.max(-5, Math.min(100, el.y_pct))}%`;
                  const width = `${Math.max(1, Math.min(110, el.w_pct))}%`;
                  const height = `${Math.max(1, Math.min(110, el.h_pct))}%`;

                  if (el.kind === 'image' && el.image_url) {
                    return (
                      <div
                        key={idx}
                        className="absolute overflow-hidden"
                        style={{ left, top, width, height }}
                      >
                        <img
                          src={el.image_url}
                          alt=""
                          className="w-full h-full object-contain"
                        />
                      </div>
                    );
                  }

                  if (el.kind === 'table' && el.table_rows && el.table_rows.length > 0) {
                    return (
                      <div
                        key={idx}
                        className="absolute overflow-auto"
                        style={{
                          left,
                          top,
                          width,
                          height,
                          background: el.fill || '#ffffff',
                          border: `1px solid ${el.stroke || '#cbd5e1'}`,
                        }}
                      >
                        <table
                          className="w-full h-full border-collapse"
                          style={{ fontSize: `${Math.max(8, 11 * fontScale)}px`, color: '#1e293b' }}
                        >
                          <tbody>
                            {el.table_rows.map((row, ri) => (
                              <tr key={ri} style={{ background: ri === 0 ? 'rgba(59,130,246,0.12)' : 'transparent' }}>
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className={`px-1.5 py-0.5 border border-slate-300 ${ri === 0 ? 'font-bold' : ''}`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }

                  const alignItems =
                    el.valign === 'middle'
                      ? 'center'
                      : el.valign === 'bottom'
                        ? 'flex-end'
                        : 'flex-start';

                  return (
                    <div
                      key={idx}
                      className="absolute overflow-hidden flex flex-col justify-start"
                      style={{
                        left,
                        top,
                        width,
                        height,
                        backgroundColor: el.fill || 'transparent',
                        border: el.stroke ? `1px solid ${el.stroke}` : undefined,
                        justifyContent: alignItems,
                        padding: `${Math.max(1, 3 * fontScale)}px ${Math.max(2, 6 * fontScale)}px`,
                      }}
                    >
                      {el.text_paragraphs.map((para, pi) => (
                        <div
                          key={pi}
                          style={{
                            textAlign: (para.align as 'left' | 'center' | 'right' | 'justify') || 'left',
                            paddingLeft: `${(para.level || 0) * 14 * fontScale}px`,
                            lineHeight: 1.25,
                            marginBottom: `${Math.max(1, 2 * fontScale)}px`,
                            wordBreak: 'break-word',
                          }}
                        >
                          {para.bullet && (
                            <span
                              style={{
                                marginRight: `${Math.max(3, 5 * fontScale)}px`,
                                color: para.runs[0]?.color || (darkBg ? '#e2e8f0' : '#334155'),
                                fontSize: `${Math.max(8, (para.runs[0]?.font_size_pt || 14) * fontScale)}px`,
                              }}
                            >
                              •
                            </span>
                          )}
                          {para.runs.map((run, ri) => (
                            <span
                              key={ri}
                              style={{
                                fontWeight: run.bold ? 700 : 400,
                                fontStyle: run.italic ? 'italic' : 'normal',
                                textDecoration: run.underline ? 'underline' : 'none',
                                color: run.color || (darkBg ? '#f8fafc' : '#1e293b'),
                                fontSize: `${Math.max(8, (run.font_size_pt || 14) * fontScale)}px`,
                                whiteSpace: 'pre-wrap',
                              }}
                            >
                              {run.text}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  );
                })
              ) : (
                <div
                  className="w-full h-full flex flex-col justify-between p-[6%]"
                  style={{ gap: `${Math.max(6, 12 * fontScale)}px` }}
                >
                  <div className="flex-1 min-h-0 flex gap-[4%] overflow-hidden">
                    <div className="flex-1 min-w-0 flex flex-col justify-start overflow-hidden">
                      <div
                        className="font-bold leading-snug mb-[3%]"
                        style={{
                          fontSize: `${Math.max(13, 24 * fontScale)}px`,
                          color: darkBg ? '#ffffff' : '#0f172a',
                        }}
                      >
                        {slide.title}
                      </div>
                      <div className="space-y-[1.5%] overflow-hidden">
                        {slide.paragraphs.map((p, pi) => (
                          <div
                            key={pi}
                            className="leading-snug"
                            style={{
                              fontSize: `${Math.max(9, 14 * fontScale)}px`,
                              color: darkBg ? '#e2e8f0' : '#334155',
                            }}
                          >
                            • {p}
                          </div>
                        ))}
                      </div>
                    </div>
                    {slide.images.length > 0 && (
                      <div className="w-[38%] shrink-0 flex flex-col gap-2 overflow-hidden">
                        {slide.images.slice(0, 3).map((imgUrl, ii) => (
                          <img
                            key={ii}
                            src={imgUrl}
                            alt=""
                            className="w-full max-h-[45%] object-contain rounded"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Subtle Slide Number Corner */}
              <div
                className="absolute bottom-1.5 right-2.5 text-[10px] font-semibold px-1.5 py-0.5 rounded pointer-events-none"
                style={{
                  background: darkBg ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.72)',
                  color: darkBg ? '#cbd5e1' : '#475569',
                }}
              >
                {slide.index} / {slides.length}
              </div>
            </div>

            {/* Speaker Notes Page Section (when "Avec notes" is selected) */}
            {includeNotes && slide.notes.trim() && (
              <div
                className="rounded-lg border px-4 py-3 text-xs whitespace-pre-wrap leading-relaxed"
                style={{
                  background: theme.cardBg,
                  borderColor: theme.border,
                  color: theme.text,
                }}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: theme.accent }}>
                  Notes — Diapo {slide.index}
                </div>
                {slide.notes}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

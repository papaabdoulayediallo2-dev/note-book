import React, { useMemo, useState } from 'react';
import { Award, Check, CheckSquare, ListChecks, RotateCcw, X } from 'lucide-react';
import { parseInlineMarkdown, parseQcmBlock, type InlineSegment } from '../utils/markdownEngine';
import { computeConcoursDiscordanceScore } from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { InlineMathSpan } from './MathMermaidRenderer';

interface QcmBlockViewProps {
  code: string;
  blockKey: string;
  theme: NotesThemePreset;
}

const renderRichSegments = (
  segments: InlineSegment[],
  keyPrefix: string,
  theme: NotesThemePreset,
): React.ReactNode =>
  segments.map((seg, idx) => {
    const k = `${keyPrefix}-${idx}`;
    switch (seg.kind) {
      case 'text':
        return <React.Fragment key={k}>{seg.text}</React.Fragment>;
      case 'math':
        return <InlineMathSpan key={k} tex={seg.tex} theme={theme} />;
      case 'code':
        return (
          <code
            key={k}
            className="px-1.5 py-0.5 rounded font-mono text-[0.9em]"
            style={{ background: theme.appBg, border: `1px solid ${theme.border}` }}
          >
            {seg.text}
          </code>
        );
      case 'bold':
        return <strong key={k}>{renderRichSegments(seg.children, `${k}-b`, theme)}</strong>;
      case 'italic':
        return <em key={k}>{renderRichSegments(seg.children, `${k}-i`, theme)}</em>;
      case 'strike':
        return <del key={k}>{renderRichSegments(seg.children, `${k}-s`, theme)}</del>;
      case 'underline':
        return <u key={k}>{renderRichSegments(seg.children, `${k}-u`, theme)}</u>;
      case 'sup':
        return <sup key={k}>{renderRichSegments(seg.children, `${k}-sup`, theme)}</sup>;
      case 'sub':
        return <sub key={k}>{renderRichSegments(seg.children, `${k}-sub`, theme)}</sub>;
      case 'highlight':
        return (
          <mark
            key={k}
            className="px-1 rounded"
            style={{ background: theme.accentSoft, color: theme.heading }}
          >
            {renderRichSegments(seg.children, `${k}-hl`, theme)}
          </mark>
        );
      default:
        return 'children' in seg ? (
          <span key={k}>{renderRichSegments(seg.children, `${k}-c`, theme)}</span>
        ) : null;
    }
  });

export const QcmBlockView: React.FC<QcmBlockViewProps> = ({ code, blockKey, theme }) => {
  const questions = useMemo(() => parseQcmBlock(code), [code]);
  const [selectedMap, setSelectedMap] = useState<Record<number, number[]>>({});
  const [submittedMap, setSubmittedMap] = useState<Record<number, boolean>>({});
  const defaultConcours = useMemo(
    () => questions.some((q) => q.options.length >= 4 || q.options.some((o) => Boolean(o.rationale))),
    [questions],
  );
  const [concoursMode, setConcoursMode] = useState<boolean>(defaultConcours);

  if (questions.length === 0) {
    return (
      <div
        className="rounded-xl border p-3.5 text-xs my-2"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
      >
        Bloc QCM incomplet — utilisez <code className="font-mono">Q: ...</code> suivi d&apos;au moins 2 choix (<code className="font-mono">- [ ]</code> / <code className="font-mono">- [x]</code>).
      </div>
    );
  }

  const toggleOption = (qIdx: number, optIdx: number, multiple: boolean) => {
    if (submittedMap[qIdx]) return;
    if (!multiple) {
      setSelectedMap((prev) => ({ ...prev, [qIdx]: [optIdx] }));
      setSubmittedMap((prev) => ({ ...prev, [qIdx]: true }));
      return;
    }
    setSelectedMap((prev) => {
      const cur = prev[qIdx] ?? [];
      const next = cur.includes(optIdx) ? cur.filter((x) => x !== optIdx) : [...cur, optIdx];
      return { ...prev, [qIdx]: next };
    });
  };

  const resetAll = () => {
    setSelectedMap({});
    setSubmittedMap({});
  };

  const answeredCount = questions.filter((_, idx) => Boolean(submittedMap[idx])).length;
  const scoreSummary = questions.reduce(
    (acc, q, idx) => {
      if (!submittedMap[idx]) return acc;
      const picked = selectedMap[idx] ?? [];
      const correctIndices = q.options.map((o, oi) => (o.isCorrect ? oi : -1)).filter((oi) => oi >= 0);
      const disc = computeConcoursDiscordanceScore(picked, correctIndices, q.options.length);
      const exact = disc.discordances === 0;
      acc.exact += exact ? 1 : 0;
      acc.concours += disc.points;
      return acc;
    },
    { exact: 0, concours: 0 },
  );
  const displayedScore = concoursMode
    ? `${Number(scoreSummary.concours.toFixed(2))} / ${questions.length} pts`
    : `${scoreSummary.exact} / ${questions.length}`;

  return (
    <div
      className="rounded-xl border p-3.5 my-2.5 space-y-3"
      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b text-[11px]"
        style={{ borderColor: theme.border }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[10px]"
            style={{
              background: theme.accentSoft,
              border: `1px solid ${theme.accent}44`,
              color: theme.accent,
            }}
          >
            <ListChecks className="w-3 h-3" />
            QCM Interactif
          </span>
          <button
            type="button"
            onClick={() => setConcoursMode((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold cursor-pointer hover:opacity-90"
            style={{
              borderColor: concoursMode ? theme.accent : theme.border,
              background: concoursMode ? theme.accentSoft : theme.appBg,
              color: concoursMode ? theme.accent : theme.muted,
            }}
            title="Barème médecine : 0 discordance = 1 pt · 1 = 0,5 · 2 = 0,2 · ≥ 3 = 0"
          >
            <Award className="w-3 h-3" />
            {concoursMode ? 'Barème Concours (Discordances)' : 'Barème Tout ou Rien'}
          </button>
          {answeredCount > 0 && (
            <span
              className="px-2 py-0.5 rounded-full font-semibold"
              style={{
                background:
                  (concoursMode ? scoreSummary.concours : scoreSummary.exact) === questions.length
                    ? 'rgba(16,185,129,0.16)'
                    : theme.appBg,
                color:
                  (concoursMode ? scoreSummary.concours : scoreSummary.exact) === questions.length
                    ? '#10b981'
                    : theme.heading,
                border: `1px solid ${theme.border}`,
              }}
            >
              Score : {displayedScore}
            </span>
          )}
        </div>
        {answeredCount > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium cursor-pointer hover:opacity-85"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
          >
            <RotateCcw className="w-3 h-3" />
            Réessayer
          </button>
        )}
      </div>

      <div className="space-y-4">
        {questions.map((q, qIdx) => {
          const pickedList = selectedMap[qIdx] ?? [];
          const pickedSet = new Set(pickedList);
          const isSubmitted = Boolean(submittedMap[qIdx]);
          const correctIndices = q.options.map((o, oi) => (o.isCorrect ? oi : -1)).filter((oi) => oi >= 0);
          const discStats = computeConcoursDiscordanceScore(pickedList, correctIndices, q.options.length);
          const isQuestionRight = isSubmitted && discStats.discordances === 0;

          return (
            <div key={`${blockKey}-q${qIdx}`} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-[14px] font-semibold leading-snug" style={{ color: theme.heading }}>
                  {questions.length > 1 && (
                    <span className="mr-1.5 font-mono text-xs" style={{ color: theme.accent }}>
                      {qIdx + 1}.
                    </span>
                  )}
                  {renderRichSegments(parseInlineMarkdown(q.question), `${blockKey}-qt-${qIdx}`, theme)}
                </div>
                <span className="text-[10.5px] font-medium" style={{ color: theme.muted }}>
                  {q.multiple ? 'Choix multiples' : 'Choix unique'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = pickedSet.has(optIdx);
                  let borderColor = theme.border;
                  let bgColor = theme.appBg;
                  let borderStyle: 'solid' | 'dashed' = 'solid';
                  let badgeIcon: React.ReactNode = null;

                  if (!isSubmitted) {
                    if (isPicked) {
                      borderColor = theme.accent;
                      bgColor = theme.accentSoft;
                    }
                  } else if (opt.isCorrect && isPicked) {
                    borderColor = '#10b981';
                    bgColor = 'rgba(16,185,129,0.14)';
                    badgeIcon = <Check className="w-3.5 h-3.5 shrink-0" style={{ color: '#10b981' }} />;
                  } else if (!opt.isCorrect && isPicked) {
                    borderColor = '#ef4444';
                    bgColor = 'rgba(239,68,68,0.14)';
                    badgeIcon = <X className="w-3.5 h-3.5 shrink-0" style={{ color: '#ef4444' }} />;
                  } else if (opt.isCorrect && !isPicked) {
                    borderColor = '#10b981';
                    borderStyle = 'dashed';
                    bgColor = 'rgba(16,185,129,0.08)';
                    badgeIcon = <Check className="w-3.5 h-3.5 shrink-0 opacity-75" style={{ color: '#10b981' }} />;
                  }

                  return (
                    <button
                      key={`${blockKey}-q${qIdx}-o${optIdx}`}
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => toggleOption(qIdx, optIdx, q.multiple)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-[13px] transition-all cursor-pointer disabled:cursor-default hover:opacity-95"
                      style={{
                        borderColor,
                        borderStyle,
                        background: bgColor,
                        color: theme.heading,
                      }}
                    >
                      <span className="flex flex-col gap-0.5 min-w-0">
                        <span className="flex items-baseline gap-2 min-w-0">
                          <span
                            className="font-mono text-[11px] font-bold shrink-0"
                            style={{ color: isPicked && !isSubmitted ? theme.accent : theme.muted }}
                          >
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="min-w-0">
                            {renderRichSegments(
                              parseInlineMarkdown(opt.text),
                              `${blockKey}-q${qIdx}-o${optIdx}`,
                              theme,
                            )}
                          </span>
                        </span>
                        {isSubmitted && opt.rationale && (
                          <span
                            className="text-[11px] pl-5 leading-snug"
                            style={{ color: theme.muted }}
                          >
                            ↳ {renderRichSegments(parseInlineMarkdown(opt.rationale), `${blockKey}-q${qIdx}-o${optIdx}-rat`, theme)}
                          </span>
                        )}
                      </span>
                      {badgeIcon ??
                        (q.multiple && !isSubmitted && (
                          <CheckSquare
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: isPicked ? theme.accent : theme.muted, opacity: isPicked ? 1 : 0.45 }}
                          />
                        ))}
                    </button>
                  );
                })}
              </div>

              {q.multiple && !isSubmitted && (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={(selectedMap[qIdx] ?? []).length === 0}
                    onClick={() => setSubmittedMap((prev) => ({ ...prev, [qIdx]: true }))}
                    className="px-3 py-1 rounded-lg text-[11.5px] font-semibold text-white cursor-pointer disabled:opacity-40"
                    style={{ background: theme.accent }}
                  >
                    Valider mes choix
                  </button>
                </div>
              )}

              {isSubmitted && (
                <div
                  className="px-3 py-2 rounded-lg border text-[12px] space-y-1"
                  style={{
                    borderColor: isQuestionRight
                      ? 'rgba(16,185,129,0.45)'
                      : concoursMode && discStats.points > 0
                        ? 'rgba(245,158,11,0.45)'
                        : 'rgba(239,68,68,0.45)',
                    background: isQuestionRight
                      ? 'rgba(16,185,129,0.09)'
                      : concoursMode && discStats.points > 0
                        ? 'rgba(245,158,11,0.09)'
                        : 'rgba(239,68,68,0.09)',
                    color: theme.text,
                  }}
                >
                  <div
                    className="font-bold flex flex-wrap items-center justify-between gap-2"
                    style={{
                      color: isQuestionRight
                        ? '#10b981'
                        : concoursMode && discStats.points > 0
                          ? '#f59e0b'
                          : '#ef4444',
                    }}
                  >
                    <span>
                      {isQuestionRight
                        ? '✓ Sans faute !'
                        : concoursMode
                          ? `${discStats.discordances} discordance${discStats.discordances > 1 ? 's' : ''}`
                          : '✕ Réponse incorrecte'}
                    </span>
                    {concoursMode && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-black/15">
                        {discStats.points} / 1 pt
                      </span>
                    )}
                  </div>
                  {q.explanation && (
                    <div>
                      <strong style={{ color: theme.heading }}>Explication : </strong>
                      {renderRichSegments(
                        parseInlineMarkdown(q.explanation),
                        `${blockKey}-exp-${qIdx}`,
                        theme,
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Award, Check, CheckSquare, ChevronRight, Lock, RotateCcw, Stethoscope, X } from 'lucide-react';
import { parseInlineMarkdown, type InlineSegment } from '../utils/markdownEngine';
import {
  computeConcoursDiscordanceScore,
  parseDossierProgressifBlock,
} from '../utils/medicalSuiteEngine';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';
import { InlineMathSpan } from './MathMermaidRenderer';

interface DossierProgressifBlockViewProps {
  code: string;
  blockKey: string;
  theme: NotesThemePreset;
}

const renderRich = (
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
        return <strong key={k}>{renderRich(seg.children, `${k}-b`, theme)}</strong>;
      case 'italic':
        return <em key={k}>{renderRich(seg.children, `${k}-i`, theme)}</em>;
      case 'highlight':
        return (
          <mark key={k} className="px-1 rounded" style={{ background: theme.accentSoft, color: theme.heading }}>
            {renderRich(seg.children, `${k}-hl`, theme)}
          </mark>
        );
      default:
        return 'children' in seg ? <span key={k}>{renderRich(seg.children, `${k}-c`, theme)}</span> : null;
    }
  });

export const DossierProgressifBlockView: React.FC<DossierProgressifBlockViewProps> = ({
  code,
  blockKey,
  theme,
}) => {
  const dp = useMemo(() => parseDossierProgressifBlock(code), [code]);
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const [lockedSteps, setLockedSteps] = useState<Record<number, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);

  if (!dp) {
    return (
      <div
        className="rounded-xl border p-3.5 text-xs my-2"
        style={{ background: theme.cardBg, borderColor: theme.border, color: theme.muted }}
      >
        Dossier Progressif incomplet — utilisez <code className="font-mono">vignette=...</code> puis des blocs{' '}
        <code className="font-mono">[Q1]</code>, <code className="font-mono">Question: ...</code> et des items{' '}
        <code className="font-mono">- [x] Item :: Justification</code>.
      </div>
    );
  }

  const total = dp.questions.length;
  const activeQ = dp.questions[Math.min(stepIdx, total - 1)];
  const currentPicked = answers[stepIdx] ?? [];
  const isCurrentLocked = Boolean(lockedSteps[stepIdx]);

  const toggleOpt = (optIdx: number) => {
    if (isCurrentLocked) return;
    setAnswers((prev) => {
      const cur = prev[stepIdx] ?? [];
      const next = cur.includes(optIdx) ? cur.filter((x) => x !== optIdx) : [...cur, optIdx];
      return { ...prev, [stepIdx]: next };
    });
  };

  const lockAndAdvance = () => {
    setLockedSteps((prev) => ({ ...prev, [stepIdx]: true }));
    if (stepIdx + 1 >= total) {
      setShowSummary(true);
    } else {
      setStepIdx(stepIdx + 1);
    }
  };

  const resetDp = () => {
    setStepIdx(0);
    setAnswers({});
    setLockedSteps({});
    setShowSummary(false);
  };

  const scoreRows = dp.questions.map((q, qi) => {
    const picked = answers[qi] ?? [];
    const correctIndices = q.options.map((o, oi) => (o.isCorrect ? oi : -1)).filter((oi) => oi >= 0);
    const res = computeConcoursDiscordanceScore(picked, correctIndices, q.options.length);
    return { q, qi, picked, ...res };
  });

  const totalPoints = Number(scoreRows.reduce((s, r) => s + r.points, 0).toFixed(2));
  const lockedCount = Object.keys(lockedSteps).length;

  return (
    <div
      className="rounded-xl border p-4 my-3 space-y-3"
      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
    >
      {/* Header */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b"
        style={{ borderColor: theme.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded font-bold uppercase tracking-wider text-[10.5px]"
            style={{
              background: theme.accentSoft,
              border: `1px solid ${theme.accent}44`,
              color: theme.accent,
            }}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            Dossier Progressif
          </span>
          <span className="font-bold text-sm truncate" style={{ color: theme.heading }}>
            {dp.title}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold"
            style={{ background: theme.appBg, border: `1px solid ${theme.border}`, color: theme.muted }}
          >
            <Lock className="w-3 h-3" />
            {lockedCount}/{total} verrouillée{lockedCount > 1 ? 's' : ''}
          </span>
          {showSummary && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold"
              style={{ background: 'rgba(16,185,129,0.16)', color: '#10b981' }}
            >
              <Award className="w-3.5 h-3.5" />
              {totalPoints} / {total} pts
            </span>
          )}
          {lockedCount > 0 && (
            <button
              type="button"
              onClick={resetDp}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium cursor-pointer hover:opacity-85"
              style={{ borderColor: theme.border, background: theme.appBg, color: theme.heading }}
            >
              <RotateCcw className="w-3 h-3" />
              Recommencer
            </button>
          )}
        </div>
      </div>

      {/* Clinical Vignette */}
      <div
        className="rounded-lg border px-3.5 py-2.5 text-[13px] leading-relaxed"
        style={{ background: theme.appBg, borderColor: `${theme.accent}33`, color: theme.text }}
      >
        <div className="text-[10.5px] font-bold uppercase tracking-wider mb-1" style={{ color: theme.accent }}>
          Énoncé clinique commun
        </div>
        {renderRich(parseInlineMarkdown(dp.vignette), `${blockKey}-vig`, theme)}
      </div>

      {/* Progress Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {dp.questions.map((_, qi) => {
          const isLocked = Boolean(lockedSteps[qi]);
          const isActive = !showSummary && stepIdx === qi;
          const isFuture = !isLocked && qi > stepIdx;
          return (
            <button
              key={`${blockKey}-pill-${qi}`}
              type="button"
              disabled={isFuture}
              onClick={() => {
                if (isLocked || qi === stepIdx) {
                  setShowSummary(false);
                  setStepIdx(qi);
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background: isActive ? theme.accent : isLocked ? theme.accentSoft : theme.appBg,
                borderColor: isActive || isLocked ? theme.accent : theme.border,
                color: isActive ? '#ffffff' : isLocked ? theme.accent : theme.muted,
              }}
            >
              {isLocked && <Lock className="w-2.5 h-2.5" />}
              {dp.questions[qi].label}
            </button>
          );
        })}
        {lockedCount === total && (
          <button
            type="button"
            onClick={() => setShowSummary(true)}
            className="px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer"
            style={{
              background: showSummary ? theme.accent : theme.appBg,
              borderColor: showSummary ? theme.accent : theme.border,
              color: showSummary ? '#ffffff' : theme.heading,
            }}
          >
            Correction globale
          </button>
        )}
      </div>

      {/* Active Question OR Debriefing Summary */}
      {!showSummary ? (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-[14px] font-semibold leading-snug" style={{ color: theme.heading }}>
              <span className="font-mono text-xs mr-2" style={{ color: theme.accent }}>
                {activeQ.label}.
              </span>
              {renderRich(parseInlineMarkdown(activeQ.question), `${blockKey}-dpq-${stepIdx}`, theme)}
            </div>
            {isCurrentLocked && (
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold shrink-0"
                style={{ color: theme.muted }}
              >
                <Lock className="w-3 h-3" />
                Réponse figée
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {activeQ.options.map((opt, oi) => {
              const isPicked = currentPicked.includes(oi);
              let borderColor = theme.border;
              let bgColor = theme.appBg;
              let borderStyle: 'solid' | 'dashed' = 'solid';
              let icon: React.ReactNode = null;

              if (!isCurrentLocked) {
                if (isPicked) {
                  borderColor = theme.accent;
                  bgColor = theme.accentSoft;
                }
              } else if (opt.isCorrect && isPicked) {
                borderColor = '#10b981';
                bgColor = 'rgba(16,185,129,0.14)';
                icon = <Check className="w-3.5 h-3.5 shrink-0" style={{ color: '#10b981' }} />;
              } else if (!opt.isCorrect && isPicked) {
                borderColor = '#ef4444';
                bgColor = 'rgba(239,68,68,0.14)';
                icon = <X className="w-3.5 h-3.5 shrink-0" style={{ color: '#ef4444' }} />;
              } else if (opt.isCorrect && !isPicked) {
                borderColor = '#10b981';
                borderStyle = 'dashed';
                bgColor = 'rgba(16,185,129,0.08)';
                icon = <Check className="w-3.5 h-3.5 shrink-0 opacity-75" style={{ color: '#10b981' }} />;
              }

              return (
                <button
                  key={`${blockKey}-dpq-${stepIdx}-o-${oi}`}
                  type="button"
                  disabled={isCurrentLocked}
                  onClick={() => toggleOpt(oi)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-[13px] cursor-pointer disabled:cursor-default hover:opacity-95"
                  style={{ borderColor, borderStyle, background: bgColor, color: theme.heading }}
                >
                  <span className="flex flex-col gap-0.5 min-w-0">
                    <span className="flex items-baseline gap-2 min-w-0">
                      <span
                        className="font-mono text-[11px] font-bold shrink-0"
                        style={{ color: isPicked && !isCurrentLocked ? theme.accent : theme.muted }}
                      >
                        {String.fromCharCode(65 + oi)}.
                      </span>
                      <span>
                        {renderRich(parseInlineMarkdown(opt.text), `${blockKey}-dpq-${stepIdx}-t-${oi}`, theme)}
                      </span>
                    </span>
                    {isCurrentLocked && opt.rationale && (
                      <span className="text-[11px] pl-5" style={{ color: theme.muted }}>
                        ↳ {renderRich(parseInlineMarkdown(opt.rationale), `${blockKey}-dpq-${stepIdx}-r-${oi}`, theme)}
                      </span>
                    )}
                  </span>
                  {icon ??
                    (!isCurrentLocked && (
                      <CheckSquare
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: isPicked ? theme.accent : theme.muted, opacity: isPicked ? 1 : 0.45 }}
                      />
                    ))}
                </button>
              );
            })}
          </div>

          {!isCurrentLocked ? (
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px]" style={{ color: theme.muted }}>
                Une fois validée, la réponse est définitivement verrouillée comme au concours.
              </span>
              <button
                type="button"
                disabled={currentPicked.length === 0}
                onClick={lockAndAdvance}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
                style={{ background: theme.accent }}
              >
                {stepIdx + 1 >= total ? 'Valider & Voir le score' : `Valider & Passer à ${dp.questions[stepIdx + 1]?.label}`}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            activeQ.explanation && (
              <div
                className="px-3 py-2 rounded-lg border text-[12px]"
                style={{ background: theme.appBg, borderColor: theme.border, color: theme.text }}
              >
                <strong style={{ color: theme.heading }}>Explication : </strong>
                {renderRich(parseInlineMarkdown(activeQ.explanation), `${blockKey}-dpexp-${stepIdx}`, theme)}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div
            className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2"
            style={{ background: theme.appBg, borderColor: theme.accent }}
          >
            <div>
              <div className="text-xs font-bold" style={{ color: theme.heading }}>
                Bilan du Dossier Progressif — Barème Discordances
              </div>
              <div className="text-[11px]" style={{ color: theme.muted }}>
                0 discordance = 1 pt · 1 discordance = 0,5 pt · 2 discordances = 0,2 pt · ≥ 3 = 0 pt
              </div>
            </div>
            <div className="text-lg font-extrabold font-mono" style={{ color: '#10b981' }}>
              {totalPoints} / {total} pts
            </div>
          </div>

          {scoreRows.map((row) => (
            <div
              key={`${blockKey}-sum-${row.qi}`}
              className="rounded-lg border p-3 space-y-1.5 text-[12px]"
              style={{ background: theme.appBg, borderColor: theme.border }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold" style={{ color: theme.heading }}>
                  {row.q.label}. {row.q.question}
                </span>
                <span
                  className="font-mono text-[11px] font-bold px-2 py-0.5 rounded shrink-0"
                  style={{
                    background:
                      row.discordances === 0
                        ? 'rgba(16,185,129,0.16)'
                        : row.points > 0
                          ? 'rgba(245,158,11,0.16)'
                          : 'rgba(239,68,68,0.16)',
                    color: row.discordances === 0 ? '#10b981' : row.points > 0 ? '#f59e0b' : '#ef4444',
                  }}
                >
                  {row.points} pt ({row.discordances} disc.)
                </span>
              </div>
              <div className="space-y-1 pl-1">
                {row.q.options.map((opt, oi) => {
                  const wasPicked = row.picked.includes(oi);
                  const ok = opt.isCorrect === wasPicked;
                  return (
                    <div key={`${blockKey}-sum-${row.qi}-o-${oi}`} className="flex items-start gap-2">
                      <span
                        className="font-mono font-bold text-[11px] shrink-0"
                        style={{ color: ok ? '#10b981' : '#ef4444' }}
                      >
                        {String.fromCharCode(65 + oi)}. {opt.isCorrect ? '✓' : '✗'}
                      </span>
                      <div className="min-w-0">
                        <span style={{ color: theme.heading }}>
                          {opt.text}{' '}
                          <span className="text-[10.5px]" style={{ color: theme.muted }}>
                            ({wasPicked ? 'coché' : 'non coché'})
                          </span>
                        </span>
                        {opt.rationale && (
                          <div className="text-[11px]" style={{ color: theme.muted }}>
                            ↳ {opt.rationale}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {row.q.explanation && (
                <div className="text-[11.5px] pt-1 border-t" style={{ borderColor: theme.border, color: theme.text }}>
                  <strong>Synthèse :</strong> {row.q.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

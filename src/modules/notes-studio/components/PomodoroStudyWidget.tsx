import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Pause, Play, RotateCcw, SkipForward, Timer } from 'lucide-react';
import type { NotesThemePreset } from '../utils/tagIconsCatalog';

const POMODORO_STORAGE_KEY = 'notebook_pomodoro_study_logs_v1';

interface PomodoroSubjectLogs {
  /** Minutes cumulées par matière */
  totalsBySubject: Record<string, number>;
  /** Nombre de cycles focus terminés aujourd'hui */
  todaySessions: number;
  lastDate: string;
}

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadPomodoroLogs(): PomodoroSubjectLogs {
  const today = todayYmd();
  try {
    const raw = localStorage.getItem(POMODORO_STORAGE_KEY);
    if (!raw) return { totalsBySubject: {}, todaySessions: 0, lastDate: today };
    const parsed = JSON.parse(raw) as PomodoroSubjectLogs;
    return {
      totalsBySubject: parsed.totalsBySubject ?? {},
      todaySessions: parsed.lastDate === today ? (parsed.todaySessions ?? 0) : 0,
      lastDate: today,
    };
  } catch {
    return { totalsBySubject: {}, todaySessions: 0, lastDate: today };
  }
}

function savePomodoroLogs(data: PomodoroSubjectLogs): void {
  try {
    localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function formatDurationHm(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${String(rem).padStart(2, '0')}m` : `${rem} min`;
}

function playSoftBell(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // ignore audio fallback
  }
}

const DEFAULT_SUBJECTS = ['Maths', 'Physique', 'SQL / Oracle', 'Informatique', 'Général'];

interface PomodoroStudyWidgetProps {
  theme: NotesThemePreset;
  activeSubjectHint?: string | null;
}

export const PomodoroStudyWidget: React.FC<PomodoroStudyWidgetProps> = ({
  theme,
  activeSubjectHint,
}) => {
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState<string>(() => activeSubjectHint?.trim() || 'Maths');
  const [customSubject, setCustomSubject] = useState('');
  const [logs, setLogs] = useState<PomodoroSubjectLogs>(() => loadPomodoroLogs());
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (activeSubjectHint && activeSubjectHint.trim() && !running) {
      setSubject(activeSubjectHint.trim());
    }
  }, [activeSubjectHint, running]);

  const logMinutesForSubject = (mins: number, countSession = true) => {
    const cleanSubj = subject.trim() || 'Général';
    if (mins <= 0) return;
    setLogs((prev) => {
      const today = todayYmd();
      const next: PomodoroSubjectLogs = {
        totalsBySubject: {
          ...prev.totalsBySubject,
          [cleanSubj]: (prev.totalsBySubject[cleanSubj] ?? 0) + mins,
        },
        todaySessions: (prev.lastDate === today ? prev.todaySessions : 0) + (countSession ? 1 : 0),
        lastDate: today,
      };
      savePomodoroLogs(next);
      return next;
    });
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          playSoftBell();
          if (phase === 'focus') {
            logMinutesForSubject(focusMins, true);
            setPhase('break');
            return breakMins * 60;
          }
          setPhase('focus');
          return focusMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase, focusMins, breakMins, subject]);

  const subjectList = useMemo(() => {
    const set = new Set(DEFAULT_SUBJECTS);
    Object.keys(logs.totalsBySubject).forEach((k) => set.add(k));
    if (activeSubjectHint?.trim()) set.add(activeSubjectHint.trim());
    return Array.from(set);
  }, [logs.totalsBySubject, activeSubjectHint]);

  const sortedTotals = useMemo(
    () =>
      Object.entries(logs.totalsBySubject)
        .filter(([, mins]) => mins > 0)
        .sort((a, b) => b[1] - a[1]),
    [logs.totalsBySubject],
  );
  const maxMins = Math.max(1, ...sortedTotals.map(([, m]) => m));

  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');
  const elapsedFocusMins =
    phase === 'focus' ? Math.floor((focusMins * 60 - remainingSec) / 60) : 0;

  return (
    <div
      data-pomodoro-widget="1"
      className="rounded-xl border p-2.5 space-y-2"
      style={{ background: theme.cardBg, borderColor: theme.border, color: theme.text }}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider" style={{ color: theme.accent }}>
          <Timer className="w-3.5 h-3.5" />
          <span>{phase === 'focus' ? 'Pomodoro Focus' : 'Pause courte'}</span>
        </div>
        <span className="text-[10px] font-semibold" style={{ color: theme.muted }}>
          {logs.todaySessions} cyc. ajd
        </span>
      </div>

      {/* Subject selector */}
      <div className="flex items-center gap-1">
        <select
          value={subjectList.includes(subject) ? subject : '__custom__'}
          onChange={(e) => {
            if (e.target.value !== '__custom__') setSubject(e.target.value);
          }}
          className="flex-1 min-w-0 px-2 py-1 rounded-lg border text-[11px] font-medium outline-none"
          style={{ background: theme.appBg, borderColor: theme.border, color: theme.heading }}
          title="Matière liée à cette session"
        >
          {subjectList.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          {!subjectList.includes(subject) && <option value="__custom__">{subject}</option>}
        </select>
        <button
          type="button"
          onClick={() => setShowTable((s) => !s)}
          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-85 shrink-0"
          style={{
            borderColor: showTable ? theme.accent : theme.border,
            background: showTable ? theme.accentSoft : theme.appBg,
            color: showTable ? theme.accent : theme.muted,
          }}
          title="Compteur d'heures par matière"
        >
          <BarChart3 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Countdown & controls */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span
          className="font-mono text-lg font-extrabold tracking-tight"
          style={{ color: phase === 'focus' ? theme.heading : '#10b981' }}
        >
          {mm}:{ss}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer hover:opacity-90"
            style={{ background: phase === 'focus' ? theme.accent : '#10b981' }}
            title={running ? 'Mettre en pause' : 'Démarrer le minuteur'}
          >
            {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setPhase('focus');
              setRemainingSec(focusMins * 60);
            }}
            className="p-1 rounded-lg border cursor-pointer hover:opacity-80"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.muted }}
            title="Réinitialiser (25:00)"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              if (phase === 'focus') {
                setPhase('break');
                setRemainingSec(breakMins * 60);
              } else {
                setPhase('focus');
                setRemainingSec(focusMins * 60);
              }
            }}
            className="p-1 rounded-lg border cursor-pointer hover:opacity-80"
            style={{ borderColor: theme.border, background: theme.appBg, color: theme.muted }}
            title="Passer à la phase suivante (Focus / Pause)"
          >
            <SkipForward className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Presets + quick manual save if >= 1 min */}
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
        <div className="flex items-center gap-1">
          {[
            [25, 5],
            [50, 10],
          ].map(([f, b]) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setRunning(false);
                setFocusMins(f);
                setBreakMins(b);
                setPhase('focus');
                setRemainingSec(f * 60);
              }}
              className="px-1.5 py-0.5 rounded border cursor-pointer"
              style={{
                borderColor: focusMins === f ? theme.accent : theme.border,
                color: focusMins === f ? theme.accent : theme.muted,
              }}
            >
              {f}/{b}m
            </button>
          ))}
        </div>
        {elapsedFocusMins >= 1 && (
          <button
            type="button"
            onClick={() => {
              logMinutesForSubject(elapsedFocusMins, false);
              setRunning(false);
              setRemainingSec(focusMins * 60);
            }}
            className="inline-flex items-center gap-0.5 font-semibold cursor-pointer hover:underline"
            style={{ color: '#10b981' }}
            title="Enregistrer le temps déjà écoulé pour cette matière"
          >
            <CheckCircle2 className="w-2.5 h-2.5" /> +{elapsedFocusMins}m
          </button>
        )}
      </div>

      {/* Hours-per-subject summary table */}
      {showTable && (
        <div className="pt-2 border-t space-y-1.5 text-[10.5px]" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customSubject.trim()) {
                  setSubject(customSubject.trim());
                  setCustomSubject('');
                }
              }}
              placeholder="Autre matière..."
              className="flex-1 min-w-0 px-2 py-0.5 rounded border bg-transparent outline-none text-[10.5px]"
              style={{ borderColor: theme.border, color: theme.text }}
            />
            <button
              type="button"
              onClick={() => {
                if (!customSubject.trim()) return;
                setSubject(customSubject.trim());
                setCustomSubject('');
              }}
              className="px-1.5 py-0.5 rounded border font-semibold cursor-pointer"
              style={{ borderColor: theme.border, color: theme.accent }}
            >
              OK
            </button>
          </div>
          {sortedTotals.length === 0 ? (
            <div className="text-center py-1" style={{ color: theme.muted }}>
              Aucune session enregistrée pour l&apos;instant.
            </div>
          ) : (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {sortedTotals.map(([subj, mins]) => (
                <div key={subj} className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate">{subj}</span>
                    <span className="font-mono font-bold" style={{ color: theme.accent }}>
                      {formatDurationHm(mins)}
                    </span>
                  </div>
                  <div className="h-1 rounded-full overflow-hidden" style={{ background: theme.appBg }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(8, Math.round((mins / maxMins) * 100))}%`,
                        background: theme.accent,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
